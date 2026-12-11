import asyncio
import unittest
from unittest.mock import patch, AsyncMock
from test_oauth_security import m

class SchedulerLaneTests(unittest.IsolatedAsyncioTestCase):
    async def test_slow_confirmation_does_not_block_publication_or_maintenance(self):
        started = asyncio.Event()
        published = asyncio.Event()
        maintained = asyncio.Event()
        facebook = asyncio.Event()
        stopped = asyncio.Event()
        async def slow():
            started.set()
            try:
                await asyncio.Event().wait()
            finally:
                stopped.set()
        async def due():
            await started.wait()
            published.set()
        async def maintenance(*args):
            maintained.set()
        async def fb():
            facebook.set()
        with patch.object(m,'CLOUD_MODE',False), patch.object(m,'MIGRATION_ACTIVE',False), patch.object(m,'_PUBLISH_WAKE',asyncio.Event()), patch.object(m,'poll_tiktok_pending',slow), patch.object(m,'process_due',due), patch.object(m,'poll_facebook_video_pending',fb), patch.object(m,'_scheduler_maintenance_cycle',maintenance):
            task = asyncio.create_task(m.scheduler_loop())
            try:
                await asyncio.wait_for(asyncio.gather(published.wait(),maintained.wait(),facebook.wait()),2)
            finally:
                task.cancel()
                with self.assertRaises(asyncio.CancelledError):
                    await task
            self.assertTrue(stopped.is_set())

    async def test_failed_operation_has_independent_backoff(self):
        recovery = {}
        bad = AsyncMock(side_effect=RuntimeError('test'))
        good = AsyncMock()
        with patch.object(m,'CLOUD_MODE',False):
            await m._scheduler_publication_cycle(recovery,(('bad_test',bad),('good_test',good)))
            await m._scheduler_publication_cycle(recovery,(('bad_test',bad),('good_test',good)))
        self.assertEqual(bad.await_count,1)
        self.assertEqual(good.await_count,2)
