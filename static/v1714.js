/* TimeSave Social V17.14 + V17.18 · Render Cloud Runtime Status & Scheduler Toggle */
'use strict';
let v1714Runtime = null;

async function v1714CloudRefresh() {
  if (!auth) return;
  try {
    const rt = await api('/api/cloud/runtime');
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
      const labels = {poll_tiktok_pending: 'TikTok-Prüfung', poll_facebook_video_pending: 'Facebook-Prüfung', process_due: 'Beitragsplanung'};
      const states = {running: 'Läuft', completed: 'Abgeschlossen', error: 'Fehler', interrupted: 'Unterbrochen'};
      statusBox.innerHTML += `<br><strong>Letzter Scheduler-Durchlauf (Beginn):</strong> ${esc(diag.last_loop_at ? new Date(diag.last_loop_at).toLocaleString() : 'Noch nicht gestartet')}`;
      for (const [key, label] of Object.entries(labels)) {
        const op = diag.operations?.[key];
        statusBox.innerHTML += `<br>${esc(label)}: ${esc(op ? (states[op.state] || 'Unbekannt') + ' · ' + new Date(op.at).toLocaleString() : 'Noch nicht ausgeführt')}`;
      }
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
