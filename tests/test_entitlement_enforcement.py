import unittest
from unittest.mock import patch
from datetime import datetime, timedelta, timezone
from fastapi import HTTPException
from test_oauth_security import m
from app import entitlements
from app.v19_routes import create_v19_router

class EntitlementEnforcementTests(unittest.TestCase):
    def setUp(self):
        m.init_db()
        self.uid = 'access-' + m.uuid.uuid4().hex
        with m.dbconn() as db:
            db.execute('INSERT INTO users(id,email,display_name,password_hash,role,active,created_at) VALUES(?,?,?,?,?,?,?)', (self.uid,self.uid+'@example.invalid','Tester','unused','user',1,m.now()))
            raw=m._create_user_session(db,self.uid)
        self.user=m.current_user(None,'Bearer '+raw)
    def tearDown(self):
        with m.dbconn() as db:
            db.execute('DELETE FROM reviewer_access WHERE user_id=?',(self.uid,))
            db.execute('DELETE FROM user_sessions WHERE user_id=?',(self.uid,))
            db.execute('DELETE FROM users WHERE id=?',(self.uid,))
    def grant(self, hours):
        with m.dbconn() as db:
            db.execute('INSERT INTO reviewer_access(user_id,expires_at) VALUES(?,?)',(self.uid,(datetime.now(timezone.utc)+timedelta(hours=hours)).isoformat()))
    def test_no_subscription(self):
        for feature in ('core','advanced_video','camera_video'):
            with self.assertRaises(HTTPException) as ctx:
                entitlements.require(m.dbconn,self.user,feature)
            self.assertEqual(ctx.exception.status_code,403)
    def test_reviewer_active_then_revoked(self):
        self.grant(1)
        for feature in ('core','advanced_video','camera_video'):
            m.require_queued_access(self.user,feature)
        with m.dbconn() as db:
            db.execute('DELETE FROM reviewer_access WHERE user_id=?',(self.uid,))
        with self.assertRaises(HTTPException): m.require_queued_access(self.user,'core')
    def test_expired_reviewer(self):
        self.grant(-1)
        with self.assertRaises(HTTPException): m.require_core(self.user)
    def test_owner_key_rotation_queued(self):
        owner=m.current_user(m.ADMIN_TOKEN,None)
        m.require_queued_access(owner,'core')
        with patch.object(m,'ADMIN_TOKEN','changed-test-key'):
            with self.assertRaises(HTTPException): m.require_queued_access(owner,'core')
    def test_unknown_feature_and_core_prerequisite(self):
        self.grant(1)
        with self.assertRaises(HTTPException): entitlements.require(m.dbconn,self.user,'unknown')
        with patch.object(entitlements,'access',return_value={'features':['advanced_video']}):
            with self.assertRaises(HTTPException): entitlements.require(m.dbconn,self.user,'advanced_video')
    def test_router_missing_guard_fails_closed(self):
        with self.assertRaises(KeyError): create_v19_router({'current_user':m.current_user})
    def test_nonexistent_owner_session(self):
        from contextlib import contextmanager, closing
        import sqlite3
        @contextmanager
        def empty_db():
            with closing(sqlite3.connect(':memory:')) as db:
                db.execute('CREATE TABLE users(id TEXT,active INT)')
                db.execute('CREATE TABLE account_deletion_requests(user_id TEXT,prepared_at TEXT)')
                yield db
        with self.assertRaises(HTTPException):
            entitlements.require(empty_db,{'id':'owner','auth_type':'session'},'core')
    def test_http_write_routes_deny_without_access(self):
        from fastapi.testclient import TestClient
        # Issue a real session, not a dependency override.
        with m.dbconn() as db:
            raw=m._create_user_session(db,self.uid)
        client=TestClient(m.app)
        headers={'Authorization':'Bearer '+raw}
        for path,method in [('/api/jobs/run-now','POST'),('/api/media','POST'),('/api/oauth/tiktok/start','POST'),('/api/v19/tiktok/test-reachability','POST')]:
            with self.subTest(path=path):
                kwargs={'files':{'file':('test.png',b'not an image','image/png')}} if path=='/api/media' else {}
                self.assertEqual(client.request(method,path,headers=headers,**kwargs).status_code,403)
        # Read-only access to the customer's existing content and account survives.
        self.assertEqual(client.get('/api/media',headers=headers).status_code,200)
        self.assertEqual(client.get('/api/auth/entitlements',headers=headers).json()['features'],[])
        self.grant(1)
        self.assertEqual(client.post('/api/jobs/run-now',headers=headers).status_code,200)
