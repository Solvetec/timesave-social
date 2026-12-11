import unittest
from test_oauth_security import m
from fastapi import HTTPException

class AccountErasureTests(unittest.TestCase):
    def setUp(self):
        m.init_db(); m._video_journal.initialize()
        self.uid='erase-'+m.uuid.uuid4().hex
        self.mid=m.uuid.uuid4().hex
        self.path=m.MEDIA/(self.mid+'.jpg')
        self.path.parent.mkdir(parents=True,exist_ok=True)
        self.path.write_bytes(b'test')
        with m.dbconn() as db:
            db.execute('INSERT INTO users(id,email,display_name,password_hash,role,active,created_at) VALUES(?,?,?,?,?,?,?)',(self.uid,self.uid+'@example.invalid','Tester','unused','user',0,m.now()))
            db.execute('INSERT INTO account_deletion_requests(user_id,requested_at,prepared_at) VALUES(?,?,?)',(self.uid,m.now(),m.now()))
            db.execute('INSERT INTO media(id,filename,original_name,mime,created_at,owner_id) VALUES(?,?,?,?,?,?)',(self.mid,self.path.name,'test.jpg','image/jpeg',m.now(),self.uid))
            db.execute('INSERT INTO user_prefs(owner_id,key,value) VALUES(?,?,?)',(self.uid,'test','test'))
    def tearDown(self):
        self.path.unlink(missing_ok=True)
        with m.dbconn() as db:
            for table,field in [('media','owner_id'),('user_prefs','owner_id'),('jobs','owner_id'),('billing_checkout_guard','owner_id'),('account_deletion_requests','user_id'),('users','id')]:
                db.execute(f'DELETE FROM {table} WHERE {field}=?',(self.uid,))
    def finalize(self,confirmation='ENDGÜLTIG LÖSCHEN'):
        return m.admin_finalize_deletion(self.uid,m.DeletionPreparation(confirmation=confirmation),{'id':'owner'})
    def test_local_erasure(self):
        self.assertTrue(self.finalize()['ok']); self.assertFalse(self.path.exists())
        with m.dbconn() as db:
            self.assertIsNone(db.execute('SELECT 1 FROM users WHERE id=?',(self.uid,)).fetchone())
            self.assertIsNone(db.execute('SELECT 1 FROM user_prefs WHERE owner_id=?',(self.uid,)).fetchone())
    def test_billing_blocks(self):
        with m.dbconn() as db:
            db.execute('INSERT INTO billing_checkout_guard(owner_id,created_at) VALUES(?,?)',(self.uid,m.now()))
        with self.assertRaises(HTTPException) as e: self.finalize()
        self.assertEqual(e.exception.status_code,409); self.assertTrue(self.path.exists())
    def test_confirmation_required(self):
        with self.assertRaises(HTTPException) as e: self.finalize('NO')
        self.assertEqual(e.exception.status_code,400); self.assertTrue(self.path.exists())
    def test_owner_protected(self):
        with self.assertRaises(HTTPException) as e: m.admin_finalize_deletion('owner',m.DeletionPreparation(confirmation='ENDGÜLTIG LÖSCHEN'),{'id':'owner'})
        self.assertEqual(e.exception.status_code,403)

    def test_signed_media_blocked_after_preparation(self):
        with m.dbconn() as db:
            db.execute('UPDATE account_deletion_requests SET prepared_at=NULL WHERE user_id=?',(self.uid,))
        self.assertEqual(m._signed_public_media_row(self.mid)['id'],self.mid)
        with m.dbconn() as db:
            db.execute('UPDATE account_deletion_requests SET prepared_at=? WHERE user_id=?',(m.now(),self.uid))
        with self.assertRaises(HTTPException) as e:
            m._signed_public_media_row(self.mid)
        self.assertEqual(e.exception.status_code,404)
