import unittest
from test_oauth_security import m

class DispatchRecoveryTests(unittest.TestCase):
    def setUp(self):
        m.init_db()
        self.ids = []
    def tearDown(self):
        with m.dbconn() as db:
            for ident in self.ids:
                db.execute('DELETE FROM jobs WHERE id=?',(ident,))
    def job(self, status='scheduled'):
        ident=m.uuid.uuid4().hex
        self.ids.append(ident)
        with m.dbconn() as db:
            db.execute('INSERT INTO jobs(id,media_id,platform,due_at,status,created_at,owner_id) VALUES(?,?,?,?,?,?,?)',(ident,ident,'instagram',m.now(),status,m.now(),'recovery-test'))
        return ident
    def claim(self, ident, token):
        with m.dbconn() as db:
            row=db.execute('SELECT * FROM jobs WHERE id=?',(ident,)).fetchone()
            return m._claim_due_job(db,row,m.now(),token).rowcount
    def row(self, ident):
        with m.dbconn() as db:
            return dict(db.execute('SELECT * FROM jobs WHERE id=?',(ident,)).fetchone())
    def recover(self):
        with m.dbconn() as db:
            m._recover_interrupted_jobs(db)
    def test_pre_dispatch_recovers_schedule(self):
        ident=self.job(); before=self.row(ident)
        self.assertEqual(self.claim(ident,'old'),1)
        self.recover(); after=self.row(ident)
        self.assertEqual(after['status'],'scheduled')
        self.assertIsNone(after['dispatch_claim'])
        for field in ('due_at','owner_id','retry_attempts','retry_at'):
            self.assertEqual(before[field],after[field])
    def test_old_worker_cannot_dispatch_new_claim(self):
        ident=self.job(); self.claim(ident,'old'); self.recover(); self.claim(ident,'new')
        with m.dbconn() as db:
            self.assertEqual(m._begin_dispatch(db,ident,'old'),0)
            self.assertEqual(m._begin_dispatch(db,ident,'new'),1)
            self.assertEqual(m._begin_dispatch(db,ident,'new'),0)
        self.recover(); self.assertEqual(self.row(ident)['status'],'needs_review')
    def test_legacy_and_confirmation(self):
        legacy=self.job('processing'); pending=self.job('awaiting_confirmation'); done=self.job('published')
        self.recover()
        self.assertEqual(self.row(legacy)['status'],'needs_review')
        self.assertEqual(self.row(pending)['status'],'awaiting_confirmation')
        self.assertEqual(self.row(done)['status'],'published')

class ParallelDispatchTests(unittest.IsolatedAsyncioTestCase):
    async def test_slow_instagram_does_not_block_tiktok(self):
        import asyncio
        from unittest.mock import patch
        m.init_db()
        ids = {platform: m.uuid.uuid4().hex for platform in ('instagram','tiktok','youtube')}
        with m.dbconn() as db:
            for platform, ident in ids.items():
                db.execute('INSERT INTO jobs(id,media_id,platform,due_at,status,created_at,owner_id) VALUES(?,?,?,?,?,?,?)', (ident,ident,platform,m.now(),'scheduled',m.now(),'parallel-test'))
        entered=asyncio.Event(); release=asyncio.Event(); tiktok_done=asyncio.Event()
        active=0; peak=0
        async def send(job, media):
            nonlocal active,peak
            active+=1; peak=max(peak,active)
            try:
                if job['platform']=='instagram':
                    entered.set(); await release.wait()
                elif job['platform']=='tiktok':
                    await entered.wait(); tiktok_done.set()
                return 'ok'
            finally:
                active-=1
        try:
            with patch.object(m,'CLOUD_MODE',False), patch.object(m,'_PROCESS_DUE_LOCK',asyncio.Lock()), patch.object(m,'media_row',return_value={}), patch.object(m,'dispatch',side_effect=send):
                task=asyncio.create_task(m.process_due())
                try:
                    await asyncio.wait_for(tiktok_done.wait(),2)
                    self.assertFalse(task.done())
                finally:
                    release.set(); await asyncio.wait_for(task,2)
            self.assertEqual(peak,2)
            with m.dbconn() as db:
                for ident in ids.values():
                    self.assertEqual(db.execute('SELECT status FROM jobs WHERE id=?',(ident,)).fetchone()['status'],'published')
        finally:
            with m.dbconn() as db:
                for ident in ids.values(): db.execute('DELETE FROM jobs WHERE id=?',(ident,))
