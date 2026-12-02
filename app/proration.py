"""Read-only estimate; never creates a charge, refund or plan revision."""
from datetime import datetime
from decimal import Decimal, ROUND_HALF_UP


def estimate(old, new, start, end, now):
    if not start <= now < end:
        raise ValueError('Kein laufender Abrechnungszeitraum.')
    duration = Decimal(str((end-start).total_seconds()))
    remaining = Decimal(str((end-now).total_seconds()))
    difference = (Decimal(str(new))-Decimal(str(old))) * remaining / duration
    return difference.quantize(Decimal('0.01'), rounding=ROUND_HALF_UP)


def parse_date(value):
    result = datetime.fromisoformat(value.replace('Z','+00:00'))
    if result.tzinfo is None:
        raise ValueError('Zeitzone fehlt.')
    return result
