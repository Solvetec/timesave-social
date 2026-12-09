import os, sqlite3, unittest
from contextlib import contextmanager
from datetime import datetime, timezone, timedelta
from unittest.mock import patch
from fastapi import HTTPException
from app.entitlements import access, require

class RightsTest(unittest.TestCase):
    def test_roles_and_status(self):
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        db.execute('CREATE TABLE billing_subscriptions(owner_id,provider,plan_code,status,current_period_end,updated_at)')
        @contextmanager
        def conn(): yield db
        now=datetime.now(timezone.utc)
        user={'id':'u','role':'admin','auth_type':'session'}
        with patch.dict(os.environ,{'TIMESAVE_SANDBOX_ENTITLEMENTS':'true','BILLING_ENABLED':'true','PAYPAL_MODE':'sandbox'}):
            self.assertEqual(access(conn,user)['plan_code'],'none')
            with self.assertRaises(HTTPException): require(conn,user,'core')
            self.assertEqual(access(conn,{'id':'owner','auth_type':'admin_token'})['plan_code'],'owner')
            self.assertEqual(access(conn,{'id':'owner','auth_type':'session'})['plan_code'],'none')
            db.execute('INSERT INTO billing_subscriptions VALUES(?,?,?,?,?,?)',('u','paypal_sandbox','starter','ACTIVE',(now+timedelta(days=10)).isoformat(),now.isoformat()))
            require(conn,user,'core')
            require(conn,user,'advanced_video')
            for code in ('pro','team'):
                db.execute('UPDATE billing_subscriptions SET plan_code=?',(code,)); require(conn,user,'advanced_video')
            db.execute('UPDATE billing_subscriptions SET updated_at=?',((now-timedelta(days=2)).isoformat(),))
            with self.assertRaises(HTTPException): require(conn,user,'core')
            db.execute("UPDATE billing_subscriptions SET status='CANCELLED',updated_at=?",(now.isoformat(),))
            with self.assertRaises(HTTPException): require(conn,user,'core')
        with patch.dict(os.environ,{'TIMESAVE_SANDBOX_ENTITLEMENTS':'false'}): require(conn,user,'core')
        db.close()

    def test_paid_upgrade_customer_access(self):
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        db.executescript('''CREATE TABLE billing_subscriptions(owner_id,provider,plan_code,status,current_period_end,updated_at,external_subscription_id);
        CREATE TABLE billing_plan_changes(id,owner_id,subscription_id,old_code,new_code,effective_at,state);
        CREATE TABLE billing_upgrade_orders(change_id,owner_id,subscription_id,period_end,state);
        CREATE TABLE billing_upgrade_refunds(change_id);
        CREATE TABLE billing_upgrade_access(subscription_id,change_id,checked_at);''')
        @contextmanager
        def conn(): yield db
        now=datetime.now(timezone.utc); end=(now+timedelta(days=10)).isoformat(); checked=now.isoformat()
        user={'id':'u','auth_type':'session'}
        db.execute('INSERT INTO billing_subscriptions VALUES(?,?,?,?,?,?,?)',('u','paypal_sandbox','starter','ACTIVE',end,checked,'I-TEST'))
        db.execute('INSERT INTO billing_plan_changes VALUES(?,?,?,?,?,?,?)',('c','u','I-TEST','starter','team',end,'CONFIRMED'))
        db.execute('INSERT INTO billing_upgrade_orders VALUES(?,?,?,?,?)',('c','u','I-TEST',end,'PAID'))
        with patch.dict(os.environ,{'TIMESAVE_SANDBOX_ENTITLEMENTS':'true','BILLING_ENABLED':'true','PAYPAL_MODE':'sandbox','TIMESAVE_SANDBOX_CUSTOMER_BILLING':'true'}):
            self.assertEqual(access(conn,user)['plan_code'],'starter')
            db.execute('INSERT INTO billing_upgrade_access VALUES(?,?,?)',('I-TEST','c',checked))
            self.assertEqual(access(conn,user)['plan_code'],'team')
            self.assertEqual(access(conn,{'id':'other','auth_type':'session'})['plan_code'],'none')
            db.execute('INSERT INTO billing_upgrade_refunds VALUES(?)',('c',))
            self.assertEqual(access(conn,user)['plan_code'],'starter')
            db.execute('DELETE FROM billing_upgrade_refunds')
            db.execute('UPDATE billing_upgrade_access SET checked_at=?',((now-timedelta(days=2)).isoformat(),))
            self.assertEqual(access(conn,user)['plan_code'],'starter')
        db.close()

    def test_paid_operation_dependencies(self):
        from app import main
        from fastapi.routing import APIRoute
        routes={(method, r.path):r for r in main.app.routes if isinstance(r, APIRoute) for method in r.methods}
        paid=[('POST','/api/media'),('POST','/api/media/render-video'),('GET','/api/media/{ident}/analysis'),('GET','/api/media/{ident}/instagram-jpg'),('POST','/api/meta/refresh'),('POST','/api/connections/{ident}/check'),('POST','/api/telegram/story/discover'),('POST','/api/jobs/run-now'),('POST','/api/storykit/{item_key}/complete'),('GET','/api/storykit/{day}/zip'),('POST','/api/v19/tiktok/test-reachability'),('PATCH','/api/media/{ident}'),('POST','/api/studio/video-export')]
        for key in paid:
            with self.subTest(route=key):
                self.assertTrue(any(d.call in (main.require_core, main.require_advanced_video) for d in routes[key].dependant.dependencies))
        for key in [('GET','/api/media/{ident}/download'),('DELETE','/api/media/{ident}'),('POST','/api/auth/logout'),('POST','/api/jobs/{ident}/cancel'),('DELETE','/api/connections/{ident}')]:
            with self.subTest(route=key):
                self.assertTrue(any(d.call is main.current_user for d in routes[key].dependant.dependencies))
                self.assertFalse(any(d.call in (main.require_core,main.require_advanced_video) for d in routes[key].dependant.dependencies))

    def test_oauth_callback_rechecks_access(self):
        import asyncio
        from app import main
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        self.addCleanup(db.close)
        db.executescript("CREATE TABLE users(id,active); INSERT INTO users VALUES('u',1);")
        @contextmanager
        def conn(): yield db
        with patch.object(main,'consume_state',return_value={'owner_id':'u'}), patch.object(main,'dbconn',conn), patch.object(main,'require_tariff',side_effect=HTTPException(403)), patch.object(main.httpx,'AsyncClient') as client:
            result=asyncio.run(main.oauth_callback('google','state','code'))
            self.assertIn('Kein aktives Abo',result.body.decode())
            client.assert_not_called()
            db.execute('UPDATE users SET active=0')
            result=asyncio.run(main.oauth_callback('google','state','code'))
            self.assertIn('Benutzerkonto nicht aktiv',result.body.decode())
            client.assert_not_called()
