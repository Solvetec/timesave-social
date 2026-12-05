import unittest, sqlite3, hmac, hashlib
from app.stripe_events import verify, record
from fastapi import HTTPException

class StripeEventsTests(unittest.TestCase):
    def test_signature(self):
        body=b'{"test":true}'; secret='whsec_test'; ts=1000
        sig=hmac.new(secret.encode(),b'1000.'+body,hashlib.sha256).hexdigest(); header='t=1000,v1='+sig
        self.assertTrue(verify(body,header,secret,now=1001))
        self.assertFalse(verify(body+b' ',header,secret,now=1001))
        self.assertFalse(verify(body,header,secret,now=1301))
        self.assertFalse(verify(body,'invalid',secret,now=1001))
    def test_journal(self):
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        db.executescript('CREATE TABLE billing_stripe_pilot(owner_id TEXT,session_id TEXT); CREATE TABLE billing_stripe_events(event_id TEXT PRIMARY KEY,event_type TEXT,event_created BIGINT,owner_id TEXT,session_id TEXT,customer_id TEXT,subscription_id TEXT,payment_status TEXT); INSERT INTO billing_stripe_pilot VALUES("owner","cs_test_abc");')
        e={'id':'evt_test','type':'checkout.session.completed','created':1000,'livemode':False,'data':{'object':{'id':'cs_test_abc','customer':'cus_abc','subscription':'sub_abc','payment_status':'unpaid'}}}
        self.assertTrue(record(db,e)); self.assertFalse(record(db,e)); self.assertEqual(db.execute('SELECT owner_id,payment_status FROM billing_stripe_events').fetchone()[:],('owner','unpaid'))
        e['id']='evt_other'; e['data']['object']['id']='cs_test_other'; self.assertTrue(record(db,e)); self.assertIsNone(db.execute('SELECT owner_id FROM billing_stripe_events WHERE event_id=?',('evt_other',)).fetchone()[0]); e['livemode']=True
        with self.assertRaises(HTTPException): record(db,e)
        db.close()
