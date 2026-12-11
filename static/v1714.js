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
