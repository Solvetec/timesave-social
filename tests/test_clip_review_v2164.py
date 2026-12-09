import unittest
from app.v19_routes import validate_clip_review

class ReviewValidation(unittest.TestCase):
    def test_order_preserved(self):
        rows=[{'id':1,'title':'B','reason':'Eigenständig'},{'id':0,'title':'A','reason':'Klar'}]
        self.assertEqual(validate_clip_review({'clips':rows},2),rows)
    def test_reject_invalid(self):
        row={'id':0,'title':'A','reason':'B'}
        for data in [None,{}, {'clips':[row,row]}, {'clips':[dict(row,id=True)]}, {'clips':[dict(row,id=3)]}, {'clips':[dict(row,title='')]}, {'clips':[]}]:
            with self.subTest(data=data), self.assertRaises(ValueError):
                validate_clip_review(data,1)

class CopyValidation(unittest.TestCase):
    def test_copy_validation(self):
        from app.v19_routes import validate_social_copy
        self.assertEqual(validate_social_copy({'title':' Titel ','caption':' Text ','hashtags':['#Tarot','tarot','bad tag','#Karten']}),{'title':'Titel','caption':'Text','hashtags':['#Tarot','#Karten']})
    def test_invalid_copy(self):
        from app.v19_routes import validate_social_copy
        for raw in [None,{}, {'title':'x','caption':'y','hashtags':'z'}, {'title':'x','caption':'','hashtags':[]}]:
            with self.assertRaises(ValueError): validate_social_copy(raw)

class ReleaseBoundary(unittest.TestCase):
    def test_external_ai_routes_absent(self):
        from app.main import app
        paths = {r.path for r in app.routes}
        for path in ('transcribe', 'review-clips', 'social-copy'):
            self.assertNotIn('/api/v19/video/'+path, paths)
        for path in ('burn-captions', 'remove-silence', 'reframe'):
            self.assertIn('/api/v19/video/'+path, paths)
    def test_release_frontend_no_external_ai_controls(self):
        from pathlib import Path
        root=Path(__file__).resolve().parents[1]
        js=(root/'static/v195.js').read_text()
        for marker in ('v195WhisperBtn','v2164Review','v2165Generate','v2166Apply','/video/transcribe','/video/social-copy','/video/review-clips'):
            self.assertNotIn(marker,js)
        for marker in ('v195AddCueBtn','v195BurnCapBtn','v195AutoSplitBtn'):
            self.assertIn(marker,js)
        self.assertNotIn('new FaceDetector', (root/'static/v177.js').read_text())
