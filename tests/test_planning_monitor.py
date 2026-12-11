import unittest
from app.planning_monitor import PlanningMonitor
from test_oauth_security import m

class PlanningMonitorTests(unittest.TestCase):
    def test_batch_and_owner_scope_no_job_mutation(self):
        m.init_db()
        ids = ['monitor-'+m.uuid.uuid4().hex for _ in range(2)]
        with m.dbconn() as db:
            for ident in ids:
                db.execute('INSERT INTO jobs(id,media_id,platform,due_at,status,created_at,owner_id) VALUES(?,?,?,?,?,?,?)',(ident,ident,'instagram',m.now(),'scheduled',m.now(),'monitor-owner'))
        try:
            monitor=PlanningMonitor()
            while monitor.scan(m.dbconn,lambda _:False,m._parse_utc,lambda:None,m.now,batch_size=1):
                pass
            result=monitor.snapshot()
            self.assertGreaterEqual(result['checked'],2)
            self.assertGreaterEqual(result['warned'],2)
            with m.dbconn() as db:
                for ident in ids:
                    self.assertEqual(db.execute('SELECT status FROM jobs WHERE id=?',(ident,)).fetchone()['status'],'scheduled')
        finally:
            with m.dbconn() as db:
                for ident in ids: db.execute('DELETE FROM jobs WHERE id=?',(ident,))
    def test_no_snapshot_before_complete(self):
        self.assertIsNone(PlanningMonitor().snapshot())

    def test_batch_reads_shared_references_once_and_keeps_owner_scope(self):
        import sqlite3
        from contextlib import contextmanager
        from datetime import datetime
        db=sqlite3.connect(':memory:')
        self.addCleanup(db.close)
        db.row_factory=sqlite3.Row
        db.executescript('''
            CREATE TABLE media(id TEXT, owner_id TEXT, filename TEXT);
            CREATE TABLE connections(id TEXT, owner_id TEXT, provider TEXT, status TEXT, expires_at TEXT, refresh_enc TEXT);
            CREATE TABLE jobs(id TEXT,owner_id TEXT,media_id TEXT,connection_id TEXT,platform TEXT,format TEXT,status TEXT,due_at TEXT,tiktok_photo_ids TEXT,tiktok_approved INTEGER,preflight_warnings TEXT,preflight_checked_at TEXT);
            INSERT INTO media VALUES ('shared','a','a.jpg'),('foreign','b','b.jpg');
            INSERT INTO connections VALUES ('c','a','instagram','connected',NULL,'');
        ''')
        for i in range(90):
            db.execute("INSERT INTO jobs VALUES (?,?,?,?,?,?,?,?,?,?,NULL,NULL)", (f'a{i:03}', 'a','shared','c','instagram','post','scheduled','2027-01-01','[]',1))
        db.execute("INSERT INTO jobs VALUES ('z','a','foreign','c','instagram','post','scheduled','2027-01-01','[]',1,NULL,NULL)")
        @contextmanager
        def connect():
            with db:
                yield db
        reads=[]
        db.set_trace_callback(lambda sql: reads.append(sql) if sql.startswith('SELECT') else None)
        file_checks=[]
        monitor=PlanningMonitor()
        self.assertFalse(monitor.scan(connect,lambda path: file_checks.append(path) or True,lambda v: datetime.fromisoformat(v) if v else None,lambda:None,lambda:'now'))
        self.assertEqual(len(reads),3)
        self.assertEqual(file_checks,['a.jpg'])
        self.assertEqual(monitor.snapshot()['warned'],1)
        self.assertIn('Originaldatei',db.execute("SELECT preflight_warnings FROM jobs WHERE id='z'").fetchone()[0])
        # A new pass must not reuse stale file checks.
        monitor.scan(connect,lambda path:False,lambda v: datetime.fromisoformat(v) if v else None,lambda:None,lambda:'later')
        self.assertEqual(monitor.snapshot()['warned'],91)

    def test_reference_batch_parameter_bound(self):
        from app.planning_monitor import _load_references
        class DB:
            def __init__(self): self.calls=[]
            def execute(self,sql,args):
                self.calls.append(args)
                return []
        db=DB()
        self.assertEqual(list(_load_references(db,'SELECT id FROM media','owner',set(map(str,range(401))))),[])
        self.assertEqual([len(x) for x in db.calls],[201,201,2])
        self.assertTrue(all(x[0]=='owner' for x in db.calls))
