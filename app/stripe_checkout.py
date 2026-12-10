"""Initial hosted Checkout integration. Deliberately isolated sandbox pilot."""
import os
import re
import uuid
from urllib.parse import urlsplit
from datetime import datetime, timezone
import httpx
from fastapi import Depends, HTTPException
from pydantic import BaseModel

PRICE_KEYS = {'starter':'STARTER', 'pro':'PRO', 'team':'BUSINESS'}

class CheckoutInput(BaseModel):
    plan_code: str


def checkout_fields(code, owner, base, price):
    return {
        'mode':'subscription', 'ui_mode':'hosted_page',
        'billing_address_collection':'required',
        'phone_number_collection[enabled]':'false',
        'automatic_tax[enabled]':'false', 'allow_promotion_codes':'false',
        'payment_method_collection':'always', 'submit_type':'auto',
        'name_collection[individual][enabled]':'true',
        'integration_identifier':'hosted_web_0002', 'origin_context':'web',
        'success_url':base+'/?stripe_return=success&session_id={CHECKOUT_SESSION_ID}',
        'cancel_url':base+'/?stripe_return=cancel',
        'line_items[0][price]':price, 'line_items[0][quantity]':'1',
        'client_reference_id':owner, 'metadata[owner_id]':owner,
        'metadata[plan_code]':code, 'subscription_data[metadata][owner_id]':owner,
        'subscription_data[metadata][plan_code]':code,
    }


def install(app, current_user, dbconn, *, cloud_origin=None):
    @app.post('/api/billing/stripe/checkout')
    def checkout(req: CheckoutInput, user: dict = Depends(current_user)):
        if os.getenv('STRIPE_ENABLED','false').lower()!='true' or os.getenv('STRIPE_MODE')!='sandbox' or os.getenv('STRIPE_CHECKOUT_PILOT','false').lower()!='true':
            raise HTTPException(503,'Stripe-Testcheckout ist deaktiviert.')
        from app.stripe_access import customer_enabled
        if not ((user.get('id')=='owner' and user.get('auth_type') in ('admin_token','session')) or (user.get('id')!='owner' and user.get('auth_type')=='session' and customer_enabled())):
            raise HTTPException(403,'Stripe-Kundenpilot ist deaktiviert.')
        code = 'team' if req.plan_code=='business' else req.plan_code
        if code != 'starter':
            raise HTTPException(400,'Zum Verkaufsstart ist ausschließlich Starter buchbar.')
        secret=os.getenv('STRIPE_SECRET_KEY','').strip()
        price=os.getenv('STRIPE_PRICE_'+PRICE_KEYS[code],'').strip()
        base=(cloud_origin or os.getenv('STRIPE_RETURN_BASE') or os.getenv('PAYPAL_RETURN_BASE') or '').strip().rstrip('/')
        parsed=urlsplit(base)
        if not (secret.startswith('sk_test_') and re.fullmatch(r'price_[A-Za-z0-9]+',price) and parsed.scheme=='https' and parsed.hostname and not parsed.username and not parsed.password and not parsed.query and not parsed.fragment and not parsed.path):
            raise HTTPException(503,'Stripe-Sandboxschlüssel, Preis-ID oder HTTPS-Rückleitungsadresse fehlen.')
        # Reserve before contacting Stripe; uncertain outcomes require manual reconciliation.
        nonce=uuid.uuid4().hex
        with dbconn() as db:
            existing=db.execute("SELECT 1 FROM billing_subscriptions WHERE owner_id=? AND status NOT IN ('CANCELLED','EXPIRED','MISSING_REVIEWED','SANDBOX_RESET')",(user['id'],)).fetchone()
            guard=db.execute('SELECT owner_id FROM billing_checkout_guard WHERE owner_id=?',(user['id'],)).fetchone()
            if existing or guard:
                raise HTTPException(409,'Bestehendes Abo: kein paralleler Stripe-Testabschluss.')
            row=db.execute('INSERT INTO billing_stripe_pilot(owner_id,request_id,plan_code,created_at) VALUES(?,?,?,?) ON CONFLICT(owner_id) DO NOTHING RETURNING owner_id',(user['id'],nonce,code,datetime.now(timezone.utc).isoformat())).fetchone()
            if not row:
                raise HTTPException(409,'Stripe-Testvorgang bereits vorhanden; zuerst in Stripe abgleichen.')
        try:
            with httpx.Client(timeout=20,follow_redirects=False) as client:
                response=client.post('https://api.stripe.com/v1/checkout/sessions',auth=(secret,''),data=checkout_fields(code,user['id'],base,price),headers={'Idempotency-Key':nonce})
                if not response.is_success:
                    raise HTTPException(502,f'Stripe Checkout HTTP {response.status_code}; Testvorgang abgleichen.')
                result=response.json()
            url=result['url']; sid=result['id']
            if result.get('livemode') is not False or not sid.startswith('cs_test_') or urlsplit(url).scheme!='https' or urlsplit(url).hostname!='checkout.stripe.com':
                raise ValueError('Invalid sandbox response')
        except (httpx.HTTPError,ValueError,KeyError,TypeError,AttributeError):
            raise HTTPException(502,'Stripe-Antwort ungeklärt; Testvorgang abgleichen.')
        with dbconn() as db:
            db.execute('UPDATE billing_stripe_pilot SET session_id=? WHERE owner_id=? AND request_id=?',(sid,user['id'],nonce))
        return {'url':url,'session_id':sid,'sandbox':True,'entitlements_granted':False}
