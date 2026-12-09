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
