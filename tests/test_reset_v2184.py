import os, sqlite3, tempfile, unittest
from contextlib import contextmanager
from unittest.mock import patch
import httpx
from fastapi import FastAPI, HTTPException
from app.paypal_billing import install

class ResetTest(unittest.TestCase):
    def test_owner_reset_and_late_activation(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {'BILLING_ENABLED':'true','PAYPAL_MODE':'sandbox','PAYPAL_CLIENT_ID':'public','PAYPAL_CLIENT_SECRET':'private','PAYPAL_WEBHOOK_ID':'test','PAYPAL_RETURN_BASE':'https://example.com','PAYPAL_PLAN_STARTER':'P-TEST'}):
            @contextmanager
            def dbconn():
                db=sqlite3.connect(tmp+'/db'); db.row_factory=sqlite3.Row
                try:
                    with db: yield db
                finally: db.close()
            with dbconn() as db:
                db.executescript("CREATE TABLE billing_checkout_guard(owner_id TEXT PRIMARY KEY, created_at TEXT); CREATE TABLE billing_subscriptions(id TEXT PRIMARY KEY, owner_id TEXT, provider TEXT, external_subscription_id TEXT, plan_code TEXT, status TEXT, current_period_end TEXT, updated_at TEXT); INSERT INTO billing_subscriptions VALUES('1','owner','paypal_sandbox','I-OLD','starter','APPROVAL_PENDING',NULL,'2026-02-01');")
            user={'id':'owner','auth_type':'admin_token'}; app=FastAPI(); install(app,lambda:user,dbconn,[{'code':'starter','name':'Starter','monthly_eur':19.99}])
            def endpoint(name): return next(r.endpoint for r in app.routes if r.path=='/api/billing/'+name)
            reset=endpoint('paypal/sandbox-reset'); req=reset.__annotations__['req'](subscription_id='I-OLD'); state=['APPROVAL_PENDING']; paid=[False]; failure=[None]
            def fake_post(self,url,**kw): return httpx.Response(200,json={'access_token':'test'})
            def fake_request(self,method,url,**kw):
                if method=='POST': return httpx.Response(404,json={'name':'RESOURCE_NOT_FOUND'})
                if failure[0]: return httpx.Response(failure[0],json={'name':'RESOURCE_NOT_FOUND'})
                return httpx.Response(200,json={'id':'I-OLD','plan_id':'P-TEST','status':state[0],'billing_info':{'last_payment':{'amount':{'value':'19.99'}}} if paid[0] else {}})
            with patch.object(httpx.Client,'post',fake_post),patch.object(httpx.Client,'request',fake_request):
                with self.assertRaises(HTTPException): reset(req,{'id':'owner'})
                paid[0]=True
                with self.assertRaises(HTTPException): reset(req,user)
                paid[0]=False
                self.assertTrue(reset(req,user)['local_only'])
                self.assertFalse(endpoint('overview')(user)['checkout_blocked'])
                endpoint('paypal/refresh')(user)
                self.assertFalse(endpoint('overview')(user)['checkout_blocked'])
                failure[0]=404
                self.assertFalse(endpoint('paypal/refresh')(user)['errors'])
                self.assertFalse(endpoint('overview')(user)['checkout_blocked'])
                self.assertEqual(endpoint('overview')(user)['subscriptions'][0]['status'],'SANDBOX_RESET')
                failure[0]=403
                self.assertTrue(endpoint('paypal/refresh')(user)['errors'])
                failure[0]=None
                state[0]='ACTIVE'; endpoint('paypal/refresh')(user)
                self.assertTrue(endpoint('overview')(user)['checkout_blocked'])
                self.assertEqual(endpoint('overview')(user)['active_count'],1)
                failure[0]=404
                self.assertTrue(endpoint('paypal/refresh')(user)['errors'])
                self.assertTrue(endpoint('overview')(user)['checkout_blocked'])
