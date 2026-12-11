/* TimeSave Social V20.3 – Creator Kamera-Studio (PC & Handy, Countdown, Live-Looks, 9:16 / 4:5 / 1:1 / 16:9, Direkt-Bearbeitung) */
(function () {
  'use strict';

  const byId = (id) => document.getElementById(id);

  const CAM_FILTERS = {
    original: { label: 'Original', css: 'none' },
    clean:    { label: 'Klar & Edel', css: 'contrast(1.07) saturate(1.16) brightness(1.03)' },
    gold:     { label: 'Warm Gold', css: 'sepia(0.18) saturate(1.22) brightness(1.05) contrast(1.04)' },
    cinema:   { label: 'Kino', css: 'contrast(1.18) saturate(0.92) brightness(0.97)' },
    soft:     { label: 'Soft', css: 'brightness(1.08) contrast(0.94) saturate(1.06)' },
    mono:     { label: 'S/W', css: 'grayscale(1) contrast(1.12)' },
  };

  const camState = {
    stream: null,
    recorder: null,
    recordingCleanup: null,
    photoPending: false,
    mode: 'photo',
    quality: 'hd',
    fps: 30,
    zoom: 1, brightness: 100, contrast: 100, saturation: 100,
    hardwareBusy: false,
    opening: false,
    generation: 0,
    pendingFile: null,
    previewUrl: '',
    facingMode: 'environment',
    mobileCamera: typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || ''),
    deviceId: '',
    audioDeviceId: '',
    aspect: '9:16',
    extraRotateDeg: 0,
    mirror: false,
    showGrid: true,
    timerSec: 0,
    filter: 'original',
    autoOpenEditor: true,
    recording: false,
    countingDown: false,
    countdownAbort: false,
    timerId: null,
    startedAt: 0,
    busy: false,
    lastCaptured: null,
  };

  const cameraLanguage = {
  "CREATOR KAMERA-STUDIO · PC & HANDY": "CREATOR CAMERA STUDIO · DESKTOP & MOBILE",
  "📸 Foto & Video direkt aufnehmen & sofort bearbeiten": "📸 Capture photos & videos and edit immediately",
  "Wähle Foto oder Video. Alle Werkzeuge findest du direkt im Sucher.": "Choose photo or video. All tools are available in the viewfinder.",
  "↻ Geräte suchen": "↻ Scan for devices",
  "Angeschlossene Kameras und Mikrofone neu einlesen": "Refresh connected cameras and microphones",
  "Kamera, Mikrofon & Qualität": "Camera, microphone & quality",
  "Kamera auswählen": "Select camera",
  "Automatisch (Webcam bevorzugt)": "Automatic (prefer webcam)",
  "Mikrofon (für Video)": "Microphone (for video)",
  "Automatisch (echtes Mikrofon bevorzugt)": "Automatic (prefer physical microphone)",
  "🔇 Ohne Ton aufnehmen": "🔇 Record without sound",
  "Qualität": "Quality",
  "HD · 720p (flüssig)": "HD · 720p (smooth)",
  "Full HD · 1080p (mehr Details)": "Full HD · 1080p (more detail)",
  "Bildrate (Video)": "Frame rate (video)",
  "30 FPS · Standard": "30 FPS · Standard",
  "24 FPS · Kino / weniger Daten": "24 FPS · Cinematic / less data",
  "Start-Format": "Initial aspect ratio",
  "9:16 Hochformat (Story/Reel/TikTok)": "9:16 Portrait (Story/Reel/TikTok)",
  "4:5 Hochformat (Instagram/FB Feed)": "4:5 Portrait (Instagram/FB feed)",
  "1:1 Quadrat": "1:1 Square",
  "16:9 Querformat (YouTube)": "16:9 Landscape (YouTube)",
  "📸 Foto-Kamera starten": "📸 Open photo camera",
  "🎬 Video-Kamera starten": "🎬 Open video camera",
  "Nach Aufnahme direkt im Studio öffnen": "Open in studio after recording",
  "📸 Foto": "📸 Photo",
  "✕ Schließen": "✕ Close",
  "Aus": "Off",
  "⊞ Raster": "⊞ Grid",
  "Drittel-Raster ein/aus": "Toggle rule-of-thirds grid",
  "⇄ Spiegeln": "⇄ Mirror",
  "Kamera horizontal spiegeln": "Mirror camera horizontally",
  "Foto aufnehmen": "Take photo",
  "Bild um 90 Grad drehen": "Rotate image by 90 degrees",
  "🔄 Wechseln": "🔄 Switch",
  "Kamera wechseln": "Switch camera",
  "Aufnahme prüfen": "Review capture",
  "Aufnahmevorschau": "Capture preview",
  "Aufnahme speichern": "Save capture",
  "Verwerfen": "Discard",
  "✏️ Direkt bearbeiten": "✏️ Edit now",
  "✦ Direkt zum Veröffentlichen": "✦ Publish now",
  "Optional am Smartphone (native Handy-App):": "Optional on mobile (native camera app):",
  "📱 Handy Foto-App": "📱 Phone photo camera",
  "📱 Handy Video-App": "📱 Phone video camera",
  "Bereit · Wähle deine Kamera und starte Foto- oder Videoaufnahme.": "Ready · Choose your camera and start capturing photos or video.",
  "Kamera einstellen": "Camera settings",
  "Einstellungen schließen": "Close settings",
  "Kameraliste wird geladen …": "Loading camera list …",
  "Farben individuell": "Custom colours",
  "Helligkeit": "Brightness",
  "Kontrast": "Contrast",
  "Farbstärke": "Saturation",
  "Standardfarben": "Reset colours",
  "Licht an": "Light on",
  "Licht aus": "Light off",
  "Neu fokussieren": "Refocus",
  "Belichtung": "Exposure",
  "Kamera schließen": "Close camera",
  "⚙ Optionen": "⚙ Options",
  "Mikrofonpegel": "Microphone level",
  "Sprechertext": "Script",
  "Deinen Sprechertext hier eingeben …": "Enter your script here …",
  "Lesetempo": "Reading speed",
  "Schriftgröße": "Font size",
  "Schriftfarbe": "Text colour",
  "Hintergrunddeckkraft": "Background opacity",
  "Mit Videoaufnahme starten": "Start with video recording",
  "Teleprompter anzeigen": "Show teleprompter",
  "↺ Anfang": "↺ Beginning",
  "Teleprompter ausblenden": "Hide teleprompter",
  "Aa Textlauf": "Aa Scrolling text",
  "Digitaler Zoom": "Digital zoom",
  "Kamerastart abbrechen": "Cancel camera startup",
  "Videoaufnahme stoppen und prüfen": "Stop and review recording",
  "Videoaufnahme starten": "Start recording",
  "Countdown läuft …": "Countdown running …",
  "Tippen zum Stoppen": "Tap to stop",
  "Video starten": "Start video",
  "Kameranamen werden nach Freigabe sichtbar. Bitte Kamera starten.": "Camera names appear after permission is granted. Open the camera.",
  "Geräteliste nicht verfügbar. Bitte Kamera starten.": "Device list unavailable. Open the camera.",
  "Kamera geschlossen.": "Camera closed.",
  "Aufnahme verworfen.": "Capture discarded.",
  "Aufnahme prüfen und anschließend speichern oder verwerfen.": "Review the capture, then save or discard it.",
  "Video wird gespeichert & für Social Media optimiert …": "Saving and optimising video for social media …",
  "Foto wird in der Mediathek gespeichert …": "Saving photo to the media library …",
  "✓ Video gespeichert und bereit!": "✓ Video saved and ready!",
  "✓ Foto gespeichert und bereit!": "✓ Photo saved and ready!",
  "Kamera-Bild lädt noch … bitte kurz warten.": "Camera preview is still loading …",
  "Foto konnte nicht erstellt werden.": "Could not capture photo.",
  "Dieser Browser unterstützt keine direkte Video-Aufnahme.": "This browser does not support direct video recording.",
  "Aufnahmefehler – bitte erneut versuchen.": "Recording failed – please try again.",
  "Aufnahme konnte nicht gestartet werden.": "Could not start recording.",
  "Aufnahme konnte nicht abgeschlossen werden. Bitte erneut versuchen.": "Could not finish recording. Please try again.",
  "Keine Videodaten aufgenommen. Bitte erneut versuchen.": "No video data recorded. Please try again.",
  "Kamera wird geöffnet … bitte Kamerazugriff erlauben.": "Opening camera … please grant camera access.",
  "Kamerazugriff nicht erlaubt. Website-Berechtigungen und Kamera-Datenschutz des Computers prüfen.": "Camera access denied. Check site permissions and your computer’s camera privacy settings.",
  "Kamerazugriff durch Browser oder Sicherheitseinstellungen blockiert.": "Camera access blocked by browser or security settings.",
  "Keine verfügbare Kamera gefunden. Webcam anschließen und im Betriebssystem testen.": "No available camera found. Connect a webcam and test it in your operating system.",
  "Kamera nicht lesbar. Andere Kamera-Apps schließen und erneut versuchen.": "Cannot access camera. Close other camera apps and try again.",
  "Kamera unterstützt die gewählten Einstellungen nicht. Standardkamera versuchen.": "Camera does not support the selected settings. Try the default camera.",
  "Kamerastart unterbrochen. Bitte erneut versuchen.": "Camera startup interrupted. Please try again.",
  "Foto-Kamera bereit. Tippe auf den Auslöser.": "Photo camera ready. Tap the shutter button.",
  "Geräteliste aktualisiert.": "Device list refreshed.",
  "Ohne Ton": "No sound",
  "Gewähltes Mikrofon nicht verfügbar": "Selected microphone unavailable",
  "📸 Foto mit Kamera aufnehmen": "📸 Capture photo with camera",
  "🎬 Video mit Kamera aufnehmen": "🎬 Record video with camera",
  "🎬 Neues Video direkt mit Kamera aufnehmen & hier bearbeiten": "🎬 Record a new video and edit it here",
  "📸 Neues Foto mit Kamera aufnehmen": "📸 Capture a new photo",
  "Die Kamera hat diese Einstellung nicht übernommen.": "The camera did not apply this setting.",
  "Diese Einstellung wird von der Kamera nicht unterstützt.": "This setting is not supported by the camera.",
  "Punktfokus wird von dieser Kamera nicht unterstützt.": "Tap-to-focus is not supported by this camera.",
  "Fokus angefragt – Ergebnis abhängig von der Kamera": "Focus requested – result depends on the camera",
  "Videoaufnahme ohne Mikrofonspur.": "Recording video without an audio track.",
  "Aufnahme am Speicherlimit beendet. Du kannst das Video jetzt prüfen und speichern.": "Recording stopped at the memory limit. You can now review and save the video.",
  "Mikrofonspur konnte nicht verbunden werden. Bitte erneut versuchen.": "Could not connect audio track. Please try again.",
  "Formatgerechte Aufnahme hier nicht verfügbar. Bitte die Handy-Kamera verwenden.": "Recording in the selected format is unavailable here. Use your phone camera instead.",
  "Kameravorschau konnte nicht automatisch starten. Bitte erneut öffnen.": "Camera preview could not start automatically. Open the camera again.",
  "Dieser Browser unterstützt keine Live-Kamera. Nutze den Datei-Upload oder ein modernes Gerät über HTTPS.": "This browser does not support live camera access. Upload a file or use a modern device over HTTPS.",
  "Direkte Videoaufnahme benötigt ein aktives Abonnement mit Aufnahmeberechtigung.": "Direct video recording requires an active subscription with recording access.",
  "Kamera benötigt ein aktives Abonnement.": "Camera access requires an active subscription.",
  "Kamera verbunden, aber kein Videobild empfangen. Bitte eine andere Kamera auswählen. Bei OBS die virtuelle Kamera starten.": "Camera connected but no video received. Select another camera. For OBS, start the virtual camera."
};
  const cameraOriginal = new WeakMap();
  const cameraAttrOriginal = new WeakMap();
  function cameraText(value){return window.tsLanguage?.get()==='en'?(cameraLanguage[value]||value):value;}
  function localizeCamera(root){
    if(!root)return;
    const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);
    let node;
    while((node=walker.nextNode())){
      const el=node.parentElement;
      if(el.closest('#v2159PromptRead,textarea,#v197CamResultInfo,#v197CamModeLabel,#v2151MicStatus,#v197CamDevice option:not([value=""]),#v197MicDevice option:not([value=""]):not([value="none"])'))continue;
      const current=node.nodeValue.trim(), saved=cameraOriginal.get(node);
      const de=saved&&(current===saved||current===cameraLanguage[saved])?saved:Object.hasOwn(cameraLanguage,current)?current:null;
      if(!de)continue;
      cameraOriginal.set(node,de);const next=cameraText(de);if(next!==current)node.nodeValue=node.nodeValue.replace(current,next);
    }
    for(const el of [root,...root.querySelectorAll('[title],[aria-label],[placeholder],[alt]')]){
      if(el.id==='v2151MicStatus')continue;
      const saved=cameraAttrOriginal.get(el)||{};
      for(const attr of ['title','aria-label','placeholder','alt']){
        const current=el.getAttribute(attr);if(current===null)continue;
        const prev=saved[attr];const de=prev&&(current===prev||current===cameraLanguage[prev])?prev:Object.hasOwn(cameraLanguage,current)?current:null;
        if(!de)continue;saved[attr]=de;const next=cameraText(de);if(next!==current)el.setAttribute(attr,next);
      }
      cameraAttrOriginal.set(el,saved);
    }
  }
  function installCameraLanguage(card){
    let pending=false;
    const apply=()=>{pending=false;localizeCamera(card);for(const id of ['v197CompPhotoBtn','v197CompVideoBtn','v197VidStudioCamBtn','v197ImgStudioCamBtn'])localizeCamera(byId(id));};
    const schedule=()=>{if(!pending){pending=true;requestAnimationFrame(apply);}};
    new MutationObserver(schedule).observe(card,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['title','aria-label','placeholder','alt']});
    document.addEventListener('ts-language-change',schedule);apply();
  }

  function notify(msg, isError) {
    if (typeof toast === 'function') toast(cameraText(msg), !!isError);
    const st = byId('v197CamStatus');
    if (st) {
      st.textContent = msg;
      st.dataset.tone = isError ? 'error' : 'normal';
    }
  }

  function formatTimer(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return m + ':' + s;
  }

  function stopTimer() {
    if (camState.timerId) {
      clearInterval(camState.timerId);
      camState.timerId = null;
    }
  }

  let micContext = null, micTimer = null;
  function stopMicMeter() {
    if (micTimer) clearInterval(micTimer);
    micTimer = null;
    if (micContext) micContext.close().catch(()=>{});
    micContext = null;
    const meter = byId('v2151MicLevel'); if(meter) meter.value=0;
  }
  function startMicMeter(stream) {
    stopMicMeter();
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx || !stream.getAudioTracks().length) return;
    try {
      micContext = new AudioCtx();
      const analyser = micContext.createAnalyser(); analyser.fftSize=512;
      micContext.createMediaStreamSource(stream).connect(analyser);
      const samples = new Float32Array(analyser.fftSize);
      micContext.resume().catch(()=>{});
      micTimer=setInterval(()=>{
        const meter=byId('v2151MicLevel'); if(!meter)return;
        analyser.getFloatTimeDomainData(samples);
        const rms=Math.sqrt(samples.reduce((sum,v)=>sum+v*v,0)/samples.length);
        meter.value=micContext?.state==='running'?Math.min(1,rms*5):0;
      },150);
    } catch (_) { stopMicMeter(); }
  }
  // The prompt is a DOM-only overlay; the recorder draws only the camera video.
  const prompt = { enabled:false, running:false, offset:0, speed:35, last:null, raf:null };
  function promptStep(now) {
    prompt.raf=null;
    if (!prompt.running) return;
    const view=byId('v2159PromptRead');
    if (!view || !camState.stream || camState.mode!=='video' || document.hidden) { pausePrompt(); return; }
    const max=Math.max(0,view.scrollHeight-view.clientHeight);
    if (prompt.last!==null) prompt.offset=Math.min(max,prompt.offset+Math.min(100,Math.max(0,now-prompt.last))*prompt.speed/1000);
    prompt.last=now; view.scrollTop=prompt.offset;
    if(prompt.offset>=max) { pausePrompt(); return; }
    prompt.raf=requestAnimationFrame(promptStep);
  }
  function pausePrompt() {
    prompt.running=false; prompt.last=null;
    if(prompt.raf!==null) cancelAnimationFrame(prompt.raf);
    prompt.raf=null;
    const btn=byId('v2159PromptPlay'); if(btn) btn.textContent='Start';
  }
  function startPrompt() {
    if(!prompt.enabled || !camState.stream || camState.mode!=='video' || !byId('v2159PromptText')?.value.trim()) return;
    if(prompt.running)return;
    const view=byId('v2159PromptRead');
    if(view && prompt.offset>=Math.max(0,view.scrollHeight-view.clientHeight)){prompt.offset=0;view.scrollTop=0;}
    prompt.running=true; prompt.last=null;
    byId('v2159PromptPlay').textContent='Pause';
    prompt.raf=requestAnimationFrame(promptStep);
  }
  function resetPrompt() { pausePrompt(); prompt.offset=0; const view=byId('v2159PromptRead');if(view)view.scrollTop=0; }
  // Coalesce resize and observer notifications into one layout per paint.
  let cameraLayoutFrame = null, cameraStageDirty = false;
  function scheduleCameraLayout(stageChanged = false) {
    cameraStageDirty = cameraStageDirty || stageChanged;
    if (cameraLayoutFrame !== null) return;
    cameraLayoutFrame = requestAnimationFrame(() => {
      cameraLayoutFrame = null;
      const updateStage = cameraStageDirty;
      cameraStageDirty = false;
      if (updateStage) applyStageAspect();
      layoutPrompt();
    });
  }
  function layoutPrompt(){
    const frame=byId('v197CamFrameBox'), reader=byId('v2159Prompt');
    if(!frame||!reader||reader.hidden)return;
    const height=frame.clientHeight;
    if(!height)return;
    // On compact landscape previews, place the reader between HUD and shutter.
    const tools=frame.querySelector('.v2151-top-tools'), bar=frame.querySelector('.v197-cam-bar');
    const top=Math.max(54,(tools?.offsetTop||0)+(tools?.offsetHeight||44)+6), bottom=(bar?.offsetHeight||76)+6;
    const available=Math.max(80,height-top-bottom);
    const size=Math.min(240,available,Math.max(120,height*.46));
    const position=Number(byId('v2159PromptPosition')?.value||0)/100;
    reader.style.height=size+'px';reader.style.top=(top+Math.max(0,available-size)*position)+'px';
  }
  function syncPrompt() {
    const overlay=byId('v2159Prompt');if(!overlay)return;
    const show=!!camState.stream && camState.mode==='video' && prompt.enabled;
    overlay.hidden=!show;
    if(show) {layoutPrompt();scheduleCameraLayout();}
    if(!show)pausePrompt();
    const toggle=byId('v2159PromptToggle');toggle.hidden=camState.mode!=='video';toggle.disabled=camState.recording||camState.countingDown;toggle.setAttribute('aria-pressed',String(prompt.enabled));
    const edit=byId('v2159PromptConfig');edit.hidden=camState.mode!=='video';
  }

  function stopStream() {
    resetPrompt();
    stopMicMeter();
    camState.generation++;
    if (camState.photoPending) { camState.photoPending = false; camState.busy = false; }
    camState.opening = false;
    const focusRing=byId('v2153FocusRing');if(focusRing)focusRing.hidden=true;
    camState.hardwareBusy = false;
    camState.countdownAbort = true;
    camState.countingDown = false;
    const cdEl = byId('v197CamCountdown');
    if (cdEl) cdEl.hidden = true;
    stopTimer();
    if (camState.recorder && camState.recorder.state !== 'inactive') {
      try { camState.recorder.stop(); } catch (_) {}
    }
    if (camState.recordingCleanup) camState.recordingCleanup();
    camState.recorder = null;
    camState.recording = false;
    if (camState.stream) {
      try { camState.stream.getTracks().forEach((t) => t.stop()); } catch (_) {}
      camState.stream = null;
    }
    const vid = byId('v197CamVideo');
    if (vid) vid.srcObject = null;
  }

  function escHtml(v) {
    return String(v || '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function escAttr(v) { return escHtml(v); }

  const virtualCamera = label => /virtual|virtuell|\bobs\b|manycam|snap camera|xsplit|droidcam|iriun/i.test(label || '');
  function preferredCameras(devices, remembered = '') {
    return devices.filter(d => d.kind === 'videoinput' && d.deviceId).sort((a,b) => {
      const rank = d => (virtualCamera(d.label) ? 4 : d.label ? 0 : 2) + (d.deviceId === remembered ? -1 : 0);
      return rank(a)-rank(b);
    });
  }
  function rememberedCamera(id) {
    try { if(id) localStorage.setItem('timesave.camera.last',id); else return localStorage.getItem('timesave.camera.last') || ''; } catch (_) {} return '';
  }
  const virtualMicrophone = label => /virtual|virtuell|\bobs\b|voicemeeter|voice ?meter|vb[- ]?audio|cable (output|input)|blackhole|soundflower|loopback|stereo ?mix|stereomix|what u hear|monitor of|wave out/i.test(label || '');
  function preferredMicrophones(devices, remembered = '') {
    return devices.filter(d=>d.kind==='audioinput' && d.deviceId).sort((a,b)=>{
      const rank=d=> (virtualMicrophone(d.label)?100:0) + (!d.label?40:0) + (['default','communications'].includes(d.deviceId)?20:0) - (d.deviceId===remembered?10:0) - (/usb|headset|microphone|mikrofon/i.test(d.label||'')?2:0);
      return rank(a)-rank(b);
    });
  }
  function rememberedMicrophone(id) {
    try { if(id && !['default','communications'].includes(id)) localStorage.setItem('timesave.microphone.last',id); else if(!id) return localStorage.getItem('timesave.microphone.last')||''; } catch (_) {} return '';
  }
  function microphoneConstraints(id) {
    return { ...(id ? {deviceId:{exact:id}} : {}), echoCancellation:{ideal:true}, noiseSuppression:{ideal:true}, autoGainControl:{ideal:true} };
  }
  async function selectMicrophone(devices, selected, current) {
    if(selected==='none' || !current())return null;
    const list=async()=>{try{return preferredMicrophones(await devices.enumerateDevices(),rememberedMicrophone());}catch(_){return [];}};
    const open=async(id)=>{
      if(!current())return null;
      try {
        let stream;
        try { stream=await devices.getUserMedia({video:false,audio:microphoneConstraints(id)}); }
        catch(e) {
          if(e?.name!=='OverconstrainedError' || !current()) throw e;
          stream=await devices.getUserMedia({video:false,audio:id?{deviceId:{exact:id}}:true});
        }
        const track=stream.getAudioTracks().find(t=>t.enabled && t.readyState==='live');
        if(!current()||!track){stream.getTracks().forEach(t=>t.stop());return null;}
        stream.getTracks().filter(t=>t!==track).forEach(t=>t.stop());
        return track;
      } catch(e) {if(['NotAllowedError','SecurityError'].includes(e?.name))throw e;return null;}
    };
    // Manual selection is respected, even for virtual devices. No silent substitution.
    if(selected)return open(selected);
    let candidates=await list();
    const physical=d=>d.label&&!virtualMicrophone(d.label)&&!['default','communications'].includes(d.deviceId);
    const tried=new Set();
    for(const d of candidates.filter(physical)){tried.add(d.deviceId);const track=await open(d.deviceId);if(track)return track;if(!current())return null;}
    const fallback=await open('');
    if(!fallback)return null;
    if(!virtualMicrophone(fallback.label))return fallback;
    candidates=await list();
    if(!current()){fallback.stop();return null;}
    for(const d of candidates.filter(d=>physical(d)&&!tried.has(d.deviceId))){
      try{const track=await open(d.deviceId);if(track){fallback.stop();return track;}}catch(e){fallback.stop();throw e;}
      if(!current()){fallback.stop();return null;}
    }
    return fallback;
  }
  async function automaticCamera(devices, video, audio, current, mobile) {
    if(mobile || video.deviceId) return acquireCamera(devices,video,audio,current);
    let list=[];
    try { list=preferredCameras(await devices.enumerateDevices(),rememberedCamera()); } catch (_) {}
    for(const d of list.filter(d=>d.label && !virtualCamera(d.label))) {
      if(!current())return null;
      try { return await acquireCamera(devices,{...video,deviceId:{exact:d.deviceId}},audio,current); }
      catch(e){if(['NotAllowedError','SecurityError'].includes(e?.name))throw e;}
    }
    // Before permission, labels may be hidden. Obtain a stream, then inspect the newly visible list.
    let stream=await acquireCamera(devices,video,audio,current);
    if(!stream)return null;
    const track=stream.getVideoTracks()[0];
    if(!virtualCamera(track?.label))return stream;
    try { list=preferredCameras(await devices.enumerateDevices(),rememberedCamera()); } catch (_) {return stream;}
    const alternatives=list.filter(d=>d.label&&!virtualCamera(d.label));
    if(!current()){stream.getTracks().forEach(t=>t.stop());return null;}
    if(!alternatives.length)return stream;
    const fallbackId=track?.getSettings?.().deviceId;
    stream.getTracks().forEach(t=>t.stop());
    for(const d of alternatives){
      if(!current())return null;
      try{return await acquireCamera(devices,{...video,deviceId:{exact:d.deviceId}},audio,current);}
      catch(e){if(['NotAllowedError','SecurityError'].includes(e?.name))throw e;}
    }
    return acquireCamera(devices,fallbackId?{...video,deviceId:{exact:fallbackId}}:video,audio,current);
  }
  function waitForCameraFrame(video, current, timeout=6000) {
    return new Promise(resolve=>{
      const started=Date.now();
      const check=()=>{
        if(!current())return resolve(false);
        if(video.videoWidth>0 && video.videoHeight>0 && video.readyState>=2)return resolve(true);
        if(Date.now()-started>=timeout)return resolve(false);
        setTimeout(check,100);
      };check();
    });
  }
  let deviceRefreshId = 0;
  async function refreshDevices() {
    const requestId = ++deviceRefreshId, generation = camState.generation;
    const current = () => requestId === deviceRefreshId && generation === camState.generation;
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.enumerateDevices !== 'function') return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      if (!current()) return;
      const videos = camState.mobileCamera ? devices.filter(d=>d.kind==='videoinput') : preferredCameras(devices,rememberedCamera());
      const info = byId('v2155DeviceInfo');
      if(info) info.textContent = videos.some(d=>d.label) ? videos.length + ' Kamera(s) erkannt' : 'Kameranamen werden nach Freigabe sichtbar. Bitte Kamera starten.';
      const audios = preferredMicrophones(devices,rememberedMicrophone());

      const camSel = byId('v197CamDevice');
      if (camSel) {
        const prev = camState.deviceId || camSel.value || '';
        const opts = ['<option value="">Automatisch (Webcam bevorzugt)</option>'];
        videos.filter(d=>d.deviceId).forEach((d, idx) => {
          opts.push('<option value="' + escAttr(d.deviceId) + '">' + escHtml((d.label || ('Kamera ' + (idx + 1))) + (virtualCamera(d.label) ? ' · Virtuell' : '')) + '</option>');
        });
        camSel.innerHTML = opts.join('');
        if (prev && videos.some((d) => d.deviceId === prev)) camSel.value = prev;
      }

      const micSel = byId('v197MicDevice');
      if (micSel) {
        const prevA = camState.audioDeviceId;
        const aopts = [
          '<option value="">Automatisch (echtes Mikrofon bevorzugt)</option>',
          '<option value="none">🔇 Ohne Ton aufnehmen</option>',
        ];
        audios.filter(d=>d.deviceId).forEach((d, idx) => {
          aopts.push('<option value="' + escAttr(d.deviceId) + '">' + escHtml((d.label || ('Mikrofon ' + (idx + 1))) + (virtualMicrophone(d.label)?' · Virtuell':'')) + '</option>');
        });
        micSel.innerHTML = aopts.join('');
        if (prevA && prevA !== 'none' && !audios.some(d=>d.deviceId===prevA)) { const option=document.createElement('option');option.value=prevA;option.textContent='Gewähltes Mikrofon nicht verfügbar';micSel.append(option); }
        micSel.value=prevA;
      }
    } catch (_) { if (!current()) return; const info=byId('v2155DeviceInfo'); if(info)info.textContent='Geräteliste nicht verfügbar. Bitte Kamera starten.'; }
  }

  function currentFilterCss() {
    return `brightness(${camState.brightness}%) contrast(${camState.contrast}%) saturate(${camState.saturation}%)`;
  }

  function applyStageAspect() {
    const frameBox = byId('v197CamFrameBox');
    const gridEl = byId('v197CamGrid');
    const vid = byId('v197CamVideo');
    if (gridEl) gridEl.hidden = !camState.showGrid;
    if (!frameBox) return;

    const ratio = getOutputDimensions(camState.aspect).ratio;
    frameBox.style.aspectRatio = String(ratio);
    frameBox.style.setProperty('--camera-ratio', String(ratio));
    frameBox.style.maxWidth = (window.innerWidth >= 1200 ? Math.min(1000, 800 * ratio) : Math.min(720, 640 * ratio)) + 'px';
    frameBox.style.maxHeight = 'none';
    frameBox.style.margin = '0 auto';
    if (vid) {
      const swapped = camState.extraRotateDeg % 180 !== 0;
      const w = swapped ? frameBox.clientWidth : 0, h = swapped ? frameBox.clientHeight : 0;
      vid.style.width = swapped && h ? h + 'px' : '100%';
      vid.style.height = swapped && w ? w + 'px' : '100%';
      vid.style.transform = 'translate(-50%, -50%) ' + (camState.mirror ? 'scaleX(-1) ' : '') + 'rotate(' + camState.extraRotateDeg + 'deg) scale(' + camState.zoom + ')';
      vid.style.objectFit = 'cover';
      vid.style.filter = currentFilterCss();
    }
  }

  function syncCamUi() {
    const stage = byId('v197CamStage');
    const modeLabel = byId('v197CamModeLabel');
    const recPill = byId('v197CamRecPill');
    const shutterBtn = byId('v197ShutterBtn');
    const shutterCap = byId('v197ShutterCaption');
    const photoModeBtn = byId('v197ModePhotoBtn');
    const videoModeBtn = byId('v197ModeVideoBtn');
    const mirrorBtn = byId('v197CamMirrorBtn');
    const gridBtn = byId('v197CamGridBtn');

    if (stage) stage.hidden = !camState.stream;
    const card = byId('v197CameraStudio');
    card?.classList.toggle('v2151-live',!!camState.stream);
    card?.classList.toggle('v2151-recording',camState.recording);
    const mic = byId('v2151MicStatus');
    const tracks = camState.stream?.getAudioTracks() || [];
    const hasAudio = tracks.some(t=>t.enabled && !t.muted && t.readyState==='live');
    if(mic) { mic.hidden=camState.mode!=='video'; mic.textContent=hasAudio?'Mikrofon aktiv: '+(tracks.find(t=>t.enabled&&!t.muted&&t.readyState==='live')?.label||'Standard'):'Ohne Ton'; mic.title=mic.textContent; mic.dataset.active=String(hasAudio); }
    const meter=byId('v2151MicLevel'); if(meter)meter.hidden=camState.mode!=='video'||!hasAudio||!micContext;
    const settings=byId('v2151Settings');
    if(settings && (camState.recording || camState.countingDown || !camState.stream)) settings.hidden=true;
    const toggle=byId('v2151SettingsToggle'); if(toggle){toggle.disabled=camState.recording||camState.countingDown||camState.opening;toggle.setAttribute('aria-expanded',String(!settings?.hidden));}
    ['v197ReviewSave','v197ReviewDiscard','v197NativePhotoInput','v197NativeVideoInput'].forEach(id => { const el=byId(id); if(el) el.disabled=camState.busy || (id.includes('Native') && (camState.recording || camState.opening || !!camState.pendingFile)); });
    const locked = camState.recording || camState.countingDown || camState.busy || camState.opening || !!camState.pendingFile;
    document.querySelectorAll('#v197CameraStudio select, #v197CameraStudio [data-v197-aspect], #v197CameraStudio [data-v197-filter], #v197CameraStudio [data-v197-timer], #v197ModePhotoBtn, #v197ModeVideoBtn, #v197CamMirrorBtn, #v197CamRotateBtn, #v197CamSwitchBtn, #v197OpenPhotoCamBtn, #v197OpenVideoCamBtn, #v197CamCloseBtn').forEach(el => { el.disabled = locked; });
    syncHardwareControls(locked || camState.hardwareBusy);
    const cancel=byId('v2154CancelOpen');if(cancel)cancel.hidden=!camState.opening;
    const close=byId('v197CamCloseBtn');if(close)close.disabled=camState.recording||camState.busy;
    const quality = byId('v197CamQualityInfo');
    if (quality) {
      const d = getOutputDimensions(camState.aspect), v = byId('v197CamVideo');
      const fps = camState.stream?.getVideoTracks()[0]?.getSettings?.().frameRate;
      quality.textContent = d.dw + ' × ' + d.dh + ' Ausgabe · ' + (camState.stream && v?.videoWidth ? v.videoWidth + ' × ' + v.videoHeight + ' Kamera' + (Number.isFinite(fps) && fps > 0 ? ' · ' + Math.round(fps) + ' FPS Kamera' : '') : camState.fps + ' FPS Ziel') + (camState.mode === 'video' && camState.stream ? (hasAudio ? ' · Mikrofon aktiv' : ' · Ohne aktiven Ton') : '');
    }
    const profileInfo = byId('v2322CameraProfile');
    if (profileInfo) {
      const source = camState.stream?.getVideoTracks()[0]?.getSettings?.() || {};
      const p = recordingProfile(camState.quality, camState.fps, source.frameRate);
      profileInfo.textContent = (p.short === 1080 ? 'Full HD' : 'HD') + ' · ' + camState.aspect + ' · ' + p.target + ' FPS Ziel';
      if (camState.mode === 'video' && source.frameRate > 0 && source.frameRate < p.target - 0.5) profileInfo.textContent += ' (Kamera: ' + Math.round(source.frameRate) + ' FPS)';
    }
    syncPrompt();
    card?.dispatchEvent(new Event('camera-state'));
    applyStageAspect();

    if (photoModeBtn) photoModeBtn.classList.toggle('active', camState.mode === 'photo');
    if (videoModeBtn) videoModeBtn.classList.toggle('active', camState.mode === 'video');
    if (mirrorBtn) mirrorBtn.classList.toggle('active', camState.mirror);
    if (gridBtn) gridBtn.classList.toggle('active', camState.showGrid);

    document.querySelectorAll('[data-v197-aspect]').forEach((b) => {
      b.classList.toggle('active', b.dataset.v197Aspect === camState.aspect);
    });
    document.querySelectorAll('[data-v197-timer]').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.v197Timer) === camState.timerSec);
    });
    document.querySelectorAll('[data-v197-filter]').forEach((b) => {
      b.classList.toggle('active', b.dataset.v197Filter === camState.filter);
    });

    if (modeLabel) {
      const camSel = byId('v197CamDevice');
      const selectedLabel = camSel && camSel.value
        ? camSel.options[camSel.selectedIndex]?.textContent
        : (camState.facingMode === 'user' ? 'Frontkamera' : 'Kamera');
      modeLabel.textContent = selectedLabel + ' · ' + camState.aspect + (camState.extraRotateDeg ? ' · ' + camState.extraRotateDeg + '°' : '');
    }

    if (recPill) recPill.hidden = !camState.recording;

    if (shutterBtn) {
      shutterBtn.disabled = !camState.stream || camState.busy || camState.opening || camState.countingDown || !!camState.pendingFile;
      shutterBtn.classList.toggle('video-idle', camState.mode === 'video' && !camState.recording);
      shutterBtn.classList.toggle('video-rec', camState.mode === 'video' && camState.recording);
      if (camState.mode === 'photo') shutterBtn.setAttribute('aria-label', 'Foto aufnehmen');
      else if (camState.recording) shutterBtn.setAttribute('aria-label', 'Videoaufnahme stoppen und prüfen');
      else shutterBtn.setAttribute('aria-label', 'Videoaufnahme starten');
    }

    if (shutterCap) {
      if (camState.countingDown) shutterCap.textContent = 'Countdown läuft …';
      else if (camState.mode === 'photo') shutterCap.textContent = camState.timerSec ? ('Foto (' + camState.timerSec + 's Timer)') : 'Foto aufnehmen';
      else if (camState.recording) shutterCap.textContent = 'Tippen zum Stoppen';
      else shutterCap.textContent = camState.timerSec ? ('Video (' + camState.timerSec + 's Timer)') : 'Video starten';
    }
  }

  function cameraCapabilities() {
    const track = camState.stream?.getVideoTracks()[0];
    try { return {track, caps: track?.getCapabilities?.() || {}, settings: track?.getSettings?.() || {}}; }
    catch (_) { return {track, caps:{}, settings:{}}; }
  }
  function syncHardwareControls(locked) {
    const {caps,settings} = cameraCapabilities();
    const torch=byId('v2152Torch'), exposure=byId('v2152Exposure'), focus=byId('v2152Focus');
    if(torch){torch.hidden=caps.torch!==true;torch.disabled=locked;torch.textContent=settings.torch?'Licht aus':'Licht an';torch.setAttribute('aria-pressed',String(!!settings.torch));}
    if(exposure){const c=caps.exposureCompensation; exposure.closest('label').hidden=!(c && Number.isFinite(c.min) && Number.isFinite(c.max) && c.max>c.min); exposure.disabled=locked; if(c && !exposure.closest('label').hidden){exposure.min=c.min;exposure.max=c.max;exposure.step=c.step||0.1;exposure.value=settings.exposureCompensation??0;}}
    if(focus){focus.hidden=!Array.isArray(caps.focusMode)||!caps.focusMode.includes('single-shot');focus.disabled=locked;}
    for(const id of ['v2152Zoom','v2152Brightness','v2152Contrast','v2152Saturation','v2152Reset']){const el=byId(id);if(el)el.disabled=locked;}
    const z=byId('v2152ZoomValue');if(z)z.textContent=camState.zoom.toFixed(1)+'×';
  }
  async function applyHardware(key,value) {
    const {track,caps}=cameraCapabilities();
    if(!track || camState.hardwareBusy || camState.recording || camState.countingDown || camState.opening || camState.busy) return;
    if(key==='torch' && caps.torch!==true)return;
    if(key==='focusMode' && !caps.focusMode?.includes(value))return;
    if(key==='exposureCompensation' && !(caps.exposureCompensation && Number.isFinite(value) && value>=caps.exposureCompensation.min && value<=caps.exposureCompensation.max))return;
    const generation=camState.generation;
    camState.hardwareBusy=true;syncCamUi();
    try { await track.applyConstraints({advanced:[{[key]:value}]});
      if(generation!==camState.generation)return;
      const actual=track.getSettings?.()[key];
      if((typeof value==='number'?Math.abs(actual-value)>0.11||!Number.isFinite(actual):actual!==value)) notify('Die Kamera hat diese Einstellung nicht übernommen.',true);
    } catch (_) { if(generation===camState.generation)notify('Diese Einstellung wird von der Kamera nicht unterstützt.',true); }
    finally {if(generation===camState.generation){camState.hardwareBusy=false;syncCamUi();}}
  }

  // Convert viewfinder coordinates back to the unrotated camera image.
  function focusPoint(x,y,w,h,srcW,srcH,angle,mirror,zoom) {
    const swapped=angle%180!==0;
    const scale=Math.max(w/(swapped?srcH:srcW),h/(swapped?srcW:srcH))*zoom;
    const dx=(x-w/2)*(mirror?-1:1),dy=y-h/2,rad=angle*Math.PI/180;
    const clamp=v=>Math.max(0,Math.min(1,v));
    return {x:clamp(.5+(dx*Math.cos(rad)+dy*Math.sin(rad))/(scale*srcW)),y:clamp(.5+(-dx*Math.sin(rad)+dy*Math.cos(rad))/(scale*srcH))};
  }
  async function tapFocus(event) {
    if(event.target!==byId('v197CamVideo') && event.target!==byId('v197CamFrameBox'))return;
    if(camState.hardwareBusy||camState.recording||camState.countingDown||camState.opening||camState.busy)return;
    const {track,caps}=cameraCapabilities();
    if(!track || !caps.focusMode?.includes('single-shot'))return;
    const frame=byId('v197CamFrameBox'),vid=byId('v197CamVideo'),rect=frame.getBoundingClientRect();
    if(!vid.videoWidth||!rect.width||!rect.height)return;
    const x=event.clientX-rect.left,y=event.clientY-rect.top;
    const point=focusPoint(x,y,rect.width,rect.height,vid.videoWidth,vid.videoHeight,camState.extraRotateDeg,camState.mirror,camState.zoom);
    const ring=byId('v2153FocusRing');ring.style.left=x+'px';ring.style.top=y+'px';ring.hidden=false;
    ring.dataset.state='pending';
    const generation=camState.generation;camState.hardwareBusy=true;syncCamUi();
    try {
      await track.applyConstraints({advanced:[{focusMode:'single-shot',pointsOfInterest:[point]}]});
      if(generation!==camState.generation)return;
      ring.dataset.state='requested';
      ring.title='Fokus angefragt – Ergebnis abhängig von der Kamera';
    } catch (_) {if(generation===camState.generation){ring.dataset.state='failed';notify('Punktfokus wird von dieser Kamera nicht unterstützt.',true);}}
    finally {if(generation===camState.generation){camState.hardwareBusy=false;syncCamUi();setTimeout(()=>{if(generation===camState.generation&&!camState.hardwareBusy)ring.hidden=true;},1300);}}
  }

  function recordingProfile(quality, fps, actualFps) {
    const target = fps === 24 ? 24 : 30;
    const actual = Number(actualFps);
    const rate = Number.isFinite(actual) && actual > 0 ? Math.min(target, actual) : target;
    const short = quality === 'fhd' ? 1080 : 720;
    return { target, rate, short, bitrate: Math.round((short === 1080 ? 6500000 : 3000000) * rate / 30) };
  }

  // Deadline-based cadence avoids losing every third source frame at 24 FPS.
  function frameGate(rate) {
    const interval = 1000 / rate;
    let next = null;
    return now => {
      if (!Number.isFinite(now)) return false;
      if (next === null || now >= next + interval * 2) { next = now + interval; return true; }
      if (now + 0.5 < next) return false;
      next += interval;
      return true;
    };
  }

  function buildVideoConstraints() {
    const base = {};
    if (camState.deviceId) base.deviceId = { exact: camState.deviceId };
    else if (camState.mobileCamera) base.facingMode = { ideal: camState.facingMode };
    const long = camState.quality === 'fhd' ? 1920 : 1280;
    const short = Math.round(long * 9 / 16);
    const portrait = camState.mobileCamera && camState.aspect !== '16:9' && window.matchMedia?.('(orientation: portrait)').matches;
    base.width = { ideal: portrait ? short : long };
    base.height = { ideal: portrait ? long : short };
    const target = recordingProfile(camState.quality, camState.fps).target;
    base.frameRate = { ideal: target, max: target };
    return base;
  }

  function buildAudioConstraints() {
    if (camState.audioDeviceId === 'none') return false;
    if (camState.audioDeviceId) return { deviceId: { exact: camState.audioDeviceId } };
    return true;
  }

  function cameraErrorMessage(err) {
    const messages = {
      NotAllowedError:'Kamerazugriff nicht erlaubt. Website-Berechtigungen und Kamera-Datenschutz des Computers prüfen.',
      SecurityError:'Kamerazugriff durch Browser oder Sicherheitseinstellungen blockiert.',
      NotFoundError:'Keine verfügbare Kamera gefunden. Webcam anschließen und im Betriebssystem testen.',
      NotReadableError:'Kamera nicht lesbar. Andere Kamera-Apps schließen und erneut versuchen.',
      OverconstrainedError:'Kamera unterstützt die gewählten Einstellungen nicht. Standardkamera versuchen.',
      AbortError:'Kamerastart unterbrochen. Bitte erneut versuchen.'
    };
    return messages[err?.name] || 'Kamera konnte nicht gestartet werden: '+(err?.message || 'Unbekannter Fehler');
  }
  async function acquireCamera(devices, video, audio, current) {
    // Keep an explicitly selected webcam; relax only optional quality constraints first.
    const relaxed = video.deviceId ? {deviceId:video.deviceId} : video.facingMode ? {facingMode:video.facingMode} : true;
    const attempts = [[video,audio],[relaxed,audio]];
    if(audio && audio !== true) attempts.push([relaxed,true]);
    if(audio) attempts.push([relaxed,false]);
    let last;
    for(const [v,a] of attempts) {
      if(!current())return null;
      try {
        const stream=await devices.getUserMedia({video:v,audio:a});
        if(!current()){stream.getTracks().forEach(t=>t.stop());return null;}
        return stream;
      } catch(err) {
        last=err;
        if(['SecurityError','NotAllowedError'].includes(err?.name) && !a)break;
        if(err?.name==='SecurityError')break;
      }
    }
    throw last;
  }

  let captureSession = 0;
  function captureContext() {
    const session = captureSession, token = typeof auth !== "undefined" ? auth : null;
    return () => session === captureSession && token === (typeof auth !== "undefined" ? auth : null);
  }

  async function permitCapture(mode) {
    const current = captureContext();
    const feature = mode === 'video' ? 'camera_video' : 'core';
    const allowed = await window.tsCheckFeature?.(feature);
    if (!current()) return false;
    if (allowed) return true;
    notify(mode === 'video' ? 'Direkte Videoaufnahme benötigt ein aktives Abonnement mit Aufnahmeberechtigung.' : 'Kamera benötigt ein aktives Abonnement.', true);
    return false;
  }
  window.addEventListener('ts-access-change', () => {
    const feature = camState.mode === 'video' ? 'camera_video' : 'core';
    if (!window.tsHasFeature?.(feature) && (camState.stream || camState.opening || camState.recording)) closeCamera();
  });

  async function openCamera(mode) {
    if (!await permitCapture(mode)) return;
    if (camState.busy || camState.opening || camState.recording || camState.pendingFile) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      notify('Dieser Browser unterstützt keine Live-Kamera. Nutze den Datei-Upload oder ein modernes Gerät über HTTPS.', true);
      return;
    }
    stopStream();
    camState.mode = mode === "video" ? "video" : "photo";
    camState.opening = true;
    const generation = camState.generation;
    syncCamUi();
    const wantAudio = camState.mode === 'video' && camState.audioDeviceId !== 'none';
    const videoConstraint = buildVideoConstraints();
    notify('Kamera wird geöffnet … bitte Kamerazugriff erlauben.');
    let stream;
    try {
      stream = await automaticCamera(navigator.mediaDevices, videoConstraint, false, () => generation === camState.generation, camState.mobileCamera);
      if (!stream) return;
    } catch (err) {
      if(generation!==camState.generation)return;
      camState.opening=false; syncCamUi();
      notify(cameraErrorMessage(err),true); return;
    }
    if (generation !== camState.generation) { stream.getTracks().forEach(t => t.stop()); return; }
    // Publish the camera stream before awaiting audio permission so cancel can release it.
    camState.stream = stream;
    const vid = byId('v197CamVideo');
    if (vid) {
      vid.srcObject = stream;
      vid.muted = true;
      try { Promise.resolve(vid.play()).catch(()=>{if(generation===camState.generation)notify("Kameravorschau konnte nicht automatisch starten. Bitte erneut öffnen.",true);}); } catch (_) {}
    }
    syncCamUi();
    let micWarning = '';
    if(wantAudio){
      try{
        const track=await selectMicrophone(navigator.mediaDevices,camState.audioDeviceId,()=>generation===camState.generation);
        if(generation!==camState.generation){track?.stop();return;}
        if(track){stream.addTrack(track);if(!virtualMicrophone(track.label))rememberedMicrophone(track.getSettings?.().deviceId);}
        else micWarning='Gewähltes Mikrofon nicht verfügbar. Bitte Mikrofon wechseln. ';
      }catch(e){micWarning='Mikrofonzugriff nicht möglich. Bitte Berechtigung und Geräteauswahl prüfen. ';}
    }
    if(generation!==camState.generation)return;
    camState.zoom = 1;
    if (byId('v2152Zoom')) byId('v2152Zoom').value = '1';
    startMicMeter(stream);
    stream.getAudioTracks().forEach(t=>{ for(const event of ['mute','unmute','ended']) t.addEventListener(event,syncCamUi); });
    syncCamUi();

    try {
      const track = stream.getVideoTracks()[0];
      const settings = track && typeof track.getSettings === 'function' ? track.getSettings() : {};
      if (settings.deviceId) {
        if (settings.facingMode) camState.facingMode = settings.facingMode;
        camState.deviceId = settings.deviceId;
        const camSel = byId('v197CamDevice');
        if (camSel) camSel.value = settings.deviceId;
      }
    } catch (_) {}

    const ready = vid && await waitForCameraFrame(vid,()=>generation===camState.generation);
    if(generation!==camState.generation)return;
    if(!ready){stopStream();syncCamUi();const failedGeneration=camState.generation;await refreshDevices();if(failedGeneration!==camState.generation)return;notify('Kamera verbunden, aber kein Videobild empfangen. Bitte eine andere Kamera auswählen. Bei OBS die virtuelle Kamera starten.',true);return;}
    if(!camState.mobileCamera) rememberedCamera(camState.deviceId);
    await refreshDevices();
    if(generation!==camState.generation)return;
    camState.opening = false;
    syncCamUi();
    const stage = byId('v197CamStage');
    if (!camState.stream || generation !== camState.generation) return;
    if (stage) stage.scrollIntoView({ behavior: 'smooth', block: 'center' });
    notify(camState.mode === 'video' ? ('Video-Kamera bereit. ' + (wantAudio && !stream.getAudioTracks().length ? 'Achtung: ohne Ton. '+micWarning : '') + 'Tippe auf den roten Auslöser zum Starten.') : 'Foto-Kamera bereit. Tippe auf den Auslöser.');
  }

  async function openCameraFromAnywhere(mode) {
    if (typeof nav === 'function') nav('mediaHub');
    return openCamera(mode);
  }
  window.v197OpenCamera = openCameraFromAnywhere;

  async function switchCamera() {
    if (camState.recording) return;
    const camSel = byId('v197CamDevice');
    const options = camSel ? Array.from(camSel.options).filter((o) => o.value) : [];
    if (options.length > 1) {
      const currentIdx = options.findIndex((o) => o.value === camState.deviceId);
      const nextOpt = options[(currentIdx + 1) % options.length];
      camState.deviceId = nextOpt.value;
      if (camSel) camSel.value = nextOpt.value;
    } else {
      camState.deviceId = '';
      camState.facingMode = camState.facingMode === 'environment' ? 'user' : 'environment';
    }
    camState.extraRotateDeg = 0;
    await openCamera(camState.mode);
  }

  function rotateCamera90() {
    camState.extraRotateDeg = (camState.extraRotateDeg + 90) % 360;
    syncCamUi();
  }

  function closeCamera() {
    stopStream();
    syncCamUi();
    notify('Kamera geschlossen.');
  }

  function getOutputDimensions(aspectMode) {
    const short = recordingProfile(camState.quality, camState.fps).short;
    if (aspectMode === '4:5') return { dw: short, dh: Math.round(short * 1.25 / 2) * 2, ratio: 4 / 5 };
    if (aspectMode === '1:1') return { dw: short, dh: short, ratio: 1 };
    if (aspectMode === '16:9') return { dw: short * 16 / 9, dh: short, ratio: 16 / 9 };
    return { dw: short, dh: short * 16 / 9, ratio: 9 / 16 };
  }

  function drawVideoToCanvas(vid, canvas) {
    const srcW = vid.videoWidth, srcH = vid.videoHeight;
    if (!srcW || !srcH) return;
    const { dw, dh } = getOutputDimensions(camState.aspect);
    if (canvas.width !== dw || canvas.height !== dh) { canvas.width = dw; canvas.height = dh; }
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D unavailable');
    const swapped = camState.extraRotateDeg % 180 !== 0;
    const scale = Math.max(dw / (swapped ? srcH : srcW), dh / (swapped ? srcW : srcH)) * camState.zoom;
    ctx.save();
    try {
      ctx.translate(dw / 2, dh / 2);
      if (camState.mirror) ctx.scale(-1, 1);
      ctx.rotate(camState.extraRotateDeg * Math.PI / 180);
      ctx.filter = currentFilterCss();
      ctx.drawImage(vid, -srcW * scale / 2, -srcH * scale / 2, srcW * scale, srcH * scale);
    } finally { ctx.restore(); }
  }

  function triggerFlash() {
    const fl = byId('v197CamFlash');
    if (!fl) return;
    fl.classList.add('flash-on');
    requestAnimationFrame(() => { setTimeout(() => fl.classList.remove('flash-on'), 60); });
  }

  async function runCountdownIfNeeded() {
    if (!camState.timerSec) return true;
    const generation = camState.generation;
    const cdEl = byId('v197CamCountdown');
    camState.countingDown = true;
    camState.countdownAbort = false;
    syncCamUi();
    for (let left = camState.timerSec; left >= 1; left--) {
      if (generation !== camState.generation) return false;
      if (camState.countdownAbort || !camState.stream) {
        if (cdEl) cdEl.hidden = true;
        camState.countingDown = false;
        syncCamUi();
        return false;
      }
      if (cdEl) { cdEl.textContent = String(left); cdEl.hidden = false; }
      await new Promise((r) => setTimeout(r, 1000));
    }
    if (generation !== camState.generation) return false;
    if (cdEl) cdEl.hidden = true;
    camState.countingDown = false;
    syncCamUi();
    return !camState.countdownAbort && !!camState.stream;
  }

  function showPostCaptureBar(id, kind, name) {
    camState.lastCaptured = { id, kind, name };
    const box = byId('v197CamResultBox');
    const info = byId('v197CamResultInfo');
    const editBtn = byId('v197CamEditNowBtn');
    const pubBtn = byId('v197CamPublishNowBtn');
    if (!box || !info) return;
    info.textContent = (kind === 'video' ? '🎬 Video gespeichert: ' : '📸 Foto gespeichert: ') + (name || 'Aufnahme');
    if (editBtn) {
      editBtn.textContent = kind === 'video' ? '🎬 Direkt im Video-Studio bearbeiten' : '✏️ Direkt im Bild-Studio bearbeiten';
      editBtn.onclick = () => openEditorForCaptured(id, kind);
    }
    if (pubBtn) {
      pubBtn.onclick = () => {
        if (typeof v17PickForPublish === 'function') v17PickForPublish(id, kind);
        else if (typeof nav === 'function') nav('publish');
      };
    }
    box.hidden = false;
  }

  function openEditorForCaptured(id, kind) {
    if (!id) return;
    if (kind === 'video') {
      if (typeof openVideoStudio === 'function') openVideoStudio(id);
      else if (typeof nav === 'function') nav('videoStudio');
    } else {
      if (typeof openStudio === 'function') openStudio(id);
      else if (typeof nav === 'function') nav('studio');
    }
  }

  function clearReview() {
    const video = byId('v197ReviewVideo'), image = byId('v197ReviewImage');
    if (video) { video.pause(); video.removeAttribute('src'); video.load(); }
    if (image) image.removeAttribute('src');
    if (camState.previewUrl) URL.revokeObjectURL(camState.previewUrl);
    camState.previewUrl = ''; camState.pendingFile = null;
    byId('v197Review').hidden = true;
    syncCamUi();
  }
  function reviewCapture(file, kind) {
    clearReview();
    stopStream();
    camState.pendingFile = { file, kind };
    camState.previewUrl = URL.createObjectURL(file);
    const video = byId('v197ReviewVideo'), image = byId('v197ReviewImage');
    video.hidden = kind !== 'video'; image.hidden = kind === 'video';
    (kind === 'video' ? video : image).src = camState.previewUrl;
    byId('v197Review').hidden = false;
    syncCamUi();
    byId('v197Review').scrollIntoView({block:'nearest'});
    notify('Aufnahme prüfen und anschließend speichern oder verwerfen.');
  }

  async function uploadCapturedFile(file, kind) {
    const current = captureContext();
    if (!file || camState.busy || !await permitCapture(kind === 'video' ? 'video' : 'photo') || !current() || camState.busy) return;
    camState.busy = true;
    syncCamUi();
    notify(kind === 'video' ? 'Video wird gespeichert & für Social Media optimiert …' : 'Foto wird in der Mediathek gespeichert …');
    try {
      let res;
      if (typeof v17TransmitMedia === 'function') {
        res = await v17TransmitMedia(file, (txt) => { if(current()) notify(txt); }, true, kind === 'video');
      } else {
        const fd = new FormData();
        fd.append('file', file);
        fd.append('optimize_video', 'true');
        if (kind === 'video') fd.append('camera_video', 'true');
        const r = await fetch('/api/media', {
          method: 'POST',
          headers: { 'X-Admin-Token': typeof auth !== 'undefined' ? auth : '' },
          body: fd,
        });
        res = await r.json();
        if (!r.ok) throw new Error(res.detail || 'Upload fehlgeschlagen');
      }
      if (!current()) return;
      if (typeof refresh === 'function') await refresh();
      if (!current()) return;
      const newId = res && res.id ? res.id : '';
      const newName = (res && res.name) || file.name;
      if (newId && typeof v17State !== 'undefined') {
        if (kind === 'video') { v17State.defaultVideo = newId; v17State.hubKind = 'video'; }
        else { v17State.defaultImage = newId; v17State.hubKind = 'image'; }
        if (typeof v17RenderHub === 'function') v17RenderHub();
        if (typeof v17RenderAssets === 'function') v17RenderAssets();
      }
      clearReview();
      showPostCaptureBar(newId, kind, newName);
      notify(kind === 'video' ? '✓ Video gespeichert und bereit!' : '✓ Foto gespeichert und bereit!');
      if (camState.autoOpenEditor && newId) {
        stopStream();
        syncCamUi();
        setTimeout(() => { if(current()) openEditorForCaptured(newId, kind); }, 220);
      }
    } catch (err) {
      if(current()) notify('Speichern fehlgeschlagen: ' + (err?.message || 'Unbekannter Fehler'), true);
    } finally {
      if(current()) { camState.busy = false; syncCamUi(); }
    }
  }

  async function takePhoto() {
    if (!await permitCapture('photo')) return;
    if (!camState.stream || camState.busy || camState.countingDown || camState.opening || camState.pendingFile) return;
    const vid = byId('v197CamVideo');
    if (!vid || !vid.videoWidth) { notify('Kamera-Bild lädt noch … bitte kurz warten.', true); return; }
    const generation = camState.generation;
    const ok = await runCountdownIfNeeded();
    if (!ok || generation !== camState.generation || !camState.stream || camState.busy || camState.pendingFile || camState.recording) return;

    camState.busy = true; camState.photoPending = true; syncCamUi();
    triggerFlash();
    const canvas = document.createElement('canvas');
    try {
    drawVideoToCanvas(vid, canvas);
    canvas.toBlob(async (blob) => {
      if (generation !== camState.generation) return;
      camState.photoPending = false; camState.busy = false; syncCamUi();
      if (!blob) { notify('Foto konnte nicht erstellt werden.', true); return; }
      const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const file = new File([blob], 'kamera-foto-' + ts + '.jpg', { type: 'image/jpeg' });
      reviewCapture(file, 'image');
    }, 'image/jpeg', 0.93);
    } catch (_) {
      if (generation !== camState.generation) return;
      camState.photoPending = false; camState.busy = false; syncCamUi();
      notify('Foto konnte nicht erstellt werden.', true);
    }
  }

  function pickRecorderMime() {
    if (typeof MediaRecorder === 'undefined') return '';
    const candidates = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=vp9,opus',
      'video/webm',
    ];
    for (const mime of candidates) {
      if (typeof MediaRecorder.isTypeSupported === 'function' && MediaRecorder.isTypeSupported(mime)) return mime;
    }
    return '';
  }

  // Soft limit: stop cleanly before very large in-memory recordings overwhelm mobile browsers.
  const RECORDING_SOFT_LIMIT = 256 * 1024 * 1024;
  function captureChunk(buffer, data) {
    if (!data || !data.size) return false;
    buffer.chunks.push(data);
    buffer.bytes += data.size;
    return buffer.bytes >= RECORDING_SOFT_LIMIT;
  }

  async function startVideoRecording() {
    if (!await permitCapture('video')) return;
    if (!camState.stream || camState.recording || camState.busy || camState.countingDown || camState.opening || camState.pendingFile) return;
    if (typeof MediaRecorder === 'undefined') { notify('Dieser Browser unterstützt keine direkte Video-Aufnahme.', true); return; }
    const generation = camState.generation;
    const ok = await runCountdownIfNeeded();
    if (!ok || generation !== camState.generation || !camState.stream || camState.recording || camState.recorder || camState.busy || camState.pendingFile) return;

    const vid = byId('v197CamVideo');
    const canvas = document.createElement('canvas');
    if (!vid?.videoWidth || typeof canvas.captureStream !== 'function') { notify('Formatgerechte Aufnahme hier nicht verfügbar. Bitte die Handy-Kamera verwenden.', true); return; }
    const profile = recordingProfile(camState.quality, camState.fps, camState.stream.getVideoTracks()[0]?.getSettings?.().frameRate);
    let canvasStream;
    try {
      drawVideoToCanvas(vid, canvas);
      canvasStream = canvas.captureStream(profile.rate);
      if (!canvasStream.getVideoTracks().length) throw new Error('Keine Videospur');
    } catch (e) {
      canvasStream?.getTracks().forEach(t=>t.stop());
      notify('Videoaufnahme konnte nicht vorbereitet werden: '+(e?.message || 'Unbekannter Fehler'),true);
      return;
    }
    let recordStream = canvasStream;
    let drawTimer = null, frameRequest = null;
    let cleaned = false;
    // Stop cleanly instead of silently losing the frame loop or recording frozen images.
    const drawFrame = () => {
      try { drawVideoToCanvas(vid, canvas); return true; }
      catch (_) { stopVideoRecording(); return false; }
    };
    if (typeof canvas.captureStream === 'function') {
      const audioTracks = camState.stream.getAudioTracks().filter(t=>t.enabled && t.readyState==='live');
      if (audioTracks.length) {
        try { canvasStream.addTrack(audioTracks[0]); }
        catch (e) { canvasStream.getVideoTracks().forEach(t=>t.stop()); notify('Mikrofonspur konnte nicht verbunden werden. Bitte erneut versuchen.',true); return; }
      }
      else notify('Videoaufnahme ohne Mikrofonspur.');
      recordStream = canvasStream;
      if (typeof vid.requestVideoFrameCallback==='function' && typeof vid.cancelVideoFrameCallback==='function') {
        const gate = frameGate(profile.rate);
      const draw = (now) => {
        if(generation!==camState.generation || cleaned)return;
        if(vid.readyState>=2 && gate(now) && !drawFrame()) return;
        frameRequest=vid.requestVideoFrameCallback(draw);
      };
        frameRequest=vid.requestVideoFrameCallback(draw);
      } else drawTimer = setInterval(() => {
        if (generation !== camState.generation || cleaned || !camState.stream || !vid || vid.readyState < 2) return;
        if (!drawFrame()) { clearInterval(drawTimer); drawTimer = null; }
      }, 1000 / profile.rate);
    }

    const buffer = {chunks: [], bytes: 0};
    let limitReached = false;
    const mimeType = pickRecorderMime();
    let rec;
    const sourceTrack=camState.stream.getVideoTracks()[0];
    const onSourceEnded=()=>{if(generation===camState.generation && camState.recorder===rec){stopVideoRecording();}};
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      sourceTrack?.removeEventListener('ended',onSourceEnded);
      if (drawTimer !== null) clearInterval(drawTimer);
      if (frameRequest !== null) vid.cancelVideoFrameCallback(frameRequest);
      recordStream.getVideoTracks().forEach(t => t.stop());
      if (camState.recordingCleanup === cleanup) {
        camState.recordingCleanup = null;
        stopTimer();
      }
    };
    camState.recordingCleanup = cleanup;
    try { rec = new MediaRecorder(recordStream, { ...(mimeType ? {mimeType} : {}), videoBitsPerSecond: profile.bitrate, audioBitsPerSecond: 128000 }); }
    catch (_) { try { rec = new MediaRecorder(recordStream); } catch (e) { cleanup(); notify('Aufnahme nicht verfügbar: ' + e.message, true); return; } }
    camState.recorder = rec;
    rec.ondataavailable = (ev) => {
      if (generation !== camState.generation || camState.recorder !== rec) return;
      if (captureChunk(buffer, ev.data) && !limitReached && rec.state !== 'inactive') {
        limitReached = true;
        stopVideoRecording();
      }
    };
    rec.onstop = async () => {
      cleanup();
      if (generation !== camState.generation || camState.recorder !== rec) {buffer.chunks.length=0;buffer.bytes=0;return;}
      pausePrompt();
      camState.recorder = null;
      camState.recording = false;
      syncCamUi();
      if (!buffer.chunks.length) { notify('Keine Videodaten aufgenommen. Bitte erneut versuchen.', true); return; }
      const finalMime = rec.mimeType || mimeType || 'video/webm';
      const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
      const blob = new Blob(buffer.chunks, { type: finalMime });
      buffer.chunks.length = 0;
      buffer.bytes = 0;
      const ts = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
      const file = new File([blob], 'kamera-video-' + ts + '.' + ext, { type: finalMime });
      reviewCapture(file, 'video');
      if (limitReached) notify('Aufnahme am Speicherlimit beendet. Du kannst das Video jetzt prüfen und speichern.');
    };
    rec.onerror = () => { buffer.chunks.length = 0; buffer.bytes = 0; rec.ondataavailable=null; rec.onstop=null; cleanup(); if (generation !== camState.generation || camState.recorder !== rec) return; pausePrompt(); camState.recorder = null; camState.recording = false; syncCamUi(); notify('Aufnahmefehler – bitte erneut versuchen.', true); };
    try { rec.start(1000); } catch (e) { cleanup(); camState.recorder = null; notify('Aufnahme konnte nicht gestartet werden.', true); return; }
    camState.recording = true;
    sourceTrack?.addEventListener('ended',onSourceEnded,{once:true});
    if(prompt.enabled && byId('v2159PromptAuto')?.checked) {resetPrompt();startPrompt();}
    camState.startedAt = Date.now();
    const timerEl = byId('v197CamTimer');
    if (timerEl) timerEl.textContent = '00:00';
    stopTimer();
    camState.timerId = setInterval(() => {
      const elapsed = Math.floor((Date.now() - camState.startedAt) / 1000);
      if (timerEl) timerEl.textContent = formatTimer(elapsed);
    }, 500);
    syncCamUi();
    notify('● Aufnahme läuft (' + camState.aspect + ') …');
  }

  function stopVideoRecording() {
    pausePrompt();
    if (camState.recorder && camState.recorder.state !== 'inactive') {
      try { camState.recorder.stop(); }
      catch (_) { stopStream(); syncCamUi(); notify('Aufnahme konnte nicht abgeschlossen werden. Bitte erneut versuchen.', true); }
    }
  }

  function handleShutterClick() {
    if (camState.busy || camState.opening || camState.pendingFile || camState.countingDown) return;
    if (camState.mode === 'photo') takePhoto();
    else if (camState.recording) stopVideoRecording();
    else startVideoRecording();
  }

  async function handleNativeCaptureInput(inputEl, kind) {
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file || camState.busy || camState.recording || camState.countingDown || camState.pendingFile) return;
    const current = captureContext(), generation = camState.generation;
    inputEl.value = '';
    if (!await permitCapture(kind === 'video' ? 'video' : 'photo') || !current() || generation !== camState.generation || camState.busy || camState.recording || camState.countingDown || camState.opening || camState.pendingFile) return;
    reviewCapture(file, kind);
  }

  function injectDirectAppButtons() {
    const v17UploadBtn = byId('v17Upload');
    if (v17UploadBtn && !byId('v197ComposerDirectStrip')) {
      const strip = document.createElement('div');
      strip.id = 'v197ComposerDirectStrip';
      strip.className = 'v197-direct-strip';
      strip.innerHTML =
        '<button type="button" class="outline" id="v197CompPhotoBtn">📸 Foto mit Kamera aufnehmen</button>' +
        '<button type="button" class="outline" id="v197CompVideoBtn">🎬 Video mit Kamera aufnehmen</button>';
      v17UploadBtn.parentNode.insertAdjacentElement('afterend', strip);
      byId('v197CompPhotoBtn')?.addEventListener('click', () => openCameraFromAnywhere('photo'));
      byId('v197CompVideoBtn')?.addEventListener('click', () => openCameraFromAnywhere('video'));
    }

    const v9Src = byId('v9VideoSource');
    if (v9Src && !byId('v197VideoStudioDirectStrip')) {
      const strip = document.createElement('div');
      strip.id = 'v197VideoStudioDirectStrip';
      strip.className = 'v197-direct-strip';
      strip.innerHTML =
        '<button type="button" class="outline" id="v197VidStudioCamBtn">🎬 Neues Video direkt mit Kamera aufnehmen &amp; hier bearbeiten</button>';
      v9Src.insertAdjacentElement('afterend', strip);
      byId('v197VidStudioCamBtn')?.addEventListener('click', () => openCameraFromAnywhere('video'));
    }

    const stSrc = byId('studioSource');
    if (stSrc && !byId('v197ImageStudioDirectStrip')) {
      const strip = document.createElement('div');
      strip.id = 'v197ImageStudioDirectStrip';
      strip.className = 'v197-direct-strip';
      strip.innerHTML =
        '<button type="button" class="outline tiny" id="v197ImgStudioCamBtn">📸 Neues Foto mit Kamera aufnehmen</button>';
      stSrc.insertAdjacentElement('afterend', strip);
      byId('v197ImgStudioCamBtn')?.addEventListener('click', () => openCameraFromAnywhere('photo'));
    }
  }

  function injectCameraCard() {
    const hub = byId('mediaHub');
    if (!hub || byId('v197CameraStudio')) return;
    const firstSurface = hub.querySelector('.v17-surface');
    if (!firstSurface) return;

    const card = document.createElement('div');
    card.className = 'v17-surface v197-cam-card';
    card.id = 'v197CameraStudio';
    card.innerHTML =
      '<div class="v197-cam-head">' +
      '<div>' +
      '<span class="v17-kicker">CREATOR KAMERA-STUDIO · PC &amp; HANDY</span>' +
      '<h3>📸 Foto &amp; Video direkt aufnehmen &amp; sofort bearbeiten</h3>' +
      '<p class="v17-caption" style="margin:2px 0 0;">Wähle Foto oder Video. Alle Werkzeuge findest du direkt im Sucher.</p>' +
      '</div>' +
      '<button type="button" class="outline tiny" id="v197RefreshDevBtn" title="Angeschlossene Kameras und Mikrofone neu einlesen">↻ Geräte suchen</button>' +
      '</div>' +
      '<details class="v197-device-details"><summary>Kamera, Mikrofon &amp; Qualität</summary><div class="v197-cam-controls-grid">' +
      '<label>Kamera auswählen<select id="v197CamDevice"><option value="">Automatisch (Webcam bevorzugt)</option></select></label>' +
      '<label>Mikrofon (für Video)<select id="v197MicDevice"><option value="">Automatisch (echtes Mikrofon bevorzugt)</option><option value="none">🔇 Ohne Ton aufnehmen</option></select></label>' +
      '<label>Qualität<select id="v197CamQuality"><option value="hd">HD · 720p (flüssig)</option><option value="fhd">Full HD · 1080p (mehr Details)</option></select></label>' +
      '<label>Bildrate (Video)<select id="v2322CameraFps"><option value="30">30 FPS · Standard</option><option value="24">24 FPS · Kino / weniger Daten</option></select></label>' +
      '<label>Start-Format<select id="v197CamAspect">' +
      '<option value="9:16" selected>9:16 Hochformat (Story/Reel/TikTok)</option>' +
      '<option value="4:5">4:5 Hochformat (Instagram/FB Feed)</option>' +
      '<option value="1:1">1:1 Quadrat</option>' +
      '<option value="16:9">16:9 Querformat (YouTube)</option>' +
      '</select></label>' +
      '</div>' +
      '</details><p id="v2322CameraProfile" class="v2322-camera-profile" aria-live="polite"></p><div class="v197-cam-actions">' +
      '<button type="button" id="v197OpenPhotoCamBtn">📸 Foto-Kamera starten</button>' +
      '<button type="button" id="v197OpenVideoCamBtn">🎬 Video-Kamera starten</button>' +
      '<label class="v197-cam-auto-open"><input type="checkbox" id="v197CamAutoOpen" checked/> Nach Aufnahme direkt im Studio öffnen</label>' +
      '</div>' +
      '<div class="v197-cam-stage" id="v197CamStage" hidden>' +
      '<div class="v197-cam-hud">' +
      '<div class="v197-cam-hud-left">' +
      '<div class="v197-cam-mode-switch">' +
      '<button type="button" class="v197-cam-mode-btn active" id="v197ModePhotoBtn">📸 Foto</button>' +
      '<button type="button" class="v197-cam-mode-btn" id="v197ModeVideoBtn">🎬 Video</button>' +
      '</div>' +
      '<span id="v197CamModeLabel">Kamera · 9:16</span>' +
      '</div>' +
      '<div style="display:flex;align-items:center;gap:8px;">' +
      '<span class="v197-cam-rec-pill" id="v197CamRecPill" hidden><span class="v197-cam-rec-dot"></span> REC <span id="v197CamTimer">00:00</span></span>' +
      '<button type="button" class="v197-tool-btn" id="v197CamCloseBtn">✕ Schließen</button>' +
      '</div>' +
      '</div>' +
      '<div class="v197-cam-pill-row">' +
      '<div class="v197-pill-group"><span class="v197-pill-label">Format</span>' +
      '<button type="button" class="v197-chip active" data-v197-aspect="9:16">9:16</button>' +
      '<button type="button" class="v197-chip" data-v197-aspect="4:5">4:5</button>' +
      '<button type="button" class="v197-chip" data-v197-aspect="1:1">1:1</button>' +
      '<button type="button" class="v197-chip" data-v197-aspect="16:9">16:9</button>' +
      '</div>' +
      '<div class="v197-pill-group"><span class="v197-pill-label">Timer</span>' +
      '<button type="button" class="v197-chip active" data-v197-timer="0">Aus</button>' +
      '<button type="button" class="v197-chip" data-v197-timer="3">3s</button>' +
      '<button type="button" class="v197-chip" data-v197-timer="5">5s</button>' +
      '</div>' +
      '</div>' +
      '<div id="v197CamQualityInfo" class="v197-quality-info" role="status"></div>' +
      '<div class="v197-cam-viewport">' +
      '<div id="v197CamFrameBox">' +
      '<video class="v197-cam-video" id="v197CamVideo" autoplay playsinline muted></video>' +
      '<div id="v197CamGrid" style="pointer-events:none;position:absolute;inset:0;background-image:linear-gradient(to right, rgba(255,255,255,0.2) 1px, transparent 1px),linear-gradient(to bottom, rgba(255,255,255,0.2) 1px, transparent 1px);background-size:33.33% 33.33%;"></div>' +
      '<div class="v197-cam-countdown" id="v197CamCountdown" hidden>3</div>' +
      '<div class="v197-cam-flash" id="v197CamFlash"></div>' +
      '</div>' +
      '</div>' +
      '<div class="v197-cam-bar">' +
      '<div class="v197-cam-bar-left">' +
      '<button type="button" class="v197-tool-btn active" id="v197CamGridBtn" title="Drittel-Raster ein/aus">⊞ Raster</button>' +
      '<button type="button" class="v197-tool-btn" id="v197CamMirrorBtn" title="Kamera horizontal spiegeln">⇄ Spiegeln</button>' +
      '</div>' +
      '<div class="v197-cam-bar-center">' +
      '<button type="button" class="v197-shutter-btn" id="v197ShutterBtn" aria-label="Foto aufnehmen"><span class="v197-shutter-inner"></span></button>' +
      '<span class="v197-shutter-caption" id="v197ShutterCaption">Foto aufnehmen</span>' +
      '</div>' +
      '<div class="v197-cam-bar-right">' +
      '<button type="button" class="v197-tool-btn" id="v197CamRotateBtn" title="Bild um 90 Grad drehen">↻ 90°</button>' +
      '<button type="button" class="v197-tool-btn" id="v197CamSwitchBtn" title="Kamera wechseln">🔄 Wechseln</button>' +
      '</div>' +
      '</div>' +
      '</div>' +
      '<div id="v197Review" class="v197-review" hidden><h3>Aufnahme prüfen</h3><video id="v197ReviewVideo" controls playsinline hidden></video><img id="v197ReviewImage" alt="Aufnahmevorschau" hidden><div class="v197-review-actions"><button type="button" id="v197ReviewSave">Aufnahme speichern</button><button type="button" class="outline" id="v197ReviewDiscard">Verwerfen</button></div></div>' +
      '<div class="v197-cam-result" id="v197CamResultBox" hidden>' +
      '<div class="v197-cam-result-info" id="v197CamResultInfo"></div>' +
      '<div class="v197-cam-result-actions">' +
      '<button type="button" id="v197CamEditNowBtn">✏️ Direkt bearbeiten</button>' +
      '<button type="button" class="outline" id="v197CamPublishNowBtn">✦ Direkt zum Veröffentlichen</button>' +
      '</div>' +
      '</div>' +
      '<div class="v197-native-fallback">' +
      '<span>Optional am Smartphone (native Handy-App):</span>' +
      '<label class="v197-native-btn" for="v197NativePhotoInput">📱 Handy Foto-App<input id="v197NativePhotoInput" type="file" accept="image/*" capture="environment" hidden/></label>' +
      '<label class="v197-native-btn" for="v197NativeVideoInput">📱 Handy Video-App<input id="v197NativeVideoInput" type="file" accept="video/*" capture="environment" hidden/></label>' +
      '</div>' +
      '<div class="v197-cam-status" id="v197CamStatus" role="status" aria-live="polite">Bereit · Wähle deine Kamera und starte Foto- oder Videoaufnahme.</div>';

    firstSurface.parentNode.insertBefore(card, firstSurface);
    // Reuse the original controls and event handlers in a single viewfinder overlay.
    const frame=byId('v197CamFrameBox');
    const hud=card.querySelector('.v197-cam-hud');
    const bar=card.querySelector('.v197-cam-bar');
    const panel=document.createElement('div'); panel.id='v2151Settings'; panel.hidden=true;
    panel.innerHTML='<div class="v2151-panel-title"><strong>Kamera einstellen</strong><button type="button" id="v2151SettingsClose" aria-label="Einstellungen schließen">✕</button></div>';
    const details=card.querySelector('.v197-device-details'); details.open=true;
    // Same controls are available before opening and inside the viewfinder afterwards.
    const home = document.createElement('div'); home.id='v2154DeviceHome';
    details.before(home); home.append(details);
    const deviceInfo=document.createElement('p');deviceInfo.id='v2155DeviceInfo';deviceInfo.setAttribute('role','status');deviceInfo.textContent='Kameraliste wird geladen …';details.append(deviceInfo);
    const refresh=byId('v197RefreshDevBtn');
    const placeRefresh=()=>{const destination=camState.stream?panel:details;if(refresh.parentNode!==destination)destination.append(refresh);};
    card.addEventListener('camera-state',placeRefresh);
    const placeDevices=()=>{const destination=camState.stream?panel:home;if(details.parentNode!==destination)destination.append(details);};
    card.addEventListener('camera-state',placeDevices);
    card.querySelectorAll('.v197-cam-pill-row').forEach(row=>panel.append(row));
    panel.querySelector('[data-v197-aspect]')?.closest('.v197-pill-group')?.remove();
    const adjustments=document.createElement('details'); adjustments.className='v2152-adjustments';
    adjustments.innerHTML='<summary>Farben individuell</summary><label>Helligkeit<input id="v2152Brightness" type="range" min="70" max="130" value="100"></label><label>Kontrast<input id="v2152Contrast" type="range" min="70" max="130" value="100"></label><label>Farbstärke<input id="v2152Saturation" type="range" min="0" max="160" value="100"></label><button type="button" id="v2152Reset">Standardfarben</button>';
    panel.append(adjustments);
    const hardware=document.createElement('div'); hardware.className='v2152-hardware';
    hardware.innerHTML='<button type="button" id="v2152Torch" hidden>Licht an</button><button type="button" id="v2152Focus" hidden>Neu fokussieren</button><label hidden>Belichtung<input id="v2152Exposure" type="range" step="0.1"></label>';
    panel.append(hardware);
    for(const [id,key] of [['v2152Brightness','brightness'],['v2152Contrast','contrast'],['v2152Saturation','saturation']])panel.querySelector('#'+id).addEventListener('input',e=>{camState[key]=Number(e.target.value);applyStageAspect();});
    panel.querySelector('#v2152Reset').addEventListener('click',()=>{for(const key of ['brightness','contrast','saturation']){camState[key]=100;byId('v2152'+key[0].toUpperCase()+key.slice(1)).value='100';}applyStageAspect();});
    panel.querySelector('#v2152Torch').addEventListener('click',()=>applyHardware('torch',!cameraCapabilities().settings.torch));
    panel.querySelector('#v2152Focus').addEventListener('click',()=>applyHardware('focusMode','single-shot'));
    panel.querySelector('#v2152Exposure').addEventListener('change',e=>applyHardware('exposureCompensation',Number(e.target.value)));

    byId('v197CamCloseBtn').setAttribute('aria-label','Kamera schließen');
    panel.append(byId('v197CamQualityInfo'),card.querySelector('.v197-cam-auto-open'),byId('v197RefreshDevBtn'));
    frame.append(hud,bar,panel);
    const top=document.createElement('div'); top.className='v2151-top-tools';
    top.innerHTML='<button type="button" id="v2151SettingsToggle" aria-controls="v2151Settings" aria-expanded="false">⚙ Optionen</button><span id="v2151MicStatus" hidden></span><meter id="v2151MicLevel" min="0" max="1" value="0" aria-label="Mikrofonpegel" hidden></meter>';
    frame.append(top);
    const config=document.createElement('details');config.id='v2159PromptConfig';config.className='v2159-config';
    config.innerHTML='<summary>Teleprompter</summary><label>Sprechertext<textarea id="v2159PromptText" rows="4" maxlength="30000" placeholder="Deinen Sprechertext hier eingeben …"></textarea></label><label>Lesetempo <output id="v2159SpeedValue">35 px/s</output><input id="v2159PromptSpeed" type="range" min="10" max="100" value="35"></label><label>Schriftgröße<input id="v2159PromptSize" type="range" min="16" max="40" value="24"></label><label>Schriftfarbe<input id="v2159PromptColor" type="color" value="#ffffff"></label><label>Hintergrunddeckkraft<input id="v2159PromptOpacity" type="range" min="0" max="100" value="75"></label><label>Position<input id="v2159PromptPosition" type="range" min="0" max="100" value="0"></label><label><input id="v2159PromptAuto" type="checkbox" checked> Mit Videoaufnahme starten</label><button type="button" id="v2159PromptEnable">Teleprompter anzeigen</button>';
    panel.append(config);
    const reader=document.createElement('div');reader.id='v2159Prompt';reader.hidden=true;reader.innerHTML='<div id="v2159PromptRead" tabindex="0" aria-label="Sprechertext"></div><div class="v2159-prompt-actions"><button type="button" id="v2159PromptPlay">Start</button><button type="button" id="v2159PromptReset">↺ Anfang</button><button type="button" id="v2159PromptHide" aria-label="Teleprompter ausblenden">✕</button></div>';
    frame.append(reader);
    const promptToggle=document.createElement('button');promptToggle.type='button';promptToggle.id='v2159PromptToggle';promptToggle.textContent='Aa Textlauf';promptToggle.setAttribute('aria-pressed','false');top.prepend(promptToggle);
    function enablePrompt(){prompt.enabled=true;byId('v2159PromptRead').textContent=byId('v2159PromptText').value;panel.hidden=true;byId('v2151SettingsToggle').setAttribute('aria-expanded','false');syncPrompt();if(!byId('v2159PromptText').value.trim()){panel.hidden=false;byId('v2151SettingsToggle').setAttribute('aria-expanded','true');config.open=true;byId('v2159PromptText').focus();}}
    promptToggle.addEventListener('click',()=>{if(prompt.enabled && !byId('v2159Prompt').hidden && panel.hidden){prompt.enabled=false;syncPrompt();}else{panel.hidden=false;config.open=true;byId('v2151SettingsToggle').setAttribute('aria-expanded','true');config.scrollIntoView({block:'nearest'});byId('v2159PromptText').focus();}});
    byId('v2159PromptEnable').addEventListener('click',enablePrompt);
    byId('v2159PromptHide').addEventListener('click',()=>{prompt.enabled=false;syncPrompt();});
    byId('v2159PromptPlay').addEventListener('click',()=>{if(prompt.running)pausePrompt();else startPrompt();});
    byId('v2159PromptReset').addEventListener('click',resetPrompt);
    const view=byId('v2159PromptRead');
    byId('v2159PromptText').addEventListener('input',e=>{view.textContent=e.target.value;resetPrompt();});
    view.addEventListener('scroll',()=>{if(!prompt.running)prompt.offset=view.scrollTop;});
    view.addEventListener('pointerdown',pausePrompt);view.addEventListener('wheel',pausePrompt,{passive:true});
    byId('v2159PromptSpeed').addEventListener('input',e=>{prompt.speed=Number(e.target.value);byId('v2159SpeedValue').textContent=prompt.speed+' px/s';});
    byId('v2159PromptSize').addEventListener('input',e=>{view.style.fontSize=e.target.value+'px';});
    byId('v2159PromptColor').addEventListener('input',e=>{view.style.setProperty('color',e.target.value,'important');});
    byId('v2159PromptOpacity').addEventListener('input',e=>{view.style.backgroundColor='rgba(12,9,20,'+Number(e.target.value)/100+')';});
    byId('v2159PromptPosition').addEventListener('input',e=>{layoutPrompt();});
    document.addEventListener('visibilitychange',()=>{if(document.hidden)pausePrompt();});
    const ring=document.createElement('span');ring.id='v2153FocusRing';ring.hidden=true;ring.setAttribute('aria-hidden','true');frame.append(ring);
    frame.addEventListener('click',tapFocus);
    const zoomBar=document.createElement('label');zoomBar.className='v2152-zoom';
    zoomBar.innerHTML='<span id="v2152ZoomValue">1.0×</span><input id="v2152Zoom" type="range" min="1" max="3" step="0.1" value="1" aria-label="Digitaler Zoom">';frame.append(zoomBar);
    byId('v2152Zoom').addEventListener('input',e=>{camState.zoom=Math.max(1,Math.min(3,Number(e.target.value)||1));applyStageAspect();byId('v2152ZoomValue').textContent=camState.zoom.toFixed(1)+'×';});
    byId('v2151SettingsToggle').addEventListener('click',()=>{panel.hidden=!panel.hidden;if(!panel.hidden)pausePrompt();byId('v2151SettingsToggle').setAttribute('aria-expanded',String(!panel.hidden));});
    byId('v2151SettingsClose').addEventListener('click',()=>{panel.hidden=true;byId('v2151SettingsToggle').setAttribute('aria-expanded','false');byId('v2151SettingsToggle').focus();});
    // Secondary tools belong to the same options panel; camera switch stays on the viewfinder.
    panel.append(byId('v197CamGridBtn'),byId('v197CamMirrorBtn'),byId('v197CamRotateBtn'));
    camState.aspect = byId('v197CamAspect')?.value || '9:16';
    camState.autoOpenEditor = !!byId('v197CamAutoOpen')?.checked;
    applyStageAspect();
    refreshDevices();
    byId('v197CamQuality')?.addEventListener('change', e => { camState.quality = e.target.value; if (camState.stream) openCamera(camState.mode); else syncCamUi(); });
    byId('v2322CameraFps')?.addEventListener('change', e => { camState.fps = Number(e.target.value) === 24 ? 24 : 30; if (camState.stream && camState.mode === 'video') openCamera(camState.mode); else syncCamUi(); });
    byId('v197CamVideo')?.addEventListener('loadedmetadata', syncCamUi);
    byId('v197CamVideo')?.addEventListener('resize', syncCamUi);
    window.addEventListener('resize', () => scheduleCameraLayout(true), {passive:true});
    if(typeof ResizeObserver==='function')new ResizeObserver(() => scheduleCameraLayout()).observe(frame);
    byId('v197ReviewSave')?.addEventListener('click', async () => { if (camState.busy || !camState.pendingFile) return; const {file,kind} = camState.pendingFile; await uploadCapturedFile(file,kind); });
    byId('v197ReviewDiscard')?.addEventListener('click', () => { if (!camState.busy) { clearReview(); notify('Aufnahme verworfen.'); } });

    if (navigator.mediaDevices && typeof navigator.mediaDevices.addEventListener === 'function') {
      navigator.mediaDevices.addEventListener('devicechange', refreshDevices);
    }

    byId('v197RefreshDevBtn')?.addEventListener('click', async () => { await refreshDevices(); notify(byId('v2155DeviceInfo')?.textContent || 'Geräteliste aktualisiert.'); });
    byId('v197CamDevice')?.addEventListener('change', async (e) => {
      camState.deviceId = e.target.value || '';
      camState.extraRotateDeg = 0;
      if (camState.stream && !camState.recording) await openCamera(camState.mode);
      else await openCamera(camState.mode);
    });
    byId('v197MicDevice')?.addEventListener('change', async (e) => {
      camState.audioDeviceId = e.target.value || '';
      if (camState.stream && camState.mode === 'video' && !camState.recording) await openCamera('video');
    });
    byId('v197CamAspect')?.addEventListener('change', async (e) => {
      camState.aspect = e.target.value || '9:16';
      syncCamUi();
    });
    byId('v197CamAutoOpen')?.addEventListener('change', (e) => { camState.autoOpenEditor = !!e.target.checked; });

    const cancelOpen=document.createElement('button');cancelOpen.type='button';cancelOpen.id='v2154CancelOpen';cancelOpen.textContent='Kamerastart abbrechen';cancelOpen.hidden=true;card.querySelector('.v197-cam-actions').append(cancelOpen);cancelOpen.addEventListener('click',closeCamera);
    byId('v197OpenPhotoCamBtn')?.addEventListener('click', () => openCamera('photo'));
    byId('v197OpenVideoCamBtn')?.addEventListener('click', () => openCamera('video'));
    byId('v197ModePhotoBtn')?.addEventListener('click', () => { if (!camState.recording && camState.mode !== 'photo') openCamera('photo'); });
    byId('v197ModeVideoBtn')?.addEventListener('click', () => { if (!camState.recording && camState.mode !== 'video') openCamera('video'); });
    byId('v197ShutterBtn')?.addEventListener('click', handleShutterClick);
    byId('v197CamGridBtn')?.addEventListener('click', () => { camState.showGrid = !camState.showGrid; syncCamUi(); });
    byId('v197CamMirrorBtn')?.addEventListener('click', () => { camState.mirror = !camState.mirror; syncCamUi(); });
    byId('v197CamRotateBtn')?.addEventListener('click', rotateCamera90);
    byId('v197CamSwitchBtn')?.addEventListener('click', switchCamera);
    byId('v197CamCloseBtn')?.addEventListener('click', closeCamera);
    byId('v197NativePhotoInput')?.addEventListener('change', (e) => handleNativeCaptureInput(e.target, 'image'));
    byId('v197NativeVideoInput')?.addEventListener('change', (e) => handleNativeCaptureInput(e.target, 'video'));

    card.querySelectorAll('[data-v197-aspect]').forEach((b) => {
      b.addEventListener('click', () => {
        if (camState.recording) return;
        camState.aspect = b.dataset.v197Aspect;
        const sel = byId('v197CamAspect');
        if (sel) sel.value = camState.aspect;
        syncCamUi();
      });
    });
    card.querySelectorAll('[data-v197-timer]').forEach((b) => {
      b.addEventListener('click', () => {
        if (camState.recording || camState.countingDown) return;
        camState.timerSec = Number(b.dataset.v197Timer) || 0;
        syncCamUi();
      });
    });
    card.querySelectorAll('[data-v197-filter]').forEach((b) => {
      b.addEventListener('click', () => {
        camState.filter = b.dataset.v197Filter || 'original';
        syncCamUi();
      });
    });

    document.addEventListener('keydown', (ev) => {
      if (!camState.stream || ev.code !== 'Space') return;
      const tag = (ev.target && ev.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select' || tag === 'button') return;
      const stage = byId('v197CamStage');
      if (stage && !stage.hidden) { ev.preventDefault(); handleShutterClick(); }
    });

    new MutationObserver(() => { if (!hub.classList.contains('active') && (camState.stream || camState.opening)) { stopStream(); syncCamUi(); } }).observe(hub, {attributes:true, attributeFilter:['class']});
    injectDirectAppButtons();
    syncCamUi();
    installCameraLanguage(card);
  }

  document.addEventListener('ts-media-session-reset',()=>{
    captureSession++;
    stopStream();
    camState.busy=false;
    for (const id of ['v197NativePhotoInput','v197NativeVideoInput']) { const input=byId(id); if(input)input.value=''; }
    if(byId('v197Review'))clearReview();
    camState.lastCaptured=null;
    const result=byId('v197CamResultBox');if(result)result.hidden=true;
    if(byId('v197CamStage'))syncCamUi();
  });
  // Background tabs throttle canvas frames: finish rather than record frozen video.
  document.addEventListener('visibilitychange',()=>{
    if(!document.hidden)return;
    if(camState.recording){stopVideoRecording();}
    else if(camState.stream||camState.opening){stopStream();syncCamUi();}
  });
  window.addEventListener('pagehide',stopStream);
  window.addEventListener('beforeunload', stopStream);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', injectCameraCard);
  else injectCameraCard();
})();
