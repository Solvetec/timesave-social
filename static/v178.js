/* Native story sharing: one cancellable preparation and a local media preview. */
'use strict';
let v178PreparedFile=null,v178PreparedCaption='',v178PreparedMediaId='',v178ThumbUrl='',v178Request=null,v178DestinationMode='',v178Session='',v178QrUrl='',v178QrRequest=null;
function v178Clear(){
  v178ResetQr();
  v178Request?.abort();v178Request=null;v178PreparedFile=null;v178PreparedMediaId='';v178PreparedCaption='';v178DestinationMode='';v178Session='';
  const video=$('v178Video'),image=$('v178Preview');video.pause();video.removeAttribute('src');video.load();video.hidden=true;image.removeAttribute('src');image.hidden=true;
  if(v178ThumbUrl)URL.revokeObjectURL(v178ThumbUrl);v178ThumbUrl='';
}
function v178Close(){if($('v178Dialog')?.open)$('v178Dialog').close();v178Clear();}
async function v178OpenShare(mediaId,destination,caption=''){
  const dialog=$('v178Dialog');if(!dialog)return;v178Clear();
  const item=media.find(m=>m.id===mediaId),request=new AbortController();v178Request=request;
  v178PreparedMediaId=mediaId;v178PreparedCaption=caption||'';v178DestinationMode=destination;v178Session=auth;
  const wa=destination!=='tiktok';
  const mobile=v178IsMobile();
  const desktop=wa&&!mobile;
  const primary=$('v178MobileActions'),pc=$('v178DesktopActions'),extras=$('v178Extras');
  $('v178More').open=false;
  primary.hidden=desktop;pc.hidden=!desktop;
  $('v178WaOpen').hidden=!wa;
  $('v178Desktop').hidden=!desktop;
  $('v178QrButton').disabled=false;
  $('v178WaOpen').textContent=mobile?'WhatsApp öffnen':'2 · WhatsApp Web öffnen ↗';
  $('v178Save').textContent=desktop?'1 · Status-Datei speichern':'Datei speichern';
  if(desktop){pc.append($('v178Save'),$('v178WaOpen'));extras.append($('v178Copy'),$('v178Desktop'));}
  else{extras.append($('v178Save'),$('v178WaOpen'),$('v178Copy'),$('v178Desktop'));}
  $('v178Help').textContent=desktop?'Datei speichern, WhatsApp Web öffnen und unter Status (+) die Datei auswählen.':wa?'Im Teilen-Menü WhatsApp → Mein Status auswählen.':'Im Teilen-Menü TikTok auswählen und dort als Story veröffentlichen.';
  $('v178Destination').textContent=destination==='tiktok'?'TikTok-Story teilen':'WhatsApp-Status teilen';
  $('v178Name').textContent=item?.original_name||mediaId;
  $('v178Status').textContent='Datei wird vorbereitet …';
  const share=$('v178ShareNow');share.disabled=true;share.textContent='Datei wird vorbereitet …';
  $('v178Save').disabled=true;$('v178Copy').hidden=!v178PreparedCaption;
  if(!dialog.open)dialog.showModal();
  try{
    const resp=await fetch('/api/media/'+encodeURIComponent(mediaId),{headers:{'X-Admin-Token':auth},signal:request.signal});
    if(!resp.ok)throw Error('Mediendatei konnte nicht geladen werden.');
    const blob=await resp.blob();if(request.signal.aborted||v178Request!==request||auth!==v178Session)return;
    const mime=item?.mime||blob.type;
    const file=new File([blob],item?.original_name||('story.'+(mime==='video/mp4'?'mp4':'jpg')),{type:mime});
    v178PreparedFile=file;v178ThumbUrl=URL.createObjectURL(file);
    const preview=$(mime.startsWith('video/')?'v178Video':'v178Preview');preview.src=v178ThumbUrl;preview.hidden=false;
    let supported=false;try{supported=!!(navigator.share&&navigator.canShare?.({files:[file]}));}catch{}
    share.disabled=!supported;share.textContent=supported?(wa?'💚 Status-Datei teilen':'Jetzt teilen'):'Datei-Teilen nicht verfügbar';$('v178Save').disabled=false;if(!supported&&!desktop)$('v178More').open=true;
    $('v178Status').textContent=supported?(wa?(mobile?'Datei bereit. WhatsApp → Mein Status auswählen.':'Datei bereit. Das Systemmenü bietet Status nicht auf jedem PC an. Nutze alternativ WhatsApp Web.'):'Datei bereit. Wähle TikTok im Teilen-Menü.'):(wa?(mobile?'Datei bereit. Speichern und in WhatsApp unter Aktuelles → Mein Status auswählen.':'Datei bereit. Speichern und in WhatsApp Web im Status-Bereich hinzufügen.'):'Datei bereit. Speichere sie und öffne TikTok.');
  }catch(e){if(!request.signal.aborted){$('v178Status').textContent='Datei konnte nicht vorbereitet werden: '+e.message;$('v178Save').disabled=false;if(!desktop)$('v178More').open=true;}}
}
$('v178Dialog')?.addEventListener('close',()=>{if(!$('v178Dialog').open)v178Clear();});
$('v178Close')?.addEventListener('click',v178Close);
$('v178Save')?.addEventListener('click',()=>{if(auth!==v178Session)return;if(v178PreparedFile&&v178ThumbUrl){const a=document.createElement('a');a.href=v178ThumbUrl;a.download=v178PreparedFile.name;a.click();}else if(v178PreparedMediaId)downloadMedia(v178PreparedMediaId);});
$('v178Copy')?.addEventListener('click',async()=>{if(auth!==v178Session)return;try{await navigator.clipboard.writeText(v178PreparedCaption);toast('Begleittext kopiert.');}catch{toast('Begleittext konnte nicht kopiert werden.',true);}});
$('v178ShareNow')?.addEventListener('click',async()=>{
  if(!v178PreparedFile||!navigator.share||auth!==v178Session)return;
  const request=v178Request,button=$('v178ShareNow');button.disabled=true;$('v178Video').pause();
  try{await navigator.share({files:[v178PreparedFile]});if(request===v178Request&&auth===v178Session){$('v178Status').textContent='Datei übergeben. Erst nach Veröffentlichung in der Ziel-App als erledigt markieren.';toast('Datei übergeben – Veröffentlichung noch nicht bestätigt.');}}
  catch(e){if(request===v178Request&&auth===v178Session){$('v178Status').textContent=e.name==='AbortError'?'Teilen abgebrochen. Du kannst es erneut versuchen.':'Datei-Teilen fehlgeschlagen. Bitte Datei speichern und in der Ziel-App auswählen.';}}
  finally{if(request===v178Request)button.disabled=false;}
});

$('v178WaOpen')?.addEventListener('click',()=>{if(auth!==v178Session)return;if(v178IsMobile())location.href='whatsapp://';else window.open('https://web.whatsapp.com/','_blank','noopener,noreferrer');});

function v178IsMobile(){return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);}
function v178ResetQr(){
  v178QrRequest?.abort();v178QrRequest=null;
  if(v178QrUrl)URL.revokeObjectURL(v178QrUrl);v178QrUrl='';
  $('v178QrImage')?.removeAttribute('src');
  if($('v178QrPanel'))$('v178QrPanel').hidden=true;
  if($('v178QrStatus'))$('v178QrStatus').textContent='';
}
async function v178ShowQr(){
  if(!v178PreparedMediaId||auth!==v178Session||v178DestinationMode!=='whatsapp'||v178IsMobile())return;
  v178ResetQr();
  const request=new AbortController();v178QrRequest=request;
  const button=$('v178QrButton');button.disabled=true;
  $('v178QrPanel').hidden=false;$('v178QrImage').hidden=true;
  $('v178QrStatus').textContent='Privater Handy-Link wird erstellt …';
  try{
    const response=await fetch('/api/whatsapp/mobile-qr/'+encodeURIComponent(v178PreparedMediaId),{headers:{'X-Admin-Token':auth},signal:request.signal,cache:'no-store'});
    if(!response.ok)throw Error('QR nicht verfügbar (HTTP '+response.status+'). Bitte Datei speichern.');
    const blob=await response.blob();
    if(request!==v178QrRequest||request.signal.aborted||auth!==v178Session)return;
    if(blob.type!=='image/png')throw Error('Ungültiger QR-Code.');
    v178QrUrl=URL.createObjectURL(blob);$('v178QrImage').src=v178QrUrl;$('v178QrImage').hidden=false;
    $('v178QrStatus').textContent='Mit dem Handy scannen, Datei speichern und in WhatsApp als Status wählen. Link 20 Minuten gültig – nicht weitergeben.';
  }catch(e){if(request===v178QrRequest&&!request.signal.aborted&&auth===v178Session)$('v178QrStatus').textContent=e.message;}
  finally{if(request===v178QrRequest)button.disabled=false;}
}
$('v178QrButton')?.addEventListener('click',v178ShowQr);
$('v178QrHide')?.addEventListener('click',()=>{v178ResetQr();$('v178QrButton').disabled=false;});
