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
        async def maintenance(*args, **kwargs):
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

    async def test_local_cleanup_runs_during_slow_provider_refresh(self):
        entered = asyncio.Event()
        cleaned = asyncio.Event()
        loop = asyncio.get_running_loop()
        def cleanup():
            loop.call_soon_threadsafe(cleaned.set)
        async def slow_refresh():
            entered.set()
            await asyncio.Event().wait()
        with patch.object(m,'CLOUD_MODE',False), patch.object(m,'MIGRATION_ACTIVE',False), patch.object(m,'refresh_meta_sessions_auto',slow_refresh), patch.object(m,'_cleanup_expired_sessions',cleanup), patch.object(m,'_cleanup_stale_files'), patch.object(m._video_journal,'cleanup'), patch.object(m,'_process_due_unlocked',AsyncMock()), patch.object(m,'poll_tiktok_pending',AsyncMock()), patch.object(m,'poll_facebook_video_pending',AsyncMock()), patch.object(m,'_planning_background_cycle',AsyncMock()):
            task = asyncio.create_task(m.scheduler_loop())
            try:
                await asyncio.wait_for(asyncio.gather(entered.wait(), cleaned.wait()), 2)
                self.assertFalse(task.done())
            finally:
                task.cancel()
                with self.assertRaises(asyncio.CancelledError):
                    await task
            self.assertFalse(m._PUBLISH_LANE_WAKES)

    async def test_local_cleanup_respects_migration_and_backoff(self):
        deadlines = {}
        with patch.object(m,'CLOUD_MODE',True), patch.object(m,'cloud_publishing_enabled',return_value=False), patch.object(m,'MIGRATION_ACTIVE',False), patch.object(m,'_cleanup_expired_sessions',side_effect=RuntimeError('test')) as sessions, patch.object(m,'_cleanup_stale_files') as files, patch.object(m._video_journal,'cleanup') as history:
            await m._scheduler_maintenance_cycle(deadlines, local=True)
            await m._scheduler_maintenance_cycle(deadlines, local=True)
            self.assertEqual((sessions.call_count, files.call_count, history.call_count), (1,1,1))
            self.assertLess(deadlines['cleanup_sessions'], deadlines['cleanup_files'])
            with patch.object(m,'MIGRATION_ACTIVE',True):
                await m._scheduler_maintenance_cycle({}, local=True)
            self.assertEqual((sessions.call_count, files.call_count, history.call_count), (1,1,1))

    async def test_telegram_lane_does_not_block_other_providers(self):
        entered = asyncio.Event()
        progressed = asyncio.Event()
        async def due(group, slots):
            if group == 'telegram':
                async with slots:
                    entered.set()
                    await asyncio.Event().wait()
            elif group == 'other':
                await entered.wait()
                async with slots:
                    progressed.set()
        with patch.object(m,'CLOUD_MODE',False), patch.object(m,'MIGRATION_ACTIVE',False), patch.object(m,'_process_due_unlocked',due), patch.object(m,'poll_tiktok_pending',AsyncMock()), patch.object(m,'poll_facebook_video_pending',AsyncMock()), patch.object(m,'_scheduler_maintenance_cycle',AsyncMock()), patch.object(m,'_planning_background_cycle',AsyncMock()):
            task = asyncio.create_task(m.scheduler_loop())
            try:
                await asyncio.wait_for(progressed.wait(),2)
            finally:
                task.cancel()
                with self.assertRaises(asyncio.CancelledError):
                    await task
        self.assertEqual(m._publication_group('telegram_story'),'telegram')
        self.assertEqual(m._publication_group('telegram'),'telegram')
        self.assertEqual(m._publication_group('youtube'),'other')


class CapacityDiagnosticTests(unittest.TestCase):
    def test_capacity_freshness_and_valid_sample_counts(self):
        from app.runtime_metrics import CapacityMonitor
        monitor = CapacityMonitor(capacity=2)
        self.assertIsNone(monitor.summary()['sample_age_seconds'])
        self.assertFalse(monitor.summary()['sampling_stale'])
        with patch('app.runtime_metrics.time.monotonic', return_value=100):
            monitor.record({'sampled_at': 900, 'memory_percent': 90}, None)
            monitor.record({'sampled_at': 901, 'cpu_percent': 0}, 0)
        with patch('app.runtime_metrics.time.monotonic', return_value=279):
            summary = monitor.summary()
            self.assertFalse(summary['sampling_stale'])
            self.assertEqual(summary['sample_age_seconds'], 179)
            self.assertEqual((summary['valid_memory_samples'], summary['valid_cpu_samples'], summary['valid_disk_samples']), (1, 1, 1))
            self.assertIn('memory', summary['active_warnings'])
        with patch('app.runtime_metrics.time.monotonic', return_value=280):
            self.assertTrue(monitor.summary()['sampling_stale'])
            monitor.record({'sampled_at': 800}, None)
            summary = monitor.summary()
            self.assertFalse(summary['sampling_stale'])
            self.assertEqual(summary['valid_memory_samples'], 0)
            self.assertIsNone(summary['peak_memory_percent'])
            self.assertIn('memory', summary['active_warnings'])

    def test_capacity_missing_initial_and_invalid_samples(self):
        from app.runtime_metrics import CapacityMonitor
        with patch('app.runtime_metrics.time.monotonic', return_value=100):
            monitor = CapacityMonitor()
        with patch('app.runtime_metrics.time.monotonic', return_value=279):
            self.assertFalse(monitor.summary()['sampling_unavailable'])
        with patch('app.runtime_metrics.time.monotonic', return_value=280):
            self.assertTrue(monitor.summary()['sampling_unavailable'])
            monitor.record({'sampled_at': 1}, None)
            self.assertTrue(monitor.summary()['sampling_unavailable'])
            self.assertFalse(monitor.summary()['sampling_stale'])
            monitor.record({'sampled_at': 2, 'cpu_percent': 0}, None)
            self.assertFalse(monitor.summary()['sampling_unavailable'])
        with patch('app.runtime_metrics.time.monotonic', return_value=460):
            monitor.record({'sampled_at': 3}, None)
            self.assertTrue(monitor.summary()['sampling_unavailable'])
