'use strict';
// Original module: v19.js
/* TimeSave Social V19.0 Frontend Enhancements
 * - TikTok / Reels Safe-Zone UI Overlay & 3-Second Hook Check
 * - Video Studio Brand-Presets (save / apply / delete)
 * - Auto-Jump-Cut Silence Removal (FFmpeg silencedetect)
 * - WhatsApp Status Video-Optimierer + Auto-Splitter (30/60s) + QR & Web Share
 */
(function () {
  'use strict';

  const byId = (id) => document.getElementById(id);

  function v19RenderReachError(box, message) {
    const row = document.createElement('div');
    row.className = 'v19-reach-row fail';
    const label = document.createElement('strong');
    label.textContent = '✗ Fehler:';
    const detail = document.createElement('span');
    detail.textContent = ' ' + (message || 'Prüfung fehlgeschlagen');
    row.append(label, detail);
    box.replaceChildren(row);
  }

  async function v19Api(url, opts) {
    if (typeof window.api === 'function') {
      return window.api(url, opts);
    }
    const res = await fetch(url, opts);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.detail || 'Anfrage fehlgeschlagen');
    return data;
  }

  function v19Notify(msg, isError) {
    if (typeof window.toast === 'function') {
      window.toast(msg, !!isError);
      return;
    }
    const box = byId('v19ToastFallback');
    if (box) {
      box.textContent = msg;
      box.dataset.tone = isError ? 'error' : 'normal';
    }
  }

  async function pollV19Job(jobId, onProgress) {
    const session = auth;
    let failures = 0;
    for (let i = 0; i < 600; i++) {
      await new Promise((r) => setTimeout(r, 1200));
      if (auth !== session) throw new Error('Die Anmeldung hat sich geändert.');
      let data;
      try {
        data = await v19Api('/api/studio/slideshow/' + encodeURIComponent(jobId));
        failures = 0;
      } catch (err) {
        if (auth !== session || !/HTTP (502|503|504|429)$|Failed to fetch|Load failed|NetworkError|Keine Internetverbindung|Serverantwort nicht verfügbar/i.test(String(err?.message || ''))) throw err;
        if (++failures >= 8) throw new Error('Exportstatus nicht erreichbar. Bitte Mediathek prüfen, bevor du erneut exportierst.');
        await new Promise(r => setTimeout(r, Math.min(10000, 500 * 2 ** failures)));
        continue;
      }
      if (auth !== session) throw new Error('Die Anmeldung hat sich geändert.');
      if (onProgress) onProgress(data);
      if (data.status === 'done' || data.status === 'error') {
        return data;
      }
    }
    throw new Error('Zeitüberschreitung beim Warten auf die Videoverarbeitung.');
  }

  function refreshMediaLists() {
    if (typeof window.loadAll === 'function') {
      try { window.loadAll(); } catch (_) {}
    }
    setTimeout(populateWhatsAppVideoSelect, 700);
  }

  // ------------------------------------------------------------------
  // 1. TikTok / Reels Safe-Zone Overlay + 3-Sekunden-Hook-Check
  // ------------------------------------------------------------------
  function initTikTokSafeZoneAndHook() {
    const frame = byId('v9PreviewFrame');
    if (!frame || byId('v19TikTokSafeOverlay')) return;

    const overlay = document.createElement('div');
    overlay.id = 'v19TikTokSafeOverlay';
    overlay.className = 'v19-tiktok-safe';
    overlay.hidden = true;
    overlay.innerHTML =
      '<div class="v19-tt-top">TikTok / Reels Kopfzeile</div>' +
      '<div class="v19-tt-safebox"></div>' +
      '<div class="v19-tt-right" aria-hidden="true"><span>●</span><span>♥</span><span>💬</span><span>🔖</span><span>↗</span></div>' +
      '<div class="v19-tt-bottom">Caption, Benutzername &amp; Sound-Leiste</div>';
    frame.appendChild(overlay);

    const safeToggleContainer = document.querySelector('.v1712-safe-toggle');
    if (safeToggleContainer && !byId('v19TikTokSafeToggle')) {
      const row = document.createElement('div');
      row.className = 'v19-safe-row';
      row.innerHTML =
        '<label><input type="checkbox" id="v19TikTokSafeToggle"/> TikTok / Reels UI-Safe-Zone anzeigen (Buttons &amp; Caption)</label>';
      safeToggleContainer.appendChild(row);

      const cb = byId('v19TikTokSafeToggle');
      cb.addEventListener('change', () => {
        overlay.hidden = !cb.checked;
      });

      const hookStrip = document.createElement('div');
      hookStrip.id = 'v19HookCheck';
      hookStrip.className = 'v19-hook-strip';
      safeToggleContainer.insertAdjacentElement('afterend', hookStrip);
    }

    function updateHookCheck() {
      const strip = byId('v19HookCheck');
      if (!strip) return;
      const fmt = byId('v9VideoFormat')?.value || 'story';
      const title = (byId('v9VideoTitle')?.value || '').trim();
      const subtitle = (byId('v9VideoSubtitle')?.value || '').trim();
      const durVal = parseFloat(byId('v9VideoDuration')?.value || '0') || 0;
      const vidEl = byId('v9PreviewVideo');
      const actualDur = durVal || (vidEl && isFinite(vidEl.duration) ? vidEl.duration : 0);

      const isPortrait = fmt === 'story';
      const hasHook = title.length >= 2 || subtitle.length >= 2;
      const goodLen = actualDur > 0 && actualDur <= 60;

      strip.innerHTML =
        '<span class="v19-hook-title">⚡ 3-Sek.-Hook-Check:</span>' +
        `<span class="v19-badge ${isPortrait ? 'ok' : 'warn'}">${isPortrait ? '✓' : '!'} Format: ${isPortrait ? '9:16 optimal' : fmt + ' (für TikTok/Status 9:16 empfohlen)'}</span>` +
        `<span class="v19-badge ${hasHook ? 'ok' : 'warn'}">${hasHook ? '✓' : '!'} ${hasHook ? 'Hook-Text gesetzt' : 'Kein Hook-Text für den Einstieg'}</span>` +
        `<span class="v19-badge ${goodLen || !actualDur ? 'ok' : 'warn'}">${!actualDur ? 'ℹ Länge noch offen' : (goodLen ? '✓ ' + Math.round(actualDur) + ' Sek. (Sweetspot)' : '! ' + Math.round(actualDur) + ' Sek. (ggf. straffen oder für Status teilen)')}</span>`;
    }

    ['v9VideoFormat', 'v9VideoTitle', 'v9VideoSubtitle', 'v9VideoDuration', 'v9VideoSource'].forEach((id) => {
      const el = byId(id);
      if (el) {
        el.addEventListener('input', updateHookCheck);
        el.addEventListener('change', updateHookCheck);
      }
    });
    const vidEl = byId('v9PreviewVideo');
    if (vidEl) vidEl.addEventListener('loadedmetadata', updateHookCheck);
    updateHookCheck();
  }

  // ------------------------------------------------------------------
  // 2. Studio Brand-Presets + Auto-Jump-Cut Stille-Entfernung
  // ------------------------------------------------------------------
  function initStudioV19Tools() {
    const controls = byId('v1725VideoControls');
    if (!controls || byId('v19StudioToolsWrap')) return;

    const wrap = document.createElement('div');
    wrap.id = 'v19StudioToolsWrap';
    wrap.innerHTML = `
      <div class="v19-card" id="v19PresetsCard">
        <h3>🎨 Brand-Vorlagen (V19)</h3>
        <p class="v19-sub">Speichere deine aktuellen Studio-Einstellungen (Format, Filter, Textfarbe, Position, Badge) und lade sie mit einem Klick.</p>
        <div class="v19-row">
          <input type="text" id="v19PresetName" maxlength="60" placeholder="z. B. TikTok Hook Gold" style="flex:1;min-width:160px;"/>
          <button type="button" id="v19SavePresetBtn">Vorlage speichern</button>
        </div>
        <div id="v19PresetList" class="v19-preset-list"></div>
      </div>

      <div class="v19-card" id="v19SilenceCard">
        <h3>✂️ Auto-Jump-Cuts: Stille entfernen (V19)</h3>
        <p class="v19-sub">Erkennt Sprechpausen automatisch über die Tonspur und erstellt ein flotteres MP4 in deiner Mediathek – ideal für höhere Watchtime auf TikTok.</p>
        <div class="v19-grid">
          <label>Schwellenwert (dB)
            <select id="v19NoiseDb">
              <option value="-35">−35 dB (sehr sensibel / ruhiger Raum)</option>
              <option value="-32" selected>−32 dB (Standard)</option>
              <option value="-28">−28 dB (etwas Hintergrundgeräusch)</option>
              <option value="-24">−24 dB (aggressiv)</option>
            </select>
          </label>
          <label>Mindestpause (Sek.)
            <select id="v19MinSilence">
              <option value="0.4">0,4 Sek. (sehr schnell)</option>
              <option value="0.6" selected>0,6 Sek. (Standard)</option>
              <option value="0.9">0,9 Sek. (entspannt)</option>
              <option value="1.2">1,2 Sek. (nur lange Pausen)</option>
            </select>
          </label>
        </div>
        <div class="v19-row">
          <button type="button" id="v19SilenceBtn">✂️ Sprechpausen aus gewähltem Video entfernen</button>
        </div>
        <div class="v19-progress-wrap" id="v19SilenceProgressWrap" hidden>
          <div class="v19-progress-bar"><div class="v19-progress-fill" id="v19SilenceBar"></div></div>
          <div class="v19-status-text" id="v19SilenceStatus"></div>
        </div>
      </div>
    `;
    controls.appendChild(wrap);

    // Presets logic
    async function loadPresets() {
      const list = byId('v19PresetList');
      if (!list) return;
      try {
        const res = await v19Api('/api/v19/studio/presets');
        const items = res.presets || [];
        if (!items.length) {
          list.innerHTML = '<small style="opacity:.75;">Noch keine Vorlagen gespeichert.</small>';
          return;
        }
        list.innerHTML = '';
        items.forEach((p) => {
          const chip = document.createElement('span');
          chip.className = 'v19-preset-chip';
          const label = document.createElement('strong');
          label.textContent = p.name;
          const applyBtn = document.createElement('button');
          applyBtn.type = 'button';
          applyBtn.className = 'outline';
          applyBtn.textContent = 'Anwenden';
          applyBtn.addEventListener('click', () => applyPreset(p));
          const delBtn = document.createElement('button');
          delBtn.type = 'button';
          delBtn.className = 'outline';
          delBtn.textContent = '✕';
          delBtn.title = 'Vorlage löschen';
          delBtn.addEventListener('click', async () => {
            await v19Api('/api/v19/studio/presets/' + encodeURIComponent(p.id), { method: 'DELETE' });
            loadPresets();
          });
          chip.append(label, applyBtn, delBtn);
          list.appendChild(chip);
        });
      } catch (_) {
        list.innerHTML = '';
      }
    }

    function applyPreset(p) {
      const setVal = (id, val) => {
        const el = byId(id);
        if (!el || val === undefined || val === null) return;
        if (el.type === 'checkbox') el.checked = !!val;
        else el.value = String(val);
        el.dispatchEvent(new Event('change', { bubbles: true }));
        el.dispatchEvent(new Event('input', { bubbles: true }));
      };
      setVal('v9VideoFormat', p.format);
      setVal('v9VideoFilter', p.filter);
      setVal('v9VideoColor', p.title_color);
      setVal('v9VideoPosition', p.position);
      setVal('v9VideoBadge', p.badge);
      setVal('v9VideoMotion', p.motion);
      setVal('v9VideoFade', p.fade);
      v19Notify('Vorlage „' + p.name + '“ angewendet.');
    }

    byId('v19SavePresetBtn')?.addEventListener('click', async () => {
      const nameEl = byId('v19PresetName');
      const name = (nameEl?.value || '').trim();
      if (!name) {
        v19Notify('Bitte zuerst einen Namen für die Vorlage eingeben.', true);
        return;
      }
      const payload = {
        name,
        format: byId('v9VideoFormat')?.value || 'story',
        filter: byId('v9VideoFilter')?.value || 'normal',
        background_mode: 'cover',
        background_color: '#221828',
        title_color: byId('v9VideoColor')?.value || '#ffffff',
        position: byId('v9VideoPosition')?.value || 'center',
        badge: byId('v9VideoBadge')?.value || '',
        motion: byId('v9VideoMotion')?.value || 'static',
        fade: !!byId('v9VideoFade')?.checked,
      };
      try {
        await v19Api('/api/v19/studio/presets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
        if (nameEl) nameEl.value = '';
        await loadPresets();
        v19Notify('Studio-Vorlage gespeichert.');
      } catch (err) {
        v19Notify(err.message || 'Vorlage konnte nicht gespeichert werden.', true);
      }
    });

    // Silence removal logic
    byId('v19SilenceBtn')?.addEventListener('click', async () => {
      const mediaId = byId('v9VideoSource')?.value;
      if (!mediaId) {
        v19Notify('Bitte oben zuerst ein MP4-Video im Video-Studio auswählen.', true);
        return;
      }
      if(!confirm("Leise Abschnitte werden automatisch entfernt. Es entsteht eine neue Datei aus dem Originalvideo, ohne andere Studioeffekte. Fortfahren?"))return;
      const btn = byId('v19SilenceBtn');
      const pWrap = byId('v19SilenceProgressWrap');
      const bar = byId('v19SilenceBar');
      const st = byId('v19SilenceStatus');
      btn.disabled = true;
      pWrap.hidden = false;
      bar.style.width = '5%';
      st.textContent = 'Stille-Erkennung wird gestartet …';
      try {
        const start = await v19Api('/api/v19/video/remove-silence', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            media_id: mediaId,
            noise_db: parseInt(byId('v19NoiseDb')?.value || '-32', 10),
            min_silence: parseFloat(byId('v19MinSilence')?.value || '0.6'),
            padding: 0.12,
          }),
        });
        const done = await pollV19Job(start.job_id, (d) => {
          bar.style.width = (d.progress || 10) + '%';
          st.textContent = d.message || 'Verarbeitung läuft …';
        });
        if (done.status === 'done') {
          bar.style.width = '100%';
          st.textContent = '✓ ' + done.message;
          refreshMediaLists();
        } else {
          st.textContent = '⚠ ' + (done.message || 'Stille-Entfernung fehlgeschlagen.');
        }
      } catch (err) {
        st.textContent = '⚠ ' + (err.message || 'Fehler bei der Stille-Entfernung.');
      } finally {
        btn.disabled = false;
      }
    });

    loadPresets();
  }

  // ------------------------------------------------------------------
  // 3. WhatsApp Status Video-Optimierer & Auto-Splitter (ohne Business API)
  // ------------------------------------------------------------------
  async function populateWhatsAppVideoSelect() {
    const sel = byId('v19WaMediaSelect');
    if (!sel) return;
    try {
      const res = await v19Api('/api/media');
      const items = (res.items || res || []).filter((m) => m.mime === 'video/mp4');
      const prev = sel.value;
      sel.innerHTML = '';
      if (!items.length) {
        sel.innerHTML = '<option value="">Noch keine MP4-Videos in der Mediathek</option>';
        return;
      }
      items.forEach((m) => {
        const opt = document.createElement('option');
        opt.value = m.id;
        opt.textContent = m.original_name || m.filename || m.id;
        sel.appendChild(opt);
      });
      if (prev && items.some((m) => m.id === prev)) sel.value = prev;
    } catch (_) {}
  }

  function initWhatsAppV19Optimizer() {
    const waSection = byId('whatsapp');
    if (!waSection || byId('v19WaOptimizerCard')) return;

    const card = document.createElement('div');
    card.id = 'v19WaOptimizerCard';
    card.className = 'card v19-card';
    card.innerHTML = `
      <span class="section-kicker">WHATSAPP STATUS · ANTI-KOMPRIMIERUNG &amp; AUTO-SPLITTER (V19)</span>
      <h3>💚 Videos knackscharf für WhatsApp vorbereiten</h3>
      <p class="v19-sub">WhatsApp rechnet große Videos stark herunter. Dieses Preset exportiert 720p H.264/AAC unter 15 MB pro Clip und teilt lange Videos auf Wunsch automatisch in 30- oder 60-Sekunden-Status-Teile.</p>
      <div class="v19-grid">
        <label>MP4-Video aus deiner Mediathek
          <select id="v19WaMediaSelect"><option value="">Wird geladen …</option></select>
        </label>
        <label>Status-Auto-Splitter
          <select id="v19WaSplit">
            <option value="0">Nicht teilen (einzelnes Video)</option>
            <option value="30" selected>Automatisch in 30-Sek.-Clips teilen (Status)</option>
            <option value="60">Automatisch in 60-Sek.-Clips teilen (Status)</option>
          </select>
        </label>
        <label>Qualitätsprofil
          <select id="v19WaQuality">
            <option value="balanced" selected>Ausgewogen (720p, scharf, ≤ 14,5 MB)</option>
            <option value="compact">Kompakt (schneller mobiler Upload)</option>
          </select>
        </label>
      </div>
      <div class="v19-row">
        <button type="button" id="v19WaRunBtn">⚡ Für WhatsApp optimieren</button>
        <button type="button" class="outline" id="v19WaRefreshBtn">↻ Videoliste aktualisieren</button>
      </div>
      <div class="v19-progress-wrap" id="v19WaProgressWrap" hidden>
        <div class="v19-progress-bar"><div class="v19-progress-fill" id="v19WaBar"></div></div>
        <div class="v19-status-text" id="v19WaStatus"></div>
      </div>
      <div id="v19WaClips" class="v19-wa-clips"></div>
      <div class="v19-caption-box">
        <label style="font-size:13px;font-weight:600;">Begleittext für Status / Kanal (1-Klick-Kopie)
          <textarea id="v19WaCaption" placeholder="Optionalen Begleittext hier eingeben oder einfügen …"></textarea>
        </label>
        <button type="button" class="outline" id="v19WaCopyCaptionBtn">📋 Begleittext kopieren</button>
        <span id="v19ToastFallback" style="margin-left:10px;font-size:12.5px;font-weight:600;"></span>
      </div>
    `;
    waSection.appendChild(card);

    byId('v19WaRefreshBtn')?.addEventListener('click', populateWhatsAppVideoSelect);

    byId('v19WaCopyCaptionBtn')?.addEventListener('click', async () => {
      const txt = (byId('v19WaCaption')?.value || '').trim();
      if (!txt) {
        v19Notify('Kein Text zum Kopieren eingegeben.', true);
        return;
      }
      try {
        await navigator.clipboard.writeText(txt);
        v19Notify('Begleittext in die Zwischenablage kopiert!');
      } catch (_) {
        v19Notify('Kopieren vom Browser blockiert – bitte manuell markieren.', true);
      }
    });

    byId('v19WaRunBtn')?.addEventListener('click', async () => {
      const mediaId = byId('v19WaMediaSelect')?.value;
      if (!mediaId) {
        v19Notify('Bitte zuerst ein MP4-Video auswählen.', true);
        return;
      }
      const btn = byId('v19WaRunBtn');
      const pWrap = byId('v19WaProgressWrap');
      const bar = byId('v19WaBar');
      const st = byId('v19WaStatus');
      const clipsBox = byId('v19WaClips');
      btn.disabled = true;
      pWrap.hidden = false;
      bar.style.width = '6%';
      st.textContent = 'WhatsApp-Optimierung wird gestartet …';
      clipsBox.innerHTML = '';

      try {
        const start = await v19Api('/api/v19/whatsapp/prepare-video', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            media_id: mediaId,
            split_seconds: parseInt(byId('v19WaSplit')?.value || '30', 10),
            quality: byId('v19WaQuality')?.value || 'balanced',
          }),
        });
        const done = await pollV19Job(start.job_id, (d) => {
          bar.style.width = (d.progress || 10) + '%';
          st.textContent = d.message || 'Optimierung läuft …';
        });
        if (done.status === 'done') {
          bar.style.width = '100%';
          st.textContent = '✓ ' + done.message;
          renderWaClips(done.clips || []);
          refreshMediaLists();
        } else {
          st.textContent = '⚠ ' + (done.message || 'Optimierung fehlgeschlagen.');
        }
      } catch (err) {
        st.textContent = '⚠ ' + (err.message || 'Fehler bei der WhatsApp-Optimierung.');
      } finally {
        btn.disabled = false;
      }
    });

    populateWhatsAppVideoSelect();
  }

  function renderWaClips(clips) {
    const box = byId('v19WaClips');
    if (!box) return;
    box.innerHTML = '';
    clips.forEach((c) => {
      const el = document.createElement('div');
      el.className = 'v19-wa-clip';
      const downloadUrl = '/api/media/' + encodeURIComponent(c.id) + '/download';
      const qrUrl = '/api/whatsapp/mobile-qr/' + encodeURIComponent(c.id);
      el.innerHTML = `
        <strong></strong>
        <small></small>
        <div class="v19-row">
          <a class="button outline" href="${downloadUrl}" download>⬇ Herunterladen</a>
          <button type="button" class="outline v19-qr-btn">📱 QR fürs Handy</button>
          <button type="button" class="outline v19-share-btn">💚 Status vorbereiten</button>
        </div>
        <div class="v19-qr-box" hidden></div>
      `;
      el.querySelector('strong').textContent = (c.total > 1 ? `Teil ${c.part}/${c.total}: ` : '') + c.name;
      el.querySelector('small').textContent = `${c.duration} Sek. · ${c.size_mb} MB · WhatsApp-H.264/720p`;
      const qrBtn = el.querySelector('.v19-qr-btn');
      const qrBox = el.querySelector('.v19-qr-box');
      qrBtn.addEventListener('click', () => {
        if (!qrBox.hidden) {
          qrBox.hidden = true;
          return;
        }
        qrBox.hidden = false;
        qrBox.innerHTML = `<img src="${qrUrl}" alt="QR-Code für Handy-Download"/><br/><small>Mit dem Smartphone scannen (20 Min. gültig)</small>`;
      });

      const shareBtn = el.querySelector('.v19-share-btn');
      shareBtn.addEventListener('click', () => {
        v178OpenShare(c.id, 'whatsapp', (byId('v19WaCaption')?.value || '').trim());
      });

      box.appendChild(el);
    });
  }


  // ------------------------------------------------------------------
  // 4. V19.1: TikTok Audit-konforme UI & HTTPS-Erreichbarkeitstest
  // ------------------------------------------------------------------
  function v19SyncTikTokUi() {
    const targets = (window.v17State && Array.isArray(window.v17State.targets)) ? window.v17State.targets : [];
    const ttTargets = targets.filter((t) => t.provider === 'tiktok');
    const hasVideo = ttTargets.some((t) => t.format === 'video');
    const duetWrap = byId('v19TikTokDuetWrap');
    const stitchWrap = byId('v19TikTokStitchWrap');
    if (duetWrap) duetWrap.hidden = !hasVideo;
    if (stitchWrap) stitchWrap.hidden = !hasVideo;

    const commercialOn = !!byId('v19TikTokCommercialToggle')?.checked;
    const commercialDetails = byId('v19TikTokCommercialDetails');
    if (commercialDetails) commercialDetails.hidden = !commercialOn;

    const brandOrg = commercialOn && !!byId('v19TikTokBrandOrganic')?.checked;
    const brandCont = commercialOn && !!byId('v19TikTokBrandContent')?.checked;

    // Disable SELF_ONLY option when Branded Content is active (TikTok Audit rule)
    const privSel = byId('v17TikTokPrivacy');
    if (privSel) {
      const selfOpt = Array.from(privSel.options).find((o) => o.value === 'SELF_ONLY');
      if (selfOpt) {
        selfOpt.disabled = brandCont;
        if (brandCont && privSel.value === 'SELF_ONLY') {
          privSel.value = '';
        }
      }
    }

    // Dynamic TikTok policy notice (Music Usage Confirmation vs. Branded Content Policy)
    v19RenderPolicyNotice(brandCont,brandOrg);
  }

  function v19RenderPolicyNotice(brandCont,brandOrg){
    const policyEl = byId('v19TikTokPolicyNotice');
    if (policyEl) {
      if (brandCont) {
        policyEl.innerHTML =
          (window.tsLanguage?.get()==='en'?"By publishing, you agree to the <b>TikTok Branded Content Policy</b> and the <b>TikTok Music Usage Confirmation</b>. ":"Mit dem Veröffentlichen stimmst du der <b>TikTok Branded Content Policy</b> und der <b>TikTok Music Usage Confirmation</b> zu. ") +
          (window.tsLanguage?.get()==='en'?"Note: After uploading, it may take a few minutes for the post to appear on your TikTok profile.":"Hinweis: Nach dem Hochladen kann es einige Minuten dauern, bis der Beitrag auf deinem TikTok-Profil erscheint.");
      } else if (brandOrg) {
        policyEl.innerHTML =
          (window.tsLanguage?.get()==='en'?"By publishing, you agree to the <b>TikTok Music Usage Confirmation</b> (the post will be disclosed as promoting your own brand). ":"Mit dem Veröffentlichen stimmst du der <b>TikTok Music Usage Confirmation</b> zu (Beitrag wird als Werbung für deine eigene Marke gekennzeichnet). ") +
          (window.tsLanguage?.get()==='en'?"Note: After uploading, it may take a few minutes for the post to appear on your TikTok profile.":"Hinweis: Nach dem Hochladen kann es einige Minuten dauern, bis der Beitrag auf deinem TikTok-Profil erscheint.");
      } else {
        policyEl.innerHTML =
          (window.tsLanguage?.get()==='en'?"By publishing, you agree to the <b>TikTok Music Usage Confirmation</b>. ":"Mit dem Veröffentlichen stimmst du der <b>TikTok Music Usage Confirmation</b> zu. ") +
          (window.tsLanguage?.get()==='en'?"After uploading, it may take a few minutes for the post to appear on your TikTok profile.":"Nach dem Hochladen kann es einige Minuten dauern, bis der Beitrag auf deinem TikTok-Profil sichtbar ist.");
      }
    }
  }

  document.addEventListener("ts-language-change",()=>{const on=!!byId("v19TikTokCommercialToggle")?.checked;v19RenderPolicyNotice(on&&!!byId("v19TikTokBrandContent")?.checked,on&&!!byId("v19TikTokBrandOrganic")?.checked);});

  function v19ApplyCreatorLimits(data) {
    if (!data) return;
    const cmt = byId('v19TikTokAllowComment');
    const duet = byId('v19TikTokAllowDuet');
    const stitch = byId('v19TikTokAllowStitch');
    // Audit rule: never pre-check interaction boxes; disable if creator disabled them on TikTok
    if (cmt) {
      cmt.checked = false;
      cmt.disabled = !!data.comment_disabled;
      cmt.title = data.comment_disabled ? 'Im TikTok-Profil deaktiviert' : '';
    }
    if (duet) {
      duet.checked = false;
      duet.disabled = !!data.duet_disabled;
      duet.title = data.duet_disabled ? 'Im TikTok-Profil deaktiviert' : '';
    }
    if (stitch) {
      stitch.checked = false;
      stitch.disabled = !!data.stitch_disabled;
      stitch.title = data.stitch_disabled ? 'Im TikTok-Profil deaktiviert' : '';
    }
    v19SyncTikTokUi();
  }

  function initTikTokV191Controls() {
    ['v19TikTokCommercialToggle', 'v19TikTokBrandOrganic', 'v19TikTokBrandContent', 'v19TikTokPostMode', 'v17TikTokPrivacy'].forEach((id) => {
      const el = byId(id);
      if (el) el.addEventListener('change', v19SyncTikTokUi);
    });

    const reachBtn = byId('v19TikTokTestReachBtn');
    const reachBox = byId('v19TikTokTestReachResult');
    if (reachBtn && reachBox && !reachBtn.dataset.v19Bound) {
      reachBtn.dataset.v19Bound = '1';
      reachBtn.addEventListener('click', async () => {
        reachBtn.disabled = true;
        reachBox.hidden = false;
        reachBox.innerHTML = '<span>⏳ Prüfe HTTPS-URL, Verifizierungsdatei und öffentlichen Bildabruf …</span>';
        try {
          const res = await v19Api('/api/v19/tiktok/test-reachability', { method: 'POST' });
          const rows = (res.checks || []).map((c) => {
            const cls = c.ok ? 'ok' : 'fail';
            const icon = c.ok ? '✓' : '✗';
            const div = document.createElement('div');
            div.className = 'v19-reach-row ' + cls;
            const strong = document.createElement('strong');
            strong.textContent = icon + ' ' + c.label + ':';
            const span = document.createElement('span');
            span.textContent = ' ' + c.detail;
            div.append(strong, span);
            return div;
          });
          reachBox.innerHTML = '';
          rows.forEach((r) => reachBox.appendChild(r));
          v19Notify(res.ok ? 'TikTok HTTPS-Erreichbarkeit erfolgreich geprüft!' : 'Einige TikTok-HTTPS-Prüfungen sind noch offen.', !res.ok);
        } catch (err) {
          v19RenderReachError(reachBox, err.message);
          v19Notify(err.message || 'Prüfung fehlgeschlagen', true);
        } finally {
          reachBtn.disabled = false;
        }
      });
    }
    v19SyncTikTokUi();
  }

  window.v19SyncTikTokUi = v19SyncTikTokUi;
  window.v19ApplyCreatorLimits = v19ApplyCreatorLimits;

  function bootV19() {
    initTikTokSafeZoneAndHook();
    initStudioV19Tools();
    initWhatsAppV19Optimizer();
    initTikTokV191Controls();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootV19);
  } else {
    bootV19();
  }
})();

;
// Original module: v192.js
/* TimeSave Social V19.3 – Fix für globale jobs-Bindung, kompakte Planungskarten & 1-Zeilen-Wochenstreifen */
(function () {
  'use strict';

  const en = () => window.tsLanguage?.get() === 'en';
  const tr = (de, english) => en() ? english : de;
  const locale = () => en() ? 'en-GB' : 'de-DE';
  const publicationMessage = value => window.tsLanguage?.media(value) ?? value;
  const byId = (id) => document.getElementById(id);
  const escHtml = (v) =>
    typeof esc === 'function'
      ? esc(v)
      : String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  function getJobs() {
    try {
      if (typeof jobs !== 'undefined' && Array.isArray(jobs)) return jobs;
    } catch (_) {}
    return Array.isArray(window.jobs) ? window.jobs : [];
  }
  function getStateLabels() {
    try {
      if (typeof stateLabels !== 'undefined' && stateLabels) return stateLabels;
    } catch (_) {}
    return window.stateLabels || {};
  }
  function getIcons() {
    try {
      if (typeof icon !== 'undefined' && icon) return icon;
    } catch (_) {}
    return window.icon || {};
  }
  function getProviders() {
    try {
      if (typeof providers !== 'undefined' && providers) return providers;
    } catch (_) {}
    return window.providers || {};
  }
  function getFmtNames() {
    try {
      if (typeof fmtNames !== 'undefined' && fmtNames) return fmtNames;
    } catch (_) {}
    return window.fmtNames || {};
  }
  function getWeekOffset() {
    try {
      if (typeof v17State !== 'undefined' && v17State) return Number(v17State.weekOffset) || 0;
    } catch (_) {}
    return (window.v17State && Number(window.v17State.weekOffset)) || 0;
  }

  let selectedDayKey = '';
  let onlyBusyDays = false;
  const pageSize = 30;
  let visibleLimit = pageSize;
  let filterKey = '';
  function resetFilters() {
    for (const id of ['jobFilterPlatform','jobFilterState','jobSearch']) { const el=byId(id); if(el) el.value=''; }
    if(byId('v1725JobSort')) byId('v1725JobSort').value='due_desc';
    selectedDayKey=''; visibleLimit=pageSize; enhanceWeekCalendar(); renderJobCardsV192();
  }

  function formatCompactDate(iso) {
    const d = new Date(iso);
    if (!Number.isFinite(d.getTime())) return iso || '';
    const datePart = d.toLocaleDateString(locale(), { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' });
    const timePart = d.toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });
    return datePart + ' · ' + timePart;
  }

  function updatePlannedBadges() {
    const allJobs = getJobs();
    const openCount = allJobs.filter((j) => ['scheduled', 'processing', 'awaiting_confirmation'].includes(j.status)).length;
    document.querySelectorAll('[data-v192-planned-count]').forEach((el) => {
      el.textContent = String(openCount);
      el.hidden = openCount === 0;
    });
  }

  function compareDue(a, b) {
    const left = Date.parse(a.due_at);
    const right = Date.parse(b.due_at);
    return (Number.isFinite(left) ? left : -Infinity) === (Number.isFinite(right) ? right : -Infinity)
      ? 0 : (Number.isFinite(left) ? left : -Infinity) < (Number.isFinite(right) ? right : -Infinity) ? -1 : 1;
  }

  function renderJobCardsV192() {
    if (typeof window.v1725RenderQueuePills === 'function') {
      try { window.v1725RenderQueuePills(); } catch (_) {}
    }
    updatePlannedBadges();

    const cardsRoot = byId('v192JobCards');
    if (!cardsRoot) return;

    const allJobs = getJobs();
    const platform = byId('jobFilterPlatform')?.value || '';
    const state = byId('jobFilterState')?.value || '';
    const query = (byId('jobSearch')?.value || '').toLowerCase().trim();
    const sortBy = byId('v1725JobSort')?.value || 'due_desc';

    const key = JSON.stringify([platform,state,query,sortBy,selectedDayKey]);
    if (key !== filterKey) { visibleLimit=pageSize; filterKey=key; }
    const filtered = allJobs.filter((j) => {
      if (platform && j.platform !== platform) return false;
      if (state) {
        if (state === 'published') {
          if (!['published', 'published_manual'].includes(j.status)) return false;
        } else if (j.status !== state) {
          return false;
        }
      }
      if (selectedDayKey) {
        const dayStr = new Date(j.due_at).toLocaleDateString('sv-SE');
        if (dayStr !== selectedDayKey) return false;
      }
      if (query) {
        const hay = [
          j.original_name,
          j.caption,
          j.result,
          publicationMessage(j.result),
          j.platform,
          getProviders()[j.platform]?.name,
          j.published_at ? new Date(j.published_at).toLocaleDateString('de-DE') : '',
          new Date(j.due_at).toLocaleDateString('de-DE'),
        ]
          .join(' ')
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    if (sortBy === 'due_asc') {
      const rank = (s) => (s === 'scheduled' ? 0 : s === 'awaiting_confirmation' ? 1 : s === 'needs_review' ? 2 : 3);
      filtered.sort((a, b) => rank(a.status) - rank(b.status) || compareDue(a, b));
    } else if (sortBy === 'due_old') {
      filtered.sort((a, b) => compareDue(a, b));
    } else if (sortBy === 'platform') {
      filtered.sort((a, b) => (a.platform || '').localeCompare(b.platform || '') || compareDue(b, a));
    } else if (sortBy === 'status') {
      filtered.sort((a, b) => (a.status || '').localeCompare(b.status || '') || compareDue(b, a));
    } else {
      filtered.sort((a, b) => compareDue(b, a));
    }

    const count = byId('tsArchiveCount');
    if(count) count.textContent = `${filtered.length} ${tr("von", "of")} ${allJobs.length} ${tr("Einträgen", "posts")} · ${Math.min(visibleLimit,filtered.length)} ${tr("angezeigt", "shown")}`;
    const reset = byId('tsArchiveReset');
    if(reset) reset.hidden = !(platform || state || query || selectedDayKey || sortBy !== 'due_desc');
    const more = byId('tsArchiveMore');
    if(more) { more.hidden = filtered.length <= visibleLimit; more.textContent = tr(`Weitere ${Math.min(pageSize,Math.max(0,filtered.length-visibleLimit))} anzeigen`, `Show ${Math.min(pageSize,Math.max(0,filtered.length-visibleLimit))} more`); }
    const dayBanner = selectedDayKey
      ? `<div class="ts-archive-day">` +
        `<span>📅 ${tr("Tag", "Day")}: <b>${escHtml(new Date(selectedDayKey + 'T12:00:00').toLocaleDateString(locale(), { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' }))}</b></span>` +
        `<button type="button" class="outline tiny" id="v192ClearDayFilter" style="min-height:26px!important;padding:2px 8px!important;">${tr("Alle Tage ✕", "All days ✕")}</button></div>`
      : '';

    if (!filtered.length) {
      cardsRoot.innerHTML =
        dayBanner +
        `<div class="v192-empty">${tr('Keine passenden Veröffentlichungen gefunden.', 'No matching posts found.')}</div>`;
      byId('v192ClearDayFilter')?.addEventListener('click', clearDayFilter);
      return;
    }

    const stateMap = getStateLabels();
    const iconMap = getIcons();
    const provMap = getProviders();
    const fmtMap = getFmtNames();

    cardsRoot.innerHTML =
      dayBanner +
      filtered.slice(0,visibleLimit)
        .map((j) => {
          const st = stateMap[j.status] || [j.status, 'gray'];
          let buttons = '';
          if (j.status === 'scheduled') {
            buttons =
              `<button class="outline tiny" type="button" onclick="editJob('${escHtml(j.id)}')">${tr('✏️ Bearbeiten', '✏️ Edit')}</button>` +
              `<button class="outline tiny" type="button" onclick="jobAction('${escHtml(j.id)}','cancel')">${tr('Stornieren', 'Cancel')}</button>`;
          } else if (j.status === 'manual') {
            buttons =
              `<button class="outline tiny" type="button" onclick="downloadMedia('${escHtml(j.media_id)}')">${tr('Bild ↓', 'Download media ↓')}</button>` +
              `<button class="outline tiny" type="button" onclick="jobAction('${escHtml(j.id)}','mark-published')">${tr('Erledigt ✓', 'Done ✓')}</button>`;
          } else if (j.status === 'needs_review') {
            buttons =
              `<button class="danger tiny" type="button" onclick="jobAction('${escHtml(j.id)}','retry')">${tr('Erneut senden', 'Retry')}</button>` +
              `<button class="outline tiny" type="button" onclick="v196DeleteJob('${escHtml(j.id)}')">${tr('🗑️ Entfernen', '🗑️ Remove')}</button>`;
          } else if (j.status === 'cancelled') {
            buttons = `<button class="outline tiny" type="button" onclick="v196DeleteJob('${escHtml(j.id)}')">${tr('🗑️ Entfernen', '🗑️ Remove')}</button>`;
          }

          const pp = j.publication_progress;
          const progressHtml =
            j.status === 'processing'
              ? `<div style="margin-top:2px;"><progress max="100" ${
                  j.platform === 'telegram_story' && pp?.progress
                    ? 'value="' + Math.min(99, Number(pp.progress) || 0) + '"'
                    : ''
                } style="width:100%;height:7px;accent-color:#7c3aed;"></progress><small>${escHtml(
                  publicationMessage(pp?.message) || tr('Wird verarbeitet …', 'Processing…')
                )}</small></div>`
              : '';

          const waitingHtml = j.waiting_for
            ? `<span class="pill amber">⏳ ${tr("Karte", "Card")} ${escHtml(j.waiting_for)}</span>`
            : '';

          const seriesHtml = j.series_id
            ? `<span class="v192-job-fmt">🔮 ${escHtml(j.position)}/4</span>`
            : '';

          const detailParts = [];
          if (j.result) detailParts.push(`<div class="v192-job-result"><strong>${tr('Ergebnis', 'Result')}</strong><span>${escHtml(publicationMessage(j.result))}</span></div>`);
          if (j.caption) detailParts.push(`<div><strong>${tr('Beitragstext', 'Caption')}</strong><span>${escHtml(j.caption)}</span></div>`);
          const extraHtml = detailParts.length
            ? `<details class="ts-archive-details"><summary>${tr('Details &amp; Beitragstext', 'Details &amp; caption')}</summary><div class="v192-job-extra">${detailParts.join('')}</div></details>`
            : '';

          const platName = provMap[j.platform]?.name || j.platform;
          const fmtLabel = fmtMap[j.format] || j.format;

          return (
            `<article class="v192-job-card st-${escHtml(j.status)}">` +
            `<div class="v192-job-main">` +
            `<div class="v192-job-top">` +
            `<span class="v192-job-time">${tr("Termin", "Scheduled")}: ${escHtml(formatCompactDate(j.due_at))}</span>` +
            (j.published_at && ['published','published_manual'].includes(j.status) ? `<span class="ts-archive-published">${tr("Online", "Published")}: ${escHtml(formatCompactDate(j.published_at))}</span>` : '') +
            `<span class="v192-job-plat">${iconMap[j.platform] || ''} ${escHtml(platName)}</span>` +
            `<span class="v192-job-fmt">${escHtml(fmtLabel)}</span>` +
            seriesHtml +
            `<span class="pill ${escHtml(st[1])}">${escHtml(en() ? ({scheduled:"Scheduled",processing:"Sending",awaiting_confirmation:"Platform processing",manual:"Manual action required",published:"Published automatically ✓",published_manual:"Marked as published ✓",needs_review:"Review required",cancelled:"Cancelled",failed:"Failed"}[j.status] || st[0]) : st[0])}</span>` +
            waitingHtml +
            `</div>` +
            `<div class="v192-job-title">${escHtml(j.original_name)}</div>` +
            progressHtml +
            (j.planning_warnings || []).map(w => `<div class="pill amber" style="white-space:normal;margin-top:4px">⚠ ${escHtml(w)}</div>`).join('') +
            extraHtml +
            `</div>` +
            (buttons ? `<div class="v192-job-actions">${buttons}</div>` : '') +
            `</article>`
          );
        })
        .join('');

    byId('v192ClearDayFilter')?.addEventListener('click', clearDayFilter);
  }

  function clearDayFilter() {
    selectedDayKey = '';
    enhanceWeekCalendar();
    renderJobCardsV192();
  }

  function enhanceWeekCalendar() {
    const weekRoot = byId('v17Week');
    if (!weekRoot) return;
    weekRoot.classList.toggle('v192-only-busy', onlyBusyDays);

    const nowDate = new Date();
    const dayIdx = (nowDate.getDay() + 6) % 7;
    const weekOffset = getWeekOffset();
    const monday = new Date(nowDate);
    monday.setHours(0, 0, 0, 0);
    monday.setDate(monday.getDate() - dayIdx + weekOffset * 7);

    const dayEls = Array.from(weekRoot.querySelectorAll('.v17-week-day'));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate()+6);
    const filterOutsideWeek = selectedDayKey && (selectedDayKey < monday.toLocaleDateString('sv-SE') || selectedDayKey > sunday.toLocaleDateString('sv-SE'));
    if (filterOutsideWeek) selectedDayKey = '';
    dayEls.forEach((el, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const key = d.toLocaleDateString('sv-SE');
      const hasChips = !!el.querySelector('.v17-week-chip');
      el.classList.toggle('v192-day-empty', !hasChips);
      el.classList.toggle('v192-day-selected', selectedDayKey === key);
      el.dataset.v192Day = key;
      el.tabIndex = 0;
      el.setAttribute('role','button');
      el.setAttribute('aria-pressed',String(selectedDayKey === key));
      if (!el.dataset.v192ClickBound) {
        el.dataset.v192ClickBound = '1';
        const select = () => {
          const day = el.dataset.v192Day;
          selectedDayKey = selectedDayKey === day ? '' : day;
          enhanceWeekCalendar();
          renderJobCardsV192();
        };
        el.addEventListener('click', select);
        el.addEventListener('keydown', event => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); select(); }
        });
      }
    });
    if (filterOutsideWeek) renderJobCardsV192();
  }


  window.v196DeleteJob = async function (id) {
    if (!confirm('Diesen Eintrag aus Planung & Archiv entfernen?')) return;
    try {
      if (typeof api === 'function') {
        await api('/api/jobs/' + encodeURIComponent(id), { method: 'DELETE' });
      } else {
        const res = await fetch('/api/jobs/' + encodeURIComponent(id), { method: 'DELETE' });
        if (!res.ok) throw new Error('Eintrag konnte nicht entfernt werden.');
      }
      if (typeof refresh === 'function') await refresh();
      if (typeof toast === 'function') toast('Eintrag entfernt.');
    } catch (e) {
      if (typeof toast === 'function') toast(e.message || 'Fehler beim Entfernen.', true);
    }
  };

  function hookV192() {
    byId('tsArchiveReset')?.addEventListener('click', resetFilters);
    byId('tsArchiveMore')?.addEventListener('click', () => { visibleLimit += pageSize; renderJobCardsV192(); });
    // Open filter drawer by default on desktop (> 900px), keep collapsed on mobile for minimal height
    const drawer = byId('v192FilterDrawer');
    if (drawer && window.innerWidth > 900) {
      drawer.open = true;
    }

    window.renderJobs = function () {
      renderJobCardsV192();
    };

    if (typeof window.v17RenderWeek === 'function' && !window.v17RenderWeek._v192Wrapped) {
      const origWeek = window.v17RenderWeek;
      const wrapped = function () {
        const res = origWeek.apply(this, arguments);
        enhanceWeekCalendar();
        updatePlannedBadges();
        return res;
      };
      wrapped._v192Wrapped = true;
      window.v17RenderWeek = wrapped;
    }

    const busyBtn = byId('v192WeekOnlyBusy');
    if (busyBtn && !busyBtn.dataset.v192Bound) {
      busyBtn.dataset.v192Bound = '1';
      busyBtn.addEventListener('click', () => {
        onlyBusyDays = !onlyBusyDays;
        busyBtn.classList.toggle('is-active', onlyBusyDays);
        busyBtn.textContent = onlyBusyDays ? tr('Alle 7 Tage','All 7 days') : tr('Nur belegte Tage','Days with posts only');
        enhanceWeekCalendar();
      });
    }

    // Re-render once initial data is available
    renderJobCardsV192();
    enhanceWeekCalendar();
  }

  document.addEventListener('ts-language-change', () => {
    const busyBtn=byId('v192WeekOnlyBusy');
    if(busyBtn) busyBtn.textContent=onlyBusyDays ? tr('Alle 7 Tage','All 7 days') : tr('Nur belegte Tage','Days with posts only');
    renderJobCardsV192();
  });
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', hookV192);
  } else {
    hookV192();
  }
})();

;
// Original module: v195.js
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
    const session = auth;
    let failures = 0;
    for (let i = 0; i < 600; i++) {
      await new Promise((r) => setTimeout(r, 1200));
      if (auth !== session) throw new Error('Die Anmeldung hat sich geändert.');
      let data;
      try {
        data = await v195Api('/api/studio/slideshow/' + encodeURIComponent(jobId));
        failures = 0;
      } catch (err) {
        if (auth !== session || !/HTTP (502|503|504|429)$|Failed to fetch|Load failed|NetworkError|Keine Internetverbindung|Serverantwort nicht verfügbar/i.test(String(err?.message || ''))) throw err;
        if (++failures >= 8) throw new Error('Exportstatus nicht erreichbar. Bitte Mediathek prüfen, bevor du erneut exportierst.');
        await new Promise(r => setTimeout(r, Math.min(10000, 500 * 2 ** failures)));
        continue;
      }
      if (auth !== session) throw new Error('Die Anmeldung hat sich geändert.');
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
    if (!storageBox || byId('v195DbStatusCard') || !auth || typeof v18CurrentUser === 'undefined' || v18CurrentUser?.id !== 'owner' || v18CurrentUser?.role !== 'admin') return;
    const session = auth;

    const card = document.createElement('div');
    card.id = 'v195DbStatusCard';
    card.className = 'v195-db-card';
    card.innerHTML = '<span>⏳ Prüfe Datenbank- &amp; Speicherstatus …</span>';
    storageBox.appendChild(card);

    try {
      const info = await v195Api('/api/v19/system/db-status');
      if (auth !== session || !card.isConnected) return;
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
        candidates.push({start:first.start,end,text:text.slice(0,2400),title:title.slice(0,100),score,reason:sentenceEnd(row.text)?'Satzzeichen am Ende':'Pause oder Ende der Untertitel'});
      }
    }
    const ranked=candidates.sort((a,b)=>b.score-a.score||a.start-b.start), result=[];
    for(const c of ranked){if(result.some(r=>Math.min(r.end,c.end)>Math.max(r.start,c.start)))continue;result.push(c);if(result.length>=12)break;}
    return result;
  }
  let previewStop=null;
  function cancelClipPreview(){if(previewStop){previewStop();previewStop=null;}}
  function showClipSuggestions(){
    renderClipSuggestions();
  }
  function renderClipSuggestions(reviewed){
    cancelClipPreview();syncCueSource();
    const list=byId('v2161ClipList'),vid=byId('v9PreviewVideo');if(!list)return;
    list.replaceChildren();
    const clips=reviewed || rankClips(captionCues,vid?.duration,byId('v2161ClipLength')?.value);
    if(!clips.length){list.textContent='Keine passenden zusammenhängenden Ausschnitte. Bitte Untertitel mit tatsächlichen Zeitangaben prüfen.';return;}
    const source=cueSource;
    for(const clip of clips){
      const card=document.createElement('article');card.className='v2162-clip-card';
      const title=document.createElement('strong');title.textContent=clip.title;
      const meta=document.createElement('small');meta.textContent=`${clip.start.toFixed(1)}–${clip.end.toFixed(1)} s · ${(clip.end-clip.start).toFixed(1)} s · ${clip.reason}`;
      const body=document.createElement('p');body.textContent=clip.text.slice(0,240);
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
      list.innerHTML = '<small style="opacity:.75;">Noch keine Untertitel-Zeilen. Füge oben Text/SRT ein oder ergänze eine Zeile.</small>';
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
        <h3>Untertitel</h3>
        <p class="v19-sub">Eigenen Text oder SRT einsetzen. Zeitangaben bei Bedarf korrigieren. Export erstellt eine neue Datei aus dem Originalvideo; andere Studioeffekte werden dabei nicht übernommen.</p>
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
          
          <button type="button" class="outline" id="v195AddCueBtn">+ Zeile</button>
        </div>
        <div id="v195CueList" class="v195-cue-list"></div>
        <details><summary>Videoausschnitte vorschlagen</summary><p class="v19-sub">Bevorzugt natürliche Satzenden, Pausen und die gewünschte Länge. Titel sind Textanfänge. Zeitlich geschätzte Untertitel können ungenaue Schnitte ergeben.</p><label>Ungefähre Cliplänge<select id="v2161ClipLength"><option value="15">15 Sekunden</option><option value="30" selected>30 Sekunden</option><option value="60">60 Sekunden</option></select></label><button type="button" class="outline" id="v2161Suggest">Ausschnitte finden</button><div id="v2161ClipList" aria-live="polite"></div></details>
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

  window.v2213InitDbStatusCard = initDbStatusCard;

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

