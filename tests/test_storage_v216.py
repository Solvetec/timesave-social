import os, sqlite3, tempfile, unittest
from contextlib import contextmanager
from unittest.mock import patch
from fastapi import FastAPI, HTTPException
from app.paypal_billing import install
from app.db import _translate_sql_for_postgres
import httpx

class StorageTest(unittest.TestCase):
    def test_owner_recovery_and_persistence(self):
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {'BILLING_ENABLED':'true','PAYPAL_MODE':'sandbox','PAYPAL_CLIENT_ID':'test','PAYPAL_CLIENT_SECRET':'test','PAYPAL_WEBHOOK_ID':'test','PAYPAL_RETURN_BASE':'https://example.com','PAYPAL_PLAN_STARTER':'P-TEST'}):
            @contextmanager
            def dbconn():
                db=sqlite3.connect(tmp+'/db'); db.row_factory=sqlite3.Row
                try:
                    with db: yield db
                finally: db.close()
            with dbconn() as db:
                db.executescript('CREATE TABLE billing_plan_changes(id TEXT,subscription_id TEXT,state TEXT); CREATE TABLE billing_checkout_guard(owner_id TEXT PRIMARY KEY, created_at TEXT); CREATE TABLE billing_subscriptions(id TEXT PRIMARY KEY, owner_id TEXT, provider TEXT, external_subscription_id TEXT, plan_code TEXT, status TEXT, current_period_end TEXT, updated_at TEXT, UNIQUE(provider,external_subscription_id));')
            def build():
                app=FastAPI(); install(app,lambda:{'id':'owner'},dbconn,[{'code':'starter','name':'Starter','monthly_eur':19.99}],storage_backend='postgres',storage_persistent=True); return app
            app=build(); route=next(r for r in app.routes if r.path=='/api/billing/paypal/recover-owner'); req=route.endpoint.__annotations__['req'](subscription_id='I-TEST')
            with self.assertRaises(HTTPException) as ctx: route.endpoint(req,{'id':'owner','auth_type':'session'})
            self.assertEqual(ctx.exception.status_code,403)
            with patch.object(httpx.Client,'post',return_value=httpx.Response(200,json={'access_token':'test'})),patch.object(httpx.Client,'request',return_value=httpx.Response(200,json={'id':'I-TEST','plan_id':'P-TEST','status':'ACTIVE'})):
                self.assertTrue(route.endpoint(req,{'id':'owner','auth_type':'admin_token'})['ok'])
                self.assertTrue(route.endpoint(req,{'id':'owner','auth_type':'admin_token'})['ok'])
            overview=next(r for r in build().routes if r.path=='/api/billing/overview').endpoint({'id':'owner','auth_type':'admin_token'})
            self.assertEqual(overview['subscription_status'],'ACTIVE'); self.assertTrue(overview['checkout_blocked']); self.assertTrue(overview['storage_persistent'])
            self.assertEqual(overview['active_count'],1)
    def test_translation(self):
        self.assertEqual(_translate_sql_for_postgres("SELECT * FROM t WHERE x IS ? AND y LIKE 'a%'"),"SELECT * FROM t WHERE x IS NOT DISTINCT FROM %s AND y LIKE 'a%%'")

class MediaPersistenceStatusTest(unittest.TestCase):
    def test_postgres_is_not_media_storage(self):
        from app import main
        with patch.object(main,'CLOUD_MODE',True), patch.object(main,'FREE_PREVIEW',True), patch.object(main,'DB_BACKEND','postgres'), patch.object(main,'_ts_env',return_value='1'):
            self.assertFalse(main.media_persistence_configured())
        with patch.object(main,'CLOUD_MODE',True), patch.object(main,'FREE_PREVIEW',False), patch.object(main,'_ts_env',return_value='1'):
            self.assertTrue(main.media_persistence_configured())

    def test_empty_files_and_owner_scope(self):
        from app import main
        from pathlib import Path
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); (root/'ok.mp4').write_bytes(b'123'); (root/'empty.mp4').touch(); (root/'folder.mp4').mkdir()
            db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
            db.executescript("CREATE TABLE media(owner_id TEXT,filename TEXT); CREATE TABLE drafts(owner_id TEXT); CREATE TABLE jobs(owner_id TEXT); INSERT INTO media VALUES ('alice','ok.mp4'),('alice','empty.mp4'),('alice','missing.mp4'),('alice','folder.mp4'),('bob','ok.mp4');")
            @contextmanager
            def conn(): yield db
            with patch.object(main,'dbconn',conn),patch.object(main,'MEDIA',root),patch.object(main,'CLOUD_MODE',True),patch.object(main,'FREE_PREVIEW',True),patch.object(main,'DB_BACKEND','postgres'):
                st=main.storage_status({'id':'alice'})
                self.assertEqual((st['media_count'],st['media_present'],st['missing_count'],st['media_bytes']),(4,1,3,3))
                self.assertFalse(st['persisted']); self.assertTrue(st['database_persistent_configured'])
            db.close()

class AccountSecurityTest(unittest.TestCase):
    def test_password_revokes_other_sessions_only(self):
        from app import main
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        db.executescript('CREATE TABLE users(id TEXT, password_hash TEXT, active INTEGER); CREATE TABLE user_sessions(user_id TEXT,token_hash TEXT); CREATE TABLE password_recovery(user_id TEXT);')
        db.execute('INSERT INTO users VALUES(?,?,1)',('alice',main._hash_password('old-password')))
        db.executemany('INSERT INTO user_sessions VALUES(?,?)',[('alice','current'),('alice','old'),('bob','other')]); db.commit()
        @contextmanager
        def conn():
            with db: yield db
        with patch.object(main,'dbconn',conn):
            req=main.ChangePasswordRequest(current_password='old-password',new_password='new-password')
            self.assertTrue(main.auth_change_password(req,{'id':'alice','auth_type':'session','token_hash':'current'})['ok'])
            self.assertEqual([tuple(r) for r in db.execute('SELECT * FROM user_sessions ORDER BY user_id')],[('alice','current'),('bob','other')])
            self.assertTrue(main._verify_password('new-password',db.execute('SELECT password_hash FROM users').fetchone()[0]))
            with self.assertRaises(HTTPException): main.auth_change_password(req,{'id':'alice','auth_type':'session','token_hash':'current'})
        db.close()

    def test_admin_cannot_demote_self_and_role_change_revokes_sessions(self):
        from app import main
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        db.executescript("CREATE TABLE users(id TEXT,role TEXT); CREATE TABLE user_sessions(user_id TEXT,token_hash TEXT); CREATE TABLE password_recovery(user_id TEXT); INSERT INTO users VALUES('alice','admin'),('bob','admin'); INSERT INTO user_sessions VALUES('alice','a'),('bob','b');")
        @contextmanager
        def conn():
            with db: yield db
        with patch.object(main,'dbconn',conn):
            req=main.AdminUpdateUser(role='user')
            with self.assertRaises(HTTPException): main.admin_update_user('alice',req,{'id':'alice'})
            with self.assertRaises(HTTPException): main.admin_update_user('bob',req,{'id':'alice'})
            self.assertTrue(main.admin_update_user('bob',req,{'id':'owner'})['ok'])
            self.assertEqual(db.execute('SELECT role FROM users WHERE id=?',('bob',)).fetchone()[0],'user')
            self.assertEqual([tuple(r) for r in db.execute('SELECT * FROM user_sessions')],[('alice','a')])
        db.close()

class BackupAccessTest(unittest.TestCase):
    def test_owner_only_backup_and_restore(self):
        from app import main
        self.assertEqual(main.require_backup_owner({'id':'owner','auth_type':'admin_token'})['id'],'owner')
        for user in [{'id':'alice','role':'admin','auth_type':'session'}, {'id':'owner','auth_type':'session'}, {'id':'bob','role':'user','auth_type':'session'}]:
            with self.assertRaises(HTTPException) as ctx:
                main.require_backup_owner(user)
            self.assertEqual(ctx.exception.status_code,403)
        for path in ['/api/storage/backup','/api/cloud/migrate']:
            route=next(r for r in main.app.routes if r.path==path)
            self.assertIn(main.require_backup_owner,[d.call for d in route.dependant.dependencies])

    def test_exclusive_backup_releases_lock_after_error(self):
        from app import main
        from pathlib import Path
        path=Path('unused.zip')
        with patch.object(main,'build_full_backup',side_effect=RuntimeError('test error')):
            with self.assertRaisesRegex(RuntimeError,'test error'): main._build_backup_exclusive(path)
        with patch.object(main,'build_full_backup',return_value=(path,0)) as build:
            with main._backup_lock:
                with self.assertRaisesRegex(RuntimeError,'bereits'): main._build_backup_exclusive(path)
                build.assert_not_called()
            self.assertEqual(main._build_backup_exclusive(path),(path,0))

class LoginRegistrationStabilityTest(unittest.TestCase):
    def test_login_rechecks_account_before_issuing_session(self):
        from app import main
        from fastapi import Response
        from unittest.mock import MagicMock
        db=MagicMock()
        row={'id':'alice','email':'alice@example.com','display_name':'Alice','active':1,'role':'user','password_hash':'old'}
        db.execute.side_effect=[MagicMock(fetchone=lambda:row),MagicMock(rowcount=0)]
        @contextmanager
        def conn(): yield db
        with patch.object(main,'dbconn',conn),patch.object(main,'_verify_password',return_value=True),patch.object(main,'_create_user_session') as create:
            with self.assertRaises(HTTPException) as ctx:
                main.auth_login(main.AuthLoginRequest(email=row['email'],password='old-password'),Response())
            self.assertEqual(ctx.exception.status_code,401)
            create.assert_not_called()
            self.assertIn('active=1 AND password_hash=? AND role=?',db.execute.call_args.args[0])

    def test_registration_rejects_blank_name_and_insert_conflict(self):
        from app import main
        from fastapi import Response
        from unittest.mock import MagicMock
        req=main.AuthRegisterRequest(email='alice@example.com',display_name='   ',password='password123')
        with self.assertRaises(HTTPException) as ctx: main.auth_register(req,Response())
        self.assertEqual(ctx.exception.status_code,400)
        db=MagicMock(); db.execute.side_effect=[MagicMock(fetchone=lambda:None),MagicMock(rowcount=0)]
        @contextmanager
        def conn(): yield db
        req.display_name='Alice'
        with patch.object(main,'dbconn',conn),patch.object(main,'_ts_env',return_value='true'),patch.object(main,'_create_user_session') as create:
            with self.assertRaises(HTTPException) as ctx: main.auth_register(req,Response())
            self.assertEqual(ctx.exception.status_code,409)
            create.assert_not_called()

    def test_unknown_and_disabled_login_verify_password(self):
        from app import main
        from fastapi import Response
        from unittest.mock import MagicMock
        for row in (None, {'active':0,'password_hash':'disabled'}):
            db=MagicMock(); db.execute.return_value.fetchone.return_value=row
            @contextmanager
            def conn(): yield db
            with patch.object(main,'dbconn',conn), patch.object(main,'_verify_password',return_value=True) as verify:
                with self.assertRaises(HTTPException) as ctx:
                    main.auth_login(main.AuthLoginRequest(email='alice@example.com',password='password123'),Response())
                self.assertEqual(ctx.exception.status_code,401)
                verify.assert_called_once()
                self.assertEqual(db.execute.call_count,1)

    def test_logout_revokes_only_own_sessions(self):
        from app import main
        from fastapi import Response, Request
        import hashlib
        db=sqlite3.connect(':memory:')
        db.execute('CREATE TABLE user_sessions(token_hash TEXT PRIMARY KEY,user_id TEXT)')
        cookie='remember'; cookie_hash=hashlib.sha256(cookie.encode()).hexdigest()
        db.executemany('INSERT INTO user_sessions VALUES(?,?)',[('current','alice'),(cookie_hash,'bob'),('other','alice')])
        @contextmanager
        def conn():
            with db: yield db
        req=Request({'type':'http','headers':[(b'cookie',b'sp_remember=remember')]})
        with patch.object(main,'dbconn',conn):
            self.assertTrue(main.auth_logout(Response(),req,{'id':'alice','auth_type':'session','token_hash':'current'})['ok'])
        self.assertEqual(set(db.execute('SELECT token_hash,user_id FROM user_sessions')), {(cookie_hash,'bob'),('other','alice')})
        db.close()

class AuthAttemptLimitTest(unittest.TestCase):
    def test_limit_expiry_and_separation(self):
        from app import main
        from fastapi import Request
        a=Request({'type':'http','client':('192.0.2.1',123)})
        b=Request({'type':'http','client':('192.0.2.2',123)})
        with patch.object(main,'_AUTH_LIMIT_BUCKETS',{}), patch.object(main.time,'monotonic',return_value=100) as clock:
            for _ in range(20): main._limit_login(a)
            with self.assertRaises(HTTPException) as ctx: main._limit_login(a)
            self.assertEqual(ctx.exception.status_code,429)
            self.assertGreaterEqual(int(ctx.exception.headers['Retry-After']),300)
            main._limit_login(b)
            for _ in range(8): main._limit_register(a)
            with self.assertRaises(HTTPException): main._limit_register(a)
            clock.return_value=401
            main._limit_login(a)
            main._limit_register(a)
            self.assertEqual(len(main._AUTH_LIMIT_BUCKETS),2)

    def test_bounded_buckets_and_route_dependencies(self):
        from app import main
        from fastapi import Request
        a=Request({'type':'http','client':('192.0.2.1',1)})
        b=Request({'type':'http','client':('192.0.2.2',1)})
        with patch.object(main,'_AUTH_LIMIT_BUCKETS',{}), patch.object(main,'_AUTH_LIMIT_MAX_BUCKETS',1):
            main._limit_login(a)
            with self.assertRaises(HTTPException): main._limit_login(b)
            main._limit_login(a)
            self.assertEqual(len(main._AUTH_LIMIT_BUCKETS),1)
        for name,dep in [('login',main._limit_login),('register',main._limit_register)]:
            route=next(r for r in main.app.routes if r.path=='/api/auth/'+name)
            self.assertIn(dep,[d.call for d in route.dependant.dependencies])

class PasswordRecoveryTest(unittest.TestCase):
    def setUp(self):
        from app import main
        self.main=main
        self.db=sqlite3.connect(':memory:'); self.db.row_factory=sqlite3.Row
        self.addCleanup(self.db.close)
        self.db.executescript('''CREATE TABLE users(id TEXT PRIMARY KEY,email TEXT,role TEXT,active INTEGER,password_hash TEXT);
        CREATE TABLE user_sessions(user_id TEXT,token_hash TEXT);
        CREATE TABLE password_recovery(user_id TEXT PRIMARY KEY,code_hash TEXT UNIQUE,expires_at TEXT);''')
        for uid,role in [('alice','user'),('bob','user'),('owner','admin')]:
            self.db.execute('INSERT INTO users VALUES(?,?,?,?,?)',(uid,uid+'@test.de',role,1,main._hash_password('old-password')))
            self.db.execute('INSERT INTO user_sessions VALUES(?,?)',(uid,uid+'-session'))
        self.db.commit()
        @contextmanager
        def conn():
            with self.db: yield self.db
        p=patch.object(main,'dbconn',conn); p.start(); self.addCleanup(p.stop)
    def issue(self,uid='alice',admin='owner'):
        from fastapi import Response
        response=Response(); result=self.main.admin_recovery_code(uid,response,{'id':admin})
        self.assertEqual(response.headers['cache-control'],'no-store'); return result['code']
    def redeem(self,code,email='alice@test.de'):
        from fastapi import Response
        return self.main.auth_recover(self.main.PasswordRecoveryRequest(email=email,code=code,new_password='new-password'),Response())
    def test_hash_single_use_and_session_scope(self):
        code=self.issue(); stored=self.db.execute('SELECT code_hash FROM password_recovery').fetchone()[0]
        self.assertNotEqual(stored,code); self.assertEqual(len(stored),64)
        with self.assertRaises(HTTPException): self.redeem(code,'bob@test.de')
        self.assertTrue(self.redeem(code)['ok'])
        with self.assertRaises(HTTPException): self.redeem(code)
        self.assertTrue(self.main._verify_password('new-password',self.db.execute("SELECT password_hash FROM users WHERE id='alice'").fetchone()[0]))
        self.assertEqual([r[0] for r in self.db.execute('SELECT user_id FROM user_sessions ORDER BY user_id')],['bob','owner'])
    def test_expiry_replacement_and_owner_scope(self):
        with self.assertRaises(HTTPException): self.issue(admin='bob')
        with self.assertRaises(HTTPException): self.issue(uid='owner')
        old=self.issue(); new=self.issue()
        with self.assertRaises(HTTPException): self.redeem(old)
        self.db.execute("UPDATE password_recovery SET expires_at='2000-01-01'"); self.db.commit()
        with self.assertRaises(HTTPException): self.redeem(new)
        self.assertTrue(self.redeem(self.issue())['ok'])
    def test_deactivation_invalidates_code(self):
        code=self.issue()
        self.main.admin_update_user('alice',self.main.AdminUpdateUser(active=False),{'id':'owner'})
        self.main.admin_update_user('alice',self.main.AdminUpdateUser(active=True),{'id':'owner'})
        with self.assertRaises(HTTPException): self.redeem(code)
