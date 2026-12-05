"""Deterministic provider simulations for the new, deliberately bounded sandbox flows."""
import os
import sqlite3
import tempfile
import unittest
from contextlib import contextmanager
from datetime import datetime, timezone, timedelta
from unittest.mock import patch
from decimal import Decimal
import httpx
from fastapi import FastAPI, HTTPException
from app.paypal_billing import install
from app.entitlements import access

ENV = {'BILLING_ENABLED':'true','PAYPAL_MODE':'sandbox','PAYPAL_CLIENT_ID':'test',
       'PAYPAL_CLIENT_SECRET':'secret','PAYPAL_WEBHOOK_ID':'test','PAYPAL_RETURN_BASE':'https://example.com',
       'PAYPAL_PLAN_STARTER':'P-START','PAYPAL_PLAN_PRO':'P-PRO','PAYPAL_PLAN_BUSINESS':'P-BIZ',
       'TIMESAVE_SANDBOX_CUSTOMER_BILLING':'true','TIMESAVE_SANDBOX_ENTITLEMENTS':'true'}
CODES={'starter':'P-START','pro':'P-PRO','team':'P-BIZ'}
PRICES={'starter':'19.99','pro':'24.99','team':'49.99'}
USER={'id':'customer','auth_type':'session'}

class RegularRefundTest(unittest.TestCase):
    @contextmanager
    def scenario(self,old='team',new='starter',confirmed=True):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ,ENV):
            @contextmanager
            def conn():
                db=sqlite3.connect(tmp+'/db'); db.row_factory=sqlite3.Row
                try:
                    with db: yield db
                finally: db.close()
            now=datetime.now(timezone.utc); start=now-timedelta(days=15); end=now+timedelta(days=15)
            with conn() as db:
                db.executescript('''
                CREATE TABLE billing_subscriptions(id TEXT PRIMARY KEY,owner_id TEXT,provider TEXT,external_subscription_id TEXT,plan_code TEXT,status TEXT,current_period_end TEXT,updated_at TEXT);
                CREATE TABLE billing_checkout_guard(owner_id TEXT PRIMARY KEY,created_at TEXT);
                CREATE TABLE billing_plan_changes(id TEXT PRIMARY KEY,owner_id TEXT,subscription_id TEXT,old_code TEXT,new_code TEXT,target_plan_id TEXT,effective_at TEXT,state TEXT,approval_url TEXT,created_at TEXT);
                CREATE TABLE billing_upgrade_orders(change_id TEXT PRIMARY KEY,owner_id TEXT,subscription_id TEXT,amount TEXT,period_end TEXT,created_at TEXT,payer_id TEXT,order_id TEXT UNIQUE,capture_id TEXT UNIQUE,state TEXT);
                CREATE TABLE billing_upgrade_refunds(change_id TEXT PRIMARY KEY,owner_id TEXT,capture_id TEXT UNIQUE,amount TEXT,state TEXT,refund_id TEXT UNIQUE,created_at TEXT,request_id TEXT UNIQUE);
                CREATE TABLE billing_upgrade_access(subscription_id TEXT PRIMARY KEY,change_id TEXT,checked_at TEXT);
                CREATE TABLE billing_regular_refunds(change_id TEXT PRIMARY KEY,owner_id TEXT,subscription_id TEXT,sale_id TEXT UNIQUE,amount TEXT,original_amount TEXT,period_end TEXT,state TEXT,refund_id TEXT UNIQUE,request_id TEXT UNIQUE,created_at TEXT);
                ''')
                db.execute('INSERT INTO billing_subscriptions VALUES(?,?,?,?,?,?,?,?)',('sub','customer','paypal_sandbox','I-REGULAR',old,'ACTIVE',end.isoformat(),now.isoformat()))
                if confirmed: db.execute('INSERT INTO billing_plan_changes VALUES(?,?,?,?,?,?,?,?,?,?)',('change','customer','I-REGULAR',old,new,CODES[new],end.isoformat(),'CONFIRMED',None,now.isoformat()))
            app=FastAPI(); plans=[{'code':k,'name':k,'monthly_eur':float(v)} for k,v in PRICES.items()]
            install(app,lambda:USER,conn,plans,storage_backend='postgres',storage_persistent=True)
            def ep(name):return next(r.endpoint for r in app.routes if r.path=='/api/billing/paypal/'+name or r.path=='/api/billing/'+name)
            def request(name,**kw):return ep(name).__annotations__['req'](**kw)
            remote={'id':'I-REGULAR','status':'ACTIVE','plan_id':CODES[new if confirmed else old], 'subscriber':{'payer_id':'BUYER'},'billing_info':{'last_payment':{'time':start.isoformat(),'amount':{'currency_code':'EUR','value':PRICES[old]}},'next_billing_time':end.isoformat(),'outstanding_balance':{'value':'0.00'}}}
            sale={'id':'SALE1','state':'completed','billing_agreement_id':'I-REGULAR','create_time':start.isoformat(),'amount':{'currency':'EUR','total':PRICES[old]}}
            transaction={'id':'SALE1','time':start.isoformat(),'status':'COMPLETED','amount_with_breakdown':{'gross_amount':{'currency_code':'EUR','value':PRICES[old]}}}
            refund={}; posts=[]; controls={'unknown':False,'pending':False}
            def fake(self,method,url,**kw):
                if '/billing/plans/' in url:
                    code=next(k for k,v in CODES.items() if url.endswith(v))
                    return httpx.Response(200,json={'product_id':'PROD-ONE','status':'ACTIVE','billing_cycles':[{'tenure_type':'REGULAR','total_cycles':0,'frequency':{'interval_unit':'MONTH','interval_count':1},'pricing_scheme':{'fixed_price':{'currency_code':'EUR','value':PRICES[code]}}}]})
                if '/transactions?' in url: return httpx.Response(200,json={'transactions':[transaction]})
                if url.endswith('/sale/SALE1/refund') and method=='POST':
                    posts.append(('refund',kw['json']['amount']['total'],kw['headers']['PayPal-Request-Id']))
                    if controls['unknown']: raise httpx.ReadTimeout('unknown POST result')
                    refund.update(id='REFUND1',sale_id='SALE1',state='pending' if controls['pending'] else 'completed',amount=kw['json']['amount'])
                    if not controls['pending']:
                        sale['state']='partially_refunded'; transaction['status']='PARTIALLY_REFUNDED'
                    return httpx.Response(201,json=refund)
                if url.endswith('/sale/SALE1'):return httpx.Response(200,json=sale)
                if url.endswith('/refund/REFUND1'):return httpx.Response(200,json=refund)
                if url.endswith('/cancel') and method=='POST':
                    posts.append(('cancel',)); remote['status']='CANCELLED'; remote['billing_info'].pop('next_billing_time',None)
                    return httpx.Response(204)
                if url.endswith('/I-REGULAR'):return httpx.Response(200,json=remote)
                raise AssertionError((method,url))
            with patch.object(httpx.Client,'post',return_value=httpx.Response(200,json={'access_token':'test'})),patch.object(httpx.Client,'request',fake):
                yield conn,ep,request,remote,sale,transaction,refund,posts,controls,end

    def test_all_three_direct_regular_downgrades(self):
        for old,new,expected in [('team','starter','15.00'),('team','pro','12.50'),('pro','starter','2.50')]:
            with self.subTest(old=old,new=new),self.scenario(old,new) as (conn,ep,req,remote,sale,tx,refund,posts,controls,end):
                q=req('regular-refund-quote',change_id='change')
                self.assertEqual(ep('regular-refund-quote')(q,USER)['amount'],expected)
                self.assertEqual(access(conn,USER)['plan_code'],old)
                self.assertTrue(ep('regular-refund-execute')(q,USER)['ok'])
                self.assertEqual(access(conn,USER)['plan_code'],new)
                self.assertEqual(ep('overview')(USER)['membership']['status'],'DOWNGRADE_PAID')
                self.assertTrue(ep('regular-refund-execute')(q,USER)['ok'])
                self.assertEqual(len(posts),1)
                self.assertFalse(ep('refresh')(USER)['errors'])
                self.assertEqual(access(conn,USER)['plan_code'],new)
                self.assertEqual(ep('regular-refund-history')(USER)['entries'][0]['state'],'COMPLETED')
                self.assertTrue(ep('overview')(USER)['checkout_blocked'])
                with self.assertRaises(HTTPException): ep('regular-refund-execute')(q,{'id':'other','auth_type':'session'})
                with self.assertRaises(HTTPException): ep('revision-native-start')(req('revision-native-start',plan_code=old),USER)
                self.assertEqual(len(posts),1)

    def test_pending_refund_and_unknown_post_are_not_repeated(self):
        with self.scenario() as (conn,ep,req,remote,sale,tx,refund,posts,controls,end):
            q=req('regular-refund-execute',change_id='change');controls['pending']=True
            self.assertFalse(ep('regular-refund-execute')(q,USER)['ok'])
            self.assertEqual(access(conn,USER)['plan_code'],'none')
            self.assertTrue(ep('overview')(USER)['checkout_blocked'])
            self.assertFalse(ep('regular-refund-execute')(q,USER)['ok']);self.assertEqual(len(posts),1)
            refund['state']='completed';sale['state']='partially_refunded';tx['status']='PARTIALLY_REFUNDED'
            self.assertFalse(ep('refresh')(USER)['errors'])
            self.assertEqual(access(conn,USER)['plan_code'],'starter');self.assertEqual(len(posts),1)
        with self.scenario() as (conn,ep,req,remote,sale,tx,refund,posts,controls,end):
            q=req('regular-refund-execute',change_id='change');controls['unknown']=True
            with self.assertRaises(HTTPException): ep('regular-refund-execute')(q,USER)
            with self.assertRaises(HTTPException): ep('regular-refund-execute')(q,USER)
            self.assertTrue(ep('refresh')(USER)['errors']);self.assertEqual(len(posts),1)
            self.assertEqual(access(conn,USER)['plan_code'],'none')
            self.assertTrue(ep('overview')(USER)['checkout_blocked'])

    def test_refund_requires_verified_sale(self):
        for problem in ['foreign','previous_refund','unpaid','different_plan']:
            with self.subTest(problem=problem),self.scenario() as (conn,ep,req,remote,sale,tx,refund,posts,controls,end):
                if problem=='foreign':sale['billing_agreement_id']='I-OTHER'
                elif problem=='previous_refund':sale['state']='partially_refunded'
                elif problem=='unpaid':tx['status']='PENDING'
                else:remote['plan_id']='P-BIZ'
                with self.assertRaises(HTTPException):ep('regular-refund-execute')(req('regular-refund-execute',change_id='change'),USER)
                self.assertEqual(posts,[])

    def test_cancel_rest_and_reversal(self):
        with self.scenario(old='pro',confirmed=False) as (conn,ep,req,remote,sale,tx,refund,posts,controls,end):
            self.assertTrue(ep('cancel')(req('cancel',subscription_id='I-REGULAR'),USER)['ok'])
            self.assertEqual(access(conn,USER)['plan_code'],'pro')
            result=ep('overview')(USER);self.assertEqual(result['membership']['status'],'CANCELLED_PAID');self.assertTrue(result['checkout_blocked'])
            self.assertEqual(result['membership']['current_period_end'],end.isoformat())
            self.assertEqual(posts,[('cancel',)])
            self.assertFalse(ep('refresh')(USER)['errors'])
            tx['status']='REFUNDED'
            ep('refresh')(USER)
            self.assertEqual(access(conn,USER)['plan_code'],'none')
            self.assertEqual(ep('overview')(USER)['membership']['status'],'CANCELLED_REVIEW')
            self.assertTrue(ep('overview')(USER)['checkout_blocked'])
            with conn() as db: db.execute('UPDATE billing_subscriptions SET current_period_end=?',((datetime.now(timezone.utc)-timedelta(seconds=5)).isoformat(),))
            ep('refresh')(USER)
            self.assertFalse(ep('overview')(USER)['checkout_blocked'])
            self.assertEqual(access(conn,USER)['plan_code'],'none')

    def test_cancel_after_downgrade(self):
        with self.scenario() as (conn,ep,req,remote,sale,tx,refund,posts,controls,end):
            ep('regular-refund-execute')(req('regular-refund-execute',change_id='change'),USER)
            self.assertTrue(ep('cancel')(req('cancel',subscription_id='I-REGULAR'),USER)['ok'])
            self.assertEqual(access(conn,USER)['plan_code'],'starter')
            self.assertEqual(ep('overview')(USER)['membership']['status'],'DOWNGRADE_CANCELLED')
            self.assertTrue(ep('overview')(USER)['checkout_blocked'])
            self.assertEqual([x[0] for x in posts],['refund','cancel'])

    def test_downgrade_loses_access_on_fully_refunded_sale(self):
        with self.scenario() as (conn,ep,req,remote,sale,tx,refund,posts,controls,end):
            ep('regular-refund-execute')(req('regular-refund-execute',change_id='change'),USER)
            sale['state']='refunded'
            self.assertTrue(ep('refresh')(USER)['errors'])
            self.assertEqual(access(conn,USER)['plan_code'],'none')
            self.assertEqual(ep('overview')(USER)['membership']['status'],'REFUND_REVIEW')
            self.assertEqual(len(posts),1)

    def test_following_paid_month_releases_switch_lock(self):
        with self.scenario() as (conn,ep,req,remote,sale,tx,refund,posts,controls,end):
            ep('regular-refund-execute')(req('regular-refund-execute',change_id='change'),USER)
            # Time moves to a later, independently paid Starter period.
            next_end=end+timedelta(days=30)
            future=end+timedelta(days=1)
            class FutureDate(datetime):
                @classmethod
                def now(cls,tz=None):return future if tz else future.replace(tzinfo=None)
            remote['billing_info']['last_payment']={'time':end.isoformat(),'amount':{'currency_code':'EUR','value':'19.99'}}
            remote['billing_info']['next_billing_time']=next_end.isoformat()
            tx.update(id='SALE2',time=end.isoformat(),status='COMPLETED',amount_with_breakdown={'gross_amount':{'currency_code':'EUR','value':'19.99'}})
            with patch('app.paypal_billing.datetime',FutureDate):
                self.assertFalse(ep('refresh')(USER)['errors'])
                sub=ep('overview')(USER)['membership']
                self.assertEqual((sub['status'],sub['plan_code'],sub['current_period_end']),('ACTIVE','starter',next_end.isoformat()))
                self.assertEqual(ep('overview')(USER)['active_count'],1)
            self.assertEqual(len(posts),1)
