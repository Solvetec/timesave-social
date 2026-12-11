import json
import unittest
from pathlib import Path
from html.parser import HTMLParser
ROOT=Path(__file__).resolve().parents[1]/'static'
class Page(HTMLParser):
    def __init__(self,name):
        super().__init__(); self.lang=None; self.links=[]; self.ids=[]; self.feed((ROOT/name).read_text())
    def handle_starttag(self,tag,attrs):
        a=dict(attrs)
        if tag=='html': self.lang=a.get('lang')
        if tag=='a': self.links.append(a.get('href'))
        if 'id' in a: self.ids.append(a['id'])
class WebsiteLanguage(unittest.TestCase):
    def test_links_and_anchors(self):
        de,en=Page('website.html'),Page('website-en.html')
        self.assertEqual((de.lang,en.lang),('de','en'))
        self.assertEqual(set(de.links)-{'/?lang=en'},{x.replace('?lang=en','') if x != '/?lang=en' else x for x in en.links}-{'/?lang=de'})
        self.assertEqual(de.ids,en.ids)
    def test_english_notice_and_catalog(self):
        en=(ROOT/'website-en.html').read_text()
        self.assertIn('Some workspace features and messages are still available only in German',en)
        self.assertIn('Approval pending',en)
        c=json.loads((ROOT/'website-language.json').read_text())
        self.assertTrue(all(c['text'].values()))
