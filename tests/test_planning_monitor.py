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
