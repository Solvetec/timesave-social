import tempfile, unittest, subprocess, shutil
from pathlib import Path
from unittest.mock import patch
from fastapi import HTTPException
from app import main

@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'FFmpeg required')
class AnalysisTests(unittest.TestCase):
    def test_real_video_with_and_without_audio(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            for audio in (False,True):
                path=root/f'{audio}.mp4'
                cmd=['ffmpeg','-v','error','-y','-f','lavfi','-i','color=blue:s=320x240:r=25:d=1']
                if audio: cmd+=['-f','lavfi','-i','sine=frequency=440:duration=1','-c:a','aac']
                subprocess.run(cmd+['-c:v','libx264','-threads','1','-t','1',str(path)],check=True)
                with patch.object(main,'MEDIA',root),patch.object(main,'media_row',return_value={'mime':'video/mp4','filename':path.name}) as lookup:
                    result=main.media_analysis('id',{'id':'owner'})
                    lookup.assert_called_once_with('id','owner')
                    self.assertEqual(result['has_audio'],audio)
                    self.assertEqual((result['width'],result['height'],result['fps']),(320,240,25))
                    self.assertAlmostEqual(result['duration'],1,places=1)
    def test_probe_failure_not_reported_as_silent(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); (root/'bad.mp4').touch()
            with patch.object(main,'MEDIA',root),patch.object(main,'media_row',return_value={'mime':'video/mp4','filename':'bad.mp4'}),patch.object(main,'telegram_story_probe',return_value={}):
                with self.assertRaises(HTTPException) as e: main.media_analysis('id',{'id':'owner'})
                self.assertEqual(e.exception.status_code,422)

class ReleaseSchedulerTest(unittest.IsolatedAsyncioTestCase):
    async def test_rescheduled_job_not_sent_and_owner_scoped(self):
        import sqlite3
        from contextlib import contextmanager
        from unittest.mock import patch, AsyncMock
        from app import main
        db=sqlite3.connect(':memory:'); db.row_factory=sqlite3.Row
        db.executescript('''CREATE TABLE jobs(id TEXT, owner_id TEXT, status TEXT, due_at TEXT, retry_at TEXT, retry_attempts INTEGER, position INTEGER, series_id TEXT, platform TEXT, connection_id TEXT, media_id TEXT, result TEXT, published_at TEXT, publish_id TEXT);
        INSERT INTO jobs VALUES('a','alice','scheduled','2000',NULL,0,1,NULL,'telegram','c','m',NULL,NULL,NULL);
        INSERT INTO jobs VALUES('b','bob','published','2000',NULL,0,1,'same','telegram','c','m',NULL,NULL,NULL);''')
        @contextmanager
        def conn():
            with db: yield db
        send=AsyncMock(return_value='ok')
        lookup=lambda ident,owner: {'id':ident,'owner_id':owner}
        with patch.object(main,'dbconn',conn),patch.object(main,'CLOUD_MODE',False),patch.object(main,'dispatch',send),patch.object(main,'media_row',side_effect=lookup) as media:
            self.assertIsNone(main.previous_story_status(db,dict(owner_id='alice',series_id='same',position=2,platform='telegram',connection_id='c',due_at='2001')))
            original=main.previous_story_status
            def reschedule(connection,job):
                connection.execute("UPDATE jobs SET due_at='9999' WHERE id='a'")
                return original(connection,job)
            with patch.object(main,'previous_story_status',side_effect=reschedule):
                await main._process_due_unlocked()
            send.assert_not_awaited()
            db.execute("UPDATE jobs SET due_at='2000' WHERE id='a'");db.commit()
            await main._process_due_unlocked()
            media.assert_called_once_with('m','alice')
            self.assertEqual(db.execute("SELECT status FROM jobs WHERE id='a'").fetchone()[0],'published')
        db.close()

@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'FFmpeg required')
class ImportValidationTests(unittest.TestCase):
    def test_import_rejects_fake_and_audio_only(self):
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            fake = root/'fake.mp4'; fake.write_bytes(b'\x00\x00\x00\x18ftypisom'+b'\x00'*32)
            audio = root/'audio.mp4'
            video = root/'video.mp4'
            subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','sine=frequency=440:duration=1','-c:a','aac',str(audio)],check=True)
            subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','color=blue:s=64x64:r=25:d=1','-c:v','libx264','-threads','1',str(video)],check=True)
            for path in (fake,audio):
                with self.assertRaises(HTTPException) as exc: main._verify_import_video(path)
                self.assertEqual(exc.exception.status_code,400)
            main._verify_import_video(video)
