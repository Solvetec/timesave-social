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

    def test_workspace_catalog_and_stable_option_values(self):
        import re
        catalog=json.loads((ROOT/'media-language.js').read_text().split('=',1)[1].strip().rstrip(';'))
        class Marked(HTMLParser):
            count=0
            def handle_starttag(self,tag,attrs):
                a=dict(attrs)
                if 'data-ts-l10n' not in a:return
                self.count+=1
                spec=json.loads(a['data-ts-l10n'])
                for key in spec['text']+list(spec['attrs'].values()):
                    if not isinstance(catalog.get(key),str) or not catalog[key].strip():
                        raise AssertionError('Missing translation: '+key)
                if tag=='option' and 'value' not in a:
                    raise AssertionError('Translated option without stable value')
        parser=Marked(); parser.feed((ROOT/'index.html').read_text()); self.assertGreater(parser.count,500)

    def test_connection_diagnostic_catalog(self):
        import re
        catalog=json.loads((ROOT/'media-language.js').read_text().split('=',1)[1].strip().rstrip(';'))
        code=(ROOT/'connection-tools.js').read_text()
        keys=[json.loads(x) for x in re.findall(r'ts2342Text\(("(?:[^"\\]|\\.)*")\)',code)]
        self.assertGreater(len(set(keys)),100)
        for key in keys:
            self.assertTrue(catalog.get(key),key)
        self.assertIn("confirmation = 'TESTAUTOMATIK_BESTAETIGT'",code)
        self.assertIn("confirmation = 'LOKALE APP GESTOPPT'",code)

    def test_customer_management_catalog(self):
        import re
        catalog=json.loads((ROOT/'media-language.js').read_text().split('=',1)[1].strip().rstrip(';'))
        code=(ROOT/'account-workspace.js').read_text()
        keys=[json.loads(x) for x in re.findall(r'ts2343Text\(("(?:[^"\\]|\\.)*")',code)]
        self.assertGreater(len(set(keys)),45)
        for key in keys:
            self.assertTrue(catalog.get(key),key)
            self.assertEqual(sorted(re.findall(r'\{[a-z]+\}',key)),sorted(re.findall(r'\{[a-z]+\}',catalog[key])),key)

    def test_onboarding_and_edit_dialog_localization(self):
        catalog=json.loads((ROOT/'media-language.js').read_text().split('=',1)[1].strip().rstrip(';'))
        class Dialogs(HTMLParser):
            def __init__(self):
                super().__init__(); self.dialog=None; self.keys={}; self.options=[]
            def handle_starttag(self,tag,attrs):
                a=dict(attrs)
                if tag=='dialog': self.dialog=a.get('id')
                if self.dialog in ('jobEditor','v211WelcomeDialog'):
                    if 'data-ts-l10n' in a:
                        spec=json.loads(a['data-ts-l10n']); self.keys.setdefault(self.dialog,set()).update(spec['text']+list(spec['attrs'].values()))
                    if tag=='option': self.options.append(a.get('value'))
            def handle_endtag(self,tag):
                if tag=='dialog': self.dialog=None
        parser=Dialogs(); parser.feed((ROOT/'index.html').read_text())
        for key in ('✏️ Geplante Veröffentlichung bearbeiten','Bild oder Video','Begleittext','Datum und Uhrzeit','Beitrag','Änderungen speichern'):
            self.assertIn(key,parser.keys['jobEditor']); self.assertTrue(catalog[key])
        for key in ('Willkommen! Dein persönlicher Schnellstart ✨','Anleitung später ansehen','✓ Einrichtung abschließen','Später fortfahren'):
            self.assertIn(key,parser.keys['v211WelcomeDialog']); self.assertTrue(catalog[key])
        self.assertEqual(parser.options,['story','post','reel','video','private','unlisted','public'])
        for key in ('YouTube-Videotitel','YouTube-Veröffentlichung','🔒 Privat · nur ich','🔗 Nicht gelistet · nur mit Link','🌍 Öffentlich · für alle sichtbar'):
            self.assertIn(key,parser.keys['jobEditor']); self.assertTrue(catalog[key])

    def test_setup_guide_without_video(self):
        page=(ROOT/'index.html').read_text()
        guide=page.split('id="v211WelcomeDialog"',1)[1].split('</dialog>',1)[0]
        self.assertNotIn('<video',guide)
        self.assertNotIn('download=',guide)
        self.assertEqual(guide.count('data-v211-go='),3)
        catalog=json.loads((ROOT/'media-language.js').read_text().split('=',1)[1].strip().rstrip(';'))
        self.assertEqual(catalog['Erste Schritte'],'Getting started')
        self.assertEqual(catalog['Einrichtung öffnen'],'Open setup guide')
        self.assertNotIn('video_url',(ROOT/'v211.js').read_text())

    def test_native_dialog_accessible_names(self):
        class Markup(HTMLParser):
            def __init__(self):
                super().__init__(); self.dialogs=[]; self.ids={}; self.close=None
            def handle_starttag(self,tag,attrs):
                a=dict(attrs)
                if a.get('id'): self.ids[a['id']]=tag
                if tag=='dialog': self.dialogs.append(a)
                if tag=='button' and a.get('aria-label') and a.get('onclick')=="$('jobEditor').close()": self.close=a
        parser=Markup(); parser.feed((ROOT/'index.html').read_text())
        self.assertEqual(len(parser.dialogs),7)
        for dialog in parser.dialogs:
            self.assertIn(parser.ids.get(dialog.get('aria-labelledby')), ('h2','h3'),dialog.get('id'))
        self.assertEqual(parser.close['aria-label'],'Schließen')
        self.assertEqual(parser.close['type'],'button')
