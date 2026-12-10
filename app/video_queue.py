"""Bounded, owner-fair admission for studio jobs in the single web worker."""
import asyncio
import json
import logging
import threading
from datetime import datetime, timedelta, timezone

log = logging.getLogger(__name__)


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
from fastapi import HTTPException


async def _finish_before_release(operation):
    """Cancelling an await does not stop its encoder thread. Keep the slot."""
    task = asyncio.ensure_future(operation())
    try:
        return await asyncio.shield(task)
    except asyncio.CancelledError:
        while not task.done():
            try:
                await asyncio.shield(task)
            except asyncio.CancelledError:
                continue
            except Exception:
                break
        if not task.cancelled():
            # Retrieve any exception even if the original caller is gone.
            task.exception()
        raise


class VideoQueue:
    def __init__(self, jobs, lock, capacity=8, journal=None):
        self.jobs, self.lock, self.capacity = jobs, lock, capacity
        self.slot = asyncio.Lock()
        self._admission_lock = threading.Lock()
        self.journal = journal

    def register(self, job, owner, message):
        # Serialize admissions, but do not hold the shared status/progress lock
        # over a database write (which may wait for a remote connection).
        with self._admission_lock:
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
                entry = {'owner': owner, 'status': 'queued', 'progress': 1,
                         'message': 'Videoauftrag wartet auf einen freien Arbeitsplatz …', '_start_message': message}
            if self.journal:
                self.journal.save(job, entry, new=True)
            # Only register() adds entries. While admission is serialized,
            # concurrent workers can change progress or retire active jobs,
            # but cannot increase the number of admitted jobs.
            with self.lock:
                self.jobs[job] = entry

    def _abandon_registration(self, job, owner):
        # No worker was scheduled: retire only the registration we just made.
        with self.lock:
            entry = self.jobs.get(job)
            if not entry or entry['owner'] != owner or entry['status'] != 'queued':
                return
            entry.pop('_start_message', None)
            entry.update(status='error', message='Videoauftrag vor dem Start unterbrochen.')
            snapshot = dict(entry)
        if self.journal:
            try:
                self.journal.save(job, snapshot)
            except Exception:
                log.warning('Unterbrochener Studio-Auftrag konnte nicht dauerhaft gespeichert werden')

    async def register_async(self, job, owner, message):
        """Retire successful registrations if the request is cancelled mid-write."""
        registration = asyncio.create_task(asyncio.to_thread(self.register, job, owner, message))
        try:
            await asyncio.shield(registration)
        except asyncio.CancelledError:
            # Cancellation does not stop the database thread. Wait for its result;
            # a failed/duplicate registration must not affect an existing job.
            while not registration.done():
                try:
                    await asyncio.shield(registration)
                except asyncio.CancelledError:
                    continue
                except Exception:
                    break
            if not registration.cancelled() and registration.exception() is None:
                await _finish_before_release(lambda: asyncio.to_thread(self._abandon_registration, job, owner))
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
                    # A cancelled await does not cancel its database thread.
                    # Finish this write before the final status can be saved.
                    await _finish_before_release(lambda: asyncio.to_thread(self.journal.save, job, snapshot))
                await _finish_before_release(operation)
        except HTTPException as exc:
            with self.lock:
                self.jobs[job].update(status='error', message=str(exc.detail))
            if propagate:
                raise
        except asyncio.CancelledError:
            with self.lock:
                if self.jobs[job]['status'] not in ('done', 'error'):
                    self.jobs[job].update(status='error', message='Videoauftrag wurde unterbrochen.')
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
                    await _finish_before_release(lambda: asyncio.to_thread(self.journal.save, job, snapshot))
                except Exception:
                    log.exception('Studio-Status konnte nicht dauerhaft gespeichert werden')
