/* TimeSave Social V21.1 · Setup course and honest subscription preview */
(function () {
  'use strict';
  const euro = n => new Intl.NumberFormat('de-DE', {style:'currency', currency:'EUR'}).format(n);
  const $o = (id) => document.getElementById(id);
  const dialog = () => $o('v211WelcomeDialog');
  let cachedStatus = null;
  let requestSeq = 0;
  let dismissedInSession = false;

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
    if (badge) badge.textContent = status.completed ? '✓ Eingerichtet' : '◷ Noch offen';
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
            toast('PayPal-Status geprüft. Ob das Testabo aktiv ist, steht in der Mitgliedschaftsanzeige.');
          } catch (e) { toast('Status bitte manuell aktualisieren: ' + e.message, true); }
        } else { toast('PayPal-Checkout abgebrochen.'); }
        for (const key of ['paypal_return','subscription_id','ba_token','token']) url.searchParams.delete(key);
        history.replaceState(null, '', url.pathname + url.search + url.hash);
      }
      if(url.searchParams.has('stripe_return')) { nav('settings'); toast('Stripe-Zahlungsstatus im Abo-Menü prüfen.'); url.searchParams.delete('stripe_return'); url.searchParams.delete('session_id'); history.replaceState(null,'',url.pathname+url.search+url.hash); }
      await loadBilling();
    } catch {}
  }
  async function loadBilling() {
    if (!auth) return;
    const root = $o('v211Plans'); if (!root) return;
    const data = await api('/api/billing/overview');
    const stripe = await api('/api/billing/stripe/pilot-status');
    root.replaceChildren();
    function text(parent, tag, value) { const e=document.createElement(tag); e.textContent=value; parent.append(e); return e; }
    function button(parent,label,action) { const b=text(parent,'button',label); b.type='button'; b.onclick=async()=>{b.disabled=true;try{await action();}catch(e){toast(e.message,true);}finally{b.disabled=false;}}; }
    const post=(route,body={})=>api(route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    const open=async(route,body)=>{const r=await post('/api/billing/stripe/'+route,body);location.assign(r.url);};
    const panel=document.createElement('section'); panel.className='v215-membership v215-wide'; root.append(panel);
    text(panel,'strong','Stripe · Abonnements');
    text(panel,'p',stripe.enabled?'Sandbox-Testbetrieb · kein echtes Geld.':'Stripe-Testcheckout ist noch deaktiviert.');
    text(panel,'p','Berechtigungen: '+(data.entitlements?.label||'Keine Mitgliedschaft'));
    if(stripe.refund_review) text(panel,'p','Rückerstattung erfasst · Zahlungsstatus muss manuell geprüft werden. Keine automatische Auszahlung aus einer Gutschrift.');
    const blocked=data.checkout_blocked;
    for(const plan of data.draft_plans||[]) {
      const card=document.createElement('section'); card.className='v215-membership'; root.append(card);
      text(card,'h3',plan.name); text(card,'strong',euro(plan.monthly_eur)+' / Monat'); text(card,'p',plan.description);
      if(stripe.enabled&&!stripe.reserved&&!blocked) button(card,'Mit Stripe abonnieren',()=>open('checkout',{plan_code:plan.code}));
    }
    if(stripe.enabled&&stripe.reserved) {
      const recovery=document.createElement('div'); panel.append(recovery);
      const message=text(recovery,'p','Ein Stripe-Vorgang ist gespeichert. Du kannst den Zahlungsstatus prüfen.');
      const actions=document.createElement('div'); recovery.append(actions);
      actions.style.cssText='display:flex;flex-wrap:wrap;gap:8px;align-items:center';
      const show=async()=>{
        const r=await post('/api/billing/stripe/reconcile');
        actions.replaceChildren();
        if(r.released){toast('Alter Stripe-Vorgang abgeschlossen. Du kannst erneut buchen.');await loadBilling();return;}
        if(r.status==='open'&&r.payment_status==='unpaid'){
          message.textContent='Deine Zahlung wurde noch nicht abgeschlossen.';
          button(actions,'Zahlung fortsetzen',async()=>{const result=await post('/api/billing/stripe/resume');if(result.url)location.assign(result.url);else await loadBilling();});
          button(actions,'Zahlung abbrechen',async()=>{if(!confirm('Offenen Stripe-Checkout abbrechen? Danach kannst du erneut einen Tarif wählen.'))return;const result=await post('/api/billing/stripe/abort');toast(result.expired?'Checkout beendet.':'Stripe-Status erneut prüfen.');await loadBilling();});
        }else if(r.status==='complete'){
          message.textContent=r.payment_status==='paid'?'Zahlung bestätigt.':'Checkout abgeschlossen. Zahlungsbestätigung steht noch aus.';
          if(stripe.portal_available)button(actions,'Abonnement & Rechnungen verwalten',()=>open('portal',{}));
        }else message.textContent='Zahlungsstatus noch nicht eindeutig. Bitte erneut prüfen.';
      };
      button(recovery,'Stripe-Status prüfen',show);
      try{await show();}catch(e){message.textContent='Stripe-Status konnte nicht geprüft werden. Bitte erneut versuchen.';}
    }
    if(blocked) text(panel,'p','Ein direkter PayPal-Altvorgang muss vor einem neuen Stripe-Abonnement geklärt werden.');
    if(data.subscriptions?.length||data.checkout_guard) {
      const old=document.createElement('details'); old.className='v215-wide'; root.append(old); text(old,'summary','Bestehende PayPal-Testabos (Altbestand)');
      text(old,'p','Keine neuen direkten PayPal-Buchungen. Bestehende Abos werden nicht automatisch übertragen.');
      for(const sub of data.subscriptions||[]) {
        text(old,'p',sub.plan_code+' · '+sub.status+' · '+(sub.current_period_end||'Laufzeit nicht bestätigt'));
        if(data.owner_recovery_allowed && ['CANCELLED_REVIEW','CANCELLED_PAID'].includes(sub.status)) button(old,'Gekündigtes Testabo abschließen',async()=>{if(confirm('Nur die restliche PayPal-Testlaufzeit des Inhabers abschließen? Die Zahlungshistorie bleibt erhalten.')){const r=await post('/api/billing/paypal/finish-owner-migration',{subscription_id:sub.external_subscription_id});toast(r.message);await loadBilling();}});
        if(sub.status==='ACTIVE') button(old,'Alt-Abo kündigen',async()=>{if(confirm('Bestehendes PayPal-Testabo kündigen?')){await post('/api/billing/paypal/cancel',{subscription_id:sub.external_subscription_id});await loadBilling();}});
      }
      button(old,'Altbestand aktualisieren',async()=>{const r=await post('/api/billing/paypal/refresh');await loadBilling();if(r.errors?.length)toast(r.errors.map(e=>e.message).join(' · '),true);else toast('Altbestand aktualisiert.');});
    }
  }
  window.v211OpenOnboarding = async function () {
    if (!auth) return;
    try { await fetchGuide(); } catch (e) { toast('Anleitung kann gerade nicht geladen werden: ' + e.message,true); return; }
    showGuide();
  };
  window.v211ResetOnboarding = async function () {
    if (!auth) return;
    try {
      await json('/api/onboarding/status', { completed: false }, 'PUT');
      dismissedInSession = false;
      await fetchGuide();
      showGuide();
      toast('Begrüßung für dein Konto wieder aktiviert.');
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
      toast('Dein Schnellstart ist abgeschlossen. Du findest die Anleitung jederzeit in Einstellungen.');
    } catch (e) {
      if (error) { error.textContent = 'Speichern fehlgeschlagen: ' + e.message; error.hidden = false; }
    } finally { if (btn) btn.disabled = false; }
  }
  function init() {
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
      dismissedInSession = false;
      closeGuide();
      return oldLogout.apply(this, args);
    };
  }
})();
