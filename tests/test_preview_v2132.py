import tempfile, unittest, time, json
from pathlib import Path
from unittest.mock import patch
from fastapi import FastAPI, HTTPException
from fastapi.testclient import TestClient
from app import main

class PreviewTest(unittest.TestCase):
    def test_scoped_range_and_expiration(self):
        with tempfile.TemporaryDirectory() as td:
            path=Path(td)/'test.mp4'; path.write_bytes(bytes(range(100)))
            def lookup(ident,owner):
                if (ident,owner)!=('one','alice'): raise HTTPException(404)
                return {'filename':path.name,'mime':'video/mp4'}
            api=FastAPI(); api.add_api_route('/api/media/{ident}/preview-stream',main.media_preview_stream,methods=['GET'])
            with patch.object(main,'MEDIA',Path(td)),patch.object(main,'media_row',side_effect=lookup):
                url=main.media_preview_ticket('one',{'id':'alice'})['url']
                client=TestClient(api)
                response=client.get(url,headers={'Range':'bytes=10-19'})
                self.assertEqual(response.status_code,206)
                self.assertEqual(response.content,bytes(range(10,20)))
                self.assertEqual(response.headers['cache-control'],'private, no-store')
                self.assertEqual(client.get(url.replace('/one/','/two/')).status_code,403)
                self.assertEqual(client.get(url.replace('ticket=g','ticket=x',1)).status_code,403)
                expired=main.CIPHER.encrypt_at_time(json.dumps(['studio-preview-v1','alice','one']).encode(),int(time.time())-7201).decode()
                self.assertEqual(client.get('/api/media/one/preview-stream',params={'ticket':expired}).status_code,403)
                with self.assertRaises(HTTPException): main.media_preview_ticket('one',{'id':'bob'})

    def test_thumbnail_concurrent_cache_and_missing_original(self):
        from concurrent.futures import ThreadPoolExecutor
        from PIL import Image
        with tempfile.TemporaryDirectory() as td:
            root = Path(td)
            source = root / 'picture.png'
            Image.new('RGB', (400, 600), 'red').save(source)
            row = {'id':'test', 'filename':source.name, 'mime':'image/png'}
            with patch.object(main,'MEDIA',root), patch.object(main,'DATA',root), patch.object(main,'media_row',return_value=row), patch.object(main,'_atomic_save_jpeg',wraps=main._atomic_save_jpeg) as save:
                with ThreadPoolExecutor(max_workers=4) as pool:
                    results = list(pool.map(lambda _: main.media_thumbnail('test', {'id':'alice'}), range(8)))
                self.assertEqual(save.call_count,1)
                self.assertTrue(all(r.headers['cache-control']=='private, no-store' for r in results))
                with Image.open(root/'thumbs'/'test.jpg') as preview:
                    self.assertLessEqual(preview.width,260)
                    self.assertLessEqual(preview.height,350)
                (root/'thumbs'/'test.jpg').write_bytes(b'')
                main.media_thumbnail('test',{'id':'alice'})
                self.assertEqual(save.call_count,2)
                source.unlink()
                with self.assertRaises(HTTPException) as exc:
                    main.media_thumbnail('test',{'id':'alice'})
                self.assertEqual(exc.exception.status_code,404)
