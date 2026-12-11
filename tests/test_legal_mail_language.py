import unittest
from unittest.mock import patch
from app import legal_en, system_mail


def env(key, default=''):
    return {'OPERATOR_NAME':'Solvetec','OPERATOR_OWNER':'<Owner>','OPERATOR_ADDRESS':'Address','CONTACT_EMAIL':'support@example.com','MAIL_ENABLED':'true','MAIL_API_KEY':'fake','MAIL_FROM':'sender@example.com'}.get(key,default)


class LegalMailLanguage(unittest.TestCase):
    def test_public_pages_and_escaping(self):
        for kind in ('contact','impressum','privacy','terms','deletion'):
            title, body = legal_en.page(kind,env)
            self.assertTrue(title and body)
            self.assertNotIn('<Owner>',body)
        self.assertIn('does not immediately delete data or cancel a subscription',legal_en.page('deletion',env)[1])
        self.assertIn('https://myaccount.google.com/permissions',legal_en.page('privacy',env)[1])
    def test_email_catalog_and_delivery(self):
        self.assertEqual(set(system_mail.EVENTS),set(system_mail.EVENTS_EN))
        with patch.object(system_mail.httpx,'post') as post:
            post.return_value.status_code=202
            for lang,phrase in [('en','If you did not request'),('de','Falls du keinen Code')]:
                self.assertEqual(system_mail.send(env,'recovery','person@example.com','CODE123',lang),'accepted')
                payload=post.call_args.kwargs['json']
                self.assertIn(phrase,payload['text'])
                self.assertIn('CODE123',payload['text'])
                self.assertIn('&lt;Owner&gt;',payload['html'])
