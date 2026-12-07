import asyncio, shutil, subprocess, tempfile, unittest
from pathlib import Path
from unittest.mock import patch, MagicMock
from pydantic import ValidationError
from PIL import Image
from app import main

class DesignTest(unittest.TestCase):
    def test_bounds_and_outline(self):
        for kw in ({'outline_width':9},{'outline_color':'red'}):
            with self.assertRaises(ValidationError): main.VideoTextLayer(**kw)
        for kw in ({'frame_width':6},{'frame_color':'red'}):
            with self.assertRaises(ValidationError): main.VideoStudioRequest(media_id='x',**kw)
        with tempfile.TemporaryDirectory() as td:
            p=Path(td)/'text.png'
            main._video_studio_overlay(main.VideoTextLayer(title='♥ STAR',box_opacity=0,outline_color='#ff0000',outline_width=5),(720,1280),p)
            with Image.open(p) as im:
                self.assertIn((255,0,0,255),im.getdata())
    @unittest.skipUnless(shutil.which('ffmpeg'),'FFmpeg needed')
    def test_real_frame_export(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); src=root/'source.mp4'
            subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','color=blue:s=160x120:r=25:d=1.5','-c:v','libx264','-threads','1',str(src)],check=True)
            with patch.object(main,'MEDIA',root),patch.object(main,'media_row',return_value={'filename':src.name,'mime':'video/mp4','original_name':src.name}),patch.object(main,'dbconn',return_value=MagicMock()):
                result=asyncio.run(main._render_video_studio(main.VideoStudioRequest(media_id='x',format='landscape',frame_width=3,frame_color='#ff0000'),{'id':'alice'},lambda *a:None))
                raw=subprocess.check_output(['ffmpeg','-v','error','-i',str(root/(result['id']+'.mp4')),'-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'])
                self.assertGreater(raw[0],200)
                self.assertLess(raw[2],50)
                i=(360*1280+640)*3
                self.assertGreater(raw[i+2],200)
