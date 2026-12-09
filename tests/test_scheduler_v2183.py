import asyncio
import sqlite3
import unittest
from contextlib import contextmanager
from unittest.mock import AsyncMock, patch
from app import main

class SchedulerRecoveryTest(unittest.IsolatedAsyncioTestCase):
    async def test_cancelled_publication_requires_review(self):
        db = sqlite3.connect(':memory:')
        db.row_factory = sqlite3.Row
        self.addCleanup(db.close)
        db.executescript('''CREATE TABLE jobs(id TEXT, status TEXT, due_at TEXT, retry_at TEXT, position INTEGER, media_id TEXT, owner_id TEXT, retry_attempts INTEGER, result TEXT, platform TEXT, series_id TEXT, connection_id TEXT);
        INSERT INTO jobs VALUES ('job-test','scheduled','2020-01-01',NULL,0,'media','owner',0,'','telegram',NULL,NULL);''')
        @contextmanager
        def conn():
            with db: yield db
        with patch.object(main,'dbconn',conn), patch.object(main,'CLOUD_MODE',False), patch.object(main,'media_row',return_value={}), patch.object(main,'dispatch',AsyncMock(side_effect=asyncio.CancelledError)) as dispatch:
            with self.assertRaises(asyncio.CancelledError):
                await main._process_due_unlocked()
            self.assertEqual(db.execute('SELECT status FROM jobs').fetchone()[0],'needs_review')
            self.assertNotIn('job-test',main._PUBLISH_PROGRESS)
            await main._process_due_unlocked()
            self.assertEqual(dispatch.await_count,1)

    async def test_poll_failure_does_not_block_other_operations(self):
        with patch.object(main,'CLOUD_MODE',False), patch.object(main,'poll_tiktok_pending',AsyncMock(side_effect=RuntimeError)), patch.object(main,'poll_facebook_video_pending',AsyncMock()) as facebook, patch.object(main,'process_due',AsyncMock()) as due:
            await main._scheduler_publication_cycle()
            facebook.assert_awaited_once()
            due.assert_awaited_once()

    async def test_cancellation_stops_cycle(self):
        with patch.object(main,'CLOUD_MODE',False), patch.object(main,'poll_tiktok_pending',AsyncMock(side_effect=asyncio.CancelledError)), patch.object(main,'poll_facebook_video_pending',AsyncMock()) as facebook:
            with self.assertRaises(asyncio.CancelledError):
                await main._scheduler_publication_cycle()
            facebook.assert_not_awaited()
