'use strict';
// Original module: v1712.js
/* TimeSave Social V17.12 · Telegram/TikTok Health Panels, Quickbars & Safe Guides */
'use strict';

async function v1712TelegramHealth() {
  const btn = $('v1712TelegramCheck'), status = $('v1712TelegramStatus'),
    pill = $('v1712TelegramPill'), results = $('v1712TelegramResults');
  if (btn) btn.disabled = true;
  if (status) status.textContent = '⏳ Prüfe Telegram-Bot, Kanal und Rechte …';
  try {
    const res = await api('/api/telegram/health', { method: 'POST' });
    if (pill) {
      pill.className = 'pill ' + (!res.connected ? 'gray' : res.ok ? 'green' : 'red');
      pill.textContent = !res.connected ? 'Nicht verbunden' : res.ok ? '✓ Bereit' : '⚠ Prüfen';
    }
    if (status) status.textContent = res.message || '';
    if (results) {
      results.innerHTML = (res.accounts || []).map(a =>
        `<div class="v1712-health-item"><div><strong>${esc(a.label)}</strong><br><small>${esc(a.message)}</small></div>` +
        `<span class="pill ${a.ok ? 'green' : a.temporary ? 'amber' : 'red'}">${a.ok ? '✓ OK' : a.temporary ? '⏳ Temporär' : '✕ Fehler'}</span></div>`
      ).join('');
    }
    await refresh();
  } catch (e) {
    if (status) status.textContent = '⚠ ' + e.message;
    toast(e.message, true);
  } finally {
    if (btn) btn.disabled = false;
  }
}

function v1712RenderTikTokPanel() {
  const tt = accounts.filter(a => a.provider === 'tiktok');
  const pill = $('v1712TikTokPill'), status = $('v1712TikTokStatus');
  if (!pill || !status) return;
  if (!tt.length) {
    pill.className = 'pill gray';
    pill.textContent = 'Nicht verbunden';
    status.textContent = 'Noch kein TikTok-Konto angemeldet. Nutze „Mit TikTok anmelden“ in deiner Plattformkarte.';
  } else {
    const bad = tt.some(a => a.status === 'error');
    pill.className = 'pill ' + (bad ? 'red' : 'green');
    pill.textContent = bad ? '⚠ Prüfen' : '● Verbunden';
    status.textContent = 'Verbunden: ' + tt.map(a => a.label).join(', ');
  }
}

function v1712ImagePosition(yPct) {
  if ($('studioY')) $('studioY').value = String(yPct);
  if ($('studioX')) $('studioX').value = '50';
  if (typeof v209SyncImgLayerFromInputs === 'function') v209SyncImgLayerFromInputs(); else paintStudio();
}

function v1712ImageReadable() {
  if ($('studioBox')) $('studioBox').value = 'glass';
  if ($('studioColor')) $('studioColor').value = '#ffffff';
  if ($('studioAlign')) $('studioAlign').value = 'center';
  if (typeof v209SyncImgLayerFromInputs === 'function') v209SyncImgLayerFromInputs(); else paintStudio();
}

document.querySelectorAll('[data-v1712-bg]').forEach(btn => {
  btn.addEventListener('click', () => {
    if ($('v179BackgroundMode')) $('v179BackgroundMode').value = btn.dataset.v1712Bg;
    if (typeof v177SyncInputsToLayer === 'function') v177SyncInputsToLayer();
  });
});
document.querySelectorAll('[data-v1712-position]').forEach(btn => {
  btn.addEventListener('click', () => {
    if ($('v179X')) $('v179X').value = '50';
    if ($('v179Y')) $('v179Y').value = btn.dataset.v1712Position;
    if (typeof v177SyncInputsToLayer === 'function') v177SyncInputsToLayer();
  });
});
$('v1712ReadableText')?.addEventListener('click', () => {
  if ($('v9VideoColor')) $('v9VideoColor').value = '#ffffff';
  if ($('v179BoxOpacity')) $('v179BoxOpacity').value = '80';
  if ($('v179FontScale')) $('v179FontScale').value = '105';
  if (typeof v177SyncInputsToLayer === 'function') v177SyncInputsToLayer();
});
$('v1712SafeGuides')?.addEventListener('change', ev => {
  $('v9PreviewFrame')?.classList.toggle('show-safe-guides', !!ev.target.checked);
});

const v1712PrevRefresh = refresh;
refresh = async function() {
  const res = await v1712PrevRefresh();
  v1712RenderTikTokPanel();
  return res;
};


function v207ApplySolvetecBrand(variant) {
  const isGold = variant !== 'white';
  if ($('studioBox')) $('studioBox').value = 'glass';
  if ($('studioColor')) $('studioColor').value = isGold ? '#f5c451' : '#ffffff';
  if ($('studioAlign')) $('studioAlign').value = 'center';
  if ($('studioDecor')) $('studioDecor').value = isGold ? 'stars' : 'line';
  if ($('studioSignature') && !$('studioSignature').value.trim()) {
    $('studioSignature').value = 'Solvetec';
  }
  if ($('v9VideoColor')) $('v9VideoColor').value = isGold ? '#f5c451' : '#ffffff';
  if ($('v9VideoBadge') && !$('v9VideoBadge').value.trim()) {
    $('v9VideoBadge').value = 'Solvetec';
  }
  if ($('v179BoxOpacity')) $('v179BoxOpacity').value = '84';
  if (typeof v177SyncInputsToLayer === 'function') v177SyncInputsToLayer();
  if (typeof v209SyncImgLayerFromInputs === 'function') v209SyncImgLayerFromInputs(); else if (typeof paintStudio === 'function') paintStudio();
  if (typeof toast === 'function') {
    toast(isGold ? '✨ Solvetec Dunkelblau & Gold Stil angewendet.' : '✨ Solvetec Clean Weiß Stil angewendet.');
  }
}

;
// Original module: v1714.js
/* TimeSave Social V17.14 + V17.18 · Render Cloud Runtime Status & Scheduler Toggle */
'use strict';
let v1714Runtime = null;
let v1714RequestSequence = 0;

function v1714ResetRuntime() {
  if(typeof v2306ResetMediaPreview==='function')v2306ResetMediaPreview();
  ++v1714RequestSequence;
  v1714Runtime = null;
  if ($('v1714CloudStatus')) $('v1714CloudStatus').textContent = 'Status mit „Prüfen“ laden.';
}

async function v1714CloudRefresh() {
  if (!auth) { v1714ResetRuntime(); return; }
  const session = auth, sequence = ++v1714RequestSequence;
  try {
    const rt = await api('/api/cloud/runtime');
    if (session !== auth || sequence !== v1714RequestSequence) return;
    v1714Runtime = rt;
    const notice = $('v1714FreeNotice');
    if (notice) notice.hidden = !rt.free_preview;
    const pill = $('appStatus');
    if (pill) {
      if (!rt.cloud_mode) {
        pill.className = 'pill green';
        pill.textContent = '● Lokal aktiv';
      } else if (rt.free_preview) {
        pill.className = rt.publishing_enabled ? 'pill green' : 'pill amber';
        pill.textContent = rt.publishing_enabled ? '● Render Free · Test' : '⏸ Render Free · Pausiert';
      } else {
        pill.className = rt.publishing_enabled ? 'pill green' : 'pill amber';
        pill.textContent = rt.publishing_enabled ? '● Cloud · Aktiv' : '⏸ Cloud · Pausiert';
      }
    }
    const statusBox = $('v1714CloudStatus');
    if (statusBox) {
      statusBox.innerHTML = `<strong>Modus:</strong> ${rt.cloud_mode ? (rt.free_preview ? 'Render Free (flüchtig)' : (rt.production_storage_ready ? 'Cloud · Speicherprüfung bestanden' : 'Cloud · Speicher prüfen')) : 'Lokaler Betrieb'}<br>` +
        `<strong>Scheduler / Automatik:</strong> ${rt.publishing_enabled ? '✅ Aktiv' : '⏸ Pausiert'}<br>` +
        `<strong>Öffentliche URL:</strong> <code>${esc(rt.url || 'nicht gesetzt')}</code><br>` +
        `<strong>Bestand:</strong> ${rt.counts?.media ?? 0} Medien · ${rt.counts?.connections ?? 0} Konten · ${rt.counts?.jobs ?? 0} Aufträge` +
        (rt.runtime_warning ? `<br><small>${esc(rt.runtime_warning)}</small>` : '');
    }
    if (statusBox && rt.scheduler_diagnostics) {
      const diag = rt.scheduler_diagnostics;
      const labels = {
        poll_tiktok_pending: 'TikTok-Prüfung', poll_facebook_video_pending: 'Facebook-Prüfung', process_due: 'Beitragsplanung',
        refresh_meta: 'Meta-Tokenpflege', refresh_instagram: 'Instagram-Tokenpflege', refresh_threads: 'Threads-Tokenpflege',
        planning_preflight: 'Planungs-Vorabprüfung', refresh_tiktok: 'TikTok-Tokenpflege', cleanup_sessions: 'Sitzungsbereinigung', cleanup_files: 'Dateibereinigung', cleanup_studio_history: 'Studio-Verlauf',
        publication_cycle: 'Veröffentlichungsdienst (übergeordnet)', maintenance_cycle: 'Wartungsdienst (übergeordnet)'
      };
      const states = {running: 'Läuft', completed: 'Abgeschlossen', error: 'Fehler', interrupted: 'Unterbrochen'};
      const categories = {timeout: 'Zeitüberschreitung', network: 'Netzwerk', provider_http: 'Anbieter-HTTP-Fehler', database: 'Datenbank', permission: 'Berechtigung', filesystem_or_os: 'Dateisystem/System', internal: 'Interner Fehler'};
      const stamp = value => value ? new Date(value).toLocaleString() : 'noch nicht erfolgt';
      statusBox.innerHTML += `<br><strong>Letzter Scheduler-Durchlauf (Beginn):</strong> ${esc(stamp(diag.last_loop_at))}`;
      for (const [key, label] of Object.entries(labels)) {
        const op = diag.operations?.[key];
        if (!op && key.endsWith('_cycle')) continue;
        let line = op ? (states[op.state] || 'Unbekannt') + ' · ' + stamp(op.at) : 'Noch nicht ausgeführt';
        if (op) {
          if (Number.isFinite(op.running_seconds)) line += ` · läuft seit ${op.running_seconds} s`;
          else if (Number.isFinite(op.last_duration_ms)) line += ` · Dauer ${(op.last_duration_ms / 1000).toFixed(2)} s`;
          if (Number.isFinite(op.failure_count)) line += ` · Fehler seit Start: ${op.failure_count} (${op.failure_streak} in Folge)`;
          if (op.last_success_at) line += ` · letzter Abschluss: ${stamp(op.last_success_at)}`;
          if (op.last_error_at) line += ` · letzter Fehler: ${categories[op.last_error_category] || 'Unbekannt'} (${stamp(op.last_error_at)})`;
          if (Number.isFinite(op.retry_wait_seconds)) line += op.retry_wait_seconds > 0 ? ` · frühestens in ${op.retry_wait_seconds} s erneut` : ' · Wartefrist abgelaufen';
        }
        statusBox.innerHTML += `<br>${esc(label)}: ${esc(line)}`;
      }
      const preflight = rt.planning_preflight;
      statusBox.innerHTML += preflight ? `<br><strong>Letzte vollständige Planungsprüfung:</strong> ${esc(stamp(preflight.completed_at))} · ${esc(preflight.checked)} geprüft · ${esc(preflight.warned)} mit Warnungen<br><small>Lokale Prüfung seit Prozessstart, keine Bestätigung der Plattformen. Details unter Planung &amp; Archiv.</small>` : '<br><small>Planungsprüfung: Noch kein vollständiger Durchlauf seit Prozessstart.</small>';
      const recent = Array.isArray(diag.recent_errors) ? diag.recent_errors : [];
      statusBox.innerHTML += `<details><summary>Fehlerverlauf (${esc(recent.length)}/${esc(diag.error_history_limit ?? 30)})</summary><small>Nur Fehler der Hintergrunddienste seit Prozessstart; keine Kundendaten. Ein abgeschlossener Durchlauf bestätigt keine einzelne Veröffentlichung.</small>` +
        (recent.length ? recent.map(item => `<br>${esc(stamp(item.at))} · ${esc(labels[item.operation] || 'Unbekannter Dienst')} · ${esc(categories[item.category] || 'Unbekannt')}`).join('') : '<br>Keine protokollierten Durchlauffehler.') + '</details>';
      const resources = rt.resource_diagnostics;
      if (resources) {
        const mib = value => Number.isFinite(value) ? (value / 1048576).toFixed(1) + ' MiB' : 'nicht verfügbar';
        const pct = value => Number.isFinite(value) ? value.toFixed(1) + ' %' : 'noch nicht messbar';
        statusBox.innerHTML += `<br><strong>Container-RAM:</strong> ${mib(resources.memory_bytes)} / ${mib(resources.memory_limit_bytes)} (${pct(resources.memory_percent)})`;
        statusBox.innerHTML += `<br><strong>Container-CPU (relativ zum Tariflimit):</strong> ${pct(resources.cpu_percent)}`;
        statusBox.innerHTML += `<br><strong>App-Prozess RAM:</strong> ${mib(resources.process_rss_bytes)}<br><small>Momentaufnahme bei Statusaktualisierung; CPU benötigt zwei Messungen im Abstand von mindestens einer Sekunde.</small>`;
      }
      const events = resources?.memory_events;
      if (events) {
        const count = value => Number.isSafeInteger(value) && value >= 0 ? String(value) : 'nicht verfügbar';
        statusBox.innerHTML += `<br><strong>Container-Speicherereignisse:</strong> Limit ${count(events.max)} · OOM ${count(events.oom)} · OOM-Kills ${count(events.oom_kill)}<br><small>Zähler des aktuellen cgroups; keine dauerhafte Historie.</small>`;
      }
      if (resources?.sampled_at) statusBox.innerHTML += `<br><small>Messzeit: ${esc(new Date(resources.sampled_at * 1000).toLocaleString())}</small>`;
      const capacity = rt.capacity_diagnostics;
      if (capacity) {
        const pct = value => Number.isFinite(value) ? value.toFixed(1) + ' %' : 'nicht verfügbar';
        const free = Number.isFinite(capacity.minimum_free_bytes) ? (capacity.minimum_free_bytes / 1048576).toFixed(1) + ' MiB' : 'nicht verfügbar';
        const labels = {memory: 'RAM', cpu: 'CPU', disk: 'Datenträger'};
        const active = (capacity.active_warnings || []).map(key => labels[key] || 'Unbekannt');
        statusBox.innerHTML += `<br><strong>Automatische Kapazitätsüberwachung:</strong> ${esc(capacity.sample_count)} / ${esc(capacity.sample_limit)} Messungen (alle ${esc(capacity.interval_seconds)} s)`;
        statusBox.innerHTML += `<br>RAM-Spitze: ${esc(pct(capacity.peak_memory_percent))} · CPU-Spitze: ${esc(pct(capacity.peak_cpu_percent))} · geringster freier Speicher: ${esc(free)}`;
        statusBox.innerHTML += `<br><small>Letzte automatische Messung: ${esc(capacity.last_sample_at ? new Date(capacity.last_sample_at * 1000).toLocaleString() : 'noch nicht erfolgt')} · Verlauf seit Prozessstart, maximal 60 Messungen; keine Dauerspeicherung.</small>`;
        if (active.length) statusBox.innerHTML += `<br><strong>⚠ Kapazitätswarnung (letzter bekannter Zustand): ${esc(active.join(', '))}</strong>`;
      }
      for (const warning of (rt.resource_warnings || [])) statusBox.innerHTML += `<br><strong>⚠ ${esc(warning)}</strong>`;
      if (rt.storage_diagnostics) statusBox.innerHTML += `<br><strong>Freier Dateisystemspeicher:</strong> ${(rt.storage_diagnostics.free_bytes / 1073741824).toFixed(2)} GiB (keine Aussage zur Dauerhaftigkeit)`;
    }
    const toggle = $('v1718PublishingToggle');
    if (toggle) {
      toggle.disabled = !rt.cloud_mode;
      toggle.textContent = !rt.cloud_mode
        ? 'Lokal immer aktiv'
        : rt.publishing_enabled ? '⏸ Automatik pausieren' : '▶ Automatik aktivieren';
    }
  } catch (e) {
    if (session !== auth || sequence !== v1714RequestSequence) return;
    v1714Runtime = null;
    if ($('v1714CloudStatus')) $('v1714CloudStatus').textContent = '⚠ ' + e.message;
  }
}

async function v1718TogglePublishing() {
  if (!v1714Runtime) await v1714CloudRefresh();
  if (!v1714Runtime?.cloud_mode) return;
  const wantEnable = !v1714Runtime.publishing_enabled;
  let confirmation = '';
  if (wantEnable) {
    if (v1714Runtime.free_preview) {
      if (!confirm('Automatik auf Render Free aktivieren? Fällige Beiträge werden echt veröffentlicht, solange der Server wach ist.')) return;
      confirmation = 'TESTAUTOMATIK_BESTAETIGT';
    } else {
      if (!confirm('Cloud-Automatik aktivieren? Bitte sicherstellen, dass keine lokale Windows-Instanz parallel veröffentlicht.')) return;
      confirmation = 'LOKALE APP GESTOPPT';
    }
  }
  try {
    await json('/api/cloud/publishing', { enabled: wantEnable, confirmation });
    await v1714CloudRefresh();
    toast(wantEnable ? 'Automatik aktiviert.' : 'Automatik pausiert.');
  } catch (e) {
    toast(e.message, true);
  }
}

const v1714PrevRefresh = refresh;
refresh = async function() {
  const res = await v1714PrevRefresh();
  v1714CloudRefresh();
  return res;
};

;
// Original module: v1715.js
/* TimeSave Social V17.15 + V17.16 · Meta Unified Login Diagnostics & Temporary Save */
'use strict';

async function v1715RefreshSetup() {
  if (!auth) return;
  try {
    const info = await api('/api/instagram/unified/setup');
    if ($('v1715Callback')) $('v1715Callback').textContent = info.callback || 'Noch keine öffentliche HTTPS-URL erkannt.';
    if ($('v1715SettingsHint') && info.message) $('v1715SettingsHint').textContent = info.message;
    const sourceLabels = { render_env: 'Render ENV', local_database: 'lokal gespeichert', environment: 'Umgebung', render_url: 'Render HTTPS', missing: 'fehlt' };
    if ($('v1715Diagnostics')) {
      $('v1715Diagnostics').innerHTML = Object.entries(info.checks || {}).map(([name, c]) =>
        `<div>${c.configured ? '✅' : '❌'} <code>${esc(name)}</code> · <small>${esc(sourceLabels[c.source] || c.source)}</small></div>`
      ).join('');
    }
    if ($('v1715UnifiedStatus')) {
      $('v1715UnifiedStatus').textContent = info.configured
        ? '✅ Meta Unified Login ist vollständig konfiguriert und bereit.'
        : '❌ Noch unvollständig: Es fehlen ' + (info.missing || []).join(', ') + '.';
    }
  } catch (e) {
    if ($('v1715Diagnostics')) $('v1715Diagnostics').textContent = '⚠ ' + e.message;
  }
}

async function v1716SaveUnifiedTemporary() {
  const values = {};
  for (const id of ['meta_app_id', 'meta_app_secret', 'instagram_unified_config_id']) {
    const el = $(id);
    if (!el) continue;
    const val = el.value.trim();
    if (el.type === 'password') {
      if (val) values[id] = val;
    } else if (val && val !== (el.dataset.originalValue || '')) {
      values[id] = val;
    }
  }
  if (!Object.keys(values).length) {
    toast('Keine neuen Werte eingegeben. Bestehende Render-ENV-Werte bleiben aktiv.');
    return;
  }
  try {
    await json('/api/config', { values });
    await loadConfig();
    toast('Gespeichert. Render-Umgebungsvariablen haben Vorrang.');
  } catch (e) {
    toast(e.message, true);
  }
}

const v1715PrevRefresh = refresh;
refresh = async function() {
  const res = await v1715PrevRefresh();
  v1715RefreshSetup();
  return res;
};

;
// Original module: v1722.js
/* TimeSave Social V17.22 · One-Click Telegram Connect from Render Environment */
'use strict';

async function v1722LoadTelegramEnvStatus() {
  if (!auth) return;
  try {
    const st = await api('/api/telegram/env/status');
    if ($('v1722EnvStatus')) $('v1722EnvStatus').textContent = st.message || '';
  } catch {}
}

async function v1722ConnectTelegramEnv() {
  try {
    const res = await api('/api/telegram/env/connect', { method: 'POST' });
    await refresh();
    toast(res.message || 'Telegram über Render verbunden.');
  } catch (e) {
    toast(e.message, true);
  }
}

async function v1722CopyBusinessId() {
  const selected = $('v16BusinessChoice')?.value || accounts.find(a => a.provider === 'telegram_story')?.external_id || '';
  if (!selected) {
    toast('Noch keine Telegram-Profil-Verbindungs-ID gefunden. Zuerst oben „Mein Telegram-Profil finden“ klicken.', true);
    return;
  }
  try {
    await navigator.clipboard.writeText(selected);
    toast('TELEGRAM_BUSINESS_CONNECTION_ID kopiert.');
  } catch {
    prompt('Kopiere diese ID für Render (TELEGRAM_BUSINESS_CONNECTION_ID):', selected);
  }
}

const v1722PrevRefresh = refresh;
refresh = async function() {
  const res = await v1722PrevRefresh();
  v1722LoadTelegramEnvStatus();
  return res;
};

