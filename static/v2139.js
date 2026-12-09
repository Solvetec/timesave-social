/* One preview picker for media selects and local imports. Existing change handlers own uploads. */
(() => {
 const selects = '#v2143Source,#v2143Add,#studioSource,#v9VideoSource,#v2134Music,#editMedia,#composerMedia,#slot0,#slot1,#slot2,#slot3,.calendar-image,.v10-media-select,select[data-field="mediaId"]';
 const inputs = '#uploadFiles,#v17ImageFiles,#v17VideoFiles,#v12ImageFiles,#v12VideoFiles,#v10UploadFiles,#v177StudioUpload';
 const dlg=document.createElement('dialog'); dlg.className='ts-picker'; dlg.setAttribute('aria-labelledby','tsPickerTitle');
 dlg.innerHTML=`<header><div><small>TimeSave Social · Mediathek</small><h2 id="tsPickerTitle">Dateien auswählen</h2></div><button type="button" data-close aria-label="Schließen">✕</button></header><div class="ts-picker-actions"><button type="button" data-files>Gerät durchsuchen</button><button type="button" data-folder>Ordner öffnen</button><button type="button" data-native>Systemauswahl</button><button type="button" data-clear>Keine Datei</button></div><div class="ts-picker-filters"><input type="search" placeholder="Dateien oder Ordner suchen …" aria-label="Dateien suchen"><select aria-label="Dateityp"><option value="">Alle Medien</option><option value="image">Bilder</option><option value="video">Videos</option></select></div><div data-path></div><p data-info role="status" aria-live="polite"></p><div class="ts-picker-grid"></div><footer><span data-selection aria-live="polite"></span><button type="button" data-more>Weitere anzeigen</button><button type="button" data-confirm>Auswahl übernehmen</button></footer>`;
 document.body.append(dlg);
 const q=s=>dlg.querySelector(s), grid=q('.ts-picker-grid'), search=q('input'), filter=q('select');
 let nativePass=null, observer=null, queue=[], running=0, searchTimer=0;
 const MAX_PREVIEWS=3;
 function drain(){while(running<MAX_PREVIEWS && queue.length){const job=queue.shift();if(job.signal.aborted)continue;running++;Promise.resolve().then(job.run).catch(()=>{}).finally(()=>{running--;drain();});}}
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
  release();abort=new AbortController();if('IntersectionObserver' in window)observer=new IntersectionObserver((records,source)=>{if(source!==observer)return;for(const r of records){if(!r.isIntersecting)continue;source.unobserve(r.target);const job=r.target._previewJob;if(job&&!job.signal.aborted)queue.push(job);delete r.target._previewJob;}drain();},{root:dlg,rootMargin:'100px'});const term=search.value.trim().toLocaleLowerCase('de');const matching=entries.filter(e=>(!filter.value||kind(e)===filter.value)&&(!term||e.path.toLocaleLowerCase('de').includes(term)));
  const prefix=folder?folder+'/':'';const direct=matching.filter(e=>e.path.startsWith(prefix));const folders=new Map(), files=[];
  for(const e of direct){const tail=e.path.slice(prefix.length), i=tail.indexOf('/');if(i>=0){const name=tail.slice(0,i);if(!folders.has(name))folders.set(name,[]);folders.get(name).push(e);}else files.push(e);}
  q('[data-path]').replaceChildren();if(folder)q('[data-path]').append(btn('← Zurück',()=>{folder=folder.split('/').slice(0,-1).join('/');limit=24;render();}));q('[data-path]').append(document.createTextNode(folder?' '+folder:'Übersicht'));
  const items=[...Array.from(folders,([name,contents])=>({name,contents})),...files];
  for(const item of items.slice(0,limit)){
   const isFolder=!!item.contents;const card=btn('',()=>{if(isFolder){folder=prefix+item.name;limit=24;render();}else{if(!local||!target.multiple)picked.clear();else if(picked.has(item.id)){picked.delete(item.id);update();return;}picked.add(item.id);update();}});card.className='ts-picker-card';card.title=item.name;if(!isFolder)card.dataset.key=item.id;
   const visual=document.createElement('div');visual.className='ts-picker-thumb'+(isFolder?' ts-picker-mosaic':'');
   if(isFolder){for(const e of item.contents.slice(0,4)){const cell=document.createElement('div');thumb(e,cell);visual.append(cell);}}else thumb(item,visual);
   const title=document.createElement('strong');title.textContent=(isFolder?'📁 ':'')+item.name;const meta=document.createElement('small');meta.textContent=isFolder?`${item.contents.length} Medien`:`${kind(item)==='video'?'Video':'Bild'}${item.bytes?' · '+(item.bytes/1048576).toFixed(1)+' MB':''}`;card.append(visual,title,meta);grid.append(card);
  }
  q('[data-more]').hidden=items.length<=limit;q('[data-info]').textContent=items.length?`${matching.length} Medien verfügbar`:'Keine passenden Medien gefunden.';update();
 }
 function update(){for(const card of grid.querySelectorAll('[data-key]')){const on=picked.has(card.dataset.key);card.classList.toggle('selected',on);card.setAttribute('aria-pressed',String(on));}q('[data-selection]').textContent=picked.size?`${picked.size} ausgewählt`:'';q('[data-confirm]').textContent=picked.size?`${picked.size} Datei${picked.size===1?'':'en'} übernehmen`:'Auswahl übernehmen';q('[data-confirm]').disabled=!picked.size;}
 function start(el){target=el;local=el.type==='file';previousFocus=document.activeElement;folder='';limit=24;picked=new Set();search.value='';filter.value='';entries=[];q('[data-files]').hidden=!local;q('[data-native]').hidden=!local;q('[data-folder]').hidden=!local||!('webkitdirectory' in document.createElement('input'));q('[data-clear]').hidden=local||!Array.from(el.options||[]).some(o=>o.value==='');
  if(local){setFiles(Array.from(el.files||[]),false);}else{const allowed=new Set(Array.from(el.options).filter(o=>!o.disabled).map(o=>o.value));entries=media.filter(m=>allowed.has(String(m.id))&&!m.missing).map(m=>({id:String(m.id),name:m.original_name,mime:m.mime,bytes:m.bytes,path:(m.mime.startsWith('video/')?'Videos/':'Bilder/')+m.original_name.replaceAll('/','_')}));if(el.value)picked.add(el.value);}
  render();if(!dlg.open)dlg.showModal();search.focus();
 }
 function accepted(file){const name=file.name.toLowerCase(),mime=file.type.toLowerCase();return !target.accept || target.accept.split(',').map(s=>s.trim().toLowerCase()).some(s=>s.startsWith('.')?name.endsWith(s):s.endsWith('/*')?mime.startsWith(s.slice(0,-1)):mime===s||(!mime&&({'image/jpeg':/\.jpe?g$/,'image/png':/\.png$/,'video/mp4':/\.mp4$/}[s]?.test(name))));}
 function setFiles(files,selectAll){entries=files.filter(accepted).map((f,i)=>({id:String(i),name:f.name,mime:f.type||(/\.mp4$/i.test(f.name)?'video/mp4':'image/png'),bytes:f.size,path:f.webkitRelativePath||f.name,file:f}));picked=new Set(selectAll?entries.slice(0,target.multiple?entries.length:1).map(e=>e.id):[]);}
 function browse(directory){const original=target;const picker=document.createElement('input');picker.type='file';picker.accept=target.accept;picker.multiple=directory||target.multiple;if(directory)picker.webkitdirectory=true;picker.addEventListener('change',()=>{if(!dlg.open||target!==original||!picker.files.length)return;setFiles(Array.from(picker.files),!directory);folder='';limit=24;render();},{once:true});picker.click();}
 q('[data-native]').onclick=()=>{const el=target;dlg.close();nativePass=el;try{el.click();}finally{nativePass=null;}};
 q('[data-files]').onclick=()=>browse(false);q('[data-folder]').onclick=()=>browse(true);q('[data-close]').onclick=()=>dlg.close();q('[data-more]').onclick=()=>{limit+=24;render();};q('[data-clear]').onclick=()=>{const el=target;dlg.close();el.value='';el.dispatchEvent(new Event('change',{bubbles:true}));};
 q('[data-confirm]').onclick=()=>{const el=target;if(!el?.isConnected)return dlg.close();if(local){try{const transfer=new DataTransfer();entries.filter(e=>picked.has(e.id)).forEach(e=>transfer.items.add(e.file));el.files=transfer.files;}catch{q('[data-info]').textContent='Dieser Browser unterstützt die Übernahme nicht. Bitte native Dateiauswahl verwenden.';return;}}else{const id=[...picked][0];if(!Array.from(el.options).some(o=>o.value===id&&!o.disabled))return;q('[data-info]').textContent='';el.value=id;}dlg.close();el.dispatchEvent(new Event('change',{bubbles:true}));};
 search.oninput=()=>{clearTimeout(searchTimer);searchTimer=setTimeout(()=>{if(dlg.open){folder='';limit=24;render();}},180);};filter.onchange=()=>{clearTimeout(searchTimer);folder='';limit=24;render();};dlg.addEventListener('close',()=>{clearTimeout(searchTimer);release();entries=[];picked.clear();target=null;if(!dlg.open)previousFocus?.focus?.();});
 // Keep native form controls and their existing event handlers; intercept only user activation.
 document.addEventListener('click',ev=>{let el=ev.target.closest?.(selects+','+inputs);if(!el){const label=ev.target.closest?.('label');if(label?.control?.matches(inputs))el=label.control;}if(!el||el===nativePass||el.disabled||dlg.open)return;if(el.type==='file'&&typeof DataTransfer==='undefined')return;ev.preventDefault();ev.stopPropagation();start(el);},true);
 document.addEventListener('mousedown',ev=>{if(ev.target.matches?.(selects)&&!ev.target.disabled&&!dlg.open)ev.preventDefault();},true);
 document.addEventListener('keydown',ev=>{if(!['Enter',' ','ArrowDown'].includes(ev.key)||dlg.open||!ev.target.matches?.(selects+','+inputs)||ev.target.disabled)return;if(ev.target.type==='file'&&typeof DataTransfer==='undefined')return;ev.preventDefault();start(ev.target);},true);
})();
