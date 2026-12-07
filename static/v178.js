/* Native story sharing: one cancellable preparation and a local media preview. */
'use strict';
let v178PreparedFile=null,v178PreparedCaption='',v178PreparedMediaId='',v178ThumbUrl='',v178Request=null;
function v178Clear(){
  v178Request?.abort();v178Request=null;v178PreparedFile=null;v178PreparedMediaId='';v178PreparedCaption='';
  const video=$('v178Video'),image=$('v178Preview');video.pause();video.removeAttribute('src');video.load();video.hidden=true;image.removeAttribute('src');image.hidden=true;
  if(v178ThumbUrl)URL.revokeObjectURL(v178ThumbUrl);v178ThumbUrl='';
}
function v178Close(){if($('v178Dialog')?.open)$('v178Dialog').close();v178Clear();}
async function v178OpenShare(mediaId,destination,caption=''){
  const dialog=$('v178Dialog');if(!dialog)return;v178Clear();
  const item=media.find(m=>m.id===mediaId),request=new AbortController();v178Request=request;
  v178PreparedMediaId=mediaId;v178PreparedCaption=caption||'';
  $('v178Destination').textContent=destination==='tiktok'?'TikTok-Story teilen':'WhatsApp-Status teilen';
  $('v178Name').textContent=item?.original_name||mediaId;
  $('v178Status').textContent='Datei wird vorbereitet …';
  const share=$('v178ShareNow');share.disabled=true;share.textContent='Datei wird vorbereitet …';
  $('v178Save').disabled=true;$('v178Copy').hidden=!v178PreparedCaption;
  if(!dialog.open)dialog.showModal();
  try{
    const resp=await fetch('/api/media/'+encodeURIComponent(mediaId),{headers:{'X-Admin-Token':auth},signal:request.signal});
    if(!resp.ok)throw Error('Mediendatei konnte nicht geladen werden.');
    const blob=await resp.blob();if(request.signal.aborted||v178Request!==request)return;
    const mime=item?.mime||blob.type;
    const file=new File([blob],item?.original_name||('story.'+(mime==='video/mp4'?'mp4':'jpg')),{type:mime});
    v178PreparedFile=file;v178ThumbUrl=URL.createObjectURL(file);
    const preview=$(mime.startsWith('video/')?'v178Video':'v178Preview');preview.src=v178ThumbUrl;preview.hidden=false;
    let supported=false;try{supported=!!(navigator.share&&navigator.canShare?.({files:[file]}));}catch{}
    share.disabled=!supported;share.textContent=supported?'Jetzt teilen':'Direktes Teilen nicht verfügbar';$('v178Save').disabled=false;
    $('v178Status').textContent=supported?'Datei bereit. Wähle im Teilen-Menü die gewünschte App.':'Datei bereit. Speichere sie und öffne sie in der gewünschten App.';
  }catch(e){if(!request.signal.aborted){$('v178Status').textContent='Datei konnte nicht vorbereitet werden: '+e.message;$('v178Save').disabled=false;}}
}
$('v178Dialog')?.addEventListener('close',()=>{if(!$('v178Dialog').open)v178Clear();});
$('v178Close')?.addEventListener('click',v178Close);
$('v178Save')?.addEventListener('click',()=>{if(v178PreparedFile&&v178ThumbUrl){const a=document.createElement('a');a.href=v178ThumbUrl;a.download=v178PreparedFile.name;a.click();}else if(v178PreparedMediaId)downloadMedia(v178PreparedMediaId);});
$('v178Copy')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText(v178PreparedCaption);toast('Begleittext kopiert.');}catch{toast('Begleittext konnte nicht kopiert werden.',true);}});
$('v178ShareNow')?.addEventListener('click',async()=>{
  if(!v178PreparedFile||!navigator.share)return;
  const request=v178Request,button=$('v178ShareNow');button.disabled=true;$('v178Video').pause();
  try{await navigator.share({files:[v178PreparedFile]});toast('Datei an das Teilen-Menü übergeben.');}
  catch(e){if(e.name!=='AbortError')toast('Teilen fehlgeschlagen: '+e.message,true);}
  finally{if(request===v178Request)button.disabled=false;}
});
