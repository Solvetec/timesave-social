"""Dual-backend database compatibility layer for TimeSave Social by Solvetec.

Uses PostgreSQL automatically when DATABASE_URL is set (postgres:// or postgresql://),
and falls back seamlessly to local SQLite when DATABASE_URL is empty.
All SQLite/PostgreSQL syntax differences (?, IS ?, PRAGMA table_info, row access)
are handled transparently so the application works identically on both backends.
"""
from __future__ import annotations

import os
import queue
import re
import sqlite3
import socket
import logging
import threading
import time
from contextlib import contextmanager
from pathlib import Path
from typing import Any

DATABASE_URL = os.getenv('DATABASE_URL', '').strip()
if DATABASE_URL.startswith('postgres://'):
    DATABASE_URL = 'postgresql://' + DATABASE_URL[len('postgres://'):]

if DATABASE_URL and not DATABASE_URL.startswith('postgresql://'):
    raise RuntimeError('DATABASE_URL muss eine PostgreSQL-Verbindungsadresse sein; kein SQLite-Fallback.')

DB_BACKEND = 'postgres' if DATABASE_URL.startswith('postgresql://') else 'sqlite'


def _env_int(name: str, default: int, low: int, high: int) -> int:
    try:
        val = int(os.getenv(name, str(default)).strip())
    except Exception:
        val = default
    return max(low, min(high, val))


def _env_float(name: str, default: float, low: float, high: float) -> float:
    try:
        val = float(os.getenv(name, str(default)).strip())
    except Exception:
        val = default
    return max(low, min(high, val))


_PG_MAX_CONNS = _env_int('TIMESAVE_DB_MAX_CONNS', 16, 4, 64)
_PG_POOL_IDLE = min(_PG_MAX_CONNS, _env_int('TIMESAVE_DB_POOL_IDLE', 8, 2, 32))
_PG_ACQUIRE_TIMEOUT = _env_float('TIMESAVE_DB_ACQUIRE_TIMEOUT', 10.0, 1.0, 60.0)
_PG_STATEMENT_TIMEOUT_MS = _env_int('TIMESAVE_DB_STATEMENT_TIMEOUT_MS', 30000, 3000, 120000)
_PG_LOCK_TIMEOUT_MS = _env_int('TIMESAVE_DB_LOCK_TIMEOUT_MS', 10000, 1000, 60000)

_PG_IDLE_SECONDS = _env_float('TIMESAVE_DB_IDLE_SECONDS', 120, 10, 3600)

_PG_POOL: queue.LifoQueue | None = queue.LifoQueue(maxsize=_PG_POOL_IDLE) if DB_BACKEND == 'postgres' else None
_PG_SEMAPHORE: threading.BoundedSemaphore | None = (
    threading.BoundedSemaphore(_PG_MAX_CONNS) if DB_BACKEND == 'postgres' else None
)


class CompatRow:
    """sqlite3.Row-compatible wrapper for PostgreSQL rows.

    Supports row['col'], row[0], dict(row), tuple(row), len(row), and 'col' in row.
    """
    __slots__ = ('_keys', '_values', '_map')

    def __init__(self, keys: tuple[str, ...], values: tuple[Any, ...]):
        self._keys = keys
        self._values = values
        self._map = dict(zip(keys, values))

    def keys(self):
        return self._keys

    def __getitem__(self, key):
        if isinstance(key, int):
            return self._values[key]
        return self._map[key]

    def get(self, key, default=None):
        return self._map.get(key, default)

    def __contains__(self, key):
        return key in self._map

    def __iter__(self):
        return iter(self._values)

    def __len__(self):
        return len(self._values)

    def __repr__(self):
        return f'CompatRow({self._map!r})'


def _translate_sql_for_postgres(sql: str) -> str:
    """Convert SQLite-style '?' placeholders and 'IS ?' to PostgreSQL syntax safely."""
    out: list[str] = []
    i = 0
    n = len(sql)
    in_single = False
    while i < n:
        ch = sql[i]
        if in_single:
            out.append('%%' if ch == '%' else ch)
            if ch == "'":
                if i + 1 < n and sql[i + 1] == "'":
                    out.append("'")
                    i += 2
                    continue
                in_single = False
            i += 1
            continue
        if ch == "'":
            in_single = True
            out.append(ch)
            i += 1
            continue
        if ch == '%':
            out.append('%%')
            i += 1
            continue
        if ch == '?':
            # Convert "IS ?" into PostgreSQL's NULL-safe "IS NOT DISTINCT FROM %s"
            joined = ''.join(out)
            m = re.search(r'(\bIS\s+)$', joined, flags=re.IGNORECASE)
            if m:
                out = [joined[:m.start(1)], 'IS NOT DISTINCT FROM %s']
            else:
                out.append('%s')
            i += 1
            continue
        out.append(ch)
        i += 1
    return ''.join(out)


def _split_sql_script(script: str) -> list[str]:
    stmts: list[str] = []
    buf: list[str] = []
    in_single = False
    i = 0
    n = len(script)
    while i < n:
        ch = script[i]
        if in_single:
            buf.append(ch)
            if ch == "'":
                if i + 1 < n and script[i + 1] == "'":
                    buf.append("'")
                    i += 2
                    continue
                in_single = False
            i += 1
            continue
        if ch == "'":
            in_single = True
            buf.append(ch)
            i += 1
            continue
        if ch == ';':
            stmt = ''.join(buf).strip()
            if stmt:
                stmts.append(stmt)
            buf = []
            i += 1
            continue
        buf.append(ch)
        i += 1
    tail = ''.join(buf).strip()
    if tail:
        stmts.append(tail)
    return stmts


class _PGCursorProxy:
    def __init__(self, cursor):
        self._cur = cursor
        self._keys = tuple(desc[0] for desc in (cursor.description or ()))

    @property
    def rowcount(self) -> int:
        return self._cur.rowcount

    def _wrap(self, row):
        return CompatRow(self._keys, tuple(row)) if row is not None else None

    def fetchone(self):
        return self._wrap(self._cur.fetchone())

    def fetchall(self):
        return [CompatRow(self._keys, tuple(r)) for r in self._cur.fetchall()]

    def __iter__(self):
        for row in self._cur:
            yield CompatRow(self._keys, tuple(row))


class _PGConnectionProxy:
    def __init__(self, raw_conn):
        self._conn = raw_conn

    def execute(self, sql: str, params=()):
        stripped = sql.strip()
        if stripped.upper().startswith('PRAGMA '):
            return _PGCursorProxy(_DummyCursor())
        pg_sql = _translate_sql_for_postgres(sql) if params else sql
        cur = self._conn.cursor()
        if params:
            cur.execute(pg_sql, tuple(params))
        else:
            cur.execute(pg_sql)
        return _PGCursorProxy(cur)

    def executemany(self, sql: str, seq_of_params):
        pg_sql = _translate_sql_for_postgres(sql)
        cur = self._conn.cursor()
        cur.executemany(pg_sql, [tuple(p) for p in seq_of_params])
        return _PGCursorProxy(cur)

    def executescript(self, script: str):
        for stmt in _split_sql_script(script):
            self.execute(stmt)

    def commit(self):
        self._conn.commit()

    def rollback(self):
        self._conn.rollback()


class _DummyCursor:
    description = ()
    rowcount = 0

    def fetchone(self):
        return None

    def fetchall(self):
        return []

    def __iter__(self):
        return iter(())


def _close_pg_conn(conn):
    try:
        conn.close()
    except Exception:
        pass


def _configure_pg_transaction(conn):
    # Transaction-local settings work with direct and transaction-pooled endpoints.
    with conn.cursor() as cur:
        cur.execute(f'SET LOCAL statement_timeout = {_PG_STATEMENT_TIMEOUT_MS}')
        cur.execute(f'SET LOCAL lock_timeout = {_PG_LOCK_TIMEOUT_MS}')


def _connect_pg(psycopg):
    """Resolve IPv4 afresh for Neon on Render, retaining TLS hostname/SNI."""
    from psycopg.conninfo import conninfo_to_dict
    params = conninfo_to_dict(DATABASE_URL)
    host = params.get('host', '')
    port = params.get('port') or '5432'
    ipv4 = (os.getenv('TIMESAVE_DB_IPV4', '1').strip() != '0'
            and host.lower().endswith('.neon.tech') and ',' not in host
            and not params.get('hostaddr') and not os.getenv('PGHOSTADDR'))
    log = logging.getLogger(__name__)
    for attempt in range(3):
        try:
            kwargs = {'connect_timeout': 8, 'autocommit': False}
            if ipv4:
                addresses = list(dict.fromkeys(row[4][0] for row in socket.getaddrinfo(
                    host, port, socket.AF_INET, socket.SOCK_STREAM)))
                if not addresses:
                    raise OSError('No IPv4 address returned')
                # Preserve the hostname in the original DSN for TLS and Neon routing.
                kwargs['hostaddr'] = addresses[attempt % len(addresses)]
                kwargs['port'] = port
            return psycopg.connect(DATABASE_URL, **kwargs)
        except (psycopg.OperationalError, OSError) as exc:
            # Do not retry known authentication or certificate errors.
            detail = str(exc).lower()
            permanent = (getattr(exc, 'sqlstate', None) in ('28P01', '28000', '3D000')
                         or any(x in detail for x in ('password authentication failed',
                             'certificate verify failed', 'certificate verification failed',
                             'does not match host name', 'no pg_hba.conf entry')))
            log.warning('PostgreSQL connection attempt %s/3 failed (IPv4=%s, port=%s, type=%s)',
                        attempt + 1, ipv4, port, type(exc).__name__)
            if permanent or attempt == 2:
                raise RuntimeError('PostgreSQL-Verbindung fehlgeschlagen; Render-Netzwerk, Neon-Endpunkt und TLS prüfen.') from None
            time.sleep(2 ** attempt)


def _borrow_pg_conn():
    try:
        import psycopg
    except ImportError as exc:
        raise RuntimeError(
            'DATABASE_URL ist auf PostgreSQL gesetzt, aber psycopg fehlt: pip install "psycopg[binary]"'
        ) from exc
    if _PG_SEMAPHORE is not None:
        if not _PG_SEMAPHORE.acquire(timeout=_PG_ACQUIRE_TIMEOUT):
            raise TimeoutError('Datenbankverbindungen momentan ausgelastet. Bitte kurz erneut versuchen.')
    try:
        if _PG_POOL is not None:
            while True:
                try:
                    conn, returned_at = _PG_POOL.get_nowait()
                except queue.Empty:
                    break
                if (getattr(conn, 'closed', False) or getattr(conn, 'broken', False)
                        or time.monotonic() - returned_at >= _PG_IDLE_SECONDS):
                    _close_pg_conn(conn)
                    continue
                try:
                    _configure_pg_transaction(conn)
                    return conn
                except BaseException as exc:
                    _close_pg_conn(conn)
                    if not isinstance(exc, Exception):
                        raise
        conn = _connect_pg(psycopg)
        try:
            _configure_pg_transaction(conn)
        except BaseException:
            _close_pg_conn(conn)
            raise
        return conn
    except BaseException:
        if _PG_SEMAPHORE is not None:
            _PG_SEMAPHORE.release()
        raise


def _return_pg_conn(conn, *, broken: bool = False):
    try:
        if not broken and _PG_POOL is not None and not getattr(conn, 'closed', False) and not getattr(conn, 'broken', False):
            try:
                _PG_POOL.put_nowait((conn, time.monotonic()))
                return
            except queue.Full:
                pass
        _close_pg_conn(conn)
    finally:
        if _PG_SEMAPHORE is not None:
            _PG_SEMAPHORE.release()


@contextmanager
def open_db(sqlite_path: Path):
    if DB_BACKEND == 'postgres':
        raw = _borrow_pg_conn()
        proxy = _PGConnectionProxy(raw)
        broken = False
        try:
            yield proxy
            proxy.commit()
        except BaseException:
            # Cancellation must never return a connection with an open transaction.
            try:
                proxy.rollback()
            except BaseException:
                broken = True
            raise
        finally:
            _return_pg_conn(raw, broken=broken)
    else:
        conn = sqlite3.connect(sqlite_path, timeout=25)
        conn.row_factory = sqlite3.Row
        conn.execute('PRAGMA busy_timeout=25000')
        conn.execute('PRAGMA synchronous=NORMAL')
        conn.execute('PRAGMA temp_store=MEMORY')
        conn.execute('PRAGMA cache_size=-8000')
        try:
            yield conn
            conn.commit()
        except BaseException:
            conn.rollback()
            raise
        finally:
            conn.close()


def table_columns(db, table: str) -> set[str]:
    if not re.fullmatch(r'[a-zA-Z_][a-zA-Z0-9_]*', table):
        raise ValueError(f'Invalid table name: {table}')
    if DB_BACKEND == 'postgres':
        rows = db.execute(
            'SELECT column_name FROM information_schema.columns WHERE table_schema=current_schema() AND table_name=?',
            (table,),
        ).fetchall()
        return {r['column_name'] for r in rows}
    return {x['name'] for x in db.execute(f'PRAGMA table_info({table})')}


def add_column(db, table: str, name: str, sql_type: str) -> None:
    if not re.fullmatch(r'[a-zA-Z_][a-zA-Z0-9_]*', name):
        raise ValueError(f'Invalid column name: {name}')
    if name not in table_columns(db, table):
        db.execute(f'ALTER TABLE {table} ADD COLUMN {name} {sql_type}')
