'use strict';
const tsCreativeDictionary = {"TimeSave Social · Mediathek": "TimeSave Social · Media library", "Dateien auswählen": "Select files", "Schließen": "Close", "Gerät durchsuchen": "Browse device", "Ordner öffnen": "Open folder", "Systemauswahl": "System file picker", "Keine Datei": "No file", "Dateien oder Ordner suchen …": "Search files or folders …", "Dateien suchen": "Search files", "Dateityp": "File type", "Alle Medien": "All media", "Bilder": "Images", "Videos": "Videos", "Weitere anzeigen": "Show more", "Auswahl übernehmen": "Use selection", "← Zurück": "← Back", "Übersicht": "Overview", "Keine passenden Medien gefunden.": "No matching media found.", "Dieser Browser unterstützt die Übernahme nicht. Bitte native Dateiauswahl verwenden.": "This browser cannot import the selection. Please use the system file picker.", "KREATIVSTUDIO": "CREATIVE STUDIO", "Medium gestalten": "Edit media", "← Übersicht": "← Overview", "Bild oder Video bearbeiten": "Edit image or video", "Aus deiner Mediathek auswählen": "Choose from your media library", "Karussell gestalten": "Create carousel", "Mehrere Fotos als Beitrag": "Multiple photos in one post", "Fotovideo erstellen": "Create photo video", "Mehrere Bilder als MP4": "Multiple images as an MP4", "Kamera & Upload": "Camera & upload", "Neue Medien aufnehmen oder hochladen": "Capture or upload new media", "Leere Farbfläche gestalten": "Create a solid-color canvas", "Ein eigenes Textbild auf einer einfarbigen Fläche – ohne KI.": "Create your own text image on a solid background — without AI.", "Hintergrund": "Background", "Hintergrundfarbe für neues Bild": "Background color for new image", "Fläche öffnen": "Open canvas", "Bild oder Video auswählen": "Select image or video", "Dein Karussell": "Your carousel", "Bilder einzeln gestalten und die fertigen JPGs hier in Reihenfolge zusammenstellen.": "Edit images individually and arrange the finished JPGs here in order.", "JPG hinzufügen": "Add JPG", "Zur TikTok-Karussell-Veröffentlichung": "Publish TikTok carousel", "Ausgewähltes Bild bearbeiten": "Edit selected image", "Entwurf leeren": "Clear draft", "Entwurf bleibt in diesem Browser gespeichert, solange die Medien verfügbar sind.": "The draft stays saved in this browser while the media remains available.", "Was möchtest du gestalten?": "What would you like to create?", "Bitte laufenden Export abschließen.": "Please finish the current export.", "Bild oder Video auswählen …": "Select image or video …", "JPG auswählen …": "Select JPG …", "Video bearbeiten": "Edit video", "Bild bearbeiten": "Edit image", "Entfernen": "Remove", "Maximal 35 JPGs.": "Maximum 35 JPGs.", "Karussell-Entwurf leeren? Die Originalbilder bleiben erhalten.": "Clear the carousel draft? Original images will be retained.", "Bearbeitetes Bild im Karussell ersetzt. Original bleibt erhalten.": "Edited image replaced in carousel. The original is retained.", "Die bisherige TikTok-Bildauswahl durch dieses Karussell ersetzen?": "Replace the current TikTok image selection with this carousel?", "Bitte TikTok-Konto und Foto-Beitrag auswählen.": "Select a TikTok account and photo post.", "Karussell übernommen. Bitte Konto, Text und Termin prüfen.": "Carousel added. Check the account, caption and scheduled time.", "Farben": "Colors", "Fertig": "Finish", "Ansicht": "View", "Medium wechseln": "Change media", "Kontur & Texteffekte": "Outline & text effects", "Konturfarbe": "Outline color", "Konturstärke": "Outline width", "Effektfarbe": "Effect color", "Schatten": "Shadow", "Leuchten": "Glow", "Individueller Rahmen": "Custom frame", "Rahmenfarbe": "Frame color", "Rahmenstärke (0–5 %)": "Frame width (0–5%)", "Querformat 16:9": "Landscape 16:9", "Licht & Farbe": "Light & color", "Bild": "Image"};
function tsCreativeText(de){return globalThis.tsLanguage?.get()==='en'?(tsCreativeDictionary[de]||de):de;}
function tsCreativeBind(root){
 const slots=[];const walk=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);let n;
 while((n=walk.nextNode())){const de=n.nodeValue.trim();if(n.parentElement?.id==='v2146Title'||n.parentElement?.hasAttribute('data-confirm'))continue;if(Object.hasOwn(tsCreativeDictionary,de)){const node=n,original=n.nodeValue;slots.push(()=>{node.nodeValue=original.replace(de,tsCreativeText(de));});}}
 for(const el of [root,...root.querySelectorAll('[aria-label],[placeholder],[title]')])for(const attr of ['aria-label','placeholder','title']){const de=el.getAttribute(attr);if(Object.hasOwn(tsCreativeDictionary,de))slots.push(()=>el.setAttribute(attr,tsCreativeText(de)));}
 const apply=()=>{for(const update of slots)update();};document.addEventListener('ts-language-change',apply);apply();
}

// Match all search terms, including canonically equivalent Unicode filenames.
function tsPickerMatches(entries, query, type){
 const normalize=value=>String(value||'').normalize('NFC').toLowerCase();
 const terms=normalize(query).trim().split(/\s+/).filter(Boolean);
 return entries.filter(entry=>{
  const kind=entry.mime.startsWith('video/')?'video':'image';
  if(type && kind!==type)return false;
  const path=normalize(entry.path);
  return terms.every(term=>path.includes(term));
 });
}

// Retain only selections that actually exist in the current picker.
function tsPickerSelection(entries, ids, multiple){
 const available=new Set(entries.map(entry=>entry.id));
 return new Set([...new Set(ids)].filter(id=>available.has(id)).slice(0,multiple?undefined:1));
}

// Original module: v2139.js
/* One preview picker for media selects and local imports. Existing change handlers own uploads. */
(() => {
 const selects = '#v2143Source,#v2143Add,#studioSource,#v9VideoSource,#v2134Music,#editMedia,#composerMedia,#slot0,#slot1,#slot2,#slot3,.calendar-image,.v10-media-select,select[data-field="mediaId"]';
 const inputs = '#uploadFiles,#v12ImageFiles,#v12VideoFiles,#v10UploadFiles,#v177StudioUpload';
 const dlg=document.createElement('dialog'); dlg.className='ts-picker'; dlg.setAttribute('aria-labelledby','tsPickerTitle');
 dlg.innerHTML=`<header><div><small>TimeSave Social · Mediathek</small><h2 id="tsPickerTitle">Dateien auswählen</h2></div><button type="button" data-close aria-label="Schließen">✕</button></header><div class="ts-picker-actions"><button type="button" data-files>Gerät durchsuchen</button><button type="button" data-folder>Ordner öffnen</button><button type="button" data-native>Systemauswahl</button><button type="button" data-clear>Keine Datei</button></div><div class="ts-picker-filters"><input type="search" placeholder="Dateien oder Ordner suchen …" aria-label="Dateien suchen"><select aria-label="Dateityp"><option value="">Alle Medien</option><option value="image">Bilder</option><option value="video">Videos</option></select></div><div data-path></div><p data-info role="status" aria-live="polite"></p><div class="ts-picker-grid"></div><footer><span data-selection aria-live="polite"></span><button type="button" data-more>Weitere anzeigen</button><button type="button" data-confirm>Auswahl übernehmen</button></footer>`;
 tsCreativeBind(dlg); document.body.append(dlg);
 const q=s=>dlg.querySelector(s), grid=q('.ts-picker-grid'), search=q('input'), filter=q('select');
 let nativePass=null, observer=null, queue=[], running=0, searchTimer=0, pickerGeneration=0;
 const MAX_PREVIEWS=3;
 function drain(){while(running<MAX_PREVIEWS && queue.length){const job=queue.shift();if(job.signal.aborted)continue;running++;Promise.resolve().then(()=>{if(!job.signal.aborted)return job.run();}).catch(()=>{}).finally(()=>{running--;drain();});}}
 function schedule(node,run){const job={signal:abort.signal,run};if(observer){node._previewJob=job;observer.observe(node);}else{queue.push(job);drain();}}
 let target=null, entries=[], picked=new Set(), folder='', limit=24, urls=[], abort=null, local=false, previousFocus=null;
 const release=()=>{observer?.disconnect();observer=null;queue=[];abort?.abort();abort=null;for(const v of grid.querySelectorAll("video")){v.pause();v.removeAttribute("src");v.load();}for(const url of urls)URL.revokeObjectURL(url);urls=[];grid.replaceChildren();};
 const btn=(text,action)=>{const b=document.createElement('button');b.type='button';b.textContent=text;b.addEventListener('click',action);return b;};
 const kind=e=>e.mime.startsWith('video/')?'video':'image';
 function thumb(e,container){
  const image=document.createElement('img');image.alt='';image.loading='lazy';image.decoding='async';container.append(image);
  const signal=abort.signal;
  container.dataset.fallback=kind(e)==='video'?'▶':'▧';
  schedule(container,async()=>{
   if(signal.aborted)return;
   try{
    if(e.file && kind(e)==='video'){
     const url=URL.createObjectURL(e.file);
     const video=document.createElement('video');video.muted=true;video.playsInline=true;video.preload='metadata';
     await new Promise((resolve,reject)=>{
      const finish=()=>{clearTimeout(timer);signal.removeEventListener('abort',cancel);video.onseeked=video.onerror=video.onloadedmetadata=null;};
      const cancel=()=>{finish();reject(Error('aborted'));};const timer=setTimeout(cancel,4000);
      signal.addEventListener('abort',cancel,{once:true});video.onerror=cancel;
      video.onloadedmetadata=()=>{video.currentTime=Math.min(.3,(video.duration||1)/2);};video.onseeked=()=>{finish();resolve();};video.src=url;
     }).then(()=>{if(signal.aborted)return;const canvas=document.createElement('canvas');const scale=Math.min(1,320/Math.max(video.videoWidth,video.videoHeight));canvas.width=Math.max(1,Math.round(video.videoWidth*scale));canvas.height=Math.max(1,Math.round(video.videoHeight*scale));canvas.getContext('2d').drawImage(video,0,0,canvas.width,canvas.height);image.src=canvas.toDataURL('image/jpeg',.72);}).finally(()=>{video.pause();video.removeAttribute('src');video.load();URL.revokeObjectURL(url);});
    }else if(e.file){const url=URL.createObjectURL(e.file);urls.push(url);image.src=url;}
    else{const r=await fetch('/api/media/'+encodeURIComponent(e.id)+'/thumbnail',{headers:{'X-Admin-Token':auth},signal});if(!r.ok)throw Error();const blob=await r.blob();if(signal.aborted)return;const url=URL.createObjectURL(blob);urls.push(url);image.src=url;}
    delete container.dataset.fallback;
   }catch{if(!signal.aborted)image.remove();}
  });
 }
 function render(){
  release();abort=new AbortController();if('IntersectionObserver' in window)observer=new IntersectionObserver((records,source)=>{if(source!==observer)return;for(const r of records){if(!r.isIntersecting)continue;source.unobserve(r.target);const job=r.target._previewJob;if(job&&!job.signal.aborted)queue.push(job);delete r.target._previewJob;}drain();},{root:dlg,rootMargin:'100px'});const matching=tsPickerMatches(entries,search.value,filter.value);
  const prefix=folder?folder+'/':'';const direct=matching.filter(e=>e.path.startsWith(prefix));const folders=new Map(), files=[];
  for(const e of direct){const tail=e.path.slice(prefix.length), i=tail.indexOf('/');if(i>=0){const name=tail.slice(0,i);if(!folders.has(name))folders.set(name,[]);folders.get(name).push(e);}else files.push(e);}
  q('[data-path]').replaceChildren();if(folder)q('[data-path]').append(btn(tsCreativeText('← Zurück'),()=>{folder=folder.split('/').slice(0,-1).join('/');limit=24;render();}));q('[data-path]').append(document.createTextNode(folder?' '+folder:tsCreativeText('Übersicht')));
  const items=[...Array.from(folders,([name,contents])=>({name,contents})),...files];
  for(const item of items.slice(0,limit)){
   const isFolder=!!item.contents;const card=btn('',()=>{if(isFolder){folder=prefix+item.name;limit=24;render();}else{if(!local||!target.multiple)picked.clear();else if(picked.has(item.id)){picked.delete(item.id);update();return;}picked.add(item.id);update();}});card.className='ts-picker-card';card.title=item.name;if(!isFolder)card.dataset.key=item.id;
   const visual=document.createElement('div');visual.className='ts-picker-thumb'+(isFolder?' ts-picker-mosaic':'');
   if(isFolder){for(const e of item.contents.slice(0,4)){const cell=document.createElement('div');thumb(e,cell);visual.append(cell);}}else thumb(item,visual);
   const title=document.createElement('strong');title.textContent=(isFolder?'📁 ':'')+item.name;const meta=document.createElement('small');meta.textContent=isFolder?`${item.contents.length} ${tsMediaT("Medien","media items")}`:`${kind(item)==='video'?'Video':tsCreativeText('Bild')}${item.bytes?' · '+(item.bytes/1048576).toFixed(1)+' MB':''}`;card.append(visual,title,meta);grid.append(card);
  }
  q('[data-more]').hidden=items.length<=limit;q('[data-info]').textContent=items.length?`${direct.length} ${tsMediaT("Medien verfügbar","media items available")}`:tsCreativeText('Keine passenden Medien gefunden.');update();
 }
 function update(){for(const card of grid.querySelectorAll('[data-key]')){const on=picked.has(card.dataset.key);card.classList.toggle('selected',on);card.setAttribute('aria-pressed',String(on));}q('[data-selection]').textContent=picked.size?`${picked.size} ${tsMediaT("ausgewählt","selected")}`:'';q('[data-confirm]').textContent=picked.size?tsMediaT(`${picked.size} Datei${picked.size===1?'':'en'} übernehmen`,`Use ${picked.size} ${picked.size===1?'file':'files'}`):tsCreativeText('Auswahl übernehmen');q('[data-confirm]').disabled=!picked.size;}
 function start(el){++pickerGeneration;target=el;local=el.type==='file';previousFocus=document.activeElement;folder='';limit=24;picked=new Set();search.value='';filter.value='';entries=[];q('[data-files]').hidden=!local;q('[data-native]').hidden=!local;q('[data-folder]').hidden=!local||!('webkitdirectory' in document.createElement('input'));q('[data-clear]').hidden=local||!Array.from(el.options||[]).some(o=>o.value==='');
  if(local){setFiles(Array.from(el.files||[]),true);}else{const allowed=new Set(Array.from(el.options).filter(o=>!o.disabled).map(o=>o.value));entries=media.filter(m=>allowed.has(String(m.id))&&!m.missing).map(m=>({id:String(m.id),name:m.original_name,mime:m.mime,bytes:m.bytes,path:(m.mime.startsWith('video/')?'Videos/':'Bilder/')+m.original_name.replaceAll('/','_')}));picked=tsPickerSelection(entries,[el.value],false);}
  render();if(!dlg.open)dlg.showModal();search.focus();
 }
 function accepted(file){const name=file.name.toLowerCase(),mime=file.type.toLowerCase();return !target.accept || target.accept.split(',').map(s=>s.trim().toLowerCase()).some(s=>s.startsWith('.')?name.endsWith(s):s.endsWith('/*')?mime.startsWith(s.slice(0,-1)):mime===s||(!mime&&({'image/jpeg':/\.jpe?g$/,'image/png':/\.png$/,'video/mp4':/\.mp4$/}[s]?.test(name))));}
 function setFiles(files,selectAll){entries=files.filter(accepted).map((f,i)=>({id:String(i),name:f.name,mime:f.type||(/\.mp4$/i.test(f.name)?'video/mp4':'image/png'),bytes:f.size,path:f.webkitRelativePath||f.name,file:f}));picked=tsPickerSelection(entries,selectAll?entries.map(e=>e.id):[],target.multiple);}
 function browse(directory){const original=target, session=auth, generation=++pickerGeneration;const picker=document.createElement('input');picker.type='file';picker.accept=target.accept;picker.multiple=directory||target.multiple;if(directory)picker.webkitdirectory=true;picker.addEventListener('change',()=>{if(!dlg.open||target!==original||auth!==session||generation!==pickerGeneration||!picker.files.length)return;setFiles(Array.from(picker.files),!directory);folder='';limit=24;render();},{once:true});picker.click();}
 q('[data-native]').onclick=()=>{const el=target;dlg.close();nativePass=el;try{el.click();}finally{nativePass=null;}};
 q('[data-files]').onclick=()=>browse(false);q('[data-folder]').onclick=()=>browse(true);q('[data-close]').onclick=()=>dlg.close();q('[data-more]').onclick=()=>{limit+=24;render();};q('[data-clear]').onclick=()=>{const el=target;dlg.close();el.value='';el.dispatchEvent(new Event('change',{bubbles:true}));};
 q('[data-confirm]').onclick=()=>{const el=target;if(!el?.isConnected)return dlg.close();if(local){try{const transfer=new DataTransfer();entries.filter(e=>picked.has(e.id)).forEach(e=>transfer.items.add(e.file));el.files=transfer.files;}catch{q('[data-info]').textContent=tsCreativeText('Dieser Browser unterstützt die Übernahme nicht. Bitte native Dateiauswahl verwenden.');return;}}else{const id=[...picked][0];if(!Array.from(el.options).some(o=>o.value===id&&!o.disabled))return;q('[data-info]').textContent='';el.value=id;}dlg.close();el.dispatchEvent(new Event('change',{bubbles:true}));};
 document.addEventListener('ts-language-change',()=>{if(dlg.open)render();else update();});
 document.addEventListener('ts-media-session-reset',()=>{++pickerGeneration;clearTimeout(searchTimer);if(dlg.open)dlg.close();release();entries=[];picked.clear();target=null;previousFocus=null;});
 search.oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(dlg.open){folder='';limit=24;render();}},180);};filter.onchange=()=>{clearTimeout(searchTimer);folder='';limit=24;render();};dlg.addEventListener('close',()=>{if(dlg.open)return;++pickerGeneration;clearTimeout(searchTimer);release();entries=[];picked.clear();target=null;previousFocus?.focus?.();previousFocus=null;});
 // Keep native form controls and their existing event handlers; intercept only user activation.
 document.addEventListener('click',ev=>{let el=ev.target.closest?.(selects+','+inputs);if(!el){const label=ev.target.closest?.('label');if(label?.control?.matches(inputs))el=label.control;}if(!el||el===nativePass||el.disabled||dlg.open)return;if(el.type==='file'&&typeof DataTransfer==='undefined')return;ev.preventDefault();ev.stopPropagation();start(el);},true);
 document.addEventListener('mousedown',ev=>{if(ev.target.matches?.(selects)&&!ev.target.disabled&&!dlg.open)ev.preventDefault();},true);
 document.addEventListener('keydown',ev=>{if(!['Enter',' ','ArrowDown'].includes(ev.key)||dlg.open||!ev.target.matches?.(selects+','+inputs)||ev.target.disabled)return;if(ev.target.type==='file'&&typeof DataTransfer==='undefined')return;ev.preventDefault();start(ev.target);},true);
})();

;
// Original module: v2143.js
/* One creative entry point. Existing image/video renderers stay independent. */
(() => {
 const panes=['studio','videoStudio','v17Montage'];
 const header=document.createElement('div');header.className='v2143-header';
 header.innerHTML='<div class="v2146-top"><div><small>KREATIVSTUDIO</small><strong id="v2146Title">Medium gestalten</strong></div><button type="button" class="outline" data-home>← Übersicht</button></div><div class="v2146-home" hidden><div class="v2146-choices"><button type="button" data-pick-media><span aria-hidden="true">▧</span><strong>Bild oder Video bearbeiten</strong><small>Aus deiner Mediathek auswählen</small></button><button type="button" data-mode="carousel"><span aria-hidden="true">▤</span><strong>Karussell gestalten</strong><small>Mehrere Fotos als Beitrag</small></button><button type="button" data-mode="montage"><span aria-hidden="true">▶</span><strong>Fotovideo erstellen</strong><small>Mehrere Bilder als MP4</small></button><button type="button" data-mode="camera"><span aria-hidden="true">◎</span><strong>Kamera & Upload</strong><small>Neue Medien aufnehmen oder hochladen</small></button></div><details class="v2146-blank"><summary>Leere Farbfläche gestalten</summary><p>Ein eigenes Textbild auf einer einfarbigen Fläche – ohne KI.</p><label>Hintergrund <input type="color" value="#ffffff" aria-label="Hintergrundfarbe für neues Bild"></label><button type="button" data-mode="blank">Fläche öffnen</button></details></div><div class="v2146-source"><select id="v2143Source" aria-label="Bild oder Video auswählen" tabindex="-1"></select></div>';
 tsCreativeBind(header);
 const source=header.querySelector('select'), blankColor=header.querySelector('input[type=color]');
 const home=header.querySelector('.v2146-home');
 let homeOpen=false;
 function setHome(open){if(open && (studioBusy||v9VideoBusy||$('v17MontageRender')?.disabled)){toast(tsCreativeText('Bitte laufenden Export abschließen.'),true);return;}if(open){$('v9PreviewVideo')?.pause();header.querySelector('#v2146Title').textContent=tsCreativeText('Was möchtest du gestalten?');fill();}homeOpen=open;home.hidden=!open;header.classList.toggle('is-home',open);for(const pane of panes)$(pane)?.classList.toggle('v2146-home-open',open);}
 header.querySelector('[data-home]').onclick=()=>setHome(!homeOpen);
 header.querySelectorAll('[data-pick-media]').forEach(b=>b.onclick=()=>source.click());
 const carousel=document.createElement('div');carousel.className='v2143-carousel';carousel.hidden=true;
 carousel.innerHTML='<h2>Dein Karussell</h2><p>Bilder einzeln gestalten und die fertigen JPGs hier in Reihenfolge zusammenstellen.</p><label>JPG hinzufügen<select id="v2143Add"></select></label><div class="v2143-slides"></div><p data-info role="status"></p><button type="button" data-publish>Zur TikTok-Karussell-Veröffentlichung</button><button type="button" class="outline" data-edit>Ausgewähltes Bild bearbeiten</button><button type="button" class="outline" data-reset>Entwurf leeren</button><small>Entwurf bleibt in diesem Browser gespeichert, solange die Medien verfügbar sind.</small>';
 tsCreativeBind(carousel);
 const montage=$('v17Montage');montage.append(carousel);
 let slides=[], selected=0, carouselMode=false, draftAuth=null, draftKey=null, draftSeq=0, editing=null;
 const cards=new Map();
 function persist(){if(draftAuth!==auth||!draftKey)return;try{localStorage.setItem(draftKey,JSON.stringify({slides,selected}));}catch{}}
 async function restore(){
  if(draftAuth===auth)return;
  const owner=auth, seq=++draftSeq; draftAuth=owner;draftKey=null;slides=[];selected=0;editing=null;cards.clear();carousel.querySelector('.v2143-slides').replaceChildren();
  if(!owner||!globalThis.crypto?.subtle)return;
  try{const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(owner));if(seq!==draftSeq||auth!==owner)return;draftKey='ts-carousel-v1:'+Array.from(new Uint8Array(hash),b=>b.toString(16).padStart(2,'0')).join('');const saved=JSON.parse(localStorage.getItem(draftKey)||'null');if(saved&&Array.isArray(saved.slides)){slides=[...new Set(saved.slides.filter(x=>typeof x==='string'))].slice(0,35);selected=Number.isInteger(saved.selected)?saved.selected:0;}}catch{}
 }

 function options(el,items,label){const val=el.value;el.replaceChildren(new Option(tsCreativeText(label),''),...items.map(m=>new Option(m.original_name,m.id)));if(items.some(m=>String(m.id)===val))el.value=val;}
 function available(){return media.filter(m=>!m.missing && (m.mime==='video/mp4'||m.mime?.startsWith('image/')));}
 function fill(){options(source,available(),'Bild oder Video auswählen …');options($('v2143Add'),available().filter(m=>m.mime==='image/jpeg'&&!slides.includes(m.id)),'JPG auswählen …');}
 function choose(id,fromCarousel=false){if(!fromCarousel)editing=null;const m=available().find(x=>x.id===id);if(!m)return;if(studioBusy||v9VideoBusy){toast(tsCreativeText('Bitte laufenden Export abschließen.'),true);return;}setHome(false);carouselMode=false;if(m.mime==='video/mp4')openVideoStudio(id);else {if($('studioSource').value!==id&&!fromCarousel)resetImageDesign();openStudio(id);}source.value=id;header.querySelector('#v2146Title').textContent=m.mime==='video/mp4'?tsCreativeText('Video bearbeiten'):tsCreativeText('Bild bearbeiten');}
 source.addEventListener('change',()=>choose(source.value));
 function renderSlides(){
  slides=slides.filter(id=>available().some(m=>m.id===id&&m.mime==='image/jpeg'));selected=Math.max(0,Math.min(selected,slides.length-1));
  const root=carousel.querySelector('.v2143-slides');
  for(const [id,card] of cards)if(!slides.includes(id)){card.remove();cards.delete(id);}
  slides.forEach((id,i)=>{
   let card=cards.get(id);
   if(!card){card=document.createElement('article');const img=document.createElement('img');img.alt='';img.loading='lazy';loadImageInto(img,id);const pick=document.createElement('button');pick.type='button';pick.dataset.pick='';pick.onclick=()=>{selected=slides.indexOf(id);renderSlides();};const controls=document.createElement('div');for(const [label,step] of [['↑',-1],['↓',1],['Entfernen',0]]){const b=document.createElement('button');b.type='button';b.textContent=tsCreativeText(label);b.dataset.step=step;b.onclick=()=>{const index=slides.indexOf(id),keep=slides[selected];if(index<0)return;if(!step)slides.splice(index,1);else if(index+step>=0&&index+step<slides.length)[slides[index],slides[index+step]]=[slides[index+step],slides[index]];selected=Math.max(0,slides.indexOf(keep));renderSlides();};controls.append(b);}card.append(img,pick,controls);cards.set(id,card);}
   card.querySelector('[data-step="0"]').textContent=tsCreativeText('Entfernen');const pick=card.querySelector('[data-pick]');pick.textContent=(i===selected?'✓ ':'')+tsCreativeText('Bild')+' '+(i+1);pick.setAttribute('aria-pressed',String(i===selected));card.querySelector('[data-step="-1"]').disabled=i===0;card.querySelector('[data-step="1"]').disabled=i===slides.length-1;card.classList.toggle('selected',i===selected);if(root.children[i]!==card)root.insertBefore(card,root.children[i]||null);
  });
  carousel.querySelector('[data-info]').textContent=slides.length+' / 35 '+tsCreativeText('Bilder')+' · TikTok';carousel.querySelector('[data-publish]').disabled=slides.length<2;carousel.querySelector('[data-edit]').disabled=!slides.length;carousel.querySelector('[data-reset]').disabled=!slides.length;fill();persist();
 }
 $('v2143Add').addEventListener('change',e=>{if(slides.length>=35){toast(tsCreativeText('Maximal 35 JPGs.'),true);return;}if(e.target.value&&!slides.includes(e.target.value)){slides.push(e.target.value);selected=slides.length-1;}renderSlides();});
 carousel.querySelector('[data-reset]').onclick=()=>{if(confirm(tsCreativeText('Karussell-Entwurf leeren? Die Originalbilder bleiben erhalten.'))){slides=[];selected=0;editing=null;renderSlides();}};
 carousel.querySelector('[data-edit]').onclick=()=>{if(studioBusy||v9VideoBusy||!slides[selected])return;editing={id:slides[selected],owner:auth};resetImageDesign();choose(editing.id,true);};
 const priorSave=saveStudio;saveStudio=async function(plan){const edit=editing;const result=await priorSave(plan);if(!plan&&edit&&edit===editing&&edit.owner===auth&&result?.id&&slides.includes(edit.id)){const idx=slides.indexOf(edit.id);slides[idx]=result.id;selected=idx;editing=null;mode('carousel');toast(tsCreativeText('Bearbeitetes Bild im Karussell ersetzt. Original bleibt erhalten.'));}return result;};
 carousel.querySelector('[data-publish]').onclick=()=>{if(slides.length<2)return;const existing=v17State.targets.find(t=>t.provider==='tiktok'&&t.format==='post');if(existing&& !confirm(tsCreativeText('Die bisherige TikTok-Bildauswahl durch dieses Karussell ersetzen?')))return;v17State.defaultImage=slides[0];v17SetKind('image');nav('publish');if(!existing)v17AddTarget('tiktok','post','image');const target=existing||v17State.targets.find(t=>t.provider==='tiktok'&&t.format==='post');if(!target){toast(tsCreativeText('Bitte TikTok-Konto und Foto-Beitrag auswählen.'),true);return;}target.mediaIds=slides.slice();target.mediaId=slides[0];target.coverIndex=0;v17RenderSelectedTargets();toast(tsCreativeText('Karussell übernommen. Bitte Konto, Text und Termin prüfen.'));};
 function resetImageDesign(){v209StudioTextLayers=[];v209ActiveImgLayer=-1;v209LoadImgLayerToInputs();for(const [id,value] of Object.entries({studioLook:'original',studioTint:'none',studioDecor:'none',studioSignature:'',studioCaption:'',v203Bright:100,v203Contrast:100,v203Sat:100,v203Warm:0,v203Vignette:0,ImgFrameWidth:0})) {const el=$(id);if(el){el.value=value;el.dispatchEvent(new Event('input',{bubbles:true}));}}}
 function mode(next){if(studioBusy||v9VideoBusy){toast(tsCreativeText('Bitte laufenden Export abschließen.'),true);return;}editing=null;setHome(false);carouselMode=next==='carousel';if(next==='camera'){nav('mediaHub');$('v197CameraStudio')?.scrollIntoView({block:'start'});return;}if(next==='blank'){if(studioBusy||v9VideoBusy)return;nav('studio');resetImageDesign();$('studioSource').value='';studioChoose();const canvas=document.createElement('canvas');[canvas.width,canvas.height]=studioDimensions[$('studioFormat').value]||studioDimensions.story;const ctx=canvas.getContext('2d');ctx.fillStyle=blankColor.value;ctx.fillRect(0,0,canvas.width,canvas.height);const seq=++v2143ImageSeq;const im=new Image();im.onload=()=>{if(seq!==v2143ImageSeq)return;studioImage=im;currentStudioId='';paintStudio();};im.src=canvas.toDataURL();return;}nav('v17Montage');if(carouselMode)renderSlides();}
 header.addEventListener('click',e=>{const b=e.target.closest('[data-mode]');if(b)mode(b.dataset.mode);});
 const priorNav=nav;nav=function(id){if(id!=='videoStudio'&&!$('v9PreviewVideo')?.paused)$('v9PreviewVideo')?.pause();setHome(false);const result=priorNav(id);if(panes.includes(id)){const pane=$(id);pane.prepend(header);$('pageTitle').textContent='Kreativstudio';header.querySelector('#v2146Title').textContent=id==='studio'?tsCreativeText('Bild bearbeiten'):id==='videoStudio'?tsCreativeText('Video bearbeiten'):carouselMode?tsCreativeText('Karussell gestalten'):tsCreativeText('Fotovideo erstellen');fill();source.value=id==='studio'?$('studioSource').value:id==='videoStudio'?$('v9VideoSource').value:'';header.classList.toggle('is-sequence',id==='v17Montage');if(id==='v17Montage'){carousel.hidden=!carouselMode;for(const child of montage.children)if(child!==header&&child!==carousel)child.classList.toggle('v2143-mode-hidden',carouselMode);if(carouselMode)renderSlides();}}return result;};
 const priorRefresh=refresh;refresh=async function(...args){const result=await priorRefresh(...args);await restore();fill();if(carouselMode)renderSlides();return result;};
 window.v2143Open=()=>{carouselMode=false;nav('studio');setHome(true);};
 for(const id of ['studioSource','v9VideoSource'])$(id)?.addEventListener('change',()=>{source.value=$(id).value;});
 // Reuse image controls; only one compact tool strip, no template palette.
 const imgPane=$('studio'),controls=imgPane.querySelector('.studio-control-card'),preview=imgPane.querySelector('.studio-preview-card');
 const rail=document.createElement('div');rail.className='v2143-image-rail';rail.innerHTML='<button data-tool="basis" type="button">Format</button><button data-tool="text" type="button">Aa Text</button><button data-tool="look" type="button">Farben</button><button data-tool="export" type="button">Fertig</button><button data-tool="close" type="button">Ansicht</button>';tsCreativeBind(rail);preview.insertBefore(rail,preview.querySelector('.canvas-holder'));preview.append(controls);controls.hidden=true;
 function group(el){if(el.id==='studioSource'||el.dataset.tsRole==='source-label')return 'retired';if(el.id==='v2145ImageFrame')return 'look';if(el.matches('.template-palette,.section-kicker,h2,.hint'))return 'retired';if(el.id==='v203ImageEnhancePanel'||el.querySelector('#v203Bright'))return 'look';if(el.id==='v209ImgTextEditor'||el.id==='v209ImgLayerList'||el.matches('.v177-layer-top')||el.querySelector('#studioSignature'))return 'text';if(el.id==='studioCaption'||el.id==='v184ImageBar'||el.id==='v184ImageInfo'||el.matches('.studio-actions')||el.getAttribute('for')==='studioCaption')return 'export';if(el.matches('label')&&(el.dataset.tsL10n?.includes('Caption')||el.textContent.includes('Caption')))return 'export';if(el.querySelector('#studioLook'))return 'retired';return 'basis';}
 function show(tool){controls.hidden=tool==='close';for(const el of controls.children){el.classList.toggle('v2143-mode-hidden',group(el)!==tool);}for(const b of rail.children)b.setAttribute('aria-pressed',String(b.dataset.tool===tool));}
 rail.addEventListener('click',e=>{const b=e.target.closest('[data-tool]');if(b)show(b.getAttribute('aria-pressed')==='true'?'close':b.dataset.tool);});
 const imagePick=document.createElement('button');imagePick.type='button';imagePick.className='outline v2146-medium-button';imagePick.textContent=tsCreativeText('Medium wechseln');imagePick.onclick=()=>source.click();controls.prepend(imagePick);const videoPick=imagePick.cloneNode(true);videoPick.dataset.vgroup='basis';videoPick.onclick=()=>source.click();$('v1725VideoControls').insertBefore(videoPick,$('v1725VideoControls').children[1]);
 const effects=document.createElement('details');effects.className='v2145-image-effects';effects.innerHTML='<summary>Kontur &amp; Texteffekte</summary><label>Konturfarbe<input type="color" id="ImgOutlineColor" value="#000000"></label><label>Konturstärke<input type="range" id="ImgOutlineWidth" min="0" max="12" value="3"></label><label>Effektfarbe<input type="color" id="ImgEffectColor" value="#000000"></label><label>Schatten<input type="range" id="ImgShadow" min="0" max="32" value="0"></label><label>Leuchten<input type="range" id="ImgGlow" min="0" max="32" value="0"></label>'; tsCreativeBind(effects);$('v209ImgTextEditor').append(effects);effects.addEventListener('input',v209SyncImgLayerFromInputs);
 const frameControls=document.createElement('details');frameControls.id='v2145ImageFrame';frameControls.innerHTML='<summary>Individueller Rahmen</summary><label>Rahmenfarbe<input type="color" id="ImgFrameColor" value="#ffffff"></label><label>Rahmenstärke (0–5 %)<input type="range" id="ImgFrameWidth" min="0" max="5" step="0.25" value="0"></label>';tsCreativeBind(frameControls);controls.append(frameControls);frameControls.addEventListener('input',()=>paintStudio());
 const format=$('studioFormat');if(!Array.from(format.options).some(o=>o.value==='landscape'))format.add(new Option('Querformat 16:9','landscape'));$('studioSignature').value='';$('studioDecor').value='none';$('studioLook').value='original';$('studioTint').value='none';function hidePresets(){imgPane.querySelectorAll('.v1712-quickbar,[onclick^="v210SetImgColor"],#v203ImageLookChips').forEach(el=>el.classList.add('v2143-retired'));const title=$('v203ImageEnhancePanel')?.querySelector('.v203-panel-title');if(title)title.textContent=tsCreativeText('Licht & Farbe');}hidePresets();document.addEventListener('DOMContentLoaded',hidePresets,{once:true});show('close');
 document.addEventListener('ts-language-change',()=>{const title=header.querySelector('#v2146Title');const de=Object.keys(tsCreativeDictionary).find(k=>k===title.textContent||tsCreativeDictionary[k]===title.textContent);if(de)title.textContent=tsCreativeText(de);imagePick.textContent=videoPick.textContent=tsCreativeText('Medium wechseln');const opt=Array.from(format.options).find(o=>o.value==='landscape');if(opt)opt.textContent=tsCreativeText('Querformat 16:9');if(carouselMode&&draftAuth===auth)renderSlides();else fill();hidePresets();});
})();

;
// Original module: notifications.js
(() => {
  'use strict';
  const panel=$('tsNotices'), list=$('tsNoticeList'), count=$('tsNoticeCount'), status=$('tsNoticeStatus');
  let session='', generation=0, busy=false, last=0;
  function reset(next){ generation++; session=next; busy=false; last=0; panel.open=false; panel.hidden=!next; list.replaceChildren(); count.textContent='–'; status.textContent=tsMediaT("Planungswarnungen werden geladen.","Loading scheduling warnings."); }
  async function load(force=false){
    const active=auth && !$('appShell').hidden ? auth : '';
    if(active!==session)reset(active);
    if(!active || document.hidden || busy || (!force && Date.now()-last<60000))return;
    busy=true; last=Date.now(); const ticket=generation;
    try{
      const data=await api('/api/planning/notifications');
      if(ticket!==generation || auth!==active || $('appShell').hidden)return;
      list.replaceChildren(); count.textContent=String(data.items.length)+(data.more?'+':'');
      status.textContent=data.items.length?tsMediaT("Diese Hinweise können sich bei der nächsten Hintergrundprüfung ändern.","These notices may change after the next background check."):tsMediaT("Keine gespeicherten Warnungen. Das ist keine Garantie für eine erfolgreiche Veröffentlichung.","No saved warnings. This does not guarantee successful publication.");
      for(const item of data.items){
        const row=document.createElement('article'); row.className='ts-notice-row';
        const title=document.createElement('strong'); const date=new Date(item.due_at);
        title.textContent=item.platform+' · '+(Number.isNaN(date.getTime())?tsMediaT("Termin unbekannt","Scheduled time unknown"):date.toLocaleString(tsMediaT('de-DE','en-GB')));
        row.append(title);
        for(const message of item.messages){const p=document.createElement('p');p.textContent=globalThis.tsLanguage?.media(message)||message;row.append(p);}
        list.append(row);
      }
      if(data.more)status.textContent+=tsMediaT(" Weitere Hinweise findest du in der Planung."," See the schedule for more notices.");
    }catch(e){if(ticket===generation && auth===active){list.replaceChildren();count.textContent='–';status.textContent=tsMediaT("Hinweise konnten nicht geladen werden. Bitte aktualisieren.","Could not load notices. Please refresh.");}}
    finally{if(ticket===generation)busy=false;}
  }
  $('tsNoticeRefresh').addEventListener('click',()=>load(true));
  panel.addEventListener('toggle',()=>{if(panel.open)load(true);});
  new MutationObserver(()=>{if($('appShell').hidden){reset('');}else load();}).observe($('appShell'),{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',()=>load());
  document.addEventListener('ts-language-change',()=>load(true));
  setInterval(load,5000); load();
})();

