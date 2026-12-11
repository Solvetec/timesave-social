import unittest
from datetime import datetime, timezone, timedelta
from app.publication_retry import retry_time, tiktok_retryable_failure, DELAYS

class RetryTests(unittest.TestCase):
    def test_backoff(self):
        start=datetime(2026,12,11,tzinfo=timezone.utc)
        for i, delay in enumerate(DELAYS):
            self.assertEqual(datetime.fromisoformat(retry_time(i,start)),start+timedelta(seconds=delay))
        self.assertIsNone(retry_time(5,start))
    def test_only_confirmed_internal_failure(self):
        self.assertTrue(tiktok_retryable_failure('FAILED','internal'))
        for state, reason in [('PROCESSING_DOWNLOAD','internal'),('FAILED','auth_removed'),('FAILED','spam_risk'),('FAILED','video_pull_failed'),('PUBLISH_COMPLETE','internal')]:
            self.assertFalse(tiktok_retryable_failure(state,reason))
