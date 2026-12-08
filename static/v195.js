/* TimeSave Social V19.5 – Datenbank-/PostgreSQL-Status, 1-Klick 16:9->9:16 Reframing & TikTok-Stil Untertitel */
(function () {
  'use strict';

  const byId = (id) => document.getElementById(id);

  async function v195Api(url, opts) {
    if (typeof window.api === 'function') return window.api(url, opts);
    const res = await fetch(url, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || 'Anfrage fehlgeschlagen');
    return data;
  }

  function v195Toast(msg, isErr) {
    if (typeof window.toast === 'function') window.toast(msg, !!isErr);
  }

  async function pollV195Job(jobId, onProgress) {
    for (let i = 0; i < 600; i++) {
      await new Promise((r) => setTimeout(r, 1200));
      const data = await v195Api('/api/studio/slideshow/' + encodeURIComponent(jobId));
      if (onProgress) onProgress(data);
      if (data.status === 'done' || data.status === 'error') return data;
    }
    throw new Error('Zeitüberschreitung bei der Videoverarbeitung.');
  }

  function refreshAllMedia() {
    if (typeof window.refresh === 'function') {
      try { window.refresh(); } catch (_) {}
    } else if (typeof window.loadAll === 'function') {
      try { window.loadAll(); } catch (_) {}
    }
  }

  // ------------------------------------------------------------------
  // 1. Datenbank- & Speicher-Status (SQLite vs. PostgreSQL) in #mediaHub
  // ------------------------------------------------------------------
  async function initDbStatusCard() {
    const storageBox = document.querySelector('#mediaHub .v1723-storage');
    if (!storageBox || byId('v195DbStatusCard')) return;

    const card = document.createElement('div');
    card.id = 'v195DbStatusCard';
    card.className = 'v195-db-card';
    card.innerHTML = '<span>⏳ Prüfe Datenbank- &amp; Speicherstatus …</span>';
    storageBox.appendChild(card);

    try {
      const info = await v195Api('/api/v19/system/db-status');
      const dbBadge = info.is_postgres
        ? '<span class="v19-badge ok">✓ Datenbank: PostgreSQL aktiv</span>'
        : '<span class="v19-badge warn">ℹ Datenbank: SQLite (lokale Datei)</span>';
      const diskBadge = info.persistent_storage
        ? '<span class="v19-badge ok">✓ Render Disk: aktiv</span>'
        : '<span class="v19-badge warn">! Render Free: kein dauerhafter Disk-Speicher</span>';
      const keyBadge = info.encryption_key_set
        ? '<span class="v19-badge ok">✓ Fernet-Key gesetzt</span>'
        : '<span class="v19-badge warn">! Fernet-Key noch nicht fest gesetzt</span>';

      const keyHelper = info.suggested_fernet_key
        ? `<div class="v195-db-keybox">` +
          `<small>Vorschlag für <code>TIMESAVE_ENCRYPTION_KEY</code> (einmalig in Render → Environment kopieren):</small>` +
          `<code id="v195FernetCode">${info.suggested_fernet_key}</code>` +
          `<button type="button" class="outline tiny" id="v195CopyFernetBtn">📋 Key kopieren</button>` +
          `</div>`
        : '';

      card.innerHTML =
        `<div class="v195-db-row">${dbBadge}${diskBadge}${keyBadge}</div>` +
        `<small>Datenverzeichnis: <code>${info.data_dir || '/tmp/timesave'}</code> · ` +
        (info.is_postgres
          ? 'Deine Konten, Vorlagen und Pläne werden dauerhaft in PostgreSQL gespeichert.'
          : 'Tipp: Sobald du in Render → Environment <code>DATABASE_URL</code> (z. B. Neon/Supabase/Render Postgres) und <code>TIMESAVE_ENCRYPTION_KEY</code> hinterlegst, schaltet TimeSave Social beim Neustart automatisch auf PostgreSQL um.') +
        `</small>` +
        keyHelper;

      byId('v195CopyFernetBtn')?.addEventListener('click', async () => {
        try {
          await navigator.clipboard.writeText(info.suggested_fernet_key);
          v195Toast('TIMESAVE_ENCRYPTION_KEY in die Zwischenablage kopiert!');
        } catch (_) {
          v195Toast('Bitte den Schlüssel manuell markieren und kopieren.', true);
        }
      });
    } catch (_) {
      card.innerHTML = '<small>Datenbankstatus wird nach dem Login angezeigt.</small>';
    }
  }

  // ------------------------------------------------------------------
  // 2. Video-Studio V19.5: 1-Klick 16:9 -> 9:16 Reframing + TikTok-Untertitel
  // ------------------------------------------------------------------
  let captionCues = [];
  let cueSource = "";
  function syncCueSource(){const key=auth+":"+(byId("v9VideoSource")?.value||"");if(key!==cueSource){cancelClipPreview();cueSource=key;captionCues=[];byId("v2161ClipList")?.replaceChildren();if(byId("v195CapInput"))byId("v195CapInput").value="";renderCaptionCueRows();}}
  function paintCaption(){const el=byId("v2160CaptionPreview"),vid=byId("v9PreviewVideo");if(!el||!vid)return;const t=vid.currentTime;const cue=captionCues.find(c=>t>=c.start&&t<c.end);el.hidden=!cue||cueSource!==auth+":"+(byId("v9VideoSource")?.value||"");el.textContent=cue?.text||"";el.style.bottom=byId("v195CapPos")?.value==="center"?"45%":byId("v195CapPos")?.value==="upper"?"auto":"15%";el.style.top=byId("v195CapPos")?.value==="upper"?"12%":"auto";el.style.color=byId("v195CapStyle")?.value==="tiktok_yellow"?"#ffe44c":"#fff";el.style.background=byId("v195CapStyle")?.value==="clean_box"?"#000b":"transparent";}

  // Local timing heuristic: no claim of semantic or viral-potential analysis.
  function suggestClips(cues, duration, target=30) {
    if (!Number.isFinite(duration) || duration < 1) return [];
    target = Math.max(10, Math.min(60, Number(target)||30));
    const valid = cues.filter(c => Number.isFinite(c.start) && Number.isFinite(c.end) && c.start >= 0 && c.end > c.start && c.start < duration && c.text?.trim()).sort((a,b)=>a.start-b.start);
    const result=[];
    let i=0;
    while(i<valid.length && result.length<20){
      const first=valid[i], start=first.start;
      let j=i, end=Math.min(duration,first.end), texts=[first.text];
      while(j+1<valid.length && valid[j+1].start-end<=3 && valid[j+1].end-start<=target+5){j++;end=Math.max(end,Math.min(duration,valid[j].end));texts.push(valid[j].text);}
      if(end-start>=1) result.push({start,end,text:texts.join(' ').slice(0,180)});
      i=j+1;
      while(i<valid.length && valid[i].start<end)i++;
    }
    return result;
  }
  // Rank complete subtitle groups locally. This is a transparent heuristic, not AI.
  function rankClips(cues,duration,target=30){
    if(!Number.isFinite(duration)||duration<1)return [];
    target=Math.max(10,Math.min(60,Number(target)||30));
    const rows=cues.filter(c=>Number.isFinite(c.start)&&Number.isFinite(c.end)&&c.start>=0&&c.end>c.start&&c.end<=duration+0.05&&typeof c.text==='string'&&c.text.trim()).sort((a,b)=>a.start-b.start).slice(0,250);
    const sentenceEnd=t=>/[.!?…][\s"»”')]*$/.test(t.trim());
    const candidates=[];
    for(let i=0;i<rows.length;i++){
      const first=rows[i], naturalStart=i===0||rows[i].start-rows[i-1].end>=0.65||sentenceEnd(rows[i-1].text);
      if(!naturalStart)continue;
      let end=first.start, words=[];
      for(let j=i;j<rows.length;j++){
        const row=rows[j];if(j>i&&row.start-end>3)break;
        if(row.end-first.start>target+5)break;
        end=Math.max(end,Math.min(duration,row.end));words.push(row.text.trim());
        const len=end-first.start;
        if(len<Math.min(6,target/2))continue;
        const closed=sentenceEnd(row.text)||j===rows.length-1||rows[j+1].start-end>=0.65;
        if(!closed)continue;
        const text=words.join(' '), count=text.split(/\s+/).length;
        const score=Math.round(100-45*Math.min(1,Math.abs(len-target)/target)+Math.min(12,count/4));
        const title=text.split(/(?<=[.!?…])\s+/)[0].split(/\s+/).slice(0,9).join(' ');
        candidates.push({start:first.start,end,text:text.slice(0,240),title:title.slice(0,100),score,reason:sentenceEnd(row.text)?'Satzzeichen am Ende':'Pause oder Ende der Untertitel'});
      }
    }
    const ranked=candidates.sort((a,b)=>b.score-a.score||a.start-b.start), result=[];
    for(const c of ranked){if(result.some(r=>Math.min(r.end,c.end)>Math.max(r.start,c.start)))continue;result.push(c);if(result.length>=12)break;}
    return result;
  }
  let previewStop=null;
  function cancelClipPreview(){if(previewStop){previewStop();previewStop=null;}}
  function showClipSuggestions(){
    cancelClipPreview();syncCueSource();
    const list=byId('v2161ClipList'),vid=byId('v9PreviewVideo');if(!list)return;
    list.replaceChildren();
    const clips=rankClips(captionCues,vid?.duration,byId('v2161ClipLength')?.value);
    if(!clips.length){list.textContent='Keine passenden zusammenhängenden Ausschnitte. Bitte Untertitel mit tatsächlichen Zeitangaben prüfen.';return;}
    const source=cueSource;
    for(const clip of clips){
      const card=document.createElement('article');card.className='v2162-clip-card';
      const title=document.createElement('strong');title.textContent=clip.title;
      const meta=document.createElement('small');meta.textContent=`${clip.start.toFixed(1)}–${clip.end.toFixed(1)} s · ${(clip.end-clip.start).toFixed(1)} s · ${clip.reason}`;
      const body=document.createElement('p');body.textContent=clip.text;
      const actions=document.createElement('div');actions.className='v2162-clip-actions';
      const preview=document.createElement('button');preview.type='button';preview.className='outline';preview.textContent='▶ Vorschau';
      preview.addEventListener('click',async()=>{
        syncCueSource();if(source!==cueSource)return;cancelClipPreview();
        vid.pause();vid.currentTime=clip.start;
        const stop=()=>{vid.removeEventListener('timeupdate',check);vid.removeEventListener('pause',stop);vid.removeEventListener('ended',stop);preview.textContent='▶ Vorschau';if(previewStop===stop)previewStop=null;};
        const check=()=>{if(vid.currentTime>=clip.end){vid.pause();stop();}};
        previewStop=stop;vid.addEventListener('timeupdate',check);vid.addEventListener('pause',stop);vid.addEventListener('ended',stop);preview.textContent='Vorschau läuft';
        try{await vid.play();}catch(e){stop();v195Toast('Vorschau konnte nicht gestartet werden.',true);}
      });
      const button=document.createElement('button');button.type='button';button.textContent='Übernehmen';
      button.addEventListener('click',()=>{
        syncCueSource();if(source!==cueSource)return;cancelClipPreview();
        const mode=document.querySelector('input[name="v177LengthMode"][value="trim"]');
        const start=byId('v9VideoTrim'),length=byId('v9VideoDuration');if(!mode||!start||!length)return;
        if(typeof v177State!=='undefined'&&v177State.layers.some(l=>l.title?.trim()||l.subtitle?.trim()||l.badge?.trim())&&!confirm('Vorhandene Texte behalten ihre Zeiten relativ zum Ausschnitt. Trotzdem ändern?'))return;
        mode.checked=true;start.value=String(clip.start);length.value=String(clip.end-clip.start);
        mode.dispatchEvent(new Event('change',{bubbles:true}));for(const el of [start,length])el.dispatchEvent(new Event('input',{bubbles:true}));
        vid.pause();vid.currentTime=clip.start;v195Toast('Ausschnitt übernommen. Normal speichern oder separat mit Untertiteln exportieren.');
      });actions.append(preview,button);card.append(title,meta,body,actions);list.append(card);
    }
  }

  function parseSrtOrScript(rawText, totalDuration) {
    const text = (rawText || '').trim();
    if (!text) return [];
    const timeRe = /(\d+):(\d+):(\d+)[,.](\d+)\s*-->\s*(\d+):(\d+):(\d+)[,.](\d+)/;
    if (timeRe.test(text)) {
      const blocks = text.split(/\r?\n\r?\n/);
      const parsed = [];
      for (const blk of blocks) {
        const m = blk.match(timeRe);
        if (!m) continue;
        const st = +m[1] * 3600 + +m[2] * 60 + +m[3] + +m[4].padEnd(3, '0').slice(0, 3) / 1000;
        const en = +m[5] * 3600 + +m[6] * 60 + +m[7] + +m[8].padEnd(3, '0').slice(0, 3) / 1000;
        const body = blk
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter((l) => l && !/^\d+$/.test(l) && !l.includes('-->'))
          .join(' ');
        if (body) parsed.push({ start: Number(st.toFixed(2)), end: Number(Math.max(st + 0.25, en).toFixed(2)), text: body.slice(0, 220) });
      }
      if (parsed.length) return parsed.slice(0, 250);
    }

    // Plain text -> punchy 4-word TikTok chunks evenly distributed across duration
    const words = text.replace(/\s+/g, ' ').split(' ').filter(Boolean);
    const chunks = [];
    for (let i = 0; i < words.length; i += 4) {
      chunks.push(words.slice(i, i + 4).join(' '));
    }
    const dur = Math.max(2, Number(totalDuration) || Math.max(chunks.length * 1.6, 8));
    const step = dur / Math.max(1, chunks.length);
    return chunks.slice(0, 250).map((chunk, idx) => ({
      start: Number((idx * step).toFixed(2)),
      end: Number(Math.min(dur, (idx + 1) * step - 0.04).toFixed(2)),
      text: chunk,
    }));
  }

  function renderCaptionCueRows() {
    paintCaption();
    byId("v2161ClipList")?.replaceChildren();
    const list = byId('v195CueList');
    if (!list) return;
    if (!captionCues.length) {
      list.innerHTML = '<small style="opacity:.75;">Noch keine Untertitel-Zeilen. Füge oben Text/SRT ein oder starte die Spracherkennung.</small>';
      return;
    }
    list.innerHTML = '';
    captionCues.forEach((cue, idx) => {
      const row = document.createElement('div');
      row.className = 'v195-cue-row';

      const stIn = document.createElement('input');
      stIn.type = 'number';
      stIn.step = '0.1';
      stIn.min = '0';
      stIn.value = cue.start;
      stIn.title = 'Start (Sek.)';
      stIn.addEventListener('change', () => { captionCues[idx].start = Math.max(0, parseFloat(stIn.value) || 0);byId("v2161ClipList")?.replaceChildren();paintCaption(); });

      const enIn = document.createElement('input');
      enIn.type = 'number';
      enIn.step = '0.1';
      enIn.min = '0.2';
      enIn.value = cue.end;
      enIn.title = 'Ende (Sek.)';
      enIn.addEventListener('change', () => { captionCues[idx].end = Math.max(captionCues[idx].start + 0.15, parseFloat(enIn.value) || 0.5);byId("v2161ClipList")?.replaceChildren();paintCaption(); });

      const txIn = document.createElement('input');
      txIn.type = 'text';
      txIn.maxLength = 220;
      txIn.value = cue.text;
      txIn.addEventListener('input', () => { captionCues[idx].text = txIn.value;byId('v2161ClipList')?.replaceChildren();paintCaption(); });

      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'outline';
      delBtn.textContent = '✕';
      delBtn.addEventListener('click', () => {
        captionCues.splice(idx, 1);
        renderCaptionCueRows();
      });

      row.append(stIn, enIn, txIn, delBtn);
      list.appendChild(row);
    });
  }

  function initVideoStudioV195() {
    const controls = byId('v1725VideoControls');
    if (!controls || byId('v195ReframeCard')) return;

    const container = document.createElement('div');
    container.id = 'v195VideoToolsWrap';
    container.innerHTML = `
      <div class="v19-card" id="v195ReframeCard">
        <h3>📱 1-Klick-Formatwechsel: 16:9 → 9:16 Hochformat (V19.5)</h3>
        <p class="v19-sub">Wandelt Querformat-Videos mit einem Klick perfekt für TikTok, Reels &amp; WhatsApp-Status um – als neues MP4 in deiner Mediathek.</p>
        <div class="v19-grid">
          <label>Zuschnitt-Modus
            <select id="v195ReframeMode">
              <option value="blur" selected>Unscharfer Hintergrund (komplettes Bild bleibt sichtbar)</option>
              <option value="crop_center">Vollbild Fokus-Zuschnitt (Mitte)</option>
              <option value="crop_left">Vollbild Fokus-Zuschnitt (Links)</option>
              <option value="crop_right">Vollbild Fokus-Zuschnitt (Rechts)</option>
            </select>
          </label>
        </div>
        <div class="v19-row">
          <button type="button" id="v195ReframeBtn">📱 Gewähltes Video in 9:16 umwandeln</button>
        </div>
        <div class="v19-progress-wrap" id="v195ReframeProgWrap" hidden>
          <div class="v19-progress-bar"><div class="v19-progress-fill" id="v195ReframeBar"></div></div>
          <div class="v19-status-text" id="v195ReframeStatus"></div>
        </div>
      </div>

      <div class="v19-card" id="v195CaptionsCard">
        <h3>Automatische Untertitel</h3>
        <p class="v19-sub">Sprache erkennen (optionale kostenpflichtige OpenAI-API) oder eigenen Text/SRT einsetzen. Export erstellt eine neue Datei aus dem Originalvideo; andere Studioeffekte werden dabei nicht übernommen.</p>
        <div class="v19-grid">
          <label>Untertitel-Stil
            <select id="v195CapStyle">
              <option value="tiktok_yellow">TikTok Gelb (fett + schwarze Kontur)</option>
              <option value="tiktok_white" selected>TikTok Weiß (fett + schwarze Kontur)</option>
              <option value="clean_box">Clean Box (Weiß auf dunkler Box)</option>
            </select>
          </label>
          <label>Position (Safe-Zone)
            <select id="v195CapPos">
              <option value="safe_lower" selected>Unten im sicheren Bereich (über TikTok-Caption)</option>
              <option value="center">Mittig im Bild</option>
              <option value="upper">Oben im sicheren Bereich</option>
            </select>
          </label>
        </div>
        <label style="display:block;font-size:12.5px;font-weight:600;margin-bottom:6px;">
          Gesprochenen Text oder SRT-Untertitel einfügen
          <textarea id="v195CapInput" rows="3" style="width:100%;margin-top:4px;" placeholder="Hier deinen gesprochenen Text oder SRT einfügen …"></textarea>
        </label>
        <div class="v19-row" style="margin-bottom:8px;">
          <button type="button" class="outline" id="v195AutoSplitBtn">Text zeitlich verteilen</button>
          <button type="button" class="outline" id="v195WhisperBtn">Sprache erkennen</button>
          <button type="button" class="outline" id="v195AddCueBtn">+ Zeile</button>
        </div>
        <div id="v195CueList" class="v195-cue-list"></div>
        <details><summary>Videoausschnitte vorschlagen</summary><p class="v19-sub">Bevorzugt natürliche Satzenden, Pausen und die gewünschte Länge. Titel sind Textanfänge, keine KI-Zusammenfassung. Zeitlich geschätzte Untertitel können ungenaue Schnitte ergeben.</p><label>Ungefähre Cliplänge<select id="v2161ClipLength"><option value="15">15 Sekunden</option><option value="30" selected>30 Sekunden</option><option value="60">60 Sekunden</option></select></label><button type="button" class="outline" id="v2161Suggest">Ausschnitte finden</button><div id="v2161ClipList" aria-live="polite"></div></details>
        <div class="v19-row">
          <button type="button" id="v195BurnCapBtn">Video mit Untertiteln speichern (Original oder Ausschnitt)</button>
        </div>
        <div class="v19-progress-wrap" id="v195CapProgWrap" hidden>
          <div class="v19-progress-bar"><div class="v19-progress-fill" id="v195CapBar"></div></div>
          <div class="v19-status-text" id="v195CapStatus"></div>
        </div>
      </div>
    `;
    controls.appendChild(container);
    const preview=document.createElement('div');preview.id='v2160CaptionPreview';preview.hidden=true;byId('v9PreviewFrame')?.append(preview);
    const video=byId('v9PreviewVideo');for(const event of ['timeupdate','seeked','loadedmetadata'])video?.addEventListener(event,()=>{syncCueSource();paintCaption();});
    byId('v9VideoSource')?.addEventListener('change',syncCueSource);
    for(const id of ['v195CapStyle','v195CapPos'])byId(id)?.addEventListener('change',paintCaption);
    syncCueSource();
    renderCaptionCueRows();
    byId("v2161Suggest")?.addEventListener("click",showClipSuggestions);

    // 1-Click 16:9 -> 9:16 Reframe
    byId('v195ReframeBtn')?.addEventListener('click', async () => {
      const mediaId = byId('v9VideoSource')?.value;
      if (!mediaId) {
        v195Toast('Bitte oben zuerst ein MP4-Video im Video-Studio auswählen.', true);
        return;
      }
      const btn = byId('v195ReframeBtn');
      const wrap = byId('v195ReframeProgWrap');
      const bar = byId('v195ReframeBar');
      const st = byId('v195ReframeStatus');
      btn.disabled = true;
      wrap.hidden = false;
      bar.style.width = '10%';
      st.textContent = '9:16-Formatwechsel wird gestartet …';
      try {
        const start = await v195Api('/api/v19/video/reframe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ media_id: mediaId, mode: byId('v195ReframeMode')?.value || 'blur' }),
        });
        const done = await pollV195Job(start.job_id, (d) => {
          bar.style.width = (d.progress || 20) + '%';
          st.textContent = d.message || 'Konvertierung läuft …';
        });
        if (done.status === 'done') {
          bar.style.width = '100%';
          st.textContent = '✓ ' + done.message;
          refreshAllMedia();
        } else {
          st.textContent = '⚠ ' + (done.message || 'Konvertierung fehlgeschlagen.');
        }
      } catch (err) {
        st.textContent = '⚠ ' + (err.message || 'Fehler beim Formatwechsel.');
      } finally {
        btn.disabled = false;
      }
    });

    // Auto-split text/SRT into timed TikTok cues
    byId('v195AutoSplitBtn')?.addEventListener('click', () => {
      const raw = byId('v195CapInput')?.value || '';
      const vid = byId('v9PreviewVideo');
      const dur = (vid && isFinite(vid.duration) && vid.duration > 0) ? vid.duration : 15;
      const parsed = parseSrtOrScript(raw, dur);
      if (!parsed.length) {
        v195Toast('Bitte zuerst Text oder SRT oben in das Feld einfügen.', true);
        return;
      }
      syncCueSource();captionCues = parsed.slice(0,250);
      renderCaptionCueRows();
      v195Toast(parsed.length + ' TikTok-Untertitelzeilen erstellt.');
    });

    byId('v195AddCueBtn')?.addEventListener('click', () => {
      syncCueSource();if(captionCues.length>=250){v195Toast('Maximal 250 Untertitel pro Export.',true);return;}
      const lastEnd = captionCues.length ? captionCues[captionCues.length - 1].end : 0;
      captionCues.push({ start: Number(lastEnd.toFixed(1)), end: Number((lastEnd + 2.0).toFixed(1)), text: 'Neuer Untertitel' });
      renderCaptionCueRows();
    });

    // Optional Whisper API transcription
    byId('v195WhisperBtn')?.addEventListener('click', async () => {
      const mediaId = byId('v9VideoSource')?.value;
      if (!mediaId) {
        v195Toast('Bitte oben zuerst ein MP4-Video auswählen.', true);
        return;
      }
      syncCueSource();const requestSource=cueSource;
      if(!confirm('Die Tonspur wird zur Spracherkennung an OpenAI gesendet. Dabei können API-Kosten entstehen. Fortfahren?'))return;
      const btn = byId('v195WhisperBtn');
      btn.disabled = true;
      const oldTxt = btn.textContent;
      btn.textContent = '⏳ Transkribiere …';
      try {
        const res = await v195Api('/api/v19/video/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ media_id: mediaId, language: 'de' }),
        });
        syncCueSource();if(requestSource!==cueSource)return;
        captionCues = res.cues || [];
        renderCaptionCueRows();
        v195Toast(captionCues.length + ' Untertitelzeilen automatisch erkannt!');
      } catch (err) {
        v195Toast(err.message || 'Transkription nicht verfügbar.', true);
      } finally {
        btn.disabled = false;
        btn.textContent = oldTxt;
      }
    });

    // Burn captions into MP4
    byId('v195BurnCapBtn')?.addEventListener('click', async () => {
      const mediaId = byId('v9VideoSource')?.value;
      if (!mediaId) {
        v195Toast('Bitte oben zuerst ein MP4-Video im Video-Studio auswählen.', true);
        return;
      }
      syncCueSource();
      const validCues = captionCues.filter((c) => (c.text || '').trim().length > 0);
      if (!validCues.length) {
        v195Toast('Bitte zuerst Untertitel-Zeilen erzeugen oder hinzufügen.', true);
        return;
      }
      const trim=document.querySelector('input[name="v177LengthMode"][value="trim"]')?.checked;
      const startSeconds=Number(byId('v9VideoTrim')?.value), seconds=Number(byId('v9VideoDuration')?.value);
      if(trim&&(!Number.isFinite(startSeconds)||startSeconds<0||!Number.isFinite(seconds)||seconds<1)){v195Toast('Ungültiger Ausschnitt.',true);return;}
      if(!confirm('Separater Untertitel-Export: '+(trim?'gewählter Ausschnitt':'Originalvideo')+'. Weitere Studioeffekte werden nicht übernommen. Fortfahren?'))return;
      const btn = byId('v195BurnCapBtn');
      const wrap = byId('v195CapProgWrap');
      const bar = byId('v195CapBar');
      const st = byId('v195CapStatus');
      btn.disabled = true;
      wrap.hidden = false;
      bar.style.width = '10%';
      st.textContent = 'Untertitel werden eingebrannt …';
      try {
        const start = await v195Api('/api/v19/video/burn-captions', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            media_id: mediaId,
            style: byId('v195CapStyle')?.value || 'tiktok_yellow',
            position: byId('v195CapPos')?.value || 'safe_lower',
            cues: validCues,
            ...(trim?{clip_start:startSeconds,clip_seconds:seconds}:{}),
          }),
        });
        const done = await pollV195Job(start.job_id, (d) => {
          bar.style.width = (d.progress || 25) + '%';
          st.textContent = d.message || 'Untertitel-Rendering läuft …';
        });
        if (done.status === 'done') {
          bar.style.width = '100%';
          st.textContent = '✓ ' + done.message;
          refreshAllMedia();
        } else {
          st.textContent = '⚠ ' + (done.message || 'Untertitel-Export fehlgeschlagen.');
        }
      } catch (err) {
        st.textContent = '⚠ ' + (err.message || 'Fehler beim Einbrennen.');
      } finally {
        btn.disabled = false;
      }
    });
  }

  function bootV195() {
    initVideoStudioV195();
    setTimeout(initDbStatusCard, 900);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootV195);
  } else {
    bootV195();
  }
})();
