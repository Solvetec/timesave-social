/* TimeSave Social V17.5 · Tagesmappen / Storys zum Teilen (WhatsApp Status & TikTok Stories) */
'use strict';
const v175Text = value => window.tsLanguage?.media(value) ?? value;
const v175Locale = () => window.tsLanguage?.get()==='en'?'en-GB':'de-DE';
const v175Format = (key, values) => v175Text(key).replace(/\{(\w+)\}/g,(match,name)=>Object.hasOwn(values,name)?String(values[name]):match);
let v175Data = null;
let v175Token = null, v175Request = 0;
let v175SelectedDay = '';

function v175IsoToday() {
  return new Date().toLocaleDateString('sv-SE');
}

function v175Today() {
  const today = v175IsoToday();
  if ($('v175StartDate')) $('v175StartDate').value = today;
  v175SelectedDay = today;
  v175Load();
}

function v175ChangeStart() {
  v175SelectedDay = $('v175StartDate')?.value || v175IsoToday();
  v175Load();
}

async function v175Load() {
  if (!auth) return;
  const token=auth, request=++v175Request;
  const start = $('v175StartDate')?.value || v175IsoToday();
  if ($('v175StartDate') && !$('v175StartDate').value) $('v175StartDate').value = start;
  const days = Number($('v175Range')?.value || 7);
  try {
    const res = await api('/api/storykit?start=' + encodeURIComponent(start) + '&days=' + encodeURIComponent(days));
    if(auth!==token || request!==v175Request)return;
    v175Data = res; v175Token=token;
    const openTotal = (res.whatsapp_open || 0) + (res.tiktok_open || 0);
    if ($('v175NavCount')) $('v175NavCount').textContent = String(openTotal);
    v175RenderStats();
    if (!v175SelectedDay || !res.days.some(d => d.date === v175SelectedDay)) {
      v175SelectedDay = res.days.find(d => d.total > 0)?.date || res.days[0]?.date || start;
    }
    v175RenderDays();
    v175RenderSelectedDay();
  } catch (e) {
    if(auth!==token || request!==v175Request)return;
    if ($('v175QuickStats')) $('v175QuickStats').textContent = '⚠ ' + e.message;
  }
}

function v175RenderStats(){
  if (!v175Data || v175Token!==auth || !auth) return;
  const el=$('v175QuickStats');
  if(el)el.textContent=v175Format('{total} Story-Vorlage(n) im Zeitraum · WhatsApp offen: {wa} · TikTok-Story offen: {tt}',{total:v175Data.total,wa:v175Data.whatsapp_open,tt:v175Data.tiktok_open});
}
function v175RenderDays() {
  const bar = $('v175Daybar');
  if (!bar || !v175Data || !auth || v175Token!==auth) return;
  const scrollLeft = bar.scrollLeft;
  const focusedDay = bar.contains(document.activeElement) ? document.activeElement.dataset.day : null;
  bar.innerHTML = v175Data.days.map(d => {
    const dt = new Date(d.date + 'T12:00:00');
    const open = d.whatsapp_open + d.tiktok_open;
    return `<button type="button" class="v175-daybtn ${d.date === v175SelectedDay ? 'selected' : ''}" data-day="${esc(d.date)}" aria-pressed="${d.date === v175SelectedDay}">` +
      `<strong>${dt.toLocaleDateString(v175Locale(), { weekday: 'short', day: '2-digit', month: '2-digit' })}</strong>` +
      `<small>${d.total} ${d.total === 1 ? v175Text('Datei') : v175Text('Dateien')}${open ? ' · ' + open + v175Text(' offen') : ''}</small></button>`;
  }).join('');
  const buttons = [...bar.querySelectorAll('[data-day]')];
  const selected = buttons.find(b => b.dataset.day === v175SelectedDay);
  bar.scrollLeft = scrollLeft;
  const restore = focusedDay ? buttons.find(b => b.dataset.day === focusedDay) || selected : null;
  if (restore) restore.focus({preventScroll:true});
  // Only scroll the day strip, never the surrounding page.
  const reveal = button => {
    if (!button || !bar.clientWidth) return;
    const outer = bar.getBoundingClientRect(), inner = button.getBoundingClientRect();
    const inset = 5;
    if (inner.left < outer.left + inset) bar.scrollLeft += inner.left - outer.left - inset;
    else if (inner.right > outer.right - inset) bar.scrollLeft += inner.right - outer.right + inset;
  };
  reveal(restore || selected);
  buttons.forEach(b => b.addEventListener('click', () => {
    v175SelectedDay = b.dataset.day;
    // Keep the existing buttons, focus and horizontal scroll position.
    buttons.forEach(candidate => {
      const active = candidate === b;
      candidate.classList.toggle('selected', active);
      candidate.setAttribute('aria-pressed', String(active));
    });
    reveal(b);
    v175RenderSelectedDay();
  }));
}

function v175RenderSelectedDay() {
  const cards = $('v175Cards');
  if (!cards || !v175Data || !auth || v175Token!==auth) return;
  const dayObj = v175Data.days.find(d => d.date === v175SelectedDay);
  if ($('v175CurrentDay')) {
    const dt = v175SelectedDay ? new Date(v175SelectedDay + 'T12:00:00') : new Date();
    $('v175CurrentDay').textContent = dt.toLocaleDateString(v175Locale(), { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
  }
  if ($('v175Zip')) $('v175Zip').disabled = !dayObj || !dayObj.items.length;
  if (!dayObj || !dayObj.items.length) {
    cards.innerHTML = `<p class="v17-empty">${esc(v175Text('Für diesen Tag sind noch keine geplanten Beiträge vorhanden.'))}</p>`;
    return;
  }
  cards.innerHTML = dayObj.items.map(item =>
    `<div class="v175-card">` +
    `<div class="v175-card-thumb"><img data-sk-thumb="${esc(item.media_id)}" alt="${esc(v175Text("Vorschau"))}"></div>` +
    `<div class="v175-card-body">` +
    `<div class="v17-flex"><strong>${esc(item.time)} · ${esc(item.filename)}</strong><span class="pill">${esc(item.platforms.join(', '))}</span></div>` +
    (item.caption ? `<p class="v175-card-caption">${esc(item.caption)}</p>` : '') +
    `<div class="v175-card-actions">` +
    `<button type="button" data-sk-share="whatsapp" data-sk-media="${esc(item.media_id)}" data-sk-cap="${esc(item.caption)}">${esc(v175Text("💚 Status vorbereiten"))}</button>` +
    `<button type="button" class="outline" data-sk-share="tiktok" data-sk-media="${esc(item.media_id)}" data-sk-cap="${esc(item.caption)}">${esc(v175Text("🎵 TikTok-Story teilen"))}</button>` +
    (item.caption ? `<button type="button" class="outline" data-sk-copy="${esc(item.caption)}">${esc(v175Text("📋 Text kopieren"))}</button>` : '') +
    `</div>` +
    `<div class="v175-checks">` +
    `<label><input type="checkbox" data-sk-done="whatsapp_status" data-sk-key="${esc(item.key)}" ${item.channels.whatsapp_status ? 'checked' : ''}> ${esc(v175Text("WhatsApp-Status erledigt"))}</label>` +
    `<label><input type="checkbox" data-sk-done="tiktok_story" data-sk-key="${esc(item.key)}" ${item.channels.tiktok_story ? 'checked' : ''}> ${esc(v175Text("TikTok-Story erledigt"))}</label>` +
    `</div></div></div>`
  ).join('');
  cards.querySelectorAll('[data-sk-thumb]').forEach(img => loadImageInto(img, img.dataset.skThumb));
  cards.querySelectorAll('[data-sk-share]').forEach(b => b.addEventListener('click', () => {
    if (typeof v178OpenShare === 'function') v178OpenShare(b.dataset.skMedia, b.dataset.skShare, b.dataset.skCap || '');
    else downloadMedia(b.dataset.skMedia);
  }));

  cards.querySelectorAll('[data-sk-copy]').forEach(b => b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.skCopy); toast(v175Text("Begleittext kopiert.")); }
    catch { toast(v175Text("Kopieren im Browser blockiert."), true); }
  }));
  cards.querySelectorAll('[data-sk-done]').forEach(cb => cb.addEventListener('change', async () => {
    try {
      await json('/api/storykit/' + encodeURIComponent(cb.dataset.skKey) + '/complete', {
        date: v175SelectedDay,
        channel: cb.dataset.skDone,
        done: cb.checked,
      });
      await v175Load();
    } catch (e) {
      cb.checked = !cb.checked;
      toast(e.message, true);
    }
  }));
}

async function v175CopyDayLink() {
  const url = (window.timesavePublicOrigin||location.origin) + '/?storykit=' + encodeURIComponent(v175SelectedDay || v175IsoToday());
  try { await navigator.clipboard.writeText(url); toast(v175Text("Tageslink kopiert: ") + url); }
  catch { toast(url); }
}

async function v175DownloadDay() {
  const day = v175SelectedDay || v175IsoToday();
  try {
    const resp = await fetch('/api/storykit/' + encodeURIComponent(day) + '/zip', { headers: { 'X-Admin-Token': auth } });
    if (!resp.ok) {
      let msg = v175Text("ZIP konnte nicht erstellt werden.");
      try { const b = await resp.json(); if (b.detail) msg = b.detail; } catch {}
      throw new Error(msg);
    }
    const blob = await resp.blob();
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'TimeSave_Social_Storys_' + day + '.zip';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    toast(v175Text("Tagespaket heruntergeladen."));
  } catch (e) {
    toast(e.message, true);
  }
}

const v175PrevRefresh = refresh;
refresh = async function() {
  const res = await v175PrevRefresh();
  v175Load();
  return res;
};


async function v207MarkAllWhatsAppDone() {
  if (!v175Data || !v175SelectedDay || !auth || v175Token!==auth) return;
  const dayObj = v175Data.days.find(d => d.date === v175SelectedDay);
  if (!dayObj || !dayObj.items.length) return;
  const openItems = dayObj.items.filter(it => !it.channels.whatsapp_status);
  if (!openItems.length) {
    toast(v175Text("Alle WhatsApp-Status-Beiträge dieses Tages sind bereits abgehakt."));
    return;
  }
  try {
    for (const item of openItems) {
      await json('/api/storykit/' + encodeURIComponent(item.key) + '/complete', {
        date: v175SelectedDay,
        channel: 'whatsapp_status',
        done: true,
      });
    }
    await v175Load();
    toast(v175Format('✓ {count} WhatsApp-Status-Beitrag/Beiträge als erledigt markiert.',{count:openItems.length}));
  } catch (e) {
    toast(e.message, true);
  }
}

document.addEventListener('ts-language-change',()=>{if(!auth||v175Token!==auth||!v175Data)return;v175RenderStats();v175RenderDays();v175RenderSelectedDay();});
