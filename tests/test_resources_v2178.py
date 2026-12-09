import os, unittest
from unittest.mock import patch, AsyncMock
from pathlib import Path
import tempfile

class ResourceLimitsTest(unittest.IsolatedAsyncioTestCase):
    async def test_legacy_export_runs_in_worker(self):
        import threading
        from app import main
        caller = threading.get_ident()
        async def render(*args):
            return threading.get_ident()
        with patch.object(main, '_render_video_studio', side_effect=render):
            self.assertNotEqual(await main.render_video_studio(None, {'id':'test'}), caller)

    async def test_cloud_thread_limits(self):
        from app import main
        with patch.object(main, 'CLOUD_MODE', True), patch.dict(os.environ, {'FFMPEG_THREADS':'2'}):
            self.assertEqual(main._ffmpeg_thread_args(), ['-threads','2'])
            self.assertEqual(main._ffmpeg_filter_args(), ['-filter_threads','1','-filter_complex_threads','1'])
        with patch.object(main, 'CLOUD_MODE', False):
            self.assertEqual(main._ffmpeg_filter_args(), [])

    async def test_cleanup_preserves_fresh_and_unknown_files(self):
        import time
        from app import main
        with tempfile.TemporaryDirectory() as td:
            root = Path(td); tmp = root / '.tmp'; tmp.mkdir()
            old = time.time() - 3 * 86400
            for name in ('timesave_backup_old.zip', 'timesave_backup_fresh.zip', 'unknown.zip'):
                (tmp / name).write_bytes(b'test')
            for name in ('timesave_backup_old.zip', 'unknown.zip'):
                os.utime(tmp / name, (old, old))
            snapshot = tmp / 'timesave_snapshot_active'; snapshot.mkdir()
            (snapshot / 'recent').write_bytes(b'test')
            os.utime(snapshot, (old, old))
            link = tmp / 'timesave_backup_link.zip'; link.symlink_to(tmp / 'unknown.zip')
            with patch.object(main, 'TMP_DIR', tmp), patch.object(main, 'DATA', root):
                main._cleanup_stale_files()
            self.assertFalse((tmp / 'timesave_backup_old.zip').exists())
            self.assertTrue((tmp / 'timesave_backup_fresh.zip').exists())
            self.assertTrue((tmp / 'unknown.zip').exists())
            self.assertTrue((snapshot / 'recent').exists())
            self.assertTrue(link.is_symlink())

    async def test_export_request_id_and_duplicate_guard(self):
        from app import main
        from fastapi import HTTPException
        from pydantic import ValidationError
        key='a'*32
        req=main.VideoStudioRequest(media_id='m',export_request_id=key)
        with self.assertRaises(ValidationError):
            main.VideoStudioRequest(media_id='m',export_request_id='../bad')
        async def worker(*args):
            pass
        with patch.object(main,'_v183_jobs',{}), patch.object(main,'_v183_tasks',set()), patch.object(main,'media_row',return_value={}), patch.object(main,'_v184_edit_worker',side_effect=worker):
            result=await main.v184_start_video_export(req,{'id':'alice'})
            self.assertEqual(result['job_id'],key)
            self.assertEqual(main.v183_slideshow_status(key,{'id':'alice'})['status'],'running')
            with self.assertRaises(HTTPException) as duplicate:
                await main.v184_start_video_export(req,{'id':'alice'})
            self.assertEqual(duplicate.exception.status_code,409)
            with self.assertRaises(HTTPException) as foreign:
                main.v183_slideshow_status(key,{'id':'bob'})
            self.assertEqual(foreign.exception.status_code,404)
            import asyncio
            await asyncio.sleep(0)
