"""Sandbox access policy. Not a production payment ledger."""
import os
from datetime import datetime, timezone, timedelta
from fastapi import HTTPException

FEATURES = {
    'starter': {'core'},
    'pro': {'core', 'advanced_video'},
    'team': {'core', 'advanced_video'},
    'owner': {'core', 'advanced_video'},
}
LABELS = {'starter':'Starter','pro':'Pro','team':'Business','owner':'Solvetec-Inhaber','none':'Kein aktives Testabo'}

def enabled():
    return os.getenv('TIMESAVE_SANDBOX_ENTITLEMENTS','false').lower() == 'true'

def _date(value):
    try:
        d = datetime.fromisoformat(value.replace('Z','+00:00'))
        return d if d.tzinfo else None
    except (ValueError, TypeError, AttributeError):
        return None

def access(dbconn, user):
    owner = user.get('id') == 'owner' and user.get('auth_type') == 'admin_token'
    code = 'owner' if owner else 'none'
    if not owner and user.get('id') != 'owner' and os.getenv('PAYPAL_MODE','sandbox') == 'sandbox' and os.getenv('BILLING_ENABLED','').lower() == 'true':
        with dbconn() as db:
            rows = db.execute("SELECT plan_code,current_period_end,updated_at FROM billing_subscriptions WHERE owner_id=? AND provider=? AND status='ACTIVE'",(user['id'],'paypal_sandbox')).fetchall()
        if len(rows) == 1:
            row = rows[0]; now = datetime.now(timezone.utc)
            end, checked = _date(row['current_period_end']), _date(row['updated_at'])
            if row['plan_code'] in ('starter','pro','team') and end and end > now and checked and now-timedelta(hours=24) <= checked <= now+timedelta(minutes=5):
                code = row['plan_code']
    return {'enforced':enabled(), 'plan_code':code, 'label':LABELS[code], 'features':sorted(FEATURES.get(code,set())), 'sandbox_only':True}

def require(dbconn, user, feature):
    if enabled() and feature not in access(dbconn,user)['features']:
        raise HTTPException(403, 'Diese Funktion benötigt ein passendes aktives Testabo. Bitte Tarif und PayPal-Status im Abo-Menü prüfen.')
