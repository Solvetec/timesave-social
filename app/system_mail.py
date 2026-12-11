"""Opt-in transactional email over HTTPS. No credentials or bodies in logs."""
import html
import logging
import re
import httpx

logger = logging.getLogger('timesave.mail')
EVENTS = {'welcome': ('Willkommen bei TimeSave Social', 'Dein Konto wurde erstellt. Willkommen!'),
          'password_changed': ('Dein Passwort wurde geändert', 'Dein Passwort wurde geändert. Falls du das nicht warst, kontaktiere den Support.'),
          'recovery': ('Dein Wiederherstellungscode', 'Dein Einmalcode ist 30 Minuten gültig.'),
          'verify': ('Bestätige deine E-Mail-Adresse', 'Dein Bestätigungscode ist 30 Minuten gültig.'),
          'test': ('TimeSave Social – Test-E-Mail', 'Die E-Mail-Anbindung funktioniert.')}

EVENTS_EN = {
    'welcome': ('Welcome to TimeSave Social', 'Your account has been created. Welcome!'),
    'password_changed': ('Your password has been changed', 'Your password has been changed. If you did not make this change, contact support.'),
    'recovery': ('Your recovery code', 'Your one-time code is valid for 30 minutes.'),
    'verify': ('Verify your email address', 'Your verification code is valid for 30 minutes.'),
    'test': ('TimeSave Social – test email', 'Email delivery is working.')}

def enabled(env, event):
    return (event in EVENTS and env('MAIL_ENABLED').lower() in ('1','true','yes')
            and bool(env('MAIL_API_KEY').strip()) and bool(env('MAIL_FROM').strip())
            and env('MAIL_'+event.upper(), 'true').lower() in ('1','true','yes'))

def send(env, event, recipient, code=None, lang="de"):
    if not enabled(env,event):
        return 'disabled'
    if not re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+', recipient):
        return 'invalid'
    subject, body = (EVENTS_EN if lang == "en" else EVENTS)[event]
    if event in ('recovery','verify'):
        if not code:
            return 'invalid'
        body += '\n\n'+code+'\n\n'+('If you did not request a code, ignore this message.' if lang == 'en' else 'Falls du keinen Code angefordert hast, ignoriere diese Nachricht.')
    provider = ' · '.join(v for v in (env('OPERATOR_NAME','Solvetec').strip(), env('OPERATOR_OWNER').strip(), env('OPERATOR_ADDRESS').strip(), env('CONTACT_EMAIL').strip()) if v)
    body += '\n\n'+provider
    logo = env('MAIL_LOGO_URL').strip()
    image = ('<img width="64" height="64" alt="TimeSave Social" src="'+html.escape(logo,quote=True)+'">') if logo.startswith('https://') else ''
    markup = '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;padding:24px;color:#232033">'+image+'<h2 style="color:#6651a4">TimeSave Social by Solvetec</h2><h3>'+html.escape(subject)+'</h3><p>'+html.escape(body).replace('\n','<br>')+'</p></div>'
    try:
        response = httpx.post('https://api.resend.com/emails', headers={'Authorization':'Bearer '+env('MAIL_API_KEY')}, json={'from':env('MAIL_FROM'),'to':[recipient],'subject':subject,'text':body,'html':markup}, timeout=10, follow_redirects=False)
        if 200 <= response.status_code < 300:
            return 'accepted'
        logger.warning('Email %s: provider HTTP %s',event,response.status_code)
    except httpx.HTTPError:
        logger.warning('Email %s: transport error',event)
    return 'failed'
