import os, sqlite3, tempfile, unittest
from contextlib import contextmanager
from unittest.mock import patch
from fastapi import FastAPI
from fastapi.testclient import TestClient
from app.paypal_billing import install

class BillingTest(unittest.TestCase):
    def test_membership_guard(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {'BILLING_ENABLED':'true','PAYPAL_MODE':'sandbox','PAYPAL_CLIENT_ID':'test','PAYPAL_CLIENT_SECRET':'test','PAYPAL_WEBHOOK_ID':'test','PAYPAL_RETURN_BASE':'https://example.com','PAYPAL_PLAN_STARTER':'P-TEST','PAYPAL_PLAN_BUSINESS':'P-BIZ'}):
            @contextmanager
            def dbconn():
                db=sqlite3.connect(tmp+'/db'); db.row_factory=sqlite3.Row
                try:
                    with db: yield db
                finally: db.close()
            with dbconn() as db:
                db.executescript('CREATE TABLE billing_checkout_guard(owner_id TEXT PRIMARY KEY, created_at TEXT); CREATE TABLE billing_subscriptions(id TEXT PRIMARY KEY, owner_id TEXT, provider TEXT, external_subscription_id TEXT, plan_code TEXT, status TEXT, current_period_end TEXT, updated_at TEXT);')
            app=FastAPI(); install(app,lambda:{'id':'u'},dbconn,[{'code':'starter','name':'Starter','monthly_eur':19.99},{'code':'team','name':'Business','monthly_eur':49.99}]); client=TestClient(app)
            with dbconn() as db:
                db.execute("INSERT INTO billing_subscriptions VALUES('1','u','paypal_sandbox','I-TEST','starter','ACTIVE',NULL,'2026-01-01')")
                db.execute("INSERT INTO billing_subscriptions VALUES('2','u','paypal_sandbox','I-OLD','starter','APPROVAL_PENDING',NULL,'2026-02-01')")
            data=client.get('/api/billing/overview').json(); self.assertEqual(data['current_plan'],'Starter'); self.assertTrue(data['checkout_blocked']); self.assertTrue(data['draft_plans'][1]['checkout_ready']); self.assertFalse(data['entitlements_enforced'])
            self.assertEqual(client.post('/api/billing/paypal/cancel',json={'subscription_id':'I-OTHER'}).status_code,404)
            self.assertEqual(client.post('/api/billing/paypal/resume',json={'subscription_id':'I-OLD'}).status_code,409)
            # Simulate PayPal responses without credentials or network.
            import httpx
            def fake_post(self,url,**kw): return httpx.Response(200,json={'access_token':'test'})
            def fake_request(self,method,url,**kw):
                if '/plans/' in url: return httpx.Response(200,json={'status':'ACTIVE','billing_cycles':[{'tenure_type':'REGULAR','total_cycles':0,'frequency':{'interval_unit':'MONTH','interval_count':1},'pricing_scheme':{'fixed_price':{'value':'19.99','currency_code':'EUR'}}}]})
                ident=url.rsplit('/',1)[-1]; return httpx.Response(200,json={'id':ident,'plan_id':'P-TEST','status':'ACTIVE' if ident=='I-TEST' else 'APPROVAL_PENDING'})
            with patch.object(httpx.Client,'post',fake_post),patch.object(httpx.Client,'request',fake_request):
                # Invoke endpoint directly because TestClient also inherits httpx.Client.
                route=next(r for r in app.routes if r.path=='/api/billing/paypal/checkout')
                from app.paypal_billing import Checkout
                from fastapi import HTTPException
                with self.assertRaises(HTTPException) as ctx: route.endpoint(Checkout(plan_code='starter'),{'id':'u'})
                self.assertEqual(ctx.exception.status_code,409)
            with dbconn() as db: self.assertIsNone(db.execute('SELECT * FROM billing_checkout_guard').fetchone())
    def test_missing_review_and_partial_refresh(self):
        import httpx
        from fastapi import HTTPException
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {'BILLING_ENABLED':'true','PAYPAL_MODE':'sandbox','PAYPAL_CLIENT_ID':'test','PAYPAL_CLIENT_SECRET':'test','PAYPAL_WEBHOOK_ID':'test','PAYPAL_RETURN_BASE':'https://example.com','PAYPAL_PLAN_STARTER':'P-TEST'}):
            @contextmanager
            def dbconn():
                db=sqlite3.connect(tmp+'/db'); db.row_factory=sqlite3.Row
                try:
                    with db: yield db
                finally: db.close()
            with dbconn() as db:
                db.executescript("CREATE TABLE billing_checkout_guard(owner_id TEXT PRIMARY KEY, created_at TEXT); CREATE TABLE billing_subscriptions(id TEXT PRIMARY KEY, owner_id TEXT, provider TEXT, external_subscription_id TEXT, plan_code TEXT, status TEXT, current_period_end TEXT, updated_at TEXT); INSERT INTO billing_subscriptions VALUES('1','owner','paypal_sandbox','I-OLD','starter','APPROVAL_PENDING',NULL,'2026-02-01'); INSERT INTO billing_subscriptions VALUES('2','owner','paypal_sandbox','I-ACTIVE','starter','ACTIVE',NULL,'2026-01-01');")
            user={'id':'owner','auth_type':'admin_token'}
            app=FastAPI(); install(app,lambda:user,dbconn,[{'code':'starter','name':'Starter','monthly_eur':19.99}])
            def endpoint(name): return next(r.endpoint for r in app.routes if r.path=='/api/billing/'+name)
            review=endpoint('paypal/review-missing'); refresh=endpoint('paypal/refresh'); overview=endpoint('overview')
            req=lambda ident: review.__annotations__['req'](subscription_id=ident)
            def fake_post(self,url,**kw): return httpx.Response(200,json={'access_token':'test'})
            def fake_request(self,method,url,**kw):
                if '/plans/' in url: return httpx.Response(200,json={'status':'ACTIVE','billing_cycles':[{'tenure_type':'REGULAR','total_cycles':0,'frequency':{'interval_unit':'MONTH','interval_count':1},'pricing_scheme':{'fixed_price':{'value':'19.99','currency_code':'EUR'}}}]})
                if url.endswith('I-OLD'): return httpx.Response(404,json={'name':'RESOURCE_NOT_FOUND'})
                return httpx.Response(200,json={'id':'I-ACTIVE','plan_id':'P-TEST','status':'CANCELLED'})
            with patch.object(httpx.Client,'post',fake_post),patch.object(httpx.Client,'request',fake_request):
                with self.assertRaises(HTTPException): review(req('I-ACTIVE'),user)
                with self.assertRaises(HTTPException): review(req('I-OLD'),{'id':'owner'})
                self.assertEqual(len(refresh(user)['errors']),1)
                self.assertTrue(overview(user)['checkout_blocked'])
                self.assertTrue(review(req('I-OLD'),user)['ok'])
                self.assertFalse(overview(user)['checkout_blocked'])
                self.assertEqual(refresh(user)['errors'],[])
    def test_sdk_resume_and_abandon(self):
        import httpx
        from fastapi import HTTPException
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {'BILLING_ENABLED':'true','PAYPAL_MODE':'sandbox','PAYPAL_CLIENT_ID':'public','PAYPAL_CLIENT_SECRET':'private','PAYPAL_WEBHOOK_ID':'test','PAYPAL_RETURN_BASE':'https://example.com','PAYPAL_PLAN_STARTER':'P-TEST'}):
            @contextmanager
            def dbconn():
                db=sqlite3.connect(tmp+'/db'); db.row_factory=sqlite3.Row
                try:
                    with db: yield db
                finally: db.close()
            with dbconn() as db:
                db.executescript("CREATE TABLE billing_checkout_guard(owner_id TEXT PRIMARY KEY, created_at TEXT); CREATE TABLE billing_subscriptions(id TEXT PRIMARY KEY, owner_id TEXT, provider TEXT, external_subscription_id TEXT, plan_code TEXT, status TEXT, current_period_end TEXT, updated_at TEXT); INSERT INTO billing_subscriptions VALUES('1','u','paypal_sandbox','I-OLD','starter','APPROVAL_PENDING',NULL,'2026-02-01');")
            user={'id':'u'}; app=FastAPI(); install(app,lambda:user,dbconn,[{'code':'starter','name':'Starter','monthly_eur':19.99}])
            def endpoint(name): return next(r.endpoint for r in app.routes if r.path=='/api/billing/paypal/'+name)
            self.assertEqual(endpoint('sdk-config')(user),{'client_id':'public','mode':'sandbox'})
            abandon=endpoint('abandon'); req=abandon.__annotations__['req'](subscription_id='I-OLD'); state=['APPROVAL_PENDING']; reject=[True]
            def fake_post(self,url,**kw): return httpx.Response(200,json={'access_token':'test'})
            def fake_request(self,method,url,**kw):
                if method=='POST':
                    if reject[0]: return httpx.Response(422,json={'name':'UNPROCESSABLE_ENTITY'})
                    state[0]='CANCELLED'; return httpx.Response(204)
                return httpx.Response(200,json={'id':'I-OLD','plan_id':'P-TEST','status':state[0],'links':[{'rel':'approve','href':'https://www.sandbox.paypal.com/checkout'}]})
            with patch.object(httpx.Client,'post',fake_post),patch.object(httpx.Client,'request',fake_request):
                self.assertEqual(endpoint('resume')(req,user)['subscription_id'],'I-OLD')
                with self.assertRaises(HTTPException): abandon(req,{'id':'other'})
                with self.assertRaises(HTTPException): abandon(req,user)
                with dbconn() as db: self.assertEqual(db.execute('SELECT status FROM billing_subscriptions').fetchone()[0],'APPROVAL_PENDING')
                reject[0]=False; self.assertTrue(abandon(req,user)['ok'])
                with dbconn() as db: self.assertEqual(db.execute('SELECT status FROM billing_subscriptions').fetchone()[0],'CANCELLED')
if __name__=='__main__': unittest.main()
