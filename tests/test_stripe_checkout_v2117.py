import os
import sqlite3
import unittest
from contextlib import contextmanager
from unittest.mock import patch, MagicMock
from fastapi import FastAPI, HTTPException
from app.stripe_checkout import install, CheckoutInput, checkout_fields

class StripeCheckoutTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:'); self.db.row_factory=sqlite3.Row
        self.db.executescript('CREATE TABLE billing_checkout_guard(owner_id TEXT); CREATE TABLE billing_subscriptions(owner_id TEXT,status TEXT); CREATE TABLE billing_stripe_pilot(owner_id TEXT PRIMARY KEY,request_id TEXT,plan_code TEXT,created_at TEXT,session_id TEXT);')
        @contextmanager
        def conn():
            with self.db: yield self.db
        app=FastAPI(); install(app,lambda: {},conn)
        self.ep=next(r.endpoint for r in app.routes if r.path=='/api/billing/stripe/checkout')
        self.owner={'id':'owner','auth_type':'admin_token'}
        self.env={'STRIPE_ENABLED':'true','STRIPE_MODE':'sandbox','STRIPE_CHECKOUT_PILOT':'true','STRIPE_SECRET_KEY':'sk_test_example','STRIPE_PRICE_STARTER':'price_example','STRIPE_PRICE_BUSINESS':'price_business','STRIPE_RETURN_BASE':'https://example.com'}
    def tearDown(self): self.db.close()
    def test_fields(self):
        x=checkout_fields('starter','owner','https://example.com','price_example')
        self.assertEqual(x['mode'],'subscription'); self.assertEqual(x['ui_mode'],'hosted_page'); self.assertEqual(x['billing_address_collection'],'required'); self.assertIn('{CHECKOUT_SESSION_ID}',x['success_url']); self.assertEqual(x['line_items[0][price]'],'price_example')
    def test_disabled_and_customer(self):
        with patch.dict(os.environ,{},clear=True),self.assertRaises(HTTPException) as e: self.ep(CheckoutInput(plan_code='starter'),self.owner)
        self.assertEqual(e.exception.status_code,503)
        with patch.dict(os.environ,self.env,clear=True),self.assertRaises(HTTPException) as e: self.ep(CheckoutInput(plan_code='starter'),{'id':'other'})
        self.assertEqual(e.exception.status_code,403)
    def test_existing_subscription(self):
        self.db.execute("INSERT INTO billing_subscriptions VALUES('owner','ACTIVE')"); self.db.commit()
        with patch.dict(os.environ,self.env,clear=True),self.assertRaises(HTTPException) as e: self.ep(CheckoutInput(plan_code='starter'),self.owner)
        self.assertEqual(e.exception.status_code,409)
    def test_legacy_checkout_guard(self):
        self.db.execute("INSERT INTO billing_checkout_guard VALUES('owner')"); self.db.commit()
        with patch.dict(os.environ,self.env,clear=True),self.assertRaises(HTTPException) as e: self.ep(CheckoutInput(plan_code='starter'),self.owner)
        self.assertEqual(e.exception.status_code,409)
    def test_session_and_duplicate(self):
        with patch.dict(os.environ,self.env,clear=True),patch('app.stripe_checkout.httpx.Client') as client:
            post=client.return_value.__enter__.return_value.post
            post.return_value=MagicMock(is_success=True); post.return_value.json.return_value={'url':'https://checkout.stripe.com/c/pay/test','id':'cs_test_example','livemode':False}
            for code in ('pro','team','business'):
                with self.assertRaises(HTTPException) as blocked: self.ep(CheckoutInput(plan_code=code),self.owner)
                self.assertEqual(blocked.exception.status_code,400)
            post.assert_not_called()
            r=self.ep(CheckoutInput(plan_code='starter'),self.owner)
            self.assertFalse(r['entitlements_granted']); self.assertEqual(post.call_args.kwargs['data']['line_items[0][price]'],'price_example')
            self.assertEqual(self.db.execute('SELECT session_id FROM billing_stripe_pilot').fetchone()[0],'cs_test_example')
            with self.assertRaises(HTTPException) as e: self.ep(CheckoutInput(plan_code='starter'),self.owner)
            self.assertEqual(e.exception.status_code,409); self.assertEqual(post.call_count,1)
    def test_live_key_rejected(self):
        with patch.dict(os.environ,{**self.env,'STRIPE_SECRET_KEY':'sk_live_example'},clear=True),self.assertRaises(HTTPException) as e: self.ep(CheckoutInput(plan_code='starter'),self.owner)
        self.assertEqual(e.exception.status_code,503)
