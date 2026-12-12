"""Best-effort Linux container metrics; never substitute host-wide usage."""
import threading
import time
from pathlib import Path

CGROUP = Path('/sys/fs/cgroup')
_lock = threading.Lock()
_previous = None
_automatic_previous = None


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


def memory_events():
    """Container lifetime counters, not a history of application incidents."""
    values = dict(line.split(None, 1) for line in _read('memory.events').splitlines()
                  if len(line.split(None, 1)) == 2)
    return {key: _number(values.get(key)) for key in ('high', 'max', 'oom', 'oom_kill')}


def diagnostic_warnings(resources, storage):
    warnings = []
    memory = resources.get('memory_percent')
    if memory is not None and memory >= 85:
        warnings.append('Container-RAM mindestens 85 % ausgelastet.')
    events = resources.get('memory_events') or {}
    if (events.get('oom_kill') or 0) > 0:
        warnings.append('OOM-Kill im aktuellen Container registriert; Render-Logs prüfen.')
    if storage and storage['free_bytes'] <= 128 * 1024**2:
        warnings.append('Dateisystem: höchstens 128 MiB frei; Medienimporte können scheitern.')
    return warnings


def snapshot(*, automatic=False):
    global _previous, _automatic_previous
    with _lock:
        previous = _automatic_previous if automatic else _previous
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
            if previous is not None:
                before, previous_stamp = previous
                elapsed = stamp - previous_stamp
                if elapsed >= 1 and usage >= before and cores:
                    percent = round((usage - before) / (elapsed * 1_000_000 * cores) * 100, 1)
                if elapsed >= 1 or usage < before:
                    previous = (usage, stamp)
            else:
                previous = (usage, stamp)
        else:
            previous = None
        if automatic:
            _automatic_previous = previous
        else:
            _previous = previous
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
                'process_rss_bytes': rss, 'memory_events': memory_events(),
                'sampled_at': int(time.time())}


# One sample per minute, in memory only. Never persist or query customer data.
CAPACITY_INTERVAL = 60
CAPACITY_SAMPLES = 60


class CapacityMonitor:
    def __init__(self, capacity=CAPACITY_SAMPLES):
        from collections import deque
        self._samples = deque(maxlen=capacity)
        self._lock = threading.Lock()
        self._active = set()
        self._oom_kill = None
        self._last_record_tick = None
        self._started_tick = time.monotonic()
        self._last_valid_tick = None
        self._publication_target = 1
        self._publication_candidate = None
        self._publication_streak = 0

    def record(self, resources, free_bytes):
        """Record one sample and return state changes for fixed log messages."""
        sample = {
            'sampled_at': resources['sampled_at'],
            'memory_percent': resources.get('memory_percent'),
            'cpu_percent': resources.get('cpu_percent'),
            'free_bytes': free_bytes,
        }
        transitions = []
        with self._lock:
            self._samples.append(sample)
            desired = publication_capacity(resources)
            # Reduce immediately; increase only after two matching samples.
            if desired <= self._publication_target:
                self._publication_target = desired
                self._publication_streak = 0
                self._publication_candidate = None
            else:
                if desired != self._publication_candidate:
                    self._publication_candidate = desired
                    self._publication_streak = 0
                self._publication_streak += 1
                if self._publication_streak >= 2:
                    self._publication_target = desired
                    self._publication_streak = 0
                    self._publication_candidate = None
            self._last_record_tick = time.monotonic()
            if any(sample[key] is not None for key in ('memory_percent', 'cpu_percent', 'free_bytes')):
                self._last_valid_tick = self._last_record_tick
            # Hysteresis prevents repeated warnings around a threshold.
            for key, value, high, recovered in (
                ('memory', sample['memory_percent'], 85, 75),
                ('cpu', sample['cpu_percent'], 90, 75),
                ('disk', None if free_bytes is None else -free_bytes, -128 * 1024**2, -192 * 1024**2),
            ):
                if value is None:
                    continue  # unknown is not a recovery
                if key not in self._active and value >= high:
                    self._active.add(key)
                    transitions.append((True, key))
                elif key in self._active and value <= recovered:
                    self._active.remove(key)
                    transitions.append((False, key))
            oom = (resources.get('memory_events') or {}).get('oom_kill')
            if oom is not None:
                if oom > (self._oom_kill if self._oom_kill is not None else 0):
                    transitions.append((True, 'oom_kill'))
                self._oom_kill = oom
        return transitions

    def publication_limit(self):
        with self._lock:
            if self._last_record_tick is None or time.monotonic() - self._last_record_tick >= 2 * CAPACITY_INTERVAL:
                return 1
            return self._publication_target

    def summary(self):
        with self._lock:
            samples = list(self._samples)
            active = sorted(self._active)
            age = (max(0, int(time.monotonic() - self._last_record_tick))
                   if self._last_record_tick is not None else None)
            valid_age = max(0, int(time.monotonic() - (self._last_valid_tick if self._last_valid_tick is not None else self._started_tick)))
        def aggregate(key, fn):
            values = [sample[key] for sample in samples if sample[key] is not None]
            return fn(values) if values else None
        return {
            'sample_count': len(samples), 'sample_limit': self._samples.maxlen,
            'interval_seconds': CAPACITY_INTERVAL,
            'sample_age_seconds': age,
            'sampling_stale': age is not None and age >= 3 * CAPACITY_INTERVAL,
            'sampling_unavailable': valid_age >= 3 * CAPACITY_INTERVAL,
            'valid_sample_age_seconds': valid_age,
            'valid_memory_samples': sum(s['memory_percent'] is not None for s in samples),
            'valid_cpu_samples': sum(s['cpu_percent'] is not None for s in samples),
            'valid_disk_samples': sum(s['free_bytes'] is not None for s in samples),
            'first_sample_at': samples[0]['sampled_at'] if samples else None,
            'last_sample_at': samples[-1]['sampled_at'] if samples else None,
            'peak_memory_percent': aggregate('memory_percent', max),
            'peak_cpu_percent': aggregate('cpu_percent', max),
            'minimum_free_bytes': aggregate('free_bytes', min),
            'active_warnings': active,
        }


async def capacity_loop(monitor, data_dir, logger):
    """Independent, best-effort sampler; never blocks startup on a measurement."""
    import asyncio
    import shutil
    failed = False
    while True:
        try:
            resources = await asyncio.to_thread(snapshot, automatic=True)
            try:
                disk = await asyncio.to_thread(shutil.disk_usage, data_dir)
                free = disk.free
            except OSError:
                free = None
            for warning, key in monitor.record(resources, free):
                # Fixed messages only; do not log paths, URLs or exceptions.
                if warning:
                    logger.warning('TimeSave capacity: %s warning', key)
                else:
                    logger.info('TimeSave capacity: %s recovered', key)
            if failed:
                logger.info('TimeSave capacity: sampling recovered')
            failed = False
        except Exception:
            if not failed:
                logger.warning('TimeSave capacity: sampling failed')
            failed = True
        await asyncio.sleep(CAPACITY_INTERVAL)


def publication_capacity(resources):
    """Conservative per-process ceiling; seven global slots shared across provider workers."""
    import math
    values = [resources.get(k) for k in ('memory_limit_bytes', 'cpu_quota_cores', 'memory_percent', 'cpu_percent')]
    if any(not isinstance(v, (int, float)) or not math.isfinite(v) or v < 0 for v in values):
        return 1
    memory, cores, ram, cpu = values
    gib = 1024**3
    ceiling = min(7, 1 + int(memory >= 2*gib and cores >= 1)
                    + int(memory >= 4*gib and cores >= 2)
                    + int(memory >= 8*gib and cores >= 4)
                    + 2 * int(memory >= 16*gib and cores >= 4)
                    + int(memory >= 32*gib and cores >= 8))
    if ram >= 85 or cpu >= 90:
        return 1
    if ram >= 75 or cpu >= 75:
        return min(2, ceiling)
    if ram >= 65 or cpu >= 65:
        return min(ceiling, 2)
    return ceiling
