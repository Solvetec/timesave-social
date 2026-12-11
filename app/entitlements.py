"""Sandbox access policy. Not a production payment ledger."""
import os
from datetime import datetime, timezone, timedelta
from fastapi import HTTPException

FEATURES = {
    'reviewer': {'core', 'advanced_video', 'camera_video'},
    'starter': {'core', 'advanced_video', 'camera_video'},
    'pro': {'core', 'advanced_video', 'camera_video'},
    'team': {'core', 'advanced_video', 'camera_video'},
    'owner': {'core', 'advanced_video', 'camera_video'},
}
LABELS = {'reviewer':'Befristeter Prüfzugang','starter':'Starter','pro':'Pro','team':'Business','owner':'Solvetec-Inhaber','none':'Kein aktives Testabo'}

def customer_billing_enabled():
    return os.getenv('TIMESAVE_SANDBOX_CUSTOMER_BILLING','false').lower() == 'true'

def enabled():
    # Subscription enforcement is mandatory, including in sandbox.
    return True


def _date(value):
    try:
        d = datetime.fromisoformat(value.replace('Z','+00:00'))
        return d if d.tzinfo else None
    except (ValueError, TypeError, AttributeError):
        return None

def _result(code):
    return {'enforced':enabled(), 'plan_code':code, 'label':LABELS[code], 'features':sorted(FEATURES.get(code,set())), 'sandbox_only':True}


def access(dbconn, user):
    # The caller authenticates the session (or a trusted background job).
    # Billing snapshots alone must never reactivate a disabled/deleted account.
    uid = user.get('id')
    auth_type = user.get('auth_type')
    if uid == 'owner' and auth_type == 'admin_token':
        return _result('owner')
    if not isinstance(uid, str) or not uid.strip() or auth_type != 'session':
        return _result('none')
    with dbconn() as db:
        member = db.execute('''SELECT u.id FROM users u WHERE u.id=? AND u.active=1
            AND NOT EXISTS (SELECT 1 FROM account_deletion_requests d
                WHERE d.user_id=u.id AND d.prepared_at IS NOT NULL)''', (uid,)).fetchone()
    if not member:
        return _result('none')
    if uid == 'owner':
        return _result('owner')
    code = 'none'
    if os.getenv('PAYPAL_MODE','sandbox') == 'sandbox' and os.getenv('BILLING_ENABLED','').lower() == 'true':
        with dbconn() as db:
            rows = db.execute("SELECT plan_code,current_period_end,updated_at,status FROM billing_subscriptions WHERE owner_id=? AND provider=? AND (status='ACTIVE' OR (status IN ('CANCELLED_PAID','DOWNGRADE_PAID','DOWNGRADE_CANCELLED') AND ?=1))",(user['id'],'paypal_sandbox',1 if customer_billing_enabled() else 0)).fetchall()
        if len(rows) == 1:
            row = rows[0]; now = datetime.now(timezone.utc)
            end, checked = _date(row['current_period_end']), _date(row['updated_at'])
            if row['plan_code'] in ('starter','pro','team') and end and end > now and checked and now-timedelta(hours=24) <= checked <= now+timedelta(minutes=5):
                code = row['plan_code']
                if customer_billing_enabled() and row['status']=='ACTIVE':
                    with dbconn() as db:
                        grants=db.execute("""SELECT c.new_code,c.effective_at,a.checked_at FROM billing_upgrade_access a
                            JOIN billing_plan_changes c ON c.id=a.change_id AND c.subscription_id=a.subscription_id
                            JOIN billing_subscriptions s ON s.external_subscription_id=c.subscription_id AND s.owner_id=c.owner_id
                            JOIN billing_upgrade_orders o ON o.change_id=c.id AND o.owner_id=c.owner_id AND o.subscription_id=c.subscription_id
                            WHERE c.owner_id=? AND s.provider='paypal_sandbox' AND s.status='ACTIVE' AND s.plan_code=c.old_code
                            AND c.state='CONFIRMED' AND o.state='PAID' AND o.period_end=c.effective_at
                            AND NOT EXISTS (SELECT 1 FROM billing_upgrade_refunds r WHERE r.change_id=c.id)""",(user['id'],)).fetchall()
                    if len(grants)==1:
                        grant=grants[0]; until=_date(grant['effective_at']); verified=_date(grant['checked_at'])
                        if grant['new_code'] in ('pro','team') and until and until==end and verified and now-timedelta(hours=24)<=verified<=now+timedelta(minutes=5):
                            code=grant['new_code']
    if code == 'none':
        from app.stripe_access import access_code
        code = access_code(dbconn,user['id'])
    if code == 'none':
        with dbconn() as db:
            row = db.execute("SELECT r.expires_at FROM reviewer_access r JOIN users u ON u.id=r.user_id WHERE u.id=? AND u.active=1 AND u.role='user' AND NOT EXISTS (SELECT 1 FROM account_deletion_requests d WHERE d.user_id=u.id)", (user['id'],)).fetchone()
        if row and (end := _date(row['expires_at'])) and end > datetime.now(timezone.utc):
            code = 'reviewer'
    return _result(code)

def require(dbconn, user, feature):
    features = access(dbconn, user)['features']
    if 'core' not in features or feature not in features:
        raise HTTPException(403, 'Diese Funktion benötigt ein passendes aktives Testabo. Bitte Tarif und Zahlungsstatus im Abo-Menü prüfen.')
