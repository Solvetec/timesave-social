/* TimeSave Social V17 · Primary Publisher, MediaHub, Multi-Photo Montage & Weekly Calendar */
'use strict';

function v176FmtSize(bytes) {
  const n = Number(bytes) || 0;
  if (n >= 1024 * 1024 * 1024) return (n / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
  if (n >= 1024 * 1024) return (n / (1024 * 1024)).toFixed(1) + ' MB';
  if (n >= 1024) return Math.round(n / 1024) + ' KB';
  return n + ' B';
}

// One shared transfer at a time; never replay an ambiguous POST.
let v17ActiveTransfer = null;
let v17ProgressTimer = null;
function v17TransmitMedia(file, onProgress, optimizeVideo = true, cameraVideo = false) {
  if (v17ActiveTransfer) return Promise.reject(new Error('Ein Upload läuft bereits. Bitte zuerst abschließen.'));
  const session = auth;
  if (!session) return Promise.reject(new Error('Bitte zuerst anmelden.'));
  const token = {};
  v17ActiveTransfer = token;
  clearTimeout(v17ProgressTimer);
  return new Promise((resolve, reject) => {
    const uncertain = 'Upload nicht bestätigt. Bitte zuerst die Mediathek aktualisieren und prüfen, bevor du erneut hochlädst.';
    const changed = 'Die Anmeldung hat sich geändert. Upload-Ergebnis wird nicht übernommen.';
    let done = false;
    const finish = (error, body) => {
      if (done) return;
      done = true;
      if (v17ActiveTransfer === token) v17ActiveTransfer = null;
      if (auth !== session) error = changed;
      const bar = $('v176Progress');
      if (bar) {
        if (error) { bar.hidden = true; bar.value = 0; }
        else {
          bar.value = 100;
          v17ProgressTimer = setTimeout(() => { if (!v17ActiveTransfer) { bar.hidden = true; bar.value = 0; } }, 1200);
        }
      }
      if (error) reject(new Error(error)); else resolve(body);
    };
    try {
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/media', true);
      xhr.setRequestHeader('X-Admin-Token', session);
      xhr.upload.onprogress = ev => {
        if (done || auth !== session || !ev.lengthComputable || ev.total <= 0) return;
        const pct = Math.min(99, Math.round((ev.loaded / ev.total) * 100));
        const bar = $('v176Progress');
        if (bar) { bar.hidden = false; bar.value = pct; }
        if (onProgress) onProgress(pct < 99 ? pct + tsMediaT(' % übertragen …','% transferred …') : tsMediaT('Wird auf dem Server geprüft / optimiert …','Checking / optimizing on the server …'));
      };
      xhr.onload = () => {
        let body;
        try { body = JSON.parse(xhr.responseText || '{}'); } catch { body = null; }
        if (xhr.status >= 200 && xhr.status < 300) {
          if (typeof body?.id !== 'string' || !body.id.trim()) finish(uncertain);
          else finish(null, body);
        } else if (xhr.status === 0 || xhr.status >= 500) finish(uncertain);
        else finish(typeof body?.detail === 'string' ? body.detail : 'Upload fehlgeschlagen (HTTP ' + xhr.status + ')');
      };
      xhr.onerror = xhr.onabort = xhr.ontimeout = () => finish(uncertain);
      const fd = new FormData();
      fd.append('file', file);
      if (cameraVideo) fd.append('camera_video', 'true');
      fd.append('optimize_video', optimizeVideo ? 'true' : 'false');
      xhr.send(fd);
    } catch { finish(uncertain); }
  });
}

const v17State = window.v17State = {
  kind: 'image',
  hubKind: 'all',
  hubLimit: 24,
  filter: 'all',
  defaultImage: '',
  defaultVideo: '',
  targets: [],
  weekOffset: 0,
  montageScenes: [],
  tiktokLoadedAccount: '',
  pendingReview: null,
  busy: false,
  lastOptimizedVideoId: '',
};

const v17ProviderDefs = [
  { provider: 'instagram', name: 'Instagram', icon: '📸', formats: [
    { format: 'story', kind: 'image', label: '◌ Foto-Story', group: 'story' },
    { format: 'post', kind: 'image', label: '▧ Foto-Beitrag', group: 'post' },
    { format: 'reel', kind: 'video', label: '▶ Video-Reel', group: 'video' },
    { format: 'story', kind: 'video', label: '▶ Video-Story', group: 'story' },
  ]},
  { provider: 'facebook', name: 'Facebook-Seite', icon: '🔵', formats: [
    { format: 'story', kind: 'image', label: '◌ Foto-Story', group: 'story' },
    { format: 'post', kind: 'image', label: '▧ Foto-Beitrag', group: 'post' },
    { format: 'reel', kind: 'video', label: '▶ Video-Reel', group: 'video' },
    { format: 'post', kind: 'video', label: '▶ Feed-Video', group: 'video' },
    { format: 'story', kind: 'video', label: '▶ Video-Story', group: 'story' },
  ]},
  { provider: 'threads', name: 'Threads', icon: '🧵', formats: [
    { format: 'post', kind: 'image', label: '▧ Bild-Beitrag', group: 'post' },
    { format: 'reel', kind: 'video', label: '▶ 9:16 Video / Reel (MP4)', group: 'video' },
  ]},
  /* Reserved for Business:
  { provider: 'linkedin', name: 'LinkedIn', icon: '💼', formats: [
    { format: 'post', kind: 'image', label: '▧ Bild-Beitrag', group: 'post' },
    { format: 'video', kind: 'video', label: '▶ 9:16 / Feed-Video (MP4)', group: 'video' },
  ]},
  */
  { provider: 'telegram', name: 'Telegram-Kanal', icon: '✈️', formats: [
    { format: 'post', kind: 'image', label: '▧ Bild-Beitrag', group: 'post' },
    { format: 'post', kind: 'video', label: '▶ Video-Beitrag', group: 'video' },
  ]},
  { provider: 'telegram_story', name: 'Telegram-Profil-Story', icon: '🌟', formats: [
    { format: 'story', kind: 'image', label: '◌ Bild-Story', group: 'story' },
    { format: 'story', kind: 'video', label: '▶ Video-Story', group: 'story' },
  ]},
  { provider: 'youtube', name: 'YouTube', icon: '▶️', formats: [
    { format: 'video', kind: 'video', label: '▶ Video / Short (MP4)', group: 'video' },
  ]},
  { provider: 'tiktok', name: 'TikTok', icon: '🎵', formats: [
    { format: 'video', kind: 'video', label: '▶ Video (MP4 / Entwurf)', group: 'video' },
    { format: 'post', kind: 'image', label: '▧ Foto / Karussell (1–35 JPG)', group: 'post' },
  ]},
];

function v17DefaultDueValue() {
  const d = new Date(Date.now() + 24 * 3600 * 1000);
  d.setHours(9, 0, 0, 0);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function v17Creative(mode) {
  const pane = mode === 'video' ? 'videoStudio' : mode === 'montage' ? 'v17Montage' : 'studio';
  nav(pane);
  document.querySelectorAll('.v17-creative-nav button').forEach(b => {
    const active = b.dataset.creative === mode;
    b.classList.toggle('selected', active);
    b.classList.toggle('active', active);
  });
  document.querySelectorAll('.nav[data-creative-nav="1"]').forEach(b => b.classList.add('active'));
  if (mode === 'montage') {
    $('pageTitle').textContent = 'Kreativstudio · Bilder → Video';
    v17MontagePictures();
    v17RenderMontageTimeline();
  }
}

function v17SetKind(kind) {
  v17State.kind = kind === 'video' ? 'video' : 'image';
  $('v17KindImage')?.classList.toggle('selected', v17State.kind === 'image');
  $('v17KindVideo')?.classList.toggle('selected', v17State.kind === 'video');
  v17RenderAssets();
}

function v17HubKind(kind) {
  v17State.hubKind = ['image','video'].includes(kind) ? kind : 'all';
  v17State.hubLimit = 24;
  $('v17HubAll')?.classList.toggle('selected', v17State.hubKind === 'all');
  $('v17HubImg')?.classList.toggle('selected', v17State.hubKind === 'image');
  $('v17HubVid')?.classList.toggle('selected', v17State.hubKind === 'video');
  for (const [id,k] of [['v17HubAll','all'],['v17HubImg','image'],['v17HubVid','video']]) $(id)?.setAttribute('aria-pressed',String(v17State.hubKind===k));
  v17RenderHub();
}

function v17SortMedia(kind, search, sort, availability = "all") {
  const normalize = value => String(value || '').normalize('NFC').toLowerCase();
  const terms = normalize(search).trim().split(/\s+/).filter(Boolean);
  const list = media.filter(m => (kind === 'all' ? m.mime === 'video/mp4' || m.mime?.startsWith('image/') : kind === 'video' ? m.mime === 'video/mp4' : m.mime?.startsWith('image/')))
    .filter(m => availability === "missing" ? Boolean(m.missing) : availability === "available" ? !m.missing : true)
    .filter(m => { const name = normalize(m.original_name); return terms.every(term => name.includes(term)); });
  if (sort === 'old') list.sort((a, b) => (a.created_at || '').localeCompare(b.created_at || ''));
  else if (sort === 'az') list.sort((a, b) => (a.original_name || '').localeCompare(b.original_name || '', 'de'));
  else if (sort === 'za') list.sort((a, b) => (b.original_name || '').localeCompare(a.original_name || '', 'de'));
  else if (sort === 'big' || sort === 'small') list.sort((a,b) => (sort === 'big' ? -1 : 1)*((Number(a.bytes)||0)-(Number(b.bytes)||0)));
  else list.sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  return list;
}

function v17UpdateDefaultsUI() {
  const img = media.find(m => m.id === v17State.defaultImage);
  const vid = media.find(m => m.id === v17State.defaultVideo);
  if ($('v17DefaultImage')) $('v17DefaultImage').textContent = img ? img.original_name : tsMediaT('Noch kein Bild','No image selected');
  if ($('v17DefaultVideo')) $('v17DefaultVideo').textContent = vid ? vid.original_name : tsMediaT('Noch kein Video','No video selected');
}

function v17SelectDefault(id) {
  const item = media.find(m => m.id === id);
  if (!item) return;
  const kind = item.mime === 'video/mp4' ? 'video' : 'image';
  if (kind === 'video') v17State.defaultVideo = id;
  else v17State.defaultImage = id;
  chosen = id;
  for (const t of v17State.targets) {
    if (t.kind === kind && !t.mediaId) t.mediaId = id;
  }
  v17UpdateDefaultsUI();
  v17RenderAssets();
  v17RenderSelectedTargets();
}

function v17RenderAssets() {
  const root = $('v17Assets');
  if (!root) return;
  const items = v17SortMedia(v17State.kind, $('v17MediaSearch')?.value, $('v17MediaSort')?.value);
  const activeId = v17State.kind === 'video' ? v17State.defaultVideo : v17State.defaultImage;
  root.innerHTML = items.map(m => {
    const sel = m.id === activeId;
    return `<div class="v17-asset-card ${sel ? 'selected' : ''}" data-id="${esc(m.id)}">` +
      `<div class="v17-asset-thumb"><img data-v17-thumb="${esc(m.id)}" alt="${tsMediaT('Vorschau','Preview')}">` +
      `<span class="v17-asset-badge">${m.mime === 'video/mp4' ? 'MP4' : tsMediaT('BILD','IMAGE')}${m.missing ? tsMediaT(' · fehlt',' · missing') : ''}</span></div>` +
      `<div class="v17-asset-name" title="${esc(m.original_name)}">${esc(m.original_name)}</div>` +
      `<div class="v17-asset-meta">${v176FmtSize(m.bytes)}</div></div>`;
  }).join('') || `<p class="v17-empty">${v17State.kind === 'video' ? tsMediaT('Keine Videos gefunden.','No videos found.') : tsMediaT('Keine Bilder gefunden.','No images found.')}</p>`;
  root.querySelectorAll('.v17-asset-card').forEach(el => {
    el.addEventListener('click', () => v17SelectDefault(el.dataset.id));
  });
  root.querySelectorAll('[data-v17-thumb]').forEach(img => loadImageInto(img, img.dataset.v17Thumb));
  v17UpdateDefaultsUI();
}

// V23.13: a single, explicit import queue. Never replay an uncertain upload.
function tsMediaT(de,en){return globalThis.tsLanguage?.get()==='en'?en:de;}
const v17Import = { rows: [], busy: false, generation: 0 };
function v17ImportKind(file) {
  const ext = (file.name || '').toLowerCase().split('.').pop();
  if (['jpg','jpeg','png','webp'].includes(ext)) return 'image';
  if (['mp4','mov','webm','mkv'].includes(ext)) return 'video';
  return '';
}
function v17ImportError(file) {
  const kind = v17ImportKind(file);
  if (!kind) return 'Dateiformat nicht unterstützt';
  if (!file.size) return 'Datei ist leer';
  if (file.size > (kind === 'image' ? 15 : 1024) * 1048576) return 'Datei ist zu groß';
  return '';
}
function v17ImportKey(file) { return JSON.stringify([file.name, file.size, file.lastModified]); }
function v17ImportAdd(files) {
  if (v17Import.busy || !auth) return;
  const keys = new Set(v17Import.rows.map(r => v17ImportKey(r.file)));
  for (const file of files) {
    const key = v17ImportKey(file);
    if (keys.has(key)) continue;
    keys.add(key);
    const error = v17ImportError(file);
    v17Import.rows.push({ file, kind: v17ImportKind(file), state: error ? 'invalid' : 'pending', note: error || 'Bereit' });
  }
  v17ImportRender();
}
function v17ImportRender() {
  const list = $('tsUploadList'); if (!list) return;
  const rows = v17Import.rows, pending = rows.filter(r => r.state === 'pending');
  $('tsUploadSummary').textContent = rows.length ? `${rows.length} ${tsMediaT('Dateien','files')} · ${pending.length} ${tsMediaT('bereit','ready')} · ${v176FmtSize(pending.reduce((n,r)=>n+r.file.size,0))}` : tsMediaT('Noch keine Dateien ausgewählt','No files selected');
  $('tsUploadChoose').disabled = $('tsUploadInput').disabled = v17Import.busy;
  $('tsUploadClear').disabled = v17Import.busy || !rows.length;
  $('v17Upload').disabled = v17Import.busy || !pending.length;
  $('v17Upload').textContent = v17Import.busy ? tsMediaT('Upload läuft …','Uploading …') : pending.length ? tsMediaT(`${pending.length} Datei${pending.length===1?'':'en'} hochladen`,`Upload ${pending.length} file${pending.length===1?'':'s'}`) : tsMediaT('Hochladen & übernehmen','Upload & import');
  list.replaceChildren();
  for (const row of rows) {
    const item = document.createElement('div'); item.className = 'ts-upload-row'; item.dataset.state = row.state;
    const icon = document.createElement('span'); icon.className='ts-upload-type'; icon.textContent = row.kind === 'video' ? '▶' : row.kind === 'image' ? '▧' : '!'; icon.setAttribute('aria-hidden','true');
    const info = document.createElement('div'); info.className='ts-upload-info';
    const name = document.createElement('strong'); name.textContent=row.file.name;
    const detail = document.createElement('small'); detail.textContent=v176FmtSize(row.file.size)+' · '+(row.state==='done'?tsMediaT('Gespeichert','Saved')+(row.optimized?tsMediaT(' · optimiert',' · optimized'):'')+(row.cloudPending?tsMediaT(' · Cloud-Synchronisierung ausstehend',' · Cloud sync pending'):''):(globalThis.tsLanguage?.media(row.note)||row.note));
    info.append(name,detail); item.append(icon,info);
    const remove=document.createElement('button'); remove.type='button'; remove.className='outline'; remove.textContent=tsMediaT('Entfernen','Remove'); remove.setAttribute('aria-label',tsMediaT(row.file.name+' entfernen','Remove '+row.file.name)); remove.disabled=v17Import.busy;
    remove.onclick=()=>{v17Import.rows=v17Import.rows.filter(r=>r!==row);v17ImportRender();}; item.append(remove); list.append(item);
  }
}
function v17ImportReset() {
  v17Import.generation++; v17Import.rows=[]; v17Import.busy=false;
  if ($('tsUploadInput')) $('tsUploadInput').value='';
  if ($('tsUploadBatchProgress')) { $('tsUploadBatchProgress').hidden=true; $('tsUploadBatchProgress').value=0; }
  if ($('v17FileStatus')) $('v17FileStatus').textContent=tsMediaT("Dateien auswählen, prüfen und gemeinsam hochladen.","Choose, review and upload files together.");
  v17ImportRender();
}
function v17ImportInit() {
  const input=$('tsUploadInput'), drop=$('tsUploadDrop'); if (!input || !drop) return;
  $('tsUploadChoose').onclick=()=>input.click();
  input.onchange=()=>{v17ImportAdd(Array.from(input.files||[]));input.value='';};
  $('tsUploadClear').onclick=v17ImportReset;
  for (const event of ['dragenter','dragover']) drop.addEventListener(event,e=>{if(!Array.from(e.dataTransfer?.types||[]).includes('Files'))return;e.preventDefault();drop.classList.toggle('is-dragging',!v17Import.busy);if(e.dataTransfer)e.dataTransfer.dropEffect=v17Import.busy?'none':'copy';});
  drop.addEventListener('dragleave',e=>{if(!drop.contains(e.relatedTarget))drop.classList.remove('is-dragging');});
  drop.addEventListener('drop',e=>{e.preventDefault();drop.classList.remove('is-dragging');v17ImportAdd(Array.from(e.dataTransfer?.files||[]));});
  document.addEventListener('ts-media-session-reset',v17ImportReset);
  v17ImportRender();
}
async function v17UploadFiles() {
  if (v17Import.busy || !auth) return;
  if (v17ActiveTransfer) { toast(tsMediaT("Ein anderer Medienupload läuft bereits. Bitte zuerst abschließen.","Another media upload is in progress. Wait for it to finish."),true); return; }
  const rows=v17Import.rows.filter(r=>r.state==='pending'); if(!rows.length)return;
  const session=auth, generation=v17Import.generation;
  const active=()=>auth===session && generation===v17Import.generation;
  const status=$('v17FileStatus'), progress=$('tsUploadBatchProgress');
  v17Import.busy=true; progress.hidden=false; progress.value=0; v17ImportRender();
  const uploaded=[]; let errors=0, lastOptId='';
  try {
    for (let i=0;i<rows.length;i++) {
      if(!active())return;
      const row=rows[i];row.state='sending';row.note='Wird übertragen …';v17ImportRender();
      status.textContent=tsMediaT(`Datei ${i+1} von ${rows.length}: `,`File ${i+1} of ${rows.length}: `)+row.file.name;
      try {
        const res=await v17TransmitMedia(row.file,msg=>{if(active()){status.textContent=tsMediaT(`Datei ${i+1} von ${rows.length} · `,`File ${i+1} of ${rows.length} · `)+msg;} });
        if(!active())return;
        uploaded.push({id:res.id,kind:row.kind});
        if(res.optimized)lastOptId=res.id;
        row.state='done';row.optimized=Boolean(res.optimized);row.cloudPending=res.cloud==='pending';row.note='Gespeichert'+(res.optimized?' · optimiert':'')+(res.cloud==='pending'?' · Cloud-Synchronisierung ausstehend':'');
      } catch(e) {
        if(!active())return;
        errors++;row.state='failed';row.note=e.message;
      }
      // Keep metadata, not the original File reference, after each attempt.
      row.file={name:row.file.name,size:row.file.size,lastModified:row.file.lastModified};
      progress.value=Math.round((i+1)/rows.length*100);v17ImportRender();
    }
    if(uploaded.length){
      try { await refresh(); } catch { if(active())status.textContent=tsMediaT("Dateien gespeichert. Mediathek konnte nicht aktualisiert werden – bitte neu laden.","Files saved. Could not refresh the media library; reload the page."); return; }
      if(!active())return;
      for(const u of uploaded){if(u.kind==='video')v17State.defaultVideo=u.id;else v17State.defaultImage=u.id;chosen=u.id;}
      const consent=$('v17TikTokConsent');if(consent)consent.checked=false;
      v17SetKind(uploaded[uploaded.length-1].kind);v17RenderSelectedTargets();
      if(lastOptId){v17State.lastOptimizedVideoId=lastOptId;const dl=$('v176LastDownload');if(dl){dl.hidden=false;dl.onclick=()=>downloadMedia(v17State.lastOptimizedVideoId);}}
    }
    if(active()){const msg=tsMediaT(`${uploaded.length} gespeichert`,`${uploaded.length} saved`)+(errors?tsMediaT(` · ${errors} nicht bestätigt / fehlgeschlagen. Bitte Hinweise prüfen.`,` · ${errors} unconfirmed / failed. Review the details.`):'');status.textContent=msg;toast(msg,errors>0);}
  } finally { if(active()){v17Import.busy=false;v17ImportRender();} }
}
v17ImportInit();

function v17SetFilter(filter) {
  v17State.filter = filter || 'all';
  document.querySelectorAll('.v17-filterbar button').forEach(b => b.classList.toggle('selected', b.dataset.filter === v17State.filter));
  v17RenderProviders();
}

function v17RenderProviders() {
  const root = $('v17ProviderGrid');
  if (!root) return;
  root.innerHTML = v17ProviderDefs.map(def => {
    const accs = accounts.filter(a => a.provider === def.provider);
    const fmts = def.formats.filter(f => v17State.filter === 'all' || f.group === v17State.filter);
    if (!fmts.length) return '';
    const statusPill = accs.length
      ? `<span class="pill ${accs.some(a => a.status === 'error') ? 'red' : 'green'}">${accs.length} ${esc(tsMediaT('verbunden','connected'))}</span>`
      : '<span class="pill gray">'+esc(tsMediaT('Nicht verbunden','Not connected'))+'</span>';
    const btns = fmts.map(f =>
      `<button type="button" class="outline" data-add-provider="${esc(def.provider)}" data-add-format="${esc(f.format)}" data-add-kind="${esc(f.kind)}">+ ${esc(v17FormatLabel(f.label))}</button>`
    ).join('');
    return `<div class="v17-provider-card"><div class="v17-provider-head"><strong>${def.icon} ${esc(def.name)}</strong>${statusPill}</div><div class="v17-provider-btns">${btns}</div></div>`;
  }).join('') || '<p class="v17-empty">'+esc(tsMediaT('Keine Plattformen für diesen Filter.','No platforms match this filter.'))+'</p>';
  root.querySelectorAll('[data-add-provider]').forEach(btn => {
    btn.addEventListener('click', () => v17AddTarget(btn.dataset.addProvider, btn.dataset.addFormat, btn.dataset.addKind));
  });
}

function v17AddTarget(provider, format, kind) {
  const accs = accounts.filter(a => a.provider === provider);
  const defaultMedia = kind === 'video'
    ? (v17State.defaultVideo || media.find(m => m.mime === 'video/mp4')?.id || '')
    : (v17State.defaultImage || media.find(m => m.mime?.startsWith('image/'))?.id || '');
  const connId = accs[0]?.id || '';
  if (v17State.targets.some(t => t.provider === provider && t.format === format && (t.connectionId || '') === connId)) {
    toast(tsMediaT("Dieses Ziel ist bereits ausgewählt. Du kannst unten ein anderes Konto wählen, falls mehrere verbunden sind.","This destination is already selected. Choose another account below if multiple accounts are connected."), true);
    return;
  }
  v17State.targets.push({
    provider,
    format,
    kind,
    connectionId: connId,
    mediaId: defaultMedia,
    mediaIds: [],
    coverIndex: 0,
    tiktokTitle: '',
    autoMusic: false,
    brandOrganic: false,
    brandContent: false,
    disableComment: false,
    captionOverride: null,
    manual: ['whatsapp', 'whatsapp_channel'].includes(provider),
  });
  if (provider === 'tiktok' && $('v17TikTokConsent')) $('v17TikTokConsent').checked = false;
  v17RenderSelectedTargets();
}

function v17RemoveTarget(idx) {
  v17State.targets.splice(idx, 1);
  v17RenderSelectedTargets();
}

function v17RenderSelectedTargets() {
  const root = $('v17SelectedTargets');
  if (!root) return;
  if ($('v17SelectedCount')) $('v17SelectedCount').textContent = v17State.targets.length + tsMediaT(' ausgewählt',' selected');
  const hasTikTok = v17State.targets.some(t => t.provider === 'tiktok');
  const hasYouTube = v17State.targets.some(t => t.provider === 'youtube');
  if ($('v17TikTokBox')) $('v17TikTokBox').hidden = !hasTikTok;
  if ($('v17YoutubeBox')) $('v17YoutubeBox').hidden = !hasYouTube;
  if (!v17State.targets.length) {
    root.innerHTML = '<p class="v17-empty">' + esc(tsMediaT('Noch keine Ziele ausgewählt. Wähle oben eine Plattform und ein Format.','No destinations selected. Choose a platform and format above.')) + '</p>';
    return;
  }
  root.innerHTML = v17State.targets.map((t, idx) => {
    const def = v17ProviderDefs.find(d => d.provider === t.provider) || { icon: icon[t.provider] || '✦', name: t.provider };
    const accs = accounts.filter(a => a.provider === t.provider);
    const matchingMedia = media.filter(m => t.kind === 'video' ? m.mime === 'video/mp4' : m.mime?.startsWith('image/'));
    if (t.mediaId && !matchingMedia.some(m => m.id === t.mediaId)) t.mediaId = '';
    if (!t.mediaId) t.mediaId = t.kind === 'video' ? v17State.defaultVideo : v17State.defaultImage;
    if (t.connectionId && !accs.some(a => a.id === t.connectionId)) t.connectionId = accs[0]?.id || '';
    const accOpts = accs.length
      ? accs.map(a => `<option value="${esc(a.id)}" ${a.id === t.connectionId ? 'selected' : ''}>${esc(a.label)}</option>`).join('')
      : '<option value="">'+esc(tsMediaT('– Konto erst unter Konten verbinden –','– Connect an account first –'))+'</option>';
    const mediaOpts = '<option value="">'+esc(t.kind==='video'?tsMediaT('– MP4-Video wählen –','– Choose MP4 video –'):tsMediaT('– Bild wählen –','– Choose image –'))+'</option>' +
      matchingMedia.map(m => `<option value="${esc(m.id)}" ${m.id === t.mediaId ? 'selected' : ''}>${esc(m.original_name)}</option>`).join('');
    let ttPhotoExtra = '';
    if (t.provider === 'tiktok' && t.format === 'post') {
      const jpgs = media.filter(m => m.mime === 'image/jpeg' && !m.missing);
      const pngs = media.filter(m => m.mime === 'image/png' && !m.missing);
      if (!Array.isArray(t.mediaIds)) t.mediaIds = [];
      t.mediaIds = t.mediaIds.filter(id => jpgs.some(m => m.id === id));
      if (!t.mediaIds.length && t.mediaId && jpgs.some(m => m.id === t.mediaId)) {
        t.mediaIds = [t.mediaId];
      }
      if (t.mediaIds.length) {
        t.mediaId = t.mediaIds[0];
        if (t.coverIndex >= t.mediaIds.length) t.coverIndex = 0;
      }
      const selectedRows = t.mediaIds.map((id, pos) => {
        const pic = jpgs.find(m => m.id === id);
        return `<div class="v19-carousel-item">` +
          `<span><b>${pos + 1}.</b> ${esc(pic?.original_name || id)}</span>` +
          `<div class="v19-carousel-actions">` +
          `<label class="v19-cover-radio"><input type="radio" name="v19Cover_${idx}" data-tt-cover="${pos}" data-idx="${idx}" ${t.coverIndex === pos ? 'checked' : ''}/> Cover</label>` +
          `<button type="button" class="outline tiny" data-tt-move="up" data-pos="${pos}" data-idx="${idx}" ${pos === 0 ? 'disabled' : ''}>↑</button>` +
          `<button type="button" class="outline tiny" data-tt-move="down" data-pos="${pos}" data-idx="${idx}" ${pos === t.mediaIds.length - 1 ? 'disabled' : ''}>↓</button>` +
          `<button type="button" class="danger tiny" data-tt-del="${pos}" data-idx="${idx}">✕</button>` +
          `</div></div>`;
      }).join('');
      const addableOpts = '<option value="">'+esc(tsMediaT('+ Weiteres JPG zum Karussell hinzufügen …','+ Add another JPG to the carousel …'))+'</option>' +
        jpgs.filter(m => !t.mediaIds.includes(m.id)).map(m => `<option value="${esc(m.id)}">${esc(m.original_name)}</option>`).join('');
      const pngHint = pngs.length
        ? `<div class="v19-png-bar"><small>${esc(tsMediaT(`TikTok-Fotos benötigen JPG (${pngs.length} PNG in Mediathek):`,`TikTok photos require JPG (${pngs.length} PNG files in the library):`))}</small> ` +
          pngs.slice(0, 4).map(p => `<button type="button" class="outline tiny" data-tt-prep-png="${esc(p.id)}" data-idx="${idx}">⚡ „${esc(p.original_name.slice(0, 22))}“ → JPG</button>`).join(' ') +
          `</div>`
        : '';
      ttPhotoExtra = `<div class="v19-carousel-box">` +
        `<div class="v19-carousel-head"><strong>${esc(tsMediaT(`🖼 TikTok Foto- & Karussell-Auswahl (${t.mediaIds.length}/35 JPGs)`,`🖼 TikTok photo & carousel selection (${t.mediaIds.length}/35 JPGs)`))}</strong><small>${esc(tsMediaT("Reihenfolge & Cover-Bild frei wählbar","Choose the order and cover image"))}</small></div>` +
        `<div class="v19-carousel-list">${selectedRows || '<small style="opacity:.75;">'+esc(tsMediaT('Noch kein JPG ausgewählt – wähle oben eine JPG-Datei oder füge unten Bilder hinzu.','No JPG selected. Choose a JPG above or add images below.'))+'</small>'}</div>` +
        `<div class="v19-row" style="margin-top:8px;"><select data-tt-add="${idx}" style="flex:1;min-width:180px;">${addableOpts}</select></div>` +
        pngHint +
        `<div class="v19-grid" style="margin-top:10px;margin-bottom:4px;">` +
        `<label>${esc(tsMediaT("Fototitel (optional, max. 90 Zeichen)","Photo title (optional, max. 90 characters)"))}<input type="text" maxlength="90" data-field="tiktokTitle" data-idx="${idx}" value="${esc(t.tiktokTitle || '')}" placeholder="${esc(tsMediaT("Kurzer Titel über dem Fotobeitrag","Short title above the photo post"))}"/></label>` +
        `<label class="v17-check" style="align-self:end;"><input type="checkbox" data-field="autoMusic" data-idx="${idx}" ${t.autoMusic ? 'checked' : ''}/> ${esc(tsMediaT("Musik automatisch hinzufügen (auto_add_music)","Automatically add music (auto_add_music)"))}</label>` +
        `</div></div>`;
    }
    return `<div class="v17-target-card" data-idx="${idx}">` +
      `<div class="v17-flex"><strong>${def.icon} ${esc(def.name)} · ${esc(t.format==='post'?tsMediaT('Beitrag','Post'):(fmtNames[t.format] || t.format))} (${t.kind === 'video' ? 'Video' : tsMediaT('Bild','Image')})</strong>` +
      `<button type="button" class="danger tiny" data-remove-idx="${idx}">${esc(tsMediaT("Entfernen","Remove"))}</button></div>` +
      `<div class="v17-target-grid"><div><label style="margin:0 0 4px">${esc(tsMediaT("Zielkonto","Destination account"))}</label><select data-field="connectionId" data-idx="${idx}">${accOpts}</select></div>` +
      `<div><label style="margin:0 0 4px">${t.provider === 'tiktok' && t.format === 'post' ? tsMediaT('Hauptbild (JPG, Position 1)','Main image (JPG, position 1)') : tsMediaT('Datei','File')}</label><select data-field="mediaId" data-idx="${idx}">${mediaOpts}</select></div></div>` +
      ttPhotoExtra +
      `<input type="text" maxlength="2200" data-field="captionOverride" data-idx="${idx}" value="${esc(t.captionOverride || '')}" placeholder="${esc(tsMediaT("Optional: eigener Begleittext nur für dieses Ziel (leer = gemeinsamer Text)","Optional: caption for this destination (empty = shared caption)"))}">` +
      `</div>`;
  }).join('');
  root.querySelectorAll('[data-remove-idx]').forEach(btn => btn.addEventListener('click', () => v17RemoveTarget(Number(btn.dataset.removeIdx))));
  root.querySelectorAll('[data-field]').forEach(el => {
    const evName = el.tagName === 'INPUT' ? 'input' : 'change';
    el.addEventListener(evName, () => {
      const idx = Number(el.dataset.idx);
      const t = v17State.targets[idx];
      if (!t) return;
      if (el.dataset.field === 'captionOverride') t.captionOverride = el.value ? el.value : null;
      else if (el.type === 'checkbox') t[el.dataset.field] = !!el.checked;
      else t[el.dataset.field] = el.value;
      if (t.provider === 'tiktok' && t.format === 'post' && el.dataset.field === 'mediaId' && el.value) {
        const picked = media.find(m => m.id === el.value);
        if (picked && picked.mime === 'image/jpeg') {
          t.mediaIds = [el.value, ...(t.mediaIds || []).filter(id => id !== el.value)].slice(0, 35);
          t.coverIndex = 0;
          v17RenderSelectedTargets();
          return;
        }
      }
      if (t.provider === 'tiktok' && el.dataset.field === 'connectionId') {
        v17State.tiktokLoadedAccount = '';
        if ($('v17TikTokPrivacy')) $('v17TikTokPrivacy').disabled = true;
        if ($('v17TikTokCreator')) $('v17TikTokCreator').textContent = tsMediaT("Bitte Sichtbarkeit für dieses Konto abfragen.","Retrieve privacy options for this account.");
        if ($('v17TikTokConsent')) $('v17TikTokConsent').checked = false;
      }
    });
  });
  root.querySelectorAll('[data-tt-add]').forEach(sel => {
    sel.addEventListener('change', () => {
      const idx = Number(sel.dataset.ttAdd);
      const t = v17State.targets[idx];
      if (!t || !sel.value) return;
      if (!Array.isArray(t.mediaIds)) t.mediaIds = [];
      if (t.mediaIds.length >= 35) { toast(tsMediaT('TikTok erlaubt maximal 35 Bilder pro Karussell.','TikTok allows up to 35 images per carousel.'), true); return; }
      if (!t.mediaIds.includes(sel.value)) {
        t.mediaIds.push(sel.value);
        t.mediaId = t.mediaIds[0];
      }
      v17RenderSelectedTargets();
    });
  });
  root.querySelectorAll('[data-tt-del]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const pos = Number(btn.dataset.ttDel);
      const t = v17State.targets[idx];
      if (!t || !Array.isArray(t.mediaIds)) return;
      t.mediaIds.splice(pos, 1);
      t.mediaId = t.mediaIds[0] || '';
      if (t.coverIndex >= t.mediaIds.length) t.coverIndex = 0;
      v17RenderSelectedTargets();
    });
  });
  root.querySelectorAll('[data-tt-move]').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const pos = Number(btn.dataset.pos);
      const dir = btn.dataset.ttMove === 'up' ? -1 : 1;
      const t = v17State.targets[idx];
      if (!t || !Array.isArray(t.mediaIds)) return;
      const next = pos + dir;
      if (next < 0 || next >= t.mediaIds.length) return;
      const tmp = t.mediaIds[pos];
      t.mediaIds[pos] = t.mediaIds[next];
      t.mediaIds[next] = tmp;
      if (t.coverIndex === pos) t.coverIndex = next;
      else if (t.coverIndex === next) t.coverIndex = pos;
      t.mediaId = t.mediaIds[0];
      v17RenderSelectedTargets();
    });
  });
  root.querySelectorAll('[data-tt-cover]').forEach(rad => {
    rad.addEventListener('change', () => {
      const idx = Number(rad.dataset.idx);
      const t = v17State.targets[idx];
      if (t) t.coverIndex = Number(rad.dataset.ttCover) || 0;
    });
  });
  root.querySelectorAll('[data-tt-prep-png]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const mid = btn.dataset.ttPrepPng;
      const idx = Number(btn.dataset.idx);
      btn.disabled = true;
      try {
        const created = await api('/api/tiktok/photos/prepare/' + encodeURIComponent(mid), { method: 'POST' });
        await refresh();
        const t = v17State.targets[idx];
        if (t && created?.id) {
          if (!Array.isArray(t.mediaIds)) t.mediaIds = [];
          if (!t.mediaIds.includes(created.id)) t.mediaIds.push(created.id);
          t.mediaId = t.mediaIds[0];
          v17RenderSelectedTargets();
        }
        toast(tsMediaT("TikTok-JPG vorbereitet und zum Karussell hinzugefügt.","TikTok JPG prepared and added to the carousel."));
      } catch (e) {
        toast(e.message || tsMediaT("JPG-Vorbereitung fehlgeschlagen.","Could not prepare the JPG."), true);
      } finally {
        btn.disabled = false;
      }
    });
  });
  if (typeof window.v19SyncTikTokUi === 'function') window.v19SyncTikTokUi();
}

async function v17QueryTikTok() {
  const tt = v17State.targets.find(t => t.provider === 'tiktok');
  const accId = tt?.connectionId;
  if (!accId) { toast(tsMediaT("Bitte zuerst ein verbundenes TikTok-Konto auswählen.","Select a connected TikTok account first."), true); return; }
  const btn = $('v17TikTokQuery');
  if (btn) btn.disabled = true;
  v17State.tiktokLoadedAccount = '';
  v17State.tiktokCreator = null;
  if ($('v17TikTokPrivacy')) $('v17TikTokPrivacy').disabled = true;
  if ($('v17TikTokConsent')) $('v17TikTokConsent').checked = false;
  try {
    const data = await api('/api/tiktok/creator/' + encodeURIComponent(accId));
    if (v17State.targets.find(t => t.provider === 'tiktok')?.connectionId !== accId) return;
    const opts = data.privacy_level_options || [];
    if (!opts.length) throw new Error(tsMediaT("TikTok liefert keine Sichtbarkeitsoptionen.","TikTok did not return any privacy options."));
    const labels = v17PrivacyLabels();
    const sel = $('v17TikTokPrivacy');
    if (sel) {
      sel.innerHTML = '<option value="">' + esc(tsMediaT('– Bitte Sichtbarkeit aktiv auswählen –','– Select a privacy level –')) + '</option>' +
        opts.map(v => `<option value="${esc(v)}">${esc(labels[v] || v)}</option>`).join('');
      sel.disabled = false;
      sel.value = '';
    }
    v17State.tiktokLoadedAccount = accId;
    v17State.tiktokCreator = data;
    if (typeof window.v19ApplyCreatorLimits === 'function') window.v19ApplyCreatorLimits(data);
    if ($('v17TikTokCreator')) $('v17TikTokCreator').textContent = (data.creator_nickname || data.creator_username || 'TikTok-Konto') + (data.creator_username ? ' · @' + data.creator_username : '') + (data.max_video_post_duration_sec ? ' · max. ' + data.max_video_post_duration_sec + ' s Video' : '');
    if ($('v17TikTokConsent')) $('v17TikTokConsent').checked = false;
    toast(tsMediaT("TikTok-Konto geladen. Bitte Sichtbarkeit & Optionen aktiv auswählen.","TikTok account loaded. Select a privacy level and options."));
  } catch (e) {
    v17State.tiktokLoadedAccount = '';
    if ($('v17TikTokPrivacy')) $('v17TikTokPrivacy').disabled = true;
    if ($('v17TikTokCreator')) $('v17TikTokCreator').textContent = '⚠ ' + e.message;
    toast(e.message, true);
  } finally {
    if (btn) btn.disabled = false;
  }
}

function v17ToggleSchedule() {
  const mode = document.querySelector('input[name="v17SendMode"]:checked')?.value || 'schedule';
  if ($('v17ScheduleArea')) $('v17ScheduleArea').hidden = mode === 'now';
}

function v17BuildPlanPayload() {
  if (!v17State.targets.length) throw new Error(tsMediaT("Bitte mindestens ein Veröffentlichungsziel auswählen.","Select at least one publishing destination."));
  const mode = document.querySelector('input[name="v17SendMode"]:checked')?.value || 'schedule';
  const due = $('v17Due')?.value || '';
  if (mode === 'schedule' && (!due || !Number.isFinite(new Date(due).getTime()) || new Date(due) <= new Date())) {
    throw new Error(tsMediaT("Bitte ein gültiges Datum und eine Uhrzeit in der Zukunft wählen.","Choose a valid date and time in the future."));
  }
  const seen = new Set();
  const targets = v17State.targets.map(t => {
    const file = media.find(m => m.id === t.mediaId);
    if (!file) throw new Error((providers[t.provider]?.name || t.provider) + tsMediaT(': Bitte eine passende Datei auswählen.',': Select a suitable file.'));
    if (file.missing) throw new Error(file.original_name + tsMediaT(': Die Datei fehlt auf dem Server. Bitte erneut hochladen.',': The file is missing on the server. Upload it again.'));
    if (!['whatsapp', 'whatsapp_channel'].includes(t.provider) && !t.connectionId) {
      throw new Error((providers[t.provider]?.name || t.provider) + tsMediaT(': Bitte zuerst unter Konten & Plattformen verbinden.',': Connect the account under Accounts & platforms first.'));
    }
    const key = t.provider + '|' + (t.connectionId || '') + '|' + t.format;
    if (seen.has(key)) throw new Error(tsMediaT('Doppeltes Ziel: ','Duplicate destination: ') + t.provider + ' (' + t.format + ') '+tsMediaT('bitte nur einmal pro Konto wählen.','select only once per account.'));
    seen.add(key);
    const entry = {
      provider: t.provider,
      connection_id: t.connectionId || null,
      format: t.format,
      media_id: file.id,
    };
    if (t.provider === 'tiktok') {
      const commercialOn = !!$('v19TikTokCommercialToggle')?.checked;
      const brandOrg = commercialOn && !!$('v19TikTokBrandOrganic')?.checked;
      const brandCont = commercialOn && !!$('v19TikTokBrandContent')?.checked;
      entry.tiktok_disable_comment = !$('v19TikTokAllowComment')?.checked;
      entry.tiktok_disable_duet = !$('v19TikTokAllowDuet')?.checked;
      entry.tiktok_disable_stitch = !$('v19TikTokAllowStitch')?.checked;
      entry.tiktok_brand_organic = brandOrg;
      entry.tiktok_brand_content = brandCont;
      if (t.format === 'post') {
        const ids = Array.isArray(t.mediaIds) && t.mediaIds.length ? t.mediaIds.slice(0, 35) : [file.id];
        for (const mid of ids) {
          const pic = media.find(m => m.id === mid);
          if (!pic || pic.mime !== 'image/jpeg') {
            throw new Error(tsMediaT("TikTok Foto/Karussell: Alle ausgewählten Bilder müssen JPG sein. Nutze den Button „→ JPG“ direkt in der Karte.","TikTok photo/carousel: all selected images must be JPG. Use the “→ JPG” button in the card."));
          }
        }
        entry.media_id = ids[0];
        entry.media_ids = ids;
        entry.photo_cover_index = Math.min(Math.max(0, Number(t.coverIndex) || 0), ids.length - 1);
        entry.tiktok_photo_title = (t.tiktokTitle || '').slice(0, 90);
        entry.tiktok_auto_add_music = !!t.autoMusic;
      }
    }
    if (t.captionOverride !== null && t.captionOverride !== '') entry.caption = t.captionOverride;
    return entry;
  });
  const tt = targets.find(t => t.provider === 'tiktok');
  const ttMode = tt ? ($('v19TikTokPostMode')?.value || 'direct') : 'direct';
  if (tt) {
    if (targets.filter(t => t.provider === 'tiktok').length > 1) throw new Error(tsMediaT("TikTok: Bitte jeden Beitrag und jedes Konto einzeln freigeben.","TikTok: approve each post and account separately."));
    if (tt.connection_id !== v17State.tiktokLoadedAccount || $('v17TikTokPrivacy')?.disabled) {
      throw new Error(tsMediaT("TikTok: Bitte zuerst „TikTok-Konto & Sichtbarkeit abfragen“ ausführen.","TikTok: retrieve the account and privacy options first."));
    }
    const chosenPrivacy = $('v17TikTokPrivacy')?.value || '';
    if (ttMode === 'direct' && !v17State.tiktokCreator?.privacy_level_options?.includes(chosenPrivacy)) {
      throw new Error(tsMediaT("TikTok: Bitte eine Sichtbarkeit aktiv auswählen (laut TikTok-Richtlinie gibt es keine Vorauswahl).","TikTok: actively select a privacy level (TikTok requires no default selection)."));
    }
    if ($('v19TikTokCommercialToggle')?.checked && !$('v19TikTokBrandOrganic')?.checked && !$('v19TikTokBrandContent')?.checked) {
      throw new Error(tsMediaT("TikTok Werbung: Bitte mindestens „Eigene Marke“ oder „Bezahlte Partnerschaft“ ankreuzen.","TikTok commercial content: select Your brand, Branded content, or both."));
    }
    if (ttMode === 'direct' && $('v19TikTokCommercialToggle')?.checked && $('v19TikTokBrandContent')?.checked && chosenPrivacy === 'SELF_ONLY') {
      throw new Error(tsMediaT("TikTok: Bezahlte Partnerschaft (Branded Content) kann nicht als „Nur ich“ gepostet werden.","TikTok: branded content cannot be published with Only me visibility."));
    }
    if (!$('v17TikTokConsent')?.checked) {
      throw new Error(tsMediaT("TikTok: Bitte die TikTok-Freigabe ausdrücklich ankreuzen.","TikTok: explicitly confirm your consent."));
    }
  }
  return {
    mode,
    payload: {
      media_id: targets[0].media_id,
      caption: $('v17Caption')?.value || '',
      due_at: mode === 'now' ? v17DefaultDueValue() : due,
      targets,
      tiktok_privacy: tt ? $('v17TikTokPrivacy').value : '',
      tiktok_post_mode: ttMode,
      tiktok_consent: !!tt,
      tiktok_aigc: !!tt && !!$('v17TikTokAigc')?.checked,
      youtube_privacy: $('v17YoutubePrivacy')?.value || 'private',
      youtube_title: $('v23YoutubeTitle')?.value.trim() || '',
    },
  };
}

function v17Review() {
  try {
    const built = v17BuildPlanPayload();
    v17State.pendingReview = built;
    const list = $('v17ReviewList');
    if (list) {
      list.innerHTML = built.payload.targets.map(t => {
        const file = media.find(m => m.id === t.media_id);
        const acc = accounts.find(a => a.id === t.connection_id);
        const caption = t.caption ?? built.payload.caption;
        const ytTitle = t.provider === 'youtube' ? (built.payload.youtube_title || (caption.trim() || file?.original_name || '').trim().slice(0,95)) : '';
        const visibility = t.provider === 'youtube' ? built.payload.youtube_privacy : t.provider === 'tiktok' ? (built.payload.tiktok_post_mode === 'inbox' ? 'TikTok-Inbox' : built.payload.tiktok_privacy) : '';
        return `<div class="v17-review-row"><div><strong>${icon[t.provider] || ''} ${esc(providers[t.provider]?.name || t.provider)} · ${esc(t.format==='post'?tsMediaT('Beitrag','Post'):(fmtNames[t.format] || t.format))}</strong><br>` +
          `<small>${esc(file?.original_name || t.media_id)}${acc ? ' · ' + esc(acc.label) : ''}</small>${visibility ? '<br><small>' + esc(tsMediaT('Sichtbarkeit: ','Visibility: ')) + esc(v17VisibilityLabel(visibility)) + '</small>' : ''}${ytTitle ? '<br><small>'+esc(tsMediaT('YouTube-Videotitel','YouTube video title'))+': '+esc(ytTitle)+'</small>' : ''}<p class="v23-review-caption">${esc(caption || tsMediaT('Kein Begleittext','No caption'))}</p>${t.media_ids?.length > 1 ? '<small>' + esc(t.media_ids.length) + tsMediaT(' Bilder · ',' images · ') + esc(t.media_ids.map(id => media.find(m => m.id === id)?.original_name || id).join(', ')) + '</small>' : ''}</div>` +
          `<span class="pill green">${file?.mime === 'video/mp4' ? 'MP4' : tsMediaT('Bild','Image')}</span></div>`;
      }).join('');
    }
    if ($('v17ReviewWhen')) {
      $('v17ReviewWhen').textContent = built.mode === 'now'
        ? tsMediaT('🚀 Möglichst sofort (nächster Scheduler-Durchlauf)','🚀 As soon as possible (next scheduler cycle)')
        : tsMediaT('🗓 Geplant für: ','🗓 Scheduled for: ') + new Date(built.payload.due_at).toLocaleString(tsMediaT('de-DE','en-GB'), { dateStyle: 'full', timeStyle: 'short' });
    }
    if ($('v23YoutubeReviewNotice')) $('v23YoutubeReviewNotice').hidden = !built.payload.targets.some(t => t.provider === 'youtube');
    if ($('v17FinalConsent')) $('v17FinalConsent').checked = false;
    if ($('v17FinalPublish')) $('v17FinalPublish').disabled = true;
    $('v17ReviewDialog')?.showModal();
  } catch (e) {
    toast(e.message, true);
  }
}

function v17CloseReview() {
  if ($('v17ReviewDialog')?.open) $('v17ReviewDialog').close();
  v17State.pendingReview = null;
}

function v17ConsentChanged() {
  if ($('v17FinalPublish')) $('v17FinalPublish').disabled = !$('v17FinalConsent')?.checked;
}

async function v17ConfirmPublish() {
  if (v17State.busy || !$('v17FinalConsent')?.checked || !v17State.pendingReview) return;
  v17State.busy = true;
  if ($('v17FinalPublish')) $('v17FinalPublish').disabled = true;
  try {
    const { mode, payload } = v17State.pendingReview;
    const endpoint = mode === 'now' ? '/api/plan/now' : '/api/plan';
    const res = await json(endpoint, payload);
    if ($('v17TikTokConsent')) $('v17TikTokConsent').checked = false;
    v17CloseReview();
    await refresh();
    toast('✓ ' + res.count + tsMediaT(' Veröffentlichung(en) ',' post(s) ') + (mode === 'now' ? tsMediaT('zum sofortigen Versand eingereiht.','queued for immediate publishing.') : tsMediaT('erfolgreich geplant.','scheduled successfully.')));
    nav('queue');
  } catch (e) {
    toast(e.message, true);
  } finally {
    v17State.busy = false;
    if ($('v17FinalPublish')) $('v17FinalPublish').disabled = !$('v17FinalConsent')?.checked;
  }
}

let v17HubSearchTimer = null;
function v17HubSearchChanged() {
  clearTimeout(v17HubSearchTimer);
  v17State.hubLimit = 24;
  v17HubSearchTimer = setTimeout(v17RenderHub, 180);
}
function v17RenderHub() {
  clearTimeout(v17HubSearchTimer);
  const root = $('v17HubAssets');
  if (!root) return;
  if (!$('mediaHub')?.classList.contains('active')) return;
  const items = v17SortMedia(v17State.hubKind, $('v17HubSearch')?.value, $('v17HubSort')?.value, $('v17HubAvailability')?.value);
  const visible = items.slice(0,v17State.hubLimit);
  if ($('v17HubCount')) $('v17HubCount').textContent = tsMediaT(`${visible.length} von ${items.length} Medien angezeigt`,`${visible.length} of ${items.length} media items shown`);
  if ($('v17HubMore')) $('v17HubMore').hidden = visible.length >= items.length;
  root.innerHTML = visible.map(m => {
    const isVid = m.mime === 'video/mp4';
    return `<div class="v17-asset-card">` +
      `<button type="button" class="v17-asset-thumb ts-hub-preview" data-hub-preview="${esc(m.id)}" aria-label="${tsMediaT('Vorschau','Preview')}: ${esc(m.original_name)}" ${m.missing ? 'disabled' : ''}>${m.missing ? tsMediaT('Datei fehlt','File missing') : `<img data-hub-thumb="${esc(m.id)}" alt="" decoding="async">`}` +
      `<span class="v17-asset-badge">${isVid ? 'MP4' : tsMediaT('BILD','IMAGE')}${m.missing ? tsMediaT(' · fehlt',' · missing') : ''}</span></button>` +
      `<div class="v17-asset-name" title="${esc(m.original_name)}">${esc(m.original_name)}</div>` +
      `<div class="v17-asset-meta">${v176FmtSize(m.bytes)} · ${new Date(m.created_at).toLocaleDateString(tsMediaT('de-DE','en-GB'))}</div>` +
      `<div class="v17-asset-actions">` +
      `<button type="button" class="tiny" data-hub-use="${esc(m.id)}" ${m.missing ? 'disabled' : ''}>${tsMediaT('Verwenden','Use')}</button>` +
      `<button type="button" class="outline tiny" data-hub-edit="${esc(m.id)}" data-hub-vid="${isVid ? '1' : '0'}" ${m.missing ? 'disabled' : ''}>${tsMediaT('Bearbeiten','Edit')}</button>` +
      `<details class="ts-hub-options"><summary>${tsMediaT('Weitere Optionen','More options')}</summary><div>` +
      `<button type="button" class="outline tiny" data-hub-dl="${esc(m.id)}" ${m.missing ? 'disabled' : ''}>${tsMediaT('Herunterladen','Download')}</button>` +
      `<button type="button" class="outline tiny" data-hub-rename="${esc(m.id)}">${tsMediaT('Umbenennen','Rename')}</button>` +
      `<button type="button" class="danger tiny" data-hub-del="${esc(m.id)}">${tsMediaT('Löschen','Delete')}</button></div></details>` +
      `</div></div>`;
  }).join('') || `<p class="v17-empty">${tsMediaT('Keine Dateien gefunden.','No files found.')}</p>`;
  root.querySelectorAll('[data-hub-thumb]').forEach(img => loadImageInto(img, img.dataset.hubThumb));
  root.querySelectorAll('[data-hub-preview]').forEach(b=>b.addEventListener('click',()=>v2320OpenPreview(b.dataset.hubPreview))); 
  root.querySelectorAll('[data-hub-use]').forEach(b => b.addEventListener('click', () => { v17SelectDefault(b.dataset.hubUse); nav('publish'); }));
  root.querySelectorAll('[data-hub-edit]').forEach(b => b.addEventListener('click', () => {
    if (b.dataset.hubVid === '1') openVideoStudio(b.dataset.hubEdit); else openStudio(b.dataset.hubEdit);
  }));
  root.querySelectorAll('[data-hub-dl]').forEach(b => b.addEventListener('click', () => downloadMedia(b.dataset.hubDl)));
  root.querySelectorAll('[data-hub-rename]').forEach(b => b.addEventListener('click', async () => {
    const item = media.find(x => x.id === b.dataset.hubRename);
    const next = prompt(tsMediaT('Neuer Dateiname:','New filename:'), item?.original_name || '');
    if (!next || !next.trim()) return;
    try { await json('/api/media/' + encodeURIComponent(b.dataset.hubRename), { name: next.trim() }, 'PATCH'); await refresh(); toast(tsMediaT('Dateiname geändert.','Filename changed.')); }
    catch (e) { toast(e.message, true); }
  }));
  root.querySelectorAll('[data-hub-del]').forEach(b => b.addEventListener('click', async () => {
    if (!confirm(tsMediaT('Diese ungenutzte Datei dauerhaft aus der Mediathek löschen?','Permanently delete this unused file from the media library?'))) return;
    try { const result = await api('/api/media/' + encodeURIComponent(b.dataset.hubDel), { method: 'DELETE' }); await refresh(); toast(result?.cleanup_pending ? tsMediaT("Datei aus der Mediathek entfernt. Technische Dateibereinigung noch offen.","File removed from the media library. Storage cleanup is still pending.") : tsMediaT("Datei gelöscht.","File deleted."), Boolean(result?.cleanup_pending)); }
    catch (e) { toast(e.message, true); }
  }));
}

function v17WeekChange(delta) {
  v17State.weekOffset = delta === 0 ? 0 : v17State.weekOffset + delta;
  v17RenderWeek();
}

// Compare civil dates, not elapsed local hours (DST-safe week navigation).
function v17WeekOffsetForDate(value, now = new Date()) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const target = new Date(value + 'T00:00:00Z');
  if (!Number.isFinite(target.getTime()) || target.toISOString().slice(0,10) !== value) return null;
  const today = new Date(0);
  today.setUTCFullYear(now.getFullYear(), now.getMonth(), now.getDate());
  today.setUTCHours(0,0,0,0);
  today.setUTCDate(today.getUTCDate() - (today.getUTCDay()+6)%7);
  return Math.floor((target - today)/604800000);
}
function v17JumpWeek(value) {
  const offset = v17WeekOffsetForDate(value);
  if (offset === null) return;
  v17State.weekOffset = offset;
  v17RenderWeek();
  const input = $('v17WeekJump');
  if (input) input.value = value;
}

function v17RenderWeek() {
  const root = $('v17Week');
  if (!root) return;
  const nowDate = new Date();
  const dayIdx = (nowDate.getDay() + 6) % 7;
  const monday = new Date(nowDate);
  monday.setHours(0, 0, 0, 0);
  monday.setDate(monday.getDate() - dayIdx + v17State.weekOffset * 7);
  const sunday = new Date(monday);
  sunday.setDate(sunday.getDate() + 6);
  if ($('v17WeekLabel')) {
    $('v17WeekLabel').textContent = monday.toLocaleDateString(tsMediaT('de-DE','en-GB'), { day: '2-digit', month: '2-digit' }) + ' – ' +
      sunday.toLocaleDateString(tsMediaT('de-DE','en-GB'), { day: '2-digit', month: '2-digit', year: 'numeric' });
  }
  const dateInput = $('v17WeekJump');
  if (dateInput) dateInput.value = monday.toLocaleDateString('sv-SE');
  const todayStr = nowDate.toLocaleDateString('sv-SE');
  // Group once using local calendar dates; compare actual instants, not ISO offsets.
  const weekDays = new Map();
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    weekDays.set(d.toLocaleDateString('sv-SE'), []);
  }
  for (const j of jobs) {
    if (j.status === 'cancelled' || !j.due_at) continue;
    const due = new Date(j.due_at);
    if (!Number.isFinite(due.getTime())) continue;
    weekDays.get(due.toLocaleDateString('sv-SE'))?.push(j);
  }
  const daysHtml = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    const key = d.toLocaleDateString('sv-SE');
    const dayJobs = weekDays.get(key).sort((a, b) => Date.parse(a.due_at) - Date.parse(b.due_at));
    const chips = dayJobs.slice(0, 6).map(j =>
      `<div class="v17-week-chip ${esc(j.status)}" title="${esc(j.original_name)}">${new Date(j.due_at).toLocaleTimeString(tsMediaT('de-DE','en-GB'), { hour: '2-digit', minute: '2-digit' })} ${icon[j.platform] || ''} ${esc(j.original_name)}</div>`
    ).join('') + (dayJobs.length > 6 ? `<small>+ ${dayJobs.length - 6} ${tsMediaT("weitere","more")}</small>` : '');
    daysHtml.push(`<div class="v17-week-day ${key === todayStr ? 'is-today' : ''}"><div class="v17-week-head"><span>${d.toLocaleDateString(tsMediaT('de-DE','en-GB'), { weekday: 'short', day: '2-digit', month: '2-digit' })}</span><span>${dayJobs.length}</span></div>${chips || '<small class="muted">'+tsMediaT('Frei','No posts')+'</small>'}</div>`);
  }
  root.innerHTML = daysHtml.join('');
  if ($('v17JobSummary')) {
    const counts = {
      scheduled: jobs.filter(j => j.status === 'scheduled').length,
      published: jobs.filter(j => ['published', 'published_manual'].includes(j.status)).length,
      review: jobs.filter(j => j.status === 'needs_review').length,
      awaiting: jobs.filter(j => j.status === 'awaiting_confirmation').length,
    };
    $('v17JobSummary').innerHTML = `<span class="pill amber">${tsMediaT("Geplant","Scheduled")}: ${counts.scheduled}</span>` +
      `<span class="pill green">${tsMediaT("Veröffentlicht","Published")}: ${counts.published}</span>` +
      (counts.awaiting ? `<span class="pill">${tsMediaT("In Verarbeitung","Processing")}: ${counts.awaiting}</span>` : '') +
      (counts.review ? `<span class="pill red">${tsMediaT("Prüfen","Review required")}: ${counts.review}</span>` : '');
  }
}

function v17MontagePictures() {
  const root = $('v17MontageImageList');
  if (!root) return;
  const items = v17SortMedia('image', $('v17MontageSearch')?.value, 'new');
  root.innerHTML = items.map(m =>
    `<div class="v17-asset-card" data-montage-add="${esc(m.id)}"><div class="v17-asset-thumb"><img data-m-thumb="${esc(m.id)}" alt="Bild"><span class="v17-asset-badge">+ Szene</span></div><div class="v17-asset-name" title="${esc(m.original_name)}">${esc(m.original_name)}</div></div>`
  ).join('') || '<p class="v17-empty">Lade zuerst Bilder hoch, um ein Video aus mehreren Szenen zu erstellen.</p>';
  root.querySelectorAll('[data-m-thumb]').forEach(img => loadImageInto(img, img.dataset.mThumb));
  root.querySelectorAll('[data-montage-add]').forEach(card => {
    card.addEventListener('click', () => {
      if (v17State.montageScenes.length >= 12) { toast(tsMediaT("Maximal 12 Szenen pro Montage.","A montage can contain up to 12 scenes."), true); return; }
      v17State.montageScenes.push({ media_id: card.dataset.montageAdd, seconds: 4, text: '' });
      v17RenderMontageTimeline();
    });
  });
}

function v17RenderMontageTimeline() {
  const root = $('v17Timeline');
  if (!root) return;
  if (!v17State.montageScenes.length) {
    root.innerHTML = '<p class="v17-empty">Noch keine Bilder in der Timeline. Klicke links auf mindestens zwei Bilder.</p>';
    return;
  }
  root.innerHTML = v17State.montageScenes.map((sc, idx) => {
    const m = media.find(x => x.id === sc.media_id);
    return `<div class="v17-scene-row"><img data-tl-thumb="${esc(sc.media_id)}" alt="Szene ${idx + 1}">` +
      `<div class="v17-scene-fields"><strong>Szene ${idx + 1}: ${esc(m?.original_name || sc.media_id)}</strong>` +
      `<input type="text" maxlength="180" data-sc-text="${idx}" value="${esc(sc.text)}" placeholder="Optionaler Text auf dieser Szene">` +
      `<label style="margin:0;font-size:11.5px">Dauer (Sek.): <input type="number" min="2" max="12" step="0.5" style="width:84px;display:inline-block" data-sc-sec="${idx}" value="${sc.seconds}"></label></div>` +
      `<div class="v17-scene-controls">` +
      `<button type="button" class="outline" data-sc-up="${idx}" ${idx === 0 ? 'disabled' : ''}>↑</button>` +
      `<button type="button" class="outline" data-sc-dn="${idx}" ${idx === v17State.montageScenes.length - 1 ? 'disabled' : ''}>↓</button>` +
      `<button type="button" class="danger" data-sc-rm="${idx}">✕</button></div></div>`;
  }).join('');
  root.querySelectorAll('[data-tl-thumb]').forEach(img => loadImageInto(img, img.dataset.tlThumb));
  root.querySelectorAll('[data-sc-text]').forEach(el => el.addEventListener('input', () => { v17State.montageScenes[Number(el.dataset.scText)].text = el.value; }));
  root.querySelectorAll('[data-sc-sec]').forEach(el => el.addEventListener('change', () => { v17State.montageScenes[Number(el.dataset.scSec)].seconds = Math.max(2, Math.min(12, Number(el.value) || 4)); }));
  root.querySelectorAll('[data-sc-up]').forEach(b => b.addEventListener('click', () => { const i = Number(b.dataset.scUp); if (i > 0) { [v17State.montageScenes[i - 1], v17State.montageScenes[i]] = [v17State.montageScenes[i], v17State.montageScenes[i - 1]]; v17RenderMontageTimeline(); } }));
  root.querySelectorAll('[data-sc-dn]').forEach(b => b.addEventListener('click', () => { const i = Number(b.dataset.scDn); if (i < v17State.montageScenes.length - 1) { [v17State.montageScenes[i + 1], v17State.montageScenes[i]] = [v17State.montageScenes[i], v17State.montageScenes[i + 1]]; v17RenderMontageTimeline(); } }));
  root.querySelectorAll('[data-sc-rm]').forEach(b => b.addEventListener('click', () => { v17State.montageScenes.splice(Number(b.dataset.scRm), 1); v17RenderMontageTimeline(); }));
}

async function v17RenderMontage() {
  if (v17State.montageScenes.length < 2) { toast(tsMediaT("Bitte mindestens zwei Bilder in die Timeline legen.","Add at least two images to the timeline."), true); return; }
  const btn = $('v17MontageRender'), info = $('v17MontageInfo');
  if (btn) btn.disabled = true;
  if ($('v183MontageProgress')) { $('v183MontageProgress').hidden=false; $('v183MontageProgress').value=0; }
  if (info) info.textContent = '⏳ MP4 wird aus ' + v17State.montageScenes.length + ' Szenen gerendert …';
  try {
    const started = await json('/api/studio/slideshow', {
      scenes: v17State.montageScenes,
      aspect: $('v17MontageFormat')?.value || 'story',
      transition: $('v17MontageTransition')?.value || 'fade',
      color: $('v17MontageColor')?.value || 'natural',
    });
    const bar = $('v183MontageProgress');
    let res, failures=0;
    for (;;) {
      await new Promise(resolve => setTimeout(resolve, 1500));
      try { res = await api('/api/studio/slideshow/' + encodeURIComponent(started.job_id)); failures=0; }
      catch (err) {
        if (++failures >= 8 || !/^HTTP (502|503|504)$|Failed to fetch|Load failed|NetworkError|Keine Internetverbindung|Serverantwort nicht verfügbar/i.test(err.message)) throw err;
        if (info) info.textContent = 'Verbindung wird wiederhergestellt …';
        continue;
      }
      if (bar) bar.value = res.progress;
      if (info) info.textContent = res.progress + '% · ' + res.message;
      if (res.status === 'error') throw new Error(res.message);
      if (res.status === 'done') break;
    }
    await refresh();
    v17State.defaultVideo = res.id;
    chosen = res.id;
    if (info) info.textContent = '✓ ' + res.message + ' (' + res.duration + ' s)';
    toast(res.message);
  } catch (e) {
    if (info) info.textContent = '⚠ ' + e.message;
    toast(e.message, true);
  } finally {
    if (btn) btn.disabled = false;
  }
}

if ($('v17Due') && !$('v17Due').value) $('v17Due').value = v17DefaultDueValue();

const v17PrevNav = nav;
nav = function(id) {
  v17PrevNav(id);
  const titles = {
    dashboard: 'Übersicht',
    composer: 'Upload & Veröffentlichen',
    publish: 'Schnell-Publisher',
    mediaHub: 'Mediathek',
    drafts: 'Entwürfe',
    queue: 'Planung & Archiv',
    storykit: 'Storys zum Teilen',
    accounts: 'Konten & Plattformen',
    settings: 'Einstellungen',
    v17Montage: 'Kreativstudio · Bilder → Video',
  };
  if (titles[id]) $('pageTitle').textContent = titles[id];
  if (id === 'composer') { if (typeof v12RenderGallery === 'function') v12RenderGallery(); if (typeof renderTargets === 'function') renderTargets(); }
  if (id === 'publish') { v17RenderAssets(); v17RenderProviders(); v17RenderSelectedTargets(); if (typeof v2181DraftEnter === 'function') v2181DraftEnter(); }
  if (id !== 'mediaHub') { clearTimeout(v17HubSearchTimer); v2320ClosePreview(); }
  if (id === 'mediaHub') { v17RenderHub(); if (typeof v1723LoadStorage === 'function') v1723LoadStorage(); }
  if (id === 'drafts' && typeof v1723LoadDrafts === 'function') v1723LoadDrafts();
  if (id === 'queue') v17RenderWeek();
  if (id === 'storykit' && typeof v175Load === 'function') v175Load();
  if (id === 'v17Montage') { v17MontagePictures(); v17RenderMontageTimeline(); }
};

const v17PrevRefresh = refresh;
refresh = async function() {
  const res = await v17PrevRefresh();
  if (!v17State.defaultImage) v17State.defaultImage = media.find(m => m.mime?.startsWith('image/') && !m.missing)?.id || '';
  if (!v17State.defaultVideo) v17State.defaultVideo = media.find(m => m.mime === 'video/mp4' && !m.missing)?.id || '';
  v17RenderAssets();
  v17RenderProviders();
  v17RenderSelectedTargets();
  v17RenderHub();
  v17RenderWeek();
  return res;
};

// V23.04: consent belongs to the current content, not a previous edit.
function v2304InvalidateTikTokConsent(event) {
  const el = event.target;
  if (!el || el.id === 'v17TikTokConsent') return;
  if (el.closest('#v17TikTokBox, #v17SelectedTargets') || el.id === 'v17Caption') {
    const consent = $('v17TikTokConsent');
    if (consent) consent.checked = false;
  }
}
document.addEventListener('input', v2304InvalidateTikTokConsent, true);
document.addEventListener('change', v2304InvalidateTikTokConsent, true);
document.addEventListener('click', event => {
  if (event.target.closest?.('[data-tt-del], [data-tt-move], [data-tt-prep-png]')) {
    const consent = $('v17TikTokConsent');
    if (consent) consent.checked = false;
  }
}, true);

// V23.20: one private preview at a time; no automatic playback or publication.
let v2320PreviewRequest = null;
function v2320ClosePreview(){
  if(v2320PreviewRequest) v2320PreviewRequest.abort();
  v2320PreviewRequest=null;
  const dlg=$('v2320Preview'); if(!dlg)return;
  const body=$('v2320PreviewBody');
  for(const video of body.querySelectorAll('video')){video.pause();video.removeAttribute('src');video.load();}
  body.replaceChildren();
  if(dlg.open)dlg.close();
}
async function v2320OpenPreview(id){
  const item=media.find(m=>m.id===id&&!m.missing),dlg=$('v2320Preview');
  if(!item||!dlg||!auth)return;
  v2320ClosePreview();
  const session=auth, request=new AbortController();v2320PreviewRequest=request;
  const body=$('v2320PreviewBody');$('v2320PreviewTitle').textContent=item.original_name;
  dlg.showModal();
  const valid=()=>!request.signal.aborted&&auth===session&&dlg.open;
  try{
    if(item.mime==='video/mp4'){
      body.textContent=tsMediaT("Video wird geladen …","Loading video …");
      const url=await v9StreamURL(id,request.signal);if(!valid())return;
      const video=document.createElement('video');video.controls=true;video.playsInline=true;video.preload='metadata';
      video.addEventListener('error',()=>{if(valid())body.textContent=tsMediaT("Video konnte nicht geladen werden. Vorschau erneut öffnen.","Could not load the video. Reopen the preview.");});
      body.replaceChildren(video);video.src=url;
    }else{
      body.textContent=tsMediaT("Bild wird geladen …","Loading image …");
      const blob=await tsPreviewBlob(id,session);if(!valid())return;
      if(!blob)throw Error(tsMediaT("Bildvorschau nicht verfügbar.","Image preview unavailable."));
      const img=document.createElement('img');img.alt=item.original_name;
      const url=URL.createObjectURL(blob);const release=()=>URL.revokeObjectURL(url);
      request.signal.addEventListener('abort',release,{once:true});
      img.addEventListener('load',release,{once:true});img.addEventListener('error',()=>{release();if(valid())body.textContent=tsMediaT("Bildvorschau nicht verfügbar.","Image preview unavailable.");},{once:true});
      body.replaceChildren(img);img.src=url;
    }
  }catch(e){if(valid())body.textContent=tsMediaT("Vorschau nicht verfügbar. Bitte erneut versuchen.","Preview unavailable. Try again.");}
}
document.addEventListener('ts-media-session-reset',()=>{
  if($('v23YoutubeTitle'))$('v23YoutubeTitle').value='';
  clearTimeout(v17HubSearchTimer);v2320ClosePreview();$('v17HubAssets')?.replaceChildren();v17State.hubLimit=24;
  if($('v17HubSearch'))$('v17HubSearch').value='';
  if($('v17HubAvailability'))$('v17HubAvailability').value='all';
});
$('v2320Preview')?.addEventListener('cancel',e=>{e.preventDefault();v2320ClosePreview();});

// Refresh presentation only, without modifying selected media or publication jobs.
document.addEventListener('ts-language-change',()=>{v17ImportRender();v17RenderHub();});

function v17PrivacyLabels(){return {SELF_ONLY:tsMediaT('Nur ich (privat/Test)','Only me (private/test)'),PUBLIC_TO_EVERYONE:tsMediaT('Öffentlich','Public'),MUTUAL_FOLLOW_FRIENDS:tsMediaT('Freunde','Friends'),FOLLOWER_OF_CREATOR:tsMediaT('Follower','Followers')};}
function v17VisibilityLabel(value){return v17PrivacyLabels()[value]||({private:tsMediaT('Privat','Private'),public:tsMediaT('Öffentlich','Public'),unlisted:tsMediaT('Nicht gelistet','Unlisted')})[value]||value;}
document.addEventListener('ts-language-change',()=>{
 const select=$('v17TikTokPrivacy'); if(select){const labels=v17PrivacyLabels();for(const option of select.options){if(Object.hasOwn(labels,option.value))option.textContent=labels[option.value];else if(!option.value&&v17State.tiktokLoadedAccount)option.textContent=tsMediaT('– Bitte Sichtbarkeit aktiv auswählen –','– Select a privacy level –');}}
 if($('v17ProviderGrid'))v17RenderProviders();
 if($('v17DefaultImage')&&!v17State.defaultImage)$('v17DefaultImage').textContent=tsMediaT('Noch kein Bild','No image selected');
 if($('v17DefaultVideo')&&!v17State.defaultVideo)$('v17DefaultVideo').textContent=tsMediaT('Noch kein Video','No video selected');
 if($('v17SelectedCount'))$('v17SelectedCount').textContent=v17State.targets.length+tsMediaT(' ausgewählt',' selected');
 if($('v17SelectedTargets'))v17RenderSelectedTargets();
 if($('v17Week'))v17RenderWeek();
});

function v17FormatLabel(label){const labels={"◌ Foto-Story": "◌ Photo story", "▧ Foto-Beitrag": "▧ Photo post", "▶ Video-Reel": "▶ Video reel", "▶ Video-Story": "▶ Video story", "▧ Bild-Beitrag": "▧ Image post", "▶ 9:16 Video / Reel (MP4)": "▶ 9:16 video / reel (MP4)", "▶ 9:16 / Feed-Video (MP4)": "▶ 9:16 / feed video (MP4)", "▶ Video-Beitrag": "▶ Video post", "◌ Bild-Story": "◌ Image story", "▶ Video (MP4 / Entwurf)": "▶ Video (MP4 / draft)", "▧ Foto / Karussell (1–35 JPG)": "▧ Photo / carousel (1–35 JPGs)"};return tsMediaT(label,labels[label]||label);}
