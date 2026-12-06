import os, sqlite3, unittest
from contextlib import contextmanager
from unittest.mock import patch
import httpx
from fastapi import FastAPI, HTTPException
from app.paypal_billing import install

class MigrationTest(unittest.TestCase):
    def test_owner_confirmed_cancel_only(self):
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        db.executescript("CREATE TABLE billing_subscriptions(id TEXT,owner_id TEXT,provider TEXT,external_subscription_id TEXT,plan_code TEXT,status TEXT,current_period_end TEXT,updated_at TEXT); INSERT INTO billing_subscriptions VALUES('1','owner','paypal_sandbox','I-OLD','starter','CANCELLED_REVIEW','2027-01-04','old');")
        @contextmanager
        def conn():
            with db: yield db
        app=FastAPI(); install(app,lambda:{},conn,[])
        ep=next(r.endpoint for r in app.routes if r.path=='/api/billing/paypal/finish-owner-migration')
        req=ep.__annotations__['req'](subscription_id='I-OLD'); owner={'id':'owner','auth_type':'admin_token'}
        env={'STRIPE_MODE':'sandbox','PAYPAL_MODE':'sandbox','BILLING_ENABLED':'true','PAYPAL_CLIENT_ID':'test','PAYPAL_CLIENT_SECRET':'test','PAYPAL_WEBHOOK_ID':'test','PAYPAL_RETURN_BASE':'https://example.com'}
        with patch.dict(os.environ,env,clear=True),patch.object(httpx.Client,'post',return_value=httpx.Response(200,json={'access_token':'test'})),patch.object(httpx.Client,'request') as remote:
            with self.assertRaises(HTTPException): ep(req,{'id':'other','auth_type':'session'})
            remote.return_value=httpx.Response(200,json={'id':'I-OLD','status':'ACTIVE'})
            with self.assertRaises(HTTPException): ep(req,owner)
            self.assertEqual(db.execute('SELECT status FROM billing_subscriptions').fetchone()[0],'CANCELLED_REVIEW')
            remote.return_value=httpx.Response(200,json={'id':'I-OLD','status':'CANCELLED'})
            self.assertTrue(ep(req,owner)['ok'])
            self.assertEqual(tuple(db.execute('SELECT status,current_period_end FROM billing_subscriptions').fetchone()),('CANCELLED','2027-01-04'))
            with self.assertRaises(HTTPException): ep(req,owner)
        db.close()
