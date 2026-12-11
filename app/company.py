"""Public provider details, configured at runtime rather than in source control."""
import html

def details(env):
    return {k: env(k, default).strip() for k, default in {
        'OPERATOR_NAME':'Solvetec', 'OPERATOR_OWNER':'', 'OPERATOR_ADDRESS':'',
        'CONTACT_EMAIL':'', 'CONTACT_PHONE':'', 'OPERATOR_VAT_ID':'',
        'OPERATOR_BUSINESS_ID':'', 'OPERATOR_REGISTER':''}.items()}

def provider_html(env, lang="de"):
    d=details(env)
    esc=html.escape
    lines=[esc(d['OPERATOR_NAME']), esc(d['OPERATOR_OWNER']), ('Sole proprietorship' if lang == 'en' else 'Einzelunternehmen'), esc(d['OPERATOR_ADDRESS']).replace('\n','<br>')]
    for key,label in [('CONTACT_EMAIL','E-Mail'),('CONTACT_PHONE','Telefon'),('OPERATOR_VAT_ID','USt-IdNr.'),('OPERATOR_BUSINESS_ID','W-IdNr.'),('OPERATOR_REGISTER','Register')]:
        if d[key]:
            if lang == 'en': label = {'E-Mail':'Email','Telefon':'Phone','USt-IdNr.':'VAT ID','W-IdNr.':'Business identification number','Register':'Register'}[label]
            lines.append(esc(label+': '+d[key]))
    notice='' if all(d[k] for k in ('OPERATOR_OWNER','OPERATOR_ADDRESS','CONTACT_EMAIL')) else '<p>Die Anbieterangaben sind noch nicht vollständig konfiguriert.</p>'
    if notice and lang == 'en': notice = '<p>The provider information has not yet been fully configured.</p>'
    return '<p>'+'<br>'.join(x for x in lines if x)+'</p>'+notice
