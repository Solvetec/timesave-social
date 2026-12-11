"""Current actionable notices, scoped to the authenticated owner."""
import json


def store_warnings(db, job, warnings, checked_at):
    # Store only on the matching still-scheduled job; deletion naturally removes notices.
    db.execute("UPDATE jobs SET preflight_warnings=?,preflight_checked_at=? WHERE id=? AND owner_id=? AND status='scheduled' AND due_at=? AND media_id=? AND connection_id IS ? AND format IS ?",
               (json.dumps(warnings,ensure_ascii=False),checked_at,job['id'],job['owner_id'],job['due_at'],job['media_id'],job.get('connection_id'),job.get('format')))


def list_notices(db, owner):
    rows = db.execute("SELECT id,platform,due_at,status,preflight_warnings,preflight_checked_at FROM jobs WHERE owner_id=? AND (status='needs_review' OR (status='scheduled' AND preflight_warnings IS NOT NULL AND preflight_warnings<>'[]')) ORDER BY due_at ASC LIMIT 101",(owner,))
    items=[]
    for row in rows:
        r=dict(row)
        if r['status']=='needs_review':
            messages=['Veröffentlichung benötigt deine Aufmerksamkeit. Vor einem erneuten Versuch den Plattformstatus prüfen.']
        else:
            try: messages=json.loads(r['preflight_warnings'])
            except (TypeError,ValueError): continue
            if not isinstance(messages,list) or not all(isinstance(x,str) for x in messages) or not messages: continue
        items.append({'id':r['id'],'platform':r['platform'],'due_at':r['due_at'],'checked_at':r['preflight_checked_at'],'messages':messages,'status':r['status']})
    return {'items':items[:100],'more':len(items)>100}
