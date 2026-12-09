"""Best-effort Linux container metrics; never substitute host-wide usage."""
import os
import threading
import time
from pathlib import Path

CGROUP = Path('/sys/fs/cgroup')
_lock = threading.Lock()
_previous = None


def _read(name):
    try:
        return (CGROUP / name).read_text().strip()
    except (OSError, UnicodeError):
        return ''


def _number(value):
    try:
        n = int(value)
        return n if n >= 0 else None
    except (ValueError, TypeError):
        return None


def snapshot():
    global _previous
    with _lock:
        current = _number(_read('memory.current'))
        limit = _number(_read('memory.max'))
        cpu = dict(line.split(None, 1) for line in _read('cpu.stat').splitlines() if len(line.split(None, 1)) == 2)
        usage = _number(cpu.get('usage_usec'))
        quota_fields = _read('cpu.max').split()
        quota, period = (_number(x) for x in quota_fields) if len(quota_fields) == 2 else (None, None)
        cores = quota / period if quota and period else None
        stamp = time.monotonic()
        percent = None
        if usage is not None:
            if _previous is not None:
                before, previous_stamp = _previous
                elapsed = stamp - previous_stamp
                if elapsed >= 1 and usage >= before and cores:
                    percent = round((usage - before) / (elapsed * 1_000_000 * cores) * 100, 1)
                if elapsed >= 1 or usage < before:
                    _previous = (usage, stamp)
            else:
                _previous = (usage, stamp)
        else:
            _previous = None
        rss = None
        try:
            for line in Path('/proc/self/status').read_text().splitlines():
                if line.startswith('VmRSS:'):
                    kb = _number(line.split()[1])
                    rss = kb * 1024 if kb is not None else None
                    break
        except (OSError, UnicodeError, IndexError):
            pass
        return {'memory_bytes': current, 'memory_limit_bytes': limit,
                'memory_percent': round(current / limit * 100, 1) if current is not None and limit else None,
                'cpu_quota_cores': cores, 'cpu_percent': percent,
                'process_rss_bytes': rss, 'sampled_at': int(time.time())}
