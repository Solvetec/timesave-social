/* TimeSave Social V21.1 · Setup course and honest subscription preview */
(function () {
  'use strict';
  const tr = value => window.tsLanguage?.media(value) ?? value;
  const locale = () => window.tsLanguage?.get()==='en'?'en-GB':'de-DE';
  const euro = n => new Intl.NumberFormat(locale(), {style:'currency', currency:'EUR'}).format(n);
  const $o = (id) => document.getElementById(id);
  const dialog = () => $o('v211WelcomeDialog');
  let cachedStatus = null;
  let requestSeq = 0;
  let dismissedInSession = false;

  let accessSeq = 0, accessForeground = 0;
  let accessToken = null, accessSnapshot = null;
  window.tsHasFeature = feature => !!auth && accessToken === auth && accessSnapshot?.features?.includes(feature) === true;
  window.tsCheckFeature = async feature => {
    const token = auth;
    if (!token) return false;
    try {
      const data = await api('/api/auth/entitlements', {cache:'no-store'});
      if (auth !== token) return false;
      // Do not overwrite a newer poll or login snapshot with this action response.
      return data.enforced === true && data.features?.includes(feature) === true;
    } catch { return false; }
  };
  const restrictedPanes = new Set(['publish','composer','studio','videoStudio','v17Montage','fourTargets','whatsapp','storykit']);
  function syncGate() {
    const allowed = window.tsHasFeature('core');
    document.documentElement.classList.toggle('ts-no-core', !allowed);
    document.documentElement.classList.toggle('ts-no-camera-video', !window.tsHasFeature('camera_video'));
    document.querySelectorAll('.pane').forEach(p => { if(restrictedPanes.has(p.id)) p.inert = !allowed; });
    if (!allowed && restrictedPanes.has(document.querySelector('.pane.active')?.id)) nav('settings');
    window.dispatchEvent(new Event('ts-access-change'));
  }
  // Install after all other navigation wrappers, before user interaction.
  document.addEventListener('DOMContentLoaded', () => {
    const previous = nav;
    nav = function(id) {
      if (restrictedPanes.has(id) && !window.tsHasFeature('core')) {
        toast(tr("Für diese Funktion benötigst du ein aktives Abonnement."), true);
        return previous('settings');
      }
      return previous(id);
    };
    syncGate();
  });
  function accessPresentation(e) {
    if (!e || typeof e.enforced !== 'boolean' || !Array.isArray(e.features)) return ['unknown',tr("Abonnementstatus nicht verfügbar"),tr("Bitte aktualisiere den Status. Der Server prüft deine Berechtigungen weiterhin.")];
    if (!e.enforced) return ['test',tr("Testbetrieb ohne aktive Tarifprüfung"),tr("Die Abonnementbeschränkungen sind serverseitig derzeit deaktiviert.")];
    if (e.plan_code==='reviewer' && e.features.includes('core')) return ['active',tr("Befristeter Prüfzugang"),tr("Kostenloser Prüfzugang, kein bezahltes Abonnement.")];
    if (e.features.includes('core')) return ['active',tr("Zugang aktiv"),e.features.includes('camera_video') ? tr("Deine Funktionen sind freigeschaltet.") : tr("Dein Zugang ist aktiv. Die direkte Videoaufnahme ist derzeit nicht freigeschaltet.")];
    return ['blocked',tr("Kein vollständiger Starter-Zugang"),tr("Für Uploads, Bearbeitung und neue Veröffentlichungen benötigst du ein aktives Abo. Eigene Originaldateien, Kontoverwaltung und Kündigung bleiben erreichbar.")];
  }
  function renderAccess(e) {
    accessToken = auth; accessSnapshot = e; syncGate();
    paintAccess(e);
  }
  function paintAccess(e) {
    const [state,title,message]=accessPresentation(e);
    const box=$o('starterAccessNotice'); if(!box)return;
    $o('starterAccessTitle').textContent=title;
    $o('starterAccessText').textContent=message;
    box.hidden=state==='active' && e?.features?.includes('camera_video');
    box.dataset.accessState=state;
    const label=$o('starterBillingAccessLabel'); if(label)label.textContent=title;
  }
  async function refreshAccess() {
    const token=auth, seq=++accessSeq;
    if(!token || $o('appShell')?.hidden)return;
    renderAccess(null);
    accessForeground++;
    try {
      const data=await api('/api/auth/entitlements',{cache:'no-store'});
      if(auth===token && seq===accessSeq)renderAccess(data);
    } catch { if(auth===token && seq===accessSeq)renderAccess(null); }
    finally { accessForeground--; }
  }
  window.v2200RefreshAccess=refreshAccess;
  // Reconciliation can change the stored entitlement snapshot. Read it again
  // only after the server finishes, never infer access from checkout status.
  async function reconcileAccess(post, current) {
    if (!current()) return null;
    try {
      const result=await post('/api/billing/stripe/reconcile');
      if (!current()) return null;
      await refreshAccess();
      return current() ? result : null;
    } catch (error) {
      if (current()) await refreshAccess();
      if (current()) throw error;
      return null;
    }
  }

  // Background checks read only the local server-side entitlement snapshot.
  let accessPoll = null, lastPollAt = -Infinity, lastPollToken = null;
  async function pollAccess() {
    const token=auth, shell=$o('appShell');
    if (!token || !shell || shell.hidden || document.hidden || navigator.onLine===false || accessForeground) return;
    const now=Date.now();
    if (accessPoll?.token===token || (lastPollToken===token && now-lastPollAt<10000)) return;
    lastPollAt=now; lastPollToken=token;
    const seq=accessSeq, controller=new AbortController();
    const pending={token,controller}; accessPoll=pending;
    const timeout=setTimeout(()=>controller.abort(),15000);
    const current=()=>auth===token && seq===accessSeq && accessPoll===pending && !$o('appShell')?.hidden;
    try {
      const data=await api('/api/auth/entitlements',{signal:controller.signal,cache:'no-store'});
      if(current())renderAccess(data);
    } catch { if(current())renderAccess(null); }
    finally { clearTimeout(timeout); if(accessPoll===pending)accessPoll=null; }
  }
  function resetAccessPoll() {
    const pending=accessPoll; accessPoll=null; lastPollToken=null; lastPollAt=-Infinity;
    pending?.controller.abort();
  }

  function stopVideo() {
    const v = $o('v211Video');
    if (v) v.pause();
  }
  function closeGuide() {
    stopVideo();
    const d = dialog();
    if (!d) return;
    if (d.open) d.close();
  }
  function renderGuide(status) {
    cachedStatus = status;
    const url = status.video_url;
    const video = $o('v211Video');
    const placeholder = $o('v211VideoPlaceholder');
    const download = $o('v211Download');
    const downloadWrap = $o('v211DownloadWrap');
    if (video && placeholder && download && downloadWrap) {
      // A URL supplied by this endpoint is a server-controlled, same-origin asset.
      video.hidden = !url;
      placeholder.hidden = !!url;
      if (url && video.getAttribute('src') !== url) video.setAttribute('src', url);
      if (!url) video.removeAttribute('src');
      downloadWrap.hidden = !url;
      if (url) download.href = url;
      else download.removeAttribute('href');
    }
    const badge = $o('v211GuideStatus');
    if (badge) badge.textContent = status.completed ? tr("✓ Eingerichtet") : tr("◷ Noch offen");
  }
  async function fetchGuide() {
    const status = await api('/api/onboarding/status');
    renderGuide(status);
    return status;
  }
  function showGuide() {
    const d = dialog();
    if (!d || d.open || !$o('appShell') || $o('appShell').hidden) return;
    if (typeof d.showModal === 'function') d.showModal();
    else d.setAttribute('open','');
  }
  async function afterLogin() {
    const thisReq = ++requestSeq;
    const signedInToken = auth;
    if (!signedInToken || $o('appShell')?.hidden) return;
    await refreshAccess();
    if (requestSeq !== thisReq || signedInToken !== auth) return;
    try {
      const status = await fetchGuide();
      if (requestSeq !== thisReq || signedInToken !== auth || $o('appShell')?.hidden) return;
      if (!status.completed && !dismissedInSession) showGuide();
    } catch (e) {
      // Do not block login or publishing when tutorial data is unavailable.
      console.warn('Einrichtungsstatus nicht verfügbar:', e);
    }
    try {
      const url = new URL(location.href);
      const result = url.searchParams.get('paypal_return');
      if (result === 'approved' || result === 'cancelled') {
        nav('settings');
        if (result === 'approved') {
          try {
            await api('/api/billing/paypal/refresh', {method:'POST'});
            toast(tr("PayPal-Status geprüft. Ob das Testabo aktiv ist, steht in der Mitgliedschaftsanzeige."));
          } catch (e) { toast(tr("Status bitte manuell aktualisieren: ") + e.message, true); }
        } else { toast(tr("PayPal-Checkout abgebrochen.")); }
        for (const key of ['paypal_return','subscription_id','ba_token','token']) url.searchParams.delete(key);
        history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
      if(url.searchParams.has('stripe_return')) { if(signedInToken!==auth || requestSeq!==thisReq)return; nav('settings'); toast(tr("Stripe-Status wird geprüft.")); url.searchParams.delete('stripe_return'); url.searchParams.delete('session_id'); history.replaceState(null,'',url.pathname+url.search+url.hash); }
      if(signedInToken===auth && requestSeq===thisReq) await loadBilling();
    } catch {}
  }
  async function loadBilling() {
    accessForeground++;
    try { return await loadBillingInner(); } finally { accessForeground--; }
  }
  async function loadBillingInner() {
    if (!auth) return;
    const root = $o('v211Plans'); if (!root) return;
    const signedIn = auth;
    const seq=++accessSeq;
    const data = await api('/api/billing/overview');
    if(auth !== signedIn || seq !== accessSeq) return;
    renderAccess(data.entitlements);
    const stripe = await api('/api/billing/stripe/pilot-status');
    if(auth !== signedIn || seq !== accessSeq) return;
    root.replaceChildren();
    function text(parent, tag, value) { const e=document.createElement(tag); e.textContent=value; parent.append(e); return e; }
    function button(parent,label,action) { const b=text(parent,'button',label); b.type='button'; b.onclick=async()=>{b.disabled=true;try{await action();}catch(e){toast(e.message,true);}finally{b.disabled=false;}}; }
    const post=(route,body={})=>api(route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const open=async(route,body)=>{if(auth!==signedIn)return;const r=await post('/api/billing/stripe/'+route,body);if(auth===signedIn)location.assign(r.url);};
    const panel=document.createElement('section'); panel.className='v215-membership v215-wide'; root.append(panel);
    text(panel,'strong',tr("Stripe · Abonnements"));
    text(panel,'p',stripe.enabled?tr("Sandbox-Testbetrieb · kein echtes Geld."):tr("Stripe-Testcheckout ist noch deaktiviert."));
    const accessLabel=text(panel,'p',accessPresentation(data.entitlements)[1]);
    accessLabel.id='starterBillingAccessLabel';
    button(panel,tr("Berechtigungen aktualisieren"),loadBilling);
    if(!data.entitlements?.enforced) text(panel,'p',tr("Hinweis: Tarifbeschränkungen sind im Testbetrieb nicht aktiv."));
    if(stripe.refund_review) text(panel,'p',tr("Rückerstattung erfasst · Zahlungsstatus muss manuell geprüft werden. Keine automatische Auszahlung aus einer Gutschrift."));
    const blocked=data.checkout_blocked;
    const cards=new Map();
    const summary=document.createElement('div'); panel.append(summary);
    const date=v=>Number.isFinite(v)&&v>0?new Date(v*1000).toLocaleDateString(locale()):tr("Nicht bestätigt");
    const states={active:tr("Aktiv"),trialing:tr("Testphase"),past_due:tr("Zahlung überfällig"),unpaid:tr("Unbezahlt"),canceled:tr("Gekündigt"),incomplete:tr("Unvollständig"),incomplete_expired:tr("Abgelaufen"),paused:tr("Pausiert"),paid:tr("Bezahlt"),open:tr("Offen"),draft:tr("Entwurf"),void:tr("Storniert"),uncollectible:tr("Uneinbringlich")};
    async function membership(){
      summary.replaceChildren();
      for(const card of cards.values()){card.classList.remove('v215-active');card.querySelector('.stripe-current')?.remove();}
      try{
        const m=await api('/api/billing/stripe/dashboard');
        if(auth!==signedIn||!summary.isConnected||m.pending)return;
        const card=cards.get(m.plan_code);
        if(card){card.classList.add('v215-active');const badge=text(card,'p',tr("✓ Aktuell gebuchter Tarif"));badge.className='stripe-current';}
        text(summary,'p',tr("Gebuchter Tarif: ")+({starter:'Starter',pro:'Pro',team:'Business'}[m.plan_code]||tr("Nicht bestätigt")));
        text(summary,'p',tr("Abonnement: ")+(states[m.status]||tr("Nicht bestätigt"))+tr(" · Letzte Rechnung: ")+(states[m.invoice_status]||tr("Nicht bestätigt")));
        if(Number.isInteger(m.monthly_cents))text(summary,'p',tr("Monatsbetrag: ")+euro(m.monthly_cents/100));
        text(summary,'p',(m.cancel_at_period_end||m.cancel_at?tr("Vertragsende: "):tr("Abrechnungszeitraum endet: "))+date(m.cancel_at||m.period_end));
        if(m.invoices?.length){const history=document.createElement('details');summary.append(history);text(history,'summary',tr("Letzte Rechnungen (bis zu 10)"));for(const i of m.invoices){const row=document.createElement('div');history.append(row);text(row,'p',date(i.created)+' · '+(i.number||tr("Rechnung"))+' · '+(Number.isInteger(i.total)?euro(i.total/100):tr("Betrag unbekannt"))+' · '+(states[i.status]||tr("Status unbekannt"))+(i.total<0?tr(" · Gutschrift, keine automatische Auszahlung"):''));
          for(const [label,url] of [[tr("Rechnung öffnen"),i.hosted_invoice_url],[tr("PDF herunterladen"),i.invoice_pdf]]){
            try{const u=new URL(url);if(u.protocol!=='https:'||!['invoice.stripe.com','pay.stripe.com'].includes(u.host)||u.username||u.password||!/^\/(i|invoice)\//.test(u.pathname))continue;
              const a=text(row,'a',label);a.href=u.href;a.target='_blank';a.rel='noopener noreferrer';a.style.marginInlineEnd='12px';}catch(_){}
          }}}
      }catch(e){if(auth===signedIn)text(summary,'p',tr("Aktuelle Abodetails nicht verfügbar. Bitte Status erneut prüfen."));}
    }
    for(const plan of (data.draft_plans||[]).filter(p=>p.code==='starter')) {
      const card=document.createElement('section'); card.className='v215-membership'; root.append(card);
      cards.set(plan.code,card); text(card,'h3',plan.name); text(card,'strong',euro(plan.monthly_eur)+tr(" / Monat")); text(card,'p',plan.description);
      if(stripe.enabled&&!stripe.reserved&&!blocked) button(card,tr("Mit Stripe abonnieren"),()=>open('checkout',{plan_code:plan.code}));
    }
    if(stripe.enabled&&stripe.reserved) {
      const recovery=document.createElement('div'); panel.append(recovery);
      const message=text(recovery,'p',tr("Ein Stripe-Vorgang ist gespeichert. Du kannst den Zahlungsstatus prüfen."));
      const actions=document.createElement('div'); recovery.append(actions);
      actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:center';
      const show=async()=>{
        const current=()=>auth===signedIn && recovery.isConnected;
        if(!current() || recovery.dataset.checking==='true')return;
        recovery.dataset.checking='true';
        let r;
        try { r=await reconcileAccess(post,current); } finally { delete recovery.dataset.checking; }
        if(!r || !current())return;
        actions.replaceChildren();
        if(r.released){toast(tr("Alter Stripe-Vorgang abgeschlossen. Du kannst erneut buchen."));await loadBilling();return;}
        if(r.status==='open'&&r.payment_status==='unpaid'){
          message.textContent=tr("Deine Zahlung wurde noch nicht abgeschlossen.");
          button(actions,tr("Zahlung fortsetzen"),async()=>{const result=await post('/api/billing/stripe/resume');if(result.url)location.assign(result.url);else await loadBilling();});
          button(actions,tr("Zahlung abbrechen"),async()=>{if(!confirm(tr("Offenen Stripe-Checkout abbrechen? Danach kannst du erneut einen Tarif wählen.")))return;const result=await post('/api/billing/stripe/abort');toast(result.expired?tr("Checkout beendet."):tr("Stripe-Status erneut prüfen."));await loadBilling();});
        }else if(r.status==='complete'){
          message.textContent=r.entitlements_granted?tr("Starter-Zugang serverseitig bestätigt."):tr("Checkout abgeschlossen. Der aktuelle Zugang ergibt sich aus der Berechtigungsprüfung, nicht allein aus dem Checkout.");
          if(stripe.portal_available)button(actions,tr("Abonnement & Rechnungen verwalten"),()=>open('portal',{}));
          else text(actions,'p',tr("Kundenportal noch nicht eingerichtet."));
          await membership();
        }else message.textContent=tr("Zahlungsstatus noch nicht eindeutig. Bitte erneut prüfen.");
      };
      button(recovery,tr("Stripe-Status prüfen"),show);
      try{await show();}catch(e){message.textContent=tr("Stripe-Status konnte nicht geprüft werden. Bitte erneut versuchen.");}
    }
    if(blocked) text(panel,'p',tr("Ein direkter PayPal-Altvorgang muss vor einem neuen Stripe-Abonnement geklärt werden."));
    if(blocked||data.checkout_guard) {
      const old=document.createElement('details'); old.className='v215-wide'; root.append(old); text(old,'summary',tr("Bestehende PayPal-Testabos (Altbestand)"));
      text(old,'p',tr("Keine neuen direkten PayPal-Buchungen. Bestehende Abos werden nicht automatisch übertragen."));
      for(const sub of data.subscriptions||[]) {
        text(old,'p',sub.plan_code+' · '+sub.status+' · '+(sub.current_period_end||tr("Laufzeit nicht bestätigt")));
        if(data.owner_recovery_allowed && ['CANCELLED_REVIEW','CANCELLED_PAID'].includes(sub.status)) button(old,tr("Gekündigtes Testabo abschließen"),async()=>{if(confirm(tr("Nur die restliche PayPal-Testlaufzeit des Inhabers abschließen? Die Zahlungshistorie bleibt erhalten."))){const r=await post('/api/billing/paypal/finish-owner-migration',{subscription_id:sub.external_subscription_id});toast(r.message);await loadBilling();}});
        if(sub.status==='ACTIVE') button(old,tr("Alt-Abo kündigen"),async()=>{if(confirm(tr("Bestehendes PayPal-Testabo kündigen?"))){await post('/api/billing/paypal/cancel',{subscription_id:sub.external_subscription_id});await loadBilling();}});
      }
      button(old,tr("Altbestand aktualisieren"),async()=>{const r=await post('/api/billing/paypal/refresh');await loadBilling();if(r.errors?.length)toast(r.errors.map(e=>e.message).join(' · '),true);else toast(tr("Altbestand aktualisiert."));});
    }
  }
  window.v2201RefreshBilling = async function () {
    const token=auth;
    try { await loadBilling(); } catch(e) {
      if(auth===token) { await refreshAccess(); if(auth===token)toast(tr("Abonnementstatus konnte nicht vollständig geprüft werden. Bitte erneut versuchen."),true); }
    }
  };
  window.v211OpenOnboarding = async function () {
    if (!auth) return;
    try { await fetchGuide(); } catch (e) { toast(tr("Anleitung kann gerade nicht geladen werden: ") + e.message,true); return; }
    showGuide();
  };
  window.v211ResetOnboarding = async function () {
    if (!auth) return;
    try {
      await json('/api/onboarding/status', { completed: false }, 'PUT');
      dismissedInSession = false;
      await fetchGuide();
      showGuide();
      toast(tr("Begrüßung für dein Konto wieder aktiviert."));
    } catch (e) { toast(e.message,true); }
  };
  function postpone() {
    dismissedInSession = true;
    closeGuide();
  }
  async function finish() {
    const error = $o('v211Error');
    const btn = $o('v211Complete');
    if (error) error.hidden = true;
    if (btn) btn.disabled = true;
    try {
      await json('/api/onboarding/status', { completed: true }, 'PUT');
      dismissedInSession = true;
      renderGuide({ ...(cachedStatus || {}), completed: true });
      closeGuide();
      toast(tr("Dein Schnellstart ist abgeschlossen. Du findest die Anleitung jederzeit in Einstellungen."));
    } catch (e) {
      if (error) { error.textContent = tr("Speichern fehlgeschlagen: ") + e.message; error.hidden = false; }
    } finally { if (btn) btn.disabled = false; }
  }
  document.addEventListener('ts-language-change',()=>{
    if (!auth || accessToken!==auth) return;
    paintAccess(accessSnapshot);
    if (cachedStatus) { const badge=$o('v211GuideStatus'); if(badge)badge.textContent=cachedStatus.completed?tr('✓ Eingerichtet'):tr('◷ Noch offen'); }
  });
  function init() {
    setInterval(pollAccess,15000);
    document.addEventListener('visibilitychange',pollAccess);
    window.addEventListener('focus',pollAccess);
    window.addEventListener('online',pollAccess);
    $o('v211Close')?.addEventListener('click', postpone);
    $o('v211Later')?.addEventListener('click', postpone);
    $o('v211Complete')?.addEventListener('click', finish);
    dialog()?.addEventListener('cancel', (e) => { e.preventDefault(); postpone(); });
    dialog()?.addEventListener('close', stopVideo);
    dialog()?.querySelectorAll('[data-v211-go]').forEach(btn => {
      btn.addEventListener('click', () => { closeGuide(); nav(btn.dataset.v211Go); });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();

  // All three authentication paths are supported: email, admin-key and tab resume.
  const oldFinish = window.v18FinishSession;
  if (typeof oldFinish === 'function') {
    window.v18FinishSession = async function (...args) {
      const result = await oldFinish.apply(this, args);
      await afterLogin();
      return result;
    };
  }
  const oldLogin = window.login;
  if (typeof oldLogin === 'function') {
    window.login = async function (...args) {
      const result = await oldLogin.apply(this, args);
      if (auth && !$o('appShell')?.hidden) await afterLogin();
      return result;
    };
  }
  const oldLogout = window.v1725Logout;
  if (typeof oldLogout === 'function') {
    window.v1725Logout = async function (...args) {
      requestSeq++;
      accessSeq++;
      resetAccessPoll();
      accessToken=null; accessSnapshot=null; syncGate();
      if($o('starterAccessNotice'))$o('starterAccessNotice').hidden=true;
      $o('v211Plans')?.replaceChildren();
      dismissedInSession = false;
      cachedStatus = null;
      closeGuide();
      return oldLogout.apply(this, args);
    };
  }
})();
