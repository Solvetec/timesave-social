"""Bounded background diagnostic scan of scheduled jobs."""
from threading import Lock
from collections import defaultdict
from functools import lru_cache
from app.planning_checks import planning_warnings
import json


def _load_references(db, select, owner, ids):
    # Keep below SQLite parameter limits; also avoids oversized PG queries.
    ids = list(ids)
    for offset in range(0, len(ids), 200):
        chunk = ids[offset:offset+200]
        marks = ','.join('?' for _ in chunk)
        yield from db.execute(f'{select} WHERE owner_id=? AND id IN ({marks})', (owner, *chunk))


class PlanningMonitor:
    def __init__(self):
        self.lock = Lock()
        self.cursor = None
        self.checked = self.warned = 0
        self.last = None

    def snapshot(self):
        with self.lock:
            return dict(self.last) if self.last else None

    def scan(self, dbconn, file_ready, parse_date, prefix_check, now, batch_size=100):
        # Only one lane writes the scan state. Commit progress only after success.
        with dbconn() as db:
            sql = "SELECT id,owner_id,media_id,connection_id,platform,format,status,due_at,tiktok_photo_ids,tiktok_approved FROM jobs WHERE status='scheduled'"
            args = []
            if self.cursor is not None:
                sql += ' AND id > ?'
                args.append(self.cursor)
            jobs = [dict(r) for r in db.execute(sql+' ORDER BY id LIMIT ?', (*args,batch_size))]
            # Load only referenced records, in bounded tenant-scoped batches.
            # Repeated media/account references are fetched once per scan batch.
            media_ids, account_ids = defaultdict(set), defaultdict(set)
            for job in jobs:
                owner = job['owner_id']
                media_ids[owner].add(job['media_id'])
                if job['connection_id'] is not None:
                    account_ids[owner].add(job['connection_id'])
                if job['platform']=='tiktok' and job['format']=='post':
                    try:
                        extra = json.loads(job.get('tiktok_photo_ids') or '[]')
                        if isinstance(extra,list):
                            media_ids[owner].update(x for x in extra if isinstance(x,str))
                    except (ValueError,TypeError):
                        pass
            media_by_owner, accounts_by_owner = {}, {}
            for owner, ids in media_ids.items():
                media_by_owner[owner] = {r['id']: r['filename'] for r in
                    _load_references(db, 'SELECT id,filename FROM media', owner, ids)}
            for owner, ids in account_ids.items():
                accounts_by_owner[owner] = {r['id']: dict(r) for r in
                    _load_references(db, "SELECT id,provider,status,expires_at,CASE WHEN COALESCE(refresh_enc,'')='' THEN 0 ELSE 1 END AS refresh_enc FROM connections", owner, ids)}
        prefix_ok = True
        if any(j['platform']=='tiktok' for j in jobs):
            try:
                prefix_check()
            except RuntimeError:
                prefix_ok = False
        from app.planning_notifications import store_warnings
        # Do not keep file status across batches: missing/restored files must
        # be detected on the next pass. Bound the cache even for legacy rows.
        ready = lru_cache(maxsize=4096)(file_ready)
        results = [(j, planning_warnings(j, media_by_owner[j['owner_id']],
                    accounts_by_owner.get(j['owner_id'], {}), ready, parse_date, prefix_ok)) for j in jobs]
        if results:
            checked_at = now()
            with dbconn() as db:
                for job, warnings in results:
                    store_warnings(db, job, warnings, checked_at)
        warned = sum(bool(warnings) for _,warnings in results)
        self.checked += len(jobs)
        self.warned += warned
        if len(jobs) < batch_size:
            with self.lock:
                self.last = {'completed_at':now(),'checked':self.checked,'warned':self.warned}
            self.cursor = None
            self.checked = self.warned = 0
        else:
            self.cursor = jobs[-1]['id']
        return len(jobs) == batch_size
