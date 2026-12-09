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

class MediaPersistenceStatusTest(unittest.TestCase):
    def test_postgres_is_not_media_storage(self):
        from app import main
        with patch.object(main,'CLOUD_MODE',True), patch.object(main,'FREE_PREVIEW',True), patch.object(main,'DB_BACKEND','postgres'), patch.object(main,'_ts_env',return_value='1'):
            self.assertFalse(main.media_persistence_configured())
        with patch.object(main,'CLOUD_MODE',True), patch.object(main,'FREE_PREVIEW',False), patch.object(main,'_ts_env',return_value='1'):
            self.assertTrue(main.media_persistence_configured())

    def test_empty_files_and_owner_scope(self):
        from app import main
        from pathlib import Path
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); (root/'ok.mp4').write_bytes(b'123'); (root/'empty.mp4').touch(); (root/'folder.mp4').mkdir()
            db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
            db.executescript("CREATE TABLE media(owner_id TEXT,filename TEXT); CREATE TABLE drafts(owner_id TEXT); CREATE TABLE jobs(owner_id TEXT); INSERT INTO media VALUES ('alice','ok.mp4'),('alice','empty.mp4'),('alice','missing.mp4'),('alice','folder.mp4'),('bob','ok.mp4');")
            @contextmanager
            def conn(): yield db
            with patch.object(main,'dbconn',conn),patch.object(main,'MEDIA',root),patch.object(main,'CLOUD_MODE',True),patch.object(main,'FREE_PREVIEW',True),patch.object(main,'DB_BACKEND','postgres'):
                st=main.storage_status({'id':'alice'})
                self.assertEqual((st['media_count'],st['media_present'],st['missing_count'],st['media_bytes']),(4,1,3,3))
                self.assertFalse(st['persisted']); self.assertTrue(st['database_persistent_configured'])
            db.close()
