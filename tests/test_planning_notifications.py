import unittest
from test_oauth_security import m
from app.planning_notifications import list_notices, store_warnings
from app.planning_monitor import PlanningMonitor

class NoticeTests(unittest.TestCase):
    def test_persistence_scope_resolution(self):
        m.init_db()
        ident='notice-'+m.uuid.uuid4().hex; owner=ident+'-owner'; due=m.now()
        with m.dbconn() as db:
            db.execute('INSERT INTO jobs(id,media_id,platform,due_at,status,created_at,owner_id) VALUES(?,?,?,?,?,?,?)',(ident,ident,'instagram',due,'scheduled',due,owner))
        try:
            monitor=PlanningMonitor()
            while monitor.scan(m.dbconn,lambda _:False,m._parse_utc,lambda:None,m.now): pass
            with m.dbconn() as db:
                self.assertEqual(len(list_notices(db,owner)['items']),1)
                self.assertFalse(list_notices(db,owner+'other')['items'])
                store_warnings(db,dict(db.execute('SELECT * FROM jobs WHERE id=?',(ident,)).fetchone()),[],m.now())
                self.assertFalse(list_notices(db,owner)['items'])
                db.execute("UPDATE jobs SET status='needs_review' WHERE id=?",(ident,))
                self.assertEqual(list_notices(db,owner)['items'][0]['status'],'needs_review')
                db.execute("UPDATE jobs SET status='cancelled' WHERE id=?",(ident,))
                self.assertFalse(list_notices(db,owner)['items'])
        finally:
            with m.dbconn() as db: db.execute('DELETE FROM jobs WHERE id=?',(ident,))
