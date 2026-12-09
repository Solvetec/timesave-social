import sqlite3
import tempfile
import unittest
from contextlib import contextmanager
from pathlib import Path
from unittest.mock import patch
from fastapi import HTTPException
from app import main

class MediaDeletionTest(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(':memory:')
        self.addCleanup(self.db.close)
        self.db.row_factory = sqlite3.Row
        self.db.executescript('''CREATE TABLE media(id TEXT, owner_id TEXT, filename TEXT);
        CREATE TABLE jobs(media_id TEXT, owner_id TEXT, tiktok_photo_ids TEXT);
        CREATE TABLE designs(source_media_id TEXT, output_media_id TEXT);
        CREATE TABLE draft_media(media_id TEXT);
        CREATE TABLE cloud_media(media_id TEXT);''')
        self.ident = 'a'*32
        self.name = self.ident+'.jpg'
        self.db.execute('INSERT INTO media VALUES(?,?,?)',(self.ident,'owner',self.name))
        self.tmp = tempfile.TemporaryDirectory(); self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.file = self.root/self.name; self.file.write_bytes(b'original')
        @contextmanager
        def conn():
            with self.db: yield self.db
        for key,value in [('dbconn',conn),('MEDIA',self.root),('DATA',self.root)]:
            p=patch.object(main,key,value); p.start(); self.addCleanup(p.stop)
    def delete(self):
        return main.delete_unused_media(self.ident,{'id':'owner'})
    def test_invalid_carousel_blocks_deletion(self):
        for raw in ('null','{}','[1]','not-json','["'+self.ident+'"]'):
            with self.subTest(raw=raw):
                self.db.execute('DELETE FROM jobs')
                self.db.execute('INSERT INTO jobs VALUES(?,?,?)',('other','owner',raw)); self.db.commit()
                with self.assertRaises(HTTPException) as err: self.delete()
                self.assertEqual(err.exception.status_code,409)
                self.assertTrue(self.file.exists())
    def test_shared_original_preserved(self):
        self.db.execute('INSERT INTO media VALUES(?,?,?)',('b'*32,'other',self.name))
        self.db.execute('INSERT INTO jobs VALUES(?,?,?)',('other','other','null')); self.db.commit()
        self.assertTrue(self.delete()['ok']); self.assertTrue(self.file.exists())
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM media').fetchone()[0],1)
    def test_cleanup_failure_reports_committed_deletion(self):
        self.db.commit()
        with patch.object(Path,'unlink',side_effect=PermissionError):
            self.assertTrue(self.delete()['cleanup_pending'])
        self.assertEqual(self.db.execute('SELECT COUNT(*) FROM media').fetchone()[0],0)
