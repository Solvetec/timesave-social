import asyncio, json, shutil, subprocess, tempfile, unittest
from pathlib import Path
from unittest.mock import patch, MagicMock
from app import main

@unittest.skipUnless(shutil.which('ffmpeg') and shutil.which('ffprobe'), 'FFmpeg needed')
class AudioStudioTest(unittest.TestCase):
    def test_mix_and_mute_and_silent_source(self):
        with tempfile.TemporaryDirectory() as td:
            root=Path(td)
            for name, audio, length in [('source',True,2),('music',True,1),('silent',False,2)]:
                cmd=['ffmpeg','-v','error','-y','-f','lavfi','-i',f'color=red:s=160x120:r=25:d={length}']
                if audio: cmd+=['-f','lavfi','-i',f'sine=frequency={440 if name=="source" else 880}:duration={length}']
                subprocess.run(cmd+['-c:v','libx264','-threads','1','-c:a','aac',str(root/(name+'.mp4'))],check=True)
            def lookup(ident,owner):
                self.assertEqual(owner,'alice')
                return {'mime':'video/mp4','filename':ident+'.mp4','original_name':ident+'.mp4'}
            with patch.object(main,'MEDIA',root),patch.object(main,'media_row',side_effect=lookup),patch.object(main,'dbconn',return_value=MagicMock()):
                for source, music, volume, expected in [('source','music',100,True),('source',None,0,False),('silent','music',100,True),('silent',None,100,False)]:
                    req=main.VideoStudioRequest(media_id=source, music_media_id=music,audio_volume=volume,seconds=1.5,playback_speed=.5,format='landscape',audio_fade_in=.25,audio_fade_out=.25)
                    result=asyncio.run(main._render_video_studio(req,{'id':'alice'},lambda *a:None))
                    out=root/(result['id']+'.mp4')
                    info=json.loads(subprocess.check_output(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(out)]))
                    self.assertEqual(any(s['codec_type']=='audio' for s in info['streams']),expected)
                    self.assertAlmostEqual(float(info['format']['duration']),3,delta=.15)
                with self.assertRaises(main.HTTPException):
                    asyncio.run(main._render_video_studio(main.VideoStudioRequest(media_id='source',music_media_id='silent'),{'id':'alice'},lambda *a:None))
    def test_fades_fit_short_clip(self):
        req=main.VideoStudioRequest(media_id='x',audio_fade_in=10,audio_fade_out=10)
        self.assertEqual(main._studio_audio_fades(req,2),['afade=t=in:st=0:d=1.000000','afade=t=out:st=1.000000:d=1.000000'])
