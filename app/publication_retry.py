"""Bounded retries for confirmed non-publication only."""
from datetime import datetime, timedelta, timezone

DELAYS = (60, 300, 900, 3600, 7200)

class SafePublicationRetry(RuntimeError):
    pass

def retry_time(attempts, current=None):
    if attempts < 0 or attempts >= len(DELAYS):
        return None
    return ((current or datetime.now(timezone.utc)) + timedelta(seconds=DELAYS[attempts])).isoformat()

def tiktok_retryable_failure(state, reason):
    # Pull failures require verified public reachability before a retry; do not
    # automatically replay them without that evidence.
    return state == 'FAILED' and reason == 'internal'
