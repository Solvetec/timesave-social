"""Real FFmpeg smoke tests for bounded clips and output format preservation."""
import asyncio, json, os, shutil, subprocess, tempfile, unittest
from pathlib import Path
from unittest.mock import patch, MagicMock

@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'system FFmpeg/ffprobe required')
class VideoStudioTest(unittest.TestCase):
    def test_slow_clip_and_recompression(self):
        with tempfile.TemporaryDirectory() as td:
            with patch.dict(os.environ, {'TIMESAVE_DATA_DIR':td}):
                from app import main
            root=Path(td)
            src=root/'source.mp4'
            subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','color=red:s=320x240:r=25:d=2','-f','lavfi','-i','color=blue:s=320x240:r=25:d=2','-f','lavfi','-i','sine=frequency=440:duration=4','-filter_complex','[0:v][1:v]concat=n=2:v=1:a=0[v]','-map','[v]','-map','2:a','-c:v','libx264','-threads','1','-c:a','aac',str(src)],check=True)
            req=main.VideoStudioRequest(media_id='test',seconds=1.5,playback_speed=.5,format='landscape')
            with patch.object(main,'MEDIA',root),patch.object(main,'media_row',return_value={'mime':'video/mp4','filename':src.name,'original_name':src.name}),patch.object(main,'dbconn',return_value=MagicMock()),patch.object(main,'_find_ffmpeg',return_value=shutil.which('ffmpeg')):
                result=asyncio.run(main._render_video_studio(req,{'id':'test'},lambda *args:None))
                out=root/(result['id']+'.mp4')
                def inspect(path):
                    return json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(path)]))
                info=inspect(out); video=next(s for s in info['streams'] if s['codec_type']=='video')
                self.assertEqual((video['width'],video['height']),(1280,720))
                self.assertAlmostEqual(float(info['format']['duration']),3,delta=.15)
                pixel=subprocess.check_output(['ffmpeg','-v','error','-ss','2.8','-i',str(out),'-vf','scale=1:1','-frames:v','1','-f','rawvideo','-pix_fmt','rgb24','-'])
                self.assertGreater(pixel[0],pixel[2])
                compressed=root/'compressed.mp4'
                main._compress_import_video(out,compressed,limit=2_000_000,target=1_000_000,preserve_studio_format=True)
                stream=next(s for s in inspect(compressed)['streams'] if s['codec_type']=='video')
                self.assertEqual((stream['width'],stream['height'],stream['r_frame_rate']),(1280,720,'25/1'))

    def test_long_audio_does_not_extend_video(self):
        from app import main
        with tempfile.TemporaryDirectory() as td:
            root=Path(td); src=root/'source.mp4'
            subprocess.run(['ffmpeg','-v','error','-y','-f','lavfi','-i','color=red:s=160x120:r=25:d=1.5','-f','lavfi','-i','sine=frequency=440:duration=3','-c:v','libx264','-threads','1','-c:a','aac',str(src)],check=True)
            with patch.object(main,'MEDIA',root),patch.object(main,'media_row',return_value={'mime':'video/mp4','filename':src.name,'original_name':src.name}),patch.object(main,'dbconn',return_value=MagicMock()):
                result=asyncio.run(main._render_video_studio(main.VideoStudioRequest(media_id='test',format='landscape'),{'id':'test'},lambda *args:None))
                self.assertAlmostEqual(result['seconds'],1.52,delta=.08)
                main._studio_verify_output(root/(result['id']+'.mp4'),1280,720,result['seconds'],True)
                with self.assertRaises(main.HTTPException): main._studio_verify_output(root/(result['id']+'.mp4'),720,1280,result['seconds'],True)
                with self.assertRaises(main.HTTPException): main._studio_verify_output(root/(result['id']+'.mp4'),1280,720,5,True)
                with self.assertRaises(main.HTTPException): main._studio_verify_output(root/(result['id']+'.mp4'),1280,720,result['seconds'],False)
                src.unlink()
                with self.assertRaises(main.HTTPException) as exc:
                    asyncio.run(main._render_video_studio(main.VideoStudioRequest(media_id='test'),{'id':'test'},lambda *args:None))
                self.assertEqual(exc.exception.status_code,404)
