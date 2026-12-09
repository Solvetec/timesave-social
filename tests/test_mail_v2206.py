import unittest, tempfile
from pathlib import Path
from unittest.mock import patch
from types import SimpleNamespace
from fastapi import HTTPException
from app import main

class VerificationTest(unittest.TestCase):
    def test_verification_history_and_isolation(self):
        with tempfile.TemporaryDirectory() as td, patch.object(main,'DB',Path(td)/'test.db'), patch.object(main,'_limit_auth_attempt'), patch.object(main.system_mail,'enabled',return_value=True), patch.object(main.system_mail,'send',return_value='accepted') as send:
            main.init_db()
            with main.dbconn() as db:
                for uid in ('alice','bob'):
                    db.execute('INSERT INTO users(id,email,display_name,password_hash,created_at) VALUES(?,?,?,?,?)',(uid,uid+'@example.com',uid,'unused',main.now()))
            alice={'id':'alice','email':'alice@example.com','auth_type':'session'}
            bob={'id':'bob','email':'bob@example.com','auth_type':'session'}
            self.assertFalse(main._verification_status(alice)['verified'])
            self.assertEqual(main.email_verification_request(None,alice)['status'],'accepted')
            code=send.call_args.args[-1]
            with main.dbconn() as db:
                self.assertNotEqual(db.execute('SELECT code_hash FROM email_verification').fetchone()[0],code)
            with self.assertRaises(HTTPException): main.email_verification_request(None,alice)
            req=main.EmailVerificationCode(code=code)
            with self.assertRaises(HTTPException): main.email_verification_confirm(req,None,bob)
            self.assertTrue(main.email_verification_confirm(req,None,alice)['verified'])
            with self.assertRaises(HTTPException): main.email_verification_confirm(req,None,alice)
            self.assertTrue(main._verification_status(alice)['verified'])
            self.assertFalse(main._verification_status(bob)['verified'])
            with self.assertRaises(HTTPException): main.admin_mail_history(alice)
            history=main.admin_mail_history({'id':'owner'})['items']
            self.assertEqual(len(history),1)
            self.assertEqual(history[0]['event'],'verify')
            self.assertNotIn(code,str(history))
            self.assertNotIn(alice['email'],str(history))
