import sqlite3
import unittest
from contextlib import contextmanager
from fastapi import FastAPI, HTTPException
from app.billing_common import install, minor_amount, plans

class CommonBillingTests(unittest.TestCase):
    def setUp(self):
        self.db=sqlite3.connect(':memory:'); self.db.row_factory=sqlite3.Row
        self.db.executescript('''
        CREATE TABLE billing_subscriptions (external_subscription_id TEXT,owner_id TEXT,provider TEXT);
        CREATE TABLE billing_plan_changes (id TEXT,owner_id TEXT,subscription_id TEXT,old_code TEXT,new_code TEXT);
        CREATE TABLE billing_upgrade_orders (change_id TEXT,owner_id TEXT,subscription_id TEXT,amount TEXT,state TEXT,created_at TEXT);
        CREATE TABLE billing_upgrade_refunds (change_id TEXT,owner_id TEXT,amount TEXT,state TEXT,created_at TEXT);
        CREATE TABLE billing_regular_refunds (change_id TEXT,owner_id TEXT,subscription_id TEXT,amount TEXT,state TEXT,created_at TEXT);
        CREATE TABLE billing_payment_events (owner_id TEXT,subscription_id TEXT,event_type TEXT,amount TEXT,currency TEXT,event_time TEXT);
        INSERT INTO billing_subscriptions VALUES ('I-A','alice','paypal_sandbox'),('I-B','bob','paypal_sandbox'),('I-X','alice','other');
        INSERT INTO billing_plan_changes VALUES ('a','alice','I-A','starter','pro'),('b','bob','I-B','pro','team'),('x','alice','I-X','starter','team');
        INSERT INTO billing_upgrade_orders VALUES ('a','alice','I-A','2.50','PAID','2026-12-01T00:00:00Z'),('b','bob','I-B','25.00','PAID','2026-12-01T00:00:00Z'),('x','alice','I-X','30.00','PAID','2026-12-01T00:00:00Z'),('a','alice','I-B','99.00','PAID','2026-12-01T00:00:00Z');
        INSERT INTO billing_upgrade_refunds VALUES ('a','alice','1.25','COMPLETED','2026-12-02T00:00:00Z'),('a','bob','1.00','COMPLETED','2026-12-02T00:00:00Z');
        INSERT INTO billing_regular_refunds VALUES ('a','alice','I-A','1.50','PENDING','2026-12-03T00:00:00Z');
        INSERT INTO billing_payment_events VALUES ('alice','I-A','PAYMENT.SALE.COMPLETED','19.99','EUR','2026-12-01T01:00:00Z'),('bob','I-B','PAYMENT.SALE.COMPLETED','24.99','EUR','2026-12-01T01:00:00Z'),('alice','I-B','PAYMENT.SALE.COMPLETED','49.99','EUR','2026-12-01T01:00:00Z');
        ''')
        @contextmanager
        def conn(): yield self.db
        app=FastAPI(); install(app,lambda: {'id':'alice','auth_type':'session'},conn)
        self.ep={r.path:r.endpoint for r in app.routes if r.path.startswith('/api/billing/')}
    def tearDown(self): self.db.close()
    def test_isolation_and_history(self):
        r=self.ep['/api/billing/history']({'id':'alice','auth_type':'session'})
        self.assertFalse(r['complete']); self.assertEqual(len(r['entries']),4)
        self.assertEqual([x['amount_minor'] for x in r['entries']],[150,125,1999,250])
        self.assertEqual(r['entries'][0]['state'],'PENDING')
        self.assertEqual(r['entries'][2]['source'],'webhook')
        self.assertEqual(len(self.ep['/api/billing/history']({'id':'bob','auth_type':'session'})['entries']),2)
        with self.assertRaises(HTTPException): self.ep['/api/billing/history']({'id':'owner','auth_type':'session'})
    def test_catalog_and_provider_availability(self):
        r=self.ep['/api/billing/providers']({'id':'alice'})
        self.assertFalse(r['live_enabled']); self.assertTrue(r['providers'][1]['legacy_only']); self.assertEqual(r['providers'][0]['code'],'stripe')
        self.assertEqual([x['monthly_minor'] for x in r['catalog']],[1999,2499,4999])
        self.assertEqual([p['monthly_eur'] for p in plans()],[19.99,24.99,49.99])
    def test_minor_units(self):
        for bad in (None,'NaN','Infinity','-1','1.001','abc','1e99'):
            self.assertIsNone(minor_amount(bad))
        self.assertEqual(minor_amount('19.99'),1999)
        self.assertEqual(minor_amount('0.00'),0)
