import unittest, tempfile, subprocess, shutil, asyncio
from pathlib import Path
from unittest.mock import patch, MagicMock
from pydantic import ValidationError
from app import main

class CreativeTest(unittest.TestCase):
    def test_bounds_and_defaults(self):
        r=main.VideoStudioRequest(media_id='x')
        self.assertEqual((r.brightness,r.contrast,r.saturation),(0,100,100))
        for k,v in [('brightness',31),('contrast',69),('saturation',161)]:
            with self.assertRaises(ValidationError): main.VideoStudioRequest(media_id='x',**{k:v})
    @unittest.skipUnless(shutil.which('ffmpeg'), 'FFmpeg needed')
    def test_real_color_export(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); src=root/'source.mp4'
            subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','color=red:s=160x120:r=25:d=1.5','-c:v','libx264','-threads','1',str(src)],check=True)
            with patch.object(main,'MEDIA',root),patch.object(main,'media_row',return_value={'filename':src.name,'mime':'video/mp4','original_name':src.name}),patch.object(main,'dbconn',return_value=MagicMock()):
                req=main.VideoStudioRequest(media_id='x',format='landscape',brightness=10,contrast=110,saturation=0)
                result=asyncio.run(main._render_video_studio(req,{'id':'alice'},lambda *a:None))
                pix=subprocess.check_output(['ffmpeg','-v','error','-i',str(root/(result['id']+'.mp4')),'-vf','scale=1:1','-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'])
                self.assertLessEqual(max(pix)-min(pix),3)
