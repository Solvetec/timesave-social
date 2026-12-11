import unittest
from app.planning_checks import planning_warnings
from datetime import datetime

class PlanningChecks(unittest.TestCase):
    def setUp(self):
        self.job = dict(status='scheduled', platform='tiktok', format='post', media_id='a', connection_id='c', tiktok_approved=1, due_at='2027-01-01T00:00:00+00:00')
        self.media = {'a':'a.jpg'}
        self.accounts = {'c':dict(provider='tiktok',status='connected',refresh_enc=1)}
    def check(self, prefix=True):
        return planning_warnings(self.job,self.media,self.accounts,lambda p: True,lambda v: datetime.fromisoformat(v) if v else None,prefix)
    def test_ready(self):
        self.assertEqual(self.check(),[])
    def test_missing_carousel(self):
        self.job['tiktok_photo_ids']='["a","b"]'
        self.assertIn('Originaldatei',self.check()[0])
    def test_wrong_account_and_prefix(self):
        self.accounts['c']['provider']='instagram'
        self.assertEqual(len(self.check(False)),2)
    def test_expiry(self):
        self.accounts['c'].update(expires_at='2026-12-30T00:00:00+00:00',refresh_enc=0)
        self.assertIn('Token',self.check()[0])
    def test_completed_not_checked(self):
        self.job['status']='published'
        self.assertEqual(self.check(False),[])

class PlanningIntegration(unittest.TestCase):
    def test_missing_media_job_still_visible_and_owner_scoped(self):
        from test_oauth_security import m
        m.init_db()
        ident = 'planning-' + m.uuid.uuid4().hex
        with m.dbconn() as db:
            db.execute('INSERT INTO jobs(id,media_id,platform,due_at,status,created_at,owner_id) VALUES(?,?,?,?,?,?,?)', (ident,ident,'instagram',m.now(),'scheduled',m.now(),'owner'))
        try:
            result = next(j for j in m.list_jobs({'id':'owner'}) if j['id']==ident)
            self.assertTrue(any('Originaldatei' in w for w in result['planning_warnings']))
            self.assertFalse(any(j['id']==ident for j in m.list_jobs({'id':'other'})))
        finally:
            with m.dbconn() as db:
                db.execute('DELETE FROM jobs WHERE id=?',(ident,))
