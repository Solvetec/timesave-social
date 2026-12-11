"""Bounded background diagnostic scan of scheduled jobs."""
from threading import Lock
from app.planning_checks import planning_warnings
import json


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
            prepared = []
            for job in jobs:
                owner = job['owner_id']
                ids = {job['media_id']}
                if job['platform']=='tiktok' and job['format']=='post':
                    try:
                        extra = json.loads(job.get('tiktok_photo_ids') or '[]')
                        if isinstance(extra,list):
                            ids.update(x for x in extra if isinstance(x,str))
                    except (ValueError,TypeError):
                        pass
                media = {}
                # Avoid backend parameter limits even with malformed legacy rows.
                for mid in ids:
                    r = db.execute('SELECT filename FROM media WHERE owner_id=? AND id=?',(owner,mid)).fetchone()
                    if r:
                        media[mid] = r['filename']
                row = db.execute("SELECT id,provider,status,expires_at,CASE WHEN COALESCE(refresh_enc,'')='' THEN 0 ELSE 1 END AS refresh_enc FROM connections WHERE owner_id=? AND id=?",(owner,job['connection_id'])).fetchone()
                prepared.append((job,media,{row['id']:dict(row)} if row else {}))
        prefix_ok = True
        if any(j['platform']=='tiktok' for j in jobs):
            try:
                prefix_check()
            except RuntimeError:
                prefix_ok = False
        from app.planning_notifications import store_warnings
        results = [(j, planning_warnings(j,m,a,file_ready,parse_date,prefix_ok)) for j,m,a in prepared]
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
