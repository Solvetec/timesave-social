import os, sqlite3, tempfile, unittest
from contextlib import contextmanager
from unittest.mock import patch
import httpx
from fastapi import FastAPI, HTTPException
from app.paypal_billing import install, Checkout

class NativeCheckoutTest(unittest.TestCase):
    def test_native_binding_and_duplicate_guard(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {'BILLING_ENABLED':'true','PAYPAL_MODE':'sandbox','PAYPAL_CLIENT_ID':'public','PAYPAL_CLIENT_SECRET':'private','PAYPAL_WEBHOOK_ID':'test','PAYPAL_RETURN_BASE':'https://example.com','PAYPAL_PLAN_STARTER':'P-TEST'}):
            @contextmanager
            def dbconn():
                db=sqlite3.connect(tmp+'/db'); db.row_factory=sqlite3.Row
                try:
                    with db: yield db
                finally: db.close()
            with dbconn() as db:
                db.executescript('CREATE TABLE billing_checkout_guard(owner_id TEXT PRIMARY KEY, created_at TEXT); CREATE TABLE billing_native_intents(owner_id TEXT PRIMARY KEY, nonce TEXT UNIQUE, plan_code TEXT, created_at TEXT); CREATE TABLE billing_subscriptions(id TEXT PRIMARY KEY, owner_id TEXT, provider TEXT, external_subscription_id TEXT, plan_code TEXT, status TEXT, current_period_end TEXT, updated_at TEXT, UNIQUE(provider,external_subscription_id));')
            with dbconn() as db:
                db.execute('INSERT INTO billing_subscriptions VALUES(?,?,?,?,?,?,?,?)',('old','u','paypal_sandbox','I-OLD','starter','SANDBOX_RESET',None,'2026-01-01'))
            user={'id':'u'}; app=FastAPI(); install(app,lambda:user,dbconn,[{'code':'starter','name':'Starter','monthly_eur':19.99}])
            def endpoint(name): return next(r.endpoint for r in app.routes if r.path=='/api/billing/paypal/'+name)
            nonce=['']; status=['APPROVAL_PENDING']; pid=['P-TEST']
            def fake_post(self,url,**kw): return httpx.Response(200,json={'access_token':'test'})
            def fake_request(self,method,url,**kw):
                if '/plans/' in url: return httpx.Response(200,json={'status':'ACTIVE','billing_cycles':[{'tenure_type':'REGULAR','total_cycles':0,'frequency':{'interval_unit':'MONTH','interval_count':1},'pricing_scheme':{'fixed_price':{'value':'19.99','currency_code':'EUR'}}}]})
                if url.endswith('/I-OLD'): return httpx.Response(404,json={'name':'RESOURCE_NOT_FOUND','details':[{'issue':'INVALID_RESOURCE_ID'}]})
                return httpx.Response(200,json={'id':url.rsplit('/',1)[-1],'plan_id':pid[0],'custom_id':nonce[0],'status':status[0]})
            start=endpoint('native-start'); register=endpoint('native-register'); req=register.__annotations__['req'](subscription_id='I-NEW')
            with patch.object(httpx.Client,'post',fake_post),patch.object(httpx.Client,'request',fake_request):
                result=start(Checkout(plan_code='starter'),user); nonce[0]=result['custom_id']; self.assertEqual(result['plan_id'],'P-TEST')
                with self.assertRaises(HTTPException): start(Checkout(plan_code='starter'),user)
                with self.assertRaises(HTTPException): register(req,{'id':'other'})
                pid[0]='P-WRONG'
                with self.assertRaises(HTTPException): register(req,user)
                pid[0]='P-TEST'; self.assertEqual(register(req,user)['status'],'APPROVAL_PENDING')
                with self.assertRaises(HTTPException): start(Checkout(plan_code='starter'),user)
                status[0]='ACTIVE'; self.assertEqual(register(req,user)['status'],'ACTIVE')
                with dbconn() as db:
                    self.assertEqual(db.execute('SELECT COUNT(*) FROM billing_subscriptions').fetchone()[0],2)
                    self.assertEqual(db.execute('SELECT COUNT(*) FROM billing_checkout_guard').fetchone()[0],0)
                    self.assertEqual(db.execute('SELECT COUNT(*) FROM billing_native_intents').fetchone()[0],0)
