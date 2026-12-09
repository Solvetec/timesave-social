import os, unittest, sqlite3, time
from contextlib import contextmanager
from datetime import datetime, timezone
from unittest.mock import patch
from app.stripe_access import verified_plan, access_code, customer_enabled

ENV={'STRIPE_ENABLED':'true','STRIPE_MODE':'sandbox','STRIPE_CHECKOUT_PILOT':'true','STRIPE_CUSTOMER_PILOT':'true','TIMESAVE_SANDBOX_ENTITLEMENTS':'true','STRIPE_SECRET_KEY':'sk_test_example','STRIPE_WEBHOOK_SECRET':'whsec_example','STRIPE_PRICE_STARTER':'price_starter','STRIPE_PRICE_PRO':'price_pro','STRIPE_PRICE_BUSINESS':'price_business'}
class StripeAccessTests(unittest.TestCase):
    def setUp(self):
        self.env=patch.dict(os.environ,ENV,clear=True); self.env.start()
        self.sub={'id':'sub_test','livemode':False,'customer':'cus_test','metadata':{'owner_id':'user'},'status':'active','latest_invoice':'in_test','items':{'data':[{'quantity':1,'current_period_start':100,'current_period_end':200,'price':{'id':'price_pro','currency':'eur','unit_amount':2499,'recurring':{'interval':'month','interval_count':1}}}]}}
        self.inv={'id':'in_test','livemode':False,'customer':'cus_test','status':'paid','amount_remaining':0,'amount_paid':500,'amount_due':500,'currency':'eur','parent':{'subscription_details':{'subscription':'sub_test'}},'lines':{'data':[{'pricing':{'price_details':{'price':'price_pro'}},'amount':500,'period':{'start':100,'end':200}}]}}
    def tearDown(self): self.env.stop()
    def result(self): return verified_plan(self.sub,self.inv,'cus_test','user',150)
    def test_paid_and_scheduled_cancel(self):
        self.assertEqual(self.result(),('pro',200)); self.sub['cancel_at_period_end']=True; self.assertEqual(self.result(),('pro',200))
    def test_unpaid(self):
        self.inv['status']='open'; self.assertIsNone(self.result())
    def test_wrong_owner(self):
        self.sub['metadata']['owner_id']='other'; self.assertIsNone(self.result())
    def test_wrong_price(self):
        self.inv['lines']['data'][0]['pricing']['price_details']['price']='price_starter'; self.assertIsNone(self.result())
    def test_wrong_period(self):
        self.inv['lines']['data'][0]['period']['end']=149; self.assertIsNone(self.result())
    def test_live(self):
        self.inv['livemode']=True; self.assertIsNone(self.result())
    def test_cancelled(self):
        self.sub['status']='canceled'; self.assertIsNone(self.result())
    def test_stored_rights_refund_and_scope(self):
        db=sqlite3.connect(':memory:');db.row_factory=sqlite3.Row
        db.executescript('CREATE TABLE billing_stripe_access(owner_id,plan_code,paid_until,checked_at,customer_id); CREATE TABLE billing_stripe_events(event_type,customer_id);')
        @contextmanager
        def conn(): yield db
        db.execute('INSERT INTO billing_stripe_access VALUES(?,?,?,?,?)',('user','pro',int(time.time())+600,datetime.now(timezone.utc).isoformat(),'cus_test'))
        self.assertEqual(access_code(conn,'user'),'pro'); self.assertEqual(access_code(conn,'other'),'none')
        db.execute("INSERT INTO billing_stripe_events VALUES('charge.refunded','cus_test')"); self.assertEqual(access_code(conn,'user'),'none')
        db.close()
    def test_disabled_default(self):
        with patch.dict(os.environ,{'STRIPE_CUSTOMER_PILOT':'false'}): self.assertFalse(customer_enabled())

    def test_credit_downgrade(self):
        self.inv.update(amount_paid=0,amount_due=0,total=-500)
        previous={'subscription_id':'sub_test','customer_id':'cus_test','plan_code':'team','paid_until':200}
        self.assertIsNone(self.result())
        self.assertEqual(verified_plan(self.sub,self.inv,'cus_test','user',150,previous),('pro',200))
        self.assertIsNone(verified_plan(self.sub,self.inv,'cus_test','user',150,{**previous,'paid_until':199}))
        self.assertIsNone(verified_plan(self.sub,self.inv,'cus_test','user',150,{**previous,'customer_id':'cus_other'}))
    def test_credit_upgrade_requires_balance(self):
        previous={'subscription_id':'sub_test','customer_id':'cus_test','plan_code':'starter','paid_until':200}
        self.inv.update(amount_paid=0,amount_due=0,total=500,starting_balance=-499)
        self.assertIsNone(verified_plan(self.sub,self.inv,'cus_test','user',150,previous))
        self.inv['starting_balance']=-500
        self.assertEqual(verified_plan(self.sub,self.inv,'cus_test','user',150,previous),('pro',200))
    def test_uncollected_small_balance(self):
        self.inv.update(amount_paid=0,amount_due=50)
        previous={'subscription_id':'sub_test','customer_id':'cus_test','plan_code':'team','paid_until':200}
        self.assertIsNone(verified_plan(self.sub,self.inv,'cus_test','user',150,previous))

    def test_post_payment_credit_note_requires_review(self):
        self.inv['post_payment_credit_notes_amount']=100
        self.assertIsNone(self.result())
        self.inv['post_payment_credit_notes_amount']=0
        self.assertEqual(self.result(),('pro',200))

    def test_invalid_cached_payment_data_fails_closed(self):
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        db.executescript('CREATE TABLE billing_stripe_access(owner_id,plan_code,paid_until,checked_at,customer_id); CREATE TABLE billing_stripe_events(event_type,customer_id);')
        @contextmanager
        def conn(): yield db
        now=int(time.time()); checked=datetime.now(timezone.utc).isoformat()
        db.execute('INSERT INTO billing_stripe_access VALUES(?,?,?,?,?)',('user','starter',now+600,checked,'cus_test'))
        self.assertEqual(access_code(conn,'user'),'starter')
        for end in (None, '', 'broken', 1.5, now-1, now):
            with self.subTest(end=end):
                db.execute('UPDATE billing_stripe_access SET paid_until=?',(end,))
                self.assertEqual(access_code(conn,'user'),'none')
        db.execute('UPDATE billing_stripe_access SET paid_until=?',(now+600,))
        for stamp in (None, 'broken', '2026-01-01T12:00:00', '2999-01-01T00:00:00+00:00'):
            with self.subTest(stamp=stamp):
                db.execute('UPDATE billing_stripe_access SET checked_at=?',(stamp,))
                self.assertEqual(access_code(conn,'user'),'none')
        db.execute('UPDATE billing_stripe_access SET checked_at=?,customer_id=?',(checked,'invalid'))
        self.assertEqual(access_code(conn,'user'),'none')
        db.close()
