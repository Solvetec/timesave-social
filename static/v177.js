/* TimeSave Social V17.7 + V17.9 · Full-Length Video Editor, Multi-Text Timeline & Draggable Overlay */
'use strict';

function v177MakeLayer(start = 0, end = 5) {
  return {
    title: '',
    subtitle: '',
    badge: '',
    title_color: '#ffffff',
    box_color: '#000000',
    font_family: 'Arial',
    bold: true,
    stroke: true,
    outline_color: "#000000",
    outline_width: 2,
    shadow_color: "#000000", shadow_strength: 0, glow_strength: 0, text_fade: 0,
    position: 'center',
    x_pct: 50,
    y_pct: 50,
    box_opacity: 0,
    text_scale: 100,
    start_seconds: start,
    end_seconds: end,
  };
}

let v210VidSnapX = null;
let v210VidSnapY = null;

function v210SetVidColor(target, hex) {
  if (target === 'box') {
    if ($('v210VideoBoxColor')) $('v210VideoBoxColor').value = hex;
    if ($('v179BoxOpacity') && Number($('v179BoxOpacity').value) === 0) $('v179BoxOpacity').value = '78';
  } else {
    if ($('v9VideoColor')) $('v9VideoColor').value = hex;
  }
  v177SyncInputsToLayer();
}

const v177State = window.v177State = {
  layers: [],
  activeIndex: -1,
  duration: 0,
  isVideo: false,
  rendering: false,
};

function v177FmtClock(sec) {
  const s = Math.max(0, Math.floor(Number(sec) || 0));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return String(m).padStart(2, '0') + ':' + String(r).padStart(2, '0');
}

function v177TrimOffset(){return document.querySelector('input[name="v177LengthMode"]:checked')?.value==='trim' ? Math.max(0,Number($('v9VideoTrim')?.value)||0):0;}
function v177ClipLength(){return v177TrimOffset() || document.querySelector('input[name="v177LengthMode"]:checked')?.value==='trim' ? Math.min(Math.max(0,v177State.duration-v177TrimOffset()),Number($('v9VideoDuration')?.value)||v177State.duration) : v177State.duration;}
function v177CurrentLayer() {
  return v177State.layers[v177State.activeIndex] || v177State.layers[0];
}

function v177LoadLayerToInputs() {
  const editor = $('v177LayerEditor');
  const dupBtn = $('v1725DupLayer');
  const layer = v177State.layers[v177State.activeIndex];
  if ($('v177LayerCount')) $('v177LayerCount').textContent = v177State.layers.length + ' Textfeld(er)';
  if (!layer) {
    if (editor) editor.hidden = true;
    if (dupBtn) dupBtn.hidden = true;
    v177RenderLayerChips();
    v177RenderTimeline();
    v177PaintOverlay();
    return;
  }
  if (editor) editor.hidden = false;
  if (dupBtn) dupBtn.hidden = false;
  if ($('v177ActiveLayer')) $('v177ActiveLayer').textContent = 'Text ' + (v177State.activeIndex + 1) + ' bearbeiten';
  if ($('v177TextStart')) $('v177TextStart').value = String(layer.start_seconds ?? 0);
  if ($('v177TextEnd')) $('v177TextEnd').value = layer.end_seconds == null ? '' : String(layer.end_seconds);
  if ($('v9VideoTitle')) $('v9VideoTitle').value = layer.title || '';
  if ($('v9VideoSubtitle')) $('v9VideoSubtitle').value = layer.subtitle || '';
  if ($('v9VideoBadge')) $('v9VideoBadge').value = layer.badge || '';
  if ($('v9VideoPosition')) $('v9VideoPosition').value = layer.position || 'center';
  if ($('v9VideoColor')) $('v9VideoColor').value = layer.title_color || '#ffffff';
  if ($('v210VideoBoxColor')) $('v210VideoBoxColor').value = layer.box_color || '#0f1b33';
  if ($('v210VideoFont')) $('v210VideoFont').value = layer.font_family || 'Arial';
  if ($('v210VideoBold')) $('v210VideoBold').checked = layer.bold !== false;
  if ($('v2141OutlineColor')) $('v2141OutlineColor').value = layer.outline_color || '#000000';
  if ($('v2141OutlineWidth')) $('v2141OutlineWidth').value = String(layer.outline_width ?? 2);
  for (const [id,key,def] of [['ShadowColor','shadow_color','#000000'],['Shadow','shadow_strength',0],['Glow','glow_strength',0],['Fade','text_fade',0]]) if ($('v2142'+id)) $('v2142'+id).value=String(layer[key] ?? def);
  if ($('v210VideoStroke')) $('v210VideoStroke').checked = layer.stroke !== false;
  if ($('v179X')) $('v179X').value = String(layer.x_pct ?? 50);
  if ($('v179Y')) $('v179Y').value = String(layer.y_pct ?? 50);
  if ($('v179BoxOpacity')) $('v179BoxOpacity').value = String(layer.box_opacity ?? 78);
  if ($('v179FontScale')) $('v179FontScale').value = String(layer.text_scale ?? 100);
  if ($('v177RemoveLayer')) $('v177RemoveLayer').disabled = false;
  v177RenderLayerChips();
  v177RenderTimeline();
  v177PaintOverlay();
}

function v177SyncInputsToLayer() {
  const layer = v177CurrentLayer();
  if (!layer) { v177PaintOverlay(); return; }
  layer.start_seconds = Math.max(0, Number($('v177TextStart')?.value) || 0);
  const rawEnd = $('v177TextEnd')?.value;
  layer.end_seconds = rawEnd === '' ? null : Math.max(layer.start_seconds + 0.1, Number(rawEnd) || (layer.start_seconds + 5));
  layer.title = $('v9VideoTitle')?.value || '';
  layer.subtitle = $('v9VideoSubtitle')?.value || '';
  layer.badge = $('v9VideoBadge')?.value || '';
  layer.position = $('v9VideoPosition')?.value || 'center';
  layer.title_color = $('v9VideoColor')?.value || '#ffffff';
  layer.box_color = $('v210VideoBoxColor')?.value || '#0f1b33';
  layer.font_family = $('v210VideoFont')?.value || 'Arial';
  layer.bold = $('v210VideoBold') ? !!$('v210VideoBold').checked : true;
  layer.outline_color = $('v2141OutlineColor')?.value || '#000000';
  layer.outline_width = Number($('v2141OutlineWidth')?.value ?? 2);
  layer.shadow_color = $('v2142ShadowColor')?.value || '#000000';
  layer.shadow_strength = Number($('v2142Shadow')?.value || 0);
  layer.glow_strength = Number($('v2142Glow')?.value || 0);
  layer.text_fade = Math.min(2,Math.max(0,Number($('v2142Fade')?.value)||0));
  layer.stroke = $('v210VideoStroke') ? !!$('v210VideoStroke').checked : true;
  layer.x_pct = Number($('v179X')?.value || 50);
  layer.y_pct = Number($('v179Y')?.value || 50);
  layer.box_opacity = Number($('v179BoxOpacity')?.value ?? 78);
  layer.text_scale = Number($('v179FontScale')?.value ?? 100);
  v177RenderLayerChips();
  v177RenderTimeline();
  v177PaintOverlay();
}

function v177RenderLayerChips() {
  const root = $('v177LayerList');
  if (!root) return;
  const markup = v177State.layers.map((l, idx) =>
    `<button type="button" class="v177-layer-chip ${idx === v177State.activeIndex ? 'active' : ''}" data-layer-idx="${idx}">Text ${idx + 1}${l.title ? ': ' + esc(l.title.slice(0, 14)) : ''}</button>`
  ).join('');
  if (root.dataset.renderedMarkup === markup) return;
  root.dataset.renderedMarkup = markup;
  root.innerHTML = markup;
  root.querySelectorAll('[data-layer-idx]').forEach(b => b.addEventListener('click', () => {
    v177State.activeIndex = Number(b.dataset.layerIdx);
    v177LoadLayerToInputs();
    const vid = $('v9PreviewVideo');
    if (v177State.isVideo && vid && Number.isFinite(v177CurrentLayer().start_seconds)) {
      v177SeekTo(v177TrimOffset()+v177CurrentLayer().start_seconds);
    }
  }));
}

function v177RenderTimeline() {
  const root = $('v177Timeline');
  if (!root) return;
  if (!v177State.layers.length) {
    if (root.dataset.renderedMarkup === 'empty') return;
    root.dataset.renderedMarkup = 'empty';
    root.innerHTML = '<small style="opacity:.75;">Noch keine Textfelder hinzugefügt. Klicke im Bereich „Texte“ auf „+ Text hinzufügen“.</small>';
    return;
  }
  const total = Math.max(0.1, v177State.isVideo ? (v177ClipLength() || 10) : (Number($('v177PhotoSeconds')?.value) || 8));
  const markup = v177State.layers.map((l, idx) => {
    const start = Math.max(0, Math.min(total, Number(l.start_seconds) || 0));
    const end = Math.max(start + 0.2, Math.min(total, l.end_seconds != null ? Number(l.end_seconds) : total));
    const leftPct = (start / total) * 100;
    const widthPct = Math.min(100-leftPct, Math.max(0, ((end - start) / total) * 100));
    const label = (l.title || l.subtitle || 'Text ' + (idx + 1)).slice(0, 24);
    return `<div class="v177-tl-bar ${idx === v177State.activeIndex ? 'active' : ''}" data-tl-idx="${idx}">` +
      `<div class="v177-tl-seg" style="left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%">${esc(label)} (${start.toFixed(1)}–${end.toFixed(1)}s)</div></div>`;
  }).join('');
  if (root.dataset.renderedMarkup === markup) return;
  root.dataset.renderedMarkup = markup;
  root.innerHTML = markup;
  root.querySelectorAll('[data-tl-idx]').forEach(bar => bar.addEventListener('click', () => {
    v177State.activeIndex = Number(bar.dataset.tlIdx);
    v177LoadLayerToInputs();
    const vid = $('v9PreviewVideo');
    if (v177State.isVideo && vid) v177SeekTo(v177TrimOffset()+(v177CurrentLayer().start_seconds || 0));
  }));
}

// A small canvas reuses the already decoded preview, without a second video stream.
let v2194BlurKey = null;
function v2194PaintBlur(mode, filter) {
  const canvas = $('v2194BlurCanvas');
  if (!canvas) return;
  const source = v177State.isVideo ? $('v9PreviewVideo') : $('v9PreviewImage');
  const width = source?.videoWidth || source?.naturalWidth || 0;
  const height = source?.videoHeight || source?.naturalHeight || 0;
  const valid = mode === 'blur' && source && !source.hidden && width && height &&
    v9PreviewAuth === auth && v9LoadedSource === $('v9VideoSource')?.value &&
    (!v177State.isVideo || source.readyState >= 2);
  if (!valid) { canvas.hidden = true; v2194BlurKey = null; return; }
  const rot = Number($('v1724Rotation')?.value || 0);
  const mirror = !!$('v1724Mirror')?.checked;
  const swapped = Math.abs(rot % 180) === 90;
  canvas.style.width = swapped ? '100cqh' : '100%';
  canvas.style.height = swapped ? '100cqw' : '100%';
  canvas.style.transform = `translate(-50%, -50%) scaleX(${mirror ? -1 : 1}) rotate(${rot}deg)`;
  canvas.style.filter = `blur(2.2cqw) ${filter}`;
  const key = JSON.stringify([v9LoadedSource, source.currentSrc || source.src, source.currentTime || 0, width, height]);
  if (key !== v2194BlurKey) {
    const scale = Math.min(1, 320 / Math.max(width, height));
    const w = Math.max(1, Math.round(width * scale)), h = Math.max(1, Math.round(height * scale));
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    try {
      const ctx = canvas.getContext('2d');
      if (!ctx) throw Error('Canvas nicht verfügbar');
      ctx.drawImage(source, 0, 0, w, h);
      v2194BlurKey = key;
    } catch (_) { canvas.hidden = true; v2194BlurKey = null; return; }
  }
  canvas.hidden = false;
}
function v2194VideoFilter(look, adjustments) {
  const looks = {normal:'',warm:'sepia(.10) saturate(1.1) brightness(1.025)',cool:'saturate(1.1) brightness(1.01) hue-rotate(8deg)',vivid:'saturate(1.35) brightness(1.015) contrast(1.08)',mono:'grayscale(1)'};
  return [looks[look] || '', `brightness(${1+adjustments.brightness/100}) contrast(${adjustments.contrast/100}) saturate(${adjustments.saturation/100})`].filter(Boolean).join(' ');
}

let v177PaintKey = null;
// Match the export's 3% safe margin, including the actual rendered box height.
function v2195TextCenter(value, boxPercent) {
  const half = Math.max(0, boxPercent) / 2;
  const requested = Number.isFinite(Number(value)) ? Number(value) : 50;
  return Math.max(3 + half, Math.min(97 - half, requested));
}
function v2195PositionText(frame, overlay) {
  if (!overlay || overlay.hidden || !frame.clientHeight) return;
  overlay.style.top = v2195TextCenter(Number(overlay.dataset.requestedY ?? 50), overlay.offsetHeight / frame.clientHeight * 100) + '%';
}
function v177PaintOverlay() {
  const frame = $('v9PreviewFrame');
  if (!frame) return;
  const fmt = $('v9VideoFormat')?.value || 'story';
  const bgMode = $('v179BackgroundMode')?.value || 'cover';
  const bgColor = $('v179BackgroundColor')?.value || '#221828';
  const look = $('v9VideoFilter')?.value || 'normal';
  const vid = $('v9PreviewVideo');
  const t = v177State.isVideo && vid ? (vid.currentTime || 0) : null;
  const trimMode = document.querySelector('input[name="v177LengthMode"]:checked')?.value === 'trim';
  const trimStart = trimMode ? Math.max(0, Number($('v9VideoTrim')?.value) || 0) : 0;
  const selected = v177CurrentLayer();
  const clipTime = t === null ? 0 : t - trimStart;
  const visible = v177State.layers.filter(l => clipTime >= (l.start_seconds || 0) && clipTime <= (l.end_seconds ?? Infinity));
  // While paused, keep the selected layer editable even outside its time window.
  const active = vid && !vid.paused && t !== null ? visible.at(-1) : selected;
  const extra = visible.filter(l => l !== active);
  const adjustments = v2135ColorValues();
  const decoration = v2141FrameValues();
  const key = JSON.stringify([fmt,bgMode,bgColor,look,active,extra,adjustments,decoration,v2163CropValues()]);
  const playing = t !== null && vid && !vid.paused;
  const clipEnd = t === null ? Number($('v177PhotoSeconds')?.value || 8) : v177ClipLength();
  function opacity(layer) {
    if (!playing || !layer) return 1;
    const start=layer.start_seconds || 0, end=Math.min(clipEnd || Infinity,layer.end_seconds ?? Infinity);
    const fade=Math.min(layer.text_fade || 0,(end-start)/2);
    return fade >= .04 ? Math.max(0,Math.min(1,(clipTime-start)/fade,(end-clipTime)/fade)) : 1;
  }
  function updateOpacity(){
    const main=$('v9PreviewOverlay'), badge=$('v9PreviewBadge');
    if(main)main.style.opacity=String(opacity(active));
    if(badge)badge.style.opacity=String(opacity(active));
    frame.querySelectorAll('.v2132-extra-layer').forEach((el,i)=>el.style.opacity=String(opacity(extra[i])));
  }
  const fCss = v2194VideoFilter(look, adjustments);
  v2194PaintBlur(bgMode, fCss);
  if (key === v177PaintKey) {updateOpacity();return;}
  v177PaintKey = key;
  const ratio = String(({story:9/16,portrait:4/5,square:1,landscape:16/9})[fmt] || 9/16);
  frame.style.setProperty('--preview-ratio', ratio);
  frame.style.aspectRatio = ratio;
  frame.closest('.v2137-stage')?.style.setProperty('--preview-ratio', ratio);
  frame.classList.toggle('square', fmt === 'square');
  frame.classList.toggle('portrait', fmt === 'portrait');
  frame.classList.toggle('landscape', fmt === 'landscape');
  const fit = bgMode === 'cover' ? 'cover' : 'contain';
  if ($('v9PreviewImage')) $('v9PreviewImage').style.objectFit = fit;
  if (vid) vid.style.objectFit = fit;
  const crop=v2163CropValues();
  for(const el of [vid,$('v9PreviewImage')]) if(el) el.style.objectPosition=fit==='cover'?`${crop.crop_x}% ${crop.crop_y}%`:'50% 50%';
  frame.style.background = bgMode === 'solid' ? bgColor : '';
  if ($('v9PreviewImage')) $('v9PreviewImage').style.filter = fCss;
  if (vid) vid.style.filter = fCss;
  frame.style.setProperty('--v2141-frame-width', decoration.frame_width + 'cqw');
  frame.style.setProperty('--v2141-frame-color', decoration.frame_color);
  frame.classList.toggle('v2141-framed', decoration.frame_width > 0);
  const overlay = $('v9PreviewOverlay'), badgeEl = $('v9PreviewBadge');
  function paintLayer(overlay, active, titleEl, subtitleEl) {
    if (!active || (!active.title?.trim() && !active.subtitle?.trim())) { overlay.hidden = true; return; }
    overlay.hidden = false;
    titleEl.textContent = active.title || '';
    subtitleEl.textContent = active.subtitle || '';
    titleEl.style.color = active.title_color || '#ffffff';
    subtitleEl.style.color = active.title_color || '#ffffff';
    const fam = active.font_family || 'Arial';
    const weight = active.bold !== false ? '700' : '400';
    const shadowParts=[], unit=100/720, color=active.shadow_color || '#000000';
    const sh=(active.shadow_strength || 0)*unit, glow=(active.glow_strength || 0)*unit;
    if(sh)shadowParts.push(`${sh}cqw ${sh}cqw ${sh*2}cqw ${color}`);
    if(glow)shadowParts.push(`0 0 ${glow*2}cqw ${color}`,`0 0 ${glow}cqw ${color}`);
    const shadow=shadowParts.join(', ') || 'none';
    const outline = active.stroke !== false ? (active.outline_width ?? 2) / 720 * 100 + 'cqw ' + (active.outline_color || '#000000') : '0 transparent';
    for (const el of [titleEl,subtitleEl]) { el.style.webkitTextStroke = outline; el.style.paintOrder = 'stroke fill'; }
    titleEl.style.fontFamily = '"' + fam + '", Arial, sans-serif';
    titleEl.style.fontWeight = weight;
    titleEl.style.textShadow = shadow;
    subtitleEl.style.fontFamily = '"' + fam + '", Arial, sans-serif';
    subtitleEl.style.fontWeight = weight;
    subtitleEl.style.textShadow = shadow;
    overlay.style.left = (active.x_pct ?? 50) + '%';
    overlay.dataset.requestedY = String(active.y_pct ?? 50);
    overlay.style.right = 'auto';
    overlay.style.bottom = 'auto';
    const scale = (active.text_scale ?? 100) / 100;
    overlay.style.left = Math.max(47, Math.min(53, active.x_pct ?? 50)) + '%';
    overlay.style.width = '88%';
    overlay.style.transform = 'translate(-50%, -50%)';
    const width = ({story:720,portrait:720,square:720,landscape:1280})[fmt] || 720;
    titleEl.style.fontSize = Math.max(1800 / width, 5.6 * scale) + 'cqw';
    subtitleEl.style.fontSize = Math.max(1500 / width, 5.6 * .68 * scale) + 'cqw';
    const alpha = Math.max(0, Math.min(1, (active.box_opacity ?? 78) / 100));
    const bHex = (active.box_color || '#0f1b33').replace('#', '');
    const br = Number.isFinite(parseInt(bHex.slice(0, 2), 16)) ? parseInt(bHex.slice(0, 2), 16) : 15;
    const bg = Number.isFinite(parseInt(bHex.slice(2, 4), 16)) ? parseInt(bHex.slice(2, 4), 16) : 27;
    const bb = Number.isFinite(parseInt(bHex.slice(4, 6), 16)) ? parseInt(bHex.slice(4, 6), 16) : 51;
    overlay.style.background = `rgba(${br}, ${bg}, ${bb}, ${alpha.toFixed(2)})`;
    v2195PositionText(frame, overlay);
  }
  if (overlay) paintLayer(overlay,active,$('v9PreviewTitle'),$('v9PreviewSubtitle'));
  frame.querySelectorAll('.v2132-extra-layer').forEach(el => el.remove());
  for (const layer of extra) {
    const el = document.createElement('div');
    el.className = 'v9-preview-overlay v2132-extra-layer';
    const title = document.createElement('strong'), sub = document.createElement('span');
    el.append(title,sub);
    frame.insertBefore(el,overlay);
    paintLayer(el,layer,title,sub);
  }
  if (badgeEl) {
    const bText = active?.badge?.trim() || '';
    badgeEl.textContent = bText;
    badgeEl.hidden = !bText;
  }
  updateOpacity();
}

function v177UpdateLengthPanels() {
  const mode = document.querySelector('input[name="v177LengthMode"]:checked')?.value || 'full';
  if ($('v177TrimControls')) $('v177TrimControls').hidden = !v177State.isVideo || mode !== 'trim';
  if ($('v177PhotoControls')) $('v177PhotoControls').hidden = v177State.isVideo;
  if ($('v177VideoStatus')) {
    $('v177VideoStatus').textContent = v177State.isVideo
      ? (mode === 'trim' ? 'Freiwilliger Ausschnitt' : 'Komplettes Video bleibt erhalten')
      : 'Foto → Video (' + (Number($('v177PhotoSeconds')?.value) || 8) + ' s)';
  }
}

// Override v9PreviewVideoUpdate & v9ChooseVideoSource cleanly
v9PreviewVideoUpdate = function() {
  v177SyncInputsToLayer();
  v177UpdateLengthPanels();
};
// Format and background are independent of text layers.
$('v9VideoFormat')?.addEventListener('change', v177PaintOverlay);

const v177PrevChooseSource = v9ChooseVideoSource;
v9ChooseVideoSource = async function() {
  const id = $('v9VideoSource')?.value;
  if (id && id === v9LoadedSource && v9VideoPreviewURL && v9PreviewAuth===auth) { v177PaintOverlay(); return; }
  if(id && v9PreviewRequest && id===v9PendingSource && v9PreviewAuth===auth)return;
  if (id && id === v9LoadedSource && v9VideoPreviewURL && v9PreviewAuth === auth) { await v177PrevChooseSource(); return; }
  if (id && v9PreviewRequest && id === v9PendingSource && v9PreviewAuth === auth) return;
  const item = media.find(m => m.id === id);
  v177CancelSeek();
  if ($('v2194BlurCanvas')) $('v2194BlurCanvas').hidden = true;
  v2194BlurKey = null;
  v177State.isVideo = item?.mime === 'video/mp4';
  v177PaintKey = null;
  v177State.duration = 0;
  if ($('v177ClockNow')) $('v177ClockNow').textContent = '0:00';
  if ($('v177ClockTotal')) $('v177ClockTotal').textContent = '0:00';
  if ($('v177Scrubber')) { $('v177Scrubber').max = '1'; $('v177Scrubber').value = '0'; $('v177Scrubber').disabled = true; }
  if ($('tsCutTimeline')) $('tsCutTimeline').hidden = true;
  if ($('v9VideoTrim')) $('v9VideoTrim').value = '0';
  v177UpdateLengthPanels();
  if ($('v177LengthInfo')) $('v177LengthInfo').textContent = item ? (v177State.isVideo ? 'Lade Videodauer …' : 'Foto ausgewählt') : 'Video auswählen';
  v177RenderTimeline();
  await v177PrevChooseSource();
  if ($('v9VideoSource')?.value !== id) return;
  v177PaintOverlay();
};

// Coalesce playback events to at most one overlay paint per browser frame.
let v177PlaybackPaintFrame = null;
function v177SchedulePlaybackPaint() {
  if (v177PlaybackPaintFrame !== null) return;
  v177PlaybackPaintFrame = requestAnimationFrame(() => {
    v177PlaybackPaintFrame = null;
    v177PaintOverlay();
  });
}
function v177CancelPlaybackPaint() {
  if (v177PlaybackPaintFrame !== null) cancelAnimationFrame(v177PlaybackPaintFrame);
  v177PlaybackPaintFrame = null;
}

// Video player transport wiring
$('v9PreviewImage')?.addEventListener('load', v177PaintOverlay);
$('v9PreviewVideo')?.addEventListener('loadeddata', v177PaintOverlay);
for (const el of [$('v9PreviewVideo'), $('v9PreviewImage')]) el?.addEventListener('error', () => { if ($('v2194BlurCanvas')) $('v2194BlurCanvas').hidden = true; v2194BlurKey = null; });
const v177Vid = $('v9PreviewVideo');
if (v177Vid) {
  v177Vid.addEventListener('loadedmetadata', () => {
    v177State.duration = Number.isFinite(v177Vid.duration) ? v177Vid.duration : 0;
    if ($('v177ClockTotal')) $('v177ClockTotal').textContent = v177FmtClock(v177State.duration);
    if ($('v177Scrubber')) { $('v177Scrubber').max = String(v177State.duration || 1); $('v177Scrubber').disabled = !(v177State.duration > 0); v177ShowPosition(v177Vid.currentTime || 0); }
    if ($('v177LengthInfo')) $('v177LengthInfo').textContent = 'Originaldauer: ' + v177FmtClock(v177State.duration);
    if ($('v9VideoDuration') && v177State.duration > 0) $('v9VideoDuration').value = String(Math.min(Math.round(v177State.duration * 10) / 10, 14400));
    v177RenderTimeline();
    if (typeof v1724ApplyPreviewTransform === 'function') v1724ApplyPreviewTransform();
  });
  v177Vid.addEventListener('timeupdate', () => {
    if (!v177Scrubbing && v177PendingSeek === null && !v177SeekFrame && !v177Vid.seeking) v177ShowPosition(v177Vid.currentTime);
    v177SchedulePlaybackPaint();
  });
  v177Vid.addEventListener('seeked', () => { v177CancelPlaybackPaint(); v177FlushSeek(); if (!v177Scrubbing && !v177SeekFrame && !v177Vid.seeking && v177PendingSeek === null) v177ShowPosition(v177Vid.currentTime); v177PaintOverlay(); });
  v177Vid.addEventListener('play', () => { v177PaintOverlay(); if ($('v177PlayPause')) $('v177PlayPause').textContent = '⏸ Pause'; });
  v177Vid.addEventListener('pause', () => { v177CancelPlaybackPaint(); if ($('v177PlayPause')) $('v177PlayPause').textContent = '▶ Abspielen'; v177PaintOverlay(); });
}

$('v177PlayPause')?.addEventListener('click', () => {
  if (!v177Vid || !v177State.isVideo) return;
  if (v177Vid.paused) v177Vid.play().catch(e => toast(tsMediaT("Wiedergabe nicht möglich: ","Unable to play: ")+e.message,true));
  else v177Vid.pause();
});
// A single transport path for slider, buttons and keyboard. Ignore stale sources.
let v177SeekFrame = 0, v177Scrubbing = false, v177PendingSeek = null, v177SliderTarget = null;
function v177CancelSeek() {
  cancelAnimationFrame(v177SeekFrame); v177SeekFrame = 0; v177Scrubbing = false; v177PendingSeek = null; v177SliderTarget = null;
}
function v177CanSeek() {
  return !!(v177Vid && v177State.isVideo && !v177Vid.hidden &&
    v9LoadedSource && v9LoadedSource === $('v9VideoSource')?.value &&
    v9PreviewAuth === auth && Number.isFinite(v177Vid.duration) && v177Vid.duration > 0);
}
function v177ShowPosition(position) {
  const clock = $('v177ClockNow'), slider = $('v177Scrubber');
  const label = v177FmtClock(position);
  if (clock && clock.textContent !== label) clock.textContent = label;
  if (slider) {
    if (Number(slider.value) !== position) slider.value = String(position);
    if (slider.getAttribute('aria-valuetext') !== label) slider.setAttribute('aria-valuetext', label);
  }
}
function v177FlushSeek() {
  const pending = v177PendingSeek;
  if (!pending) return;
  if (!v177CanSeek() || pending.source !== v177Vid.currentSrc || pending.id !== v9LoadedSource || pending.session !== auth) { v177PendingSeek = null; return; }
  if (v177Vid.seeking) return;
  v177PendingSeek = null;
  v177SeekTo(pending.position);
}
function v177SeekTo(target) {
  if (!v177CanSeek() || !Number.isFinite(target)) return false;
  const position = Math.min(v177Vid.duration, Math.max(0, target));
  if (v177Vid.seeking) {
    v177PendingSeek = {position, source:v177Vid.currentSrc, id:v9LoadedSource, session:auth};
  } else {
    v177PendingSeek = null;
    try { if (Math.abs(v177Vid.currentTime-position) > .001) v177Vid.currentTime = position; } catch (_) { return false; }
  }
  v177ShowPosition(position);
  return true;
}
function v177SeekBy(delta) {
  if (!v177CanSeek()) return false;
  const base = v177SliderTarget ?? v177PendingSeek?.position ?? v177Vid.currentTime;
  if (!Number.isFinite(delta)) return false;
  v177CancelSeek(); return v177SeekTo(base + delta);
}
$('v177Back5')?.addEventListener('click', () => v177SeekBy(-5));
$('v177Next5')?.addEventListener('click', () => v177SeekBy(5));
$('v177Scrubber')?.addEventListener('pointerdown',()=>{v177Scrubbing=true;});
window.addEventListener('pointerup',()=>{v177Scrubbing=false;});
function v177FinishScrub() {
  const target = v177SliderTarget ?? v177PendingSeek?.position;
  v177CancelSeek();
  if (target != null && v177CanSeek()) v177SeekTo(target);
  else if (v177CanSeek()) v177ShowPosition(v177Vid.currentTime);
}
window.addEventListener('pointercancel',v177FinishScrub);
window.addEventListener('blur',v177FinishScrub);
function v177ResetTransport() {
  v177CancelPlaybackPaint(); v177CancelSeek(); v177State.duration = 0;
  const slider = $('v177Scrubber'), total = $('v177ClockTotal'), play = $('v177PlayPause');
  if (slider) { slider.max = '1'; slider.disabled = true; }
  if (total) total.textContent = v177FmtClock(0);
  if (play) play.textContent = '▶ Abspielen';
  v177ShowPosition(0);
}
for (const event of ['emptied','error']) v177Vid?.addEventListener(event,v177ResetTransport);
$('v177Scrubber')?.addEventListener('input', () => {
  if (!v177CanSeek()) return;
  const target = Number($('v177Scrubber').value);
  if (!Number.isFinite(target)) return;
  v177SliderTarget = target;
  v177ShowPosition(target);
  const source = v177Vid?.currentSrc, id = v9LoadedSource, session = auth;
  cancelAnimationFrame(v177SeekFrame);
  v177SeekFrame = requestAnimationFrame(() => {
    v177SeekFrame = 0; v177SliderTarget = null;
    if (source && source === v177Vid?.currentSrc && id === v9LoadedSource && session === auth) v177SeekTo(target);
  });
});
$('v177Scrubber')?.addEventListener('change', () => {
  const target = Number($('v177Scrubber').value);
  v177CancelSeek(); v177SeekTo(target);
});

document.querySelectorAll('input[name="v177LengthMode"]').forEach(r => r.addEventListener('change', ()=>{v177UpdateLengthPanels();v177RenderTimeline();v177PaintOverlay();}));
$('v177PhotoSeconds')?.addEventListener('input', () => { v177UpdateLengthPanels(); v177RenderTimeline(); });

$('v177AddLayer')?.addEventListener('click', () => {
  const start = v177State.isVideo && v177Vid ? Math.max(0,Math.round((v177Vid.currentTime-v177TrimOffset()) * 10) / 10) : 0;
  if (v177State.layers.length >= 50) { toast(tsMediaT("Maximal 50 Texte möglich.","Up to 50 text overlays are supported."),true); return; }
  const limit = v177ClipLength();
  v177State.layers.push(v177MakeLayer(limit > 0 && start >= limit - 0.1 ? 0 : start, null));
  v177State.activeIndex = v177State.layers.length - 1;
  v177LoadLayerToInputs();
});
$('v177RemoveLayer')?.addEventListener('click', () => {
  if (!v177State.layers.length) return;
  v177State.layers.splice(v177State.activeIndex, 1);
  v177State.activeIndex = v177State.layers.length ? Math.max(0, v177State.activeIndex - 1) : -1;
  v177LoadLayerToInputs();
});
$('v177UsePlayhead')?.addEventListener('click', () => {
  const t = v177State.isVideo && v177Vid ? Math.max(0,Math.round((v177Vid.currentTime-v177TrimOffset()) * 10) / 10) : 0;
  if ($('v177TextStart')) $('v177TextStart').value = String(t);
  if ($('v177TextEnd') && $('v177TextEnd').value !== '' && Number($('v177TextEnd').value) <= t) {
    const maxD = v177ClipLength() || (t + 5);
    $('v177TextEnd').value = String(Math.round(Math.min(maxD, t + 5) * 10) / 10);
  }
  v177SyncInputsToLayer();
});
$('v177AddFive')?.addEventListener('click', () => {
  const start = Number($('v177TextStart')?.value) || 0;
  const maxD = v177State.isVideo && v177State.duration > 0 ? v177ClipLength() : 14400;
  if ($('v177TextEnd')) $('v177TextEnd').value = String(Math.round(Math.min(maxD, start + 5) * 10) / 10);
  v177SyncInputsToLayer();
});

['v177TextStart', 'v177TextEnd', 'v179X', 'v179Y', 'v179BoxOpacity', 'v179FontScale', 'v179BackgroundMode', 'v179BackgroundColor'].forEach(id => {
  $(id)?.addEventListener('input', v177SyncInputsToLayer);
  $(id)?.addEventListener('change', v177SyncInputsToLayer);
});
$('v9VideoPosition')?.addEventListener('change', () => {
  const map = { top: 24, center: 50, bottom: 76 };
  const y = map[$('v9VideoPosition').value];
  if (y && $('v179Y')) $('v179Y').value = String(y);
  v177SyncInputsToLayer();
});
$('v179CenterText')?.addEventListener('click', () => {
  if ($('v179X')) $('v179X').value = '50';
  if ($('v179Y')) $('v179Y').value = '50';
  v177SyncInputsToLayer();
});

// Direct drag & keyboard positioning on the preview overlay with Center & Horizontal Snap Lines
function v210UpdateVidSnapGuides(xSnap, ySnap) {
  const frame = $('v9PreviewFrame');
  if (!frame) return;
  let gx = $('v210VidGuideX'), gy = $('v210VidGuideY');
  if (!gx) {
    gx = document.createElement('div');
    gx.id = 'v210VidGuideX';
    gx.style.cssText = 'position:absolute;top:0;bottom:0;width:2px;background:#f5c451;box-shadow:0 0 6px rgba(0,0,0,.85);pointer-events:none;z-index:25;';
    frame.appendChild(gx);
  }
  if (!gy) {
    gy = document.createElement('div');
    gy.id = 'v210VidGuideY';
    gy.style.cssText = 'position:absolute;left:0;right:0;height:2px;background:#f5c451;box-shadow:0 0 6px rgba(0,0,0,.85);pointer-events:none;z-index:25;';
    frame.appendChild(gy);
  }
  gx.hidden = xSnap === null;
  if (xSnap !== null) gx.style.left = xSnap + '%';
  gy.hidden = ySnap === null;
  if (ySnap !== null) gy.style.top = ySnap + '%';
}

const v177Overlay = $('v9PreviewOverlay');
if (typeof ResizeObserver !== 'undefined' && $('v9PreviewFrame')) {
  const frame = $('v9PreviewFrame');
  const observer = new ResizeObserver(() => {
    v2195PositionText(frame, $('v9PreviewOverlay'));
    frame.querySelectorAll('.v2132-extra-layer').forEach(el => v2195PositionText(frame, el));
  });
  observer.observe(frame);
  if (v177Overlay) observer.observe(v177Overlay);
}
if (v177Overlay) {
  let dragging = false, dragOrigin = null;
  const setFromEvent = ev => {
    const rect = $('v9PreviewFrame').getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    let x = Math.max(47, Math.min(53, Math.round(dragOrigin.x + (ev.clientX - dragOrigin.clientX) / rect.width * 100)));
    let y = Math.max(5, Math.min(95, Math.round(dragOrigin.y + (ev.clientY - dragOrigin.clientY) / rect.height * 100)));
    let snapX = null, snapY = null;
    const xTargets = [50, ...v177State.layers.filter((_, i) => i !== v177State.activeIndex).map(l => Math.max(47, Math.min(53, l.x_pct ?? 50)))];
    const yTargets = [50, 25, 75, ...v177State.layers.filter((_, i) => i !== v177State.activeIndex).map(l => l.y_pct ?? 50)];
    for (const tx of xTargets) { if (Math.abs(x - tx) <= 2) { x = tx; snapX = tx; break; } }
    for (const ty of yTargets) { if (Math.abs(y - ty) <= 2) { y = ty; snapY = ty; break; } }
    v210UpdateVidSnapGuides(snapX, snapY);
    if ($('v179X')) $('v179X').value = String(x);
    if ($('v179Y')) $('v179Y').value = String(y);
    v177SyncInputsToLayer();
  };
  v177Overlay.addEventListener('pointerdown', ev => {
    if (!ev.isPrimary || ev.button !== 0) return;
    if (v177Vid && !v177Vid.paused) { v177Vid.pause(); return; }
    dragging = false;
    dragOrigin = {id:ev.pointerId,clientX:ev.clientX,clientY:ev.clientY,x:parseFloat(v177Overlay.style.left) || 50,y:parseFloat(v177Overlay.style.top) || 50,layer:v177CurrentLayer(),source:$('v9VideoSource')?.value,session:auth};
    v177Overlay.setPointerCapture(ev.pointerId);
  });
  v177Overlay.addEventListener('pointermove', ev => {
    if (!dragOrigin || dragOrigin.id !== ev.pointerId) return;
    if (dragOrigin.layer !== v177CurrentLayer() || dragOrigin.source !== $('v9VideoSource')?.value || dragOrigin.session !== auth) {
      dragging = false; dragOrigin = null; v210UpdateVidSnapGuides(null, null); return;
    }
    if (!dragging && Math.hypot(ev.clientX-dragOrigin.clientX,ev.clientY-dragOrigin.clientY) >= 6) dragging = true;
    if (dragging) setFromEvent(ev);
  });
  v177Overlay.addEventListener('pointerup', ev => {
    if (dragOrigin?.id !== ev.pointerId) return;
    const tap = !dragging;
    dragging = false; dragOrigin = null; v210UpdateVidSnapGuides(null, null);
    if (tap) v177Overlay.dispatchEvent(new Event('v2136-edit-text'));
  });
  const cancelDrag = () => { dragging = false; dragOrigin = null; v210UpdateVidSnapGuides(null, null); };
  v177Overlay.addEventListener('pointercancel', cancelDrag);
  v177Overlay.addEventListener('lostpointercapture', cancelDrag);
  v177Overlay.addEventListener('keydown', ev => {
    if (ev.key === 'Enter' || ev.key === ' ') {ev.preventDefault();ev.stopPropagation();v177Overlay.dispatchEvent(new Event('v2136-edit-text'));return;}
    const step = ev.shiftKey ? 5 : 2;
    let x = Number($('v179X')?.value || 50), y = Number($('v179Y')?.value || 50);
    if (ev.key === 'ArrowLeft') x = Math.max(5, x - step);
    else if (ev.key === 'ArrowRight') x = Math.min(95, x + step);
    else if (ev.key === 'ArrowUp') y = Math.max(5, y - step);
    else if (ev.key === 'ArrowDown') y = Math.min(95, y + step);
    else return;
    ev.preventDefault(); ev.stopPropagation();
    if ($('v179X')) $('v179X').value = String(x);
    if ($('v179Y')) $('v179Y').value = String(y);
    v177SyncInputsToLayer();
  });
}

// Direct upload inside Video Studio
$('v177StudioUpload')?.addEventListener('change', async ev => {
  const file = ev.target.files?.[0];
  if (!file) return;
  const st = $('v177StudioUploadStatus');
  if (st) st.textContent = '⏳ Lade ' + file.name + ' hoch …';
  try {
    const res = await v17TransmitMedia(file, msg => { if (st) st.textContent = '⏳ ' + msg; });
    await refresh();
    if ($('v9VideoSource')) $('v9VideoSource').value = res.id;
    await v9ChooseVideoSource();
    if (st) st.textContent = '✓ ' + file.name + ' geladen' + (res.optimized ? ' (automatisch optimiert)' : '') + '.';
    toast(tsMediaT("Datei importiert und im Videoeditor geöffnet.","File imported and opened in the video editor."));
  } catch (e) {
    if (st) st.textContent = '⚠ ' + e.message;
    toast(tsVideoExportMessage(e.message), true);
  } finally {
    ev.target.value = '';
  }
});

// Retain a known job after a temporary polling failure; never repeat its POST.
let v2196PendingExport = null;
function v2196RetryablePoll(err){
  return /HTTP (502|503|504|429)$|Failed to fetch|Load failed|NetworkError|Keine Internetverbindung|Serverantwort nicht verfügbar/i.test(String(err?.message||''));
}
function v2198StartUncertain(err){
  return /Verbindung oder Antwort unterbrochen|Serverantwort unterbrochen|HTTP 5\d\d/i.test(String(err?.message||''));
}
function v2198ExportId(){
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), x=>x.toString(16).padStart(2,'0')).join('');
}
function v2196ExportSession(session){
  if(auth!==session)throw new Error('Die Anmeldung hat sich geändert.');
}
// Upgrade v9RenderVideo to full V17.7 + V17.24 capabilities (full length by default!)
v9RenderVideo = async function(continuePlanning) {
  if (v177State.rendering || v9VideoBusy) return;
  const session=auth;
  if(v2196PendingExport?.session!==session)v2196PendingExport=null;
  const pending=v2196PendingExport;
  const mid = $('v9VideoSource')?.value;
  if (!mid && !pending) { toast(tsMediaT("Bitte zuerst ein Bild oder Video auswählen.","Select an image or video first."), true); return; }
  v177SyncInputsToLayer();
  const mode = document.querySelector('input[name="v177LengthMode"]:checked')?.value || 'full';
  let seconds = null;
  let startSeconds = 0;
  if (v177State.isVideo) {
    if (mode === 'trim') {
      startSeconds = Math.max(0, Number($('v9VideoTrim')?.value) || 0);
      seconds = Number($('v9VideoDuration')?.value);
      if (!pending && v177State.duration > 0 && startSeconds + seconds > v177State.duration + 0.3) { toast(tsMediaT("Der Ausschnitt liegt außerhalb des Originalvideos.","The selected clip extends beyond the original video."), true); return; }
      if (!pending && (!Number.isFinite(seconds) || seconds < 1)) { toast(tsMediaT("Bitte eine gültige Ausschnitt-Länge (mind. 1 Sek.) eingeben.","Enter a valid clip duration (at least 1 second)."), true); return; }
    }
  } else {
    seconds = Math.max(1, Number($('v177PhotoSeconds')?.value) || 8);
  }
  if (!pending && v177State.isVideo && !(v177State.duration > 0)) { toast(tsMediaT("Bitte warten, bis die Videodauer geladen ist.","Wait for the video duration to load."), true); return; }
  const activeLayers = v177State.layers.filter(l => (l.title || '').trim() || (l.subtitle || '').trim() || (l.badge || '').trim());
  const payload = {
    media_id: mid,
    seconds,
    start_seconds: startSeconds,
    format: $('v9VideoFormat')?.value || 'story',
    motion: $('v9VideoMotion')?.value || 'static',
    filter: $('v9VideoFilter')?.value || 'normal',
    ...v2135ColorValues(),
    ...v2141FrameValues(),
    ...v2163CropValues(),
    background_mode: $('v179BackgroundMode')?.value || 'cover',
    background_color: $('v179BackgroundColor')?.value || '#221828',
    fade: !!$('v9VideoFade')?.checked,
    playback_speed: v177State.isVideo ? Number($('v1724Speed')?.value || 1) : 1,
    audio_volume: Number($('v1724Volume')?.value ?? 100),
    audio_fade_in: Math.min(10,Math.max(0,Number($('v2134FadeIn')?.value)||0)),
    audio_fade_out: Math.min(10,Math.max(0,Number($('v2134FadeOut')?.value)||0)),
    music_media_id: $('v2134Music')?.value || null,
    music_volume: Number($('v2134MusicVolume')?.value ?? 25),
    rotation: Number($('v1724Rotation')?.value || 0),
    mirror: !!$('v1724Mirror')?.checked,
    text_layers: activeLayers,
  };
  try {
    v177State.rendering = true;
    v9VideoBusy = true;
    if ($('v9RenderOnly')) $('v9RenderOnly').disabled = true;
    if ($('v9RenderPlan')) $('v9RenderPlan').disabled = true;
    if ($('v9VideoProgress')) $('v9VideoProgress').textContent = '⏳ Dein MP4 wird gerendert. Bitte die Seite geöffnet lassen …';
    const bar = $('v184VideoBar'), info = $('v184VideoInfo');
    bar.hidden=false; bar.value=0; info.textContent=tsMediaT("Videoexport wird gestartet …","Starting video export …");
    let started = pending;
    if (!started) {
      const job_id=v2198ExportId();
      v2196PendingExport={session,job_id};
      try {
        started=await json('/api/studio/video-export', {...payload,export_request_id:job_id});
      } catch(err) {
        v2196ExportSession(session);
        if (!v2198StartUncertain(err)) {v2196PendingExport=null;throw err;}
        started={job_id};
        info.textContent=tsMediaT("Exportstart nicht bestätigt. Auftragsstatus wird geprüft …","Export start not confirmed. Checking job status …");
      }
    }
    v2196ExportSession(session);
    if(typeof started?.job_id!=='string'||!started.job_id)throw new Error('Exportauftrag nicht bestätigt. Bitte Mediathek prüfen, bevor du erneut exportierst.');
    v2196PendingExport={session,job_id:started.job_id};
    let res, failures=0;
    for (;;) {
      await new Promise(resolve => setTimeout(resolve, 1500));
      v2196ExportSession(session);
      try { res = await api('/api/studio/slideshow/' + encodeURIComponent(started.job_id), {cache:'no-store'}); v2196ExportSession(session); failures=0; }
      catch (err) {
        v2196ExportSession(session);
        if (!v2196RetryablePoll(err)) {v2196PendingExport=null;throw new Error('Exportstatus nicht verfügbar. Bitte zuerst die Mediathek prüfen. '+err.message);}
        if (++failures >= 8) throw new Error('Exportstatus derzeit nicht erreichbar. Erneut auf Export klicken, um denselben Auftrag zu prüfen.');
        info.textContent=tsMediaT("Verbindung wird wiederhergestellt …","Reconnecting …"); continue;
      }
      if(!res || !['queued','running','error','done'].includes(res.status))throw new Error('Unbekannter Exportstatus. Erneut auf Export klicken, um den Auftrag zu prüfen.');
      const progress=Number(res.progress);
      if(Number.isFinite(progress))bar.value=Math.max(Number(bar.value)||0,Math.min(100,Math.max(0,progress)));
      info.textContent=bar.value+'% · '+tsVideoExportMessage(String(res.message||'Videoexport'));
      if (res.status==='error') {v2196PendingExport=null;throw new Error(res.message||'Videoexport fehlgeschlagen.');}
      if (res.status==='done') {v2196PendingExport=null;break;}
    }
    if(!res.id)throw new Error('Export abgeschlossen, aber Medien-ID fehlt. Bitte Mediathek prüfen.');
    try{await refresh();}catch(e){v2196ExportSession(session);throw new Error('Video wurde erstellt. Mediathek konnte nicht aktualisiert werden. Bitte aktualisieren, nicht erneut exportieren.');}
    v2196ExportSession(session);
    v17State.defaultVideo = res.id;
    chosen = res.id;
    if ($('v9VideoProgress')) $('v9VideoProgress').textContent = '✓ ' + res.message + ' (' + res.seconds + ' s)';
    if (continuePlanning) {
      nav('publish');
      v17SetKind('video');
      toast(tsMediaT("Fertiges MP4 erstellt und für die Veröffentlichung ausgewählt.","MP4 created and selected for publishing."));
    } else {
      nav('mediaHub');
      v17HubKind('video');
      toast(tsMediaT("Neues MP4 in der Mediathek gespeichert. Original unverändert.","New MP4 saved in the media library. Original unchanged."));
    }
  } catch (e) {
    if(auth!==session){v2196PendingExport=null;return;}
    if ($('v184VideoInfo')) $('v184VideoInfo').textContent = '⚠ ' + e.message;
    if ($('v9VideoProgress')) $('v9VideoProgress').textContent = '⚠ ' + e.message;
    toast(tsVideoExportMessage(e.message), true);
  } finally {
    v177State.rendering = false;
    v9VideoBusy = false;
    if ($('v9RenderOnly')) $('v9RenderOnly').disabled = false;
    if ($('v9RenderPlan')) $('v9RenderPlan').disabled = false;
  }
};

v177LoadLayerToInputs();
v177UpdateLengthPanels();

for(const id of ['v9VideoTrim','v9VideoDuration']) $(id)?.addEventListener('input',()=>{v177RenderTimeline();v177PaintOverlay();});

// Simple, non-destructive creative controls.
function v2135ColorValues(){return {brightness:Number($('v2135Brightness')?.value ?? 0),contrast:Number($('v2135Contrast')?.value ?? 100),saturation:Number($('v2135Saturation')?.value ?? 100)};}
function v2135RefreshColors(){
 const a=v2135ColorValues();
 for(const [id,value] of [['Brightness',a.brightness],['Contrast',a.contrast+' %'],['Saturation',a.saturation+' %']]) if($('v2135'+id+'Value')) $('v2135'+id+'Value').textContent=String(value);
 document.querySelectorAll('[data-look]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.look===$('v9VideoFilter').value)));
 v177PaintOverlay();
}
function v2135ResetColors(){if($('v9VideoFilter')) $('v9VideoFilter').value='normal';for(const [id,v] of [['Brightness',0],['Contrast',100],['Saturation',100]]) if($('v2135'+id)) $('v2135'+id).value=String(v);v2135RefreshColors();}
for(const id of ['Brightness','Contrast','Saturation']) $('v2135'+id)?.addEventListener('input',v2135RefreshColors);
$('v2135ResetColor')?.addEventListener('click',v2135ResetColors);
$('v9VideoFilter')?.addEventListener('change',v2135RefreshColors);
v2135RefreshColors();

function v2141FrameValues(){return {frame_width:Number($('v2141FrameWidth')?.value ?? 0),frame_color:$('v2141FrameColor')?.value || '#ffffff'};}
function v2141RefreshFrame(){ $('v2141FrameValue').textContent=v2141FrameValues().frame_width+' %';v177PaintOverlay(); }
for(const id of ['v2141OutlineColor','v2141OutlineWidth']) $(id)?.addEventListener('input',v177SyncInputsToLayer);
for(const id of ['v2141FrameColor','v2141FrameWidth']) $(id)?.addEventListener('input',v2141RefreshFrame);
$('v2141FrameReset')?.addEventListener('click',()=>{$('v2141FrameWidth').value='0';v2141RefreshFrame();});
document.querySelectorAll('#videoStudio .v2141-symbols button').forEach(button=>button.addEventListener('click',()=>{const input=$('v9VideoTitle');if(!input)return;const start=input.selectionStart,end=input.selectionEnd;if(input.value.length-(end-start)>=input.maxLength)return;input.setRangeText(button.dataset.symbol,start,end,'end');v177SyncInputsToLayer();input.focus({preventScroll:true});}));

for(const id of ['ShadowColor','Shadow','Glow','Fade']) $('v2142'+id)?.addEventListener('input',v177SyncInputsToLayer);

// V21.58: inspect the selected source without downloading or decoding the video.
let v2158Request = null, v2158Key = '', v2158Result = null;
async function v2158Analyze(force = false) {
  const id = $('v9VideoSource')?.value;
  const item = media.find(m => m.id === id);
  const status = $('v2158AudioStatus'), info = $('v2158MediaInfo');
  if (!status || !info) return;
  const key = auth + ':' + (id || '');
  if (!force && key === v2158Key && (v2158Request || v2158Result)) return;
  if (v2158Request) v2158Request.abort();
  v2158Request = null; v2158Result = null; v2158Key = key;
  if (item?.mime !== 'video/mp4') { status.textContent = tsMediaT("Kein Video ausgewählt.","No video selected."); info.textContent = tsMediaT("Video auswählen.","Select a video."); return; }
  const req = new AbortController(); v2158Request = req;
  status.textContent = tsMediaT("Tonspur wird geprüft …","Checking audio track …"); info.textContent = tsMediaT("Videoinformationen werden gelesen …","Reading video information …");
  try {
    const r = await api('/api/media/' + encodeURIComponent(id) + '/analysis', {signal:req.signal});
    if (req.signal.aborted || v2158Key !== key || $('v9VideoSource')?.value !== id || auth + ':' + id !== key) return;
    v2158Result = r;
    status.textContent = r.has_audio ? tsMediaT("Tonspur vorhanden. Das bedeutet nicht zwingend, dass hörbarer Ton aufgenommen wurde.","An audio track is present. This does not necessarily mean audible sound was recorded.") : tsMediaT("Keine Originaltonspur vorhanden. Hintergrundmusik kann weiterhin hinzugefügt werden.","No original audio track. You can still add background music.");
    const parts = [];
    if(r.width && r.height) parts.push(r.width+' × '+r.height+' px');
    if(r.fps) parts.push(r.fps+' FPS');
    if(r.duration) parts.push(v177FmtClock(r.duration));
    if(r.video_codec) parts.push(r.video_codec.toUpperCase());
    if(r.bytes) parts.push((r.bytes/1048576).toFixed(1)+' MiB');
    parts.push(r.has_audio ? tsMediaT("Ton: ","Audio: ")+(r.audio_channels || '?')+tsMediaT(" Kanal/Kanäle"," channel(s)")+(r.audio_codec?' · '+r.audio_codec.toUpperCase():'') : tsMediaT("Ohne Originalton","No original audio"));
    info.textContent = parts.join(' · ');
  } catch(e) { if(!req.signal.aborted && v2158Key===key){status.textContent=tsMediaT("Tonspur unbekannt – Prüfung nicht möglich.","Audio track unknown; could not check.");info.textContent=e.message;} }
  finally { if(v2158Request===req) v2158Request=null; }
}
const v2158PreviousChoose = v9ChooseVideoSource;
v9ChooseVideoSource = async function(){
  const task = v2158PreviousChoose();
  void v2158Analyze();
  return await task;
};
$('v2158AnalyzeRetry')?.addEventListener('click',()=>v2158Analyze(true));

// V21.63: optional single-frame face alignment; no continuous tracking.
function v2163CropValues(){
 const active=($('v179BackgroundMode')?.value||'cover')==='cover' && Number($('v1724Rotation')?.value||0)===0 && !$('v1724Mirror')?.checked && ($('v9VideoMotion')?.value||'static')==='static';
 const read=id=>Math.max(0,Math.min(100,Number($(id)?.value??50)||0));
 return {crop_x:active?read('v2163CropX'):50,crop_y:active?read('v2163CropY'):50};
}
function v2163Refresh(){v177PaintKey=null;v177PaintOverlay();}
for(const id of ['v2163CropX','v2163CropY','v1724Rotation','v1724Mirror','v9VideoMotion']) $(id)?.addEventListener('input',v2163Refresh);
$('v2163Center')?.addEventListener('click',()=>{$('v2163CropX').value=$('v2163CropY').value='50';v2163Refresh();});
$('v9VideoSource')?.addEventListener('change',()=>{$('v2163Center')?.click();$('v2163Status').textContent='';});


document.addEventListener('ts-media-session-reset',()=>{
  v177CancelSeek();v177CancelPlaybackPaint();
  v2158Request?.abort();v2158Request=null;v2158Result=null;v2158Key='';
  v177State.duration=0;v177State.isVideo=false;v177PaintKey=null;v2194BlurKey=null;
  const canvas=$('v2194BlurCanvas');if(canvas){canvas.hidden=true;canvas.width=1;canvas.height=1;}
  v177ShowPosition(0);if($('v177ClockTotal'))$('v177ClockTotal').textContent='0:00';
  for(const id of ['v2158AudioStatus','v2158MediaInfo'])if($(id))$(id).textContent=tsMediaT("Video auswählen.","Select a video.");
});

// V23.45: presentation-only translation of known export messages.
function tsVideoExportMessage(value){
 const text=String(value??'');
 if(globalThis.tsLanguage?.get()!=='en')return text;
 const match=/^Video gerendert: (\d+(?:\.\d+)?) \/ (\d+(?:\.\d+)?) Sek\.$/.exec(text);
 if(match)return `Video rendered: ${match[1]} / ${match[2]} sec.`;
 const dict={"Wiedergabe nicht möglich: ": "Unable to play: ", "Maximal 50 Texte möglich.": "Up to 50 text overlays are supported.", "Datei importiert und im Videoeditor geöffnet.": "File imported and opened in the video editor.", "Bitte zuerst ein Bild oder Video auswählen.": "Select an image or video first.", "Der Ausschnitt liegt außerhalb des Originalvideos.": "The selected clip extends beyond the original video.", "Bitte eine gültige Ausschnitt-Länge (mind. 1 Sek.) eingeben.": "Enter a valid clip duration (at least 1 second).", "Bitte warten, bis die Videodauer geladen ist.": "Wait for the video duration to load.", "Videoexport wird gestartet …": "Starting video export …", "Exportstart nicht bestätigt. Auftragsstatus wird geprüft …": "Export start not confirmed. Checking job status …", "Verbindung wird wiederhergestellt …": "Reconnecting …", "Videoexport": "Video export", "Videoexport fehlgeschlagen.": "Video export failed.", "Fertiges MP4 erstellt und für die Veröffentlichung ausgewählt.": "MP4 created and selected for publishing.", "Neues MP4 in der Mediathek gespeichert. Original unverändert.": "New MP4 saved in the media library. Original unchanged.", "Kein Video ausgewählt.": "No video selected.", "Video auswählen.": "Select a video.", "Tonspur wird geprüft …": "Checking audio track …", "Videoinformationen werden gelesen …": "Reading video information …", "Tonspur vorhanden. Das bedeutet nicht zwingend, dass hörbarer Ton aufgenommen wurde.": "An audio track is present. This does not necessarily mean audible sound was recorded.", "Keine Originaltonspur vorhanden. Hintergrundmusik kann weiterhin hinzugefügt werden.": "No original audio track. You can still add background music.", "Ton: ": "Audio: ", " Kanal/Kanäle": " channel(s)", "Ohne Originalton": "No original audio", "Tonspur unbekannt – Prüfung nicht möglich.": "Audio track unknown; could not check.", "Exportauftrag nicht bestätigt. Bitte Mediathek prüfen, bevor du erneut exportierst.": "Export job not confirmed. Check the media library before exporting again.", "Exportstatus nicht verfügbar. Bitte zuerst die Mediathek prüfen. ": "Export status unavailable. Check the media library first. ", "Exportstatus derzeit nicht erreichbar. Erneut auf Export klicken, um denselben Auftrag zu prüfen.": "Export status currently unavailable. Click Export again to check the same job.", "Unbekannter Exportstatus. Erneut auf Export klicken, um den Auftrag zu prüfen.": "Unknown export status. Click Export again to check the job.", "Export abgeschlossen, aber Medien-ID fehlt. Bitte Mediathek prüfen.": "Export complete, but the media ID is missing. Check the media library.", "Video wurde erstellt. Mediathek konnte nicht aktualisiert werden. Bitte aktualisieren, nicht erneut exportieren.": "Video created, but the media library could not be refreshed. Refresh the page rather than exporting again.", "Videoencoder wird reserviert …": "Reserving video encoder …", "Video wird gerendert …": "Rendering video …", "MP4 wird finalisiert …": "Finalizing MP4 …", "Videosequenzen werden zusammengefügt …": "Joining video clips …", "Dein Video ist fertig und in der Mediathek gespeichert.": "Your video is ready and saved in the media library.", "Videoexport fehlgeschlagen. Bitte Render-Logs prüfen.": "Video export failed. Check the Render logs."};
 return Object.hasOwn(dict,text)?dict[text]:text;
}
