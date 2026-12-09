import unittest
from unittest.mock import patch, AsyncMock
from app import main

class DiagnosticsTest(unittest.IsolatedAsyncioTestCase):
    async def test_observations_and_error_isolation(self):
        with patch.object(main, '_scheduler_diagnostics', {'last_loop_at': None, 'operations': {}}), patch.object(main,'CLOUD_MODE',False), patch.object(main,'poll_tiktok_pending',AsyncMock(__name__='poll_tiktok_pending',side_effect=RuntimeError('secret'))), patch.object(main,'poll_facebook_video_pending',AsyncMock(__name__='poll_facebook_video_pending')), patch.object(main,'process_due',AsyncMock(__name__='process_due')):
            main._scheduler_observe(None,None)
            await main._scheduler_publication_cycle()
            result=main.scheduler_diagnostics()
            self.assertTrue(result['last_loop_at'])
            self.assertEqual(result['operations']['poll_tiktok_pending']['state'],'error')
            self.assertEqual(result['operations']['process_due']['state'],'completed')
            self.assertNotIn('secret',str(result))
            result['operations'].clear()
            self.assertTrue(main.scheduler_diagnostics()['operations'])

    async def test_admin_only_and_disk_failure(self):
        with patch.object(main,'cloud_runtime_status',side_effect=lambda **kw: {}), patch.object(main.shutil,'disk_usage',side_effect=OSError):
            self.assertNotIn('scheduler_diagnostics',main.api_cloud_runtime({'id':'customer','role':'user'}))
            result=main.api_cloud_runtime({'id':'owner','role':'admin'})
            self.assertIn('scheduler_diagnostics',result)
            self.assertIsNone(result['storage_diagnostics'])
