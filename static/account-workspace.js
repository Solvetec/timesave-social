'use strict';
// Original module: v1723.js
/* TimeSave Social V17.23 · Storage Diagnostics, Backup/Restore & Drafts */
'use strict';
let v1723ActiveDraftId = '';
let v2181DraftOwner = null, v2181DraftBaseline = null, v2181DraftBusy = false;
function v2181DraftSnapshot() {
  const p = v1723CollectDraftPayload();
  // Automatically selected default assets and refreshed media lists alone are not edits.
  delete p.default_image; delete p.default_video;
  return JSON.stringify([$('v1723DraftTitle')?.value || '', p]);
}
function v2181DraftEnter() {
  if (v2181DraftOwner !== auth) {
    v2181DraftOwner = auth; v2181DraftBaseline = null; v1723ActiveDraftId = '';
  }
  if (auth && v2181DraftBaseline === null) v2181DraftBaseline = v2181DraftSnapshot();
}
function v2181DraftClean(snapshot = v2181DraftSnapshot()) {
  v2181DraftOwner = auth; v2181DraftBaseline = snapshot;
}
function v2181DraftDirty() {
  return !!auth && v2181DraftOwner === auth && v2181DraftBaseline !== null && v2181DraftSnapshot() !== v2181DraftBaseline;
}
function v2181DraftMayReplace() {
  if (v2181DraftBusy) { toast(tsMediaT("Bitte den laufenden Entwurfsvorgang abschließen lassen.","Please wait for the current draft operation to finish."), true); return false; }
  return !v2181DraftDirty() || confirm(tsMediaT("Ungespeicherte Änderungen am Beitrag verwerfen?","Discard unsaved changes to this post?"));
}
window.addEventListener('beforeunload', e => {
  if (v2181DraftDirty() || (auth && v2181DraftBusy)) { e.preventDefault(); e.returnValue = ''; }
});

async function v1723LoadStorage() {
  if (!auth) return;
  try {
    const st = await api('/api/storage/status');
    if ($('v1723StorageStatus')) $('v1723StorageStatus').textContent = st.message || '';
    if ($('v1723StorageNumbers')) {
      $('v1723StorageNumbers').innerHTML =
        `<span class="pill ${st.persisted ? 'green' : 'amber'}">${st.persisted ? ts2343Text("Dauerhafter Medienordner konfiguriert") : ts2343Text("Medien nicht dauerhaft gespeichert")}</span>` +
        `<span class="pill ${st.database_persistent_configured ? 'green' : 'amber'}">${ts2343Text("Datenbank:")} ${st.database_persistent_configured ? ts2343Text("dauerhaft konfiguriert") : ts2343Text("flüchtig")}</span>` +
        `<span class="pill">${ts2343Text("Medien:")} ${st.media_present} / ${st.media_count} (${v176FmtSize(st.media_bytes)})</span>` +
        `<span class="pill ${st.production_storage_ready ? 'green' : 'amber'}">${ts2343Text("Produktivspeicher:")} ${st.production_storage_ready ? ts2343Text("Konfiguration geprüft") : ts2343Text("nicht vollständig konfiguriert")}</span>` +
        `<span class="pill">${ts2343Text("Entwürfe:")} ${st.draft_count}</span>` +
        `<span class="pill">${ts2343Text("Aufträge:")} ${st.job_count}</span>` +
        (st.missing_count ? `<span class="pill red">${ts2343Text("Fehlende Dateien:")} ${st.missing_count}</span>` : '');
    }
  } catch (e) {
    if ($('v1723StorageStatus')) $('v1723StorageStatus').textContent = '⚠ ' + e.message;
  }
}

let v1723BackupBusy = false;

async function v1723Backup() {
  if (v1723BackupBusy) return;
  if (!confirm(ts2343Text("Dieses unverschlüsselte Archiv enthält Daten aller Kunden und den geheimen Schlüssel. Nur an einem geschützten Ort speichern. Backup erstellen?"))) return;
  const btn = document.querySelector('button[onclick="v1723Backup()"]');
  const statusEl = $('v1723StorageStatus');
  const prevLabel = btn ? btn.textContent : '';
  v1723BackupBusy = true;
  if (btn) { btn.disabled = true; btn.textContent = ts2343Text("⏳ Backup wird erstellt …"); }
  if (statusEl) statusEl.textContent = ts2343Text("⏳ Erstelle vollständiges Backup-Archiv (Datenbank, Schlüssel & Medien) …");
  try {
    toast(ts2343Text("Erstelle vollständiges Backup …"));
    const resp = await fetch('/api/storage/backup', { headers: { 'X-Admin-Token': auth } });
    if (!resp.ok) {
      let msg = ts2343Text("Backup fehlgeschlagen (HTTP {status}).",{status:resp.status});
      try { const b = await resp.json(); if (b.detail) msg = b.detail; } catch {}
      throw new Error(msg);
    }
    const missingCount = Number(resp.headers.get('x-backup-missing-count') || 0);
    const blob = await resp.blob();
    const disp = resp.headers.get('content-disposition') || '';
    const match = disp.match(/filename="?([^";]+)"?/i);
    const filename = match ? match[1] : 'TimeSave_Social_Backup.zip';
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
    const note = missingCount > 0
      ? ts2343Text("✓ Backup geladen: {filename} ({count} fehlende, leere oder ungültige Datei(en) wurden übersprungen – siehe BACKUP_HINWEIS.txt).",{filename,count:missingCount})
      : ts2343Text("✓ Vollständiges Backup heruntergeladen: {filename}",{filename});
    if (statusEl) statusEl.textContent = note;
    toast(note);
  } catch (e) {
    if (statusEl) statusEl.textContent = '⚠ ' + e.message;
    toast(e.message, true);
  } finally {
    v1723BackupBusy = false;
    if (btn) { btn.disabled = false; btn.textContent = prevLabel || ts2343Text("⬇ Komplettes Backup herunterladen"); }
  }
}

async function v1723ImportBackup() {
  const file = $('v1723ImportFile')?.files?.[0];
  if (!file) { toast(ts2343Text("Bitte zuerst eine Backup-ZIP-Datei auswählen."), true); return; }
  if (!confirm(ts2343Text("Backup jetzt in diese leere Cloud-Installation importieren? Die Automatik bleibt danach aus Sicherheitsgründen pausiert."))) return;
  try {
    const fd = new FormData();
    fd.append('file', file);
    const res = await api('/api/cloud/migrate', { method: 'POST', body: fd });
    if ($('v1723ImportFile')) $('v1723ImportFile').value = '';
    await refresh();
    await v1723LoadStorage();
    toast(res.message || ts2343Text("Backup wiederhergestellt."));
  } catch (e) {
    toast(e.message, true);
  }
}

function v1723CollectDraftPayload() {
  const mode = document.querySelector('input[name="v17SendMode"]:checked')?.value || 'schedule';
  const validMedia = id => (id && media.some(m => m.id === id)) ? id : '';
  return {
    caption: $('v17Caption')?.value || '',
    due_at: $('v17Due')?.value || '',
    send_now: mode === 'now',
    default_image: validMedia(v17State.defaultImage),
    default_video: validMedia(v17State.defaultVideo),
    tiktok_privacy: $('v17TikTokPrivacy')?.value || 'SELF_ONLY',
    youtube_privacy: $('v17YoutubePrivacy')?.value || 'private',
      youtube_title: $('v23YoutubeTitle')?.value.trim() || '',
    tiktok_aigc: !!$('v17TikTokAigc')?.checked,
    targets: v17State.targets.map(t => ({
      provider: t.provider,
      format: t.format,
      kind: t.kind,
      connectionId: t.connectionId || '',
      mediaId: validMedia(t.mediaId),
      mediaIds: (t.mediaIds || []).filter(id => media.some(m => m.id === id)),
      coverIndex: Number(t.coverIndex || 0),
      tiktokTitle: t.tiktokTitle || '',
      autoMusic: !!t.autoMusic,
      brandOrganic: !!t.brandOrganic,
      brandContent: !!t.brandContent,
      disableComment: !!t.disableComment,
      captionOverride: t.captionOverride ?? null,
      manual: !!t.manual,
    })),
  };
}

async function v1723SaveDraft(asNew = false) {
  if (v2181DraftBusy) return;
  v2181DraftEnter();
  const owner = auth;
  const snapshot = v2181DraftSnapshot();
  const titleInput = $('v1723DraftTitle');
  const title = (titleInput?.value || '').trim() || ('Entwurf ' + new Date().toLocaleString('de-DE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }));
  const payload = v1723CollectDraftPayload();
  v2181DraftBusy = true;
  try {
    const isUpdate = !asNew && !!v1723ActiveDraftId;
    const res = isUpdate
      ? await json('/api/drafts/' + encodeURIComponent(v1723ActiveDraftId), { title, payload }, 'PUT')
      : await json('/api/drafts', { title, payload }, 'POST');
    if (auth !== owner) return;
    const unchanged = v2181DraftSnapshot() === snapshot;
    v1723ActiveDraftId = res.id;
    if (unchanged && titleInput) titleInput.value = res.title;
    v2181DraftClean(unchanged ? v2181DraftSnapshot() : snapshot);
    if ($('v1723DraftSaved')) $('v1723DraftSaved').textContent = tsMediaT('✓ Entwurf „','✓ Draft “') + res.title + tsMediaT('“ gespeichert (','” saved (') + new Date(res.updated_at).toLocaleTimeString(tsMediaT('de-DE','en-GB')) + ').';
    toast(unchanged ? tsMediaT("Entwurf gespeichert.","Draft saved.") : tsMediaT("Entwurf gespeichert. Neuere Änderungen sind noch ungespeichert.","Draft saved. More recent changes are still unsaved."));
    v1723LoadDrafts();
  } catch (e) {
    toast(e.message, true);
  } finally { v2181DraftBusy = false; }
}

async function v1723LoadDrafts() {
  if (!auth) return;
  const list = $('v1723DraftList');
  if (!list) return;
  try {
    const owner = auth;
    const items = await api('/api/drafts');
    if (auth !== owner) return;
    list.innerHTML = items.map(d =>
      `<div class="v1723-draft-card"><div><strong>${esc(d.title)}</strong><small>${tsMediaT('Aktualisiert:','Updated:')} ${new Date(d.updated_at).toLocaleString(tsMediaT('de-DE','en-GB'))} · ${d.media_count} ${tsMediaT('Mediendatei(en)','media file(s)')}</small></div>` +
      `<div class="row"><button type="button" class="tiny" data-draft-open="${esc(d.id)}">${tsMediaT('✎ Öffnen','✎ Open')}</button>` +
      `<button type="button" class="danger tiny" data-draft-del="${esc(d.id)}">${tsMediaT('Löschen','Delete')}</button></div></div>`
    ).join('') || `<p class="v17-empty">${tsMediaT('Noch keine Entwürfe gespeichert.','No saved drafts yet.')}</p>`;
    list.querySelectorAll('[data-draft-open]').forEach(b => b.addEventListener('click', () => v1723OpenDraft(b.dataset.draftOpen)));
    list.querySelectorAll('[data-draft-del]').forEach(b => b.addEventListener('click', () => v1723DeleteDraft(b.dataset.draftDel)));
  } catch (e) {
    list.innerHTML = '<p class="hint">⚠ ' + esc(e.message) + '</p>';
  }
}

document.addEventListener('ts-language-change',()=>{if(auth && $('drafts')?.classList.contains('active')) v1723LoadDrafts();});

async function v1723OpenDraft(id) {
  v2181DraftEnter();
  if (!v2181DraftMayReplace()) return;
  const owner = auth, snapshot = v2181DraftSnapshot();
  v2181DraftBusy = true;
  try {
    const draft = await api('/api/drafts/' + encodeURIComponent(id));
    if (auth !== owner || v2181DraftSnapshot() !== snapshot) return;
    const p = draft.payload || {};
    v1723ActiveDraftId = draft.id;
    if ($('v1723DraftTitle')) $('v1723DraftTitle').value = draft.title || '';
    if ($('v17Caption')) $('v17Caption').value = p.caption || '';
    if ($('v17Due')) $('v17Due').value = p.due_at || v17DefaultDueValue();
    const radio = document.querySelector('input[name="v17SendMode"][value="' + (p.send_now ? 'now' : 'schedule') + '"]');
    if (radio) radio.checked = true;
    v17ToggleSchedule();
    v17State.defaultImage = p.default_image || '';
    v17State.defaultVideo = p.default_video || '';
    if ($('v23YoutubeTitle')) $('v23YoutubeTitle').value = p.youtube_title || '';
    if ($('v17YoutubePrivacy') && p.youtube_privacy) $('v17YoutubePrivacy').value = p.youtube_privacy;
    if ($('v17TikTokAigc')) $('v17TikTokAigc').checked = !!p.tiktok_aigc;
    if ($('v17TikTokConsent')) $('v17TikTokConsent').checked = false;
    v17State.targets = Array.isArray(p.targets) ? p.targets.map(t => ({ ...t })) : [];
    if ($('v1723DraftSaved')) $('v1723DraftSaved').textContent = tsMediaT('✎ Entwurf „','✎ Draft “') + draft.title + tsMediaT('“ geladen.','” loaded.');
    nav('publish');
    v2181DraftClean();
    toast(tsMediaT("Entwurf geladen.","Draft loaded."));
  } catch (e) {
    toast(e.message, true);
  } finally { v2181DraftBusy = false; }
}

async function v1723DeleteDraft(id) {
  if (!confirm(tsMediaT("Diesen Entwurf löschen? Die Mediendateien bleiben in der Mediathek erhalten.","Delete this draft? Media files will remain in the media library."))) return;
  try {
    await api('/api/drafts/' + encodeURIComponent(id), { method: 'DELETE' });
    if (v1723ActiveDraftId === id) v1723ActiveDraftId = '';
    v1723LoadDrafts();
    toast(tsMediaT("Entwurf gelöscht.","Draft deleted."));
  } catch (e) {
    toast(e.message, true);
  }
}

function v1723New() {
  v2181DraftEnter();
  if (!v2181DraftMayReplace()) return;
  v1723ActiveDraftId = '';
  if ($('v1723DraftTitle')) $('v1723DraftTitle').value = '';
  if ($('v17Caption')) $('v17Caption').value = '';
  if ($('v23YoutubeTitle')) $('v23YoutubeTitle').value = '';
  if ($('v17Due')) $('v17Due').value = v17DefaultDueValue();
  v17State.targets = [];
  if ($('v1723DraftSaved')) $('v1723DraftSaved').textContent = tsMediaT("Neuer leerer Entwurf gestartet.","New empty draft started.");
  nav('publish');
  v2181DraftClean();
}

;
// Original module: v1724.js
/* TimeSave Social V17.24 · Schnitt+ (Tempo, Ton, Drehung, Spiegeln & In/Out-Schnittmarken) */
'use strict';

function v1724ApplyPreviewTransform() {
  const speed = Number($('v1724Speed')?.value || 1);
  const vol = Number($('v1724Volume')?.value ?? 100);
  const rot = Number($('v1724Rotation')?.value || 0);
  const mirror = !!$('v1724Mirror')?.checked;
  if ($('v1724VolumeValue')) $('v1724VolumeValue').textContent = vol + ' %';
  const vid = $('v9PreviewVideo');
  if (vid) {
    if(vid.playbackRate!==speed)vid.playbackRate = speed;
    vid.muted = vol === 0;
    vid.volume = Math.min(1, vol / 100);
    if (typeof v2149UpdateMix === "function" && v2149Ready) v2149UpdateMix();
  }
  const swapped = Math.abs(rot % 180) === 90;
  for (const el of [$('v9PreviewVideo'), $('v9PreviewImage')]) {
    if (!el) continue;
    el.style.inset = 'auto';
    el.style.left = '50%';
    el.style.top = '50%';
    el.style.width = swapped ? '100cqh' : '100%';
    el.style.height = swapped ? '100cqw' : '100%';
    el.style.transform = `translate(-50%, -50%) scaleX(${mirror ? -1 : 1}) rotate(${rot}deg)`;
  }
  if (typeof v2194PaintBlur === 'function' && typeof v2194VideoFilter === 'function' && typeof v2135ColorValues === 'function') v2194PaintBlur($('v179BackgroundMode')?.value, v2194VideoFilter($('v9VideoFilter')?.value, v2135ColorValues()));
  if ($('v1724EditorInfo') && v177State?.isVideo && v177State.duration > 0) {
    const outSec = Math.round((v177ClipLength() / speed) * 10) / 10;
    $('v1724EditorInfo').textContent = 'Original: ' + v177FmtClock(v177State.duration) + ' · Bei ' + speed + '× Tempo ca. ' + v177FmtClock(outSec) + ' Ausgabelänge.';
  }
}

['v1724Speed', 'v1724Volume', 'v1724Rotation', 'v1724Mirror'].forEach(id => {
  $(id)?.addEventListener('input', v1724ApplyPreviewTransform);
  $(id)?.addEventListener('change', v1724ApplyPreviewTransform);
});

$('v1724SetIn')?.addEventListener('click', () => {
  const vid = $('v9PreviewVideo');
  if (!vid || !v177State?.isVideo) return;
  const start = Math.round(vid.currentTime * 10) / 10;
  if ($('v9VideoTrim')) $('v9VideoTrim').value = String(start);
  const remaining = Math.max(1, Math.round(((v177State.duration || start + 8) - start) * 10) / 10);
  if ($('v9VideoDuration') && Number($('v9VideoDuration').value) > remaining) $('v9VideoDuration').value = String(remaining);
  v2134RefreshTrim();
  toast(ts2343Text("Ausschnitt-Start auf {time} gesetzt.",{time:v177FmtClock(start)}));
});

$('v1724SetOut')?.addEventListener('click', () => {
  const vid = $('v9PreviewVideo');
  if (!vid || !v177State?.isVideo) return;
  const start = Number($('v9VideoTrim')?.value) || 0;
  const cur = Math.round(vid.currentTime * 10) / 10;
  if (cur <= start + 0.9) { toast(ts2343Text("Das Ende muss mindestens 1 Sekunde hinter dem Start liegen."), true); return; }
  if ($('v9VideoDuration')) $('v9VideoDuration').value = String(Math.round((cur - start) * 10) / 10);
  v2134RefreshTrim();
  toast(ts2343Text("Ausschnitt-Ende auf {time} gesetzt.",{time:v177FmtClock(cur)}));
});

$('v1724TrimFull')?.addEventListener('click', () => {
  const start = Number($('v9VideoTrim')?.value) || 0;
  const rem = Math.max(1, Math.round(((v177State?.duration || 8) - start) * 10) / 10);
  if ($('v9VideoDuration')) $('v9VideoDuration').value = String(rem);
  v2134RefreshTrim();
  toast(ts2343Text("Ganzen Rest ab Start gewählt ({time}).",{time:v177FmtClock(rem)}));
});


function v2134RefreshTrim(){
  const mode=document.querySelector('input[name="v177LengthMode"][value="trim"]');
  if(mode){mode.checked=true;mode.dispatchEvent(new Event('change'));}
  v1724ApplyPreviewTransform();
}
function v2134FillMusic(){
  const sel=$('v2134Music'); if(!sel)return;
  const previous=sel.value;
  sel.replaceChildren(new Option('Kein Hintergrundton',''));
  for(const item of media) if(item.mime==='video/mp4') sel.add(new Option(item.original_name||item.id,item.id));
  if([...sel.options].some(o=>o.value===previous))sel.value=previous;
}
const v2134OldChoices=renderMediaChoices;
renderMediaChoices=function(){v2134OldChoices();v2134FillMusic();};
v2134FillMusic();
document.querySelectorAll('[data-audio-volume]').forEach(btn=>btn.addEventListener('click',()=>{$('v1724Volume').value=btn.dataset.audioVolume;v1724ApplyPreviewTransform();}));
$('v2134MusicVolume')?.addEventListener('input',()=>{$('v2134MusicValue').textContent=$('v2134MusicVolume').value+' %';});
for(const id of ['v9VideoTrim','v9VideoDuration']) $(id)?.addEventListener('input',v1724ApplyPreviewTransform);
document.querySelectorAll('input[name="v177LengthMode"]').forEach(r=>r.addEventListener('change',v1724ApplyPreviewTransform));

// Native original audio + a separately streamed, synchronized music preview.
const v2149Video=$('v9PreviewVideo');
const v2149Music=new Audio();v2149Music.preload='metadata';v2149Music.loop=true;
let v2149MusicBlocked=false,v2149MusicRequest=null,v2149MusicId='',v2149Ready=true,v2149AudioContext=null,v2149OriginalGain=null,v2149MusicGain=null;
function v2149EnableAudio(){
  v2149MusicBlocked=false;
  if(!v2149AudioContext){
    const Context=window.AudioContext||window.webkitAudioContext;
    if(Context){try{
      v2149AudioContext=new Context();
      const limiter=v2149AudioContext.createDynamicsCompressor();limiter.threshold.value=-2;limiter.knee.value=0;limiter.ratio.value=20;limiter.connect(v2149AudioContext.destination);
      v2149OriginalGain=v2149AudioContext.createGain();v2149MusicGain=v2149AudioContext.createGain();
      v2149AudioContext.createMediaElementSource(v2149Video).connect(v2149OriginalGain).connect(limiter);
      v2149AudioContext.createMediaElementSource(v2149Music).connect(v2149MusicGain).connect(limiter);
    }catch(e){console.warn('Audio preview setup',e);}}
  }
  v2149AudioContext?.resume().catch(()=>{});v2149UpdateMix();
}
function v2149UpdateMix(){
  const speed=Number($('v1724Speed')?.value)||1, duration=v177ClipLength()/speed;
  const t=Math.max(0,(v2149Video.currentTime-v177TrimOffset())/speed);
  let a=Number($('v2134FadeIn')?.value)||0,b=Number($('v2134FadeOut')?.value)||0;
  const scale=a+b?Math.min(1,duration/(a+b)):1;a*=scale;b*=scale;
  const fade=Math.max(0,Math.min(1,a?t/a:1,b?(duration-t)/b:1));
  const original=Number($('v1724Volume')?.value??100)/100,music=Number($('v2134MusicVolume')?.value??25)/100;
  if(v2149OriginalGain&&v2149MusicGain){v2149Video.volume=1;v2149Video.muted=original===0;v2149OriginalGain.gain.value=original*fade;v2149Music.volume=1;v2149MusicGain.gain.value=music*fade;}
  else{v2149Video.volume=Math.min(1,original*fade);v2149Video.muted=original===0;v2149Music.volume=Math.min(1,music*fade);}
  if(v2149MusicBlocked||v2149Video.paused||v2149Video.ended||v2149Video.seeking||!v2149MusicId||!v2149Music.getAttribute('src')||t>=duration){v2149Music.pause();return;}
  if(Number.isFinite(v2149Music.duration)&&v2149Music.duration>0){const target=t%v2149Music.duration;if(Math.abs(v2149Music.currentTime-target)>.35)v2149Music.currentTime=target;}
  if(v2149Music.paused)v2149Music.play().catch(e=>{if(e.name==='NotAllowedError'&&!v2149MusicBlocked){v2149MusicBlocked=true;toast(ts2343Text("Hintergrundton: Bitte Wiedergabe erneut starten."),true);}});
}
async function v2149LoadMusic(){
  v2149MusicRequest?.abort();v2149Music.pause();v2149Music.removeAttribute('src');v2149Music.load();
  const session=auth,id=$('v2134Music')?.value||'';v2149MusicId=id;if(!id)return;
  const request=new AbortController();v2149MusicRequest=request;
  try{const url=await v9StreamURL(id,request.signal);if(!request.signal.aborted&&auth===session&&v2149MusicId===id){v2149Music.src=url;v2149UpdateMix();}}
  catch(e){if(!request.signal.aborted)toast('Hintergrundton: '+e.message,true);}
}
$('v2134Music')?.addEventListener('change',()=>{v2149EnableAudio();v2149LoadMusic();});
$('v177PlayPause')?.addEventListener('click',v2149EnableAudio,true);
v2149Video.addEventListener('pointerdown',v2149EnableAudio);
v2149Video.addEventListener('play',()=>{v2149EnableAudio();if(($('v2134Music')?.value||'')!==v2149MusicId)v2149LoadMusic();});
for(const event of ['timeupdate','seeked','seeking','pause','ended','ratechange','loadedmetadata','emptied'])v2149Video.addEventListener(event,v2149UpdateMix);
v2149Music.addEventListener('loadedmetadata',v2149UpdateMix);
for(const id of ['v2134MusicVolume','v2134FadeIn','v2134FadeOut'])$(id)?.addEventListener('input',v2149UpdateMix);
new MutationObserver(()=>{if(!$('videoStudio').classList.contains('active')){v2149Video.pause();v2149Music.pause();}}).observe($('videoStudio'),{attributes:true,attributeFilter:['class']});
v1724ApplyPreviewTransform();

document.addEventListener('ts-media-session-reset',()=>{
  v2149MusicRequest?.abort(); v2149MusicRequest=null; v2149MusicId='';
  v2149Music.pause(); v2149Music.removeAttribute('src'); v2149Music.load();
  if($('v2134Music'))$('v2134Music').value='';
  v2149AudioContext?.suspend().catch(()=>{});
});

;
// Original module: v1725.js
/* TimeSave Social V17.25 · UX Polish, Sorting, Onboarding, Tab Session & Pro Video Workspace */
'use strict';

const V1725_SESSION_KEY = 'timesave_tab_token';
let v1725ActiveVideoTab = 'basis';
let v1725ActiveAccountTab = 'overview';

// 1. Optional branding (makes giving a dedicated instance to another person effortless)
async function v1725LoadBranding() {
  try {
    const r = await fetch('/api/branding');
    if (!r.ok) return;
    const b = await r.json();
    if (!b.brand_name) return;
    if ($('v1725BrandName')) $('v1725BrandName').textContent = b.brand_name;
    if ($('v1725BrandSub') && b.brand_subtitle) $('v1725BrandSub').textContent = b.brand_subtitle;
    if ($('v1725LoginEyebrow')) $('v1725LoginEyebrow').textContent = 'BY SOLVETEC · WILLKOMMEN';
    if ($('v1725TopEyebrow')) $('v1725TopEyebrow').textContent = b.brand_name.toUpperCase() + ' · ' + (b.brand_subtitle || 'BY SOLVETEC');
    document.title = b.brand_name + ' · by Solvetec';
  } catch {}
}

// 2. Password reveal + tab-scoped sessionStorage persistence (survives F5, cleared when tab closes)
function v1725TogglePassword() {
  const input = $('admin'), btn = $('v1725TogglePw');
  if (!input) return;
  const show = input.type === 'password';
  input.type = show ? 'text' : 'password';
  if (btn) btn.textContent = show ? '🙈' : '👁';
}

function v1725Logout() {
  try { sessionStorage.removeItem(V1725_SESSION_KEY); } catch {}
  auth = '';
  v1714ResetRuntime();
  tsCheckState=null;renderAccountChecks();
  if ($('admin')) $('admin').value = '';
  if ($('appShell')) $('appShell').hidden = true;
  if ($('loginScreen')) $('loginScreen').hidden = false;
  toast(ts2343Text("Sicher aus diesem Browser-Tab abgemeldet."));
}

const v1725PrevLogin = login;
login = async function() {
  await v1725PrevLogin();
  if (auth && $('appShell') && !$('appShell').hidden) {
    try { sessionStorage.setItem(V1725_SESSION_KEY, auth); } catch {}
  }
};

// Auto-restore token within the same tab on reload (e.g. after F5)
window.addEventListener('DOMContentLoaded', async () => {
  v1725LoadBranding();
  v1725InitSettingsBadges();
  v1725TagAccountCards();
  v1725AccountTab(v1725ActiveAccountTab);
  v1725TagVideoGroups();
  v1725VideoTab('basis');
  try {
    const saved = sessionStorage.getItem(V1725_SESSION_KEY);
    if (saved && $('admin')) {
      try { await v18FinishSession(saved); } catch { auth = ''; sessionStorage.removeItem(V1725_SESSION_KEY); }
    }
    if (!auth && !new URLSearchParams(location.search).has('invite')) {
      const response = await fetch('/api/auth/resume', {method:'POST'});
      if (response.ok) {
        const body = await response.json();
        if (body.token) await v18FinishSession(body.token);
      }
    }
  } catch {}
});

// 3. Extend media sorting with 'big' and 'small' (file size)
const v1725PrevSortMedia = v17SortMedia;
v17SortMedia = function(kind, search, sort) {
  if (sort === 'big' || sort === 'small') {
    const list = v1725PrevSortMedia(kind, search, 'new');
    list.sort((a, b) => sort === 'big' ? ((b.bytes || 0) - (a.bytes || 0)) : ((a.bytes || 0) - (b.bytes || 0)));
    return list;
  }
  return v1725PrevSortMedia(kind, search, sort);
};

// 4. Dashboard: Interactive 3-Step Onboarding Checklist & Upcoming Posts
function v1725RenderDashboardExtras() {
  const itemsEl = $('v1725ChecklistItems');
  const barEl = $('v1725ChecklistBar');
  const badgeEl = $('v1725ChecklistBadge');
  if (itemsEl) {
    const step1 = accounts.length > 0;
    const step2 = media.some(m => !m.missing);
    const step3 = jobs.some(j => j.status !== 'cancelled');
    const doneCount = [step1, step2, step3].filter(Boolean).length;
    if (badgeEl) {
      badgeEl.textContent = doneCount + ' / 3 erledigt';
      badgeEl.className = 'pill ' + (doneCount === 3 ? 'green' : 'amber');
    }
    if (barEl) barEl.style.width = Math.round((doneCount / 3) * 100) + '%';
    const steps = [
      { done: step1, title: '1 · Erste Plattform verbinden', desc: step1 ? accounts.length + ' Konto/Konten verbunden' : 'Instagram, Facebook, Telegram, TikTok oder YouTube verknüpfen', action: () => nav('accounts'), label: 'Konten öffnen' },
      { done: step2, title: '2 · Bild oder Video hochladen', desc: step2 ? media.filter(m => !m.missing).length + ' Datei(en) in deiner Mediathek' : 'JPG, PNG oder MP4 direkt in TimeSave Social laden', action: () => nav('publish'), label: 'Hochladen' },
      { done: step3, title: '3 · Ersten Beitrag planen oder testen', desc: step3 ? jobs.filter(j => j.status !== 'cancelled').length + ' Beitrag/Beiträge in Planung & Archiv' : 'Medium, Ziel und Zeitpunkt wählen und bestätigen', action: () => nav('publish'), label: 'Loslegen' },
    ];
    itemsEl.replaceChildren();
    for (const s of steps) {
      const row = document.createElement('div');
      row.className = 'v1725-step-row' + (s.done ? ' done' : '');
      const left = document.createElement('div');
      left.innerHTML = `<strong>${s.done ? '✓ ' : '○ '}${esc(s.title)}</strong><small>${esc(s.desc)}</small>`;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = s.done ? 'outline tiny' : 'tiny';
      btn.textContent = s.done ? 'Öffnen' : s.label;
      btn.addEventListener('click', s.action);
      row.append(left, btn);
      itemsEl.appendChild(row);
    }
  }
  const upEl = $('v1725UpcomingList');
  if (upEl) {
    const upcoming = jobs
      .filter(j => j.status === 'scheduled' || j.status === 'awaiting_confirmation')
      .sort((a, b) => (a.due_at || '').localeCompare(b.due_at || ''))
      .slice(0, 4);
    if (!upcoming.length) {
      upEl.innerHTML = '<p class="v17-caption">Noch keine anstehenden Beiträge. Erstelle deinen nächsten Beitrag über „Veröffentlichen“.</p>';
    } else {
      upEl.innerHTML = upcoming.map(j =>
        `<div class="v1725-up-item"><div><strong>${icon[j.platform] || ''} ${esc(j.original_name)}</strong>` +
        `<small>${new Date(j.due_at).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' })} · ${esc(fmtNames[j.format] || j.format)}</small></div>` +
        `<span class="pill amber">${j.status === 'awaiting_confirmation' ? 'Verarbeitet' : 'Geplant'}</span></div>`
      ).join('');
    }
  }
}

// 5. Dynamic 4-Step Flow Indicator on #publish
function v1725UpdatePublishFlow() {
  const steps = document.querySelectorAll('#publish .v17-flow > span');
  if (steps.length < 4) return;
  const hasMedia = !!(v17State.defaultImage || v17State.defaultVideo || v17State.targets.some(t => t.mediaId));
  const hasTargets = v17State.targets.length > 0;
  const sendMode = document.querySelector('input[name="v17SendMode"]:checked')?.value || 'schedule';
  const hasWhen = sendMode === 'now' || !!$('v17Due')?.value;
  const ready = hasMedia && hasTargets && hasWhen;
  const states = [hasMedia, hasTargets, hasTargets && hasWhen, ready];
  let currentIdx = states.findIndex(ok => !ok);
  if (currentIdx === -1) currentIdx = 3;
  steps.forEach((el, idx) => {
    el.classList.toggle('done', states[idx] && idx < currentIdx);
    el.classList.toggle('current', idx === currentIdx);
  });
}

const v1725PrevRenderSelected = v17RenderSelectedTargets;
v17RenderSelectedTargets = function() {
  v1725PrevRenderSelected();
  v1725UpdatePublishFlow();
};
['v17Caption', 'v17Due'].forEach(id => $(id)?.addEventListener('input', v1725UpdatePublishFlow));
document.querySelectorAll('input[name="v17SendMode"]').forEach(r => r.addEventListener('change', v1725UpdatePublishFlow));

// 6. Queue: Quick Status Pills + Real Sorting
function v1725RenderQueuePills() {
  const box = $('v1725QueuePills');
  if (!box) return;
  const current = $('jobFilterState')?.value || '';
  const counts = {
    '': jobs.length,
    scheduled: jobs.filter(j => j.status === 'scheduled').length,
    published: jobs.filter(j => ['published', 'published_manual'].includes(j.status)).length,
    needs_review: jobs.filter(j => j.status === 'needs_review').length,
    manual: jobs.filter(j => j.status === 'manual').length,
  };
  const defs = [
    ['', 'Alle (' + counts[''] + ')'],
    ['scheduled', '⏳ Geplant (' + counts.scheduled + ')'],
    ['published', '✅ Veröffentlicht (' + counts.published + ')'],
    ['needs_review', '⚠️ Prüfen (' + counts.needs_review + ')'],
    ['manual', '✋ Manuell (' + counts.manual + ')'],
  ];
  box.innerHTML = defs.map(([val, label]) =>
    `<button type="button" class="${current === val ? 'selected' : ''}" data-qstate="${esc(val)}">${esc(label)}</button>`
  ).join('');
  box.querySelectorAll('[data-qstate]').forEach(b => b.addEventListener('click', () => {
    if ($('jobFilterState')) $('jobFilterState').value = b.dataset.qstate;
    renderJobs();
  }));
}

renderJobs = function() {
  v1725RenderQueuePills();
  const platform = $('jobFilterPlatform')?.value || '';
  const state = $('jobFilterState')?.value || '';
  const query = ($('jobSearch')?.value || '').toLowerCase().trim();
  const sortBy = $('v1725JobSort')?.value || 'due_desc';

  const filtered = jobs.filter(j =>
    (!platform || j.platform === platform) &&
    (!state || (state === 'published' ? ['published', 'published_manual'].includes(j.status) : j.status === state)) &&
    (!query || [j.original_name, j.caption, j.result, j.platform, new Date(j.due_at).toLocaleDateString('de-DE')].join(' ').toLowerCase().includes(query))
  );

  if (sortBy === 'due_asc') {
    const rank = s => s === 'scheduled' ? 0 : s === 'awaiting_confirmation' ? 1 : s === 'needs_review' ? 2 : 3;
    filtered.sort((a, b) => rank(a.status) - rank(b.status) || (a.due_at || '').localeCompare(b.due_at || ''));
  } else if (sortBy === 'due_old') {
    filtered.sort((a, b) => (a.due_at || '').localeCompare(b.due_at || ''));
  } else if (sortBy === 'platform') {
    filtered.sort((a, b) => (a.platform || '').localeCompare(b.platform || '') || (b.due_at || '').localeCompare(a.due_at || ''));
  } else if (sortBy === 'status') {
    filtered.sort((a, b) => (a.status || '').localeCompare(b.status || '') || (b.due_at || '').localeCompare(a.due_at || ''));
  } else {
    filtered.sort((a, b) => (b.due_at || '').localeCompare(a.due_at || ''));
  }

  $('jobRows').innerHTML = filtered.map(j => {
    const st = stateLabels[j.status] || [j.status, 'gray'];
    let buttons = '';
    if (j.status === 'scheduled') buttons = `<button class="outline tiny" onclick="editJob('${esc(j.id)}')">✏️ Bearbeiten</button> <button class="outline tiny" onclick="jobAction('${esc(j.id)}','cancel')">Stornieren</button>`;
    if (j.status === 'manual') buttons = `<button class="outline tiny" onclick="downloadMedia('${esc(j.media_id)}')">Bild ↓</button> <button class="outline tiny" onclick="jobAction('${esc(j.id)}','mark-published')">Erledigt ✓</button>`;
    if (j.status === 'needs_review') buttons = `<button class="danger tiny" onclick="jobAction('${esc(j.id)}','retry')">Nach Prüfung erneut</button>`;
    const pp = j.publication_progress;
    const progress = j.status === 'processing' ? `<div><progress max="100" ${j.platform === 'telegram_story' && pp?.progress ? 'value="'+Math.min(99,Number(pp.progress)||0)+'"' : ''} style="width:100%;accent-color:var(--accent,#a78bfa)"></progress><small>${esc(pp?.message || 'Wird verarbeitet …')}</small></div>` : '';
    const waiting = j.waiting_for ? `<br><span class="pill amber">⏳ Wartet auf Karte ${j.waiting_for}</span>` : '';
    return `<tr><td class="nowrap">${new Date(j.due_at).toLocaleString('de-DE')}</td><td>${esc(j.original_name)}${j.series_id ? `<br><small>🔮 Karte ${j.position} / 4</small>` : ''}</td><td>${icon[j.platform] || ''} ${esc(providers[j.platform]?.name || j.platform)}<br><small>${esc(fmtNames[j.format] || j.format)}</small></td><td><span class="pill ${st[1]}">${esc(st[0])}</span>${waiting}${progress}</td><td>${(j.planning_warnings || []).map(w => `<div class="pill amber">⚠ ${esc(w)}</div>`).join('')}${esc(j.result || '')}<br><small>${esc(j.caption || '')}</small></td><td><div class="row">${buttons}</div></td></tr>`;
  }).join('') || '<tr><td colspan="6">Keine passenden Veröffentlichungen.</td></tr>';
};

// 7. Accounts: Clean Category Subtabs (ends visual overwhelm)
function v1725TagAccountCards() {
  const cards = Array.from(document.querySelectorAll('#accounts > .card'));
  cards.forEach((card, idx) => {
    let group = 'overview';
    if (idx === 0) group = 'overview';
    else if (card.id === 'v1712TelegramPanel' || card.id === 'v16TelegramStoryConnect' || card.querySelector('#telegramToken')) group = 'telegram';
    else if (card.classList.contains('meta-card')) group = 'meta';
    else if (card.id === 'v1712TikTokPanel' || card.textContent.includes('TikTok for Developers')) group = 'tiktok';
    card.dataset.accGroup = group;
  });
}

function v1725AccountTab(tab) {
  v1725ActiveAccountTab = tab === 'all' ? 'overview' : (tab || 'overview');
  document.querySelectorAll('#v1725AccountTabs button').forEach(b => { const selected = b.dataset.accTab === v1725ActiveAccountTab; b.classList.toggle('selected', selected); b.setAttribute('aria-pressed', String(selected)); });
  document.querySelectorAll('#accounts > .card').forEach(card => {
    const g = card.dataset.accGroup || 'overview';
    const visible = g === 'overview' || g === v1725ActiveAccountTab;
    card.classList.toggle('v1725-hidden', !visible);
  });
  v189FilterAccounts();
}

function v189FilterAccounts() {
  const groups = {meta:['facebook','instagram','threads'], telegram:['telegram','telegram_story'], tiktok:['tiktok'], youtube:['youtube']};
  const allowed = groups[v1725ActiveAccountTab];
  const known = Object.values(groups).flat();
  const cards = Array.from(document.querySelectorAll('#connectionCards > .connection'));
  cards.forEach(card => {
    const visible = v1725ActiveAccountTab === 'other' ? !known.includes(card.dataset.provider) : (!allowed || allowed.includes(card.dataset.provider));
    card.classList.toggle('v1725-hidden', !visible);
  });
  const visible = cards.filter(card => !card.classList.contains('v1725-hidden'));
  const names = {overview:'Deine Plattformkonten',meta:'Facebook, Instagram & Threads',telegram:'Telegram',tiktok:'TikTok',youtube:'YouTube',other:'Weitere Plattformen'};
  const title = document.getElementById('tsConnectionTitle');
  if (title) title.textContent = names[v1725ActiveAccountTab] || names.overview;
  const count = document.getElementById('tsConnectionCount');
  if (count) count.textContent = cards.length ? `${visible.length} Plattformbereiche · ${visible.reduce((n, card) => n + card.querySelectorAll('.ts-linked-account').length, 0)} hinterlegte Konten` : 'Konten werden geladen …';
}

// 8. Settings: Add clear beginner-friendly priority badges
function v1725InitSettingsBadges() {
  const summaries = document.querySelectorAll('#settings details > summary');
  summaries.forEach(sum => {
    if (sum.querySelector('.v1725-badge')) return;
    const text = sum.textContent || '';
    const badge = document.createElement('span');
    if (text.includes('Unified Login') || text.includes('Facebook')) {
      badge.className = 'v1725-badge main';
      badge.textContent = 'Empfohlen';
    } else if (text.includes('YouTube') || text.includes('TikTok') || text.includes('Threads') || text.includes('LinkedIn')) {
      badge.className = 'v1725-badge opt';
      badge.textContent = 'Optional';
    } else {
      badge.className = 'v1725-badge alt';
      badge.textContent = 'Nur Alternative';
    }
    sum.appendChild(badge);
  });
}

// 9. Pro Video Editor: Tool Tabs, 1-Click Style Presets, ±1s Scrubbing, Shortcuts, Duplicate Layer, Export Summary
function v1725TagVideoGroups() {
  const panel = $('v1725VideoControls');
  if (!panel) return;
  let currentGroup = 'basis';
  for (const child of Array.from(panel.children)) {
    if (child.id === 'v2137SheetHead') continue;
    if (child.dataset.vgroup) continue;
    if (child.classList.contains('v1724-panel')) {
      child.dataset.vgroup = 'cut';
      continue;
    }
    if (child.classList.contains('v177-section-head')) {
      const step = child.querySelector('.v177-step')?.textContent?.trim();
      if (step === '01') currentGroup = 'basis';
      else if (step === '02') currentGroup = 'cut';
      else if (step === '03') currentGroup = 'text';
      else if (step === '04') currentGroup = 'export';
    }
    child.dataset.vgroup = currentGroup;
  }
}

function v1725VideoTab(tab) {
  v1725ActiveVideoTab = tab || 'basis';
  const panel = $('v1725VideoControls');
  if (!panel) return;
  for (const child of Array.from(panel.children)) {
    if (child.id === 'v2137SheetHead') continue;
    const grp = child.dataset.vgroup || 'basis';
    child.classList.toggle('v1725-hidden', v1725ActiveVideoTab !== 'all' && !grp.split(' ').includes(v1725ActiveVideoTab));
  }
  v1725UpdateExportSummary();
}

function v1725UpdateExportSummary() {
  const el = $('v1725ExportSummary');
  if (!el) return;
  const id = $('v9VideoSource')?.value;
  const item = media.find(m => m.id === id);
  if (!item) {
    el.innerHTML = '<b>Noch kein Medium gewählt.</b> Wähle unter „Format & Medium“ zuerst ein Video oder Bild aus.';
    return;
  }
  const fmtNamesLocal = { story: '9:16 Hochkant', square: '1:1 Quadrat', portrait: '4:5 Feed', landscape: '16:9 Querformat' };
  const mode = document.querySelector('input[name="v177LengthMode"]:checked')?.value || 'full';
  const speed = Number($('v1724Speed')?.value || 1);
  const vol = Number($('v1724Volume')?.value ?? 100);
  const rot = Number($('v1724Rotation')?.value || 0);
  const mirror = !!$('v1724Mirror')?.checked;
  const activeTexts = (v177State?.layers || []).filter(l => (l.title || '').trim() || (l.subtitle || '').trim() || (l.badge || '').trim()).length;
  const lenText = v177State?.isVideo
    ? (mode === 'trim' ? ('Ausschnitt ' + ($('v9VideoDuration')?.value || '?') + ' s ab ' + ($('v9VideoTrim')?.value || '0') + ' s') : ('Komplettes Video' + (v177State.duration ? ' (' + v177FmtClock(v177State.duration / speed) + ')' : '')))
    : ('Foto-Video (' + ($('v177PhotoSeconds')?.value || 8) + ' s)');
  el.innerHTML =
    `<b>Export-Übersicht:</b> ${esc(item.original_name)}<br>` +
    `Format: <b>${esc(fmtNamesLocal[$('v9VideoFormat')?.value] || '9:16')}</b> · Länge: <b>${esc(lenText)}</b><br>` +
    `Tempo: <b>${speed}×</b> · Ton: <b>${vol === 0 ? 'Stumm' : vol + ' %'}</b>` +
    (rot ? ` · Drehung: <b>${rot}°</b>` : '') +
    (mirror ? ' · <b>Gespiegelt</b>' : '') +
    ` · Texteinblendungen: <b>${activeTexts}</b>`;
}

function v1725VideoPreset(name) {
  const presets = {
    royal:  { filter: 'cool', bg: 'blur', color: '#fff3dc', opacity: '76', fade: true },
    warm:   { filter: 'warm', bg: 'cover', color: '#fff4d4', opacity: '68', fade: true },
    cinema: { filter: 'vivid', bg: 'cover', color: '#ffffff', opacity: '60', fade: true },
    clean:  { filter: 'normal', bg: 'blur', color: '#ffffff', opacity: '75', fade: false },
  };
  const p = presets[name];
  if (!p) return;
  if ($('v9VideoFilter')) $('v9VideoFilter').value = p.filter;
  if (typeof v2135RefreshColors === 'function') v2135RefreshColors();
  if ($('v179BackgroundMode')) $('v179BackgroundMode').value = p.bg;
  if ($('v9VideoColor')) $('v9VideoColor').value = p.color;
  if ($('v179BoxOpacity')) $('v179BoxOpacity').value = p.opacity;
  if ($('v9VideoFade')) $('v9VideoFade').checked = p.fade;
  if (typeof v177SyncInputsToLayer === 'function') v177SyncInputsToLayer();
  v1725UpdateExportSummary();
  toast(ts2343Text("Video-Stil „{name}“ angewendet.",{name}));
}

function v1725VideoReset() {
  if ($('v9VideoFilter')) $('v9VideoFilter').value = 'normal';
  if (typeof v2135ResetColors === 'function') v2135ResetColors();
  if ($('v179BackgroundMode')) $('v179BackgroundMode').value = 'cover';
  if ($('v1724Speed')) $('v1724Speed').value = '1';
  if ($('v1724Volume')) $('v1724Volume').value = '100';
  if ($('v1724Rotation')) $('v1724Rotation').value = '0';
  if ($('v1724Mirror')) $('v1724Mirror').checked = false;
  if ($('v9VideoFade')) $('v9VideoFade').checked = false;
  const fullRadio = document.querySelector('input[name="v177LengthMode"][value="full"]');
  if (fullRadio) fullRadio.checked = true;
  if (typeof v177UpdateLengthPanels === 'function') v177UpdateLengthPanels();
  if (typeof v1724ApplyPreviewTransform === 'function') v1724ApplyPreviewTransform();
  if (typeof v177SyncInputsToLayer === 'function') v177SyncInputsToLayer();
  v1725UpdateExportSummary();
  toast(ts2343Text("Video-Einstellungen auf Original zurückgesetzt."));
}

function v1725DuplicateLayer() {
  if (!window.v177State) return;
  v177SyncInputsToLayer();
  const cur = v177CurrentLayer();
  if (!cur || v177State.layers.length >= 50) return;
  const nextStart = Math.round(((cur.end_seconds != null ? cur.end_seconds : (cur.start_seconds + 5)) + 0.2) * 10) / 10;
  const durCap = v177State.isVideo && v177State.duration > 0 ? v177State.duration : 14400;
  const safeStart = Math.min(Math.max(0, durCap - 1), nextStart);
  const safeEnd = Math.round(Math.min(durCap, safeStart + 5) * 10) / 10;
  v177State.layers.push({ ...cur, start_seconds: safeStart, end_seconds: safeEnd });
  v177State.activeIndex = v177State.layers.length - 1;
  v177LoadLayerToInputs();
  v1725UpdateExportSummary();
  toast(ts2343Text("Texteinblendung dupliziert (ab {time} s).",{time:safeStart}));
}

// ±1s fine scrubbing buttons & keyboard shortcuts inside Video Studio
$('v1725Back1')?.addEventListener('click', () => {
  const vid = $('v9PreviewVideo');
  if (vid && v177State?.isVideo) v177SeekBy(-1);
});
$('v1725Next1')?.addEventListener('click', () => {
  const vid = $('v9PreviewVideo');
  if (vid && v177State?.isVideo) v177SeekBy(1);
});

document.addEventListener('keydown', ev => {
  if (!$('videoStudio')?.classList.contains('active')) return;
  const tag = (document.activeElement?.tagName || '').toLowerCase();
  if (ev.defaultPrevented || ['input','textarea','select','button','a','summary','video'].includes(tag) || document.activeElement?.isContentEditable) return;
  const vid = $('v9PreviewVideo');
  if (!vid || !v177State?.isVideo) return;
  if (ev.code === 'Space') {
    ev.preventDefault();
    if (vid.paused) vid.play().catch(() => {}); else vid.pause();
  } else if (ev.key === 'ArrowLeft') {
    ev.preventDefault();
    v177SeekBy(-1);
  } else if (ev.key === 'ArrowRight') {
    ev.preventDefault();
    v177SeekBy(1);
  } else if (ev.key.toLowerCase() === 'i') {
    $('v1724SetIn')?.click();
  } else if (ev.key.toLowerCase() === 'o') {
    $('v1724SetOut')?.click();
  }
});

// Keep export summary & dashboard widgets fresh on any refresh/change
const v1725PrevRefresh = refresh;
refresh = async function() {
  const res = await v1725PrevRefresh();
  v1725RenderDashboardExtras();
  v1725UpdatePublishFlow();
  v1725UpdateExportSummary();
  return res;
};

// V22.35: adaptive queue polling; keep active jobs responsive without
// repeatedly fetching an idle archive or replacing unchanged controls.
let v2235QueuePoll=null, v2235QueueNext=0;
function v2235QueueVisible(){return !!auth && !document.hidden && navigator.onLine!==false && !$('appShell')?.hidden && $('queue')?.classList.contains('active');}
async function v2235PollQueue(){
 if(!v2235QueueVisible()) {v2235QueuePoll?.abort();v2235QueueNext=0;return;}
 if(v2235QueuePoll || Date.now()<v2235QueueNext) return;
 const controller=new AbortController(), session=auth, previous=jobs;
 v2235QueuePoll=controller;
 const timeout=setTimeout(()=>controller.abort(),12000);
 let delay=15000;
 try {
  const next=await api('/api/jobs',{signal:controller.signal});
  if(controller.signal.aborted || session!==auth || !v2235QueueVisible() || jobs!==previous) return;
  if(!Array.isArray(next))throw Error('Ungültige Auftragsliste');
  const active=next.some(j=>['processing','awaiting_confirmation'].includes(j.status) || (j.status==='scheduled' && Date.parse(j.due_at)<=Date.now()+30000));
  delay=active?3000:15000;
  if(JSON.stringify(previous)!==JSON.stringify(next)) {jobs=next;renderJobs();}
 } catch(e) {delay=30000;}
 finally {clearTimeout(timeout);if(v2235QueuePoll===controller){v2235QueuePoll=null;v2235QueueNext=v2235QueueVisible()?Date.now()+delay:0;}}
}
setInterval(v2235PollQueue,1000);
for(const event of ['visibilitychange'])document.addEventListener(event,()=>{v2235QueueNext=0;v2235PollQueue();});
window.addEventListener('online',()=>{v2235QueueNext=0;v2235PollQueue();});
window.addEventListener('offline',()=>v2235QueuePoll?.abort());

// V21.36: direct preview tools reuse the existing editor controls and state.
(function v2137DirectTools(){
  const studio=$('videoStudio'), panel=$('v1725VideoControls'), rail=studio?.querySelector('.v2136-rail');
  if(!studio || !panel || !rail) return;
  const stage=studio.querySelector('.v2137-stage'), clean=$('v2136Clean'), restore=$('v2137Restore');
  const names={basis:'Format & Medium',text:'Text',look:'Farben',cut:'Ton & Schnitt',export:'Speichern'};
  let tool=null, cleanMode=false;
  function sync(){
    panel.hidden=!tool || cleanMode;
    stage.classList.toggle('v2137-open',!panel.hidden);
    rail.hidden=cleanMode;restore.hidden=!cleanMode;
    rail.querySelectorAll('[data-v2136-tool]').forEach(b=>b.setAttribute('aria-pressed',String(!panel.hidden&&b.dataset.v2136Tool===tool)));
    clean.setAttribute('aria-pressed',String(cleanMode));
  }
  function openTool(next, reveal=false){
    cleanMode=false;tool=next;
    v1725TagVideoGroups();v1725VideoTab(next);
    $('v2137ToolTitle').textContent=names[next];sync();panel.scrollTop=0;
    if(next==='text' && !v177State.layers.length) $('v177AddLayer')?.click();
    if(reveal){const input=$('v9VideoTitle');if(input&&!input.closest('[hidden]'))panel.scrollTop=Math.max(0,input.getBoundingClientRect().top-panel.getBoundingClientRect().top+panel.scrollTop-70);}
  }
  function close(){const button=rail.querySelector(`[data-v2136-tool="${tool}"]`);tool=null;sync();button?.focus({preventScroll:true});}
  rail.addEventListener('click',e=>{const b=e.target.closest('[data-v2136-tool]');if(b){if(tool===b.dataset.v2136Tool)close();else openTool(b.dataset.v2136Tool);}});
  $('v2137Close').addEventListener('click',close);
  clean.addEventListener('click',()=>{tool=null;cleanMode=true;sync();restore.focus();});
  restore.addEventListener('click',()=>{cleanMode=false;sync();rail.querySelector('button').focus();});
  $('v9PreviewOverlay')?.addEventListener('v2136-edit-text',()=>openTool('text',true));
  stage.addEventListener('keydown',e=>{if(e.key==='Escape'&&tool){e.stopPropagation();close();}});
  // Late-added safe-zone hook belongs to the text tools as well.
  function groupLateTools(){
    const groups={v19HookCheck:'text',v19PresetsCard:'look',v19SilenceCard:'cut',v195ReframeCard:'basis',v195CaptionsCard:'text'};
    for(const [id,group] of Object.entries(groups)){
      const el=$(id);if(!el)continue;
      if(el.parentNode!==panel)panel.append(el);
      el.dataset.vgroup=group;
      el.classList.toggle('v1725-hidden',v1725ActiveVideoTab!==group);
    }
    for(const id of ['v19StudioToolsWrap','v195VideoToolsWrap']){
      const wrap=$(id);if(wrap){wrap.hidden=!wrap.children.length;wrap.dataset.vgroup='export';}
    }
  }
  new MutationObserver(groupLateTools).observe(panel,{childList:true});
  sync();
})();

;
// Original module: v18.js
/* TimeSave Social V18 · Multi-User Auth, Role-Aware Workspace, Invite Management & Theme Switcher */
'use strict';

let v18CurrentUser = null;
let v2203OpenSignup = false;
let v2203AuthBusy = false;
let v2203TabTouched = false;
function v2203SignupMode(open) {
  v2203OpenSignup = open === true;
  const labels = {v2203RegHeading: v2203OpenSignup ? 'Konto erstellen' : 'Einladung einlösen',
    v2203RegTab: v2203OpenSignup ? 'Konto erstellen' : 'Einladung verwenden',
    v2203CodeLabel: v2203OpenSignup ? 'Einladungscode (optional)' : 'Einladungscode',
    v2203RegInfo: v2203OpenSignup ? 'Erstelle dein Konto kostenlos. Starter kostet 19,99 € monatlich; ein Abonnement wird separat abgeschlossen.' : 'Für die Registrierung benötigst du eine Einladung.'};
  for (const [id,label] of Object.entries(labels)) if ($(id)) $(id).textContent=label;
}
function v2203AuthLock(busy) {
  v2203AuthBusy=busy;
  for(const id of ['v18EmailLoginBtn','v18RegBtn','loginButton','v2204RecoveryBtn']) if($(id)) $(id).disabled=busy;
  document.querySelectorAll('.v18-auth-tabs button').forEach(b=>b.disabled=busy);
}
function v2203RegistrationError(code,name,email,password,confirm) {
  if (!v2203OpenSignup && !code) return 'Bitte gib deinen Einladungscode ein.';
  if (!name || name.length>80) return 'Bitte gib einen Namen mit höchstens 80 Zeichen ein.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>160) return 'Bitte gib eine gültige E-Mail-Adresse ein.';
  if (password.length<8 || password.length>200) return 'Das Passwort muss 8 bis 200 Zeichen lang sein.';
  if (password!==confirm) return 'Die Passwörter stimmen nicht überein.';
  return '';
}

// 1. Dark / Light Studio Theme Toggle
function v18ApplyTheme(theme) {
  const dark = theme === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const btn = $('v18ThemeToggle');
  if (btn) btn.textContent = dark ? '☀ Hell' : '🌙 Studio';
}

function v18ToggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('timesave_theme', next); } catch {}
  v18ApplyTheme(next);
}

// 2. Auth Tabs (Email Login / Invite Registration / Admin Key)
function v18AuthTab(tab, automatic=false) {
  if (v2203AuthBusy) return;
  if (!automatic) v2203TabTouched=true;
  const active = ['email', 'register', 'token', 'recover'].includes(tab) ? tab : 'email';
  document.querySelectorAll('.v18-auth-tabs button').forEach(b => {
    const selected = b.dataset.authTab === active;
    b.classList.toggle('selected', selected);
    b.setAttribute('aria-pressed', String(selected));
  });
  if ($('v18AuthEmailPane')) $('v18AuthEmailPane').hidden = active !== 'email';
  if ($('v18AuthRegisterPane')) $('v18AuthRegisterPane').hidden = active !== 'register';
  if ($('v18AuthTokenPane')) $('v18AuthTokenPane').hidden = active !== 'token';
  if ($('v2204RecoveryPane')) $('v2204RecoveryPane').hidden = active !== 'recover';
  if (active !== 'recover') for (const id of ['v2204RecoveryCode','v2204RecoveryPassword','v2204RecoveryConfirm']) if ($(id)) $(id).value='';
  if ($('loginMessage')) $('loginMessage').textContent = '';
}

async function v2204Recover() {
  if (v2203AuthBusy) return;
  const email=($('v2204RecoveryEmail')?.value || '').trim(), code=($('v2204RecoveryCode')?.value || '').trim(), new_password=$('v2204RecoveryPassword')?.value || '';
  if (!email || !code || new_password.length<8 || new_password.length>200 || new_password!==$('v2204RecoveryConfirm')?.value) { $('loginMessage').textContent='Bitte E-Mail, Code und zwei übereinstimmende Passwörter (8–200 Zeichen) eingeben.'; return; }
  v2203AuthLock(true);
  try {
    const resp=await fetch('/api/auth/recover',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,code,new_password,lang:window.tsLanguage?.get()||"de"})});
    const body=await resp.json().catch(()=>({}));
    if (!resp.ok || body.ok!==true) throw new Error(typeof body.detail==='string'?body.detail:'Passwort konnte nicht geändert werden.');
    v2203AuthLock(false); v18AuthTab('email'); $('v18LoginEmail').value=email; $('v18LoginPass').value=''; $('loginMessage').textContent='Passwort geändert. Bitte erneut anmelden.';
  } catch(e) { $('loginMessage').textContent=e.message; } finally { v2203AuthLock(false); }
}

async function v18FinishSession(token) {
  if (auth !== token) v1714ResetRuntime();
  auth = token;
  try { sessionStorage.setItem(V1725_SESSION_KEY, auth); } catch {}
  await v18SyncCurrentUser();
  if ($('loginScreen')) $('loginScreen').hidden = true;
  if ($('appShell')) $('appShell').hidden = false;
  await refresh();
  nav('dashboard');
}

async function v18EmailLogin() {
  if (v2203AuthBusy) return;
  const email = ($('v18LoginEmail')?.value || '').trim();
  const password = $('v18LoginPass')?.value || '';
  const btn = $('v18EmailLoginBtn');
  if (!email || !password) { if ($('loginMessage')) $('loginMessage').textContent = 'Bitte E-Mail und Passwort eingeben.'; return; }
  v2203AuthLock(true);
  if ($('loginMessage')) $('loginMessage').textContent = '';
  try {
    const resp = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, remember: !!$('v186RememberEmail')?.checked }),
    });
    const body = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(typeof body.detail === 'string' ? body.detail : 'Anmeldung fehlgeschlagen.');
    if ($('v18LoginPass')) $('v18LoginPass').value = '';
    if (typeof body.token !== 'string' || !body.token.trim()) throw new Error('Ungültige Serverantwort. Bitte melde dich erneut an.');
    await v18FinishSession(body.token);
  } catch (e) {
    if ($('loginMessage')) $('loginMessage').textContent = e.message;
  } finally {
    v2203AuthLock(false);
  }
}

async function v18Register() {
  if (v2203AuthBusy) return;
  const invite_code = ($('v18RegCode')?.value || '').trim();
  const display_name = ($('v18RegName')?.value || '').trim();
  const email = ($('v18RegEmail')?.value || '').trim();
  const password = $('v18RegPass')?.value || '';
  const btn = $('v18RegBtn');
  const validation = v2203RegistrationError(invite_code,display_name,email,password,$('v2203RegConfirm')?.value || '');
  if (validation) {
    if ($('loginMessage')) $('loginMessage').textContent = validation;
    return;
  }
  v2203AuthLock(true);
  if ($('loginMessage')) $('loginMessage').textContent = '';
  try {
    const resp = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invite_code, display_name, email, password,lang:window.tsLanguage?.get()||"de" }),
    });
    const body = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(typeof body.detail === 'string' ? body.detail : 'Registrierung fehlgeschlagen.');
    if ($('v18RegPass')) $('v18RegPass').value = '';
    if ($('v2203RegConfirm')) $('v2203RegConfirm').value = ''; 
    if (typeof body.token !== 'string' || !body.token.trim()) throw new Error('Ungültige Serverantwort. Bitte melde dich erneut an.');
    await v18FinishSession(body.token);
    toast(ts2343Text("Willkommen im Studio, {name}!",{name:body.user?.display_name || ""}));
  } catch (e) {
    if ($('loginMessage')) $('loginMessage').textContent = e.message;
  } finally {
    v2203AuthLock(false);
  }
}

// 3. Sync logged-in user profile & enforce clean role-based UI
async function v18SyncCurrentUser() {
  if (!auth) return null;
  const me = await api('/api/auth/me');
  v18CurrentUser = me;
  if (v2294ReviewSession && v2294ReviewSession !== auth) v2294ResetReview();
  if (me.id !== 'owner' || me.role !== 'admin' || (v2291UsersState && v2291UsersState.token !== auth)) v2291ResetCustomers();
  const isAdmin = me.role === 'admin';
  const isOwner = isAdmin && me.id === 'owner';
  if (!isOwner) $('v195DbStatusCard')?.remove();
  else window.v2213InitDbStatusCard?.();
  const name = me.display_name || 'Benutzer';
  if ($('v18UserAvatar')) $('v18UserAvatar').textContent = name.trim().charAt(0).toUpperCase() || 'U';
  if ($('v18UserName')) $('v18UserName').textContent = name;
  if ($('v18UserEmail')) $('v18UserEmail').textContent = me.email || '';
  if ($('v18UserRole')) $('v18UserRole').textContent = isAdmin ? 'Admin' : 'Mitglied';
  if ($('v18DbBadge')) $('v18DbBadge').textContent = 'Datenbank: ' + String(me.db_backend || 'sqlite').toUpperCase();
  if ($('v18ProfileInfo')) {
    $('v18ProfileInfo').textContent = 'Angemeldet als ' + name + ' (' + me.email + ') · Rolle: ' + (isAdmin ? 'Administrator' : 'Mitglied') + '. Dein Arbeitsbereich (Medien, Entwürfe, Konten, Planung) ist vollständig isoliert.';
  }
  if ($('v18PasswordBox')) $('v18PasswordBox').hidden = me.auth_type !== 'session';
  document.querySelectorAll('.v18-admin-only').forEach(el => { el.hidden = !isOwner; });
  // Hide admin-only Telegram Render-ENV button & Backup/Restore controls for regular members
  const envBtn = document.querySelector('button[onclick="v1722ConnectTelegramEnv()"]');
  if (envBtn?.parentElement) envBtn.parentElement.hidden = !isOwner;
  const backupBtn = document.querySelector('button[onclick="v1723Backup()"]');
  if (backupBtn) backupBtn.hidden = !(me.id === 'owner' && me.auth_type === 'admin_token');
  const restoreBox = document.querySelector('.v1723-restore');
  if (restoreBox) restoreBox.hidden = !(me.id === 'owner' && me.auth_type === 'admin_token');
  if ($('v2206MailCard')) $('v2206MailCard').hidden = !isAdmin || me.id !== 'owner';
  if ($('v2206History')) $('v2206History').replaceChildren();
  if ($('v2206VerifyBox')) {
    $('v2206VerifyBox').hidden = me.auth_type !== 'session';
    $('v2206VerifyStatus').textContent = 'Bestätigungsstatus wird geladen …';
    $('v2206VerifyCode').value = '';
    if (me.auth_type === 'session') v2206Verify('status');
  }
  if ($('v2219DeletionBox')) {
    $('v2219DeletionBox').hidden = me.id === 'owner' || me.auth_type !== 'session';
    $('v2219DeletionBox').open = false;
    $('v2219DeletionPassword').value = '';
    $('v2219DeletionConfirm').value = '';
    $('v2219DeletionStatus').textContent = '';
    $('v2219DeletionForm').hidden = true;
    $('v2229CancelDeletionForm').hidden = true;
    $('v2229CancelPassword').value = '';
    if (!$('v2219DeletionBox').hidden) v2219LoadDeletion(me.id);
  }
  return me;
}

// Wrap login & logout so both ADMIN_TOKEN and session logins stay 100% synced
const v18PrevLogin = login;
login = async function() {
  if (v2203AuthBusy) return;
  const btn = $('loginButton');
  auth = ($('admin')?.value || '').trim();
  if (!auth) { if ($('loginMessage')) $('loginMessage').textContent = 'Bitte Zugangsschlüssel eingeben.'; return; }
  if ($('loginMessage')) $('loginMessage').textContent = '';
  v2203AuthLock(true);
  try {
    await v18SyncCurrentUser();
    if ($('v186RememberAdmin')?.checked && v18CurrentUser?.auth_type === 'admin_token') {
      const result = await api('/api/auth/remember-admin', {method:'POST'});
      auth = result.token;
    }
    else { await api('/api/auth/forget', {method:'POST'}); }
    if ($('admin')) $('admin').value = '';
    try { sessionStorage.setItem(V1725_SESSION_KEY, auth); } catch {}
    if ($('loginScreen')) $('loginScreen').hidden = true;
    if ($('appShell')) $('appShell').hidden = false;
    await refresh();
    nav('dashboard');
  } catch (e) {
    auth = '';
    if ($('loginMessage')) $('loginMessage').textContent = e.message;
  } finally {
    v2203AuthLock(false);
  }
};

const v18PrevLogout = v1725Logout;
v1725Logout = async function() {
  v2291AdminClosing = true;
  v2291ResetCustomers();
  if (typeof v178Close === 'function') v178Close();
  if (auth) {
    try { await fetch('/api/auth/logout', { method: 'POST', headers: { 'X-Admin-Token': auth } }); } catch {}
  }
  v18CurrentUser = null;
  $('v195DbStatusCard')?.remove();
  v2291ResetCustomers();
  try { v18PrevLogout(); } finally { v2291AdminClosing = false; }
};

// Only call /api/config for admins on Settings page so regular members never get 403!
const v18PrevLoadConfig = loadConfig;
loadConfig = async function() {
  if (!v18CurrentUser) {
    try { await v18SyncCurrentUser(); } catch {}
  }
  if (v18CurrentUser?.role !== 'admin' || v18CurrentUser?.id !== 'owner') return;
  await v18PrevLoadConfig();
  await v18LoadUsers();
};

async function v18ChangePassword() {
  const cur = $('v18CurPass')?.value || '';
  const nxt = $('v18NewPass')?.value || '';
  if (!cur || nxt.length < 8) { toast((window.tsLanguage?.media("Bitte aktuelles Passwort und ein neues Passwort (mind. 8 Zeichen) eingeben.")||"Bitte aktuelles Passwort und ein neues Passwort (mind. 8 Zeichen) eingeben."), true); return; }
  try {
    const res = await json('/api/auth/password', { current_password: cur, new_password: nxt });
    if ($('v18CurPass')) $('v18CurPass').value = '';
    if ($('v18NewPass')) $('v18NewPass').value = '';
    toast(res.message || (window.tsLanguage?.media("Passwort geändert.")||"Passwort geändert."));
  } catch (e) {
    toast(e.message, true);
  }
}

function ts2343Text(key, values={}) {
  const template=window.tsLanguage?.media(key)||key;
  return template.replace(/\{([a-z]+)\}/g,(match,name)=>Object.hasOwn(values,name)?String(values[name]):match);
}
// 4. Admin User & Invite Management
// Owner-only customer view. Keep the existing protected API; never cache customer data on disk.
let v2291UsersState = null, v2291UsersRequest = 0, v2291UsersLimit = 25, v2291AdminClosing = false;
function v2291OwnerSession(token) {
  return !v2291AdminClosing && !!token && auth === token && v18CurrentUser?.id === 'owner' && v18CurrentUser?.role === 'admin';
}
function v2291ResetCustomers() {
  ++v2291UsersRequest;
  v2294ResetReview();
  v2291UsersState = null;
  v2291UsersLimit = 25;
  for (const id of ['v18UserList','v18InviteList','v18InviteResult','v2291CustomerSummary','v2291CustomerCount']) $(id)?.replaceChildren();
  for (const id of ['v2291CustomerSearch','v18OwnerName','v18OwnerEmail','v18OwnerPass','v18NewUserName','v18NewUserEmail','v18NewUserPass','v18InviteNote']) if ($(id)) $(id).value = '';
  if ($('v2291CustomerFilter')) $('v2291CustomerFilter').value = 'all';
  if ($('v18InviteRole')) $('v18InviteRole').value = 'user';
  if ($('v2291CustomerMore')) $('v2291CustomerMore').hidden = true;
  if ($('v18OwnerClaimBox')) $('v18OwnerClaimBox').hidden = true;
}
function v2291Node(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function v2291Date(value) {
  if (!value) return '–';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString(window.tsLanguage?.get()==='en'?'en-GB':'de-DE') : '–';
}
function v2291ReviewActive(u, now) {
  return u.id !== 'owner' && u.role === 'user' && !!u.active && !u.deletion_requested_at && !u.deletion_prepared_at && Date.parse(u.reviewer_until) > now;
}
function v2291CustomerMatches(u, query, filter, now) {
  if (query && ![u.display_name,u.email].some(v => String(v ?? '').toLocaleLowerCase('de-DE').includes(query))) return false;
  switch (filter) {
    case 'active': return u.id !== 'owner' && !!u.active && !u.deletion_prepared_at;
    case 'blocked': return u.id !== 'owner' && (!u.active || !!u.deletion_prepared_at);
    case 'review': return v2291ReviewActive(u,now);
    case 'deletion': return !!(u.deletion_requested_at || u.deletion_prepared_at);
    default: return true;
  }
}
function v2291Action(label, callback, token, danger=false) {
  const button = v2291Node('button',label,(danger?'danger':'outline')+' tiny');
  button.type = 'button';
  button.addEventListener('click', async () => {
    if (!v2291OwnerSession(token) || button.disabled) return;
    button.disabled = true;
    try { await callback(); }
    catch(e) { if (v2291OwnerSession(token)) toast(e.message,true); }
    finally { button.disabled = false; }
  });
  return button;
}
function v2291CustomerCard(u, token, now) {
  const card = v2291Node('article',undefined,'v18-user-row ts-customer-card');
  const info = v2291Node('div',undefined,'ts-customer-info');
  const heading = v2291Node('strong',u.display_name || ts2343Text("Ohne Namen"));
  const badges = v2291Node('div',undefined,'ts-customer-badges');
  const protectedUser = u.id === 'owner';
  const blocked = !u.active || !!u.deletion_prepared_at;
  badges.append(v2291Node('span',protectedUser?ts2343Text("Inhaber"):u.role==='admin'?ts2343Text("Admin"):ts2343Text("Mitglied"),'pill'),
    v2291Node('span',blocked?ts2343Text("Gesperrt"):ts2343Text("Konto aktiv"),blocked?'pill red':'pill green'));
  if (v2291ReviewActive(u,now)) badges.append(v2291Node('span',ts2343Text("Prüfzugang aktiv"),'pill amber'));
  if (u.deletion_requested_at || u.deletion_prepared_at) badges.append(v2291Node('span',u.deletion_prepared_at?ts2343Text("Löschung vorbereitet"):ts2343Text("Löschanfrage"),'pill red'));
  info.append(heading,badges,v2291Node('small',u.email || ts2343Text("Keine E-Mail")),
    v2291Node('small',ts2343Text("Registriert: ")+v2291Date(u.created_at)+ts2343Text(" · Letzte Anmeldung: ")+v2291Date(u.last_login_at)),
    v2291Node('small',ts2343Text("{media} Medien · {accounts} Konten · {scheduled} geplant",{media:u.media_count ?? 0,accounts:u.connection_count ?? 0,scheduled:u.scheduled_count ?? 0})));
  if (u.deletion_requested_at) info.append(v2291Node('small',ts2343Text("Löschanfrage: ")+v2291Date(u.deletion_requested_at)));
  if (u.reviewer_until) info.append(v2291Node('small',(v2291ReviewActive(u,now)?ts2343Text("Prüfzugang bis: "):ts2343Text("Prüfzugang nicht aktiv · hinterlegtes Ende: "))+v2291Date(u.reviewer_until)));
  const actions = v2291Node('div',undefined,'row ts-customer-actions');
  const add = (label,fn,danger=false) => actions.append(v2291Action(label,fn,token,danger));
  add(ts2343Text("Passwort"),()=>v18ResetUserPass(u.id,u.display_name || ts2343Text("Benutzer")));
  if (!protectedUser && u.active && u.role==='user') add(ts2343Text("Einmalcode"),()=>v2204IssueRecovery(u.id));
  if (!protectedUser && u.deletion_requested_at) add(u.deletion_prepared_at?ts2343Text("Endgültige Löschung prüfen"):ts2343Text("Löschung prüfen"),()=>v2220DeletionCheck(u.id));
  if (!protectedUser && u.active && u.role==='user' && !u.deletion_requested_at && !u.deletion_prepared_at) add(ts2343Text("Prüfzugang (14 Tage)"),()=>v2225ReviewAccess(u.id,false));
  if (!protectedUser && u.reviewer_until) add(ts2343Text("Prüfzugang widerrufen"),()=>v2225ReviewAccess(u.id,true),true);
  if (!protectedUser && !u.deletion_prepared_at) add(u.active?ts2343Text("Sperren"):ts2343Text("Freischalten"),()=>{
    if (u.active && !confirm(ts2343Text("Konto {name} wirklich sperren? Bestehende Sitzungen werden beendet.",{name:u.display_name || u.email}))) return;
    return v18ToggleUserActive(u.id,!u.active);
  },!!u.active);
  card.append(info,actions);
  return card;
}
function v2291RenderCustomers() {
  const state=v2291UsersState, list=$('v18UserList');
  if (!state || !list || !v2291OwnerSession(state.token)) return;
  const now=Date.now(), users=state.users, query=($('v2291CustomerSearch')?.value || '').trim().toLocaleLowerCase('de-DE');
  const filter=$('v2291CustomerFilter')?.value || 'all';
  const customers=users.filter(u=>u.id!=='owner');
  const active=customers.filter(u=>u.active && !u.deletion_prepared_at).length;
  const summary=$('v2291CustomerSummary');
  if (summary) summary.replaceChildren(...[[ts2343Text("Kundenkonten"),customers.length],[ts2343Text("Konten aktiv"),active],[ts2343Text("Gesperrt"),customers.length-active],[ts2343Text("Aktive Prüfzugänge"),customers.filter(u=>v2291ReviewActive(u,now)).length],[ts2343Text("Löschanfragen"),customers.filter(u=>u.deletion_requested_at || u.deletion_prepared_at).length]].map(([label,count])=>{
    const tile=v2291Node('div',undefined,'ts-customer-stat'); tile.append(v2291Node('strong',String(count)),v2291Node('span',label)); return tile;
  }));
  const matched=users.filter(u=>v2291CustomerMatches(u,query,filter,now));
  const visible=matched.slice(0,v2291UsersLimit);
  list.replaceChildren(...visible.map(u=>v2291CustomerCard(u,state.token,now)));
  if (!visible.length) list.append(v2291Node('p',users.length?ts2343Text("Keine passenden Benutzer."):ts2343Text("Noch keine E-Mail-Benutzer angelegt."),'hint'));
  if ($('v2291CustomerCount')) $('v2291CustomerCount').textContent=ts2343Text("{visible} von {matched} Treffern · {total} Benutzer insgesamt",{visible:visible.length,matched:matched.length,total:users.length});
  if ($('v2291CustomerMore')) $('v2291CustomerMore').hidden=visible.length>=matched.length;
}
function v2291FilterCustomers(reset=false) {
  if (reset) {
    $('v2291CustomerSearch').value=''; $('v2291CustomerFilter').value='all';
  }
  v2291UsersLimit=25; v2291RenderCustomers();
}
function v2291MoreCustomers() { v2291UsersLimit+=25; v2291RenderCustomers(); }
function v2291RenderInvites(invites,token) {
  const list=$('v18InviteList'); if (!list) return;
  const now=Date.now();
  const open=invites.filter(i=>!i.used_by);
  list.replaceChildren(...open.map(inv=>{
    const valid=Date.parse(inv.expires_at)>now;
    const card=v2291Node('div',undefined,'v18-user-row ts-customer-card');
    const info=v2291Node('div',undefined,'ts-customer-info');
    info.append(v2291Node('strong',inv.note || ts2343Text("Einladung")),v2291Node('code',inv.code),v2291Node('small',ts2343Text("Rolle: {role} · {status} {date}",{role:inv.role==='admin'?ts2343Text("Admin"):ts2343Text("Mitglied"),status:valid?ts2343Text("Gültig bis"):ts2343Text("Abgelaufen / ungültig seit"),date:v2291Date(inv.expires_at)})));
    const actions=v2291Node('div',undefined,'row ts-customer-actions');
    if (valid) actions.append(v2291Action(ts2343Text("Link kopieren"),()=>v18CopyText((window.timesavePublicOrigin||location.origin)+'/?invite='+encodeURIComponent(inv.code)),token));
    actions.append(v2291Action(ts2343Text("Widerrufen"),()=>v18RevokeInvite(inv.code),token,true));
    card.append(info,actions); return card;
  }));
  if (!open.length) list.append(v2291Node('p',ts2343Text("Keine offenen Einladungen in der geladenen Liste."),'hint'));
}
async function v18LoadUsers() {
  const token=auth;
  if (!v2291OwnerSession(token)) return;
  const request=++v2291UsersRequest;
  const current=()=>request===v2291UsersRequest && v2291OwnerSession(token);
  v2291UsersState=null;
  for (const id of ['v18InviteList','v2291CustomerSummary','v2291CustomerCount']) $(id)?.replaceChildren();
  if ($('v18UserList')) $('v18UserList').textContent=ts2343Text("Benutzerliste wird geladen …");
  if ($('v2291CustomerMore')) $('v2291CustomerMore').hidden=true;
  if ($('v18OwnerClaimBox')) $('v18OwnerClaimBox').hidden=true;
  try {
    const data=await api('/api/admin/users');
    if (!current()) return;
    v2291UsersState={token,users:Array.isArray(data.users)?data.users:[],invites:Array.isArray(data.invites)?data.invites:[]};
    if ($('v18OwnerClaimBox')) $('v18OwnerClaimBox').hidden=!!data.owner_claimed;
    v2291RenderCustomers();
    v2291RenderInvites(v2291UsersState.invites,token);
  } catch(e) {
    if (!current()) return;
    v2291UsersState=null;
    if ($('v18UserList')) $('v18UserList').textContent='⚠ '+e.message;
  }
}

async function v18ClaimOwner() {
  const display_name = ($('v18OwnerName')?.value || '').trim();
  const email = ($('v18OwnerEmail')?.value || '').trim();
  const password = $('v18OwnerPass')?.value || '';
  if (!display_name || !email || password.length < 8) { toast(ts2343Text("Bitte Name, E-Mail und Passwort (mind. 8 Zeichen) eingeben."), true); return; }
  try {
    await json('/api/admin/users', { display_name, email, password, role: 'admin', claim_owner: true });
    if ($('v18OwnerPass')) $('v18OwnerPass').value = '';
    await v18LoadUsers();
    toast(ts2343Text("Dein Admin-E-Mail-Login ist aktiv! Du kannst dich künftig per E-Mail & Passwort anmelden."));
  } catch (e) {
    toast(e.message, true);
  }
}

async function v18CreateUserDirect() {
  const display_name = ($('v18NewUserName')?.value || '').trim();
  const email = ($('v18NewUserEmail')?.value || '').trim();
  const password = $('v18NewUserPass')?.value || '';
  if (!display_name || !email || password.length < 8) { toast(ts2343Text("Bitte Name, gültige E-Mail und Startpasswort (mind. 8 Zeichen) eingeben."), true); return; }
  try {
    await json('/api/admin/users', { display_name, email, password, role: 'user' });
    if ($('v18NewUserName')) $('v18NewUserName').value = '';
    if ($('v18NewUserEmail')) $('v18NewUserEmail').value = '';
    if ($('v18NewUserPass')) $('v18NewUserPass').value = '';
    await v18LoadUsers();
    toast(ts2343Text("Benutzerkonto angelegt. Starter-Funktionen benötigen eine gültige Freischaltung."));
  } catch (e) {
    toast(e.message, true);
  }
}

async function v18CreateInvite() {
  const token=auth;
  if (!v2291OwnerSession(token)) return;
  const note = ($('v18InviteNote')?.value || '').trim();
  const role = $('v18InviteRole')?.value || 'user';
  try {
    const res = await json('/api/admin/invites', { note, role, days: 7 });
    if (!v2291OwnerSession(token)) return;
    const fullUrl = res.invite_url.startsWith('http') ? res.invite_url : (location.origin + res.invite_url);
    if ($('v18InviteResult')) {
      const box=v2291Node('div',undefined,'v18-invite-link-box');
      box.append(v2291Node('b',ts2343Text("Einladungslink bereit:")),document.createElement('br'),v2291Node('code',fullUrl),document.createElement('br'),v2291Action(ts2343Text("Link kopieren"),()=>v18CopyText(fullUrl),token));
      $('v18InviteResult').replaceChildren(box);
    }
    if ($('v18InviteNote')) $('v18InviteNote').value = '';
    await v18LoadUsers();
    toast(ts2343Text("Einladungslink erstellt."));
  } catch (e) {
    toast(e.message, true);
  }
}

async function v18RevokeInvite(code) {
  try {
    await api('/api/admin/invites/' + encodeURIComponent(code), { method: 'DELETE' });
    await v18LoadUsers();
    toast(ts2343Text("Einladung widerrufen."));
  } catch (e) { toast(e.message, true); }
}

async function v18ToggleUserActive(uid, active) {
  try {
    await json('/api/admin/users/' + encodeURIComponent(uid), { active }, 'PATCH');
    await v18LoadUsers();
    toast(active ? ts2343Text("Benutzer wieder freigeschaltet.") : ts2343Text("Benutzer gesperrt und abgemeldet."));
  } catch (e) { toast(e.message, true); }
}

async function v2204IssueRecovery(uid) {
  if (v18CurrentUser?.id!=='owner' || !confirm(ts2343Text("Identität des Kunden geprüft? Ein neuer Code ersetzt den bisherigen. Nur über einen sicheren, verifizierten Kanal weitergeben."))) return;
  try {
    const res=await json('/api/admin/users/'+encodeURIComponent(uid)+'/recovery-code',{});
    if (typeof res.code!=='string' || !res.code) throw new Error(ts2343Text("Ungültige Serverantwort."));
    prompt(ts2343Text("Einmalcode (30 Minuten gültig). Nur dem verifizierten Kunden mitteilen:"),res.code);
  } catch(e) { toast(e.message,true); }
}

async function v18ResetUserPass(uid, name) {
  const pw = prompt(ts2343Text("Neues Passwort für {name} (mindestens 8 Zeichen):",{name}));
  if (!pw) return;
  if (pw.length < 8) { toast(ts2343Text("Passwort muss mindestens 8 Zeichen haben."), true); return; }
  try {
    await json('/api/admin/users/' + encodeURIComponent(uid), { password: pw }, 'PATCH');
    toast(ts2343Text("Neues Passwort für {name} gespeichert.",{name}));
  } catch (e) { toast(e.message, true); }
}

async function v18CopyText(text) {
  try { await navigator.clipboard.writeText(text); toast(ts2343Text("Link in die Zwischenablage kopiert.")); }
  catch { prompt(ts2343Text("Link kopieren:"), text); }
}

document.addEventListener('ts-language-change',()=>{
  const state=v2291UsersState;
  if (!state || !v2291OwnerSession(state.token)) return;
  v2291RenderCustomers();
  v2291RenderInvites(state.invites,state.token);
});
// 5. Initialize Theme + Check ?invite=CODE URL param + Smart Default Login Tab
window.addEventListener('DOMContentLoaded', async () => {
  try {
    const savedTheme = localStorage.getItem('timesave_theme') || 'light';
    v18ApplyTheme(savedTheme);
  } catch {}

  const params = new URLSearchParams(location.search);
  const invite = params.get('invite');
  if (invite) {
    if ($('v18RegCode')) $('v18RegCode').value = invite.trim().toUpperCase();
    v18AuthTab('register');
  }
  try {
    const r = await fetch('/api/branding');
    if (r.ok) {
      const b = await r.json();
      window.timesavePublicOrigin = b.public_origin || '';
      v2203SignupMode(b.open_signup);
      if (!invite && !auth && !v2203AuthBusy && !v2203TabTouched && !$('v18LoginEmail')?.value && !$('v18LoginPass')?.value) v18AuthTab(b.has_users ? 'email' : 'token',true);
    }
  } catch {}
});

async function v2205RequestMail() {
  const button = $('v2205MailRequest');
  if (button.disabled || v2203AuthBusy) return;
  button.disabled = true;
  try {
    const email = $('v2204RecoveryEmail').value.trim();
    const response = await fetch('/api/auth/recovery-email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,lang:window.tsLanguage?.get()||"de"})});
    const data = await response.json();
    $('loginMessage').textContent = response.ok ? data.message : 'Bitte überprüfe deine E-Mail-Adresse oder versuche es später erneut.';
  } catch { $('loginMessage').textContent = 'Verbindung fehlgeschlagen. Bitte später erneut versuchen.'; }
  finally { button.disabled = false; }
}
let v2205AdminBusy = false;
async function v2205MailAdmin(test) {
  if (v2205AdminBusy) return;
  v2205AdminBusy = true;
  const status = $('v2205MailStatus');
  status.textContent = 'Prüfung läuft …';
  try {
    const data = test ? await json('/api/admin/mail/test',{email:$('v2205TestEmail').value.trim()}) : await api('/api/admin/mail');
    status.textContent = test ? ({accepted:'Vom Versanddienst angenommen (keine Zustellbestätigung).',disabled:'Versand deaktiviert oder nicht konfiguriert.',failed:'Versand fehlgeschlagen.',invalid:'Ungültige Adresse.'}[data.status] || 'Unbekannter Status') : Object.entries(data.events).map(([k,v])=>({welcome:'Willkommen',password_changed:'Passwortänderung',recovery:'Wiederherstellung',verify:'E-Mail-Bestätigung',test:'Test'}[k]+': '+(v?'aktiv':'inaktiv'))).join(' · ');
  } catch { status.textContent = 'Prüfung fehlgeschlagen oder keine Inhaberberechtigung.'; }
  finally { v2205AdminBusy = false; }
}

let v2206Busy = false;
async function v2206Verify(action) {
  if (v2206Busy) return;
  v2206Busy = true;
  const out = $('v2206VerifyStatus');
  const box = $('v2206VerifyBox');
  const session = auth;
  box.querySelectorAll('button').forEach(b=>b.disabled=true);
  try {
    const base='/api/auth/email-verification';
    const data=action==='status' ? await api(base) : await json(base+'/'+action,action==='confirm'?{code:$('v2206VerifyCode').value.trim()}:{});
    if (auth !== session) return;
    if (data.verified || data.status==='verified') { out.textContent=(window.tsLanguage?.media("E-Mail-Adresse bestätigt ✓")||"E-Mail-Adresse bestätigt ✓"); $('v2206VerifyCode').value=''; }
    else if(action==='status') out.textContent=data.sending_enabled?(window.tsLanguage?.media("E-Mail-Adresse noch nicht bestätigt.")||"E-Mail-Adresse noch nicht bestätigt."):(window.tsLanguage?.media("E-Mail-Adresse noch nicht bestätigt – Versand nicht verfügbar.")||"E-Mail-Adresse noch nicht bestätigt – Versand nicht verfügbar.");
    else out.textContent=data.status==='accepted'?(window.tsLanguage?.media("Code vom Versanddienst angenommen. Bitte Postfach prüfen.")||"Code vom Versanddienst angenommen. Bitte Postfach prüfen."):(window.tsLanguage?.media("Versand nicht bestätigt. Bitte später erneut versuchen.")||"Versand nicht bestätigt. Bitte später erneut versuchen.");
  } catch(e) { if(auth===session) out.textContent='Anfrage fehlgeschlagen: '+(e.message||'Bitte später erneut versuchen.'); }
  finally { v2206Busy=false; box.querySelectorAll('button').forEach(b=>b.disabled=false); }
}
async function v2206History() {
  const out=$('v2206History');
  out.textContent=(window.tsLanguage?.media("Lade Versandverlauf …")||"Lade Versandverlauf …");
  const session=auth;
  try {
    const data=await api('/api/admin/mail/history');
    if(auth!==session) return;
    out.replaceChildren();
    const labels={accepted:(window.tsLanguage?.media("Angenommen")||"Angenommen"),failed:(window.tsLanguage?.media("Fehlgeschlagen")||"Fehlgeschlagen"),disabled:(window.tsLanguage?.media("Deaktiviert")||"Deaktiviert"),invalid:(window.tsLanguage?.media("Ungültig")||"Ungültig")};
    const events={welcome:(window.tsLanguage?.media("Willkommen")||"Willkommen"),password_changed:(window.tsLanguage?.media("Passwortänderung")||"Passwortänderung"),recovery:(window.tsLanguage?.media("Wiederherstellung")||"Wiederherstellung"),verify:(window.tsLanguage?.media("E-Mail-Bestätigung")||"E-Mail-Bestätigung"),test:'Test'};
    for(const item of data.items) { const row=document.createElement('p'); row.textContent=new Date(item.created_at).toLocaleString(window.tsLanguage?.get()==='en'?'en-GB':'de-DE')+' · '+(events[item.event]||item.event)+' · '+(labels[item.status]||item.status); out.append(row); }
    if(!data.items.length) out.textContent=(window.tsLanguage?.media("Noch keine Versandversuche gespeichert.")||"Noch keine Versandversuche gespeichert.");
  } catch { if(auth===session) out.textContent=(window.tsLanguage?.media("Versandverlauf nicht verfügbar.")||"Versandverlauf nicht verfügbar."); }
}

async function v2219LoadDeletion(uid) {
  try {
    const data = await api('/api/auth/deletion-request');
    if (v18CurrentUser?.id !== uid) return;
    v2219ShowDeletion(data);
  } catch (e) {
    if (v18CurrentUser?.id === uid) $('v2219DeletionStatus').textContent = e.message;
  }
}
function v2219ShowDeletion(data) {
  $('v2219DeletionStatus').textContent = data.requested_at ? (window.tsLanguage?.get()==='en'?'Deletion request received: ':'Löschanfrage eingegangen: ') + new Date(data.requested_at).toLocaleString(window.tsLanguage?.get()==='en'?'en-GB':'de-DE') : (window.tsLanguage?.media("Keine offene Löschanfrage.")||"Keine offene Löschanfrage.");
  $('v2219DeletionForm').hidden = !!data.requested_at;
  $('v2229CancelDeletionForm').hidden = !data.requested_at || !!data.prepared_at;
}
async function v2219RequestDeletion(event) {
  event.preventDefault();
  const uid = v18CurrentUser?.id;
  const form = $('v2219DeletionForm');
  const button = form.querySelector('button');
  if (button.disabled || !uid || uid === 'owner') return;
  button.disabled = true;
  try {
    const data = await json('/api/auth/deletion-request', {password: $('v2219DeletionPassword').value, confirmation: $('v2219DeletionConfirm').value});
    if (v18CurrentUser?.id === uid) v2219ShowDeletion(data);
  } catch (e) {
    if (v18CurrentUser?.id === uid) toast(e.message, true);
  } finally {
    $('v2219DeletionPassword').value = '';
    $('v2219DeletionConfirm').value = '';
    button.disabled = false;
  }
}

async function v2229CancelDeletion(event) {
  event.preventDefault();
  const uid = v18CurrentUser?.id, auth = session;
  const form = $('v2229CancelDeletionForm'), button = form.querySelector('button');
  if (!uid || uid === 'owner' || button.disabled) return;
  button.disabled = true;
  try {
    const data = await json('/api/auth/deletion-cancel', {password: $('v2229CancelPassword').value});
    if (auth === session && v18CurrentUser?.id === uid) { v2219ShowDeletion(data); toast((window.tsLanguage?.media("Löschanfrage zurückgezogen.")||"Löschanfrage zurückgezogen.")); }
  } catch(e) { if (auth === session && v18CurrentUser?.id === uid) toast(e.message,true); }
  finally { $('v2229CancelPassword').value = ''; button.disabled = false; }
}

async function v2220DeletionCheck(uid) {
  const session = auth;
  const current = () => auth === session && v18CurrentUser?.id === 'owner';
  const t = (de,en) => window.tsLanguage?.get()==='en' ? en : de;
  if (!current()) return;
  try {
    const path = '/api/admin/users/' + encodeURIComponent(uid);
    const d = await api(path + '/deletion-check');
    if (!current()) return;
    const c = d.counts;
    const details = t(`Medien: ${c.media} (Cloud: ${c.cloud_media})\nEntwürfe: ${c.drafts}, Designs: ${c.designs}\nVerbindungen: ${c.connections}\nGeplant: ${c.pending_jobs}, laufend/Bestätigung offen: ${c.inflight_jobs}\nAbonnementdatensätze: ${c.billing_subscriptions}, Stripe-Zugänge: ${c.billing_stripe_access}, Zahlungsereignisse: ${c.billing_payment_events}\nStripe-Pilot: ${c.billing_stripe_pilot}, Checkout-Vorgänge: ${c.billing_native_intents}, Tarifwechsel: ${c.billing_plan_changes}\n\nWeitere Abrechnungsdatensätze: ${c.billing_stripe_events + c.billing_upgrade_orders + c.billing_upgrade_refunds + c.billing_regular_refunds + c.billing_checkout_guard}\nKontoeinstellungen: ${c.user_prefs}, Meta-Sitzungen: ${c.meta_sessions}, OAuth-Vorgänge: ${c.oauth_states}, App-Sitzungen: ${c.user_sessions}\nAbrechnung, externe Berechtigungen und Dateien separat prüfen.`, `Media: ${c.media} (Cloud: ${c.cloud_media})\nDrafts: ${c.drafts}, Designs: ${c.designs}\nConnections: ${c.connections}\nScheduled: ${c.pending_jobs}, running/awaiting confirmation: ${c.inflight_jobs}\nSubscription records: ${c.billing_subscriptions}, Stripe access: ${c.billing_stripe_access}, payment events: ${c.billing_payment_events}\nStripe-Pilot: ${c.billing_stripe_pilot}, checkout records: ${c.billing_native_intents}, plan changes: ${c.billing_plan_changes}\n\nOther billing records: ${c.billing_stripe_events + c.billing_upgrade_orders + c.billing_upgrade_refunds + c.billing_regular_refunds + c.billing_checkout_guard}\nAccount preferences: ${c.user_prefs}, Meta sessions: ${c.meta_sessions}, OAuth requests: ${c.oauth_states}, App sessions: ${c.user_sessions}\nReview billing, external permissions and files separately.`);
    if (d.prepared_at) {
      if (!confirm(details + t('\n\nEndgültige lokale Löschung? Vorher externe Berechtigungen, Sicherungen, Abrechnung und laufende Anfragen prüfen. Nur im Einzelinstanzbetrieb nach Abschluss aller Medienaufträge durchführen. Nicht rückgängig zu machen.', "\n\nPermanently delete local data? Review external permissions, backups, billing and active requests first. Only proceed on a single instance after all media jobs finish. This cannot be undone."))) return;
      const confirmation = prompt(t('ENDGÜLTIG LÖSCHEN eingeben.', "Enter ENDG\u00dcLTIG L\u00d6SCHEN to confirm."));
      if (!current() || confirmation !== 'ENDGÜLTIG LÖSCHEN') return;
      const result = await json(path + '/deletion-finalize', {confirmation});
      if (!current()) return; toast(window.tsLanguage?.media(result.message)||result.message); await v18LoadUsers(); return;
    }
    if (c.inflight_jobs) { alert(details + t('\nLaufende Veröffentlichungen zuerst prüfen.', "\nReview active publications first.")); return; }
    if (!confirm(details + t('\n\nKonto sperren, Sitzungen beenden und geplante Beiträge stornieren? Keine endgültige Löschung.', "\n\nDisable the account, end sessions and cancel scheduled posts? This does not permanently delete data."))) return;
    const confirmation = prompt(t('Zur Bestätigung VORBEREITEN eingeben.', "Enter VORBEREITEN to confirm."));
    if (!current() || confirmation !== 'VORBEREITEN') return;
    const result = await json(path + '/deletion-prepare', {confirmation});
    if (!current()) return; toast(window.tsLanguage?.media(result.message)||result.message);
    await v18LoadUsers();
  } catch (e) { if (current()) toast(window.tsLanguage?.media(e.message)||e.message, true); }
}

async function v2225ReviewAccess(uid,revoke) {
  if(v18CurrentUser?.id !== 'owner' || !confirm(ts2343Text(revoke ? 'Prüfzugang widerrufen?' : 'Dieses separate Benutzerkonto für 14 Tage kostenlos zur Plattformprüfung freischalten?'))) return;
  try {
    const path='/api/admin/users/'+encodeURIComponent(uid)+'/review-access';
    if(revoke) await api(path,{method:'DELETE'}); else await json(path,{days:14});
    await v18LoadUsers(); toast(ts2343Text(revoke?'Prüfzugang widerrufen.':'Prüfzugang aktiviert.'));
  } catch(e) { toast(e.message,true); }
}

// Production review: manual, owner-only configuration snapshot. No provider calls.
let v2294ReviewGeneration = 0, v2294ReviewSession = null;
function v2294ResetReview() {
  ++v2294ReviewGeneration;
  v2294ReviewSession = null;
  $('v2294ReviewResult')?.replaceChildren();
  if ($('v2294ReviewButton')) $('v2294ReviewButton').disabled = false;
  if ($('v2294ReviewBox')) $('v2294ReviewBox').open = false;
}
async function v2294LoadReview() {
  const session = auth, button = $('v2294ReviewButton'), out = $('v2294ReviewResult');
  if (!button || !out || button.disabled || !v2291OwnerSession(session)) return;
  const generation = ++v2294ReviewGeneration;
  v2294ReviewSession = session;
  const current = () => generation === v2294ReviewGeneration && v2291OwnerSession(session);
  button.disabled = true;
  out.textContent = 'Konfiguration wird geprüft …';
  try {
    const data = await api('/api/admin/production-review');
    if (!current()) return;
    out.replaceChildren();
    const add = text => out.append(v2291Node('p', text, 'hint'));
    add('Website: ' + (data.website_origin || 'Keine gültige HTTPS-Basis konfiguriert'));
    add('Anbieterangaben: ' + (data.missing_operator_fields.length ? 'Fehlt: ' + data.missing_operator_fields.join(', ') : 'Pflichtfelder ausgefüllt (Inhalt nicht geprüft)'));
    add('Gültige befristete Prüfzugänge: ' + data.active_reviewer_grants);
    if (Array.isArray(data.registration_urls) && data.registration_urls.length) {
      const urls = v2291Node('div', undefined, 'v18-subbox');
      urls.append(v2291Node('strong', 'Adressen für Developer-Portale'));
      urls.append(v2291Node('p', 'Aus der konfigurierten Domain erzeugt. Webhooks nur beim tatsächlich verwendeten Zahlungsanbieter eintragen. Medienpräfix separat bei TikTok bestätigen. Keine externe Prüfung.', 'hint'));
      for (const item of data.registration_urls) {
        const label = document.createElement('label');
        label.textContent = item.label;
        const field = document.createElement('input');
        field.type = 'text'; field.readOnly = true; field.value = item.url;
        field.style.width = '100%'; field.addEventListener('focus', () => field.select());
        label.append(field); urls.append(label);
      }
      out.append(urls);
    }
    if (Array.isArray(data.meta_review?.facebook_login)) {
      const en = window.tsLanguage?.get() === 'en';
      const box = document.createElement('details');
      box.className = 'v18-subbox';
      box.append(v2291Node('summary', en ? 'Meta review: requested permissions' : 'Meta-Prüfung: beantragte Berechtigungen'));
      box.append(v2291Node('p', en ? 'These are scopes requested by the Facebook Login code, not granted permissions. Check Unified Login separately in Meta.' : 'Dies sind im Facebook-Login-Code angeforderte Berechtigungen, keine bestätigten Freigaben. Unified Login separat bei Meta prüfen.', 'hint'));
      const de = {
        pages_show_list: 'Facebook verbinden und Seiten auswählen.',
        pages_read_engagement: 'Verwendete Seiteninformationen anzeigen.',
        pages_manage_posts: 'Testbeitrag veröffentlichen und Ergebnis auf der Seite zeigen.',
        instagram_basic: 'Verknüpftes professionelles Instagram-Konto anzeigen.',
        instagram_content_publish: 'Test-Reel oder Bild veröffentlichen und Ergebnis zeigen.',
        business_management: 'Freigegebenes Business-Portfolio und dessen Seite anzeigen.'
      };
      for (const item of data.meta_review.facebook_login) {
        const row = v2291Node('div', undefined, 'v18-subbox');
        row.append(v2291Node('strong', item.scope));
        row.append(v2291Node('p', en ? item.evidence_en : (de[item.scope] || item.evidence_en), 'hint'));
        box.append(row);
      }
      box.append(v2291Node('p', en ? 'Verify every permission in the Developer Portal. No external approval has been checked.' : 'Jede Berechtigung im Developer-Portal abgleichen. Externe Freigaben wurden nicht geprüft.', 'hint'));
      out.append(box);
    }
    if (Array.isArray(data.tiktok_review?.scopes)) {
      const en = window.tsLanguage?.get() === 'en';
      const box = document.createElement('details');
      box.className = 'v18-subbox';
      const row = (de, english) => box.append(v2291Node('p', en ? english : de, 'hint'));
      box.append(v2291Node('summary', en ? 'TikTok review: configuration and audit' : 'TikTok-Prüfung: Konfiguration und Audit'));
      row('Angeforderte Berechtigungen (keine bestätigten Freigaben):', 'Requested scopes (not confirmed grants):');
      for (const scope of data.tiktok_review.scopes) box.append(v2291Node('p', scope, 'hint'));
      row('Servermedien: PULL_FROM_URL. Sandbox und Production separat prüfen.', 'Server media: PULL_FROM_URL. Check Sandbox and Production separately.');
      row('Medienpräfix: ' + (data.tiktok_review.media_prefix || 'Nicht angezeigt; Konfiguration prüfen.'), 'Media prefix: ' + (data.tiktok_review.media_prefix || 'Not displayed; check configuration.'));
      row('Domainbesitz und Audit wurden nicht extern geprüft.', 'URL ownership and audit have not been verified externally.');
      row('Prüfvideo: Konto, aktuelle Sichtbarkeit, Videodauer, Werbekennzeichnung, bearbeitbaren Inhalt, ausdrückliche Zustimmung und Veröffentlichungsstatus zeigen.', 'Review video: show account, current privacy options, video duration, commercial disclosure, editable content, explicit consent and publishing status.');
      row('Ohne Audit gelten TikTok-Beschränkungen. Keine öffentlichen Testveröffentlichungen versprechen.', 'Unaudited clients are subject to TikTok restrictions. Do not promise public test posts.');
      out.append(box);
    }
    if (Array.isArray(data.google_review?.scopes)) {
      const en = window.tsLanguage?.get() === 'en';
      const box = document.createElement('details');
      box.className = 'v18-subbox';
      const row = (de, english) => box.append(v2291Node('p', en ? english : de, 'hint'));
      box.append(v2291Node('summary', en ? 'Google / YouTube review' : 'Google- / YouTube-Prüfung'));
      row('Angeforderte Berechtigungen (keine bestätigten Freigaben):', 'Requested scopes (not confirmed grants):');
      for (const scope of data.google_review.scopes) box.append(v2291Node('p', scope, 'hint'));
      row('Prüfvideo: Google-Zustimmung, Kanalauswahl, Videotitel, Beschreibung, Sichtbarkeit, Nutzerbestätigung und Upload-Ergebnis zeigen.', 'Review video: show Google consent, channel selection, video title, description, visibility, user confirmation and upload result.');
      row('Testmodus: Google-Refresh-Tokens können nach sieben Tagen ablaufen. Kontoverbindung vor langfristiger Planung prüfen.', 'Testing mode: Google refresh tokens may expire after seven days. Check the connection before long-term scheduling.');
      row('OAuth-Verifizierung, YouTube-API-Audit und Kontingent separat prüfen. Diese lokale Übersicht bestätigt keine Freigabe.', 'Check OAuth verification, YouTube API audit and quota separately. This local inventory does not confirm approval.');
      row('Trennung der Verbindung und Datenlöschung demonstrieren; öffentliche Rechtstexte und Google-Berechtigungen abgleichen.', 'Demonstrate disconnect and data deletion; verify public legal pages and Google permissions.');
      out.append(box);
    }
    add(data.tiktok_video_media_configured ? 'TikTok-Video: HTTPS-Medienpräfix passt (externe Verifizierung und Videoabruf nicht geprüft).' : 'TikTok-Video: HTTPS-Medienbasis oder verifiziertes Medienpräfix fehlt bzw. passt nicht.');
    for (const p of data.providers) {
      const row = v2291Node('div', undefined, 'v18-subbox');
      row.append(v2291Node('strong', p.name));
      row.append(v2291Node('p', p.credentials_configured ? 'Zugangsdaten hinterlegt (Gültigkeit nicht geprüft)' : 'Zugangsdaten fehlen oder sind nicht prüfbar', 'hint'));
      row.append(v2291Node('p', p.callback_valid ? 'Callback: ' + p.callback : 'HTTPS-Callback fehlt oder ist ungültig', 'hint'));
      if (p.callback_valid && !p.same_origin) row.append(v2291Node('p', 'Andere Origin als die Website: Registrierung beim Anbieter separat prüfen.', 'hint'));
      row.append(v2291Node('p', 'Externe Freigabe: nicht geprüft', 'hint'));
      out.append(row);
    }
  } catch (e) {
    if (current()) out.textContent = 'Konfiguration konnte nicht geprüft werden. Bitte erneut versuchen.';
  } finally {
    if (current()) button.disabled = false;
  }
}

;
// Original module: v182.js
/* TimeSave Social V18.2 — mobile workspace navigation and compact status. */
'use strict';
(() => {
  const mediaQuery = window.matchMedia('(max-width: 860px)');
  const sidebar = document.querySelector('#appShell .sidebar');
  const navigation = $('v182Navigation');
  const toggle = $('v182MenuToggle');
  const backdrop = $('v182MenuBackdrop');
  if (!sidebar || !navigation || !toggle || !backdrop) return;
  const main = $('v182Main');
  const setOpen = (open, restoreFocus = false) => {
    const focusInMenu = navigation.contains(document.activeElement);
    open = Boolean(open && mediaQuery.matches);
    sidebar.classList.toggle('v182-menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.innerHTML = open ? '<span aria-hidden="true">✕</span> Menü' : '<span aria-hidden="true">☰</span> Menü';
    backdrop.hidden = !open;
    if (main) main.inert = open;
    if (open) (navigation.querySelector('.nav[aria-current=page]') || navigation.querySelector('.nav.active') || navigation.querySelector('.nav'))?.focus();
    else if ((restoreFocus || focusInMenu) && mediaQuery.matches) toggle.focus();
  };
  toggle.addEventListener('click', () => setOpen(!sidebar.classList.contains('v182-menu-open')));
  backdrop.addEventListener('click', () => setOpen(false, true));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && sidebar.classList.contains('v182-menu-open')) setOpen(false, true);
  });
  mediaQuery.addEventListener('change', () => {
    const toggleFocused = document.activeElement === toggle;
    setOpen(false);
    if (!mediaQuery.matches && toggleFocused) (navigation.querySelector('.nav.active') || navigation.querySelector('.nav'))?.focus();
  });
  navigation.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || !sidebar.classList.contains('v182-menu-open')) return;
    const controls = [...navigation.querySelectorAll('button:not(:disabled), select:not(:disabled), a[href]')].filter(el => el.getClientRects().length);
    if (!controls.length) return;
    if ((!e.shiftKey && document.activeElement === controls.at(-1)) || (e.shiftKey && document.activeElement === controls[0])) { e.preventDefault(); toggle.focus(); }
  });
  toggle.addEventListener('keydown', e => {
    if (e.key !== 'Tab' || !sidebar.classList.contains('v182-menu-open')) return;
    const controls = [...navigation.querySelectorAll('button:not(:disabled), select:not(:disabled), a[href]')].filter(el => el.getClientRects().length);
    if (controls.length) { e.preventDefault(); controls[e.shiftKey ? controls.length - 1 : 0].focus(); }
  });
  // One set of actual controls; compact disclosure on narrow screens only.
  const actions = $('tsWorkspaceActions');
  const actionToggle = $('tsWorkspaceToggle');
  const jumps = document.querySelector('.ts-publish-jumps');
  const syncActions = (open = false) => {
    if (!actions || !actionToggle) return;
    const mobile = mediaQuery.matches;
    actionToggle.hidden = !mobile;
    actions.hidden = mobile && !open;
    actionToggle.setAttribute('aria-expanded', String(mobile && open));
    actionToggle.textContent = mobile && open ? 'Weitere Aktionen ▴' : 'Weitere Aktionen ▾';
    if (jumps) jumps.hidden = !mobile;
  };
  actionToggle?.addEventListener('click', () => syncActions(actions.hidden));
  mediaQuery.addEventListener('change', () => {
    const focusInside = actions?.contains(document.activeElement);
    const toggleFocused = document.activeElement === actionToggle;
    syncActions();
    if (mediaQuery.matches && focusInside) actionToggle?.focus();
    if (!mediaQuery.matches && toggleFocused) actions?.querySelector('button')?.focus();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && mediaQuery.matches && !actions?.hidden &&
        (actions?.contains(document.activeElement) || document.activeElement === actionToggle)) {
      syncActions(); actionToggle?.focus();
    }
  });
  jumps?.addEventListener('click', e => {
    const trigger = e.target.closest('button[data-ts-jump]');
    if (!trigger || !jumps.contains(trigger)) return;
    const destination = $(trigger.dataset.tsJump);
    destination?.focus({preventScroll:true});
    destination?.scrollIntoView({block:'start', behavior:'instant'});
  });
  syncActions();
  let mobileAccountsVisited = false;
  const previousNav = nav;
  nav = function(id) {
    const wasOpen = sidebar.classList.contains('v182-menu-open');
    const result = previousNav(id);
    if (id === 'accounts' && mediaQuery.matches && !mobileAccountsVisited) {
      mobileAccountsVisited = true;
      if (typeof v1725AccountTab === 'function') v1725AccountTab('overview');
    }
    setOpen(false);
    syncActions();
    const activeId = ['studio','videoStudio','v17Montage'].includes(id) ? 'studio' : id;
    navigation.querySelectorAll('.nav').forEach(b => {
      if (b.dataset.pane === activeId) b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
    });
    if (wasOpen) $('pageTitle')?.focus({preventScroll:true});
    return result;
  };
  for (const [buttonId, containerId] of [['v182NoticeToggle','v1714FreeNotice'], ['v182PublishNoticeToggle',null]]) {
    const warningToggle = $(buttonId);
    warningToggle?.addEventListener('click', () => {
      const container = containerId ? $(containerId) : warningToggle.parentElement;
      const open = container.classList.toggle('v182-notice-open');
      warningToggle.setAttribute('aria-expanded', String(open));
    });
  }
  const previousLogout = v1725Logout;
  v1725Logout = function() { setOpen(false); syncActions(); return previousLogout(); };

  if (navigation && !document.getElementById('v205MenuQuick')) {
    const q = document.createElement('div');
    q.id = 'v205MenuQuick';
    q.className = 'v205-menu-quick';
    q.innerHTML =
      '<button type="button" id="v205QPhoto">📸 Foto aufnehmen</button>' +
      '<button type="button" class="outline" id="v205QVideo">🎬 Video aufnehmen</button>';
    navigation.insertBefore(q, navigation.firstChild);
    document.getElementById('v205QPhoto')?.addEventListener('click', () => {
      setOpen(false);
      if (typeof window.v197OpenCamera === 'function') window.v197OpenCamera('photo');
      else if (typeof nav === 'function') nav('mediaHub');
    });
    document.getElementById('v205QVideo')?.addEventListener('click', () => {
      setOpen(false);
      if (typeof window.v197OpenCamera === 'function') window.v197OpenCamera('video');
      else if (typeof nav === 'function') nav('mediaHub');
    });
  }

  setOpen(false);
})();

function v182OpenTelegramManual() {
  if (typeof v1725AccountTab === 'function') v1725AccountTab('telegram');
  const input = $('telegramToken');
  const details = input?.closest('details');
  if (details) details.open = true;
  input?.focus({preventScroll:true});
  input?.scrollIntoView({behavior:'smooth',block:'center'});
}

