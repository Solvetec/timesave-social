import unittest
from datetime import datetime, timezone, timedelta
from app.proration import estimate
class ProrationTest(unittest.TestCase):
    def test_half(self):
        start=datetime(2026,12,1,tzinfo=timezone.utc); end=start+timedelta(days=30); now=start+timedelta(days=15)
        for old,new,expected in [(19.99,24.99,'2.50'),(19.99,49.99,'15.00'),(24.99,49.99,'12.50'),(49.99,19.99,'-15.00'),(49.99,24.99,'-12.50'),(24.99,19.99,'-2.50')]:
            self.assertEqual(str(estimate(old,new,start,end,now)),expected)
        with self.assertRaises(ValueError): estimate(19.99,49.99,start,end,end)
