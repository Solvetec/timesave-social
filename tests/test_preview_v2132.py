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
