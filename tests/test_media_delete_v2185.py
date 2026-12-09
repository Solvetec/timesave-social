import sqlite3
import tempfile
import unittest
from contextlib import contextmanager, closing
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

class MediaReferenceLockTest(unittest.TestCase):
    def test_missing_and_foreign_media_rejected(self):
        with closing(sqlite3.connect(':memory:')) as db, db:
            db.execute('CREATE TABLE media(id TEXT PRIMARY KEY, owner_id TEXT)')
            db.execute('INSERT INTO media VALUES(?,?)', ('a', 'owner'))
            main._lock_media_references(db, 'owner', ['a', 'a'])
            for owner, mid in [('other', 'a'), ('owner', 'b')]:
                with self.assertRaises(HTTPException) as err:
                    main._lock_media_references(db, owner, [mid])
                self.assertEqual(err.exception.status_code, 409)

    def test_concurrent_delete_then_reference(self):
        import threading
        with tempfile.TemporaryDirectory() as tmp:
            path = Path(tmp) / 'race.sqlite'
            with closing(sqlite3.connect(path)) as db, db:
                db.execute('CREATE TABLE media(id TEXT PRIMARY KEY, owner_id TEXT)')
                db.execute('INSERT INTO media VALUES(?,?)', ('a', 'owner'))
            attempted = threading.Event()
            result = []
            def reference():
                with closing(sqlite3.connect(path, timeout=5)) as db, db:
                    attempted.set()
                    try:
                        main._lock_media_references(db, 'owner', ['a'])
                        result.append('accepted')
                    except HTTPException as exc:
                        result.append(exc.status_code)
            with closing(sqlite3.connect(path)) as db, db:
                db.execute('DELETE FROM media WHERE id=?', ('a',))
                worker = threading.Thread(target=reference)
                worker.start()
                self.assertTrue(attempted.wait(2))
            worker.join(6)
            self.assertFalse(worker.is_alive())
            self.assertEqual(result, [409])

class LaunchPlatformTest(unittest.TestCase):
    def test_linkedin_not_available(self):
        import asyncio
        self.assertNotIn('linkedin', main.PROVIDERS)
        self.assertNotIn('linkedin', main.provider_info())
        with self.assertRaises(HTTPException) as exc:
            main.oauth_start('linkedin', {'id':'owner'})
        self.assertEqual(exc.exception.status_code,410)
        with self.assertRaisesRegex(RuntimeError,'LinkedIn'):
            asyncio.run(main.dispatch({'platform':'linkedin'},None))
