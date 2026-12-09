import unittest, sqlite3, hmac, hashlib
from app.stripe_events import verify, record
from fastapi import HTTPException

class StripeEventsTests(unittest.TestCase):
    def test_signature(self):
        body=b'{"test":true}'; secret='whsec_test'; ts=1000
        sig=hmac.new(secret.encode(),b'1000.'+body,hashlib.sha256).hexdigest(); header='t=1000,v1='+sig
        self.assertTrue(verify(body,header,secret,now=1001))
        self.assertFalse(verify(body+b' ',header,secret,now=1001))
        self.assertFalse(verify(body,header,secret,now=1301))
        self.assertFalse(verify(body,'invalid',secret,now=1001))
    def test_journal(self):
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        db.executescript('CREATE TABLE billing_stripe_pilot(owner_id TEXT,session_id TEXT); CREATE TABLE billing_stripe_events(event_id TEXT PRIMARY KEY,event_type TEXT,event_created BIGINT,owner_id TEXT,session_id TEXT,customer_id TEXT,subscription_id TEXT,payment_status TEXT); INSERT INTO billing_stripe_pilot VALUES("owner","cs_test_abc");')
        e={'id':'evt_test','type':'checkout.session.completed','created':1000,'livemode':False,'data':{'object':{'id':'cs_test_abc','customer':'cus_abc','subscription':'sub_abc','payment_status':'unpaid'}}}
        self.assertTrue(record(db,e)); self.assertFalse(record(db,e)); self.assertEqual(db.execute('SELECT owner_id,payment_status FROM billing_stripe_events').fetchone()[:],('owner','unpaid'))
        e['id']='evt_other'; e['data']['object']['id']='cs_test_other'; self.assertTrue(record(db,e)); self.assertIsNone(db.execute('SELECT owner_id FROM billing_stripe_events WHERE event_id=?',('evt_other',)).fetchone()[0]); e['livemode']=True
        with self.assertRaises(HTTPException): record(db,e)
        db.close()

    def test_out_of_order_invoice(self):
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        db.executescript('CREATE TABLE billing_stripe_pilot(owner_id TEXT,session_id TEXT); CREATE TABLE billing_stripe_events(event_id TEXT PRIMARY KEY,event_type TEXT,event_created BIGINT,owner_id TEXT,session_id TEXT,customer_id TEXT,subscription_id TEXT,payment_status TEXT); INSERT INTO billing_stripe_pilot VALUES("owner","cs_test_abc");')
        invoice={'id':'evt_invoice','type':'invoice.paid','created':1000,'livemode':False,'data':{'object':{'id':'in_abc','customer':'cus_abc','status':'paid','parent':{'subscription_details':{'subscription':'sub_abc'}}}}}
        record(db,invoice)
        self.assertIsNone(db.execute('SELECT owner_id FROM billing_stripe_events').fetchone()[0])
        session={'id':'evt_session','type':'checkout.session.completed','created':1001,'livemode':False,'data':{'object':{'id':'cs_test_abc','customer':'cus_abc','subscription':'sub_abc','payment_status':'paid'}}}
        record(db,session)
        self.assertEqual(db.execute("SELECT owner_id FROM billing_stripe_events WHERE event_id='evt_invoice'").fetchone()[0],'owner')
        db.close()

    def test_reconcile_expired_only(self):
        import os
        from contextlib import contextmanager
        from unittest.mock import patch
        from fastapi import FastAPI
        from app.stripe_events import install
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        db.executescript('CREATE TABLE billing_stripe_pilot(owner_id TEXT,request_id TEXT,session_id TEXT); CREATE TABLE billing_stripe_events(owner_id TEXT,session_id TEXT,subscription_id TEXT,customer_id TEXT); INSERT INTO billing_stripe_pilot VALUES("owner","nonce","cs_test_abc");')
        @contextmanager
        def conn():
            with db: yield db
        app=FastAPI(); install(app,lambda:{},conn)
        ep=next(r.endpoint for r in app.routes if r.path=='/api/billing/stripe/reconcile')
        owner={'id':'owner','auth_type':'admin_token'}
        env={'STRIPE_ENABLED':'true','STRIPE_MODE':'sandbox','STRIPE_CHECKOUT_PILOT':'true','STRIPE_SECRET_KEY':'sk_test_example'}
        with patch.dict(os.environ,env,clear=True),patch('app.stripe_events.httpx.Client') as client:
            response=client.return_value.__enter__.return_value.get.return_value
            payload={'id':'cs_test_abc','livemode':False,'client_reference_id':'owner','mode':'subscription','status':'complete','payment_status':'unpaid','subscription':'sub_abc','customer':'cus_abc'}
            response.json.return_value=payload
            self.assertFalse(ep(owner)['released'])
            response.json.return_value={**payload,'status':'expired','subscription':None}
            self.assertTrue(ep(owner)['released'])
            self.assertIsNone(db.execute('SELECT * FROM billing_stripe_pilot').fetchone())
        db.close()

    def test_terminal_subscription_scope(self):
        from app.stripe_events import ended_subscription
        session={'status':'complete','subscription':'sub_abc','customer':'cus_abc'}
        sub={'id':'sub_abc','customer':'cus_abc','livemode':False,'metadata':{'owner_id':'user'},'status':'canceled'}
        self.assertTrue(ended_subscription(session,sub,'user'))
        self.assertFalse(ended_subscription(session,sub,'other'))
        for status in ('active','past_due','incomplete','unpaid','paused','trialing'):
            self.assertFalse(ended_subscription(session,{**sub,'status':status},'user'))
        self.assertFalse(ended_subscription(session,{**sub,'livemode':True},'user'))
        self.assertFalse(ended_subscription(session,{**sub,'customer':'cus_other'},'user'))
        self.assertTrue(ended_subscription(session,{**sub,'status':'incomplete_expired'},'user'))

    def test_rebook_after_terminal_subscription(self):
        import os,time
        from contextlib import contextmanager
        from unittest.mock import patch
        from fastapi import FastAPI
        from app.stripe_events import install
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        db.executescript('CREATE TABLE billing_stripe_pilot(owner_id TEXT,request_id TEXT,session_id TEXT); CREATE TABLE billing_stripe_events(owner_id TEXT,session_id TEXT,subscription_id TEXT,customer_id TEXT); CREATE TABLE billing_stripe_access(owner_id TEXT,subscription_id TEXT,paid_until INTEGER); INSERT INTO billing_stripe_pilot VALUES("owner","nonce","cs_test_abc"); INSERT INTO billing_stripe_events VALUES("owner","cs_test_abc","sub_abc","cus_abc");')
        @contextmanager
        def conn():
            with db: yield db
        app=FastAPI(); install(app,lambda:{},conn)
        ep=next(r.endpoint for r in app.routes if r.path=='/api/billing/stripe/reconcile')
        session={'id':'cs_test_abc','livemode':False,'client_reference_id':'owner','mode':'subscription','status':'complete','payment_status':'paid','subscription':'sub_abc','customer':'cus_abc'}
        sub={'id':'sub_abc','customer':'cus_abc','livemode':False,'metadata':{'owner_id':'owner'},'status':'canceled'}
        env={'STRIPE_ENABLED':'true','STRIPE_MODE':'sandbox','STRIPE_CHECKOUT_PILOT':'true','STRIPE_SECRET_KEY':'sk_test_example'}
        with patch.dict(os.environ,env,clear=True),patch('app.stripe_events.httpx.Client') as client:
            response=client.return_value.__enter__.return_value.get.return_value
            db.execute('INSERT INTO billing_stripe_access VALUES(?,?,?)',('owner','sub_abc',int(time.time())+600))
            response.json.side_effect=[session,sub]
            self.assertFalse(ep({'id':'owner','auth_type':'admin_token'})['released'])
            db.execute('UPDATE billing_stripe_access SET paid_until=0')
            response.json.side_effect=[session,sub]
            self.assertTrue(ep({'id':'owner','auth_type':'admin_token'})['released'])
            self.assertIsNone(db.execute('SELECT * FROM billing_stripe_pilot').fetchone())
            self.assertIsNotNone(db.execute('SELECT * FROM billing_stripe_events').fetchone())
        db.close()

    def test_refund_owner_and_early_delivery(self):
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        db.executescript('CREATE TABLE billing_stripe_pilot(owner_id TEXT,session_id TEXT); CREATE TABLE billing_stripe_events(event_id TEXT PRIMARY KEY,event_type TEXT,event_created BIGINT,owner_id TEXT,session_id TEXT,customer_id TEXT,subscription_id TEXT,payment_status TEXT); INSERT INTO billing_stripe_pilot VALUES("alice","cs_test_abc");')
        refund={'id':'evt_refund','type':'charge.refunded','created':1000,'livemode':False,'data':{'object':{'id':'ch_abc','customer':'cus_abc'}}}
        record(db,refund)
        self.assertIsNone(db.execute('SELECT owner_id FROM billing_stripe_events').fetchone()[0])
        session={'id':'evt_checkout','type':'checkout.session.completed','created':1001,'livemode':False,'data':{'object':{'id':'cs_test_abc','customer':'cus_abc','subscription':'sub_abc','payment_status':'paid'}}}
        record(db,session)
        self.assertEqual(db.execute("SELECT owner_id FROM billing_stripe_events WHERE event_id='evt_refund'").fetchone()[0],'alice')
        record(db,{**refund,'id':'evt_second'})
        self.assertEqual(db.execute("SELECT owner_id FROM billing_stripe_events WHERE event_id='evt_second'").fetchone()[0],'alice')
        record(db,{**refund,'id':'evt_unrelated','data':{'object':{'customer':'cus_other'}}})
        self.assertIsNone(db.execute("SELECT owner_id FROM billing_stripe_events WHERE event_id='evt_unrelated'").fetchone()[0])
        db.close()

    def test_invoice_requires_matching_customer(self):
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        db.executescript('CREATE TABLE billing_stripe_pilot(owner_id TEXT,session_id TEXT); CREATE TABLE billing_stripe_events(event_id TEXT PRIMARY KEY,event_type TEXT,event_created BIGINT,owner_id TEXT,session_id TEXT,customer_id TEXT,subscription_id TEXT,payment_status TEXT); INSERT INTO billing_stripe_pilot VALUES("alice","cs_test_abc");')
        record(db,{'id':'evt_checkout','type':'checkout.session.completed','created':1000,'livemode':False,'data':{'object':{'id':'cs_test_abc','customer':'cus_abc','subscription':'sub_abc'}}})
        record(db,{'id':'evt_wrong','type':'invoice.paid','created':1001,'livemode':False,'data':{'object':{'customer':'cus_wrong','subscription':'sub_abc','status':'paid'}}})
        self.assertIsNone(db.execute("SELECT owner_id FROM billing_stripe_events WHERE event_id='evt_wrong'").fetchone()[0])
        db.close()

    def test_portal_without_checkout_event(self):
        from contextlib import contextmanager
        from unittest.mock import patch
        from fastapi import FastAPI
        from app.stripe_events import install
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        db.executescript('CREATE TABLE billing_stripe_pilot(owner_id TEXT,session_id TEXT); INSERT INTO billing_stripe_pilot VALUES("owner","cs_test_abc");')
        @contextmanager
        def conn(): yield db
        app=FastAPI(); install(app,lambda:{},conn)
        ep=next(r.endpoint for r in app.routes if r.path=='/api/billing/stripe/portal')
        env={'STRIPE_ENABLED':'true','STRIPE_MODE':'sandbox','STRIPE_CHECKOUT_PILOT':'true','STRIPE_SECRET_KEY':'sk_test_example','STRIPE_RETURN_BASE':'https://example.com','STRIPE_STARTER_PORTAL_CONFIGURATION':'bpc_test'}
        session={'id':'cs_test_abc','livemode':False,'client_reference_id':'owner','mode':'subscription','status':'complete','subscription':'sub_abc','customer':'cus_abc'}
        with patch.dict('os.environ',env,clear=True),patch('app.stripe_events.httpx.Client') as client:
            c=client.return_value.__enter__.return_value
            cfg={'id':'bpc_test','livemode':False,'active':True,'features':{'subscription_update':{'enabled':False}}}
            from unittest.mock import MagicMock
            def response_for(url,**kwargs):
                response=MagicMock(); response.json.return_value=({'data':[cfg],'has_more':False} if url.endswith('/configurations') else cfg if '/configurations/' in url else session)
                return response
            c.get.side_effect=response_for
            c.post.return_value.json.return_value={'livemode':False,'url':'https://billing.stripe.com/test'}
            user={'id':'owner','auth_type':'admin_token'}
            self.assertEqual(ep(user)['url'],'https://billing.stripe.com/test')
            c.post.assert_called_once()
            self.assertEqual(c.post.call_args.kwargs['data']['return_url'],'https://example.com/?stripe_return=portal')
            for change in ({'client_reference_id':'other'},{'status':'open'},{'livemode':True}):
                original=session.copy(); session.update(change)
                with self.assertRaises(HTTPException): ep(user)
                session.clear(); session.update(original)
            cfg['features']['subscription_update']['enabled']=True
            with self.assertRaises(HTTPException): ep(user)
            c.post.assert_called_once()
            with patch.dict('os.environ',{'STRIPE_STARTER_PORTAL_CONFIGURATION':''}):
                cfg['features']['subscription_update']['enabled']=False
                cfg['is_default']=True
                c.post.reset_mock()
                self.assertEqual(ep(user)['url'],'https://billing.stripe.com/test')
                self.assertEqual(c.post.call_args.kwargs['data']['configuration'],'bpc_test')
                cfg['is_default']=False
                with self.assertRaises(HTTPException): ep(user)
                cfg['is_default']=True
                cfg['features']['subscription_update']['enabled']=True
                with self.assertRaises(HTTPException): ep(user)
                c.post.assert_called_once()
        db.close()
