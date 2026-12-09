"""Conservative sandbox entitlement snapshot, verified against Stripe REST API."""
import os, re, time
from datetime import datetime, timezone
import httpx
from fastapi import HTTPException
from app.stripe_checkout import PRICE_KEYS


def customer_enabled():
    return (os.getenv('STRIPE_MODE') == 'sandbox' and
            os.getenv('STRIPE_ENABLED','').lower() == 'true' and
            os.getenv('STRIPE_CHECKOUT_PILOT','').lower() == 'true' and
            os.getenv('STRIPE_CUSTOMER_PILOT','').lower() == 'true' and
            os.getenv('STRIPE_SECRET_KEY','').startswith('sk_test_') and
            os.getenv('STRIPE_WEBHOOK_SECRET','').startswith('whsec_'))


def identifier(value, prefix):
    return isinstance(value,str) and bool(re.fullmatch(prefix+r'[A-Za-z0-9_]+',value))


def verified_plan(subscription, invoice, customer, owner, now, previous=None):
    """Grant only a current, paid invoice covering the current configured price."""
    if subscription.get('livemode') is not False or invoice.get('livemode') is not False:
        return None
    if subscription.get('customer') != customer or invoice.get('customer') != customer:
        return None
    if (subscription.get('metadata') or {}).get('owner_id') != owner:
        return None
    if subscription.get('status') != 'active' or subscription.get('pause_collection'):
        return None
    if invoice.get('id') != subscription.get('latest_invoice') or invoice.get('status') != 'paid' or invoice.get('amount_remaining') != 0 or invoice.get('currency') != 'eur':
        return None
    invoice_sub = invoice.get('subscription') or ((invoice.get('parent') or {}).get('subscription_details') or {}).get('subscription')
    if invoice_sub != subscription.get('id') or invoice.get('paid_out_of_band') or invoice.get('post_payment_credit_notes_amount', 0) != 0:
        return None
    items=subscription.get('items') or {}; rows=items.get('data') or []
    if items.get('has_more') or len(rows)!=1: return None
    item=rows[0]; price=item.get('price') or {}; pid=price.get('id')
    matches=[code for code,key in PRICE_KEYS.items() if pid and pid==os.getenv('STRIPE_PRICE_'+key)]
    if len(matches)!=1 or item.get('quantity')!=1 or price.get('currency')!='eur' or (price.get('recurring') or {}).get('interval')!='month' or (price.get('recurring') or {}).get('interval_count')!=1:
        return None
    if price.get('unit_amount') != {'starter':1999,'pro':2499,'team':4999}[matches[0]]: return None
    end=item.get('current_period_end') or subscription.get('current_period_end')
    start=item.get('current_period_start') or subscription.get('current_period_start')
    if type(end) is not int or type(start) is not int or not 0 <= start <= now < end: return None
    lines=invoice.get('lines') or {}
    if lines.get('has_more'): return None
    # A paid zero-cash invoice may be a credit-funded change, but must not
    # grant a new subscription for free (or a small balance carried forward).
    paid=invoice.get('amount_paid')
    if not isinstance(paid,int) or isinstance(paid,bool) or paid<0: return None
    if paid==0:
        if invoice.get('amount_due')!=0: return None
        if not previous or previous['subscription_id']!=subscription.get('id') or previous['customer_id']!=customer or previous['paid_until']!=end or previous['plan_code'] not in PRICE_KEYS: return None
        ranks={'starter':1,'pro':2,'team':3}
        if ranks[matches[0]]>ranks[previous['plan_code']]:
            total=invoice.get('total'); balance=invoice.get('starting_balance')
            if not isinstance(total,int) or total<=0 or not isinstance(balance,int) or balance> -total: return None
    for line in lines.get('data') or []:
        line_price=((line.get('pricing') or {}).get('price_details') or {}).get('price') or (line.get('price') or {}).get('id')
        period=line.get('period') or {}
        if line_price==pid and line.get('amount',-1)>0 and period.get('end')==end and isinstance(period.get('start'),int) and period['start']<=now:
            return matches[0],end
    return None


def refresh(dbconn, owner):
    if not customer_enabled() or owner=='owner': return False
    secret=os.environ['STRIPE_SECRET_KEY']
    def get(client,path):
        response=client.get('https://api.stripe.com/v1/'+path,auth=(secret,'')); response.raise_for_status(); return response.json()
    # Serialize snapshots for one reservation, including refund review markers.
    with dbconn() as db:
        db.execute('UPDATE billing_stripe_pilot SET request_id=request_id WHERE owner_id=?',(owner,))
        row=db.execute('SELECT session_id FROM billing_stripe_pilot WHERE owner_id=?',(owner,)).fetchone()
        if not row or not identifier(row['session_id'],'cs_test_'): return False
        sid=row['session_id']
        try:
            with httpx.Client(timeout=12,follow_redirects=False) as client:
                session=get(client,'checkout/sessions/'+sid)
                customer=session.get('customer'); sub=session.get('subscription')
                if session.get('id')!=sid or session.get('livemode') is not False or session.get('client_reference_id')!=owner or session.get('mode')!='subscription': raise ValueError()
                if not identifier(customer,'cus_') or not identifier(sub,'sub_') or session.get('status')!='complete': return False
                subscription=get(client,'subscriptions/'+sub)
                if subscription.get('id')!=sub: raise ValueError()
                iid=subscription.get('latest_invoice')
                if not identifier(iid,'in_'): raise ValueError()
                invoice=get(client,'invoices/'+iid)
                previous=db.execute('SELECT subscription_id,customer_id,plan_code,paid_until FROM billing_stripe_access WHERE owner_id=?',(owner,)).fetchone()
                result=verified_plan(subscription,invoice,customer,owner,int(time.time()),previous)
        except (httpx.HTTPError,ValueError,TypeError,KeyError,AttributeError):
            raise HTTPException(502,'Stripe-Zahlungsstatus konnte nicht sicher geprüft werden.')
        # Never automatically restore refunded accounts; manual review is needed.
        refunded=db.execute("SELECT 1 FROM billing_stripe_events WHERE event_type='charge.refunded' AND customer_id=? LIMIT 1",(customer,)).fetchone()
        if refunded: result=None
        code,end=result if result else ('none',0)
        checked=datetime.now(timezone.utc).isoformat()
        db.execute('''INSERT INTO billing_stripe_access(owner_id,subscription_id,customer_id,plan_code,paid_until,checked_at)
            VALUES(?,?,?,?,?,?) ON CONFLICT(owner_id) DO UPDATE SET subscription_id=excluded.subscription_id,customer_id=excluded.customer_id,plan_code=excluded.plan_code,paid_until=excluded.paid_until,checked_at=excluded.checked_at''',(owner,sub,customer,code,end,checked))
        return bool(result)


def access_code(dbconn,owner):
    if not customer_enabled(): return 'none'
    with dbconn() as db:
        row=db.execute('SELECT plan_code,paid_until,checked_at,customer_id FROM billing_stripe_access WHERE owner_id=?',(owner,)).fetchone()
        if not row: return 'none'
        refund=db.execute("SELECT 1 FROM billing_stripe_events WHERE event_type='charge.refunded' AND customer_id=? LIMIT 1",(row['customer_id'],)).fetchone()
    if refund: return 'none'
    now=datetime.now(timezone.utc)
    if not identifier(row['customer_id'], 'cus_') or row['plan_code'] not in PRICE_KEYS:
        return 'none'
    try:
        checked = datetime.fromisoformat(row['checked_at'])
        if checked.tzinfo is None:
            return 'none'
        age = (now - checked).total_seconds()
        raw_end = row['paid_until']
        if type(raw_end) is not int and not (isinstance(raw_end, str) and re.fullmatch(r'[0-9]{1,12}', raw_end)):
            return 'none'
        end = int(raw_end)
    except (ValueError, TypeError, OverflowError):
        return 'none'
    return row['plan_code'] if 0 <= age <= 86400 and end > now.timestamp() else 'none'
