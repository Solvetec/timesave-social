import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path
from app.video_format import import_scale_filter


@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'FFmpeg/ffprobe required')
class VideoFormatTests(unittest.TestCase):
    def test_real_encodes(self):
        cases = [(2560,1440,1080,1920,1920,1080,60), (1440,2560,1080,1920,1080,1920,24),
                 (640,360,1080,1920,640,360,15), (1600,1600,720,1280,720,720,25),
                 (1920,1080,720,1280,1280,720,30)]
        with tempfile.TemporaryDirectory() as td:
            for w,h,short,long,ew,eh,fps in cases:
                with self.subTest(size=(w,h),fps=fps):
                    out=Path(td)/'test.mp4'
                    subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i',f'color=s={w}x{h}:r={fps}', '-t','0.3','-filter_threads','1','-vf',import_scale_filter(short,long),'-fpsmax','30','-c:v','libx264','-threads','1','-preset','ultrafast',str(out)],check=True,timeout=30)
                    stream=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-of','json',str(out)]))['streams'][0]
                    self.assertEqual((stream['width'],stream['height']),(ew,eh))
                    n,d=map(int,stream['r_frame_rate'].split('/'))
                    self.assertEqual(n/d,min(fps,30))
