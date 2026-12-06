import os, unittest
from unittest.mock import patch
from fastapi import HTTPException
from app.entitlements import enabled, require
from app.stripe_access import customer_enabled

class OptimizationTest(unittest.TestCase):
    def test_stripe_pilot_enforces_even_without_legacy_flag(self):
        with patch.dict(os.environ, {'STRIPE_MODE':'sandbox','STRIPE_CUSTOMER_PILOT':'true','STRIPE_ENABLED':'true','STRIPE_CHECKOUT_PILOT':'true','STRIPE_SECRET_KEY':'sk_test_example','STRIPE_WEBHOOK_SECRET':'whsec_example','TIMESAVE_SANDBOX_ENTITLEMENTS':'false'}):
            self.assertTrue(enabled())
            self.assertTrue(customer_enabled())
            with patch('app.entitlements.access', return_value={'features':[]}):
                with self.assertRaises(HTTPException) as exc: require(None, {'id':'customer'}, 'core')
                self.assertEqual(exc.exception.status_code,403)
