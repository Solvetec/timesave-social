"""Sandbox-only PayPal checkout, verified access and bounded proration experiments."""
import os
import re
import uuid
from datetime import datetime, timezone
from urllib.parse import urlsplit
import httpx
from app.entitlements import access as tariff_access, customer_billing_enabled
from fastapi import HTTPException, Depends, Request
from pydantic import BaseModel

BASE = 'https://api-m.sandbox.paypal.com'
TERMINAL = ('CANCELLED', 'EXPIRED', 'MISSING_REVIEWED','SANDBOX_RESET')
CANCEL_REST = ('CANCELLED_PAID', 'CANCELLED_REVIEW')
REGULAR_REFUND_STATES = ('REFUND_REVIEW', 'DOWNGRADE_PAID', 'DOWNGRADE_CANCELLED')

class PayPalError(HTTPException):
    def __init__(self, message, provider_status, stage, code):
        super().__init__(502, message)
        self.provider_status, self.stage, self.code = provider_status, stage, code

class Checkout(BaseModel):
    plan_code: str


def install(app, current_user, dbconn, plans, *, storage_backend="sqlite", storage_persistent=False, cloud_origin=None):
    def setup_issues():
        issues = []
        if os.getenv('PAYPAL_MODE', 'sandbox') != 'sandbox':
            issues.append('PAYPAL_MODE muss sandbox sein.')
        if os.getenv('BILLING_ENABLED', '').lower() != 'true':
            issues.append('BILLING_ENABLED ist deaktiviert.')
        for key in ('PAYPAL_CLIENT_ID','PAYPAL_CLIENT_SECRET','PAYPAL_WEBHOOK_ID','PAYPAL_RETURN_BASE'):
            if key == 'PAYPAL_RETURN_BASE' and cloud_origin:
                continue
            if not os.getenv(key, '').strip():
                issues.append(key + ' fehlt.')
        return issues

    def config():
        return not setup_issues()

    def plan_id(code):
        return (os.getenv('PAYPAL_PLAN_BUSINESS', '').strip() if code == 'team' else '') or os.getenv('PAYPAL_PLAN_' + code.upper(), '').strip()

    def provider_error(response, stage):
        try:
            payload = response.json()
            if not isinstance(payload, dict):
                payload = {}
        except ValueError:
            payload = {}
        def safe(value):
            return value if isinstance(value, str) and re.fullmatch(r'[A-Za-z0-9_-]{1,100}', value) else ''
        code = safe(payload.get('name')) or safe(payload.get('error'))
        debug = safe(response.headers.get('paypal-debug-id')) or safe(payload.get('debug_id'))
        details = payload.get('details')
        issues = [safe(x.get('issue')) for x in details[:5] if isinstance(x,dict)] if isinstance(details,list) else []
        hints = {401:'Sandbox Client ID und Secret derselben App prüfen.',403:'Berechtigungen und Sandbox-Konto prüfen.',404:'Plan-ID, Sandbox-Umgebung und Händlerkonto prüfen.',422:'Tarif und PayPal-Anfrage prüfen.',429:'PayPal-Anfragelimit erreicht; später erneut versuchen.'}
        message = f'{stage}: PayPal HTTP {response.status_code}'
        if code: message += ' · ' + code
        if any(issues): message += ' · ' + ', '.join(x for x in issues if x)
        if debug: message += ' · Debug-ID: ' + debug
        if response.status_code==404 and stage in ('Monatszahlung prüfen','Monatszahlung erstatten','Monatserstattung prüfen'):
            message += ' · Reguläre Zahlung oder Erstattung im Sandbox-Verkäuferkonto prüfen. Keine Wiederholung einer ungeklärten Auszahlung.'
        elif response.status_code in hints: message += ' · ' + hints[response.status_code]
        raise PayPalError(message, response.status_code, stage, code)

    def call(method, path, body=None, request_id=None):
        if not config():
            raise HTTPException(503, 'PayPal Sandbox ist nicht eingerichtet.')
        stage = 'Sandbox-Anmeldung (OAuth)'
        try:
            with httpx.Client(timeout=20, follow_redirects=False) as client:
                token = client.post(BASE + '/v1/oauth2/token', auth=(os.environ['PAYPAL_CLIENT_ID'].strip(), os.environ['PAYPAL_CLIENT_SECRET'].strip()), data={'grant_type':'client_credentials'})
                if not token.is_success: provider_error(token, stage)
                access_token = token.json()['access_token']
                stage = 'Tarif abrufen' if path.startswith('/v1/billing/plans/') else ('Abonnement erstellen' if method == 'POST' and path == '/v1/billing/subscriptions' else ('Abonnement abrufen' if method == 'GET' and path.startswith('/v1/billing/subscriptions/') else ('Abonnement kündigen' if path.endswith('/cancel') else ('Tarifwechsel anfordern' if path.endswith('/revise') else 'PayPal-Status oder Webhook prüfen'))))
                if path.startswith('/v1/payments/sale/'):
                    stage='Monatszahlung erstatten' if method=='POST' else 'Monatszahlung prüfen'
                elif path.startswith('/v1/payments/refund/'):
                    stage='Monatserstattung prüfen'
                elif '/transactions?' in path:
                    stage='Abo-Zahlungen prüfen'
                response = client.request(method, BASE + path, json=body, headers={'Authorization':'Bearer '+access_token, **({'PayPal-Request-Id':request_id,'Prefer':'return=representation'} if request_id else {})})
                if not response.is_success: provider_error(response, stage)
                return response.json() if response.content else {}
        except httpx.TimeoutException:
            raise HTTPException(502, stage + ': Zeitüberschreitung bei PayPal.')
        except httpx.HTTPError:
            raise HTTPException(502, stage + ': Netzwerkfehler bei PayPal.')
        except (ValueError, KeyError, TypeError):
            raise HTTPException(502, stage + ': Ungültige PayPal-Antwort.')

    def rows(owner):
        with dbconn() as db:
            return [dict(r) for r in db.execute('SELECT external_subscription_id,plan_code,status,current_period_end FROM billing_subscriptions WHERE owner_id=? AND provider=? ORDER BY updated_at DESC',(owner,'paypal_sandbox')).fetchall()]

    def verify_upgrade_access(ident, data):
        if not customer_billing_enabled() or storage_backend != 'postgres' or not storage_persistent:
            return
        from decimal import Decimal
        from app.proration import parse_date
        with dbconn() as db:
            db.execute('DELETE FROM billing_upgrade_access WHERE subscription_id=?',(ident,))
            paid=db.execute("""SELECT c.id,c.owner_id,c.target_plan_id,c.effective_at,o.amount,o.capture_id,o.payer_id,o.order_id
                FROM billing_plan_changes c JOIN billing_upgrade_orders o ON o.change_id=c.id AND o.owner_id=c.owner_id AND o.subscription_id=c.subscription_id
                WHERE c.subscription_id=? AND c.state='CONFIRMED' AND o.state='PAID'
                AND NOT EXISTS (SELECT 1 FROM billing_upgrade_refunds r WHERE r.change_id=c.id)""",(ident,)).fetchall()
        if len(paid)!=1: return
        p=paid[0]
        try:
            if not (data['id']==ident and data['status']=='ACTIVE' and data['plan_id']==p['target_plan_id'] and data['subscriber']['payer_id']==p['payer_id'] and parse_date(data['billing_info']['next_billing_time'])==parse_date(p['effective_at']) and parse_date(p['effective_at'])>datetime.now(timezone.utc) and re.fullmatch('[A-Z0-9]{1,40}',p['capture_id'] or '') and re.fullmatch('[A-Z0-9]{1,40}',p['order_id'] or '')): return
            cap=call('GET','/v2/payments/captures/'+p['capture_id'])
            if not (cap['id']==p['capture_id'] and cap['status']=='COMPLETED' and cap['amount']['currency_code']=='EUR' and Decimal(cap['amount']['value'])==Decimal(p['amount'])>0): return
        except (KeyError,ValueError,TypeError,ArithmeticError): return
        with dbconn() as db:
            db.execute("INSERT INTO billing_upgrade_access(subscription_id,change_id,checked_at) VALUES(?,?,?) ON CONFLICT(subscription_id) DO UPDATE SET change_id=excluded.change_id,checked_at=excluded.checked_at",(ident,p['id'],datetime.now(timezone.utc).isoformat()))

    def paid_period(data, code, period_end=None):
        """Verify a regular, fully paid month using PayPal's transaction list.

        The browser supplies neither the period nor the amount or sale ID.
        Returns the exact transaction, or raises when evidence is ambiguous.
        """
        from app.proration import parse_date
        from datetime import timedelta
        from decimal import Decimal
        from urllib.parse import urlencode
        try:
            ident=data['id']; info=data['billing_info']; last=info['last_payment']
            plan=next(p for p in plans if p['code']==code)
            if not re.fullmatch(r'I-[A-Za-z0-9-]+',ident): raise ValueError()
            start=parse_date(last['time']); end=parse_date(period_end or info['next_billing_time']); now=datetime.now(timezone.utc)
            if not (start<=now<end and timedelta(days=27)<=end-start<=timedelta(days=32)):
                raise ValueError()
            if (data.get('status')=='ACTIVE' and not info.get('next_billing_time')) or (info.get('next_billing_time') and parse_date(info['next_billing_time'])!=end):
                raise ValueError()
            if data.get('plan_overridden') is True or str(data.get('quantity','1'))!='1': raise ValueError()
            if last['amount']['currency_code']!='EUR' or Decimal(last['amount']['value'])!=Decimal(str(plan['monthly_eur'])): raise ValueError()
            if Decimal(info.get('outstanding_balance',{}).get('value','0'))!=0: raise ValueError()
            params=urlencode({'start_time':(start-timedelta(minutes=2)).strftime('%Y-%m-%dT%H:%M:%SZ'),'end_time':now.strftime('%Y-%m-%dT%H:%M:%SZ')})
            result=call('GET','/v1/billing/subscriptions/'+ident+'/transactions?'+params)
            if any(x.get('rel')=='next' for x in result.get('links',[])): raise ValueError()
            tx=result['transactions']
            candidates=[t for t in tx if abs((parse_date(t['time'])-start).total_seconds())<=120]
            if len(candidates)!=1: raise ValueError()
            t=candidates[0]; gross=t['amount_with_breakdown']['gross_amount']
            if t['status']!='COMPLETED' or gross['currency_code']!='EUR' or Decimal(gross['value'])!=Decimal(str(plan['monthly_eur'])) or not re.fullmatch(r'[A-Za-z0-9-]{3,50}',t['id']): raise ValueError()
            return start,end,t['id']
        except (KeyError,ValueError,TypeError,AttributeError,ArithmeticError,StopIteration):
            raise HTTPException(409,'Reguläre Monatszahlung oder Zeitraum nicht eindeutig bestätigt. Keine Verrechnung.')

    def cancel_rest(ident,data):
        """Keep a verified, unmodified paid month after cancellation (sandbox).

        A failed lookup preserves the checkout lock but grants no access.
        Prior unknown or altered periods never receive a new paid grant.
        """
        from app.proration import parse_date
        now=datetime.now(timezone.utc)
        with dbconn() as db:
            row=db.execute("SELECT plan_code,status,current_period_end FROM billing_subscriptions WHERE provider=? AND external_subscription_id=?",('paypal_sandbox',ident)).fetchone()
            if not row or row['status'] not in ('ACTIVE',*CANCEL_REST): return None
            end=row['current_period_end']
            try:
                if parse_date(end)<=now: return ('CANCELLED',None)
            except (ValueError,TypeError,AttributeError): return ('CANCELLED',None)
            # Invalidate first; no stale paid grant survives a failed provider check.
            db.execute("UPDATE billing_subscriptions SET status='CANCELLED_REVIEW',updated_at=? WHERE provider=? AND external_subscription_id=?",(now.isoformat(),'paypal_sandbox',ident))
            changes=db.execute("SELECT effective_at,state FROM billing_plan_changes WHERE subscription_id=?",(ident,)).fetchall()
        try:
            if data.get('plan_id')!=plan_id(row['plan_code']): raise ValueError()
            if any(parse_date(c['effective_at'])>=parse_date(end) and c['state']!='REVERSED' for c in changes): raise ValueError()
            validate_plan(call('GET','/v1/billing/plans/'+plan_id(row['plan_code'])),next(p for p in plans if p['code']==row['plan_code']))
            paid_period(data,row['plan_code'],end)
        except (HTTPException,ValueError,TypeError,AttributeError,StopIteration):
            return ('CANCELLED_REVIEW',end)
        return ('CANCELLED_PAID',end)

    def sync(row):
        ident = row['external_subscription_id']
        if not re.fullmatch(r'I-[A-Za-z0-9-]+', ident):
            raise HTTPException(400, 'Ungültige Abo-ID.')
        if customer_billing_enabled() and storage_backend == 'postgres' and storage_persistent:
            with dbconn() as db:
                db.execute('DELETE FROM billing_upgrade_access WHERE subscription_id=?',(ident,))
                db.execute("UPDATE billing_subscriptions SET status='CANCELLED_REVIEW' WHERE provider=? AND external_subscription_id=? AND status='CANCELLED_PAID'",('paypal_sandbox',ident))
                db.execute("UPDATE billing_subscriptions SET status='REFUND_REVIEW' WHERE provider=? AND external_subscription_id=? AND status IN ('DOWNGRADE_PAID','DOWNGRADE_CANCELLED')",('paypal_sandbox',ident))
        data = call('GET','/v1/billing/subscriptions/'+ident)
        if data.get('id') != ident:
            raise HTTPException(409, 'PayPal Abo-ID stimmt nicht überein.')
        if storage_backend=='postgres' and storage_persistent:
            with dbconn() as db:
                current=db.execute('SELECT status FROM billing_subscriptions WHERE provider=? AND external_subscription_id=?',('paypal_sandbox',ident)).fetchone()
            if current and current['status'] in REGULAR_REFUND_STATES:
                reconcile_regular_refund(ident,data)
                return data
        if data.get('status')=='CANCELLED' and customer_billing_enabled() and storage_backend=='postgres' and storage_persistent:
            result=cancel_rest(ident,data)
            if result:
                with dbconn() as db:
                    db.execute('UPDATE billing_subscriptions SET status=?,current_period_end=?,updated_at=? WHERE provider=? AND external_subscription_id=? AND status NOT IN (\'REFUND_REVIEW\',\'DOWNGRADE_PAID\',\'DOWNGRADE_CANCELLED\')',(result[0],result[1],datetime.now(timezone.utc).isoformat(),'paypal_sandbox',ident))
                return data
        verify_upgrade_access(ident, data)
        if data.get('plan_id') != plan_id(row['plan_code']):
            # Only a previously journaled revision may change a subscription's plan.
            if storage_backend != 'postgres' or not storage_persistent:
                raise HTTPException(409, 'PayPal Tarif stimmt nicht überein.')
            from app.proration import parse_date
            from decimal import Decimal
            with dbconn() as db:
                change = db.execute("SELECT * FROM billing_plan_changes WHERE subscription_id=? AND state IN ('REQUESTED','AWAITING','UNCERTAIN','CONFIRMED')",(ident,)).fetchone()
                if not change or change['old_code'] != row['plan_code'] or data.get('plan_id') != change['target_plan_id'] or plan_id(change['new_code']) != change['target_plan_id']:
                    raise HTTPException(409, 'PayPal Tarif stimmt nicht mit einem dokumentierten Wechsel überein.')
                info=data.get('billing_info',{})
                last=info.get('last_payment',{})
                target=next((p for p in plans if p['code']==change['new_code']),None)
                try:
                    paid=(data.get('status')=='ACTIVE' and target and last['amount']['currency_code']=='EUR' and Decimal(str(last['amount']['value']))==Decimal(str(target['monthly_eur'])) and parse_date(last['time'])>=parse_date(change['effective_at']) and parse_date(info['next_billing_time'])>parse_date(change['effective_at']))
                except (KeyError,ValueError,TypeError,ArithmeticError):
                    paid=False
                if paid:
                    updated=db.execute("UPDATE billing_subscriptions SET plan_code=?,status=?,current_period_end=?,updated_at=? WHERE provider=? AND external_subscription_id=? AND status NOT IN ('REFUND_REVIEW','DOWNGRADE_PAID','DOWNGRADE_CANCELLED') RETURNING id",(change['new_code'],'ACTIVE',info['next_billing_time'],datetime.now(timezone.utc).isoformat(),'paypal_sandbox',ident)).fetchone()
                    if not updated: raise HTTPException(409,'Erstattung wird geprüft. Status erneut aktualisieren.')
                    db.execute("UPDATE billing_plan_changes SET state='APPLIED' WHERE id=?",(change['id'],))
                    return data
                db.execute("UPDATE billing_plan_changes SET state='CONFIRMED' WHERE id=?",(change['id'],))
                updated=db.execute("UPDATE billing_subscriptions SET status=?,current_period_end=?,updated_at=? WHERE provider=? AND external_subscription_id=? AND status NOT IN ('REFUND_REVIEW','DOWNGRADE_PAID','DOWNGRADE_CANCELLED') RETURNING id",(data.get('status','UNKNOWN'),change['effective_at'],datetime.now(timezone.utc).isoformat(),'paypal_sandbox',ident)).fetchone()
                if not updated: raise HTTPException(409,'Erstattung wird geprüft. Status erneut aktualisieren.')
                return data
        status = data.get('status','UNKNOWN')
        end = data.get('billing_info',{}).get('next_billing_time')
        with dbconn() as db:
            db.execute('UPDATE billing_subscriptions SET status=CASE WHEN status=\'SANDBOX_RESET\' AND ?=\'APPROVAL_PENDING\' THEN status ELSE ? END,current_period_end=?,updated_at=? WHERE provider=? AND external_subscription_id=? AND status NOT IN (\'REFUND_REVIEW\',\'DOWNGRADE_PAID\',\'DOWNGRADE_CANCELLED\')',(status,status,end,datetime.now(timezone.utc).isoformat(),'paypal_sandbox',ident))
        return data

    def sync_archived(row):
        """Keep archived sandbox attempts for late activation checks.

        Only a missing subscription on the subscription GET is expected here.
        Authentication, plan mismatches and other failures remain visible.
        """
        try:
            return sync(row)
        except PayPalError as exc:
            if row['status'] != 'SANDBOX_RESET' or (exc.provider_status, exc.stage, exc.code) != (404, 'Abonnement abrufen', 'RESOURCE_NOT_FOUND'):
                raise
            # Re-read to avoid swallowing an error for a concurrently activated row.
            with dbconn() as db:
                current = db.execute('SELECT status FROM billing_subscriptions WHERE provider=? AND external_subscription_id=?', ('paypal_sandbox', row['external_subscription_id'])).fetchone()
            if not current or current['status'] != 'SANDBOX_RESET':
                raise
            return None

    def validate_plan(remote, plan):
        cycles = remote.get('billing_cycles',[])
        cycle = cycles[0] if len(cycles)==1 else {}
        price = cycle.get('pricing_scheme',{}).get('fixed_price',{})
        from decimal import Decimal, InvalidOperation
        try:
            valid_price = Decimal(str(price.get('value'))) == Decimal(str(plan['monthly_eur']))
        except InvalidOperation:
            valid_price = False
        if not (remote.get('status')=='ACTIVE' and cycle.get('tenure_type')=='REGULAR' and cycle.get('total_cycles')==0 and cycle.get('frequency')=={'interval_unit':'MONTH','interval_count':1} and price.get('currency_code')=='EUR' and valid_price and remote.get('payment_preferences',{}).get('setup_fee',{}).get('value','0') in ('0','0.0','0.00') and not remote.get('taxes',{}).get('percentage','0') not in ('0','0.0','0.00')):
            raise HTTPException(409,'PayPal Tarif muss dem angezeigten Monatsbetrag ohne Zusatzgebühren entsprechen.')
        return True

    @app.post('/api/billing/paypal/diagnose')
    def diagnose(req: Checkout, user: dict = Depends(current_user)):
        if not config():
            raise HTTPException(503, ' · '.join(setup_issues()))
        plan = next((p for p in plans if p['code'] == req.plan_code), None)
        if not plan or not re.fullmatch(r'P-[A-Za-z0-9-]+', plan_id(req.plan_code)):
            raise HTTPException(400, 'Plan-ID fehlt oder ist ungültig.')
        remote = call('GET', '/v1/billing/plans/' + plan_id(req.plan_code))
        validate_plan(remote, plan)
        return {'message': f'Sandbox-Anmeldung erfolgreich. Tarif aktiv: {plan["monthly_eur"]:.2f} EUR pro Monat. Dieser Verbindungstest erstellt bewusst kein Abonnement.'}

    @app.get('/api/billing/overview')
    def overview(user: dict = Depends(current_user)):
        subs = rows(user['id'])
        active = [r for r in subs if r['status'] == 'ACTIVE']
        blocking = [r for r in subs if r['status'] not in TERMINAL]
        with dbconn() as db:
            guard = db.execute('SELECT owner_id FROM billing_checkout_guard WHERE owner_id=?',(user['id'],)).fetchone()
        selected = active[0] if active else (blocking[0] if blocking else None)
        plan = next((p for p in plans if selected and p['code']==selected['plan_code']),None)
        return {'billing_enabled':bool(config()), 'setup_issues':setup_issues(), 'mode':'sandbox',
                'storage_backend':storage_backend, 'storage_persistent':storage_persistent,
                'missing_review_allowed':user.get('auth_type')=='admin_token' and user['id']=='owner',
                'revision_allowed':False,
                'customer_billing':customer_billing_enabled() and storage_backend=='postgres' and storage_persistent,
                'owner_recovery_allowed':storage_persistent and user.get('auth_type')=='admin_token' and user['id']=='owner',
                'current_plan':plan['name'] if plan else 'Kein Testabo', 'subscription_status':selected['status'] if selected else 'NONE',
                'membership':selected, 'checkout_blocked':bool(blocking or guard), 'checkout_guard':bool(guard),
                'active_count':len(active), 'pending_count':sum(r['status']=='APPROVAL_PENDING' for r in subs),
                'draft_plans':[dict(p,checkout_ready=bool(config() and re.fullmatch(r'P-[A-Za-z0-9-]+', plan_id(p['code'])))) for p in plans if p['code']=='starter'],
                'currency':'EUR','subscriptions':subs, 'entitlements_enforced':tariff_access(dbconn,user)['enforced'], 'entitlements':tariff_access(dbconn,user)}


    class SubscriptionAction(BaseModel):
        subscription_id: str

    def owned_subscription(req, user):
        row = next((r for r in rows(user['id']) if r['external_subscription_id']==req.subscription_id),None)
        if not row:
            raise HTTPException(404,'Abonnement nicht gefunden.')
        return row

    @app.post('/api/billing/paypal/switch-preview')
    def switch_preview(req: Checkout, user: dict = Depends(current_user)):
        from app.proration import estimate, parse_date
        from decimal import Decimal
        active = [r for r in rows(user['id']) if r['status']=='ACTIVE']
        if len(active)!=1:
            raise HTTPException(409,'Genau ein aktives Testabo erforderlich.')
        row = active[0]
        old = next((p for p in plans if p['code']==row['plan_code']),None)
        new = next((p for p in plans if p['code']==req.plan_code),None)
        if not old or not new or old['code']==new['code']:
            raise HTTPException(400,'Bitte einen anderen Tarif wählen.')
        for p in (old,new):
            if not re.fullmatch(r'P-[A-Za-z0-9-]+',plan_id(p['code'])):
                raise HTTPException(409,'Tarif nicht eingerichtet.')
        data = sync(row)
        if data.get('status')!='ACTIVE' or data.get('plan_id')!=plan_id(row['plan_code']):
            raise HTTPException(409,'Testabo nicht mehr aktiv oder Tarifwechsel bereits bestätigt.')
        source = call('GET','/v1/billing/plans/'+plan_id(old['code']))
        target = call('GET','/v1/billing/plans/'+plan_id(new['code']))
        validate_plan(source,old); validate_plan(target,new)
        if not source.get('product_id') or source.get('product_id')!=target.get('product_id'):
            raise HTTPException(409,'Beide Tarife müssen zum selben PayPal-Produkt gehören.')
        info = data.get('billing_info',{})
        last = info.get('last_payment',{})
        try:
            amount=last.get('amount',{})
            if amount.get('currency_code')!='EUR' or Decimal(str(amount.get('value'))) != Decimal(str(old['monthly_eur'])):
                raise ValueError('Letzte Zahlung entspricht nicht dem Tarif.')
            start=parse_date(last['time']); end=parse_date(info['next_billing_time'])
            now=datetime.now(timezone.utc)
            delta=estimate(old['monthly_eur'],new['monthly_eur'],start,end,now)
        except (ValueError,TypeError,KeyError,AttributeError,ArithmeticError):
            raise HTTPException(409,'Abrechnungszeitraum oder letzte Zahlung nicht eindeutig. Keine sichere Schätzung möglich.')
        return {'old_plan':old['name'],'new_plan':new['name'],'next_monthly_eur':str(new['monthly_eur']),
                'estimated_difference_eur':str(delta),'next_billing_time':end.isoformat(),
                'estimate_only':True,'executed':False}

    def revision_allowed(user):
        owner = user.get('id') == 'owner' and user.get('auth_type') == 'admin_token'
        customer = bool(user.get('id')) and user.get('id') != 'owner' and user.get('auth_type') == 'session' and customer_billing_enabled()
        return (owner or customer) and storage_backend == 'postgres' and storage_persistent and config()

    def revision_owner(user):
        if not revision_allowed(user):
            raise HTTPException(403,'Tarifwechsel in der Sandbox nicht freigegeben.')

    @app.get('/api/billing/paypal/revisions')
    def revisions(user: dict = Depends(current_user)):
        revision_owner(user)
        with dbconn() as db:
            return {'changes':[dict(r) for r in db.execute('SELECT id,subscription_id,old_code,new_code,effective_at,state,created_at FROM billing_plan_changes WHERE owner_id=? ORDER BY created_at DESC LIMIT 20',(user['id'],)).fetchall()]}

    @app.post('/api/billing/paypal/revision-check')
    def revision_check(req: SubscriptionAction, user: dict = Depends(current_user)):
        revision_owner(user)
        sync(owned_subscription(req,user))
        return {'ok':True}

    @app.get('/api/billing/paypal/payment-events')
    def payment_events(user: dict = Depends(current_user)):
        revision_owner(user)
        with dbconn() as db:
            return {'events':[dict(r) for r in db.execute('SELECT event_type,subscription_id,amount,currency,event_time FROM billing_payment_events WHERE owner_id=? ORDER BY event_time DESC LIMIT 50',(user['id'],)).fetchall()]}

    class RevisionStart(Checkout):
        retry: bool = False

    class RevisionFinish(SubscriptionAction):
        attempt: str

    def verify_reversed_period(row, user, period_end):
        """A settled return to the original paid plan can start another cycle.

        Only the existing single-upgrade/reversal workflow is supported here.
        Never treat an unconfirmed refund as a credit or issue a refund twice.
        """
        from decimal import Decimal
        from app.proration import parse_date
        with dbconn() as db:
            history = db.execute("SELECT id,owner_id,old_code,effective_at FROM billing_plan_changes WHERE subscription_id=? AND state='REVERSED'", (row['external_subscription_id'],)).fetchall()
            try:
                history = [h for h in history if parse_date(h['effective_at']) == parse_date(period_end)]
            except (ValueError,TypeError,AttributeError):
                raise HTTPException(409,'Historischer Abrechnungszeitraum unklar. Kein neuer Wechsel.')
            settled=[]
            for h in history:
                paid=db.execute("SELECT * FROM billing_upgrade_orders WHERE change_id=? AND owner_id=? AND state='PAID'",(h['id'],user['id'])).fetchone()
                refund=db.execute("SELECT * FROM billing_upgrade_refunds WHERE change_id=? AND owner_id=? AND state='COMPLETED'",(h['id'],user['id'])).fetchone()
                if h['owner_id']!=user['id'] or h['old_code']!=row['plan_code'] or not paid or not refund:
                    raise HTTPException(409,'Vorheriger Rückwechsel nicht vollständig abgerechnet. Kein neuer Wechsel.')
                settled.append((dict(paid),dict(refund)))
        for paid,refund in settled:
            try:
                if not (paid['subscription_id']==row['external_subscription_id'] and parse_date(paid['period_end'])==parse_date(period_end) and paid['capture_id']==refund['capture_id'] and re.fullmatch('[A-Z0-9]{1,40}',paid['capture_id'] or '') and re.fullmatch('[A-Z0-9]{1,40}',refund['refund_id'] or '') and Decimal('0')<Decimal(refund['amount'])<=Decimal(paid['amount'])):
                    raise ValueError()
                remote=call('GET','/v2/payments/refunds/'+refund['refund_id'])
                capture=call('GET','/v2/payments/captures/'+paid['capture_id'])
                expected='REFUNDED' if Decimal(refund['amount'])==Decimal(paid['amount']) else 'PARTIALLY_REFUNDED'
                if not (remote['id']==refund['refund_id'] and remote['status']=='COMPLETED' and remote['amount']['currency_code']=='EUR' and Decimal(remote['amount']['value'])==Decimal(refund['amount']) and capture['id']==paid['capture_id'] and capture['status']==expected and capture['amount']['currency_code']=='EUR' and Decimal(capture['amount']['value'])==Decimal(paid['amount'])):
                    raise ValueError()
                # Where PayPal returns the parent link, verify the original capture too.
                parents=[x.get('href','') for x in remote.get('links',[]) if x.get('rel')=='up']
                if parents and not any(urlsplit(x).path=='/v2/payments/captures/'+paid['capture_id'] for x in parents):
                    raise ValueError()
            except (KeyError,ValueError,TypeError,AttributeError,ArithmeticError):
                raise HTTPException(409,'Vorherige Erstattung bei PayPal nicht eindeutig bestätigt. Kein neuer Wechsel.')
        return {h['id'] for h in history}

    @app.get('/api/billing/paypal/instant-history')
    def instant_history(user: dict = Depends(current_user)):
        revision_owner(user)
        with dbconn() as db:
            entries=db.execute("""SELECT c.id,c.old_code,c.new_code,c.state AS change_state,c.effective_at,
                o.amount AS paid_amount,o.state AS payment_state,o.created_at AS payment_created_at,
                r.amount AS refund_amount,r.state AS refund_state,r.created_at AS refund_created_at
                FROM billing_plan_changes c JOIN billing_upgrade_orders o ON o.change_id=c.id AND o.owner_id=c.owner_id
                LEFT JOIN billing_upgrade_refunds r ON r.change_id=c.id AND r.owner_id=c.owner_id
                WHERE c.owner_id=? ORDER BY o.created_at DESC LIMIT 50""",(user['id'],)).fetchall()
        return {'entries':[dict(e) for e in entries]}

    @app.post('/api/billing/paypal/revision-native-start')
    def revision_native_start(req: RevisionStart, user: dict = Depends(current_user)):
        revision_owner(user)
        active=[r for r in rows(user['id']) if r['status']=='ACTIVE']
        if len(active)!=1 or any(r['status'] not in TERMINAL and r['status']!='ACTIVE' for r in rows(user['id'])):
            raise HTTPException(409,'Genau ein aktives Abo und kein offener Kauf erforderlich.')
        row=active[0]; ident=row['external_subscription_id']
        preview=switch_preview(req,user)
        nonce=uuid.uuid4().hex; pid=plan_id(req.plan_code)
        verified=verify_reversed_period(row, user, preview['next_billing_time'])
        with dbconn() as db:
            from app.proration import parse_date
            history=db.execute("SELECT id,effective_at FROM billing_plan_changes WHERE subscription_id=? AND state='REVERSED'",(ident,)).fetchall()
            if {h['id'] for h in history if parse_date(h['effective_at'])==parse_date(preview['next_billing_time'])}!=verified:
                raise HTTPException(409,'Abrechnung hat sich geändert. Bitte erneut prüfen.')
            existing=db.execute("SELECT * FROM billing_plan_changes WHERE subscription_id=? AND state IN ('REQUESTED','AWAITING','UNCERTAIN','CONFIRMED')",(ident,)).fetchone()
            if existing:
                if not req.retry or existing['state'] not in ('AWAITING','UNCERTAIN') or existing['owner_id']!=user['id'] or existing['old_code']!=row['plan_code'] or existing['new_code']!=req.plan_code or existing['target_plan_id']!=pid:
                    raise HTTPException(409,'Offener Tarifwechsel: nur denselben ungeklärten Wechsel ausdrücklich erneut bestätigen.')
                acquired=db.execute("UPDATE billing_plan_changes SET state='REQUESTED',approval_url=?,effective_at=? WHERE id=? AND state=? AND COALESCE(approval_url,'')=? RETURNING id",(nonce,preview['next_billing_time'],existing['id'],existing['state'],existing['approval_url'] or '')).fetchone()
            else:
                if req.retry: raise HTTPException(409,'Kein offener Wechsel vorhanden. Bitte Ansicht aktualisieren.')
                acquired=db.execute("INSERT INTO billing_plan_changes(id,owner_id,subscription_id,old_code,new_code,target_plan_id,effective_at,state,approval_url,created_at) VALUES(?,?,?,?,?,?,?,'REQUESTED',?,?) ON CONFLICT DO NOTHING RETURNING id",(uuid.uuid4().hex,user['id'],ident,row['plan_code'],req.plan_code,pid,preview['next_billing_time'],nonce,datetime.now(timezone.utc).isoformat())).fetchone()
            if not acquired: raise HTTPException(409,'Ein Tarifwechsel läuft bereits.')
        return {'subscription_id':ident,'plan_id':pid,'attempt':nonce}

    @app.post('/api/billing/paypal/revision-native-finish')
    def revision_native_finish(req: RevisionFinish, user: dict = Depends(current_user)):
        revision_owner(user)
        row=owned_subscription(req,user)
        # Browser callbacks never grant rights. Release the attempt only after a provider read.
        sync(row)
        with dbconn() as db:
            db.execute("UPDATE billing_plan_changes SET state='UNCERTAIN',approval_url=NULL WHERE owner_id=? AND subscription_id=? AND state='REQUESTED' AND approval_url=?",(user['id'],req.subscription_id,req.attempt))
        return {'ok':True}

    # First instant upgrade experiment: owner only, one settled upgrade per period.
    # The recurring subscription stays unchanged; a separate Orders v2 capture pays the difference.
    class InstantUpgrade(BaseModel):
        change_id: str

    def upgrade_context(req, user):
        from app.proration import parse_date, estimate
        from decimal import Decimal
        from datetime import timedelta
        from urllib.parse import urlencode
        revision_owner(user)
        with dbconn() as db:
            change=db.execute("SELECT * FROM billing_plan_changes WHERE id=? AND owner_id=?",(req.change_id,user['id'])).fetchone()
        if not change or change['state']!='CONFIRMED':
            raise HTTPException(409,'Nur ein bereits bei PayPal bestätigtes Upgrade kann sofort bezahlt werden.')
        ident=change['subscription_id']
        row=owned_subscription(SubscriptionAction(subscription_id=ident),user)
        if row['status']!='ACTIVE' or row['plan_code']!=change['old_code'] or len([r for r in rows(user['id']) if r['status'] not in TERMINAL])!=1:
            raise HTTPException(409,'Kein eindeutiges aktives Testabo.')
        remote=sync(row)
        old=next(p for p in plans if p['code']==change['old_code'])
        new=next(p for p in plans if p['code']==change['new_code'])
        if Decimal(str(new['monthly_eur']))<=Decimal(str(old['monthly_eur'])):
            raise HTTPException(409,'Sofortige Rückerstattungen sind noch nicht verfügbar.')
        for p in (old,new): validate_plan(call('GET','/v1/billing/plans/'+plan_id(p['code'])),p)
        try:
            info=remote['billing_info']; last=info['last_payment']; start=parse_date(last['time']); end=parse_date(change['effective_at']); now=datetime.now(timezone.utc)
            payer=remote['subscriber']['payer_id']
            if not (remote['status']=='ACTIVE' and remote['plan_id']==change['target_plan_id'] and parse_date(info['next_billing_time'])==end): raise ValueError("PayPal validation")
            if not (last['amount']['currency_code']=='EUR' and Decimal(last['amount']['value'])==Decimal(str(old['monthly_eur']))): raise ValueError("PayPal validation")
            if not (payer and start<=now<end and timedelta(days=27)<=end-start<=timedelta(days=32)): raise ValueError("PayPal validation")
            if not (now+timedelta(minutes=30)<end): raise ValueError("PayPal validation")
            outstanding=info.get('outstanding_balance',{})
            if not (Decimal(outstanding.get('value','0'))==0): raise ValueError("PayPal validation")
            params=urlencode({'start_time':(start-timedelta(minutes=2)).strftime('%Y-%m-%dT%H:%M:%SZ'),'end_time':now.strftime('%Y-%m-%dT%H:%M:%SZ')})
            tx=call('GET','/v1/billing/subscriptions/'+ident+'/transactions?'+params).get('transactions',[])
            matches=[t for t in tx if t.get('status')=='COMPLETED' and t.get('amount_with_breakdown',{}).get('gross_amount',{}).get('currency_code')=='EUR' and Decimal(t['amount_with_breakdown']['gross_amount']['value'])==Decimal(str(old['monthly_eur'])) and abs((parse_date(t['time'])-start).total_seconds())<=120]
            if not (len(matches)==1): raise ValueError("PayPal validation")
            amount=estimate(old['monthly_eur'],new['monthly_eur'],start,end,now)
            if not (amount>0): raise ValueError("PayPal validation")
        except (AssertionError, KeyError, ValueError, TypeError, ArithmeticError):
            raise HTTPException(409,'Bezahlter Zeitraum nicht eindeutig bestätigt. Keine zusätzliche Zahlung.')
        return change, str(amount), payer

    @app.post('/api/billing/paypal/instant-quote')
    def instant_quote(req: InstantUpgrade,user:dict=Depends(current_user)):
        change, amount, payer=upgrade_context(req,user)
        with dbconn() as db:
            saved=db.execute('SELECT * FROM billing_upgrade_orders WHERE change_id=?',(change['id'],)).fetchone()
        return {'amount':saved['amount'] if saved else amount,'state':saved['state'] if saved else 'NEW','period_end':change['effective_at'],'effective_plan':change['new_code'] if saved and saved['state']=='PAID' else change['old_code']}

    @app.post('/api/billing/paypal/instant-order')
    def instant_order(req: InstantUpgrade,user:dict=Depends(current_user)):
        from app.proration import parse_date
        from datetime import timedelta
        change,amount,payer=upgrade_context(req,user)
        with dbconn() as db:
            db.execute("INSERT INTO billing_upgrade_orders(change_id,owner_id,subscription_id,amount,period_end,created_at,payer_id,state) VALUES(?,?,?,?,?,?,?,'CREATING') ON CONFLICT DO NOTHING",(change['id'],user['id'],change['subscription_id'],amount,change['effective_at'],datetime.now(timezone.utc).isoformat(),payer))
            saved=db.execute('SELECT * FROM billing_upgrade_orders WHERE change_id=?',(change['id'],)).fetchone()
        if saved['state']=='PAID': raise HTTPException(409,'Differenz bereits bezahlt.')
        if datetime.now(timezone.utc)-parse_date(saved['created_at'])>timedelta(minutes=20):
            raise HTTPException(409,'Zahlungsangebot abgelaufen. Keine erneute Abbuchung; Inhaberprüfung erforderlich.')
        if saved['order_id']: return {'order_id':saved['order_id']}
        order=call('POST','/v2/checkout/orders',{'intent':'CAPTURE','purchase_units':[{'reference_id':change['id'],'custom_id':change['id'],'amount':{'currency_code':'EUR','value':saved['amount']},'description':'TimeSave Social anteiliges Upgrade (Sandbox)'}],'application_context':{'shipping_preference':'NO_SHIPPING','user_action':'PAY_NOW'}},request_id='u-'+change['id'])
        ident=order.get('id','')
        if not re.fullmatch('[A-Z0-9]{8,40}',ident): raise HTTPException(502,'Ungültige PayPal Order-ID.')
        with dbconn() as db:
            db.execute("UPDATE billing_upgrade_orders SET order_id=?,state='OPEN' WHERE change_id=? AND order_id IS NULL",(ident,change['id']))
            saved=db.execute('SELECT * FROM billing_upgrade_orders WHERE change_id=?',(change['id'],)).fetchone()
        if saved['order_id']!=ident: raise HTTPException(409,'Order-Konflikt. Keine Zahlung auslösen.')
        return {'order_id':ident}

    @app.post('/api/billing/paypal/instant-capture')
    def instant_capture(req: InstantUpgrade,user:dict=Depends(current_user)):
        from decimal import Decimal
        from app.proration import parse_date
        from datetime import timedelta
        revision_owner(user)
        with dbconn() as db:
            saved=db.execute('SELECT * FROM billing_upgrade_orders WHERE change_id=? AND owner_id=?',(req.change_id,user['id'])).fetchone()
        if not saved or not saved['order_id']: raise HTTPException(409,'Keine zugeordnete Zahlung.')
        if saved['state']=='PAID': return {'ok':True,'amount':saved['amount']}
        path='/v2/checkout/orders/'+saved['order_id']; order=call('GET',path)
        def check_order(order):
            try:
                unit,=order['purchase_units']
                payer=order.get('payer',{}).get('payer_id') or order.get('payment_source',{}).get('paypal',{}).get('account_id')
                if not (order['id']==saved['order_id'] and order['intent']=='CAPTURE' and unit['custom_id']==req.change_id and unit['reference_id']==req.change_id): raise ValueError("PayPal validation")
                if not (payer==saved['payer_id'] and unit['amount']['currency_code']=='EUR' and Decimal(unit['amount']['value'])==Decimal(saved['amount'])): raise ValueError("PayPal validation")
                return unit
            except (AssertionError,KeyError,ValueError,TypeError,ArithmeticError): raise HTTPException(409,'PayPal Order stimmt nicht mit dem Upgrade überein.')
        check_order(order)
        if order['status']=='APPROVED':
            upgrade_context(req,user)
            if datetime.now(timezone.utc)-parse_date(saved['created_at'])>timedelta(minutes=20): raise HTTPException(409,'Zahlungsangebot abgelaufen. Keine Abbuchung.')
            order=call('POST',path+'/capture',{},request_id='c-'+req.change_id)
            order=call('GET',path)
        unit=check_order(order)
        try:
            cap,=unit['payments']['captures']
            if not (order['status']=='COMPLETED' and cap['status']=='COMPLETED' and cap['amount']['currency_code']=='EUR' and Decimal(cap['amount']['value'])==Decimal(saved['amount']) and cap['id']): raise ValueError("PayPal validation")
        except (AssertionError,KeyError,ValueError,TypeError,ArithmeticError): raise HTTPException(409,'Zahlung noch nicht eindeutig abgeschlossen. Status erneut prüfen.')
        with dbconn() as db:
            db.execute("UPDATE billing_upgrade_orders SET state='PAID',capture_id=? WHERE change_id=? AND owner_id=?",(cap['id'],req.change_id,user['id']))
        if customer_billing_enabled():
            sync(owned_subscription(SubscriptionAction(subscription_id=saved['subscription_id']),user))
        return {'ok':True,'amount':saved['amount']}


    # Sandbox reversal of a single paid upgrade, back to its original plan.
    # Never refund a recurring sale or accept a capture/amount from the browser.
    def refund_context(req, user):
        from decimal import Decimal
        from datetime import timedelta
        from app.proration import parse_date, estimate
        revision_owner(user)
        with dbconn() as db:
            change=db.execute("SELECT * FROM billing_plan_changes WHERE id=? AND owner_id=?",(req.change_id,user['id'])).fetchone()
            paid=db.execute("SELECT * FROM billing_upgrade_orders WHERE change_id=? AND owner_id=? AND state='PAID'",(req.change_id,user['id'])).fetchone()
            refund=db.execute("SELECT * FROM billing_upgrade_refunds WHERE change_id=? AND owner_id=?",(req.change_id,user['id'])).fetchone()
        if not change or not paid or change['state'] not in ('CONFIRMED','REVERSED') or not paid['capture_id'] or not paid['order_id']:
            raise HTTPException(409,'Keine eindeutig bezahlte Upgrade-Differenz vorhanden.')
        if refund and refund['state']=='COMPLETED': return change,paid,refund,None,None
        ident=change['subscription_id']; row=owned_subscription(SubscriptionAction(subscription_id=ident),user)
        remote=call('GET','/v1/billing/subscriptions/'+ident)
        old=next(p for p in plans if p['code']==change['old_code']); new=next(p for p in plans if p['code']==change['new_code'])
        try:
            now=datetime.now(timezone.utc); end=parse_date(change['effective_at']); info=remote['billing_info']; last=info['last_payment']; start=parse_date(last['time'])
            if not (row['status']=='ACTIVE' and row['plan_code']==change['old_code'] and remote['id']==ident and remote['status']=='ACTIVE' and remote['subscriber']['payer_id']==paid['payer_id'] and paid['subscription_id']==ident and paid['period_end']==change['effective_at'] and parse_date(info['next_billing_time'])==end and now+timedelta(minutes=30)<end and timedelta(days=27)<=end-start<=timedelta(days=32) and last['amount']['currency_code']=='EUR' and Decimal(last['amount']['value'])==Decimal(str(old['monthly_eur'])) and Decimal(info.get('outstanding_balance',{}).get('value','0'))==0): raise ValueError()
            if remote['plan_id'] not in (plan_id(old['code']),change['target_plan_id']) or plan_id(new['code'])!=change['target_plan_id']: raise ValueError()
            if not refund and remote['plan_id']!=change['target_plan_id']: raise ValueError()
            amount=min(Decimal(paid['amount']),-estimate(new['monthly_eur'],old['monthly_eur'],start,end,now))
            if amount<=0: raise ValueError()
            for key in ('capture_id','order_id'):
                if not re.fullmatch('[A-Z0-9]{1,40}',paid[key]): raise ValueError()
        except (KeyError,ValueError,TypeError,ArithmeticError):
            raise HTTPException(409,'Laufzeit, Zahlung oder Tarif nicht eindeutig. Keine Erstattung ausgelöst.')
        # Verify the original captured order belongs to this buyer and this change.
        order=call('GET','/v2/checkout/orders/'+paid['order_id'])
        try:
            unit,=order['purchase_units']; cap,=unit['payments']['captures']
            payer=order.get('payer',{}).get('payer_id') or order.get('payment_source',{}).get('paypal',{}).get('account_id')
            if not (order['id']==paid['order_id'] and order['status']=='COMPLETED' and payer==paid['payer_id'] and unit['reference_id']==change['id'] and unit['custom_id']==change['id'] and cap['id']==paid['capture_id'] and cap['amount']['currency_code']=='EUR' and Decimal(cap['amount']['value'])==Decimal(paid['amount'])): raise ValueError()
        except (KeyError,ValueError,TypeError,ArithmeticError): raise HTTPException(409,'Ursprüngliche Upgrade-Zahlung nicht eindeutig zugeordnet.')
        return change,paid,refund,remote,amount

    @app.post('/api/billing/paypal/refund-quote')
    def refund_quote(req: InstantUpgrade,user:dict=Depends(current_user)):
        revision_owner(user)
        with dbconn() as db:
            available=db.execute("SELECT 1 FROM billing_upgrade_orders WHERE change_id=? AND owner_id=? AND state='PAID'",(req.change_id,user['id'])).fetchone()
        if not available: return {'eligible':False}
        change,paid,refund,remote,amount=refund_context(req,user)
        return {'eligible':True,'amount':refund['amount'] if refund else str(amount),'state':refund['state'] if refund else 'NEW','target_code':change['old_code'],'ready':bool(remote and remote['plan_id']==plan_id(change['old_code']))}

    @app.post('/api/billing/paypal/refund-revise')
    def refund_revise(req: InstantUpgrade,user:dict=Depends(current_user)):
        change,paid,refund,remote,amount=refund_context(req,user)
        if refund: raise HTTPException(409,'Rückwechsel bereits begonnen. Status prüfen; keinen zweiten Wechsel starten.')
        source=call('GET','/v1/billing/plans/'+change['target_plan_id']); target=call('GET','/v1/billing/plans/'+plan_id(change['old_code']))
        validate_plan(source,next(p for p in plans if p['code']==change['new_code'])); validate_plan(target,next(p for p in plans if p['code']==change['old_code']))
        if not source.get('product_id') or source['product_id']!=target.get('product_id'): raise HTTPException(409,'Tarife gehören nicht zum selben Produkt.')
        capture=call('GET','/v2/payments/captures/'+paid['capture_id'])
        if capture.get('id')!=paid['capture_id'] or capture.get('status')!='COMPLETED' or capture.get('amount')!={'currency_code':'EUR','value':paid['amount']}: raise HTTPException(409,'Upgrade-Zahlung nicht vollständig verfügbar.')
        with dbconn() as db:
            acquired=db.execute("INSERT INTO billing_upgrade_refunds(change_id,owner_id,capture_id,amount,state,created_at,request_id) VALUES(?,?,?,?,'REVISING',?,?) ON CONFLICT DO NOTHING RETURNING change_id",(change['id'],user['id'],paid['capture_id'],str(amount),datetime.now(timezone.utc).isoformat(),uuid.uuid4().hex)).fetchone()
            if not acquired: raise HTTPException(409,'Rückwechsel läuft bereits.')
        return {'subscription_id':change['subscription_id'],'plan_id':plan_id(change['old_code'])}

    @app.post('/api/billing/paypal/refund-execute')
    def refund_execute(req: InstantUpgrade,user:dict=Depends(current_user)):
        from decimal import Decimal
        change,paid,refund,remote,amount=refund_context(req,user)
        if not refund: raise HTTPException(409,'Rückwechsel zuerst bestätigen.')
        if refund['state']=='COMPLETED': return {'ok':True,'amount':refund['amount']}
        if remote['plan_id']!=plan_id(change['old_code']): raise HTTPException(409,'PayPal hat den ursprünglichen Tarif noch nicht bestätigt.')
        if refund['refund_id']:
            result=call('GET','/v2/payments/refunds/'+refund['refund_id'])
        else:
            if refund['state']!='REVISING': raise HTTPException(409,'Erstattungsantwort ungeklärt. In PayPal prüfen; keine Wiederholung.')
            capture=call('GET','/v2/payments/captures/'+paid['capture_id'])
            if capture.get('id')!=paid['capture_id'] or capture.get('status')!='COMPLETED' or capture.get('amount')!={'currency_code':'EUR','value':paid['amount']}: raise HTTPException(409,'Upgrade-Zahlung bereits verändert. Keine weitere Erstattung.')
            # Persist the exact amount before contacting PayPal. Never retry an unknown POST.
            refund_amount=str(min(Decimal(refund['amount']),amount))
            with dbconn() as db:
                acquired=db.execute("UPDATE billing_upgrade_refunds SET state='SUBMITTING',amount=? WHERE change_id=? AND state='REVISING' RETURNING change_id",(refund_amount,change['id'])).fetchone()
            if not acquired: raise HTTPException(409,'Erstattung läuft bereits.')
            refund=dict(refund); refund['amount']=refund_amount
            result=call('POST','/v2/payments/captures/'+paid['capture_id']+'/refund',{'amount':{'currency_code':'EUR','value':refund_amount},'invoice_id':'refund-'+change['id']},request_id=refund['request_id'])
            rid=result.get('id','')
            if not re.fullmatch('[A-Z0-9]{1,40}',rid): raise HTTPException(502,'Erstattungs-ID fehlt. PayPal manuell prüfen.')
            with dbconn() as db:
                db.execute("UPDATE billing_upgrade_refunds SET refund_id=?,state='PENDING' WHERE change_id=? AND state='SUBMITTING'",(rid,change['id']))
            refund['refund_id']=rid
        try:
            if not (result['id']==refund['refund_id'] and result['amount']['currency_code']=='EUR' and Decimal(result['amount']['value'])==Decimal(refund['amount'])): raise ValueError()
        except (KeyError,ValueError,TypeError,ArithmeticError): raise HTTPException(409,'Erstattungsbetrag nicht eindeutig. Manuelle Prüfung erforderlich.')
        if result.get('status')!='COMPLETED': return {'ok':False,'state':result.get('status','UNKNOWN'),'amount':refund['amount']}
        with dbconn() as db:
            db.execute("UPDATE billing_upgrade_refunds SET state='COMPLETED' WHERE change_id=?",(change['id'],))
            db.execute("UPDATE billing_plan_changes SET state='REVERSED' WHERE id=? AND state='CONFIRMED'",(change['id'],))
        return {'ok':True,'amount':refund['amount']}

    def regular_refund_context(req,user):
        """Only a single downgrade of an unmodified regular payment per cycle.

        The old/new plan, original sale and refund amount are server-owned.
        Existing partially-refunded sales are deliberately not eligible.
        """
        from decimal import Decimal
        from datetime import timedelta
        from app.proration import parse_date, estimate
        revision_owner(user)
        if not customer_billing_enabled(): raise HTTPException(403,'Kundenabrechnung in der Sandbox nicht aktiviert.')
        with dbconn() as db:
            change=db.execute('SELECT * FROM billing_plan_changes WHERE id=? AND owner_id=?',(req.change_id,user['id'])).fetchone()
            saved=db.execute('SELECT * FROM billing_regular_refunds WHERE change_id=? AND owner_id=?',(req.change_id,user['id'])).fetchone()
        if not change: raise HTTPException(404,'Tarifwechsel nicht gefunden.')
        if saved: return change,saved,None,None
        if change['state']!='CONFIRMED': raise HTTPException(409,'PayPal muss den Tarifwechsel zunächst bestätigen.')
        row=owned_subscription(SubscriptionAction(subscription_id=change['subscription_id']),user)
        old=next((p for p in plans if p['code']==change['old_code']),None)
        new=next((p for p in plans if p['code']==change['new_code']),None)
        if not old or not new or Decimal(str(old['monthly_eur']))<=Decimal(str(new['monthly_eur'])): raise HTTPException(409,'Kein Downgrade einer regulären Monatszahlung.')
        if row['status']!='ACTIVE' or row['plan_code']!=old['code'] or len([r for r in rows(user['id']) if r['status'] not in TERMINAL])!=1:
            raise HTTPException(409,'Kein eindeutiges aktives Testabo.')
        ident=change['subscription_id']; data=call('GET','/v1/billing/subscriptions/'+ident)
        if data.get('id')!=ident or data.get('status')!='ACTIVE' or data.get('plan_id')!=change['target_plan_id'] or plan_id(new['code'])!=change['target_plan_id']:
            raise HTTPException(409,'PayPal-Tarif noch nicht bestätigt.')
        source=call('GET','/v1/billing/plans/'+plan_id(old['code'])); target=call('GET','/v1/billing/plans/'+plan_id(new['code']))
        validate_plan(source,old); validate_plan(target,new)
        if not source.get('product_id') or source['product_id']!=target.get('product_id'): raise HTTPException(409,'Tarife gehören nicht zum selben Produkt.')
        start,end,sale_id=paid_period(data,old['code'],change['effective_at'])
        now=datetime.now(timezone.utc)
        if now+timedelta(minutes=30)>=end: raise HTTPException(409,'Abrechnungszeitraum endet zu bald. Keine Erstattung ausgelöst.')
        # A sale lookup must independently bind the transaction to this subscription.
        sale=call('GET','/v1/payments/sale/'+sale_id)
        try:
            if not (sale['id']==sale_id and sale['billing_agreement_id']==ident and sale['state']=='completed' and sale['amount']['currency']=='EUR' and Decimal(sale['amount']['total'])==Decimal(str(old['monthly_eur'])) and abs((parse_date(sale['create_time'])-start).total_seconds())<=120 and not sale.get('payment_hold_status')): raise ValueError()
        except (KeyError,ValueError,TypeError,AttributeError,ArithmeticError): raise HTTPException(409,'Ursprüngliche PayPal-Monatszahlung nicht eindeutig oder bereits erstattet.')
        with dbconn() as db:
            previous=db.execute('SELECT 1 FROM billing_regular_refunds WHERE sale_id=?',(sale_id,)).fetchone()
            other=db.execute("SELECT 1 FROM billing_upgrade_orders WHERE subscription_id=? AND period_end=? AND state NOT IN ('PAID')",(ident,change['effective_at'])).fetchone()
            previous_upgrades=db.execute("SELECT 1 FROM billing_upgrade_orders o JOIN billing_plan_changes c ON c.id=o.change_id WHERE o.subscription_id=? AND o.period_end=? AND c.state<>'REVERSED'",(ident,change['effective_at'])).fetchone()
        if previous or other or previous_upgrades: raise HTTPException(409,'Abrechnungszeitraum bereits verändert oder ungeklärt. Keine weitere Erstattung.')
        amount=-estimate(old['monthly_eur'],new['monthly_eur'],start,end,now)
        if not 0<amount<Decimal(str(old['monthly_eur'])): raise HTTPException(409,'Keine positive anteilige Erstattung verfügbar.')
        return change,None,sale_id,str(amount)

    def read_regular_refund(saved):
        from decimal import Decimal
        if not saved['refund_id'] or not re.fullmatch(r'[A-Za-z0-9-]{3,50}',saved['refund_id']):
            raise HTTPException(409,'Erstattungsantwort ungeklärt. Keine zweite Auszahlung auslösen; PayPal prüfen.')
        result=call('GET','/v1/payments/refund/'+saved['refund_id'])
        try:
            if not (result['id']==saved['refund_id'] and result['sale_id']==saved['sale_id'] and result['amount']['currency']=='EUR' and Decimal(result['amount']['total'])==Decimal(saved['amount'])): raise ValueError()
            if result['state']!='completed': return False
            total=result.get('total_refunded_amount')
            if total and (total['currency']!='EUR' or Decimal(total.get('total',total.get('value')))!=Decimal(saved['amount'])): raise ValueError()
            # A fully refunded or otherwise invalid sale cannot fund the lower tariff.
            sale=call('GET','/v1/payments/sale/'+saved['sale_id'])
            if not (sale['id']==saved['sale_id'] and sale['billing_agreement_id']==saved['subscription_id'] and sale['state']=='partially_refunded' and sale['amount']['currency']=='EUR' and Decimal(sale['amount']['total'])==Decimal(saved['original_amount'])): raise ValueError()
            return True
        except (KeyError,ValueError,TypeError,ArithmeticError): raise HTTPException(409,'Erstattung oder ursprüngliche Zahlung nicht eindeutig bestätigt. Manuelle Prüfung erforderlich.')

    def reconcile_regular_refund(ident,data):
        """Re-read the known refund; never issue a payment from a status refresh."""
        from app.proration import parse_date
        with dbconn() as db:
            row=db.execute('SELECT * FROM billing_subscriptions WHERE provider=? AND external_subscription_id=?',('paypal_sandbox',ident)).fetchone()
            saved=db.execute("SELECT r.*,c.new_code,c.target_plan_id FROM billing_regular_refunds r JOIN billing_plan_changes c ON c.id=r.change_id AND c.owner_id=r.owner_id AND c.subscription_id=r.subscription_id WHERE r.subscription_id=? AND r.owner_id=? ORDER BY r.created_at DESC LIMIT 1",(ident,row['owner_id'])).fetchone()
        if not saved: raise HTTPException(409,'Erstattungszuordnung fehlt. Keine erneute Zahlung.')
        if not customer_billing_enabled(): raise HTTPException(409,'Sandbox-Kundenabrechnung deaktiviert. Erstattung nicht erneut auslösen.')
        if saved['state']=='DISPUTED': raise HTTPException(409,'Weitere Rückbuchung oder Erstattung gemeldet. Manuelle Prüfung erforderlich.')
        if not read_regular_refund(saved): return False
        now=datetime.now(timezone.utc); end=parse_date(saved['period_end'])
        if data.get('id')!=ident or data.get('plan_id')!=saved['target_plan_id'] or plan_id(saved['new_code'])!=saved['target_plan_id'] or data.get('status') not in ('ACTIVE','CANCELLED'):
            raise HTTPException(409,'PayPal-Tarif oder Abostatus nicht eindeutig. Erstattung nicht wiederholen.')
        if now<end:
            if data.get('status')=='ACTIVE':
                try:
                    if parse_date(data['billing_info']['next_billing_time'])!=end: raise ValueError()
                except (KeyError,ValueError,TypeError,AttributeError):
                    raise HTTPException(409,'Abrechnungszeitraum verändert. Manuelle Prüfung erforderlich.')
            status='DOWNGRADE_PAID' if data['status']=='ACTIVE' else 'DOWNGRADE_CANCELLED'
            until=saved['period_end']
        elif data['status']=='CANCELLED':
            # A missed renewal followed by cancellation needs a separate paid-period reconciliation.
            try:
                if parse_date(data['billing_info']['last_payment']['time'])>=end: raise ValueError()
            except (KeyError,ValueError,TypeError,AttributeError):
                raise HTTPException(409,'Kündigung nach möglicher Folgezahlung: Laufzeit manuell prüfen.')
            status='CANCELLED'; until=None
        else:
            start,next_end,_=paid_period(data,saved['new_code'])
            if start<end: raise HTTPException(409,'Folgezahlung noch nicht bestätigt.')
            status='ACTIVE'; until=next_end.isoformat()
        with dbconn() as db:
            # State and subscription update are atomic. Never restore an externally disputed grant.
            acquired=db.execute("UPDATE billing_regular_refunds SET state='COMPLETED' WHERE change_id=? AND state IN ('PENDING','COMPLETED') RETURNING change_id",(saved['change_id'],)).fetchone()
            if not acquired: raise HTTPException(409,'Erstattungsstatus hat sich geändert. Bitte erneut prüfen.')
            db.execute("UPDATE billing_plan_changes SET state='APPLIED' WHERE id=? AND state='CONFIRMED'",(saved['change_id'],))
            updated=db.execute("UPDATE billing_subscriptions SET plan_code=?,status=?,current_period_end=?,updated_at=? WHERE provider=? AND external_subscription_id=? AND owner_id=? AND status IN ('REFUND_REVIEW','DOWNGRADE_PAID','DOWNGRADE_CANCELLED') AND current_period_end=? RETURNING id",(saved['new_code'],status,until,now.isoformat(),'paypal_sandbox',ident,saved['owner_id'],saved['period_end'])).fetchone()
            if not updated: raise HTTPException(409,'Abrechnungsstand wurde zwischenzeitlich geändert. Bitte Status erneut prüfen.')
        return True

    @app.get('/api/billing/paypal/regular-refund-history')
    def regular_refund_history(user:dict=Depends(current_user)):
        revision_owner(user)
        if not customer_billing_enabled(): return {'entries':[]}
        with dbconn() as db:
            entries=db.execute("SELECT c.old_code,c.new_code,r.amount,r.state,r.created_at,r.period_end FROM billing_regular_refunds r JOIN billing_plan_changes c ON c.id=r.change_id AND c.owner_id=r.owner_id AND c.subscription_id=r.subscription_id WHERE r.owner_id=? ORDER BY r.created_at DESC LIMIT 50",(user['id'],)).fetchall()
        return {'entries':[dict(e) for e in entries]}

    @app.post('/api/billing/paypal/regular-refund-quote')
    def regular_refund_quote(req: InstantUpgrade,user:dict=Depends(current_user)):
        change,saved,sale_id,amount=regular_refund_context(req,user)
        return {'amount':saved['amount'] if saved else amount,'state':saved['state'] if saved else 'NEW','target_code':change['new_code'],'period_end':change['effective_at']}

    @app.post('/api/billing/paypal/regular-refund-execute')
    def regular_refund_execute(req: InstantUpgrade,user:dict=Depends(current_user)):
        from decimal import Decimal
        change,saved,sale_id,amount=regular_refund_context(req,user)
        ident=change['subscription_id']
        if not saved:
            original=next(p for p in plans if p['code']==change['old_code'])
            with dbconn() as db:
                acquired=db.execute("INSERT INTO billing_regular_refunds(change_id,owner_id,subscription_id,sale_id,amount,original_amount,period_end,state,request_id,created_at) VALUES(?,?,?,?,?,?,?,'SUBMITTING',?,?) ON CONFLICT DO NOTHING RETURNING change_id",(change['id'],user['id'],ident,sale_id,amount,str(original['monthly_eur']),change['effective_at'],uuid.uuid4().hex,datetime.now(timezone.utc).isoformat())).fetchone()
                if not acquired: raise HTTPException(409,'Erstattung bereits begonnen. Keine zweite Auszahlung.')
                locked=db.execute("UPDATE billing_subscriptions SET status='REFUND_REVIEW' WHERE provider=? AND external_subscription_id=? AND owner_id=? AND status='ACTIVE' AND plan_code=? AND current_period_end=? RETURNING id",('paypal_sandbox',ident,user['id'],change['old_code'],change['effective_at'])).fetchone()
                if not locked: raise HTTPException(409,'Abonnement hat sich verändert. Kein Geld ausgezahlt.')
                saved=db.execute('SELECT * FROM billing_regular_refunds WHERE change_id=?',(change['id'],)).fetchone()
            # The sale is a recurring PayPal transaction, not an Orders-v2 capture.
            # Never fall back to another POST after an uncertain response.
            result=call('POST','/v1/payments/sale/'+saved['sale_id']+'/refund',{'amount':{'currency':'EUR','total':saved['amount']}},request_id=saved['request_id'])
            rid=result.get('id','')
            if not re.fullmatch(r'[A-Za-z0-9-]{3,50}',rid): raise HTTPException(502,'Erstattungs-ID fehlt. PayPal prüfen; nicht wiederholen.')
            with dbconn() as db:
                db.execute("UPDATE billing_regular_refunds SET refund_id=?,state='PENDING' WHERE change_id=? AND state='SUBMITTING'",(rid,change['id']))
        if saved['state']=='DISPUTED': raise HTTPException(409,'Erstattung ungeklärt. PayPal prüfen.')
        if saved['state']=='COMPLETED' and change['state']=='APPLIED':
            return {'ok':True,'amount':saved['amount']}
        remote=call('GET','/v1/billing/subscriptions/'+ident)
        ok=reconcile_regular_refund(ident,remote)
        return {'ok':ok,'state':'COMPLETED' if ok else 'PENDING','amount':saved['amount']}

    @app.post('/api/billing/paypal/recover-owner')
    def recover_owner(req: SubscriptionAction, user: dict = Depends(current_user)):
        # Explicit recovery by the software operator only; never allow customer self-claims.
        if user.get('auth_type') != 'admin_token' or user.get('id') != 'owner':
            raise HTTPException(403, 'Nur der Systeminhaber darf ein eigenes Testabo zuordnen.')
        if not storage_persistent:
            raise HTTPException(409, 'Zuerst dauerhafte Datenbank einrichten.')
        ident = req.subscription_id.strip()
        if not re.fullmatch(r'I-[A-Za-z0-9-]+', ident):
            raise HTTPException(400, 'Ungültige Abo-ID.')
        data = call('GET','/v1/billing/subscriptions/'+ident)
        codes = [p['code'] for p in plans if plan_id(p['code']) and plan_id(p['code']) == data.get('plan_id')]
        if data.get('id') != ident or len(codes) != 1 or data.get('status') != 'ACTIVE':
            raise HTTPException(409,'Nur aktive Testabos mit eindeutig bekanntem Tarif können zugeordnet werden.')
        with dbconn() as db:
            acquired = db.execute('INSERT INTO billing_checkout_guard(owner_id,created_at) VALUES(?,?) ON CONFLICT(owner_id) DO NOTHING RETURNING owner_id',('owner',datetime.now(timezone.utc).isoformat())).fetchone()
            if not acquired:
                raise HTTPException(409,'Offener Checkout muss zuerst manuell geprüft werden.')
            existing = db.execute('SELECT owner_id FROM billing_subscriptions WHERE provider=? AND external_subscription_id=?',('paypal_sandbox',ident)).fetchone()
            if existing and existing['owner_id'] != 'owner':
                raise HTTPException(409,'Abo ist bereits einem anderen Konto zugeordnet.')
            if storage_backend=='postgres' and storage_persistent and db.execute("SELECT id FROM billing_plan_changes WHERE subscription_id=? AND state IN ('REQUESTED','AWAITING','UNCERTAIN','CONFIRMED')",(ident,)).fetchone():
                raise HTTPException(409,'Tarifwechsel läuft. Bitte Status aktualisieren statt erneut zuzuordnen.')
            other = db.execute("SELECT 1 FROM billing_subscriptions WHERE owner_id=? AND provider=? AND external_subscription_id<>? AND status NOT IN ('CANCELLED','EXPIRED','MISSING_REVIEWED','SANDBOX_RESET')",('owner','paypal_sandbox',ident)).fetchone()
            if other:
                raise HTTPException(409,'Es besteht bereits ein anderes offenes oder aktives Abo.')
            db.execute('INSERT INTO billing_subscriptions(id,owner_id,provider,external_subscription_id,plan_code,status,current_period_end,updated_at) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(provider,external_subscription_id) DO UPDATE SET status=excluded.status,plan_code=excluded.plan_code,current_period_end=excluded.current_period_end,updated_at=excluded.updated_at WHERE billing_subscriptions.owner_id=excluded.owner_id',(uuid.uuid4().hex,'owner','paypal_sandbox',ident,codes[0],'ACTIVE',data.get('billing_info',{}).get('next_billing_time'),datetime.now(timezone.utc).isoformat()))
            check = db.execute('SELECT owner_id FROM billing_subscriptions WHERE provider=? AND external_subscription_id=?',('paypal_sandbox',ident)).fetchone()
            if not check or check['owner_id'] != 'owner':
                raise HTTPException(409,'Abo konnte nicht sicher zugeordnet werden.')
            db.execute('DELETE FROM billing_checkout_guard WHERE owner_id=?',('owner',))
        return {'ok':True}

    @app.get('/api/billing/paypal/sdk-config')
    def sdk_config(user: dict = Depends(current_user)):
        if not config():
            raise HTTPException(503,'Sandbox nicht aktiviert.')
        return {'client_id':os.environ['PAYPAL_CLIENT_ID'].strip(), 'mode':'sandbox'}

    @app.post('/api/billing/paypal/native-start')
    def native_start(req: Checkout, user: dict = Depends(current_user)):
        if not config():
            raise HTTPException(503,'Sandbox nicht aktiviert.')
        plan = next((p for p in plans if p['code']==req.plan_code),None)
        pid = plan_id(req.plan_code)
        if not plan or not re.fullmatch(r'P-[A-Za-z0-9-]+',pid):
            raise HTTPException(400,'Tarif nicht eingerichtet.')
        validate_plan(call('GET','/v1/billing/plans/'+pid),plan)
        # Reconcile locally archived checkouts before starting another test.
        for row in rows(user['id']):
            if row['status']=='SANDBOX_RESET' or row['status'] in (*CANCEL_REST,*REGULAR_REFUND_STATES):
                sync_archived(row)
        nonce = uuid.uuid4().hex
        now = datetime.now(timezone.utc).isoformat()
        with dbconn() as db:
            acquired = db.execute('INSERT INTO billing_checkout_guard(owner_id,created_at) VALUES(?,?) ON CONFLICT(owner_id) DO NOTHING RETURNING owner_id',(user['id'],now)).fetchone()
            if not acquired:
                raise HTTPException(409,'Ein Checkout läuft bereits oder muss geprüft werden.')
            if db.execute("SELECT 1 FROM billing_subscriptions WHERE owner_id=? AND provider=? AND status NOT IN ('CANCELLED','EXPIRED','MISSING_REVIEWED','SANDBOX_RESET')",(user['id'],'paypal_sandbox')).fetchone():
                raise HTTPException(409,'Ein Abonnement ist bereits aktiv oder offen.')
            db.execute('INSERT INTO billing_native_intents(owner_id,nonce,plan_code,created_at) VALUES(?,?,?,?)',(user['id'],nonce,req.plan_code,now))
        return {'plan_id':pid,'custom_id':nonce}

    def native_register(ident, expected_owner=None):
        if not re.fullmatch(r'I-[A-Za-z0-9-]+',ident or ''):
            raise HTTPException(400,'Ungültige Abo-ID.')
        data = call('GET','/v1/billing/subscriptions/'+ident)
        with dbconn() as db:
            existing = db.execute('SELECT owner_id,plan_code FROM billing_subscriptions WHERE provider=? AND external_subscription_id=?',('paypal_sandbox',ident)).fetchone()
            if existing:
                if expected_owner is not None and existing['owner_id']!=expected_owner:
                    raise HTTPException(403,'Abo gehört einem anderen Konto.')
                code=existing['plan_code']
            else:
                intent=db.execute('SELECT owner_id,plan_code,nonce FROM billing_native_intents WHERE nonce=?',(data.get('custom_id',''),)).fetchone()
                if not intent or (expected_owner is not None and intent['owner_id']!=expected_owner):
                    raise HTTPException(409,'Keine passende Checkout-Zuordnung gefunden.')
                code=intent['plan_code']
            if data.get('id')!=ident or data.get('plan_id')!=plan_id(code) or data.get('plan_overridden') is True or str(data.get('quantity','1'))!='1':
                raise HTTPException(409,'PayPal Tarif stimmt nicht überein.')
            if not existing:
                # Consume the reservation exactly once, in the same transaction.
                consumed=db.execute('DELETE FROM billing_native_intents WHERE owner_id=? AND nonce=? RETURNING owner_id',(intent['owner_id'],intent['nonce'])).fetchone()
                if not consumed:
                    raise HTTPException(409,'Checkout wird bereits verarbeitet. Bitte Status aktualisieren.')
                db.execute('INSERT INTO billing_subscriptions(id,owner_id,provider,external_subscription_id,plan_code,status,current_period_end,updated_at) VALUES(?,?,?,?,?,?,?,?)',(uuid.uuid4().hex,intent['owner_id'],'paypal_sandbox',ident,code,data.get('status','UNKNOWN'),data.get('billing_info',{}).get('next_billing_time'),datetime.now(timezone.utc).isoformat()))
                db.execute('DELETE FROM billing_checkout_guard WHERE owner_id=?',(intent['owner_id'],))
        # Re-read provider state rather than trusting browser approval.
        return sync({'external_subscription_id':ident,'plan_code':code})

    @app.post('/api/billing/paypal/native-register')
    def register_native(req: SubscriptionAction, user: dict = Depends(current_user)):
        data=native_register(req.subscription_id,user['id'])
        return {'status':data.get('status'),'subscription_id':req.subscription_id}

    @app.post('/api/billing/paypal/abandon')
    def abandon(req: SubscriptionAction, user: dict = Depends(current_user)):
        row = owned_subscription(req,user)
        if row['status'] != 'APPROVAL_PENDING':
            raise HTTPException(409,'Nur offene Kaufversuche können abgebrochen werden.')
        data = sync(row)
        if data.get('status') != 'APPROVAL_PENDING':
            raise HTTPException(409,'Status geändert; bitte Mitgliedschaft prüfen.')
        call('POST','/v1/billing/subscriptions/'+row['external_subscription_id']+'/cancel',{'reason':'Offener Sandbox-Checkout auf Kundenwunsch abgebrochen'})
        result = sync(row)
        if result.get('status') not in ('CANCELLED','EXPIRED'):
            raise HTTPException(409,'PayPal hat den Abbruch noch nicht bestätigt. Kaufsperre bleibt bestehen.')
        return {'ok':True}

    @app.post('/api/billing/paypal/sandbox-reset')
    def sandbox_reset(req: SubscriptionAction, user: dict = Depends(current_user)):
        if user.get('id') != 'owner' or user.get('auth_type') != 'admin_token':
            raise HTTPException(403,'Nur der Solvetec-Inhaber darf Testkäufe lokal zurücksetzen.')
        if not config():
            raise HTTPException(503,'Nur im aktiven Sandbox-Modus verfügbar.')
        row = owned_subscription(req,user)
        if row['status'] != 'APPROVAL_PENDING':
            raise HTTPException(409,'Nur unbestätigte Testkäufe können zurückgesetzt werden.')
        with dbconn() as db:
            if db.execute('SELECT owner_id FROM billing_checkout_guard WHERE owner_id=?',(user['id'],)).fetchone():
                raise HTTPException(409,'Ungeklärter Checkout ohne sichere Zuordnung. Keine Freigabe.')
        for other in rows(user['id']):
            if other['status'] not in TERMINAL or other['status']=='SANDBOX_RESET':
                sync_archived(other)
        data = sync(row)
        def unpaid_pending(value):
            info = value.get('billing_info') or {}
            return value.get('status')=='APPROVAL_PENDING' and not info.get('last_payment') and not info.get('next_billing_time') and not value.get('subscriber',{}).get('payment_source')
        if not unpaid_pending(data):
            raise HTTPException(409,'PayPal meldet keinen eindeutig unbestätigten, unbezahlten Checkout.')
        try:
            call('POST','/v1/billing/subscriptions/'+row['external_subscription_id']+'/cancel',{'reason':'Sandbox test reset'})
        except PayPalError as exc:
            if exc.provider_status not in (404,422):
                raise
        data = sync(row)
        if data.get('status') in ('CANCELLED','EXPIRED'):
            return {'ok':True,'local_only':False}
        if not unpaid_pending(data):
            raise HTTPException(409,'Status geändert; keine lokale Freigabe.')
        with dbconn() as db:
            other = db.execute("SELECT 1 FROM billing_subscriptions WHERE owner_id=? AND provider=? AND status NOT IN ('CANCELLED','EXPIRED','MISSING_REVIEWED','SANDBOX_RESET','APPROVAL_PENDING')",(user['id'],'paypal_sandbox')).fetchone()
            if other:
                raise HTTPException(409,'Weitere ungeklärte oder aktive Mitgliedschaft vorhanden.')
            changed = db.execute("UPDATE billing_subscriptions SET status=?,updated_at=? WHERE owner_id=? AND provider=? AND external_subscription_id=? AND status='APPROVAL_PENDING' RETURNING external_subscription_id",('SANDBOX_RESET',datetime.now(timezone.utc).isoformat(),user['id'],'paypal_sandbox',req.subscription_id)).fetchone()
            if not changed:
                raise HTTPException(409,'Status geändert; keine Freigabe.')
        return {'ok':True,'local_only':True,'message':'Nur lokal archiviert. Alten PayPal-Link nicht mehr verwenden; PayPal hat keine Kündigung bestätigt.'}

    @app.post('/api/billing/paypal/cancel')
    def cancel(req: SubscriptionAction, user: dict = Depends(current_user)):
        row = owned_subscription(req,user)
        if row['status'] in ('REFUND_REVIEW','CANCELLED_REVIEW','CANCELLED_PAID','DOWNGRADE_CANCELLED'):
            raise HTTPException(409,'Zahlung oder Kündigung bereits in Prüfung. Bitte Status aktualisieren.')
        if storage_backend=='postgres' and storage_persistent:
            with dbconn() as db:
                pending=db.execute("SELECT id FROM billing_plan_changes WHERE subscription_id=? AND state IN ('REQUESTED','AWAITING','UNCERTAIN','CONFIRMED')",(row['external_subscription_id'],)).fetchone()
            if pending:
                raise HTTPException(409,'Offener Tarifwechsel: Kündigung im PayPal-Sandbox-Konto prüfen.')
        data = sync(row)
        if data.get('status') not in ('ACTIVE','SUSPENDED','APPROVED'):
            raise HTTPException(409,'Dieses Abonnement kann hier nicht gekündigt werden.')
        call('POST','/v1/billing/subscriptions/'+row['external_subscription_id']+'/cancel',{'reason':'Kündigung durch Kontoinhaber in TimeSave Social Sandbox'})
        if customer_billing_enabled() and storage_backend=='postgres' and storage_persistent:
            with dbconn() as db:
                db.execute("UPDATE billing_subscriptions SET status='CANCELLED_REVIEW' WHERE provider=? AND external_subscription_id=? AND status='ACTIVE'",('paypal_sandbox',row['external_subscription_id']))
        result=sync(row)
        if result.get('status')!='CANCELLED':
            raise HTTPException(409,'PayPal-Kündigung noch nicht bestätigt. Bitte Status aktualisieren.')
        return {'ok':True}

    @app.post('/api/billing/paypal/finish-owner-migration')
    def finish_owner_migration(req: SubscriptionAction, user: dict = Depends(current_user)):
        # Only the free operator account may waive its remaining sandbox test period.
        if user.get('id') != 'owner' or user.get('auth_type') != 'admin_token':
            raise HTTPException(403, 'Nur der Inhaber darf die Sandbox-Migration abschließen.')
        if os.getenv('STRIPE_MODE') != 'sandbox' or os.getenv('PAYPAL_MODE', 'sandbox') != 'sandbox':
            raise HTTPException(409, 'Nur in der Sandbox verfügbar.')
        row = owned_subscription(req, user)
        ident = row['external_subscription_id']
        if row['status'] not in CANCEL_REST or not re.fullmatch(r'I-[A-Za-z0-9-]+', ident):
            raise HTTPException(409, 'Nur gekündigte Testabos mit Restlaufzeit sind zulässig.')
        remote = call('GET', '/v1/billing/subscriptions/' + ident)
        if remote.get('id') != ident or remote.get('status') != 'CANCELLED':
            raise HTTPException(409, 'PayPal hat die Kündigung nicht bestätigt. Keine Freigabe.')
        with dbconn() as db:
            changed = db.execute("UPDATE billing_subscriptions SET status='CANCELLED',updated_at=? WHERE owner_id=? AND provider=? AND external_subscription_id=? AND status IN ('CANCELLED_REVIEW','CANCELLED_PAID') RETURNING id", (datetime.now(timezone.utc).isoformat(), 'owner', 'paypal_sandbox', ident)).fetchone()
            if not changed:
                raise HTTPException(409, 'Status hat sich geändert. Bitte aktualisieren.')
        return {'ok': True, 'message': 'PayPal-Kündigung bestätigt. Test-Restlaufzeit abgeschlossen; Zahlungshistorie bleibt erhalten.'}

    @app.post('/api/billing/paypal/refresh')
    def refresh(user: dict = Depends(current_user)):
        errors = []
        for row in rows(user['id']):
            if row['status'] in TERMINAL and row['status'] != 'SANDBOX_RESET':
                continue
            try:
                sync_archived(row)
            except HTTPException as exc:
                errors.append({'subscription_id':row['external_subscription_id'], 'status':row['status'], 'message':str(exc.detail)})
        return {'subscriptions':rows(user['id']), 'errors':errors}

    @app.post('/api/billing/paypal/review-missing')
    def review_missing(req: SubscriptionAction, user: dict = Depends(current_user)):
        # Only the operator can attest that a missing, never-approved sandbox checkout
        # was checked against the correct merchant account. Never release active records.
        if user.get('id') != 'owner' or user.get('auth_type') != 'admin_token':
            raise HTTPException(403,'Nur der Systeminhaber darf fehlende Test-Kaufversuche prüfen.')
        row = owned_subscription(req,user)
        if row['status'] != 'APPROVAL_PENDING':
            raise HTTPException(409,'Nur unbestätigte Kaufversuche können hier bereinigt werden.')
        plan = next((p for p in plans if p['code']==row['plan_code']),None)
        pid = plan_id(row['plan_code'])
        if not plan or not re.fullmatch(r'P-[A-Za-z0-9-]+',pid):
            raise HTTPException(409,'Zuerst den zugehörigen Tarif prüfen.')
        validate_plan(call('GET','/v1/billing/plans/'+pid),plan)
        try:
            sync(row)
        except PayPalError as exc:
            if (exc.provider_status,exc.stage,exc.code) != (404,'Abonnement abrufen','RESOURCE_NOT_FOUND'):
                raise
        else:
            raise HTTPException(409,'PayPal findet dieses Abo noch. Status aktualisiert; keine Bereinigung durchgeführt.')
        with dbconn() as db:
            changed = db.execute("UPDATE billing_subscriptions SET status=?,updated_at=? WHERE owner_id=? AND provider=? AND external_subscription_id=? AND status='APPROVAL_PENDING' RETURNING external_subscription_id",('MISSING_REVIEWED',datetime.now(timezone.utc).isoformat(),user['id'],'paypal_sandbox',req.subscription_id)).fetchone()
            if not changed:
                raise HTTPException(409,'Status hat sich geändert. Bitte erneut prüfen.')
        return {'ok':True}


    @app.post('/api/billing/paypal/webhook')
    async def webhook(request: Request):
        if not config():
            raise HTTPException(503,'Sandbox nicht aktiviert.')
        from starlette.concurrency import run_in_threadpool
        event = await request.json()
        headers = {k:request.headers.get('paypal-'+k.replace('_','-'),'') for k in ('auth_algo','cert_url','transmission_id','transmission_sig','transmission_time')}
        if not all(headers.values()):
            raise HTTPException(400,'PayPal Signatur fehlt.')
        result = await run_in_threadpool(call,'POST','/v1/notifications/verify-webhook-signature',dict(headers,webhook_id=os.environ['PAYPAL_WEBHOOK_ID'],webhook_event=event))
        if result.get('verification_status')!='SUCCESS':
            raise HTTPException(400,'PayPal Signatur ungültig.')
        resource = event.get('resource',{})
        kind = event.get('event_type','')
        if customer_billing_enabled() and kind in ('PAYMENT.CAPTURE.REFUNDED','PAYMENT.CAPTURE.REVERSED','PAYMENT.REFUND.COMPLETED'):
            # Conservative invalidation: refresh re-verifies captures before restoring access.
            with dbconn() as db:
                db.execute('DELETE FROM billing_upgrade_access')
        ident = resource.get('id') if kind.startswith('BILLING.SUBSCRIPTION.') else resource.get('billing_agreement_id')
        if customer_billing_enabled() and storage_backend=='postgres' and storage_persistent and kind in ('PAYMENT.SALE.REFUNDED','PAYMENT.SALE.REVERSED'):
            # External reversals can invalidate rest-period grants. A known internal
            # refund is still reconciled by GET; unknown events fail closed.
            with dbconn() as db:
                sale_id=resource.get('sale_id') or (resource.get('id') if kind=='PAYMENT.SALE.REVERSED' else None)
                rid=resource.get('id') if kind=='PAYMENT.SALE.REFUNDED' else None
                if sale_id:
                    r=db.execute('SELECT * FROM billing_regular_refunds WHERE sale_id=?',(sale_id,)).fetchone()
                    if r and r['refund_id'] and (kind=='PAYMENT.SALE.REVERSED' or r['refund_id']!=rid):
                        db.execute("UPDATE billing_regular_refunds SET state='DISPUTED' WHERE change_id=?",(r['change_id'],))
                        db.execute("UPDATE billing_subscriptions SET status='REFUND_REVIEW' WHERE provider=? AND external_subscription_id=? AND current_period_end=? AND status IN ('DOWNGRADE_PAID','DOWNGRADE_CANCELLED')",('paypal_sandbox',r['subscription_id'],r['period_end']))
                    if r and not ident: ident=r['subscription_id']
                elif ident:
                    r=db.execute("SELECT r.* FROM billing_regular_refunds r JOIN billing_subscriptions s ON s.external_subscription_id=r.subscription_id AND s.owner_id=r.owner_id AND s.current_period_end=r.period_end WHERE r.subscription_id=? AND s.provider='paypal_sandbox' AND s.status IN ('REFUND_REVIEW','DOWNGRADE_PAID','DOWNGRADE_CANCELLED')",(ident,)).fetchone()
                    if r and r['refund_id'] and (kind=='PAYMENT.SALE.REVERSED' or r['refund_id']!=rid):
                        db.execute("UPDATE billing_regular_refunds SET state='DISPUTED' WHERE change_id=?",(r['change_id'],))
                        db.execute("UPDATE billing_subscriptions SET status='REFUND_REVIEW' WHERE provider=? AND external_subscription_id=? AND current_period_end=? AND status IN ('DOWNGRADE_PAID','DOWNGRADE_CANCELLED')",('paypal_sandbox',ident,r['period_end']))
                if ident:
                    db.execute("UPDATE billing_subscriptions SET status='CANCELLED_REVIEW' WHERE provider=? AND external_subscription_id=? AND status='CANCELLED_PAID'",('paypal_sandbox',ident))
                else:
                    db.execute("UPDATE billing_subscriptions SET status='CANCELLED_REVIEW' WHERE provider=? AND status='CANCELLED_PAID'",('paypal_sandbox',))
        with dbconn() as db:
            row = db.execute('SELECT external_subscription_id,plan_code,owner_id FROM billing_subscriptions WHERE provider=? AND external_subscription_id=?',('paypal_sandbox',ident)).fetchone()
        if row:
            if storage_backend=='postgres' and storage_persistent and kind in ('PAYMENT.SALE.COMPLETED','PAYMENT.SALE.REFUNDED','PAYMENT.SALE.REVERSED','BILLING.SUBSCRIPTION.PAYMENT.FAILED'):
                event_id=event.get('id','')
                if isinstance(event_id,str) and re.fullmatch(r'[A-Za-z0-9_-]{1,100}',event_id):
                    amount=resource.get('amount') or {}
                    value=str(amount.get('total',amount.get('value','')))
                    currency=amount.get('currency',amount.get('currency_code',''))
                    if not re.fullmatch(r'[0-9]{1,12}(\.[0-9]{1,4})?',value): value=None
                    if not isinstance(currency,str) or not re.fullmatch(r'[A-Z]{3}',currency): currency=None
                    with dbconn() as db:
                        db.execute('INSERT INTO billing_payment_events(event_id,owner_id,subscription_id,event_type,amount,currency,event_time) VALUES(?,?,?,?,?,?,?) ON CONFLICT(event_id) DO NOTHING',(event_id,row['owner_id'],ident,kind,value,currency,str(event.get('create_time') or datetime.now(timezone.utc).isoformat())[:64]))
            await run_in_threadpool(sync,dict(row))
        elif ident and kind.startswith('BILLING.SUBSCRIPTION.'):
            # Recover a native checkout even if the browser closed before registration.
            try:
                await run_in_threadpool(native_register,ident)
            except HTTPException as exc:
                if exc.status_code != 409:
                    raise
        return {'ok':True}
