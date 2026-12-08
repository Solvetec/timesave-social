import unittest, shutil, subprocess
from app.main import VideoStudioRequest
from pydantic import ValidationError

class CropTest(unittest.TestCase):
    def test_bounds_and_defaults(self):
        self.assertEqual(VideoStudioRequest(media_id='x').crop_x,50)
        for value in (-1,101):
            with self.assertRaises(ValidationError): VideoStudioRequest(media_id='x',crop_x=value)
    @unittest.skipUnless(shutil.which('ffmpeg'),'FFmpeg required')
    def test_crop_sides(self):
        for x in (0,100):
            frame=subprocess.check_output(['ffmpeg','-v','error','-f','lavfi','-i','color=red:s=320x180,drawbox=x=160:y=0:w=160:h=180:color=blue:t=fill','-filter_threads','1','-vf',f'scale=720:1280:force_original_aspect_ratio=increase:force_divisible_by=2,crop=720:1280:(iw-ow)*{x/100:.2f}:(ih-oh)*0.50,scale=1:1','-frames:v','1','-pix_fmt','rgb24','-f','rawvideo','-threads','1','-'])
            self.assertTrue(frame[0]>frame[2] if x==0 else frame[2]>frame[0])
