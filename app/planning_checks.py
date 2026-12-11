"""Read-only planning diagnostics. No provider calls or publication side effects."""
import json


def planning_warnings(job, media, accounts, file_ready, parse_date, tiktok_prefix_ok):
    if job.get('status') != 'scheduled':
        return []
    warnings = []
    account = accounts.get(job.get('connection_id'))
    if not account or account['provider'] != job['platform']:
        warnings.append('Zielkonto fehlt oder passt nicht zur Plattform.')
    else:
        if account['status'] != 'connected':
            warnings.append('Verbindungsstatus prüfen.')
        expiry = parse_date(account.get('expires_at'))
        due = parse_date(job.get('due_at'))
        if expiry and due and expiry <= due and not account.get('refresh_enc'):
            warnings.append('Token läuft vor dem Termin ab; automatische Verlängerung prüfen.')
    ids = [job['media_id']]
    if job['platform'] == 'tiktok' and job.get('format') == 'post':
        try:
            extra = json.loads(job.get('tiktok_photo_ids') or '[]')
            if (not isinstance(extra, list) or len(extra) > 35
                    or not all(isinstance(x, str) and x.strip() for x in extra)
                    or len(set(extra)) != len(extra)):
                raise ValueError()
            ids.extend(extra)
        except (ValueError, TypeError):
            warnings.append('TikTok-Bilderliste ungültig.')
    if any(not media.get(mid) or not file_ready(media[mid]) for mid in set(ids)):
        warnings.append('Mindestens eine Originaldatei fehlt oder ist nicht lesbar.')
    if job['platform'] == 'tiktok':
        if not tiktok_prefix_ok:
            warnings.append('TikTok-Medienpräfix passt nicht zur HTTPS-Domain.')
        if not job.get('tiktok_approved'):
            warnings.append('TikTok-Veröffentlichungsfreigabe fehlt.')
    return warnings
