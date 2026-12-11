/* V23.21 – source-time cut controls, no additional media requests. */
'use strict';
function tsCutBounds(total, start, length) {
  if (!Number.isFinite(total) || total < 1) return null;
  const a = Math.min(total - 1, Math.max(0, Number.isFinite(start) ? start : 0));
  const b = Math.min(total, a + Math.max(1, Math.min(14400, Number.isFinite(length) ? length : total)));
  return {start:a,end:b};
}
function tsCutMove(bounds, total, edge, value) {
  if (!bounds || !Number.isFinite(value)) return bounds;
  return edge === 'start'
    ? {start:Math.max(0,bounds.end-14400,Math.min(bounds.end-1,value)),end:bounds.end}
    : {start:bounds.start,end:Math.min(total,bounds.start+14400,Math.max(bounds.start+1,value))};
}
function tsCutLabel(s) {
  const n=Math.max(0,Math.round(s*10));
  return `${Math.floor(n/600)}:${String(Math.floor(n/10)%60).padStart(2,'0')}.${n%10}`;
}
function tsCutRefresh() {
  const root=$('tsCutTimeline'); if (!root) return;
  const total=v177State.duration;
  const bounds=v177CanSeek() ? tsCutBounds(total,Number($('v9VideoTrim').value),Number($('v9VideoDuration').value)) : null;
  root.hidden=!bounds;
  if (!bounds) return;
  for(const [id,value] of [['tsCutStart',bounds.start],['tsCutEnd',bounds.end]]) {
    const el=$(id); el.max=String(total); el.value=String(value); el.setAttribute('aria-valuetext',tsCutLabel(value));
  }
  $('tsCutSelection').style.left=`${bounds.start/total*100}%`;
  $('tsCutSelection').style.width=`${(bounds.end-bounds.start)/total*100}%`;
  $('tsCutReadout').textContent=`${tsCutLabel(bounds.start)} – ${tsCutLabel(bounds.end)} · ${tsCutLabel(bounds.end-bounds.start)} Ausschnitt`;
}
function tsCutApply(edge,value) {
  if (!v177CanSeek()) return;
  const total=v177State.duration;
  const bounds=tsCutMove(tsCutBounds(total,Number($('v9VideoTrim').value),Number($('v9VideoDuration').value)),total,edge,value);
  if (!bounds) return;
  $('v9VideoTrim').value=String(bounds.start);
  $('v9VideoDuration').value=String(bounds.end-bounds.start);
  v2134RefreshTrim(); tsCutRefresh();
}
for(const [id,edge] of [['tsCutStart','start'],['tsCutEnd','end']]) {
  $(id)?.addEventListener('input',()=>tsCutApply(edge,Number($(id).value)));
  $(id)?.addEventListener('change',()=>{if(v177CanSeek()) v177SeekTo(edge==='start'?Number($('v9VideoTrim').value):Number($('v9VideoTrim').value)+Number($('v9VideoDuration').value));});
}
for(const id of ['v9VideoTrim','v9VideoDuration']) $(id)?.addEventListener('input',tsCutRefresh);
for(const el of document.querySelectorAll('input[name="v177LengthMode"]')) el.addEventListener('change',tsCutRefresh);
for(const event of ['loadedmetadata','loadeddata','emptied','error']) $('v9PreviewVideo')?.addEventListener(event,tsCutRefresh);
document.addEventListener('ts-media-session-reset',()=>{$('tsCutTimeline').hidden=true;});
