import tempfile, unittest, subprocess, shutil
from pathlib import Path
from unittest.mock import patch
from fastapi import HTTPException
from app import main

@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'FFmpeg required')
class AnalysisTests(unittest.TestCase):
    def test_real_video_with_and_without_audio(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            for audio in (False,True):
                path=root/f'{audio}.mp4'
                cmd=['ffmpeg','-v','error','-y','-f','lavfi','-i','color=blue:s=320x240:r=25:d=1']
                if audio: cmd+=['-f','lavfi','-i','sine=frequency=440:duration=1','-c:a','aac']
                subprocess.run(cmd+['-c:v','libx264','-threads','1','-t','1',str(path)],check=True)
                with patch.object(main,'MEDIA',root),patch.object(main,'media_row',return_value={'mime':'video/mp4','filename':path.name}) as lookup:
                    result=main.media_analysis('id',{'id':'owner'})
                    lookup.assert_called_once_with('id','owner')
                    self.assertEqual(result['has_audio'],audio)
                    self.assertEqual((result['width'],result['height'],result['fps']),(320,240,25))
                    self.assertAlmostEqual(result['duration'],1,places=1)
    def test_probe_failure_not_reported_as_silent(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); (root/'bad.mp4').touch()
            with patch.object(main,'MEDIA',root),patch.object(main,'media_row',return_value={'mime':'video/mp4','filename':'bad.mp4'}),patch.object(main,'telegram_story_probe',return_value={}):
                with self.assertRaises(HTTPException) as e: main.media_analysis('id',{'id':'owner'})
                self.assertEqual(e.exception.status_code,422)
