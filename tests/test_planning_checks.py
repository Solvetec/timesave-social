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
    def test_carousel_validation_before_publication(self):
        import json
        for invalid in ({}, None, 42, ["a", "a"], [""], ["  "], [1], [str(i) for i in range(36)]):
            with self.subTest(invalid=invalid):
                self.job['tiktok_photo_ids'] = json.dumps(invalid)
                self.assertIn('TikTok-Bilderliste ungültig.', self.check())
        for valid in ([], ["a"]):
            self.job['tiktok_photo_ids'] = json.dumps(valid)
            self.assertEqual(self.check(), [])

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

    def test_archive_loads_only_referenced_media_and_legacy_series(self):
        from test_oauth_security import m
        from unittest.mock import patch
        from app.planning_monitor import load_planning_references
        m.init_db()
        owner='archive-'+m.uuid.uuid4().hex
        with m.dbconn() as db:
            for i in range(250):
                db.execute('INSERT INTO media(id,filename,original_name,mime,created_at,owner_id) VALUES(?,?,?,?,?,?)', (owner+str(i),f'{i}.jpg',f'{i}.jpg','image/jpeg',m.now(),owner))
            for i in range(201):
                for pos in (1,2):
                    db.execute('INSERT INTO jobs(id,media_id,platform,due_at,status,created_at,owner_id,series_id,position) VALUES(?,?,?,?,?,?,?,?,?)',(f'{owner}-{i}-{pos}',owner+'0','instagram',f'2027-01-0{pos}T00:00:00+00:00','scheduled',m.now(),owner,f'{owner}-{i}',None if pos==1 else pos))
        try:
            with patch('app.planning_monitor.load_planning_references', wraps=load_planning_references) as load:
                rows=m.list_jobs({'id':owner})
                self.assertEqual(len(rows),402)
                self.assertTrue(all(j['waiting_for']==1 for j in rows if j['position']==2))
                self.assertTrue(all(j['waiting_for'] is None for j in rows if j['position'] is None))
                self.assertEqual(load.call_count,1)
            with m.dbconn() as db:
                media, accounts=load_planning_references(db,rows)
                self.assertEqual(media[owner],{owner+'0':'0.jpg'})
                self.assertEqual(accounts,{})
        finally:
            with m.dbconn() as db:
                db.execute('DELETE FROM jobs WHERE owner_id=?',(owner,))
                db.execute('DELETE FROM media WHERE owner_id=?',(owner,))
