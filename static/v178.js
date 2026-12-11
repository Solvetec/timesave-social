/* Native story sharing: one cancellable preparation and a local media preview. */
'use strict';
const v178Translations = {
  "WhatsApp öffnen": "Open WhatsApp",
  "2 · WhatsApp Web öffnen ↗": "2 · Open WhatsApp Web ↗",
  "1 · Status-Datei speichern": "1 · Save status file",
  "Datei speichern": "Save file",
  "Datei speichern, WhatsApp Web öffnen und unter Status (+) die Datei auswählen.": "Save the file, open WhatsApp Web and select the file under Status (+).",
  "Im Teilen-Menü WhatsApp → Mein Status auswählen.": "In the share menu, select WhatsApp → My status.",
  "Im Teilen-Menü TikTok auswählen und dort als Story veröffentlichen.": "Select TikTok in the share menu and publish as a Story there.",
  "TikTok-Story teilen": "Share TikTok Story",
  "WhatsApp-Status teilen": "Share WhatsApp status",
  "Datei wird vorbereitet …": "Preparing file …",
  "💚 Status-Datei teilen": "💚 Share status file",
  "Jetzt teilen": "Share now",
  "Datei-Teilen nicht verfügbar": "File sharing unavailable",
  "Datei bereit. WhatsApp → Mein Status auswählen.": "File ready. Select WhatsApp → My status.",
  "Datei bereit. Das Systemmenü bietet Status nicht auf jedem PC an. Nutze alternativ WhatsApp Web.": "File ready. Status is not available in the system share menu on every PC. Use WhatsApp Web instead.",
  "Datei bereit. Wähle TikTok im Teilen-Menü.": "File ready. Select TikTok in the share menu.",
  "Datei bereit. Speichern und in WhatsApp unter Aktuelles → Mein Status auswählen.": "File ready. Save it and select Updates → My status in WhatsApp.",
  "Datei bereit. Speichern und in WhatsApp Web im Status-Bereich hinzufügen.": "File ready. Save it and add it in the Status section of WhatsApp Web.",
  "Datei bereit. Speichere sie und öffne TikTok.": "File ready. Save it and open TikTok.",
  "Datei übergeben. Erst nach Veröffentlichung in der Ziel-App als erledigt markieren.": "File shared. Mark it as complete only after publishing in the destination app.",
  "Teilen abgebrochen. Du kannst es erneut versuchen.": "Sharing cancelled. You can try again.",
  "Datei-Teilen fehlgeschlagen. Bitte Datei speichern und in der Ziel-App auswählen.": "File sharing failed. Save the file and select it in the destination app.",
  "Privater Handy-Link wird erstellt …": "Creating private mobile link …",
  "Mit dem Handy scannen, Datei speichern und in WhatsApp als Status wählen. Link 20 Minuten gültig – nicht weitergeben.": "Scan with your phone, save the file and select it as your WhatsApp status. Link valid for 20 minutes — do not share it.",
  "Begleittext kopiert.": "Caption copied.",
  "Begleittext konnte nicht kopiert werden.": "Could not copy caption.",
  "Mediendatei konnte nicht geladen werden.": "Could not load media file.",
  "Ungültiger QR-Code.": "Invalid QR code.",
  "TIMESAVE SOCIAL · DIREKT TEILEN": "TIMESAVE SOCIAL · SHARE DIRECTLY",
  "Story teilen": "Share Story",
  "Schließen": "Close",
  "Vorschaubild der gewählten Story-Datei": "Preview of selected Story file",
  "Story-Videovorschau": "Story video preview",
  "Datei": "File",
  "Originalmedium des ausgewählten Tages – es wird kein anderes Video geöffnet.": "Original media for the selected day — no other video will be opened.",
  "Bereite Datei vor …": "Preparing file …",
  "📲 Datei wird vorbereitet …": "📲 Preparing file …",
  "Weitere Möglichkeiten": "More options",
  "⬇ Datei speichern": "⬇ Save file",
  "💚 WhatsApp öffnen": "💚 Open WhatsApp",
  "Begleittext kopieren": "Copy caption",
  "📱 Datei ans Handy übertragen": "📱 Transfer file to phone",
  "Privater QR-Code zum Mediendownload": "Private QR code for media download",
  "QR ausblenden": "Hide QR code",
  "Status/Story ist erst veröffentlicht, wenn du es in WhatsApp oder TikTok bestätigst. Ein direkter Web-Link in den Status-/Story-Editor ist nicht verfügbar.": "Your status or Story is published only after you confirm it in WhatsApp or TikTok. A direct web link to the status or Story editor is not available."
};
const v178Localized = new Map();
function v178T(de,en){return window.tsLanguage?.get()==='en'?(en||v178Translations[de]||de):de;}
function v178Text(el,de,en){v178Localized.set(el,[de,en]);el.textContent=v178T(de,en);}
function v178RefreshLanguage(){for(const [el,[de,en]] of v178Localized)el.textContent=v178T(de,en);}
document.addEventListener('ts-language-change',v178RefreshLanguage);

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
  v178Text($('v178WaOpen'),mobile?'WhatsApp öffnen':'2 · WhatsApp Web öffnen ↗');
  v178Text($('v178Save'),desktop?'1 · Status-Datei speichern':'Datei speichern');
  if(desktop){pc.append($('v178Save'),$('v178WaOpen'));extras.append($('v178Copy'),$('v178Desktop'));}
  else{extras.append($('v178Save'),$('v178WaOpen'),$('v178Copy'),$('v178Desktop'));}
  v178Text($('v178Help'),desktop?'Datei speichern, WhatsApp Web öffnen und unter Status (+) die Datei auswählen.':wa?'Im Teilen-Menü WhatsApp → Mein Status auswählen.':'Im Teilen-Menü TikTok auswählen und dort als Story veröffentlichen.');
  v178Text($('v178Destination'),destination==='tiktok'?'TikTok-Story teilen':'WhatsApp-Status teilen');
  $('v178Name').textContent=item?.original_name||mediaId;
  v178Text($('v178Status'),'Datei wird vorbereitet …');
  const share=$('v178ShareNow');share.disabled=true;v178Text(share,'Datei wird vorbereitet …');
  $('v178Save').disabled=true;$('v178Copy').hidden=!v178PreparedCaption;
  if(!dialog.open)dialog.showModal();
  try{
    const resp=await fetch('/api/media/'+encodeURIComponent(mediaId),{headers:{'X-Admin-Token':auth},signal:request.signal});
    if(!resp.ok)throw Error(v178T('Mediendatei konnte nicht geladen werden.'));
    const blob=await resp.blob();if(request.signal.aborted||v178Request!==request||auth!==v178Session)return;
    const mime=item?.mime||blob.type;
    const file=new File([blob],item?.original_name||('story.'+(mime==='video/mp4'?'mp4':'jpg')),{type:mime});
    v178PreparedFile=file;v178ThumbUrl=URL.createObjectURL(file);
    const preview=$(mime.startsWith('video/')?'v178Video':'v178Preview');preview.src=v178ThumbUrl;preview.hidden=false;
    let supported=false;try{supported=!!(navigator.share&&navigator.canShare?.({files:[file]}));}catch{}
    share.disabled=!supported;v178Text(share,supported?(wa?'💚 Status-Datei teilen':'Jetzt teilen'):'Datei-Teilen nicht verfügbar');$('v178Save').disabled=false;if(!supported&&!desktop)$('v178More').open=true;
    v178Text($('v178Status'),supported?(wa?(mobile?'Datei bereit. WhatsApp → Mein Status auswählen.':'Datei bereit. Das Systemmenü bietet Status nicht auf jedem PC an. Nutze alternativ WhatsApp Web.'):'Datei bereit. Wähle TikTok im Teilen-Menü.'):(wa?(mobile?'Datei bereit. Speichern und in WhatsApp unter Aktuelles → Mein Status auswählen.':'Datei bereit. Speichern und in WhatsApp Web im Status-Bereich hinzufügen.'):'Datei bereit. Speichere sie und öffne TikTok.'));
  }catch(e){if(!request.signal.aborted){v178Text($('v178Status'),'Datei konnte nicht vorbereitet werden: '+e.message,'Could not prepare file: '+e.message);$('v178Save').disabled=false;if(!desktop)$('v178More').open=true;}}
}
$('v178Dialog')?.addEventListener('close',()=>{if(!$('v178Dialog').open)v178Clear();});
$('v178Close')?.addEventListener('click',v178Close);
$('v178Save')?.addEventListener('click',()=>{if(auth!==v178Session)return;if(v178PreparedFile&&v178ThumbUrl){const a=document.createElement('a');a.href=v178ThumbUrl;a.download=v178PreparedFile.name;a.click();}else if(v178PreparedMediaId)downloadMedia(v178PreparedMediaId);});
$('v178Copy')?.addEventListener('click',async()=>{if(auth!==v178Session)return;try{await navigator.clipboard.writeText(v178PreparedCaption);toast(v178T('Begleittext kopiert.'));}catch{toast(v178T('Begleittext konnte nicht kopiert werden.'),true);}});
$('v178ShareNow')?.addEventListener('click',async()=>{
  if(!v178PreparedFile||!navigator.share||auth!==v178Session)return;
  const request=v178Request,button=$('v178ShareNow');button.disabled=true;$('v178Video').pause();
  try{await navigator.share({files:[v178PreparedFile]});if(request===v178Request&&auth===v178Session){v178Text($('v178Status'),'Datei übergeben. Erst nach Veröffentlichung in der Ziel-App als erledigt markieren.');toast(v178T('Datei übergeben – Veröffentlichung noch nicht bestätigt.','File shared — publication not yet confirmed.'));}}
  catch(e){if(request===v178Request&&auth===v178Session){v178Text($('v178Status'),e.name==='AbortError'?'Teilen abgebrochen. Du kannst es erneut versuchen.':'Datei-Teilen fehlgeschlagen. Bitte Datei speichern und in der Ziel-App auswählen.');}}
  finally{if(request===v178Request)button.disabled=false;}
});

$('v178WaOpen')?.addEventListener('click',()=>{if(auth!==v178Session)return;if(v178IsMobile())location.href='whatsapp://';else window.open('https://web.whatsapp.com/','_blank','noopener,noreferrer');});

function v178IsMobile(){return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);}
function v178ResetQr(){
  v178QrRequest?.abort();v178QrRequest=null;
  if(v178QrUrl)URL.revokeObjectURL(v178QrUrl);v178QrUrl='';
  $('v178QrImage')?.removeAttribute('src');
  if($('v178QrPanel'))$('v178QrPanel').hidden=true;
  if($('v178QrStatus'))v178Text($('v178QrStatus'),'');
}
async function v178ShowQr(){
  if(!v178PreparedMediaId||auth!==v178Session||v178DestinationMode!=='whatsapp'||v178IsMobile())return;
  v178ResetQr();
  const request=new AbortController();v178QrRequest=request;
  const button=$('v178QrButton');button.disabled=true;
  $('v178QrPanel').hidden=false;$('v178QrImage').hidden=true;
  v178Text($('v178QrStatus'),'Privater Handy-Link wird erstellt …');
  try{
    const response=await fetch('/api/whatsapp/mobile-qr/'+encodeURIComponent(v178PreparedMediaId),{headers:{'X-Admin-Token':auth},signal:request.signal,cache:'no-store'});
    if(!response.ok)throw Error(v178T('QR nicht verfügbar (HTTP '+response.status+'). Bitte Datei speichern.','QR unavailable (HTTP '+response.status+'). Save the file instead.'));
    const blob=await response.blob();
    if(request!==v178QrRequest||request.signal.aborted||auth!==v178Session)return;
    if(blob.type!=='image/png')throw Error(v178T('Ungültiger QR-Code.'));
    v178QrUrl=URL.createObjectURL(blob);$('v178QrImage').src=v178QrUrl;$('v178QrImage').hidden=false;
    v178Text($('v178QrStatus'),'Mit dem Handy scannen, Datei speichern und in WhatsApp als Status wählen. Link 20 Minuten gültig – nicht weitergeben.');
  }catch(e){if(request===v178QrRequest&&!request.signal.aborted&&auth===v178Session)v178Text($('v178QrStatus'),e.message);}
  finally{if(request===v178QrRequest)button.disabled=false;}
}
$('v178QrButton')?.addEventListener('click',v178ShowQr);
$('v178QrHide')?.addEventListener('click',()=>{v178ResetQr();$('v178QrButton').disabled=false;});

const v178StaticNodes=[];
for(const el of document.querySelectorAll('#v178Dialog *')){
 if(!['v178Name','v178Destination','v178Status','v178ShareNow','v178Save','v178WaOpen','v178Help','v178QrStatus'].includes(el.id))for(const node of el.childNodes){if(node.nodeType===3&&Object.hasOwn(v178Translations,node.nodeValue.trim()))v178StaticNodes.push([node,null,node.nodeValue.trim()]);}
 for(const attr of ['aria-label','alt','title']){const de=el.getAttribute(attr);if(de&&Object.hasOwn(v178Translations,de))v178StaticNodes.push([el,attr,de]);}
}
document.addEventListener('ts-language-change',()=>{for(const [node,attr,de] of v178StaticNodes){if(attr)node.setAttribute(attr,v178T(de));else node.nodeValue=v178T(de);}});
for(const id of ['v178Destination','v178Status','v178ShareNow','v178Save','v178WaOpen']){const el=$(id);if(el)v178Text(el,el.textContent.trim());}
