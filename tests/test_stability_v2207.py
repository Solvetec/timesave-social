import tempfile
import unittest
from pathlib import Path
from unittest.mock import AsyncMock, patch
from PIL import Image
from fastapi import HTTPException
from app import main

class StabilityTest(unittest.IsolatedAsyncioTestCase):
    async def test_maintenance_isolates_platform_failure(self):
        with patch.object(main,'CLOUD_MODE',False), patch.object(main,'MIGRATION_ACTIVE',False), patch.object(main,'refresh_meta_sessions_auto',AsyncMock(side_effect=RuntimeError)), patch.object(main,'refresh_instagram_direct_accounts_auto',AsyncMock()) as instagram, patch.object(main,'refresh_threads_accounts_auto',AsyncMock()) as threads, patch.object(main,'_cleanup_expired_sessions') as sessions, patch.object(main,'_cleanup_stale_files') as files:
            await main._scheduler_maintenance_cycle()
            instagram.assert_awaited_once(); threads.assert_awaited_once(); sessions.assert_called_once(); files.assert_called_once()
            self.assertEqual(main.scheduler_diagnostics()['operations']['refresh_meta']['state'],'error')
    def test_image_validation_and_conversion(self):
        with tempfile.TemporaryDirectory() as td:
            path=Path(td)/'image.webp'
            Image.new('RGB',(16,12),'red').save(path,'WEBP')
            converted=main._prepare_import_image(path,'image/webp')
            with Image.open(converted) as image:
                self.assertEqual(image.format,'JPEG'); self.assertEqual(image.size,(16,12))
            with self.assertRaises(HTTPException):
                main._prepare_import_image(path,'image/png')
            path.write_bytes(b'broken')
            with self.assertRaises(HTTPException):
                main._prepare_import_image(path,'image/webp')
