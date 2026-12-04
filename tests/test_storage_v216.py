import os, sqlite3, tempfile, unittest
from contextlib import contextmanager
from unittest.mock import patch
from fastapi import FastAPI, HTTPException
from app.paypal_billing import install
from app.db import _translate_sql_for_postgres
import httpx

class StorageTest(unittest.TestCase):
    def test_owner_recovery_and_persistence(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {'BILLING_ENABLED':'true','PAYPAL_MODE':'sandbox','PAYPAL_CLIENT_ID':'test','PAYPAL_CLIENT_SECRET':'test','PAYPAL_WEBHOOK_ID':'test','PAYPAL_RETURN_BASE':'https://example.com','PAYPAL_PLAN_STARTER':'P-TEST'}):
            @contextmanager
            def dbconn():
                db=sqlite3.connect(tmp+'/db'); db.row_factory=sqlite3.Row
                try:
                    with db: yield db
                finally: db.close()
            with dbconn() as db:
                db.executescript('CREATE TABLE billing_plan_changes(id TEXT,subscription_id TEXT,state TEXT); CREATE TABLE billing_checkout_guard(owner_id TEXT PRIMARY KEY, created_at TEXT); CREATE TABLE billing_subscriptions(id TEXT PRIMARY KEY, owner_id TEXT, provider TEXT, external_subscription_id TEXT, plan_code TEXT, status TEXT, current_period_end TEXT, updated_at TEXT, UNIQUE(provider,external_subscription_id));')
            def build():
                app=FastAPI(); install(app,lambda:{'id':'owner'},dbconn,[{'code':'starter','name':'Starter','monthly_eur':19.99}],storage_backend='postgres',storage_persistent=True); return app
            app=build(); route=next(r for r in app.routes if r.path=='/api/billing/paypal/recover-owner'); req=route.endpoint.__annotations__['req'](subscription_id='I-TEST')
            with self.assertRaises(HTTPException) as ctx: route.endpoint(req,{'id':'owner','auth_type':'session'})
            self.assertEqual(ctx.exception.status_code,403)
            with patch.object(httpx.Client,'post',return_value=httpx.Response(200,json={'access_token':'test'})),patch.object(httpx.Client,'request',return_value=httpx.Response(200,json={'id':'I-TEST','plan_id':'P-TEST','status':'ACTIVE'})):
                self.assertTrue(route.endpoint(req,{'id':'owner','auth_type':'admin_token'})['ok'])
                self.assertTrue(route.endpoint(req,{'id':'owner','auth_type':'admin_token'})['ok'])
            overview=next(r for r in build().routes if r.path=='/api/billing/overview').endpoint({'id':'owner','auth_type':'admin_token'})
            self.assertEqual(overview['subscription_status'],'ACTIVE'); self.assertTrue(overview['checkout_blocked']); self.assertTrue(overview['storage_persistent'])
            self.assertEqual(overview['active_count'],1)
    def test_translation(self):
        self.assertEqual(_translate_sql_for_postgres("SELECT * FROM t WHERE x IS ? AND y LIKE 'a%'"),"SELECT * FROM t WHERE x IS NOT DISTINCT FROM %s AND y LIKE 'a%%'")
