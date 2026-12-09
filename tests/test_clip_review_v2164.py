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
