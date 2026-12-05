import os, sqlite3, tempfile, unittest
from contextlib import contextmanager
from datetime import datetime, timezone, timedelta
from unittest.mock import patch
import httpx
from fastapi import FastAPI, HTTPException
from app.paypal_billing import install

class RevisionTest(unittest.TestCase):
    def test_revision_and_renewal(self):
        env={'BILLING_ENABLED':'true','PAYPAL_MODE':'sandbox','PAYPAL_CLIENT_ID':'test','PAYPAL_CLIENT_SECRET':'secret','PAYPAL_WEBHOOK_ID':'test','PAYPAL_RETURN_BASE':'https://example.com','PAYPAL_PLAN_STARTER':'P-START','PAYPAL_PLAN_PRO':'P-PRO'}
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ,env):
            @contextmanager
            def dbconn():
                db=sqlite3.connect(tmp+'/db'); db.row_factory=sqlite3.Row
                try:
                    with db: yield db
                finally: db.close()
            now=datetime.now(timezone.utc); end=now+timedelta(days=15); start=now-timedelta(days=15)
            with dbconn() as db:
                db.executescript('''CREATE TABLE billing_checkout_guard(owner_id TEXT PRIMARY KEY, created_at TEXT);
                CREATE TABLE billing_subscriptions(id TEXT PRIMARY KEY, owner_id TEXT, provider TEXT, external_subscription_id TEXT, plan_code TEXT, status TEXT, current_period_end TEXT, updated_at TEXT);
                CREATE TABLE billing_plan_changes(id TEXT PRIMARY KEY, owner_id TEXT, subscription_id TEXT, old_code TEXT, new_code TEXT, target_plan_id TEXT, effective_at TEXT, state TEXT, approval_url TEXT, created_at TEXT);
                CREATE UNIQUE INDEX idx_open ON billing_plan_changes(subscription_id) WHERE state IN ('REQUESTED','AWAITING','UNCERTAIN','CONFIRMED');''')
                db.execute('INSERT INTO billing_subscriptions VALUES(?,?,?,?,?,?,?,?)',('1','owner','paypal_sandbox','I-TEST','starter','ACTIVE',end.isoformat(),now.isoformat()))
            app=FastAPI(); user={'id':'owner','auth_type':'admin_token'}
            plans=[{'code':'starter','name':'Starter','monthly_eur':19.99},{'code':'pro','name':'Pro','monthly_eur':24.99}]
            install(app,lambda:user,dbconn,plans,storage_backend='postgres',storage_persistent=True)
            def endpoint(name): return next(r.endpoint for r in app.routes if r.path=='/api/billing/'+name)
            revise=endpoint('paypal/revision-native-start'); req=revise.__annotations__['req'](plan_code='pro')
            remote={'id':'I-TEST','plan_id':'P-START','status':'ACTIVE','billing_info':{'last_payment':{'amount':{'currency_code':'EUR','value':'19.99'},'time':start.isoformat()},'next_billing_time':end.isoformat()}}
            posts=[]
            def fake_request(self,method,url,**kw):
                if method=='POST':
                    posts.append((url,kw['json'])); return httpx.Response(200,json={'links':[{'rel':'approve','href':'https://www.sandbox.paypal.com/approve-test'}]})
                if '/plans/' in url:
                    price='19.99' if url.endswith('P-START') else '24.99'
                    return httpx.Response(200,json={'product_id':'PROD-ONE','status':'ACTIVE','billing_cycles':[{'tenure_type':'REGULAR','total_cycles':0,'frequency':{'interval_unit':'MONTH','interval_count':1},'pricing_scheme':{'fixed_price':{'currency_code':'EUR','value':price}}}]})
                return httpx.Response(200,json=remote)
            with patch.object(httpx.Client,'post',return_value=httpx.Response(200,json={'access_token':'test'})),patch.object(httpx.Client,'request',fake_request):
                with self.assertRaises(HTTPException): revise(req,{'id':'other','auth_type':'session'})
                with patch.dict(os.environ,{'TIMESAVE_SANDBOX_CUSTOMER_BILLING':'true'}):
                    with self.assertRaises(HTTPException): revise(req,{'id':'other','auth_type':'session'})
                    with self.assertRaises(HTTPException): revise(req,{'id':'owner','auth_type':'session'})
                first=revise(req,user)
                self.assertEqual(first['plan_id'],'P-PRO'); self.assertEqual(first['subscription_id'],'I-TEST')
                with self.assertRaises(HTTPException): revise(req,user)
                finish=endpoint('paypal/revision-native-finish')
                finish_req=finish.__annotations__['req'](subscription_id='I-TEST',attempt=first['attempt'])
                finish(finish_req,user)
                retry=revise.__annotations__['req'](plan_code='pro',retry=True)
                second=revise(retry,user)
                self.assertNotEqual(first['attempt'],second['attempt'])
                finish(finish_req,user) # stale callback cannot unlock second attempt
                with self.assertRaises(HTTPException): revise(retry,user)
                remote['plan_id']='P-PRO'
                finish(finish.__annotations__['req'](subscription_id='I-TEST',attempt=second['attempt']),user)
                self.assertFalse(endpoint('paypal/refresh')(user)['errors'])
                self.assertEqual(endpoint('overview')(user)['membership']['plan_code'],'starter')
                self.assertEqual(endpoint('paypal/revisions')(user)['changes'][0]['state'],'CONFIRMED')
                remote['billing_info']={'last_payment':{'amount':{'currency_code':'EUR','value':'24.99'},'time':end.isoformat()},'next_billing_time':(end+timedelta(days=30)).isoformat()}
                self.assertFalse(endpoint('paypal/refresh')(user)['errors'])
                self.assertEqual(endpoint('overview')(user)['membership']['plan_code'],'pro')
                self.assertEqual(endpoint('paypal/revisions')(user)['changes'][0]['state'],'APPLIED')
                self.assertEqual(len(posts),0)

    def test_instant_upgrade_single_capture(self):
        env={'BILLING_ENABLED':'true','PAYPAL_MODE':'sandbox','PAYPAL_CLIENT_ID':'test','PAYPAL_CLIENT_SECRET':'secret','PAYPAL_WEBHOOK_ID':'test','PAYPAL_RETURN_BASE':'https://example.com','PAYPAL_PLAN_STARTER':'P-START','PAYPAL_PLAN_PRO':'P-PRO'}
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ,env):
            @contextmanager
            def dbconn():
                db=sqlite3.connect(tmp+'/db'); db.row_factory=sqlite3.Row
                try:
                    with db: yield db
                finally: db.close()
            now=datetime.now(timezone.utc); end=now+timedelta(days=15); start=now-timedelta(days=15)
            with dbconn() as db:
                db.executescript('''CREATE TABLE billing_subscriptions(id TEXT PRIMARY KEY, owner_id TEXT, provider TEXT, external_subscription_id TEXT, plan_code TEXT, status TEXT, current_period_end TEXT, updated_at TEXT);
                CREATE TABLE billing_plan_changes(id TEXT PRIMARY KEY, owner_id TEXT, subscription_id TEXT, old_code TEXT, new_code TEXT, target_plan_id TEXT, effective_at TEXT, state TEXT, approval_url TEXT, created_at TEXT);
                CREATE TABLE billing_upgrade_orders(change_id TEXT PRIMARY KEY, owner_id TEXT, subscription_id TEXT, amount TEXT, period_end TEXT, created_at TEXT, payer_id TEXT, order_id TEXT UNIQUE, capture_id TEXT UNIQUE, state TEXT);
                CREATE TABLE billing_upgrade_refunds(change_id TEXT PRIMARY KEY,owner_id TEXT,capture_id TEXT UNIQUE,amount TEXT,state TEXT,refund_id TEXT UNIQUE,created_at TEXT,request_id TEXT UNIQUE);''')
                db.execute('INSERT INTO billing_subscriptions VALUES(?,?,?,?,?,?,?,?)',('1','owner','paypal_sandbox','I-TEST','starter','ACTIVE',end.isoformat(),now.isoformat()))
                db.execute('INSERT INTO billing_plan_changes VALUES(?,?,?,?,?,?,?,?,?,?)',('change','owner','I-TEST','starter','pro','P-PRO',end.isoformat(),'CONFIRMED',None,now.isoformat()))
            user={'id':'owner','auth_type':'admin_token'}; app=FastAPI()
            plans=[{'code':'starter','name':'Starter','monthly_eur':19.99},{'code':'pro','name':'Pro','monthly_eur':24.99}]
            install(app,lambda:user,dbconn,plans,storage_backend='postgres',storage_persistent=True)
            def ep(name):return next(r.endpoint for r in app.routes if r.path=='/api/billing/paypal/'+name)
            req=ep('instant-quote').__annotations__['req'](change_id='change')
            remote={'id':'I-TEST','plan_id':'P-PRO','status':'ACTIVE','subscriber':{'payer_id':'BUYER'},'billing_info':{'last_payment':{'amount':{'currency_code':'EUR','value':'19.99'},'time':start.isoformat()},'next_billing_time':end.isoformat()}}
            order={}; posts=[]; refunds=[]; refund_status=['COMPLETED']
            def fake_request(self,method,url,**kw):
                if '/plans/' in url:
                    return httpx.Response(200,json={'product_id':'PROD-ONE','status':'ACTIVE','billing_cycles':[{'tenure_type':'REGULAR','total_cycles':0,'frequency':{'interval_unit':'MONTH','interval_count':1},'pricing_scheme':{'fixed_price':{'currency_code':'EUR','value':'19.99' if url.endswith('P-START') else '24.99'}}}]})
                if '/transactions?' in url:return httpx.Response(200,json={'transactions':[{'status':'COMPLETED','time':start.isoformat(),'amount_with_breakdown':{'gross_amount':{'currency_code':'EUR','value':'19.99'}}}]})
                if url.endswith('/CAPTURE1/refund'):
                    refunds.append(kw['json']['amount']['value'])
                    return httpx.Response(201,json={'id':'REFUND1','status':'COMPLETED','amount':kw['json']['amount']})
                if url.endswith('/REFUND1'):
                    return httpx.Response(200,json={'id':'REFUND1','status':refund_status[0],'amount':{'currency_code':'EUR','value':'2.50'},'links':[{'rel':'up','href':'https://api-m.sandbox.paypal.com/v2/payments/captures/CAPTURE1'}]})
                if url.endswith('/CAPTURE1'):
                    return httpx.Response(200,json={'id':'CAPTURE1','status':'REFUNDED' if refunds else 'COMPLETED','amount':{'currency_code':'EUR','value':'2.50'}})
                if '/v2/checkout/orders' not in url:return httpx.Response(200,json=remote)
                if method=='POST':
                    posts.append(kw['headers']['PayPal-Request-Id'])
                    if url.endswith('/capture'):
                        order['status']='COMPLETED'; order['purchase_units'][0]['payments']={'captures':[{'id':'CAPTURE1','status':'COMPLETED','amount':{'currency_code':'EUR','value':'2.50'}}]}
                    else:order.update(id='ORDER1234',intent='CAPTURE',status='APPROVED',payer={'payer_id':'BUYER'},purchase_units=kw['json']['purchase_units'])
                return httpx.Response(200,json=order)
            with patch.object(httpx.Client,'post',return_value=httpx.Response(200,json={'access_token':'test'})),patch.object(httpx.Client,'request',fake_request):
                self.assertEqual(ep('instant-quote')(req,user)['amount'],'2.50')
                with self.assertRaises(HTTPException):ep('instant-order')(req,{'id':'other','auth_type':'session'})
                self.assertEqual(ep('instant-order')(req,user)['order_id'],'ORDER1234')
                self.assertEqual(ep('instant-order')(req,user)['order_id'],'ORDER1234')
                order['payer']['payer_id']='OTHER'
                with self.assertRaises(HTTPException):ep('instant-capture')(req,user)
                order['payer']['payer_id']='BUYER'
                self.assertTrue(ep('instant-capture')(req,user)['ok'])
                self.assertTrue(ep('instant-capture')(req,user)['ok'])
                self.assertEqual(ep('instant-quote')(req,user)['effective_plan'],'pro')
                self.assertEqual(posts,['u-change','c-change'])
                with self.assertRaises(HTTPException):ep('instant-order')(req,user)

                with self.assertRaises(HTTPException):ep('refund-revise')(req,{'id':'other','auth_type':'session'})
                self.assertEqual(ep('refund-quote')(req,user)['amount'],'2.50')
                self.assertEqual(ep('refund-revise')(req,user)['plan_id'],'P-START')
                with self.assertRaises(HTTPException):ep('refund-revise')(req,user)
                with self.assertRaises(HTTPException):ep('refund-execute')(req,user)
                self.assertEqual(refunds,[])
                remote['plan_id']='P-START'
                self.assertTrue(ep('refund-execute')(req,user)['ok'])
                self.assertTrue(ep('refund-execute')(req,user)['ok'])
                self.assertEqual(refunds,['2.50'])
                self.assertEqual(ep('refund-quote')(req,user)['state'],'COMPLETED')
                self.assertEqual(ep('revisions')(user)['changes'][0]['state'],'REVERSED')
                # No new charge or revision while a previously recorded refund is unconfirmed.
                journal=ep('instant-history')(user)['entries']
                self.assertEqual((journal[0]['paid_amount'],journal[0]['refund_amount'],journal[0]['refund_state']),('2.50','2.50','COMPLETED'))
                with self.assertRaises(HTTPException): ep('instant-history')({'id':'other','auth_type':'session'})
                next_revision=ep('revision-native-start')
                next_req=next_revision.__annotations__['req'](plan_code='pro')
                refund_status[0]='PENDING'
                with self.assertRaises(HTTPException): next_revision(next_req,user)
                self.assertEqual(len(ep('revisions')(user)['changes']),1)
                refund_status[0]='COMPLETED'
                attempt=next_revision(next_req,user)
                self.assertEqual(attempt['plan_id'],'P-PRO')
                self.assertEqual(len(ep('revisions')(user)['changes']),2)
                self.assertEqual(posts,['u-change','c-change'])
                self.assertEqual(refunds,['2.50'])
                with self.assertRaises(HTTPException): next_revision(next_req,user)

