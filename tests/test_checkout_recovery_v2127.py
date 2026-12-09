import os, sqlite3, unittest
from contextlib import contextmanager
from unittest.mock import patch
from fastapi import FastAPI, HTTPException
from app.stripe_events import install

class RecoveryTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:'); self.db.row_factory=sqlite3.Row
        self.db.executescript('CREATE TABLE billing_stripe_pilot(owner_id TEXT,request_id TEXT,session_id TEXT,plan_code TEXT); INSERT INTO billing_stripe_pilot VALUES("owner","nonce","cs_test_abc","starter");')
        @contextmanager
        def conn():
            with self.db: yield self.db
        app=FastAPI(); install(app,lambda:{},conn)
        self.routes={r.path.rsplit('/',1)[-1]:r.endpoint for r in app.routes}
        self.user={'id':'owner','auth_type':'admin_token'}
        self.session={'id':'cs_test_abc','livemode':False,'client_reference_id':'owner','mode':'subscription','status':'open','payment_status':'unpaid','subscription':None,'url':'https://checkout.stripe.com/c/pay/cs_test_abc'}
        self.env=patch.dict(os.environ,{'STRIPE_ENABLED':'true','STRIPE_MODE':'sandbox','STRIPE_CHECKOUT_PILOT':'true','STRIPE_SECRET_KEY':'sk_test_example'},clear=True); self.env.start(); self.addCleanup(self.env.stop)
        self.mock=patch('app.stripe_events.httpx.Client'); self.client=self.mock.start().return_value.__enter__.return_value; self.addCleanup(self.mock.stop)
        self.client.get.return_value.json.return_value=self.session
        self.client.post.return_value.is_success=True
        self.client.post.return_value.json.return_value={**self.session,'status':'expired','url':None}
        self.addCleanup(self.db.close)
    def reserved(self): return self.db.execute('SELECT * FROM billing_stripe_pilot').fetchone() is not None
    def test_resume_existing(self):
        self.assertEqual(self.routes['resume'](self.user)['url'],self.session['url']); self.assertTrue(self.reserved()); self.client.post.assert_not_called()
    def test_old_plan_cannot_resume(self):
        self.db.execute("UPDATE billing_stripe_pilot SET plan_code='pro'"); self.db.commit()
        with self.assertRaises(HTTPException): self.routes['resume'](self.user)
        self.client.post.assert_not_called()
        self.assertTrue(self.routes['abort'](self.user)['released'])
    def test_abort_confirmed(self):
        self.assertTrue(self.routes['abort'](self.user)['released']); self.assertFalse(self.reserved()); self.assertTrue(self.client.post.call_args.args[0].endswith('/expire'))
    def test_already_expired(self):
        self.client.get.return_value.json.return_value={**self.session,'status':'expired'}
        self.assertTrue(self.routes['resume'](self.user)['released']); self.client.post.assert_not_called()
    def test_wrong_owner_or_live(self):
        for change in ({'client_reference_id':'other'},{'livemode':True},{'id':'cs_test_other'}):
            self.client.get.return_value.json.return_value={**self.session,**change}
            with self.assertRaises(HTTPException): self.routes['abort'](self.user)
        self.client.post.assert_not_called(); self.assertTrue(self.reserved())
    def test_pending_or_paid_not_released(self):
        for change in ({'status':'complete','subscription':'sub_abc'},{'payment_status':'paid'},{'subscription':'sub_abc'}):
            self.client.get.return_value.json.return_value={**self.session,**change}
            with self.assertRaises(HTTPException): self.routes['abort'](self.user)
        self.client.post.assert_not_called(); self.assertTrue(self.reserved())
    def test_race_completion(self):
        self.client.post.return_value.is_success=False
        self.client.get.return_value.json.side_effect=[self.session,{**self.session,'status':'complete','payment_status':'paid','subscription':'sub_abc'}]
        with self.assertRaises(HTTPException): self.routes['abort'](self.user)
        self.assertTrue(self.reserved())
    def test_invalid_redirect(self):
        self.client.get.return_value.json.return_value={**self.session,'url':'https://checkout.stripe.com.evil.example/'}
        with self.assertRaises(HTTPException): self.routes['resume'](self.user)
        self.assertTrue(self.reserved())
    def test_unverified_expiration(self):
        self.client.post.return_value.json.return_value={**self.session,'status':'expired','subscription':'sub_abc'}
        with self.assertRaises(HTTPException): self.routes['abort'](self.user)
        self.assertTrue(self.reserved())
