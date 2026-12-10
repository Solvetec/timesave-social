"""Signed sandbox event journal, status reconciliation and customer portal."""
import os, time, hmac, hashlib, json, re
from urllib.parse import urlsplit
import httpx
from starlette.concurrency import run_in_threadpool
from app.stripe_access import customer_enabled, refresh, identifier, access_code
from fastapi import Depends, HTTPException, Request

EVENTS = {'checkout.session.completed','checkout.session.async_payment_succeeded','checkout.session.async_payment_failed','checkout.session.expired','invoice.paid','invoice.payment_failed','customer.subscription.updated','customer.subscription.deleted','charge.refunded'}

def verify(body, header, secret, now=None):
    try:
        fields=[x.split('=',1) for x in header.split(',')]
        ts=int(next(v for k,v in fields if k=='t'))
        if abs((time.time() if now is None else now)-ts)>300: return False
        digest=hmac.new(secret.encode(),str(ts).encode()+b'.'+body,hashlib.sha256).hexdigest()
        return any(hmac.compare_digest(digest,v) for k,v in fields if k=='v1')
    except (ValueError, StopIteration, TypeError): return False

def pilot(user):
    return ((user.get('id')=='owner' and user.get('auth_type') in ('admin_token','session')) or (user.get('id')!='owner' and user.get('auth_type')=='session' and customer_enabled())) and os.getenv('STRIPE_MODE')=='sandbox' and os.getenv('STRIPE_ENABLED','').lower()=='true' and os.getenv('STRIPE_CHECKOUT_PILOT','').lower()=='true'

def record(db, event):
    obj=event['data']['object']; kind=event['type']; eid=event['id']
    if event.get('livemode') is not False or obj.get('livemode') is True: raise HTTPException(400,'Kein Sandbox-Ereignis.')
    if kind not in EVENTS: return False
    if not isinstance(eid,str) or not re.fullmatch(r'evt_[A-Za-z0-9_]+',eid): raise HTTPException(400,'Ungültige Event-ID.')
    sid=obj.get('id') if kind.startswith('checkout.session.') else None
    customer=obj.get('customer'); sub=obj.get('subscription')
    if kind.startswith('customer.subscription.'): sub=obj.get('id')
    if kind.startswith('invoice.') and not sub:
        sub=((obj.get('parent') or {}).get('subscription_details') or {}).get('subscription')
    if isinstance(sub,dict): sub=sub.get('id')
    if isinstance(customer,dict): customer=customer.get('id')
    row=None
    if sid: row=db.execute('SELECT owner_id FROM billing_stripe_pilot WHERE session_id=?',(sid,)).fetchone()
    elif isinstance(sub,str) and isinstance(customer,str):
        owners=db.execute('SELECT DISTINCT owner_id FROM billing_stripe_events WHERE subscription_id=? AND customer_id=? AND owner_id IS NOT NULL',(sub,customer)).fetchall()
        row=owners[0] if len(owners)==1 else None
    if kind=='charge.refunded' and isinstance(customer,str):
        # Only attribute to a uniquely linked local checkout customer.
        owners=db.execute('SELECT DISTINCT owner_id FROM billing_stripe_events WHERE customer_id=? AND owner_id IS NOT NULL AND session_id IS NOT NULL',(customer,)).fetchall()
        row=owners[0] if len(owners)==1 else None
    owner=row['owner_id'] if row else None
    status=obj.get('payment_status') if sid else obj.get('status')
    r=db.execute('INSERT INTO billing_stripe_events(event_id,event_type,event_created,owner_id,session_id,customer_id,subscription_id,payment_status) VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(event_id) DO NOTHING RETURNING event_id',(eid,kind,int(event['created']),owner,sid,customer if isinstance(customer,str) else None,sub if isinstance(sub,str) else None,status if isinstance(status,str) else None)).fetchone()
    # Associate earlier deliveries only using a known locally reserved checkout.
    if sid and owner and isinstance(sub,str) and isinstance(customer,str):
        db.execute("UPDATE billing_stripe_events SET owner_id=? WHERE owner_id IS NULL AND subscription_id=? AND customer_id=?",(owner,sub,customer))
    if sid and owner and isinstance(customer,str):
        owners=db.execute('SELECT DISTINCT owner_id FROM billing_stripe_events WHERE customer_id=? AND owner_id IS NOT NULL AND session_id IS NOT NULL',(customer,)).fetchall()
        if len(owners)==1 and owners[0]['owner_id']==owner:
            db.execute("UPDATE billing_stripe_events SET owner_id=? WHERE owner_id IS NULL AND customer_id=? AND event_type='charge.refunded'",(owner,customer))
    # A webhook may have arrived before checkout saved the session ID. Reconcile
    # on duplicate delivery too, without creating a second journal entry.
    if sid and owner:
        db.execute("UPDATE billing_stripe_events SET owner_id=? WHERE session_id=? AND owner_id IS NULL",(owner,sid))
    return bool(r)

def ended_subscription(session, subscription, owner):
    """Only release a terminal subscription owned by this checkout's user."""
    return (session.get('status') == 'complete' and
            identifier(session.get('subscription'), 'sub_') and
            identifier(session.get('customer'), 'cus_') and
            subscription.get('id') == session['subscription'] and
            subscription.get('customer') == session['customer'] and
            subscription.get('livemode') is False and
            (subscription.get('metadata') or {}).get('owner_id') == owner and
            subscription.get('status') in ('canceled', 'incomplete_expired'))


def install(app,current_user,dbconn, *, cloud_origin=None):
    @app.post('/api/billing/stripe/webhook')
    async def webhook(request:Request):
        secret=os.getenv('STRIPE_WEBHOOK_SECRET','')
        if os.getenv('STRIPE_MODE')!='sandbox' or not secret.startswith('whsec_'): raise HTTPException(503,'Sandbox-Webhook nicht konfiguriert.')
        body=await request.body()
        if len(body)>1024*1024 or not verify(body,request.headers.get('stripe-signature',''),secret): raise HTTPException(400,'Ungültige Signatur.')
        try:
            event=json.loads(body)
            with dbconn() as db:
                inserted=record(db,event)
                if event['type'] in EVENTS:
                    db.execute('''UPDATE billing_stripe_events SET owner_id=(SELECT a.owner_id FROM billing_stripe_access a
                        WHERE a.customer_id=billing_stripe_events.customer_id AND (a.subscription_id=billing_stripe_events.subscription_id OR billing_stripe_events.event_type='charge.refunded') GROUP BY a.customer_id HAVING COUNT(*)=1)
                        WHERE event_id=? AND owner_id IS NULL AND session_id IS NULL''',(event['id'],))
                    # Fail closed on adverse events even if the subsequent Stripe API call fails.
                    # Preserve the last paid-period evidence for authoritative reconciliation.
                    if inserted and event['type'] in ('invoice.payment_failed','customer.subscription.updated','customer.subscription.deleted'):
                        db.execute('''UPDATE billing_stripe_access SET checked_at=''
                            WHERE EXISTS (SELECT 1 FROM billing_stripe_events e WHERE e.event_id=?
                            AND e.owner_id=billing_stripe_access.owner_id AND e.customer_id=billing_stripe_access.customer_id
                            AND e.subscription_id=billing_stripe_access.subscription_id)''',(event['id'],))
        except (ValueError,KeyError,TypeError,AttributeError): raise HTTPException(400,'Ungültiges Ereignis.')
        if customer_enabled() and event['type'] in EVENTS:
            def sync():
                with dbconn() as db:
                    rows=db.execute('SELECT DISTINCT owner_id FROM billing_stripe_events WHERE event_id=? AND owner_id IS NOT NULL',(event['id'],)).fetchall()
                for row in rows: refresh(dbconn,row['owner_id'])
            await run_in_threadpool(sync)
        return {'received':True,'inserted':inserted}

    @app.post('/api/billing/stripe/reconcile')
    def reconcile(user:dict=Depends(current_user)):
        if not pilot(user): raise HTTPException(403,'Stripe-Sandboxpilot ist deaktiviert.')
        secret=os.getenv('STRIPE_SECRET_KEY','')
        if not secret.startswith('sk_test_'): raise HTTPException(503,'Sandbox-Schlüssel fehlt.')
        with dbconn() as db:
            row=db.execute('SELECT session_id,request_id FROM billing_stripe_pilot WHERE owner_id=?',(user['id'],)).fetchone()
        if not row or not re.fullmatch(r'cs_test_[A-Za-z0-9_]+',row['session_id'] or ''):
            raise HTTPException(409,'Keine eindeutig gespeicherte Checkout-Sitzung; manuell abgleichen.')
        sid=row['session_id']
        try:
            with httpx.Client(timeout=20,follow_redirects=False) as client:
                resp=client.get('https://api.stripe.com/v1/checkout/sessions/'+sid,auth=(secret,''))
                resp.raise_for_status(); session=resp.json()
            if session.get('id')!=sid or session.get('livemode') is not False or session.get('client_reference_id')!=user['id'] or session.get('mode')!='subscription': raise ValueError()
            terminal=False
            if session.get('status')=='complete' and identifier(session.get('subscription'),'sub_'):
                with httpx.Client(timeout=12,follow_redirects=False) as client:
                    response=client.get('https://api.stripe.com/v1/subscriptions/'+session['subscription'],auth=(secret,''))
                    response.raise_for_status()
                    terminal=ended_subscription(session,response.json(),user['id'])
        except (httpx.HTTPError,ValueError,TypeError,AttributeError): raise HTTPException(502,'Stripe-Sitzung konnte nicht sicher geprüft werden.')
        sub=session.get('subscription'); customer=session.get('customer')
        with dbconn() as db:
            db.execute('UPDATE billing_stripe_events SET owner_id=? WHERE session_id=? AND owner_id IS NULL',(user['id'],sid))
            if isinstance(sub,str) and isinstance(customer,str):
                db.execute('UPDATE billing_stripe_events SET owner_id=? WHERE subscription_id=? AND customer_id=? AND owner_id IS NULL',(user['id'],sub,customer))
            # Release only verified terminal subscriptions or expired unpaid sessions.
            released=False
            if terminal:
                paid=db.execute('SELECT paid_until FROM billing_stripe_access WHERE owner_id=? AND subscription_id=?',(user['id'],sub)).fetchone()
                terminal=not paid or int(paid['paid_until'])<=time.time()
            if terminal or (session.get('status')=='expired' and session.get('payment_status')=='unpaid' and sub is None):
                released=bool(db.execute('DELETE FROM billing_stripe_pilot WHERE owner_id=? AND request_id=? AND session_id=? RETURNING owner_id',(user['id'],row['request_id'],sid)).fetchone())
            if released and terminal:
                db.execute('DELETE FROM billing_stripe_access WHERE owner_id=? AND subscription_id=?',(user['id'],sub))
        granted=refresh(dbconn,user['id']) if customer_enabled() and not released else False
        return {'status':session.get('status'),'payment_status':session.get('payment_status'),'released':released,'entitlements_granted':granted}

    def recover_checkout(user, cancel=False):
        if not pilot(user): raise HTTPException(403,'Stripe-Sandboxpilot ist deaktiviert.')
        secret=os.getenv('STRIPE_SECRET_KEY','').strip()
        if not secret.startswith('sk_test_'): raise HTTPException(503,'Sandbox-Schlüssel fehlt.')
        with dbconn() as db:
            row=db.execute('SELECT session_id,request_id,plan_code FROM billing_stripe_pilot WHERE owner_id=?',(user['id'],)).fetchone()
        if not row or not identifier(row['session_id'],'cs_test_'):
            raise HTTPException(409,'Keine eindeutig gespeicherte Stripe-Sitzung; Status prüfen.')
        sid=row['session_id']; endpoint='https://api.stripe.com/v1/checkout/sessions/'+sid
        def checked(response):
            response.raise_for_status(); session=response.json()
            if session.get('id')!=sid or session.get('livemode') is not False or session.get('client_reference_id')!=user['id'] or session.get('mode')!='subscription': raise ValueError()
            return session
        def unpaid_without_subscription(session):
            return session.get('payment_status')=='unpaid' and session.get('subscription') is None
        try:
            with httpx.Client(timeout=20,follow_redirects=False) as client:
                session=checked(client.get(endpoint,auth=(secret,'')))
                if session.get('status')=='open' and unpaid_without_subscription(session):
                    if not cancel:
                        if row['plan_code'] != 'starter':
                            raise HTTPException(409,'Alter Tarif nicht mehr buchbar. Offenen Checkout bitte abbrechen.')
                        url=session.get('url'); parsed=urlsplit(url or '')
                        if parsed.scheme!='https' or parsed.netloc!='checkout.stripe.com': raise ValueError()
                        return {'url':url,'released':False}
                    response=client.post(endpoint+'/expire',auth=(secret,''),headers={'Idempotency-Key':'expire-'+row['request_id']})
                    # If completion raced with expiration, retrieve the authoritative state.
                    session=checked(response) if response.is_success else checked(client.get(endpoint,auth=(secret,'')))
            if session.get('status')!='expired' or not unpaid_without_subscription(session):
                raise HTTPException(409,'Zahlung nicht abbrechbar oder fortsetzbar. Bitte Stripe-Status prüfen; möglicherweise läuft bereits eine Zahlung.')
        except (httpx.HTTPError,ValueError,TypeError,AttributeError,KeyError):
            raise HTTPException(502,'Stripe-Sitzung konnte nicht sicher geprüft werden. Keine neue Buchung freigegeben.')
        with dbconn() as db:
            released=bool(db.execute('DELETE FROM billing_stripe_pilot WHERE owner_id=? AND request_id=? AND session_id=? RETURNING owner_id',(user['id'],row['request_id'],sid)).fetchone())
        return {'released':released,'expired':True}

    @app.post('/api/billing/stripe/resume')
    def resume(user:dict=Depends(current_user)):
        return recover_checkout(user)

    @app.post('/api/billing/stripe/abort')
    def abort(user:dict=Depends(current_user)):
        return recover_checkout(user,True)

    @app.get('/api/billing/stripe/dashboard')
    def dashboard(user:dict=Depends(current_user)):
        if not pilot(user): raise HTTPException(403,'Stripe-Sandboxpilot ist deaktiviert.')
        secret=os.getenv('STRIPE_SECRET_KEY','')
        if not secret.startswith('sk_test_'): raise HTTPException(503,'Sandbox-Schlüssel fehlt.')
        with dbconn() as db:
            row=db.execute('SELECT session_id FROM billing_stripe_pilot WHERE owner_id=?',(user['id'],)).fetchone()
        if not row or not identifier(row['session_id'],'cs_test_'): raise HTTPException(409,'Keine Stripe-Sitzung.')
        from app.stripe_dashboard import snapshot
        try:
            with httpx.Client(timeout=12,follow_redirects=False) as client:
                def get(path,params=None):
                    r=client.get('https://api.stripe.com/v1/'+path,auth=(secret,''),params=params); r.raise_for_status(); return r.json()
                session=get('checkout/sessions/'+row['session_id'])
                if session.get('id')!=row['session_id'] or session.get('livemode') is not False or session.get('client_reference_id')!=user['id'] or session.get('mode')!='subscription': raise ValueError()
                if session.get('status')!='complete': return {'pending':True}
                sub=session.get('subscription'); customer=session.get('customer')
                if not identifier(sub,'sub_') or not identifier(customer,'cus_'): raise ValueError()
                subscription=get('subscriptions/'+sub)
                invoices=get('invoices',{'subscription':sub,'customer':customer,'limit':10})
                return snapshot(session,subscription,invoices,user['id'])
        except (httpx.HTTPError,ValueError,TypeError,KeyError,AttributeError):
            raise HTTPException(502,'Stripe-Mitgliedschaft konnte nicht sicher gelesen werden.')

    @app.get('/api/billing/stripe/pilot-status')
    def status(user:dict=Depends(current_user)):
        if not pilot(user): return {'enabled':False}
        with dbconn() as db:
            row=db.execute('SELECT session_id,plan_code FROM billing_stripe_pilot WHERE owner_id=?',(user['id'],)).fetchone()
            events=db.execute('SELECT event_type,payment_status,customer_id FROM billing_stripe_events WHERE owner_id=? ORDER BY event_created DESC,event_id DESC LIMIT 20',(user['id'],)).fetchall()
            refund_review=db.execute("SELECT 1 FROM billing_stripe_events r JOIN billing_stripe_events c ON c.customer_id=r.customer_id WHERE r.event_type='charge.refunded' AND c.owner_id=? AND c.session_id=? LIMIT 1",(user['id'],row['session_id'])).fetchone() if row else None
        return {'enabled':True,'reserved':bool(row),'events':[{'type':r['event_type'],'status':r['payment_status']} for r in events],'portal_available':bool(row and identifier(row['session_id'],'cs_test_')),'refund_review':bool(refund_review),'entitlements_granted':access_code(dbconn,user['id'])!='none'}

    @app.post('/api/billing/stripe/portal')
    def portal(user:dict=Depends(current_user)):
        if not pilot(user): raise HTTPException(403,'Stripe-Sandboxpilot ist deaktiviert.')
        secret=os.getenv('STRIPE_SECRET_KEY',''); base=(cloud_origin or os.getenv('STRIPE_RETURN_BASE') or os.getenv('PAYPAL_RETURN_BASE') or '').rstrip('/')
        parsed=urlsplit(base)
        if not secret.startswith('sk_test_') or parsed.scheme!='https' or not parsed.hostname or parsed.path or parsed.query or parsed.fragment or parsed.username or parsed.password: raise HTTPException(503,'Sandbox-Konfiguration fehlt.')
        with dbconn() as db:
            row=db.execute('SELECT session_id FROM billing_stripe_pilot WHERE owner_id=?',(user['id'],)).fetchone()
        if not row or not identifier(row['session_id'],'cs_test_'):
            raise HTTPException(409,'Keine eindeutig gespeicherte Stripe-Sitzung.')
        try:
            with httpx.Client(timeout=20,follow_redirects=False) as client:
                r=client.get('https://api.stripe.com/v1/checkout/sessions/'+row['session_id'],auth=(secret,''))
                r.raise_for_status(); session=r.json()
                if session.get('id')!=row['session_id'] or session.get('livemode') is not False or session.get('client_reference_id')!=user['id'] or session.get('mode')!='subscription': raise ValueError()
                customer=session.get('customer')
                if session.get('status')!='complete' or not identifier(customer,'cus_') or not identifier(session.get('subscription'),'sub_'):
                    raise HTTPException(409,'Der Stripe-Checkout ist noch nicht abgeschlossen.')
                config_id=os.getenv('STRIPE_STARTER_PORTAL_CONFIGURATION','').strip()
                if config_id:
                    if not identifier(config_id,'bpc_'):
                        raise HTTPException(503,'Ungültige optionale Stripe-Portal-ID.')
                    cfg_response=client.get('https://api.stripe.com/v1/billing_portal/configurations/'+config_id,auth=(secret,''))
                    cfg_response.raise_for_status(); cfg=cfg_response.json()
                else:
                    cfg_response=client.get('https://api.stripe.com/v1/billing_portal/configurations',auth=(secret,''),params={'is_default':'true','active':'true','limit':2})
                    cfg_response.raise_for_status(); listing=cfg_response.json()
                    configs=listing.get('data')
                    if not isinstance(configs,list) or len(configs)!=1 or listing.get('has_more') is not False or configs[0].get('is_default') is not True:
                        raise HTTPException(503,'Keine eindeutige aktive Stripe-Standardkonfiguration gefunden.')
                    cfg=configs[0]; config_id=cfg.get('id')
                if not identifier(config_id,'bpc_') or cfg.get('id')!=config_id or cfg.get('livemode') is not False or cfg.get('active') is not True or (cfg.get('features') or {}).get('subscription_update',{}).get('enabled') is not False:
                    raise HTTPException(503,'Bitte Tarif- und Mengenwechsel im Stripe-Kundenportal deaktivieren.')
                r=client.post('https://api.stripe.com/v1/billing_portal/sessions',auth=(secret,''),data={'customer':customer,'return_url':base+'/?stripe_return=portal','configuration':config_id})
                r.raise_for_status(); result=r.json(); url=result['url']; p=urlsplit(url)
                if result.get('livemode') is not False or p.scheme!='https' or p.hostname!='billing.stripe.com': raise ValueError()
        except (httpx.HTTPError,ValueError,KeyError,TypeError,AttributeError): raise HTTPException(502,'Stripe-Portal konnte nicht sicher geöffnet werden.')
        return {'url':url}
