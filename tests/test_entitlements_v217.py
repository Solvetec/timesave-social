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
            with self.assertRaises(HTTPException): require(conn,user,'advanced_video')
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
