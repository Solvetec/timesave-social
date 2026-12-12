"""Local SQLite regression tests; never use deployment credentials or database."""
import os
import tempfile
import unittest
import logging
from datetime import datetime, timedelta, timezone

# Isolate before importing the application.
_tmp = tempfile.TemporaryDirectory()
os.environ.update(DATABASE_URL='', TIMESAVE_DATA_DIR=_tmp.name,
                  ADMIN_TOKEN='local-test-only-secret', TIMESAVE_CLOUD_MODE='false',
                  BILLING_ENABLED='false')
from app import main as m
from fastapi import HTTPException

class OAuthSecurityTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        m.init_db()
        m.init_db()

    def setUp(self):
        self.uid = 'test-' + m.uuid.uuid4().hex
        end = (datetime.now(timezone.utc)+timedelta(hours=1)).isoformat()
        with m.dbconn() as db:
            db.execute('INSERT INTO users(id,email,display_name,password_hash,role,active,created_at) VALUES(?,?,?,?,?,?,?)', (self.uid,self.uid+'@example.invalid','Tester','unused','user',1,m.now()))
            db.execute('INSERT INTO reviewer_access(user_id,expires_at) VALUES(?,?)',(self.uid,end))
            raw = m._create_user_session(db,self.uid)
        self.user = m.current_user(None,'Bearer '+raw)

    def test_customer_isolation_http(self):
        from fastapi.testclient import TestClient
        from unittest.mock import patch
        other = 'other-' + self.uid
        mid, own_mid, jid, did, cid, own_cid = [m.uuid.uuid4().hex for _ in range(6)]
        due = (datetime.now(timezone.utc)+timedelta(days=2)).isoformat()
        with m.dbconn() as db:
            token = m._create_user_session(db, self.uid)
            db.execute('INSERT INTO users(id,email,display_name,password_hash,role,active,created_at) VALUES(?,?,?,?,?,?,?)', (other,other+'@example.invalid','Other','unused','user',1,m.now()))
            for ident, owner in ((mid,other),(own_mid,self.uid)):
                db.execute('INSERT INTO media(id,filename,original_name,mime,created_at,owner_id) VALUES(?,?,?,?,?,?)',(ident,ident+'.mp4','private.mp4','video/mp4',m.now(),owner))
            for ident, owner in ((cid,other),(own_cid,self.uid)):
                db.execute('INSERT INTO connections(id,provider,label,external_id,access_enc,status,checked_at,owner_id) VALUES(?,?,?,?,?,?,?,?)',(ident,'youtube','Private channel',ident,'secret-test-token','connected',m.now(),owner))
            db.execute('INSERT INTO jobs(id,media_id,platform,due_at,status,created_at,owner_id,format) VALUES(?,?,?,?,?,?,?,?)',(jid,mid,'youtube',due,'scheduled',m.now(),other,'video'))
            m.save_draft_row(db,did,'Private draft',{'default_video':mid},other)
        client = TestClient(m.app, headers={'Authorization':'Bearer '+token})
        draft = {'title':'Test','payload':{'targets':[{'provider':'youtube','format':'video','connectionId':own_cid}]}}
        for method,path,body,status in [
            ('GET',f'/api/media/{mid}',None,404),
            ('GET',f'/api/media/{mid}/download',None,404),
            ('POST',f'/api/media/{mid}/preview-ticket',None,404),
            ('PATCH',f'/api/media/{mid}',{'name':'changed.mp4'},404),
            ('DELETE',f'/api/media/{mid}',None,404),
            ('GET',f'/api/drafts/{did}',None,404),
            ('PUT',f'/api/drafts/{did}',draft,404),
            ('DELETE',f'/api/drafts/{did}',None,404),
            ('PATCH',f'/api/jobs/{jid}',{'media_id':own_mid,'due_at':due,'format':'video'},404),
            ('POST',f'/api/jobs/{jid}/cancel',None,409),
            ('POST',f'/api/jobs/{jid}/retry',None,409),
            ('DELETE',f'/api/jobs/{jid}',None,409),
            ('DELETE',f'/api/connections/{cid}',None,404),
        ]:
            with self.subTest(method=method,path=path), patch.object(m,'remote_revoke_account') as revoke:
                response=client.request(method,path,**({'json':body} if body is not None else {}))
                self.assertEqual(response.status_code,status,response.text)
                revoke.assert_not_called()
        for ref in (cid, 'missing-account', ['bad']):
            draft['payload']['targets'][0]['connectionId']=ref
            self.assertEqual(client.post('/api/drafts',json=draft).status_code,400)
        draft['payload']['targets'][0]['connectionId']=own_cid
        self.assertEqual(client.post('/api/drafts',json=draft).status_code,200)
        draft['payload']['default_video']=mid
        self.assertEqual(client.post('/api/drafts',json=draft).status_code,409)
        for path, ident in (('/api/media',mid),('/api/drafts',did),('/api/jobs',jid),('/api/connections',cid)):
            response=client.get(path)
            self.assertEqual(response.status_code,200,response.text)
            self.assertNotIn(ident,response.text)
            self.assertNotIn('secret-test-token',response.text)
        with m.dbconn() as db:
            self.assertEqual(db.execute('SELECT status FROM jobs WHERE id=?',(jid,)).fetchone()['status'],'scheduled')
            self.assertEqual(db.execute('SELECT original_name FROM media WHERE id=?',(mid,)).fetchone()['original_name'],'private.mp4')
            self.assertEqual(db.execute('SELECT title FROM drafts WHERE id=?',(did,)).fetchone()['title'],'Private draft')
            self.assertIsNotNone(db.execute('SELECT id FROM connections WHERE id=?',(cid,)).fetchone())

    def test_platform_multipart_worker(self):
        import asyncio, threading
        from unittest.mock import patch
        path = m.MEDIA / (self.uid + '.mp4')
        path.write_bytes(b'local-test-media')
        main_thread = threading.get_ident()
        seen = []
        real_client = m.httpx.Client
        def respond(request):
            seen.append((threading.get_ident(), request.url.host, request.read(), request.headers))
            return m.httpx.Response(200, json={'ok': True, 'result': {'message_id': 7}, 'id': 'fb7'})
        def client(**kwargs):
            self.assertFalse(kwargs['follow_redirects'])
            return real_client(transport=m.httpx.MockTransport(respond), **kwargs)
        job = {'format':'post', 'caption':'Test caption'}
        acc = {'access_enc':'test', 'external_id':'123'}
        media = {'mime':'video/mp4', 'filename':path.name, 'original_name':'test.mp4'}
        try:
            with patch.object(m.httpx,'Client',side_effect=client), patch.object(m,'decrypt',return_value='local-token'), patch.object(m,'telegram_ready_video',return_value=path):
                self.assertIn('#7', asyncio.run(m.publish_telegram(job,media,acc)))
                self.assertEqual(asyncio.run(m.publish_facebook_video(job,media,acc))['publish_id'],'fb7')
            self.assertEqual([x[1] for x in seen], ['api.telegram.org','graph-video.facebook.com'])
            for thread, host, body, headers in seen:
                self.assertNotEqual(thread, main_thread)
                self.assertIn(b'local-test-media',body)
                self.assertIn(b'Test caption',body)
                self.assertEqual(int(headers['content-length']),len(body))
            self.assertIn(b'name="video"',seen[0][2])
            self.assertIn(b'name="source"',seen[1][2])
            self.assertEqual(seen[1][3]['authorization'],'Bearer local-token')
        finally:
            path.unlink(missing_ok=True)

    @unittest.skipUnless(m.shutil.which('ffmpeg') and m.shutil.which('ffprobe'), 'FFmpeg required')
    def test_studio_audio_detection_ignores_metadata(self):
        import asyncio, subprocess
        from unittest.mock import patch
        source_id = m.uuid.uuid4().hex
        source = m.MEDIA / (source_id + '.mp4')
        exe = m.shutil.which('ffmpeg')
        subprocess.run([exe,'-v','error','-y','-f','lavfi','-i','color=size=160x90:rate=25',
                        '-t','1.5','-metadata','comment=Stream #0:1: Audio: fake',
                        '-c:v','libx264','-threads','1',str(source)],check=True,timeout=30)
        self.assertFalse(m._studio_has_audio(source,exe))
        with patch.object(m.shutil,'which',return_value=None):
            self.assertFalse(m._studio_has_audio(source,exe))
        with m.dbconn() as db:
            db.execute('INSERT INTO media(id,filename,original_name,mime,created_at,owner_id) VALUES(?,?,?,?,?,?)',
                       (source_id,source.name,'silent.mp4','video/mp4',m.now(),self.uid))
        req = m.VideoStudioRequest(media_id=source_id,format='landscape')
        with patch.object(m,'_find_ffmpeg',return_value=exe):
            result = asyncio.run(m._render_video_studio(req,self.user,lambda *args: None))
        output = m.MEDIA / (result['id']+'.mp4')
        self.assertFalse(m._studio_has_audio(output,exe))
        with patch.object(m,'telegram_story_probe',return_value={}):
            with self.assertRaises(HTTPException):
                m._studio_has_audio(source,exe)

    def test_image_import_decodes_pixels_and_preserves_transparency(self):
        from PIL import Image
        with tempfile.TemporaryDirectory() as td:
            root = m.Path(td)
            jpg = root / 'valid.jpg'
            Image.new('RGB', (160, 120), 'blue').save(jpg)
            original = jpg.read_bytes()
            self.assertEqual(m._prepare_import_image(jpg, 'image/jpeg'), jpg)
            self.assertEqual(jpg.read_bytes(), original)
            bad = root / 'broken.jpg'
            bad.write_bytes(original[:-20])
            with Image.open(bad) as image:
                image.verify()  # Header verification alone misses this damage.
            with self.assertRaises(HTTPException) as err:
                m._prepare_import_image(bad, 'image/jpeg')
            self.assertEqual(err.exception.status_code, 400)
            webp = root / 'transparent.webp'
            Image.new('RGBA', (32, 32), (0, 0, 0, 0)).save(webp, lossless=True)
            before = webp.read_bytes()
            output = m._prepare_import_image(webp, 'image/webp')
            with Image.open(output) as image:
                self.assertEqual(image.getpixel((16, 16)), (255, 255, 255))
            self.assertEqual(webp.read_bytes(), before)

    def test_google_token_validation_and_rotation(self):
        import asyncio
        import httpx
        from unittest.mock import patch, AsyncMock
        valid = {'access_token': 'access-test', 'expires_in': '3600'}
        self.assertEqual(m._google_token_fields(valid)[:2], ('access-test', ''))
        for field, value in [('access_token', None), ('access_token', ['secret']),
                             ('access_token', 'secret\nheader'), ('refresh_token', ''),
                             ('refresh_token', 123), ('expires_in', True),
                             ('expires_in', 0), ('expires_in', 1.5),
                             ('expires_in', 'bad'), ('expires_in', 10**30)]:
            with self.subTest(field=field, value=value):
                with self.assertRaises(RuntimeError) as err:
                    m._google_token_fields(dict(valid, **{field: value}))
                self.assertNotIn('secret', str(err.exception))
        ident = m.upsert_account('youtube', 'Test', self.uid, 'old-access', 'old-refresh',
                                 m.now(), owner_id=self.uid)
        for payload, expected in [(dict(valid, access_token=[]), None),
                                  (dict(valid, refresh_token='rotated-refresh'), 'rotated-refresh'),
                                  (valid, 'rotated-refresh')]:
            acc = m.get_account(ident, self.uid)
            with patch.object(m.httpx.AsyncClient, 'post', new_callable=AsyncMock) as post:
                post.return_value = httpx.Response(200, json=payload)
                if expected is None:
                    with self.assertRaises(RuntimeError):
                        asyncio.run(m.refresh_google(acc))
                    self.assertEqual(m.get_account(ident, self.uid)['access_enc'], acc['access_enc'])
                else:
                    self.assertEqual(asyncio.run(m.refresh_google(acc)), 'access-test')
                    self.assertEqual(m.decrypt(m.get_account(ident, self.uid)['refresh_enc']), expected)
            with m.dbconn() as db:
                db.execute('UPDATE connections SET expires_at=? WHERE id=?', (m.now(), ident))

    def test_tiktok_token_fields_validation(self):
        valid = {'access_token': 'access-test', 'refresh_token': 'refresh-test', 'expires_in': '7200'}
        token, refresh, expiry = m._tiktok_token_fields(valid)
        self.assertEqual((token, refresh), ('access-test', 'refresh-test'))
        self.assertGreater(m._parse_utc(expiry), datetime.now(timezone.utc))
        for field, value in [('access_token', None), ('access_token', ['secret']),
                             ('access_token', 'secret\nheader'), ('refresh_token', ''),
                             ('refresh_token', 123), ('expires_in', True),
                             ('expires_in', 0), ('expires_in', -1),
                             ('expires_in', 1.5), ('expires_in', 'bad'),
                             ('expires_in', 10**30)]:
            with self.subTest(field=field, value=value):
                with self.assertRaises(RuntimeError) as err:
                    m._tiktok_token_fields(dict(valid, **{field: value}))
                self.assertNotIn('secret', str(err.exception))
                self.assertNotIn('access-test', str(err.exception))

    def test_security_signals_bounded_and_reset(self):
        from unittest.mock import patch
        from starlette.requests import Request
        request = Request({'type':'http', 'client':('192.0.2.1', 1234), 'headers':[]})
        with patch.object(m, '_SECURITY_SIGNALS', {}), patch.object(m, '_AUTH_LIMIT_BUCKETS', {}), patch.object(m.time, 'monotonic', return_value=1000) as clock, patch.object(m.logger, 'warning') as log:
            m._limit_auth_attempt(request, 'login', 1)
            for _ in range(150):
                with self.assertRaises(HTTPException) as err:
                    m._limit_auth_attempt(request, 'login', 1)
                self.assertEqual(err.exception.status_code, 429)
            self.assertEqual([call.args[2] for call in log.call_args_list], [5,25,100])
            for _ in range(5):
                m._security_signal('browser_origin')
            m._security_signal('untrusted-secret')
            self.assertEqual(len(m._SECURITY_SIGNALS), 2)
            self.assertNotIn('192.0.2.1', str(log.call_args_list))
            self.assertNotIn('untrusted-secret', str(log.call_args_list))
            clock.return_value = 1061
            for _ in range(5):
                m._security_signal('browser_origin')
            self.assertEqual(log.call_count, 5)

    def test_password_change_rate_limit(self):
        from unittest.mock import patch
        from starlette.requests import Request
        request = Request({'type':'http', 'client':('192.0.2.1', 1234), 'headers':[]})
        with m.dbconn() as db:
            db.execute('UPDATE users SET password_hash=? WHERE id=?', (m._hash_password('original-password'), self.uid))
        bad = m.ChangePasswordRequest(current_password='incorrect', new_password='new-password')
        good = m.ChangePasswordRequest(current_password='original-password', new_password='new-password')
        with patch.object(m, '_AUTH_LIMIT_BUCKETS', {}), patch.object(m.time, 'monotonic', return_value=1000) as clock:
            for _ in range(8):
                with self.assertRaises(HTTPException) as err:
                    m.auth_change_password(bad, request, self.user)
                self.assertEqual(err.exception.status_code, 400)
            with patch.object(m, '_verify_password', side_effect=AssertionError('must not hash')):
                with self.assertRaises(HTTPException) as err:
                    m.auth_change_password(good, request, self.user)
                self.assertEqual(err.exception.status_code, 429)
                self.assertGreater(int(err.exception.headers['Retry-After']), 0)
            clock.return_value = 1301
            self.assertTrue(m.auth_change_password(good, request, self.user)['ok'])
        with m.dbconn() as db:
            row = db.execute('SELECT password_hash FROM users WHERE id=?', (self.uid,)).fetchone()
        self.assertTrue(m._verify_password('new-password', row['password_hash']))

    def test_customer_admin_update_guards(self):
        owner = {'id': 'owner', 'role': 'admin'}
        with self.assertRaises(HTTPException) as e:
            m.admin_update_user(self.uid, m.AdminUpdateUser(display_name='   ', active=False), owner)
        self.assertEqual(e.exception.status_code, 400)
        with self.assertRaises(HTTPException) as e:
            m.admin_update_user('owner', m.AdminUpdateUser(role='user'), owner)
        self.assertEqual(e.exception.status_code, 400)
        with self.assertRaises(HTTPException) as e:
            m.admin_create_user(m.AdminCreateUser(email='blank@example.invalid', display_name=' ', password='test-password'), owner)
        self.assertEqual(e.exception.status_code, 400)
        with self.assertRaises(HTTPException) as e:
            m.admin_update_user(self.uid, m.AdminUpdateUser(active=False), self.user)
        self.assertEqual(e.exception.status_code, 403)
        with m.dbconn() as db:
            row = db.execute('SELECT display_name,active FROM users WHERE id=?',(self.uid,)).fetchone()
            self.assertEqual((row['display_name'],row['active']),('Tester',1))
        m.admin_update_user(self.uid, m.AdminUpdateUser(display_name='  Updated  ', active=False), owner)
        with m.dbconn() as db:
            row = db.execute('SELECT display_name,active FROM users WHERE id=?',(self.uid,)).fetchone()
            self.assertEqual((row['display_name'],row['active']),('Updated',0))
            for table in ('reviewer_access','user_sessions'):
                self.assertIsNone(db.execute(f'SELECT 1 FROM {table} WHERE user_id=?',(self.uid,)).fetchone())
        with self.assertRaises(HTTPException):
            m.grant_review_access(self.uid,m.ReviewerGrant(),owner)

    @unittest.skipUnless(m.shutil.which('ffmpeg') and m.shutil.which('ffprobe'), 'FFmpeg required')
    def test_studio_speed_export_real_frames(self):
        import asyncio, subprocess, hashlib
        from unittest.mock import patch
        source_id = m.uuid.uuid4().hex
        source = m.MEDIA / (source_id + '.mp4')
        subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','testsrc2=size=320x180:rate=50',
                        '-t','2','-c:v','libx264','-threads','1',str(source)],check=True,timeout=30)
        original = hashlib.sha256(source.read_bytes()).digest()
        with m.dbconn() as db:
            db.execute('INSERT INTO media(id,filename,original_name,mime,created_at,owner_id) VALUES(?,?,?,?,?,?)',
                       (source_id,source.name,'source.mp4','video/mp4',m.now(),self.uid))
        req = m.VideoStudioRequest(media_id=source_id,format='landscape',playback_speed=2)
        with patch.object(m,'_find_ffmpeg',return_value=m.shutil.which('ffmpeg')):
            result = asyncio.run(m._render_video_studio(req,self.user,lambda *args: None))
        output = m.MEDIA / (result['id']+'.mp4')
        info = m.telegram_story_probe(output)
        video = next(v for v in info['streams'] if v['codec_type']=='video')
        self.assertEqual((video['width'],video['height']),(1280,720))
        self.assertAlmostEqual(result['seconds'],1,places=2)
        # Compare decoded neighbouring frames: a 50 fps moving source at 2x
        # should retain distinct motion throughout the 25 fps export.
        raw = subprocess.check_output(['ffmpeg','-v','error','-i',str(output),'-vf','scale=160:90,format=gray','-f','rawvideo','-'],timeout=30)
        size = 160*90
        frames = [raw[i:i+size] for i in range(0,len(raw),size)]
        self.assertGreaterEqual(len(frames),24)
        differences = [sum(abs(a-b) for a,b in zip(x,y))/size for x,y in zip(frames,frames[1:])]
        self.assertGreater(sum(d>0.5 for d in differences),20)
        self.assertEqual(hashlib.sha256(source.read_bytes()).digest(),original)

    @unittest.skipUnless(m.shutil.which('ffmpeg') and m.shutil.which('ffprobe'), 'FFmpeg required')
    def test_studio_slow_motion_with_audio(self):
        import asyncio, subprocess, hashlib
        from unittest.mock import patch
        source_id = m.uuid.uuid4().hex
        source = m.MEDIA / (source_id + '.mp4')
        subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','testsrc2=size=320x180:rate=25',
                        '-f','lavfi','-i','sine=frequency=440:sample_rate=48000',
                        '-t','3','-c:v','libx264','-threads','1','-c:a','aac',str(source)],check=True,timeout=30)
        original = hashlib.sha256(source.read_bytes()).digest()
        with m.dbconn() as db:
            db.execute('INSERT INTO media(id,filename,original_name,mime,created_at,owner_id) VALUES(?,?,?,?,?,?)',
                       (source_id,source.name,'source.mp4','video/mp4',m.now(),self.uid))
        req = m.VideoStudioRequest(media_id=source_id,format='story',start_seconds=.5,seconds=1.5,
                                   playback_speed=.5,audio_fade_in=.2,audio_fade_out=.2)
        with patch.object(m,'_find_ffmpeg',return_value=m.shutil.which('ffmpeg')):
            result = asyncio.run(m._render_video_studio(req,self.user,lambda *args: None))
        output = m.MEDIA / (result['id']+'.mp4')
        streams = m.telegram_story_probe(output)['streams']
        video = next(v for v in streams if v['codec_type']=='video')
        audio = next(v for v in streams if v['codec_type']=='audio')
        self.assertEqual((video['width'],video['height']),(720,1280))
        self.assertEqual(video['avg_frame_rate'],'25/1')
        self.assertAlmostEqual(float(video['duration']),3,delta=.2)
        self.assertAlmostEqual(float(audio['duration']),3,delta=.25)
        self.assertEqual(hashlib.sha256(source.read_bytes()).digest(),original)

    @unittest.skipUnless(m.shutil.which('ffmpeg') and m.shutil.which('ffprobe'), 'FFmpeg required')
    def test_studio_photo_with_looped_music_and_timed_text(self):
        import asyncio, subprocess, hashlib
        from PIL import Image
        from unittest.mock import patch
        source_id, music_id = m.uuid.uuid4().hex, m.uuid.uuid4().hex
        source, music = m.MEDIA / (source_id+'.png'), m.MEDIA / (music_id+'.mp4')
        Image.new('RGB',(320,180),(40,60,90)).save(source)
        subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','color=size=160x90:rate=25',
                        '-f','lavfi','-i','sine=frequency=440:sample_rate=48000',
                        '-t','1','-c:v','libx264','-threads','1','-c:a','aac',str(music)],check=True,timeout=30)
        originals = [hashlib.sha256(p.read_bytes()).digest() for p in (source,music)]
        with m.dbconn() as db:
            for ident,path,mime in ((source_id,source,'image/png'),(music_id,music,'video/mp4')):
                db.execute('INSERT INTO media(id,filename,original_name,mime,created_at,owner_id) VALUES(?,?,?,?,?,?)',
                           (ident,path.name,path.name,mime,m.now(),self.uid))
        req = m.VideoStudioRequest(media_id=source_id,format='square',seconds=3,
                  background_mode='solid',music_media_id=music_id,music_volume=50,
                  text_layers=[m.VideoTextLayer(title='TimeSave',start_seconds=1,end_seconds=2)])
        with patch.object(m,'_find_ffmpeg',return_value=m.shutil.which('ffmpeg')):
            result = asyncio.run(m._render_video_studio(req,self.user,lambda *args: None))
        output = m.MEDIA / (result['id']+'.mp4')
        streams = m.telegram_story_probe(output)['streams']
        video = next(v for v in streams if v['codec_type']=='video')
        audio = next(v for v in streams if v['codec_type']=='audio')
        self.assertEqual((video['width'],video['height']),(720,720))
        self.assertAlmostEqual(float(audio['duration']),3,delta=.25)
        def frame(t):
            return subprocess.check_output(['ffmpeg','-v','error','-ss',str(t),'-i',str(output),
                     '-frames:v','1','-vf','scale=180:180,format=gray','-f','rawvideo','-'],timeout=30)
        before,during,after = map(frame,(.4,1.5,2.5))
        self.assertEqual(len(before),180*180)
        self.assertGreater(sum(abs(a-b) for a,b in zip(before,during)),1000)
        self.assertLess(sum(abs(a-b) for a,b in zip(before,after)),1000)
        self.assertEqual([hashlib.sha256(p.read_bytes()).digest() for p in (source,music)],originals)
        with m.dbconn() as db:
            row = db.execute('SELECT owner_id FROM media WHERE id=?',(result['id'],)).fetchone()
        self.assertEqual(row['owner_id'],self.uid)

    def test_studio_rejects_truncated_audio(self):
        from unittest.mock import patch
        video = {'codec_type':'video','width':720,'height':1280,'duration':'5'}
        for duration in ('1','nan',None,'5'):
            with self.subTest(duration=duration), patch.object(m,'telegram_story_probe',return_value={
                'streams':[video,{'codec_type':'audio','duration':duration}]}):
                if duration == '5':
                    m._studio_verify_output(None,720,1280,5,True)
                else:
                    with self.assertRaises(HTTPException):
                        m._studio_verify_output(None,720,1280,5,True)

    def test_tiktok_revocation_confirmation(self):
        import asyncio
        from unittest.mock import patch, AsyncMock
        import httpx
        account = {'provider':'tiktok','access_enc':'encrypted'}
        for content, expected in ((b'', 'revoked'), (b'{}', 'revoked'),
                (b'{"error":{"code":"ok"}}', 'revoked'),
                (b'{"error":"secret-value"}', 'failed'),
                (b'{"error":null}', 'failed'), (b'{"error":{}}', 'failed'),
                (b'{"error":{"code":"denied"}}', 'failed'),
                (b'[]', 'failed'), (b'{"unexpected":true}', 'failed'),
                (b'not-json', 'failed')):
            with self.subTest(content=content), patch.object(m,'decrypt',return_value='secret-value'), patch.object(m.httpx,'AsyncClient') as client:
                post = AsyncMock(return_value=httpx.Response(200,content=content))
                client.return_value.__aenter__.return_value.post = post
                status, notice = asyncio.run(m.remote_revoke_account(account))
                self.assertEqual(status, expected)
                self.assertNotIn('secret-value',notice)
                post.assert_awaited_once()

    def test_disconnect_unreadable_token_and_malformed_metadata(self):
        import asyncio
        from unittest.mock import patch
        ident = m.upsert_account('tiktok','Test','broken','token',owner_id=self.uid)
        with m.dbconn() as db:
            db.execute('UPDATE connections SET access_enc=? WHERE id=?',('invalid-ciphertext',ident))
        with patch.object(m.httpx,'AsyncClient') as client:
            result = asyncio.run(m.disconnect(ident,self.user))
            client.assert_not_called()
        self.assertEqual(result['remote_revocation'],'failed')
        self.assertNotIn('invalid-ciphertext',result['message'])
        with m.dbconn() as db:
            self.assertIsNone(db.execute('SELECT id FROM connections WHERE id=?',(ident,)).fetchone())
        meta = m.upsert_account('facebook','Page','broken-meta','token',owner_id=self.uid)
        with m.dbconn() as db:
            db.execute('UPDATE connections SET metadata=? WHERE id=?',('[]',meta))
        self.assertEqual(m.meta_status(self.user)['accounts'][0]['meta_auth'],'legacy_unverified')
        self.assertTrue(asyncio.run(m.disconnect(meta,self.user))['ok'])

    def test_google_revocation_prefers_valid_refresh_token(self):
        import asyncio
        from unittest.mock import patch, AsyncMock
        import httpx
        account = {'provider':'youtube','access_enc':'invalid','refresh_enc':m.encrypt('refresh-test')}
        with patch.object(m.httpx,'AsyncClient') as client:
            post = AsyncMock(return_value=httpx.Response(200))
            client.return_value.__aenter__.return_value.post = post
            self.assertEqual(asyncio.run(m.remote_revoke_account(account))[0],'revoked')
            post.assert_awaited_once_with('https://oauth2.googleapis.com/revoke',data={'token':'refresh-test'})

    def test_meta_upload_uri_rejects_malformed_targets(self):
        valid = 'https://rupload.facebook.com/ig-api-upload/v23.0/123'
        self.assertEqual(m.instagram_upload_uri({'uri':valid}, '123'), valid)
        for uri in (valid+'#fragment', valid+'\n', valid.replace('.com/', '.com:bad/'),
                    valid.replace('.com/', '.com.evil.invalid/'), 42):
            with self.subTest(uri=uri), self.assertRaisesRegex(RuntimeError, 'Unsichere Upload-Adresse'):
                m.instagram_upload_uri({'uri':uri}, '123')

    def test_tiktok_photo_requires_valid_verified_prefix(self):
        from unittest.mock import patch
        base = 'https://app.example.invalid'
        for prefix in (base+'/public/media/?x=1/', base+'/', 'https://other.invalid/', base+'/public/media/#x/'):
            with self.subTest(prefix=prefix), patch.object(m,'media_base',return_value=base), patch.object(m,'setting',return_value=prefix):
                if prefix == base+'/':
                    self.assertEqual(m._tiktok_video_media_prefix(),prefix)
                else:
                    with self.assertRaisesRegex(RuntimeError,'MANUAL:'):
                        m.tiktok_photo_url({'id':'test','mime':'image/jpeg'})

    def test_tiktok_invalid_photo_list_and_cover(self):
        from unittest.mock import patch
        for ids in ('[{}]', '[null]', '[1]', '["a","a"]'):
            with self.subTest(ids=ids), self.assertRaisesRegex(RuntimeError,'MANUAL:'):
                m.tiktok_photo_items({'tiktok_photo_ids':ids},{'id':'a'})
        with patch.object(m,'media_row',return_value={'mime':'image/jpeg'}):
            with self.assertRaisesRegex(RuntimeError,'MANUAL:'):
                m.tiktok_photo_items({'tiktok_photo_cover':'invalid'},{'id':'a'})

    def state(self):
        return m.new_oauth_state('google',user=self.user)

    def test_forget_revokes_only_old_own_session(self):
        from fastapi.testclient import TestClient
        with m.dbconn() as db:
            active = m._create_user_session(db, self.uid)
            old = m._create_user_session(db, self.uid)
            foreign = m._create_user_session(db, 'foreign-' + self.uid)
        client = TestClient(m.app)
        for cookie in (foreign, active, old):
            response = client.post('/api/auth/forget', headers={'Origin':'http://testserver', 'Authorization': 'Bearer '+active, 'Cookie': m.REMEMBER_COOKIE+'='+cookie})
            self.assertEqual(response.status_code, 200)
            self.assertIn('Max-Age=0', response.headers['set-cookie'])
        self.assertEqual(m.current_user(active,None)['id'], self.uid)
        with m.dbconn() as db:
            self.assertIsNotNone(db.execute('SELECT 1 FROM user_sessions WHERE token_hash=?',(m.hashlib.sha256(foreign.encode()).hexdigest(),)).fetchone())
        with self.assertRaises(HTTPException):
            m.current_user(old,None)

    def test_resume_rejects_raw_admin_key_but_accepts_session(self):
        from fastapi.testclient import TestClient
        client = TestClient(m.app)
        response = client.post('/api/auth/resume', headers={'Origin':'http://testserver', 'Cookie': m.REMEMBER_COOKIE+'='+m.ADMIN_TOKEN})
        self.assertEqual(response.status_code, 401)
        self.assertNotIn(m.ADMIN_TOKEN, response.text)
        with m.dbconn() as db:
            token = m._create_user_session(db, m._admin_session_owner())
        response = client.post('/api/auth/resume', headers={'Origin':'http://testserver', 'Cookie': m.REMEMBER_COOKIE+'='+token})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json()['token'], token)

    def test_storage_status_single_file_probe_and_owner_scope(self):
        from pathlib import Path
        from unittest.mock import patch
        prefix = self.uid
        names = [prefix + suffix for suffix in ('-valid', '-empty', '-missing', '-directory', '-link')]
        paths = [m.MEDIA / name for name in names]
        paths[0].write_bytes(b'12345')
        paths[1].touch()
        paths[3].mkdir()
        paths[4].symlink_to(paths[0])
        with m.dbconn() as db:
            for name in names:
                db.execute('INSERT INTO media(id,filename,original_name,mime,created_at,owner_id) VALUES(?,?,?,?,?,?)', (m.uuid.uuid4().hex,name,name,'image/png',m.now(),self.uid))
        probes = []
        original = Path.lstat
        def tracked(path, *args, **kwargs):
            if path in paths:
                probes.append(path)
            return original(path, *args, **kwargs)
        try:
            with patch.object(Path, 'lstat', tracked):
                result = m.storage_status(self.user)
            self.assertCountEqual(probes, paths)
            self.assertEqual((result['media_count'], result['media_present'], result['missing_count'], result['media_bytes']), (5,1,4,5))
        finally:
            paths[4].unlink()
            paths[3].rmdir()
            paths[1].unlink()
            paths[0].unlink()

    def test_youtube_metadata_limits(self):
        self.assertEqual(m.youtube_metadata('My title','Description','old.mp4'), {'title':'My title','description':'Description'})
        self.assertEqual(m.youtube_metadata('', '', 'legacy.mp4')['title'], 'legacy.mp4')
        self.assertEqual(m.youtube_metadata('', 'a'*120, 'old.mp4')['title'], 'a'*95)
        self.assertEqual(len(m.youtube_metadata('Title','😀'*1250,'old.mp4')['description'].encode()),5000)
        for title, caption in [('a'*101,''), ('<bad>',''), ('Title','😀'*1251), ('Title','<bad>')]:
            with self.assertRaises(ValueError):
                m.youtube_metadata(title, caption, 'old.mp4')

    def test_youtube_title_draft_and_schema(self):
        import json
        raw, _ = m.validated_draft({'youtube_title':'My title'})
        self.assertEqual(json.loads(raw)['youtube_title'],'My title')
        with self.assertRaises(HTTPException):
            m.validated_draft({'youtube_title':'x'*101})
        with m.dbconn() as db:
            db.execute('SELECT youtube_title FROM jobs LIMIT 1').fetchall()

    def test_edit_youtube_metadata_and_legacy_requests(self):
        mid, jid = m.uuid.uuid4().hex, m.uuid.uuid4().hex
        due = (datetime.now(timezone.utc)+timedelta(days=2)).isoformat()
        with m.dbconn() as db:
            db.execute('INSERT INTO media(id,filename,original_name,mime,created_at,owner_id) VALUES(?,?,?,?,?,?)',(mid,'clip.mp4','clip.mp4','video/mp4',m.now(),self.uid))
            db.execute('INSERT INTO jobs(id,media_id,platform,due_at,status,created_at,owner_id,format,youtube_title,youtube_privacy) VALUES(?,?,?,?,?,?,?,?,?,?)',(jid,mid,'youtube',due,'scheduled',m.now(),self.uid,'video','Old title','private'))
        def edit(**extra):
            return m.edit_job(jid,m.JobEdit(media_id=mid,caption='Description',due_at=due,format='video',**extra),self.user)
        def metadata():
            with m.dbconn() as db:
                row=db.execute('SELECT youtube_title,youtube_privacy FROM jobs WHERE id=?',(jid,)).fetchone()
                return row['youtube_title'],row['youtube_privacy']
        edit(youtube_title='New title',youtube_privacy='unlisted')
        self.assertEqual(metadata(),('New title','unlisted'))
        edit()
        self.assertEqual(metadata(),('New title','unlisted'))
        for extra in ({'youtube_title':'<bad>'},{'youtube_privacy':'invalid'}):
            with self.assertRaises(HTTPException): edit(**extra)
            self.assertEqual(metadata(),('New title','unlisted'))
        edit(youtube_title='',youtube_privacy='public')
        self.assertEqual(metadata(),('','public'))
        with m.dbconn() as db:
            db.execute("UPDATE jobs SET status='publishing' WHERE id=?",(jid,))
        with self.assertRaises(HTTPException): edit(youtube_title='Too late')
        self.assertEqual(metadata(),('','public'))

    def test_meta_review_inventory_matches_oauth(self):
        from unittest.mock import patch
        from urllib.parse import urlsplit, parse_qs
        with patch.object(m, 'setting', return_value='test-config'), patch.object(m, 'callback_url', return_value='https://example.invalid/oauth/meta/callback'):
            result = m.oauth_start('meta', user=self.user)
        scopes = parse_qs(urlsplit(result['url']).query)['scope'][0].split(',')
        inventory = m.meta_review_inventory()
        self.assertEqual(scopes, [x['scope'] for x in inventory['facebook_login']])
        self.assertEqual(inventory['unified_login_scopes'], 'external_configuration')
        self.assertEqual(inventory['approval'], 'not_checked')

    def test_google_review_inventory_matches_oauth(self):
        from unittest.mock import patch
        from urllib.parse import urlsplit, parse_qs
        with patch.object(m, 'setting', return_value='test-config'), patch.object(m, 'callback_url', return_value='https://example.invalid/oauth/google/callback'):
            result = m.oauth_start('google', user=self.user)
        inventory = m.google_review_inventory()
        self.assertEqual(parse_qs(urlsplit(result['url']).query)['scope'][0].split(), inventory['scopes'])
        self.assertEqual(inventory['oauth_verification'], 'not_checked')
        self.assertEqual(inventory['api_audit'], 'not_checked')
        self.assertEqual(inventory['publishing_status'], 'not_checked')
        self.assertEqual(inventory['quota'], 'not_checked')

    def test_tiktok_review_inventory_matches_oauth(self):
        from unittest.mock import patch
        from urllib.parse import urlsplit, parse_qs
        with patch.object(m, 'setting', return_value='test-config'), patch.object(m, 'callback_url', return_value='https://example.invalid/oauth/tiktok/callback'), patch.object(m, 'tiktok_desktop_login', return_value=False), patch.object(m, '_tiktok_video_media_prefix', return_value='https://app.example.invalid/public/media/'):
            result = m.oauth_start('tiktok', user=self.user)
            inventory = m.tiktok_review_inventory()
        self.assertEqual(parse_qs(urlsplit(result['url']).query)['scope'][0].split(','), inventory['scopes'])
        self.assertEqual(inventory['audit'], 'not_checked')
        self.assertEqual(inventory['ownership'], 'not_checked')
        self.assertEqual(inventory['media_prefix'], 'https://app.example.invalid/public/media/')

    def test_tiktok_review_does_not_expose_signed_url(self):
        from unittest.mock import patch
        for value in ('https://app.example.invalid/public/media/?secret=123', 'https://user:secret@app.example.invalid/', 'https://app.example.invalid/private/secret/'):
            with patch.object(m, '_tiktok_video_media_prefix', return_value=value):
                self.assertEqual(m.tiktok_review_inventory()['media_prefix'], '')

    def test_valid_and_one_time(self):
        s = self.state()
        self.assertIsNone(m.consume_state('tiktok',s))
        self.assertEqual(m.validate_oauth_session(m.consume_state('google',s)), self.uid)
        self.assertIsNone(m.consume_state('google',s))

    def test_logout_invalidates_pending_callback(self):
        s = self.state()
        with m.dbconn() as db:
            db.execute('DELETE FROM user_sessions WHERE token_hash=?',(self.user['token_hash'],))
        with self.assertRaises(HTTPException):
            m.validate_oauth_session(m.consume_state('google',s))

    def test_revoked_review_access(self):
        s = self.state()
        with m.dbconn() as db:
            db.execute('DELETE FROM reviewer_access WHERE user_id=?',(self.uid,))
        with self.assertRaises(HTTPException):
            m.validate_oauth_session(m.consume_state('google',s))

    def test_disabled_user(self):
        s = self.state()
        with m.dbconn() as db:
            db.execute('UPDATE users SET active=0 WHERE id=?',(self.uid,))
        with self.assertRaises(HTTPException):
            m.validate_oauth_session(m.consume_state('google',s))

    def test_expired_state(self):
        s = self.state()
        with m.dbconn() as db:
            db.execute('UPDATE oauth_states SET expires_at=? WHERE state=?',('2000-01-01T00:00:00+00:00',s))
        self.assertIsNone(m.consume_state('google',s))

    def test_legacy_state_fails_closed(self):
        with self.assertRaises(HTTPException):
            m.validate_oauth_session({'owner_id':self.uid,'session_binding':''})

    def test_direct_owner(self):
        u=m.current_user(m.ADMIN_TOKEN,None)
        s=m.new_oauth_state('tiktok',user=u)
        self.assertEqual(m.validate_oauth_session(m.consume_state('tiktok',s)),'owner')

    def test_owner_key_rotation(self):
        u=m.current_user(m.ADMIN_TOKEN,None)
        s=m.new_oauth_state('google',user=u)
        old=m.ADMIN_TOKEN
        try:
            m.ADMIN_TOKEN='changed-local-test-key'
            with self.assertRaises(HTTPException):
                m.validate_oauth_session(m.consume_state('google',s))
        finally:
            m.ADMIN_TOKEN=old

    def test_query_secrets_not_logged(self):
        for path in ('/oauth/google/callback?code=secret','/api/media/a/preview-stream?ticket=secret','/?invite=secret','/public/media/a?sig=secret'):
            record=logging.LogRecord('uvicorn.access',20,'',0,'%s %s %s %s %s',('client','GET',path,'1.1',200),None)
            self.assertTrue(m._SensitiveQueryAccessLogFilter().filter(record))
            self.assertNotIn('secret',record.getMessage())

if __name__ == '__main__':
    unittest.main()


class ValidationPrivacyTests(unittest.TestCase):
    def test_invalid_login_does_not_echo_password_or_email(self):
        from fastapi.testclient import TestClient
        client = TestClient(m.app)
        marker = 'private-password-marker-' * 30
        response = client.post('/api/auth/login', json={'email': {'private-email-marker': 'secret'}, 'password': marker})
        self.assertEqual(response.status_code, 422)
        self.assertNotIn('private-password-marker', response.text)
        self.assertNotIn('private-email-marker', response.text)
        self.assertEqual(response.headers['cache-control'], 'no-store')
        self.assertTrue(response.json()['detail'])
        for item in response.json()['detail']:
            self.assertEqual(set(item), {'type', 'msg'})

    def test_missing_field_does_not_echo_body(self):
        from fastapi.testclient import TestClient
        response = TestClient(m.app).post('/api/auth/login', json={'password':'private-body-marker'})
        self.assertEqual(response.status_code, 422)
        self.assertNotIn('private-body-marker', response.text)


class MalformedCredentialTests(unittest.TestCase):
    def test_unicode_admin_header_is_rejected_not_crashed(self):
        with self.assertRaises(HTTPException) as ctx:
            m.current_user('invalid-é', None)
        self.assertEqual(ctx.exception.status_code, 401)

    def test_malformed_public_media_signature(self):
        from fastapi.testclient import TestClient
        from unittest.mock import patch
        client = TestClient(m.app)
        with patch.object(m, '_tiktok_verify_response', return_value=None):
            for params in ({'exp':'9999999999','sig':'é'}, {'exp':'9'*5000,'sig':'0'*64}, {'exp':'²','sig':'0'*64}):
                with self.subTest(params=str(params)[:80]):
                    self.assertEqual(client.get('/public/media/test', params=params).status_code,403)

    def test_unicode_verification_filename(self):
        self.assertFalse(m._tiktok_verify_matches('é.txt','verify.txt'))
        self.assertTrue(m._tiktok_verify_matches('verify.txt','verify'))

class TikTokPreflightPerformanceTests(unittest.IsolatedAsyncioTestCase):
    async def test_bounded_parallel_preflight_and_failure(self):
        import asyncio
        import httpx
        from unittest.mock import patch
        for fail in (False, True):
            active = peak = 0
            seen = []
            class Client:
                async def __aenter__(self): return self
                async def __aexit__(self, *args): pass
                async def head(self, url):
                    nonlocal active, peak
                    seen.append(url)
                    active += 1
                    peak = max(peak, active)
                    try:
                        await asyncio.sleep(0)
                        return httpx.Response(503 if fail and url == '1' else 200,
                            headers={'content-type':'image/jpeg','content-length':'100'})
                    finally:
                        active -= 1
            with patch.object(m.httpx,'AsyncClient',return_value=Client()):
                if fail:
                    with self.assertRaises(m.SafePublicationRetry):
                        await m._check_tiktok_media_urls(list('0123456'))
                else:
                    await m._check_tiktok_media_urls(list('0123456'))
            self.assertEqual(peak,3)
            self.assertEqual(active,0)
            self.assertEqual(seen,list('012' if fail else '0123456'))


class BrowserWriteSecurityTests(unittest.TestCase):
    def test_foreign_browser_writes_rejected_before_validation(self):
        from fastapi.testclient import TestClient
        client = TestClient(m.app)
        for headers in ({'Origin':'https://foreign.example'}, {'Origin':'null'},
                        {'Sec-Fetch-Site':'cross-site'}, {'Origin':'http://testserver.evil.example'},
                        {'Origin':'http://testserver, https://foreign.example'}):
            for path in ('/api/auth/login', '/api/auth/resume', '/api/media'):
                with self.subTest(headers=headers, path=path):
                    response = client.post(path, headers=headers)
                    self.assertEqual(response.status_code, 403)
                    self.assertEqual(response.headers['cache-control'], 'no-store')
        for headers in ({}, {'Origin':'http://testserver','Sec-Fetch-Site':'same-origin'}):
            self.assertEqual(client.post('/api/auth/login', headers=headers, json={}).status_code,422)

    def test_cloud_origin_and_webhook_exemptions(self):
        from starlette.requests import Request
        from unittest.mock import patch
        def allowed(path, origin, method='POST'):
            request = Request({'type':'http','method':method,'scheme':'http','path':path,
                'query_string':b'', 'headers':[(b'host',b'proxy.internal'),(b'origin',origin.encode())]})
            return m._browser_write_allowed(request)
        with patch.object(m,'CLOUD_MODE',True), patch.object(m,'CLOUD_PUBLIC_ORIGIN','https://app.example.com'):
            self.assertTrue(allowed('/api/media','https://app.example.com'))
            self.assertFalse(allowed('/api/media','http://proxy.internal'))
            self.assertFalse(allowed('/api/media','https://app.example.com.evil.example'))
            self.assertTrue(allowed('/api/billing/stripe/webhook','https://provider.example'))
            self.assertTrue(allowed('/api/billing/paypal/webhook','https://provider.example'))
            self.assertFalse(allowed('/api/billing/stripe/webhook/other','https://provider.example'))
            self.assertTrue(allowed('/api/media','https://foreign.example','GET'))

    def test_cookie_writes_and_same_site_siblings(self):
        from fastapi.testclient import TestClient
        client = TestClient(m.app)
        for headers in ({'Cookie':'sp_remember=invalid'}, {'Sec-Fetch-Site':'same-site'},
                        {'Sec-Fetch-Site':'unexpected'}, {'Sec-Fetch-Site':'same-origin, cross-site'}):
            self.assertEqual(client.post('/api/auth/login', headers=headers, json={}).status_code,403)
        for headers in ({'Cookie':'sp_remember=invalid','Sec-Fetch-Site':'same-origin'},
                        {'Cookie':'sp_remember=invalid','Origin':'http://testserver'}):
            self.assertEqual(client.post('/api/auth/login', headers=headers, json={}).status_code,422)
