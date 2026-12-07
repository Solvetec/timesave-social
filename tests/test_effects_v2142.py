import asyncio, shutil, subprocess, tempfile, unittest
from pathlib import Path
from unittest.mock import patch, MagicMock
from PIL import Image, ImageChops
from app import main

class TextEffectsTest(unittest.TestCase):
    def test_shadow_and_glow_change_pixels(self):
        with tempfile.TemporaryDirectory() as td:
            a,b=Path(td)/'a.png',Path(td)/'b.png'
            args=dict(title='TEST',box_opacity=0,stroke=False)
            main._video_studio_overlay(main.VideoTextLayer(**args),(720,720),a)
            main._video_studio_overlay(main.VideoTextLayer(**args,shadow_color='#ff0000',shadow_strength=8,glow_strength=8),(720,720),b)
            with Image.open(a) as plain, Image.open(b) as effects:
                self.assertIsNotNone(ImageChops.difference(plain.getchannel('A'),effects.getchannel('A')).getbbox())
                self.assertTrue(any(r>200 and g<20 and a>10 for r,g,b,a in effects.getdata()))
    @unittest.skipUnless(shutil.which('ffmpeg'),'FFmpeg required')
    def test_fade_export(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); src=root/'source.mp4'
            subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','color=black:s=160x120:r=25:d=2','-c:v','libx264','-threads','1',str(src)],check=True)
            req=main.VideoStudioRequest(media_id='x',format='square',text_layers=[main.VideoTextLayer(title='TEST',box_opacity=0,stroke=False,start_seconds=.2,end_seconds=1.8,text_fade=.5)])
            with patch.object(main,'MEDIA',root),patch.object(main,'media_row',return_value={'filename':src.name,'mime':'video/mp4','original_name':src.name}),patch.object(main,'dbconn',return_value=MagicMock()):
                result=asyncio.run(main._render_video_studio(req,{'id':'alice'},lambda *a:None))
            out=root/(result['id']+'.mp4')
            def peak(t):
                raw=subprocess.check_output(['ffmpeg','-v','error','-ss',str(t),'-i',str(out),'-frames:v','1','-f','rawvideo','-pix_fmt','gray','-'])
                return max(raw)
            self.assertLess(peak(0.08),30)
            self.assertGreater(peak(1),200)
            self.assertLess(peak(.4),peak(1)-50)
            self.assertLess(peak(1.6),peak(1)-50)
            self.assertLess(peak(1.92),30)
