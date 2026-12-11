import unittest
from unittest.mock import patch, AsyncMock
import httpx
from test_oauth_security import m

class UploadRecoveryTests(unittest.IsolatedAsyncioTestCase):
    def test_tiktok_ownership_is_manual(self):
        with patch.object(m,'media_base',return_value='https://app.example.org'):
            with self.assertRaisesRegex(RuntimeError,'MANUAL:.*app.example.org'):
                m.tiktok_response(httpx.Response(403,json={'error':{'code':'url_ownership_unverified'}}))

    async def test_instagram_500_eligible_for_fallback(self):
        import tempfile
        from pathlib import Path
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'video.mp4'; p.write_bytes(b'video')
            with patch.object(m,'instagram_binary_upload',return_value=httpx.Response(500,json={'debug_info':{'type':'ProcessingFailedError'}})):
                with self.assertRaises(m.InstagramTransferRejected):
                    await m.instagram_upload_file(None,'token','https://rupload.facebook.com/example',p)

    async def test_instagram_alternate_container_retry(self):
        with self.assertRaises(m.SafePublicationRetry):
            m.instagram_require_ok(httpx.Response(503), 'Alternativer Video-Container')
