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
    def test_story_predecessor_legacy_and_conflicting_same_time(self):
        from unittest.mock import patch
        first, duplicate, second = [self.job() for _ in range(3)]
        with m.dbconn() as db:
            for ident, position, status in ((first,None,'published'),(duplicate,1,'needs_review'),(second,2,'scheduled')):
                db.execute("UPDATE jobs SET series_id=?,position=?,status=?,due_at=? WHERE id=?",(second,position,status,'2026-01-01T00:00:00+00:00',ident))
            job=db.execute('SELECT * FROM jobs WHERE id=?',(second,)).fetchone()
            self.assertEqual(m.previous_story_status(db,job)['id'],duplicate)
        with patch.object(m,'_planning_file_ready',return_value=True):
            items=m.list_jobs({'id':'recovery-test'})
        self.assertEqual(next(x for x in items if x['id']==second)['waiting_for'],1)
        with m.dbconn() as db:
            db.execute('DELETE FROM jobs WHERE id=?',(duplicate,))
            self.assertEqual(m.previous_story_status(db,job)['id'],first)
            db.execute("UPDATE jobs SET status='needs_review' WHERE id=?",(first,))
            self.assertEqual(m.previous_story_status(db,job)['status'],'needs_review')
        with patch.object(m,'_planning_file_ready',return_value=True):
            items=m.list_jobs({'id':'recovery-test'})
        self.assertEqual(next(x for x in items if x['id']==second)['waiting_for'],1)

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

class LongRangeSchedulerTests(unittest.IsolatedAsyncioTestCase):
    async def test_month_queue_pagination_retry_and_restart(self):
        from datetime import datetime, timedelta, timezone
        from collections import Counter
        from unittest.mock import patch
        m.init_db()
        base=datetime(2026,12,11,6,tzinfo=timezone.utc)
        clock=[base]
        owner='month-'+m.uuid.uuid4().hex
        ids=[]; future=[]; seen=Counter()
        with m.dbconn() as db:
            for i in range(250):
                ident=f'{owner}-{i:03}'
                ids.append(ident)
                due=base if i<220 else base+timedelta(days=i-219)
                if i>=220: future.append(ident)
                platform='instagram' if i<210 else 'tiktok'
                db.execute('INSERT INTO jobs(id,media_id,platform,due_at,status,created_at,owner_id,position) VALUES(?,?,?,?,?,?,?,?)', (ident,ident,platform,due.isoformat(),'scheduled',base.isoformat(),owner,None if i%2==0 else 1))
        async def send(job, media):
            ident=job['id']; seen[ident]+=1
            if ident==ids[0] and seen[ident]==1:
                raise m.SafePublicationRetry('temporary')
            return 'ok'
        def states():
            with m.dbconn() as db:
                return {r['id']:r['status'] for r in db.execute('SELECT id,status FROM jobs WHERE owner_id=?',(owner,))}
        try:
            with patch.object(m,'CLOUD_MODE',False), patch.object(m,'now',side_effect=lambda:clock[0].isoformat()), patch.object(m,'retry_time',side_effect=lambda attempts:(clock[0]+timedelta(minutes=1)).isoformat()), patch.object(m,'media_row',return_value={}), patch.object(m,'dispatch',side_effect=send):
                self.assertEqual(len([i for i in m._due_job_ids(base.isoformat(),'instagram') if i in ids]),210)
                for _ in range(3):
                    await m._process_due_unlocked('instagram')
                await m._process_due_unlocked('tiktok')
                self.assertEqual(len(seen),220)
                self.assertEqual(states()[ids[0]],'scheduled')
                self.assertTrue(all(states()[i]=='scheduled' for i in future))
                await m._process_due_unlocked('instagram')
                self.assertEqual(seen[ids[0]],1)
                # Simulate restart before retry; retain the persisted retry deadline.
                with m.dbconn() as db: m._recover_interrupted_jobs(db)
                clock[0]+=timedelta(minutes=1)
                await m._process_due_unlocked('instagram')
                self.assertEqual(seen[ids[0]],2)
                for day in range(1,31):
                    clock[0]=base+timedelta(days=day)
                    await m._process_due_unlocked('tiktok')
                    self.assertEqual(states()[future[day-1]],'published')
                    if day<30: self.assertEqual(states()[future[day]],'scheduled')
                self.assertTrue(all(v=='published' for v in states().values()))
                self.assertEqual(sum(seen.values()),251)
        finally:
            with m.dbconn() as db: db.execute('DELETE FROM jobs WHERE owner_id=?',(owner,))

class PublicationGroupTests(unittest.TestCase):
    def test_due_groups_partition_jobs(self):
        m.init_db()
        platforms = ('telegram','telegram_story','instagram','tiktok','youtube','facebook','threads','linkedin')
        ids = {p: m.uuid.uuid4().hex for p in platforms}
        try:
            with m.dbconn() as db:
                for p, ident in ids.items():
                    db.execute('INSERT INTO jobs(id,media_id,platform,due_at,status,created_at,owner_id) VALUES(?,?,?,?,?,?,?)', (ident,ident,p,m.now(),'scheduled',m.now(),'partition-test'))
            for group in m._PUBLICATION_GROUPS:
                actual = set(m._due_job_ids(m.now(),group)) & set(ids.values())
                expected = {ident for p,ident in ids.items() if m._publication_group(p)==group}
                self.assertEqual(actual, expected)
            self.assertEqual(set(m._due_job_ids(m.now())) & set(ids.values()),set(ids.values()))
        finally:
            with m.dbconn() as db:
                for ident in ids.values(): db.execute('DELETE FROM jobs WHERE id=?',(ident,))

class LocalDispatchFailureTests(unittest.IsolatedAsyncioTestCase):
    async def test_local_failure_recovers_only_own_claim(self):
        from unittest.mock import patch
        from contextlib import contextmanager
        m.init_db()
        for sent in (False, True):
            with self.subTest(sent=sent):
                ident, other = (m.uuid.uuid4().hex for _ in range(2))
                original = m.dbconn
                with original() as db:
                    for key in (ident, other):
                        db.execute('INSERT INTO jobs(id,media_id,platform,due_at,status,created_at,owner_id) VALUES(?,?,?,?,?,?,?)',(key,key,'instagram',m.now(),'scheduled',m.now(),'local-failure'))
                    db.execute("UPDATE jobs SET status='processing',dispatch_claim='sent:other' WHERE id=?",(other,))
                class FailFinal:
                    def __init__(self, db): self.db = db
                    def execute(self, sql, args=()):
                        if sent and sql.startswith('UPDATE jobs SET status=?,result=?,published_at='):
                            raise RuntimeError('simulated final write failure')
                        return self.db.execute(sql,args)
                @contextmanager
                def wrapped():
                    with original() as db: yield FailFinal(db)
                try:
                    with patch.object(m,'CLOUD_MODE',False), patch.object(m,'dbconn',wrapped), patch.object(m,'_due_job_ids',return_value=[ident]), patch.object(m,'media_row',return_value={}), patch.object(m,'dispatch',return_value='ok') as dispatch, patch.object(m,'_publish_progress',side_effect=None if sent else RuntimeError('simulated local failure')):
                        with self.assertRaises(RuntimeError): await m._process_due_unlocked('instagram')
                        self.assertEqual(dispatch.await_count,int(sent))
                    with original() as db:
                        row=db.execute('SELECT status,dispatch_claim FROM jobs WHERE id=?',(ident,)).fetchone()
                        self.assertEqual(row['status'],'needs_review' if sent else 'scheduled')
                        self.assertIsNone(row['dispatch_claim'])
                        row=db.execute('SELECT status,dispatch_claim FROM jobs WHERE id=?',(other,)).fetchone()
                        self.assertEqual((row['status'],row['dispatch_claim']),('processing','sent:other'))
                finally:
                    with original() as db:
                        for key in (ident,other): db.execute('DELETE FROM jobs WHERE id=?',(key,))

class FairCustomerDispatchTests(unittest.IsolatedAsyncioTestCase):
    async def test_customer_turns_across_old_page_boundary(self):
        from unittest.mock import patch
        from collections import Counter
        m.init_db()
        prefix = 'fair-' + m.uuid.uuid4().hex
        heavy, light = prefix+'-a', prefix+'-b'
        due = '2020-01-01T00:00:00+00:00'
        later = '2020-01-02T00:00:00+00:00'
        seen = []
        async def send(job, media):
            seen.append(job['id'])
            return 'ok'
        try:
            with m.dbconn() as db:
                for owner, count, date in ((heavy, 130, due), (light, 3, later)):
                    for i in range(count):
                        ident = f'{owner}-{i:03}'
                        db.execute('INSERT INTO jobs(id,media_id,platform,due_at,status,created_at,owner_id) VALUES(?,?,?,?,?,?,?)', (ident,ident,'youtube',date,'scheduled',date,owner))
                db.execute('UPDATE jobs SET retry_at=? WHERE id=?', ('2099-01-01T00:00:00+00:00',light+'-002'))
            with patch.object(m,'CLOUD_MODE',False), patch.object(m,'media_row',return_value={}), patch.object(m,'dispatch',side_effect=send):
                await m._process_due_unlocked('youtube')
                own = [i for i in seen if i.startswith(prefix)]
                self.assertEqual(own[:4],[heavy+'-000',light+'-000',heavy+'-001',light+'-001'])
                await m._process_due_unlocked('youtube')
            own = [i for i in seen if i.startswith(prefix)]
            self.assertEqual(len(own),132)
            self.assertTrue(all(n==1 for n in Counter(own).values()))
            self.assertEqual([i for i in own if i.startswith(heavy)], [f'{heavy}-{i:03}' for i in range(130)])
            with m.dbconn() as db:
                self.assertEqual(db.execute('SELECT status FROM jobs WHERE id=?',(light+'-002',)).fetchone()['status'],'scheduled')
        finally:
            with m.dbconn() as db:
                db.execute('DELETE FROM jobs WHERE owner_id IN (?,?)',(heavy,light))

class SameProviderWorkersTests(unittest.IsolatedAsyncioTestCase):
    async def test_parallel_customers_serial_owner_and_shared_budget(self):
        import asyncio
        from collections import Counter
        from unittest.mock import patch
        from app.resource_limits import AdaptivePublicationSlots
        m.init_db()
        prefix = 'workers-' + m.uuid.uuid4().hex
        owners = [prefix+'-a', prefix+'-b']
        due = '2020-01-01T00:00:00+00:00'
        active = set()
        seen = []
        overlap = asyncio.Event()
        release = asyncio.Event()
        slots = AdaptivePublicationSlots(lambda: 2)
        async def send(job, media):
            owner = job['owner_id']
            self.assertNotIn(owner, active)
            active.add(owner)
            seen.append(job['id'])
            try:
                if len(active) == 2:
                    overlap.set()
                if len(seen) <= 2:
                    await release.wait()
                return 'ok'
            finally:
                active.remove(owner)
        try:
            with m.dbconn() as db:
                for owner in owners:
                    for i in range(55):
                        ident = f'{owner}-{i:03}'
                        db.execute('INSERT INTO jobs(id,media_id,platform,due_at,status,created_at,owner_id) VALUES(?,?,?,?,?,?,?)', (ident,ident,'youtube',due,'scheduled',due,owner))
            with patch.object(m,'CLOUD_MODE',False), patch.object(m,'media_row',return_value={}), patch.object(m,'dispatch',side_effect=send):
                task = asyncio.create_task(m._process_due_unlocked('youtube',slots))
                try:
                    await asyncio.wait_for(overlap.wait(),2)
                    self.assertEqual(slots.active,2)
                finally:
                    release.set()
                    await asyncio.wait_for(task,5)
                self.assertEqual(len(seen),100)
                await m._process_due_unlocked('youtube',slots)
            self.assertEqual(len(seen),110)
            self.assertTrue(all(n==1 for n in Counter(seen).values()))
            self.assertEqual(slots.active,0)
            for owner in owners:
                self.assertEqual([i for i in seen if i.startswith(owner)],[f'{owner}-{i:03}' for i in range(55)])
            with m.dbconn() as db:
                self.assertEqual(db.execute("SELECT COUNT(*) AS n FROM jobs WHERE owner_id IN (?,?) AND status='published'",owners).fetchone()['n'],110)
        finally:
            with m.dbconn() as db:
                db.execute('DELETE FROM jobs WHERE owner_id IN (?,?)',owners)
