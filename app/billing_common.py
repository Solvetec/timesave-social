"""Provider-neutral read model for the billing UI. No money-moving operations.

Provider-specific tables remain authoritative; webhook observations and operation
records are deliberately distinct (they can describe the same transaction).
"""
from dataclasses import dataclass
from decimal import Decimal, InvalidOperation
from typing import Protocol
from fastapi import Depends, HTTPException
from app.proration import parse_date

# Stable internal codes; 'team' remains the persisted Business code.
CATALOG = (
    ('starter', 'Starter', 1999, 'Alle regulären Funktionen: Planung, Mediathek, Kamera und Kreativstudio.'),
    ('pro', 'Pro', 2499, 'Für regelmäßige Beiträge, Videos und Vorausplanung.'),
    ('team', 'Business', 4999, 'Business-Tarif; Mitarbeiterbereiche sind in Vorbereitung.'),
)

def plans():
    return [dict(code=code, name=name, monthly_eur=cents/100, description=description)
            for code,name,cents,description in CATALOG]

@dataclass(frozen=True)
class Entry:
    provider: str
    kind: str
    state: str
    amount_minor: int | None
    currency: str | None
    timestamp: str
    source: str
    old_code: str | None = None
    new_code: str | None = None

class BillingReader(Protocol):
    code: str
    def history(self, owner_id: str) -> list[Entry]: ...


def minor_amount(value):
    try:
        d=Decimal(str(value))*100
        if not d.is_finite() or not 0 <= d <= 10**14 or d != d.to_integral_value():
            return None
        return int(d)
    except (InvalidOperation, ValueError, TypeError, ArithmeticError):
        return None

class PayPalSandboxReader:
    code = 'paypal_sandbox'
    def __init__(self, dbconn):
        self.dbconn = dbconn

    def history(self, owner_id):
        result=[]
        with self.dbconn() as db:
            # Always check both owner and provider on the parent subscription.
            operations=(
                ('upgrade_payment', 'billing_upgrade_orders', 'o', 'o.subscription_id=c.subscription_id'),
                ('upgrade_refund', 'billing_upgrade_refunds', 'o', '1=1'),
                ('monthly_refund', 'billing_regular_refunds', 'o', 'o.subscription_id=c.subscription_id'),
            )
            for kind, table, alias, link in operations:
                rows=db.execute(f'''SELECT o.amount,o.state,o.created_at,c.old_code,c.new_code
                    FROM {table} o JOIN billing_plan_changes c ON c.id=o.change_id AND c.owner_id=o.owner_id AND {link}
                    JOIN billing_subscriptions s ON s.external_subscription_id=c.subscription_id AND s.owner_id=c.owner_id
                    WHERE o.owner_id=? AND s.provider=? ORDER BY o.created_at DESC LIMIT 50''',(owner_id,self.code)).fetchall()
                for r in rows:
                    result.append(Entry(self.code,kind,r['state'],minor_amount(r['amount']),'EUR',r['created_at'],'operation',r['old_code'],r['new_code']))
            events=db.execute('''SELECT e.event_type,e.amount,e.currency,e.event_time FROM billing_payment_events e
                JOIN billing_subscriptions s ON s.external_subscription_id=e.subscription_id AND s.owner_id=e.owner_id
                WHERE e.owner_id=? AND s.provider=? ORDER BY e.event_time DESC LIMIT 50''',(owner_id,self.code)).fetchall()
            for r in events:
                # Non-EUR observations are not assumed to have two decimal places.
                result.append(Entry(self.code,'provider_event',r['event_type'],minor_amount(r['amount']) if r['currency']=='EUR' else None,r['currency'],r['event_time'],'webhook'))
        return result


def install(app, current_user, dbconn):
    from dataclasses import asdict
    readers: tuple[BillingReader,...] = (PayPalSandboxReader(dbconn),)

    @app.get('/api/billing/providers')
    def providers(user: dict = Depends(current_user)):
        return {'providers':[{'code':'stripe','name':'Stripe','environment':'sandbox','implemented':True},
                             {'code':'paypal_sandbox','name':'PayPal (Altbestand)','environment':'sandbox','implemented':True,'legacy_only':True}],
                'catalog':[dict(code=c,name=n,monthly_minor=m,currency='EUR') for c,n,m,_ in CATALOG if c == 'starter'],
                'live_enabled':False}

    @app.get('/api/billing/history')
    def history(user: dict = Depends(current_user)):
        if not user.get('id') or (user['id']=='owner' and user.get('auth_type')!='admin_token'):
            raise HTTPException(403,'Abrechnung nur für das eigene Konto.')
        records=[r for reader in readers for r in reader.history(user['id'])]
        def sort_key(r):
            try: return parse_date(r.timestamp).timestamp()
            except (ValueError,TypeError,AttributeError,OverflowError,OSError): return float('-inf')
        records.sort(key=sort_key,reverse=True)
        return {'entries':[asdict(r) for r in records[:100]],'limit':100,'complete':False,
                'sandbox_only':True,'note':'Lokale Vorgänge und empfangene Webhooks können dieselbe Zahlung beschreiben. Keine Saldenberechnung.'}
