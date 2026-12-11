"""Process-local admission for expensive media imports (not a storage quota)."""
from contextlib import contextmanager
from threading import Lock, BoundedSemaphore
import asyncio
import errno
import shutil
from fastapi import HTTPException


class ImportAdmission:
    def __init__(self, capacity=2):
        self.capacity = capacity
        self._owners = set()
        self._lock = Lock()

    @contextmanager
    def acquire(self, owner):
        with self._lock:
            if owner in self._owners:
                raise HTTPException(429, 'Ein Medienimport läuft bereits. Bitte warte auf dessen Abschluss.', headers={'Retry-After': '10'})
            if len(self._owners) >= self.capacity:
                raise HTTPException(429, 'Der Medienimport ist momentan ausgelastet. Bitte versuche es erneut.', headers={'Retry-After': '10'})
            self._owners.add(owner)
        try:
            yield
        finally:
            with self._lock:
                self._owners.remove(owner)


MEDIA_DISK_RESERVE = 64 * 1024**2

def require_media_disk_space(path, incoming_bytes=0):
    """Best-effort free-space check on the actual media filesystem."""
    if shutil.disk_usage(path).free < MEDIA_DISK_RESERVE + incoming_bytes:
        raise HTTPException(507, 'Nicht genügend freier Medienspeicher. Bitte später erneut versuchen.')

def write_media_block(output, path, block):
    require_media_disk_space(path, len(block))
    try:
        output.write(block)
    except OSError as exc:
        if exc.errno in (errno.ENOSPC, errno.EDQUOT):
            raise HTTPException(507, 'Nicht genügend freier Medienspeicher. Bitte später erneut versuchen.') from None
        raise


class PreviewAdmission:
    """Reject excess uncached preview work instead of blocking worker threads."""
    def __init__(self, capacity):
        self._slots = BoundedSemaphore(capacity)

    @contextmanager
    def acquire(self):
        if not self._slots.acquire(blocking=False):
            raise HTTPException(503, 'Vorschau momentan ausgelastet. Bitte erneut versuchen.', headers={'Retry-After': '2'})
        try:
            yield
        finally:
            self._slots.release()


async def finish_media_worker(fn, *args, **kwargs):
    """Keep admission and temporary files alive until a running worker exits.

    Cancellation still propagates, but cannot release the import slot while
    the thread is writing or encoding into its temporary directory.
    """
    worker = asyncio.create_task(asyncio.to_thread(fn, *args, **kwargs))
    try:
        return await asyncio.shield(worker)
    except asyncio.CancelledError:
        while not worker.done():
            try:
                await asyncio.shield(worker)
            except asyncio.CancelledError:
                continue
            except Exception:
                break
        if not worker.cancelled():
            worker.exception()  # retrieve any error; cancellation takes precedence
        raise


async def stage_media_upload(file, destination, media_dir, upper_bound):
    """Copy bounded chunks in a worker; no concurrent writes or full-file buffer."""
    def copy():
        total = 0
        try:
            with destination.open('wb') as output:
                while block := file.file.read(4 * 1024 * 1024):
                    total += len(block)
                    if total > upper_bound:
                        raise HTTPException(413, 'Videos beim Import maximal 1 GB; Bilder maximal 15 MB.')
                    write_media_block(output, media_dir, block)
        except OSError as exc:
            # Buffered writes can fail only when the file is opened, flushed or closed.
            if exc.errno in (errno.ENOSPC, errno.EDQUOT):
                raise HTTPException(507, 'Nicht genügend freier Medienspeicher. Bitte später erneut versuchen.') from None
            raise
        return total

    return await finish_media_worker(copy)


class AdaptivePublicationSlots:
    """FIFO admission, never revoke an in-flight publication on downsizing."""
    def __init__(self, limit):
        self._limit = limit
        self.active = 0
        self._turn = asyncio.Lock()
        self._released = asyncio.Event()

    @property
    def capacity(self):
        return max(1, min(4, self._limit()))

    async def acquire(self):
        async with self._turn:
            while self.active >= self.capacity:
                self._released.clear()
                try:
                    await asyncio.wait_for(self._released.wait(), timeout=1)
                except asyncio.TimeoutError:
                    pass  # Re-evaluate the latest resource sample even without a release.
            self.active += 1
        return True

    def release(self):
        if self.active <= 0:
            raise RuntimeError('Publication slot released without acquisition')
        self.active -= 1
        self._released.set()

    async def __aenter__(self):
        await self.acquire()
        return self

    async def __aexit__(self, *exc):
        self.release()
