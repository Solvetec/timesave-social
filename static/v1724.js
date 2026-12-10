/* TimeSave Social V17.24 · Schnitt+ (Tempo, Ton, Drehung, Spiegeln & In/Out-Schnittmarken) */
'use strict';

function v1724ApplyPreviewTransform() {
  const speed = Number($('v1724Speed')?.value || 1);
  const vol = Number($('v1724Volume')?.value ?? 100);
  const rot = Number($('v1724Rotation')?.value || 0);
  const mirror = !!$('v1724Mirror')?.checked;
  if ($('v1724VolumeValue')) $('v1724VolumeValue').textContent = vol + ' %';
  const vid = $('v9PreviewVideo');
  if (vid) {
    if(vid.playbackRate!==speed)vid.playbackRate = speed;
    vid.muted = vol === 0;
    vid.volume = Math.min(1, vol / 100);
    if (typeof v2149UpdateMix === "function" && v2149Ready) v2149UpdateMix();
  }
  const swapped = Math.abs(rot % 180) === 90;
  for (const el of [$('v9PreviewVideo'), $('v9PreviewImage')]) {
    if (!el) continue;
    el.style.inset = 'auto';
    el.style.left = '50%';
    el.style.top = '50%';
    el.style.width = swapped ? '100cqh' : '100%';
    el.style.height = swapped ? '100cqw' : '100%';
    el.style.transform = `translate(-50%, -50%) scaleX(${mirror ? -1 : 1}) rotate(${rot}deg)`;
  }
  if (typeof v2194PaintBlur === 'function' && typeof v2194VideoFilter === 'function' && typeof v2135ColorValues === 'function') v2194PaintBlur($('v179BackgroundMode')?.value, v2194VideoFilter($('v9VideoFilter')?.value, v2135ColorValues()));
  if ($('v1724EditorInfo') && v177State?.isVideo && v177State.duration > 0) {
    const outSec = Math.round((v177ClipLength() / speed) * 10) / 10;
    $('v1724EditorInfo').textContent = 'Original: ' + v177FmtClock(v177State.duration) + ' · Bei ' + speed + '× Tempo ca. ' + v177FmtClock(outSec) + ' Ausgabelänge.';
  }
}

['v1724Speed', 'v1724Volume', 'v1724Rotation', 'v1724Mirror'].forEach(id => {
  $(id)?.addEventListener('input', v1724ApplyPreviewTransform);
  $(id)?.addEventListener('change', v1724ApplyPreviewTransform);
});

$('v1724SetIn')?.addEventListener('click', () => {
  const vid = $('v9PreviewVideo');
  if (!vid || !v177State?.isVideo) return;
  const start = Math.round(vid.currentTime * 10) / 10;
  if ($('v9VideoTrim')) $('v9VideoTrim').value = String(start);
  const remaining = Math.max(1, Math.round(((v177State.duration || start + 8) - start) * 10) / 10);
  if ($('v9VideoDuration') && Number($('v9VideoDuration').value) > remaining) $('v9VideoDuration').value = String(remaining);
  v2134RefreshTrim();
  toast('Ausschnitt-Start auf ' + v177FmtClock(start) + ' gesetzt.');
});

$('v1724SetOut')?.addEventListener('click', () => {
  const vid = $('v9PreviewVideo');
  if (!vid || !v177State?.isVideo) return;
  const start = Number($('v9VideoTrim')?.value) || 0;
  const cur = Math.round(vid.currentTime * 10) / 10;
  if (cur <= start + 0.9) { toast('Das Ende muss mindestens 1 Sekunde hinter dem Start liegen.', true); return; }
  if ($('v9VideoDuration')) $('v9VideoDuration').value = String(Math.round((cur - start) * 10) / 10);
  v2134RefreshTrim();
  toast('Ausschnitt-Ende auf ' + v177FmtClock(cur) + ' gesetzt.');
});

$('v1724TrimFull')?.addEventListener('click', () => {
  const start = Number($('v9VideoTrim')?.value) || 0;
  const rem = Math.max(1, Math.round(((v177State?.duration || 8) - start) * 10) / 10);
  if ($('v9VideoDuration')) $('v9VideoDuration').value = String(rem);
  v2134RefreshTrim();
  toast('Ganzen Rest ab Start gewählt (' + v177FmtClock(rem) + ').');
});


function v2134RefreshTrim(){
  const mode=document.querySelector('input[name="v177LengthMode"][value="trim"]');
  if(mode){mode.checked=true;mode.dispatchEvent(new Event('change'));}
  v1724ApplyPreviewTransform();
}
function v2134FillMusic(){
  const sel=$('v2134Music'); if(!sel)return;
  const previous=sel.value;
  sel.replaceChildren(new Option('Kein Hintergrundton',''));
  for(const item of media) if(item.mime==='video/mp4') sel.add(new Option(item.original_name||item.id,item.id));
  if([...sel.options].some(o=>o.value===previous))sel.value=previous;
}
const v2134OldChoices=renderMediaChoices;
renderMediaChoices=function(){v2134OldChoices();v2134FillMusic();};
v2134FillMusic();
document.querySelectorAll('[data-audio-volume]').forEach(btn=>btn.addEventListener('click',()=>{$('v1724Volume').value=btn.dataset.audioVolume;v1724ApplyPreviewTransform();}));
$('v2134MusicVolume')?.addEventListener('input',()=>{$('v2134MusicValue').textContent=$('v2134MusicVolume').value+' %';});
for(const id of ['v9VideoTrim','v9VideoDuration']) $(id)?.addEventListener('input',v1724ApplyPreviewTransform);
document.querySelectorAll('input[name="v177LengthMode"]').forEach(r=>r.addEventListener('change',v1724ApplyPreviewTransform));

// Native original audio + a separately streamed, synchronized music preview.
const v2149Video=$('v9PreviewVideo');
const v2149Music=new Audio();v2149Music.preload='metadata';v2149Music.loop=true;
let v2149MusicBlocked=false,v2149MusicRequest=null,v2149MusicId='',v2149Ready=true,v2149AudioContext=null,v2149OriginalGain=null,v2149MusicGain=null;
function v2149EnableAudio(){
  v2149MusicBlocked=false;
  if(!v2149AudioContext){
    const Context=window.AudioContext||window.webkitAudioContext;
    if(Context){try{
      v2149AudioContext=new Context();
      const limiter=v2149AudioContext.createDynamicsCompressor();limiter.threshold.value=-2;limiter.knee.value=0;limiter.ratio.value=20;limiter.connect(v2149AudioContext.destination);
      v2149OriginalGain=v2149AudioContext.createGain();v2149MusicGain=v2149AudioContext.createGain();
      v2149AudioContext.createMediaElementSource(v2149Video).connect(v2149OriginalGain).connect(limiter);
      v2149AudioContext.createMediaElementSource(v2149Music).connect(v2149MusicGain).connect(limiter);
    }catch(e){console.warn('Audio preview setup',e);}}
  }
  v2149AudioContext?.resume().catch(()=>{});v2149UpdateMix();
}
function v2149UpdateMix(){
  const speed=Number($('v1724Speed')?.value)||1, duration=v177ClipLength()/speed;
  const t=Math.max(0,(v2149Video.currentTime-v177TrimOffset())/speed);
  let a=Number($('v2134FadeIn')?.value)||0,b=Number($('v2134FadeOut')?.value)||0;
  const scale=a+b?Math.min(1,duration/(a+b)):1;a*=scale;b*=scale;
  const fade=Math.max(0,Math.min(1,a?t/a:1,b?(duration-t)/b:1));
  const original=Number($('v1724Volume')?.value??100)/100,music=Number($('v2134MusicVolume')?.value??25)/100;
  if(v2149OriginalGain&&v2149MusicGain){v2149Video.volume=1;v2149Video.muted=original===0;v2149OriginalGain.gain.value=original*fade;v2149Music.volume=1;v2149MusicGain.gain.value=music*fade;}
  else{v2149Video.volume=Math.min(1,original*fade);v2149Video.muted=original===0;v2149Music.volume=Math.min(1,music*fade);}
  if(v2149MusicBlocked||v2149Video.paused||v2149Video.ended||v2149Video.seeking||!v2149MusicId||!v2149Music.getAttribute('src')||t>=duration){v2149Music.pause();return;}
  if(Number.isFinite(v2149Music.duration)&&v2149Music.duration>0){const target=t%v2149Music.duration;if(Math.abs(v2149Music.currentTime-target)>.35)v2149Music.currentTime=target;}
  if(v2149Music.paused)v2149Music.play().catch(e=>{if(e.name==='NotAllowedError'&&!v2149MusicBlocked){v2149MusicBlocked=true;toast('Hintergrundton: Bitte Wiedergabe erneut starten.',true);}});
}
async function v2149LoadMusic(){
  v2149MusicRequest?.abort();v2149Music.pause();v2149Music.removeAttribute('src');v2149Music.load();
  const session=auth,id=$('v2134Music')?.value||'';v2149MusicId=id;if(!id)return;
  const request=new AbortController();v2149MusicRequest=request;
  try{const url=await v9StreamURL(id,request.signal);if(!request.signal.aborted&&auth===session&&v2149MusicId===id){v2149Music.src=url;v2149UpdateMix();}}
  catch(e){if(!request.signal.aborted)toast('Hintergrundton: '+e.message,true);}
}
$('v2134Music')?.addEventListener('change',()=>{v2149EnableAudio();v2149LoadMusic();});
$('v177PlayPause')?.addEventListener('click',v2149EnableAudio,true);
v2149Video.addEventListener('pointerdown',v2149EnableAudio);
v2149Video.addEventListener('play',()=>{v2149EnableAudio();if(($('v2134Music')?.value||'')!==v2149MusicId)v2149LoadMusic();});
for(const event of ['timeupdate','seeked','seeking','pause','ended','ratechange','loadedmetadata','emptied'])v2149Video.addEventListener(event,v2149UpdateMix);
v2149Music.addEventListener('loadedmetadata',v2149UpdateMix);
for(const id of ['v2134MusicVolume','v2134FadeIn','v2134FadeOut'])$(id)?.addEventListener('input',v2149UpdateMix);
new MutationObserver(()=>{if(!$('videoStudio').classList.contains('active')){v2149Video.pause();v2149Music.pause();}}).observe($('videoStudio'),{attributes:true,attributeFilter:['class']});
v1724ApplyPreviewTransform();

document.addEventListener('ts-media-session-reset',()=>{
  v2149MusicRequest?.abort(); v2149MusicRequest=null; v2149MusicId='';
  v2149Music.pause(); v2149Music.removeAttribute('src'); v2149Music.load();
  if($('v2134Music'))$('v2134Music').value='';
  v2149AudioContext?.suspend().catch(()=>{});
});
