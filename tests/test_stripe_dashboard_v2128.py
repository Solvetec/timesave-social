import unittest
from unittest.mock import patch
from app.stripe_dashboard import snapshot

class DashboardTests(unittest.TestCase):
    def setUp(self):
        self.session={'livemode':False,'client_reference_id':'owner','mode':'subscription','status':'complete','customer':'cus_a','subscription':'sub_a','metadata':{'plan_code':'starter'}}
        self.sub={'livemode':False,'id':'sub_a','customer':'cus_a','metadata':{'owner_id':'owner'},'status':'active','latest_invoice':'in_a','items':{'data':[{'price':{'id':'price_pro','unit_amount':2499,'currency':'eur'},'current_period_end':1900000000}]}}
        self.inv={'livemode':False,'id':'in_a','customer':'cus_a','parent':{'subscription_details':{'subscription':'sub_a'}},'currency':'eur','status':'paid','total':500}
    @patch.dict('os.environ',{'STRIPE_PRICE_PRO':'price_pro'})
    def test_current_price_not_checkout_price(self):
        result=snapshot(self.session,self.sub,{'data':[self.inv]},'owner')
        self.assertEqual(result['plan_code'],'pro'); self.assertEqual(result['monthly_cents'],2499); self.assertEqual(result['invoice_status'],'paid')
    def test_foreign_subscription_rejected(self):
        self.sub['customer']='cus_other'
        with self.assertRaises(ValueError): snapshot(self.session,self.sub,{'data':[]},'owner')
    def test_foreign_invoice_ignored(self):
        self.inv['customer']='cus_other'
        result=snapshot(self.session,self.sub,{'data':[self.inv]},'owner')
        self.assertEqual(result['invoices'],[]); self.assertIsNone(result['invoice_status'])
    def test_cancel_and_credit(self):
        self.sub['cancel_at_period_end']=True; self.inv['total']=-300
        result=snapshot(self.session,self.sub,{'data':[self.inv]},'owner')
        self.assertTrue(result['cancel_at_period_end']); self.assertEqual(result['invoices'][0]['total'],-300)
