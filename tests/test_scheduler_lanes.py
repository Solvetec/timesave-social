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
        async def due(*args):
            await started.wait()
            published.set()
        async def maintenance(*args):
            maintained.set()
        async def fb():
            facebook.set()
        with patch.object(m,'CLOUD_MODE',False), patch.object(m,'MIGRATION_ACTIVE',False), patch.object(m,'_PUBLISH_WAKE',asyncio.Event()), patch.object(m,'poll_tiktok_pending',slow), patch.object(m,'_process_due_unlocked',due), patch.object(m,'poll_facebook_video_pending',fb), patch.object(m,'_scheduler_maintenance_cycle',maintenance):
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

    async def test_next_tiktok_pass_while_instagram_still_running(self):
        started = asyncio.Event()
        second = asyncio.Event()
        calls = 0
        async def due(group, slots):
            nonlocal calls
            if group == 'instagram':
                async with slots:
                    started.set()
                    await asyncio.Event().wait()
            elif group == 'tiktok':
                await started.wait()
                async with slots:
                    calls += 1
                    if calls == 1:
                        asyncio.get_running_loop().call_soon(m._signal_publication_lanes)
                    else:
                        second.set()
        with patch.object(m,'CLOUD_MODE',False), patch.object(m,'MIGRATION_ACTIVE',False), patch.object(m,'_PUBLISH_WAKE',asyncio.Event()), patch.object(m,'_process_due_unlocked',due), patch.object(m,'poll_tiktok_pending',AsyncMock()), patch.object(m,'poll_facebook_video_pending',AsyncMock()), patch.object(m,'_scheduler_maintenance_cycle',AsyncMock()), patch.object(m,'_planning_background_cycle',AsyncMock()):
            task = asyncio.create_task(m.scheduler_loop())
            try:
                await asyncio.wait_for(second.wait(),2)
            finally:
                task.cancel()
                with self.assertRaises(asyncio.CancelledError):
                    await task
            self.assertFalse(m._PUBLISH_LANE_WAKES)
