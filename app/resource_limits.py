"""Process-local admission for expensive media imports (not a storage quota)."""
from contextlib import contextmanager
from threading import Lock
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
