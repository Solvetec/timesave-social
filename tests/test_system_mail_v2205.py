import unittest
from unittest.mock import patch
import httpx
from app import system_mail

class MailTest(unittest.TestCase):
    def setUp(self):
        self.config={'MAIL_ENABLED':'true','MAIL_API_KEY':'fake','MAIL_FROM':'test@example.com'}
    def env(self,key,default=''):
        return self.config.get(key,default)
    @patch('app.system_mail.httpx.post')
    def test_disabled(self,post):
        self.config['MAIL_ENABLED']='false'
        self.assertEqual(system_mail.send(self.env,'welcome','user@example.com'),'disabled')
        post.assert_not_called()
    @patch('app.system_mail.httpx.post',return_value=httpx.Response(200))
    def test_code_and_escaping(self,post):
        self.assertEqual(system_mail.send(self.env,'recovery','user@example.com','<code>'),'accepted')
        data=post.call_args.kwargs['json']
        self.assertIn('&lt;code&gt;',data['html'])
        self.assertIn('<code>',data['text'])
    @patch('app.system_mail.httpx.post',return_value=httpx.Response(429))
    def test_provider_failure(self,post):
        self.assertEqual(system_mail.send(self.env,'test','user@example.com'),'failed')
    @patch('app.system_mail.httpx.post')
    def test_event_switch(self,post):
        self.config['MAIL_RECOVERY']='false'
        self.assertEqual(system_mail.send(self.env,'recovery','user@example.com','code'),'disabled')
        post.assert_not_called()
