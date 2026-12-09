"""Bounded, owner-fair admission for studio jobs in the single web worker."""
import asyncio
import json
import logging
import os
from datetime import datetime, timedelta, timezone
from fastapi import HTTPException

log = logging.getLogger(__name__)


def _env_int(name: str, default: int, low: int, high: int) -> int:
    try:
        val = int(os.getenv(name, str(default)).strip())
    except Exception:
        val = default
    return max(low, min(high, val))


class VideoJournal:
    """Durable status only: interrupted work is never replayed implicitly."""
    def __init__(self, dbconn):
        self.dbconn = dbconn

    def initialize(self):
        with self.dbconn() as db:
            db.execute("CREATE TABLE IF NOT EXISTS studio_job_history (id TEXT PRIMARY KEY, owner_id TEXT NOT NULL, status TEXT NOT NULL, payload TEXT NOT NULL, updated_at TEXT NOT NULL)")
            db.execute("CREATE INDEX IF NOT EXISTS idx_studio_history_updated ON studio_job_history(updated_at)")
            db.execute("UPDATE studio_job_history SET status='error', payload=?, updated_at=? WHERE status IN ('queued','running')", (json.dumps({'status': 'error', 'message': 'Serverneustart: Auftrag unterbrochen. Bitte Mediathek prüfen und bei Bedarf neu starten.', 'progress': 0}), self.now()))
        self.cleanup()

    @staticmethod
    def now():
        return datetime.now(timezone.utc).isoformat()

    def cleanup(self):
        with self.dbconn() as db:
            db.execute("DELETE FROM studio_job_history WHERE status IN ('done','error') AND updated_at < ?", ((datetime.now(timezone.utc)-timedelta(days=7)).isoformat(),))

    def save(self, job, entry, *, new=False):
        # Persist only state and output identifiers, not requests, names or raw errors.
        status = entry['status']
        payload = {k: entry[k] for k in ('status', 'progress', 'id', 'duration', 'saved_seconds', 'new_duration', 'cuts') if k in entry}
        payload['message'] = {'queued': 'Videoauftrag wartet.', 'running': 'Video wird verarbeitet.', 'done': 'Videoauftrag abgeschlossen. Bitte Mediathek prüfen.', 'error': 'Videoauftrag fehlgeschlagen oder unterbrochen. Bitte Mediathek prüfen.'}[status]
        if isinstance(entry.get('clips'), list):
            payload['clips'] = [{k: c[k] for k in ('id', 'size_mb', 'duration') if k in c} for c in entry['clips']]
        with self.dbconn() as db:
            if new:
                result = db.execute("INSERT INTO studio_job_history(id,owner_id,status,payload,updated_at) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING", (job,entry['owner'],status,json.dumps(payload),self.now()))
                if result.rowcount == 0:
                    raise HTTPException(409, 'Exportkennung bereits verwendet. Bitte Auftragsstatus prüfen.')
            else:
                db.execute("UPDATE studio_job_history SET status=?,payload=?,updated_at=? WHERE id=? AND owner_id=?", (status,json.dumps(payload),self.now(),job,entry['owner']))

    def get(self, job, owner):
        with self.dbconn() as db:
            row = db.execute("SELECT payload FROM studio_job_history WHERE id=? AND owner_id=?", (job,owner)).fetchone()
        return json.loads(row[0]) if row else None


class VideoQueue:
    def __init__(self, jobs, lock, capacity=8, journal=None, concurrency=None, job_timeout=None):
        self.jobs, self.lock, self.capacity = jobs, lock, capacity
        max_workers = concurrency if concurrency is not None else _env_int('TIMESAVE_VIDEO_CONCURRENCY', 1, 1, 4)
        self.slot = asyncio.Semaphore(max(1, min(4, int(max_workers))))
        self.job_timeout = job_timeout if job_timeout is not None else _env_int('TIMESAVE_VIDEO_JOB_TIMEOUT_SECONDS', 900, 60, 3600)
        self.journal = journal

    def register(self, job, owner, message):
        entry = {
            'owner': owner,
            'status': 'queued',
            'progress': 1,
            'message': 'Videoauftrag wartet auf einen freien Arbeitsplatz …',
            '_start_message': message,
        }
        with self.lock:
            if job in self.jobs:
                raise HTTPException(409, 'Exportkennung bereits verwendet. Bitte Auftragsstatus prüfen.')
            active = [x for x in self.jobs.values() if x['status'] in ('queued', 'running')]
            if any(x['owner'] == owner for x in active):
                raise HTTPException(409, 'Du hast bereits einen Videoauftrag. Bitte warte auf dessen Abschluss.')
            if len(active) >= self.capacity:
                raise HTTPException(429, 'Die Video-Warteschlange ist voll. Bitte versuche es später erneut.', headers={'Retry-After': '30'})
            while len(self.jobs) >= 40:
                old = next((k for k, v in self.jobs.items() if v['status'] in ('done', 'error')), None)
                if old is None:
                    raise HTTPException(429, 'Die Video-Warteschlange ist voll.')
                del self.jobs[old]
            # Reserve in memory first so DB I/O happens outside the queue lock.
            self.jobs[job] = entry
        if self.journal:
            try:
                self.journal.save(job, dict(entry), new=True)
            except BaseException:
                with self.lock:
                    if self.jobs.get(job) is entry:
                        del self.jobs[job]
                raise

    async def run(self, job, operation, authorize, *, propagate=False):
        try:
            async with self.slot:
                await asyncio.to_thread(authorize)
                with self.lock:
                    entry = self.jobs[job]
                    entry.update(status='running', message=entry.pop('_start_message'))
                    snapshot = dict(entry)
                if self.journal:
                    await asyncio.to_thread(self.journal.save, job, snapshot)
                # A cancelled asyncio.to_thread await does not stop its native worker.
                # Keep the slot occupied until the actual operation has completed.
                work = asyncio.ensure_future(operation())
                try:
                    try:
                        await asyncio.wait_for(asyncio.shield(work), timeout=self.job_timeout)
                    except asyncio.TimeoutError:
                        if work.done():
                            # A real operation timeout is not the soft queue deadline.
                            work.result()
                        else:
                            log.warning('Studioauftrag überschreitet Richtzeit; Arbeitsplatz bleibt reserviert')
                            await asyncio.shield(work)
                except asyncio.CancelledError:
                    # Even repeated cancellation must not release a live worker slot.
                    while not work.done():
                        try:
                            await asyncio.shield(work)
                        except asyncio.CancelledError:
                            continue
                        except Exception:
                            break
                    if work.done() and not work.cancelled():
                        work.exception()
                    raise
        except asyncio.TimeoutError:
            with self.lock:
                self.jobs[job].update(status='error', message='Videoverarbeitung hat ein Zeitlimit überschritten. Bitte Mediathek prüfen.')
            if propagate:
                raise HTTPException(504, 'Videoauftrag hat das Zeitlimit überschritten.')
        except HTTPException as exc:
            with self.lock:
                self.jobs[job].update(status='error', message=str(exc.detail))
            if propagate:
                raise
        except asyncio.CancelledError:
            with self.lock:
                self.jobs[job].update(status='error', message='Videoauftrag wurde durch einen Serverstopp unterbrochen.')
            raise
        except Exception:
            with self.lock:
                self.jobs[job].update(status='error', message='Videoauftrag fehlgeschlagen. Bitte erneut versuchen.')
            raise
        finally:
            with self.lock:
                entry = self.jobs.get(job)
                if entry is not None:
                    entry.pop('_start_message', None)
                    snapshot = dict(entry)
                else:
                    snapshot = None
            if self.journal and snapshot:
                try:
                    await asyncio.to_thread(self.journal.save, job, snapshot)
                except Exception:
                    log.exception('Studio-Status konnte nicht dauerhaft gespeichert werden')
