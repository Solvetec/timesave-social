/* Scoped presentation-only localization. No user content or API values are translated. */
'use strict';
(() => {
 const pairs = {
 'BY SOLVETEC · WILLKOMMEN':'BY SOLVETEC · WELCOME',
 'Gestalte Bilder und Videos, plane Beiträge übersichtlich voraus und veröffentliche über offizielle Schnittstellen.':'Create images and videos, schedule posts and publish through official integrations.',
 'Anmelden':'Sign in','E-Mail-Adresse':'Email address','Passwort':'Password','Angemeldet bleiben (14 Tage)':'Stay signed in (14 days)','Anmelden →':'Sign in →','Passwort vergessen?':'Forgot your password?',
 'Beim ersten Start kannst du unten den Admin-Key verwenden.':'For initial setup, you can use the admin key below.','Einladung einlösen':'Redeem invitation','Für die Registrierung benötigst du eine Einladung.':'You need an invitation to register.','Einladungscode':'Invitation code','Dein Name':'Your name','Passwort (mind. 8 Zeichen)':'Password (at least 8 characters)','Passwort wiederholen':'Confirm password','Konto erstellen & starten →':'Create account & get started →',
 'Passwort wiederherstellen':'Reset password','Fordere einen Einmalcode per E-Mail an. Falls der Versand deaktiviert ist, hilft dir der Inhaber nach Identitätsprüfung.':'Request a one-time code by email. If email delivery is disabled, the owner can assist after verifying your identity.','Einmalcode per E-Mail anfordern':'Request code by email','Einmalcode (30 Minuten gültig)':'One-time code (valid for 30 minutes)','Neues Passwort':'New password','Passwort ändern':'Change password','Zur Anmeldung':'Back to sign in',
 'Admin-Zugang':'Admin access','Admin-Token (Master-Schlüssel)':'Admin token (master key)','Diesen Schlüssel findest du in Render unter':'Find this key in Render under','(oder lokal in':'(or locally in','Mit Admin-Key öffnen →':'Sign in with admin key →','Andere Anmeldearten':'Other sign-in methods','E-Mail & Passwort':'Email & password','Einladung verwenden':'Use invitation','Admin-Key verwenden':'Use admin key','Zur Produktwebseite':'Product website','Impressum':'Legal notice','Datenschutz':'Privacy policy','Nutzungsbedingungen':'Terms of service','Datenlöschung':'Data deletion',
 'name@beispiel.de':'name@example.com','Dein Passwort':'Your password','z. B. SP-A1B2C3D4':'e.g. SP-A1B2C3D4','Vorname oder Künstlername':'First name or creator name','Sicheres Passwort wählen':'Choose a secure password','Dein Admin-Key':'Your admin key','Schlüssel anzeigen oder verbergen':'Show or hide key','Anmeldeart wählen':'Choose sign-in method',
 'SCHNELL & LIVE':'QUICK & LIVE','Übersicht':'Overview','Jetzt posten & planen':'Publish & schedule','Storys zum Teilen':'Stories to share','AUFNAHME & STUDIO':'CAPTURE & STUDIO','Kamera & Mediathek':'Camera & media library','Kreativstudio':'Creative studio','PLANUNG & KONTEN':'SCHEDULING & ACCOUNTS','Planung & Archiv':'Schedule & archive','Entwürfe':'Drafts','Konten & Plattformen':'Accounts & platforms','Einstellungen':'Settings','Hauptnavigation':'Main navigation','offene Story-Erinnerungen':'Pending story reminders','Menü':'Menu','Menü schließen':'Close menu','Weitere Aktionen ▾':'More actions ▾','Weitere Aktionen ▴':'More actions ▴','🌙 Studio':'🌙 Studio','☀ Hell':'☀ Light','↻ Aktualisieren':'↻ Refresh','Abmelden':'Sign out','Helles oder dunkles Studio-Design wechseln':'Switch between light and dark studio themes','Aus diesem Tab abmelden':'Sign out of this tab','📸 Foto aufnehmen':'📸 Capture photo','🎬 Video aufnehmen':'🎬 Record video',
 'Konto erstellen':'Create account','Einladungscode (optional)':'Invitation code (optional)','Erstelle dein Konto kostenlos. Starter kostet 19,99 € monatlich; ein Abonnement wird separat abgeschlossen.':'Create your account for free. Starter costs €19.99 per month; a subscription is purchased separately.',
 'Bitte gib deinen Einladungscode ein.':'Enter your invitation code.','Bitte gib einen Namen mit höchstens 80 Zeichen ein.':'Enter a name of no more than 80 characters.','Bitte gib eine gültige E-Mail-Adresse ein.':'Enter a valid email address.','Das Passwort muss 8 bis 200 Zeichen lang sein.':'The password must be 8–200 characters long.','Die Passwörter stimmen nicht überein.':'Passwords do not match.','Bitte E-Mail, Code und zwei übereinstimmende Passwörter (8–200 Zeichen) eingeben.':'Enter your email, code and two matching passwords (8–200 characters).','Passwort konnte nicht geändert werden.':'Could not change the password.','Passwort geändert. Bitte erneut anmelden.':'Password changed. Please sign in again.','Bitte E-Mail und Passwort eingeben.':'Enter your email and password.','Anmeldung fehlgeschlagen.':'Sign-in failed.','Ungültige Serverantwort. Bitte melde dich erneut an.':'Invalid server response. Please sign in again.','Registrierung fehlgeschlagen.':'Registration failed.','Bitte Zugangsschlüssel eingeben.':'Enter your access key.','Bitte überprüfe deine E-Mail-Adresse oder versuche es später erneut.':'Check your email address or try again later.','Verbindung fehlgeschlagen. Bitte später erneut versuchen.':'Connection failed. Please try again later.',
 'Zu viele Anfragen. Bitte später erneut versuchen.':'Too many requests. Please try again later.','E-Mail oder Passwort ist falsch (oder Konto deaktiviert).':'Incorrect email or password, or the account is disabled.','Konto wurde zwischenzeitlich geändert. Bitte erneut anmelden.':'The account has changed. Please sign in again.','Bitte einen Namen eingeben.':'Enter a name.','Für die Registrierung wird ein Einladungscode benötigt.':'An invitation code is required to register.','Diese E-Mail-Adresse ist bereits registriert.':'This email address is already registered.','Einladungscode ist ungültig, bereits genutzt oder abgelaufen.':'The invitation code is invalid, already used or expired.','Einladung wurde bereits verwendet oder ist abgelaufen.':'The invitation has already been used or has expired.','Falls ein berechtigtes Konto existiert und E-Mail-Versand aktiv ist, erhältst du einen Code. Prüfe auch den Spamordner oder wende dich an den Inhaber.':'If an eligible account exists and email delivery is enabled, you will receive a code. Check your spam folder or contact the owner.','Wiederherstellungscode ungültig oder abgelaufen.':'The recovery code is invalid or expired.',
 'Veröffentlichung erstellen':'Create post','Tarot-Serie':'Tarot series','Bilder-Fundus':'Image library','Deine Verbindungen':'Your connections','Kalender & Archiv':'Calendar & archive','API-Einstellungen':'API settings','Upload & Veröffentlichen':'Upload & publish','Schnell-Publisher':'Quick publisher','Mediathek':'Media library','Kreativstudio · Bilder → Video':'Creative studio · Images → video','Bildstudio · Design & Vorlagen':'Image studio · Design & templates','Videostudio · Clips gestalten':'Video studio · Edit clips','Deine Mediathek':'Your media library','Plattformen & Konten':'Platforms & accounts','Tarot-Serienplanung':'Tarot series scheduling',
 'Sprache / Language':'Sprache / Language','Einige Arbeitsbereiche und dynamische Meldungen sind noch auf Deutsch.':'Some workspace features and dynamic messages are still in German.'
 };
 const mediaPairs=window.tsMediaLanguage||{};
 const mediaNodes=new WeakMap();
 const mediaSpecs=new WeakMap();
 function applyMedia(){
  for(const el of document.querySelectorAll("[data-ts-l10n]")){
   const raw=el.dataset.tsL10n;let cached=mediaSpecs.get(el);if(!cached||cached.raw!==raw){cached={raw,spec:JSON.parse(raw)};mediaSpecs.set(el,cached);}const spec=cached.spec;
   for(const node of el.childNodes){if(node.nodeType!==3)continue;const current=node.nodeValue.trim();const prior=mediaNodes.get(node);const de=prior && (current===prior || current===mediaPairs[prior])?prior:spec.text.includes(current)?current:null;if(!de||!Object.hasOwn(mediaPairs,de))continue;mediaNodes.set(node,de);const next=language==="en"?mediaPairs[de]:de;if(next!==current)node.nodeValue=node.nodeValue.replace(current,next);}
   for(const [attr,de] of Object.entries(spec.attrs)){if(!Object.hasOwn(mediaPairs,de))continue;const current=el.getAttribute(attr);if(current!==de&&current!==mediaPairs[de])continue;const next=language==="en"?mediaPairs[de]:de;if(current!==next)el.setAttribute(attr,next);}
  }
 }
 const reverse = Object.fromEntries(Object.entries(pairs).map(([de,en])=>[en,de]));
 const translate=(value,lang)=>{ const core=value.trim(); const dict=lang==='en'?pairs:reverse; return Object.hasOwn(dict,core)?value.replace(core,dict[core]):value; };
 let language='de';
 const explicit=new URLSearchParams(location.search).get('lang');
 if(explicit==='en'||explicit==='de') language=explicit;
 else try { language=localStorage.getItem('timesave_language')==='en'?'en':'de'; } catch {}
 const roots=()=>['#loginScreen','#v182Navigation','#v182MenuToggle','#v182MenuBackdrop','#pageTitle','#tsWorkspaceToggle','#tsWorkspaceActions','#tsLanguageNotice'].flatMap(s=>Array.from(document.querySelectorAll(s)));
 function apply(){
  document.documentElement.lang=language;
  applyMedia();
  for(const a of document.querySelectorAll('a[href^="/legal/"],a[href^="/contact"],a[href^="/impressum"]')){const u=new URL(a.getAttribute("href"),location.origin);if(u.origin!==location.origin||!(/^\/legal\//.test(u.pathname)||["/contact","/impressum"].includes(u.pathname)))continue;if(language==="en")u.searchParams.set("lang","en");else u.searchParams.delete("lang");const next=u.pathname+u.search+u.hash;if(a.getAttribute("href")!==next)a.setAttribute("href",next);}
  // Mark untranslated workspace content accurately during this staged rollout.
  for(const pane of document.querySelectorAll('#appShell .pane')) pane.lang='de';
  for(const root of roots()){
   const walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT); let n;
   while((n=walker.nextNode())){if(n.parentElement.closest('script,style,textarea,select'))continue;const next=translate(n.nodeValue,language);if(next!==n.nodeValue)n.nodeValue=next;}
   for(const el of [root,...root.querySelectorAll('[placeholder],[title],[aria-label]')]) for(const attr of ['placeholder','title','aria-label']) if(el.hasAttribute(attr)){const value=el.getAttribute(attr);const next=translate(value,language);if(next!==value)el.setAttribute(attr,next);}
  }
  for(const select of document.querySelectorAll('[data-ts-language]')) select.value=language;
  const link=document.querySelector('#loginScreen a[href="/"],#loginScreen a[href="/?lang=en"]'); if(link)link.href=language==='en'?'/?lang=en':'/';
 }
 function setLanguage(next){if(!['de','en'].includes(next))return;language=next;try{localStorage.setItem('timesave_language',next);const url=new URL(location.href);if(url.searchParams.has('lang')){url.searchParams.set('lang',next);history.replaceState(history.state,'',url);}}catch{}apply();document.dispatchEvent(new Event('ts-language-change'));}
 window.tsLanguage={get:()=>language,t:value=>translate(value,language),media:value=>language==="en"&&Object.hasOwn(mediaPairs,value)?mediaPairs[value]:value,set:setLanguage};
 for(const select of document.querySelectorAll('[data-ts-language]'))select.addEventListener('change',()=>setLanguage(select.value));
 apply();
 document.dispatchEvent(new Event('ts-language-change'));
 try{localStorage.setItem('timesave_language',language);}catch{}
 let pending=false;
 const observer=new MutationObserver(()=>{if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;apply();});});
 for(const root of roots())observer.observe(root,{childList:true,subtree:true,characterData:true,attributes:true,attributeFilter:['placeholder','title','aria-label']});
})();
