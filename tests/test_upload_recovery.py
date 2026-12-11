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

    async def test_staged_import_uses_worker_and_bounded_reads(self):
        import io, tempfile, threading
        from pathlib import Path
        from starlette.datastructures import UploadFile
        from app.resource_limits import stage_media_upload
        from fastapi import HTTPException
        caller = threading.get_ident()
        reads = []
        class Source(io.BytesIO):
            def read(self, size=-1):
                reads.append((threading.get_ident(), size))
                return super().read(size)
        payload = b'x' * (4 * 1024 * 1024 + 17)
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            dest = root / 'staged'
            with patch('app.resource_limits.require_media_disk_space'):
                count = await stage_media_upload(UploadFile(Source(payload)), dest, root, len(payload))
                self.assertEqual(count, len(payload))
                self.assertEqual(dest.read_bytes(), payload)
                self.assertEqual(len(reads), 3)
                self.assertTrue(all(t != caller and n == 4 * 1024 * 1024 for t,n in reads))
                with self.assertRaises(HTTPException) as exc:
                    await stage_media_upload(UploadFile(Source(payload)), dest, root, len(payload)-1)
                self.assertEqual(exc.exception.status_code, 413)
                self.assertEqual(dest.stat().st_size, 4 * 1024 * 1024)
                self.assertEqual(await stage_media_upload(UploadFile(Source(b'')), dest, root, 1), 0)

    async def test_cancelled_worker_holds_import_slot_until_exit(self):
        import asyncio, threading
        from app.resource_limits import ImportAdmission, finish_media_worker
        from fastapi import HTTPException
        entered, release = threading.Event(), threading.Event()
        admission = ImportAdmission(1)
        def work():
            entered.set()
            if not release.wait(5):
                raise RuntimeError('test worker timeout')
            raise ValueError('worker failed after cancellation')
        async def run():
            with admission.acquire('owner'):
                await finish_media_worker(work)
        task = asyncio.create_task(run())
        try:
            self.assertTrue(await asyncio.to_thread(entered.wait, 2))
            for _ in range(2):
                task.cancel()
                await asyncio.sleep(0)
                self.assertFalse(task.done())
                with self.assertRaises(HTTPException) as exc:
                    with admission.acquire('other'):
                        pass
                self.assertEqual(exc.exception.status_code, 429)
        finally:
            release.set()
            with self.assertRaises(asyncio.CancelledError):
                await asyncio.wait_for(task, 3)
        with admission.acquire('other'):
            pass
        self.assertEqual(await finish_media_worker(lambda: 42), 42)
        with self.assertRaisesRegex(ValueError, 'normal failure'):
            await finish_media_worker(lambda: (_ for _ in ()).throw(ValueError('normal failure')))

    async def test_disk_exhaustion_at_open_or_close(self):
        import errno, io
        from unittest.mock import MagicMock
        from starlette.datastructures import UploadFile
        from app.resource_limits import stage_media_upload
        from fastapi import HTTPException
        for code in (errno.ENOSPC, errno.EDQUOT, errno.EIO):
            for phase in ('open', 'write', 'close'):
                with self.subTest(code=code, phase=phase):
                    destination = MagicMock()
                    handle = destination.open.return_value
                    error = OSError(code, 'simulated filesystem error')
                    if phase == 'open':
                        destination.open.side_effect = error
                    elif phase == 'write':
                        handle.__enter__.return_value.write.side_effect = error
                    else:
                        handle.__exit__.side_effect = error
                    with patch('app.resource_limits.require_media_disk_space'):
                        if code == errno.EIO:
                            with self.assertRaises(OSError):
                                await stage_media_upload(UploadFile(io.BytesIO(b'x')), destination, '.', 10)
                        else:
                            with self.assertRaises(HTTPException) as exc:
                                await stage_media_upload(UploadFile(io.BytesIO(b'x')), destination, '.', 10)
                            self.assertEqual(exc.exception.status_code, 507)
