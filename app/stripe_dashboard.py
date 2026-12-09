"""Read-only, account-scoped Stripe sandbox membership presentation."""
import os
from urllib.parse import urlsplit
from app.stripe_checkout import PRICE_KEYS
from app.stripe_access import identifier


def invoice_link(value):
    if not isinstance(value, str) or any(c.isspace() or ord(c)<32 for c in value) or '\\' in value:
        return None
    try:
        p = urlsplit(value)
        if p.scheme == 'https' and p.netloc in {'invoice.stripe.com', 'pay.stripe.com'} and p.path.startswith(('/i/', '/invoice/')) and not p.fragment:
            return value
    except ValueError:
        pass
    return None


def snapshot(session, subscription, invoices, owner):
    customer=session.get('customer'); sub=session.get('subscription')
    if (session.get('livemode') is not False or session.get('client_reference_id')!=owner or
        session.get('mode')!='subscription' or session.get('status')!='complete' or
        not identifier(customer,'cus_') or not identifier(sub,'sub_') or
        subscription.get('id')!=sub or subscription.get('customer')!=customer or
        subscription.get('livemode') is not False or (subscription.get('metadata') or {}).get('owner_id')!=owner):
        raise ValueError('Unverified subscription')
    items=subscription.get('items') or {}; rows=items.get('data') or []
    item=rows[0] if len(rows)==1 and not items.get('has_more') else {}
    price=item.get('price') or {}
    code=next((c for c,k in PRICE_KEYS.items() if price.get('id') and price['id']==os.getenv('STRIPE_PRICE_'+k)),None)
    history=[]
    for inv in invoices.get('data') or []:
        parent=inv.get('subscription') or ((inv.get('parent') or {}).get('subscription_details') or {}).get('subscription')
        if inv.get('livemode') is not False or inv.get('customer')!=customer or parent!=sub or inv.get('currency')!='eur': continue
        history.append({**{k:inv.get(k) for k in ('number','status','created','total','amount_paid','amount_due','post_payment_credit_notes_amount')},
                        'hosted_invoice_url': invoice_link(inv.get('hosted_invoice_url')),
                        'invoice_pdf': invoice_link(inv.get('invoice_pdf'))})
    latest=next((i for i in invoices.get('data') or [] if i.get('id')==subscription.get('latest_invoice') and i.get('customer')==customer and i.get('livemode') is False and (i.get('subscription') or ((i.get('parent') or {}).get('subscription_details') or {}).get('subscription'))==sub),{})
    return {'plan_code':code,'monthly_cents':price.get('unit_amount') if code and price.get('currency')=='eur' else None,
            'status':subscription.get('status'),'period_end':item.get('current_period_end') or subscription.get('current_period_end'),
            'cancel_at_period_end':subscription.get('cancel_at_period_end') is True,'cancel_at':subscription.get('cancel_at'),
            'invoice_status':latest.get('status'),'invoices':history}
