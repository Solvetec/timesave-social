"""Bounded, owner-fair admission for studio jobs in the single web worker."""
import asyncio
from fastapi import HTTPException


class VideoQueue:
    def __init__(self, jobs, lock, capacity=8):
        self.jobs, self.lock, self.capacity = jobs, lock, capacity
        self.slot = asyncio.Lock()

    def register(self, job, owner, message):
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
            self.jobs[job] = {'owner': owner, 'status': 'queued', 'progress': 1,
                              'message': 'Videoauftrag wartet auf einen freien Arbeitsplatz …', '_start_message': message}

    async def run(self, job, operation, authorize, *, propagate=False):
        try:
            async with self.slot:
                await asyncio.to_thread(authorize)
                with self.lock:
                    entry = self.jobs[job]
                    entry.update(status='running', message=entry.pop('_start_message'))
                await operation()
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
