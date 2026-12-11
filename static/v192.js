/* TimeSave Social V19.3 – Fix für globale jobs-Bindung, kompakte Planungskarten & 1-Zeilen-Wochenstreifen */
(function () {
  'use strict';

  const en = () => window.tsLanguage?.get() === 'en';
  const tr = (de, english) => en() ? english : de;
  const locale = () => en() ? 'en-GB' : 'de-DE';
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
                  pp?.message || tr('Wird verarbeitet …', 'Processing…')
                )}</small></div>`
              : '';

          const waitingHtml = j.waiting_for
            ? `<span class="pill amber">⏳ ${tr("Karte", "Card")} ${escHtml(j.waiting_for)}</span>`
            : '';

          const seriesHtml = j.series_id
            ? `<span class="v192-job-fmt">🔮 ${escHtml(j.position)}/4</span>`
            : '';

          const detailParts = [];
          if (j.result) detailParts.push(`<div class="v192-job-result"><strong>${tr('Ergebnis', 'Result')}</strong><span>${escHtml(j.result)}</span></div>`);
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
    dayEls.forEach((el, idx) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + idx);
      const key = d.toLocaleDateString('sv-SE');
      const hasChips = !!el.querySelector('.v17-week-chip');
      el.classList.toggle('v192-day-empty', !hasChips);
      el.classList.toggle('v192-day-selected', selectedDayKey === key);
      el.dataset.v192Day = key;
      if (!el.dataset.v192ClickBound) {
        el.dataset.v192ClickBound = '1';
        el.addEventListener('click', () => {
          selectedDayKey = selectedDayKey === key ? '' : key;
          enhanceWeekCalendar();
          renderJobCardsV192();
        });
      }
    });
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
