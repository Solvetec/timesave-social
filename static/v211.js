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
      await loadBilling();
    } catch {}
  }
  let sdkPromise, checkoutBusy=false, refreshBusy=false, lastRefresh=0;
  async function refreshCheckout(force=false) {
    if (!auth || refreshBusy || (!force && checkoutBusy) || (!force && Date.now()-lastRefresh<15000)) return;
    refreshBusy=true; lastRefresh=Date.now();
    const token=auth;
    try {
      const current=await api('/api/billing/overview');
      if (!current.billing_enabled || (!force && !current.pending_count)) return;
      const result=await api('/api/billing/paypal/refresh',{method:'POST'});
      if(token!==auth) return;
      await loadBilling();
      if(result.errors?.length) toast('PayPal: '+result.errors.map(e=>e.message).join(' | '),true);
      else if(force) toast(result.subscriptions.some(s=>['ACTIVE','CANCELLED_PAID','DOWNGRADE_PAID','DOWNGRADE_CANCELLED'].includes(s.status))?'Testmitgliedschaft aktiv. Zahlungsdetails bei PayPal prüfen.':'PayPal-Status geprüft; noch keine aktive Bestätigung.');
    } catch(e) { if(force) toast(e.message,true); } finally {refreshBusy=false;}
  }
  function getSDK() {
    if(!sdkPromise) sdkPromise=(async()=>{
      const cfg=await api('/api/billing/paypal/sdk-config');
      if(cfg.mode!=='sandbox') throw Error('Nur Sandbox erlaubt.');
      if(!window.paypal?.Buttons) await new Promise((resolve,reject)=>{
        const script=document.createElement('script');
        script.src='https://www.paypal.com/sdk/js?'+new URLSearchParams({'client-id':cfg.client_id,vault:'true',intent:'subscription',currency:'EUR',locale:'de_DE',components:'buttons'});
        script.onload=resolve; script.onerror=()=>{script.remove();reject(Error('PayPal SDK konnte nicht geladen werden.'));}; document.head.append(script);
      });
      if(!window.paypal?.Buttons) throw Error('PayPal Buttons nicht verfügbar.');
      return window.paypal;
    })().catch(e=>{sdkPromise=null;throw e;});
    return sdkPromise;
  }
  function nativeButton(parent,plan) {
    const host=document.createElement('div'); host.style.minWidth='0'; parent.append(host);
    const note=document.createElement('p'); note.setAttribute('role','status'); note.textContent='PayPal wird geladen …'; parent.append(note);
    const token=auth;
    const post=(route,body)=>api('/api/billing/paypal/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    getSDK().then(sdk=>{
      if(!host.isConnected || auth!==token) return;
      const buttons=sdk.Buttons({
        style:{shape:'pill',color:'gold',layout:'vertical',label:'paypal'},
        fundingSource:sdk.FUNDING.PAYPAL,
        createSubscription:async(data,actions)=>{
          if(checkoutBusy || auth!==token) throw Error('Checkout läuft bereits.');
          checkoutBusy=true;
          try {
            const intent=await post('native-start',{plan_code:plan.code});
            const id=await actions.subscription.create({plan_id:intent.plan_id,custom_id:intent.custom_id});
            if(auth!==token) throw Error('Bitte erneut anmelden und Status prüfen.');
            // A newly created subscription may not yet be readable via REST.
            // Keep the reservation and let approval/webhook retry registration.
            try { await post('native-register',{subscription_id:id}); }
            catch(e) { note.textContent='PayPal-Zuordnung steht noch aus: '+id; }
            return id;
          } catch(e) {note.textContent=e.message; throw e;}
        },
        onApprove:async(data)=>{
          try {
            if(auth!==token) return;
            await post('native-register',{subscription_id:data.subscriptionID});
            await refreshCheckout(true);
          } catch(e){toast(e.message,true);} finally{checkoutBusy=false;}
        },
        onCancel:()=>{checkoutBusy=false; if(auth===token) refreshCheckout(true);},
        onError:()=>{checkoutBusy=false; note.textContent='PayPal-Checkout nicht abgeschlossen. Bitte Status prüfen; keinen zweiten Kauf starten.'; if(auth===token) refreshCheckout(true);}
      });
      if(!buttons.isEligible()) throw Error('PayPal-Button ist für diese Umgebung nicht verfügbar.');
      return buttons.render(host).then(()=>{note.textContent='Sandbox · kein echtes Geld';});
    }).catch(e=>{note.textContent=e.message||'PayPal konnte nicht geladen werden.';});
  }
  let ordersSDK;
  function getOrdersSDK(){
    if(!ordersSDK) ordersSDK=(async()=>{
      const cfg=await api('/api/billing/paypal/sdk-config');
      if(cfg.mode!=='sandbox') throw Error('Nur Sandbox erlaubt.');
      if(!window.paypalOrders?.Buttons) await new Promise((resolve,reject)=>{
        const script=document.createElement('script'); script.dataset.namespace='paypalOrders';
        script.src='https://www.paypal.com/sdk/js?'+new URLSearchParams({'client-id':cfg.client_id,intent:'capture',currency:'EUR',locale:'de_DE',components:'buttons'});
        script.onload=resolve; script.onerror=()=>{script.remove();reject(Error('PayPal Zahlungs-SDK nicht verfügbar.'));}; document.head.append(script);
      });
      return window.paypalOrders;
    })().catch(e=>{ordersSDK=null;throw e;});
    return ordersSDK;
  }
  async function instantUpgrade(panel,revision){
    const note=document.createElement('p'); note.setAttribute('role','status'); panel.append(note);
    const token=auth;
    const post=route=>api('/api/billing/paypal/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({change_id:revision.id})});
    try {
      const q=await post('instant-quote');
      if(auth!==token || !panel.isConnected)return;
      if(q.state==='PAID'){note.textContent='Anteiliges Upgrade bezahlt: '+euro(Number(q.amount))+' · '+({pro:'Pro',team:'Business'}[q.effective_plan]||q.effective_plan)+' für die Restlaufzeit bezahlt. Keine weitere Nachzahlung. Berechtigungen im oberen Bereich prüfen.';return;}
      note.textContent='Sofortiges Test-Upgrade: ca. '+euro(Number(q.amount))+' · einmalige Differenz; verbindlicher Betrag im PayPal-Fenster.';
      const check=document.createElement('button');check.type='button';check.className='outline';check.textContent='Nachzahlung prüfen / abschließen';panel.append(check);
      async function finish(){if(auth!==token)return;try{await post('instant-capture');await loadBilling();}catch(e){note.textContent=e.message;}finally{checkoutBusy=false;}}
      check.onclick=finish;
      const host=document.createElement('div');panel.append(host);
      const sdk=await getOrdersSDK();if(auth!==token || !host.isConnected)return;
      const buttons=sdk.Buttons({fundingSource:sdk.FUNDING.PAYPAL,style:{shape:'pill',color:'gold',label:'paypal'},
        onClick:(d,a)=>checkoutBusy?a.reject():a.resolve(),
        createOrder:async()=>{if(auth!==token || checkoutBusy)throw Error('Zahlung läuft bereits.');checkoutBusy=true;try{return (await post('instant-order')).order_id;}catch(e){checkoutBusy=false;throw e;}},
        onApprove:finish,onCancel:()=>{checkoutBusy=false;note.textContent='Nicht abgeschlossen. Bestehende Zahlung prüfen; kein zweiter Auftrag.';},onError:e=>{checkoutBusy=false;note.textContent=e.message||'PayPal-Zahlung nicht abgeschlossen.';}
      });
      if(buttons.isEligible())await buttons.render(host);
    }catch(e){note.textContent='Sofortiges Upgrade: '+e.message;}
  }
  async function regularRefund(panel,revision){
    const token=auth;
    const note=document.createElement('p'); note.setAttribute('role','status'); panel.append(note);
    const post=route=>api('/api/billing/paypal/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({change_id:revision.id})});
    try{
      const q=await post('regular-refund-quote');
      if(auth!==token||!panel.isConnected)return;
      if(q.state==='COMPLETED'){note.textContent='Monatserstattung bestätigt: '+euro(Number(q.amount));return;}
      if(q.state==='DISPUTED'){note.textContent='Erstattung muss im Verkäuferkonto geprüft werden. Keine weitere Auszahlung.';return;}
      const target=({starter:'Starter',pro:'Pro',team:'Business'})[q.target_code]||q.target_code;
      note.textContent='Sofortiger Wechsel zu '+target+' · anteilige Rückerstattung bis zu '+euro(Number(q.amount))+' · nur Sandbox. Alternativ bis zur nächsten regulären Abbuchung warten, ohne diese Erstattung auszulösen.';
      const btn=document.createElement('button');btn.type='button';btn.className='outline';btn.textContent=q.state==='NEW'?'Jetzt anteilige Rückerstattung bestätigen':'Rückerstattung prüfen';panel.append(btn);
      btn.onclick=async()=>{
        if(checkoutBusy||auth!==token)return;
        if(q.state==='NEW'&&!confirm('Jetzt zu '+target+' wechseln und bis zu '+euro(Number(q.amount))+' auf die ursprüngliche Monatszahlung erstatten? Der Server prüft den Betrag erneut. Weitere Sofortwechsel erst im nächsten Abrechnungszeitraum.'))return;
        checkoutBusy=true;btn.disabled=true;
        try{const result=await post('regular-refund-execute');if(result.ok){toast('Erstattung bestätigt: '+euro(Number(result.amount)));await loadBilling();}else{note.textContent='Erstattung noch in Prüfung. Keine zweite Auszahlung starten.';}}
        catch(e){note.textContent=e.message;}
        finally{checkoutBusy=false;btn.disabled=false;}
      };
    }catch(e){if(auth===token&&panel.isConnected)note.textContent='Sofortiges Downgrade: '+e.message;}
  }
  async function refundUpgrade(panel,revision){
    const token=auth;
    const post=route=>api('/api/billing/paypal/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({change_id:revision.id})});
    let q;
    try {q=await post('refund-quote');} catch(e){
      if(auth===token && panel.isConnected){const msg=document.createElement('p');msg.textContent='Erstattungsprüfung: '+e.message;panel.append(msg);}
      return;
    }
    if(auth!==token || !panel.isConnected)return;
    if(!q.eligible){await instantUpgrade(panel,revision);return;}
    const section=document.createElement('section'); panel.append(section);
    const note=document.createElement('p'); note.setAttribute('role','status'); section.append(note);
    const label=({starter:'Starter',pro:'Pro',team:'Business'})[q.target_code]||q.target_code;
    note.textContent='Bezahltes Upgrade · zurück zu '+label+' · '+(q.state==='NEW'?'geschätzte Rückerstattung bis zu ': 'Rückerstattung bis zu ')+euro(Number(q.amount))+' · nur Sandbox. Der ursprüngliche monatliche Preis gilt nach PayPal-Bestätigung wieder.';
    if(q.state==='COMPLETED'){note.textContent='Rückerstattung bestätigt: '+euro(Number(q.amount));return;}
    const check=document.createElement('button');check.type='button';check.className='outline';check.textContent=q.ready?'Anteilige Rückerstattung bestätigen / prüfen':'Rückwechselstatus prüfen';section.append(check);
    check.onclick=async()=>{if(checkoutBusy)return;check.disabled=true;checkoutBusy=true;try{
      const status=await post('refund-quote');
      if(!status.ready){note.textContent='PayPal hat den Rückwechsel noch nicht bestätigt. Keine Rückerstattung ausgelöst.';return;}
      if(!confirm('Rückerstattung von maximal '+euro(Number(status.amount))+' bestätigen? Der Betrag wird anhand der verbleibenden Laufzeit nochmals geprüft.'))return;
      const result=await post('refund-execute');
      if(result.ok){toast('Sandbox-Rückerstattung bestätigt: '+euro(Number(result.amount)));await loadBilling();}
      else note.textContent='Rückerstattungsstatus: '+result.state+'. Keine zweite Erstattung starten.';
    }catch(e){note.textContent=e.message;}finally{checkoutBusy=false;check.disabled=false;}};
    if(q.state!=='NEW')return;
    const host=document.createElement('div');section.append(host);
    try{
      const sdk=await getSDK();if(auth!==token||!host.isConnected)return;
      async function finish(){checkoutBusy=false;if(auth===token)await loadBilling();}
      const buttons=sdk.Buttons({fundingSource:sdk.FUNDING.PAYPAL,style:{shape:'pill',color:'gold',label:'paypal'},
        onClick:(d,a)=>checkoutBusy||!confirm('Jetzt zu '+label+' zurückwechseln? Anschließend kann die anteilige Sandbox-Rückerstattung bestätigt werden.')?a.reject():a.resolve(),
        createSubscription:async(d,a)=>{if(checkoutBusy||auth!==token)throw Error('Rückwechsel läuft bereits.');checkoutBusy=true;const r=await post('refund-revise');return a.subscription.revise(r.subscription_id,{plan_id:r.plan_id});},
        onApprove:finish,onCancel:finish,onError:async e=>{checkoutBusy=false;note.textContent=e.message||'Rückwechsel nicht bestätigt. Status prüfen.';}
      });
      if(buttons.isEligible())await buttons.render(host);
    }catch(e){note.textContent=e.message;}
  }
  function nativeRevision(parent,plan,retry=false) {
    const host=document.createElement('div'); parent.append(host);
    const note=document.createElement('p'); note.setAttribute('role','status');
    note.textContent='Tarifwechsel über PayPal · neuer Preis ab nächster Abbuchung · heute keine Zahlung oder Erstattung.'; parent.append(note);
    const token=auth; let attempt=null;
    const post=(route,body)=>api('/api/billing/paypal/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
    async function finish(){
      try { if(auth===token && attempt) await post('revision-native-finish',{subscription_id:attempt.subscription_id,attempt:attempt.attempt}); }
      catch(e){toast(e.message,true);}
      finally {checkoutBusy=false; if(auth===token) await loadBilling();}
    }
    getSDK().then(sdk=>{
      if(!host.isConnected || auth!==token) return;
      const buttons=sdk.Buttons({style:{shape:'pill',color:'gold',layout:'vertical',label:'paypal'},fundingSource:sdk.FUNDING.PAYPAL,
        onClick:(data,actions)=>{if(checkoutBusy || !confirm((retry?'Alle alten PayPal-Fenster schließen. Nur denselben Wechsel erneut bestätigen.\n':'')+'Tarifwechsel zum nächsten Abrechnungstermin bestätigen? Heute keine Nachzahlung oder Erstattung.'))return actions.reject(); return actions.resolve();},
        createSubscription:async(data,actions)=>{
          if(checkoutBusy || auth!==token) throw Error('Tarifwechsel läuft bereits.');
          checkoutBusy=true;
          attempt=await post('revision-native-start',{plan_code:plan.code,retry});
          return actions.subscription.revise(attempt.subscription_id,{plan_id:attempt.plan_id});
        },
        onApprove:finish,onCancel:finish,onError:finish
      });
      if(!buttons.isEligible()) throw Error('PayPal-Tarifwechsel nicht verfügbar.');
      return buttons.render(host);
    }).catch(e=>{note.textContent=e.message;});
  }
  window.addEventListener('focus',()=>refreshCheckout());
  window.addEventListener('pageshow',()=>refreshCheckout());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden) refreshCheckout();});
  async function loadBilling() {
    if (!auth) return;
    const root = $o('v211Plans');
    if (!root) return;
    const data = await api('/api/billing/overview');
    root.replaceChildren();
    const status = document.createElement('p');
    status.textContent = data.billing_enabled ? 'PayPal Sandbox aktiv – kein echtes Geld.' : 'PayPal Sandbox noch nicht eingerichtet.';
    root.append(status);
    const storage = document.createElement('p'); storage.className='hint';
    storage.textContent = data.storage_persistent ? 'Datenbank: '+data.storage_backend.toUpperCase()+' · dauerhafte Speicherung konfiguriert.' : 'Achtung: lokale Datenbank kann bei Render-Neustart verloren gehen. Bestehende PayPal-Abos vor erneutem Kauf prüfen.';
    root.append(storage);
    try {
      const stripe=await api('/api/billing/stripe/pilot-status');
      if(stripe.enabled){
        const box=document.createElement('section'); box.className='v215-membership v215-wide';
        const heading=document.createElement('strong'); heading.textContent='Stripe · Inhaber-Sandboxpilot'; box.append(heading);
        const note=document.createElement('p'); note.textContent='Testzahlungen ohne Kundenrechte. Bestehende PayPal-Abos verhindern einen neuen Stripe-Testabschluss.'; box.append(note);
        const button=(label,route,body)=>{const b=document.createElement('button');b.type='button';b.className='outline';b.textContent=label;b.onclick=async()=>{b.disabled=true;try{const r=await api('/api/billing/stripe/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});location.assign(r.url);}catch(e){toast(e.message,true);}finally{b.disabled=false;}};box.append(b);};
        if(!stripe.reserved) for(const [code,label] of [['starter','Starter · 19,99 €'],['pro','Pro · 24,99 €'],['team','Business · 49,99 €']]) button('Stripe-Test: '+label,'checkout',{plan_code:code});
        if(stripe.reserved){const check=document.createElement('button');check.type='button';check.className='outline';check.textContent='Stripe-Status prüfen';check.onclick=async()=>{check.disabled=true;try{const r=await api('/api/billing/stripe/reconcile',{method:'POST'});toast('Stripe: '+r.status+' · '+r.payment_status+(r.released?' · Neuer Test möglich':''));if(r.released) location.reload();}catch(e){toast(e.message,true);}finally{check.disabled=false;}};box.append(check);}
        if(stripe.portal_available) button('Stripe-Kundenportal öffnen','portal',{});
        for(const e of stripe.events){const line=document.createElement('p');line.textContent=e.type+' · '+(e.status||'–');box.append(line);}
        root.append(box);
      }
    } catch(e) { /* PayPal remains independent. */ }
    const rights = data.entitlements;
    if (rights) {
      const panel = document.createElement('section'); panel.className='v215-membership v215-wide';
      const title=document.createElement('strong'); title.textContent='Berechtigungen · '+rights.label; panel.append(title);
      const detail=document.createElement('p'); detail.textContent=rights.enforced?'Sandbox-Rechteprüfung aktiv.':'Vorschau · Sandbox-Rechteprüfung noch deaktiviert.'; panel.append(detail);
      for(const [key,label] of [['core','Beiträge, Planung und Basis-Medienbearbeitung'],['advanced_video','Erweiterte Videobearbeitung']]) {
        const line=document.createElement('p'); line.textContent=(rights.features.includes(key)?'✓ ':'🔒 ')+label; panel.append(line);
      }
      const future=document.createElement('p'); future.textContent='Business-Mitarbeiterverwaltung und erweiterte Statistiken folgen.'; panel.append(future); root.append(panel);
    }
    if (data.owner_recovery_allowed) {
      const recovery=document.createElement('button'); recovery.type='button'; recovery.className='outline'; recovery.textContent='Eigenes aktives Testabo wieder zuordnen';
      recovery.onclick=async()=>{const id=prompt('Nur deine eigene aktive Sandbox-Abo-ID (I-…) aus dem Verkäuferkonto eingeben.'); if(!id) return; if(!confirm('Dieses Testabo gehört wirklich deinem Systeminhaber-Konto?')) return; recovery.disabled=true; try {await api('/api/billing/paypal/recover-owner',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({subscription_id:id.trim()})}); await loadBilling();} catch(e){toast(e.message,true);} finally{recovery.disabled=false;}};
      root.append(recovery);
    }
    for (const issue of data.setup_issues || []) {
      const line = document.createElement('p');
      line.className = 'hint'; line.textContent = issue; root.append(line);
    }
    const sub = data.membership;
    let revision=null, revisionAvailable=false;
    if(data.billing_enabled && data.revision_allowed && data.storage_backend==='postgres') {
      const labels={starter:'Starter',pro:'Pro',team:'Business'};
      try {
        const history=await api('/api/billing/paypal/revisions');
        revisionAvailable=true;
        revision=(history.changes||[]).find(x=>x.subscription_id===sub?.external_subscription_id && ['REQUESTED','AWAITING','UNCERTAIN','CONFIRMED'].includes(x.state));
        if(revision){
          const panel=document.createElement('section'); panel.className='v215-membership v215-wide';
          const title=document.createElement('strong'); title.textContent='Tarifwechsel: '+labels[revision.old_code]+' → '+labels[revision.new_code]; panel.append(title);
          const note=document.createElement('p'); note.textContent=(revision.state==='CONFIRMED'?'PayPal meldet den neuen Tarif. Nachzahlung oder Rückwechsel unten prüfen.':revision.state==='AWAITING'?'Zustimmung bei PayPal steht aus.':'Tarifwechsel muss überprüft werden. Nicht erneut starten.')+' · Frühestens '+new Date(revision.effective_at).toLocaleString('de-DE')+' · Reguläre Folgezahlung.'; panel.append(note);
          const check=document.createElement('button'); check.type='button'; check.className='outline'; check.textContent='Tarifwechselstatus prüfen';
          check.onclick=async()=>{try{await api('/api/billing/paypal/revision-check',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({subscription_id:revision.subscription_id})});await loadBilling();}catch(e){toast(e.message,true);}};
          panel.append(check);
          if(revision.state==='CONFIRMED'){const rank={starter:0,pro:1,team:2};if(rank[revision.new_code]<rank[revision.old_code]){if(data.customer_billing)regularRefund(panel,revision);else{const line=document.createElement('p');line.textContent='Sofortige Monatserstattung ist noch nicht freigegeben. Der reguläre Wechsel bleibt bestehen.';panel.append(line);}}else refundUpgrade(panel,revision);}
          if(['AWAITING','UNCERTAIN'].includes(revision.state)) nativeRevision(panel,{code:revision.new_code},true);
          root.append(panel);
        }
        if(history.changes?.length){const details=document.createElement('details'); details.className='v215-wide'; const summary=document.createElement('summary'); summary.textContent='Tarifwechsel-Verlauf'; details.append(summary); const states={REQUESTED:'Angefordert',AWAITING:'Zustimmung offen',UNCERTAIN:'Prüfung erforderlich',CONFIRMED:'Tarif bei PayPal bestätigt',APPLIED:'Tarif wirksam',REVERSED:'Rückwechsel und Erstattung bestätigt'}; for(const item of history.changes){const line=document.createElement('p'); line.textContent=(labels[item.old_code]||item.old_code)+' → '+(labels[item.new_code]||item.new_code)+' · '+(states[item.state]||item.state)+' · '+new Date(item.created_at).toLocaleString('de-DE'); details.append(line);} root.append(details);}
      } catch(e){const line=document.createElement('p'); line.textContent='Tarifwechsel-Diagnose: '+e.message; root.append(line);}

    }
    try {
      const config = await api('/api/billing/providers');
      const methods = document.createElement('section'); methods.className='v215-membership v215-wide';
      const heading = document.createElement('strong'); heading.textContent='Zahlungsmöglichkeiten'; methods.append(heading);
      for (const provider of config.providers || []) {
        const line = document.createElement('p');
        line.textContent=provider.name+' · '+(provider.implemented ? (data.billing_enabled ? 'Sandbox verfügbar' : 'Sandbox noch nicht eingerichtet') : 'In Vorbereitung – noch nicht verfügbar');
        methods.append(line);
      }
      root.append(methods);
      const journal = await api('/api/billing/history');
      const details=document.createElement('details'); details.className='v215-wide';
      const summary=document.createElement('summary'); summary.textContent='Zahlungsübersicht · eigene Vorgänge (Sandbox)'; details.append(summary);
      const hint=document.createElement('p'); hint.className='hint'; hint.textContent='Letzte lokal erfasste Vorgänge, keine vollständige Kontoabrechnung. PayPal-Ereignisse können dieselbe Zahlung betreffen. Ausstehende Beträge sind keine bestätigten Zahlungen.'; details.append(hint);
      const labels={starter:'Starter',pro:'Pro',team:'Business'};
      const kinds={upgrade_payment:'Nachzahlung',upgrade_refund:'Upgrade-Erstattung',monthly_refund:'Monatserstattung',provider_event:'PayPal-Ereignis'};
      const states={PAID:'Bezahlt',CREATING:'In Erstellung',OPEN:'Zahlung offen',COMPLETED:'Abgeschlossen',REVISING:'Rückwechsel offen',SUBMITTING:'Antwort in Prüfung',PENDING:'Ausstehend',DISPUTED:'Manuelle Prüfung','PAYMENT.SALE.COMPLETED':'Zahlung abgeschlossen','PAYMENT.SALE.REFUNDED':'Erstattung gemeldet','PAYMENT.SALE.REVERSED':'Rückbuchung gemeldet','BILLING.SUBSCRIPTION.PAYMENT.FAILED':'Zahlung fehlgeschlagen'};
      for (const entry of journal.entries || []) {
        const line=document.createElement('p');
        const amount=Number.isSafeInteger(entry.amount_minor)&&entry.currency==='EUR' ? euro(entry.amount_minor/100) : 'Betrag nicht verfügbar';
        const change=entry.old_code&&entry.new_code ? ' · '+(labels[entry.old_code]||entry.old_code)+' → '+(labels[entry.new_code]||entry.new_code) : '';
        const date=new Date(entry.timestamp);
        line.textContent=(kinds[entry.kind]||entry.kind)+change+' · '+(states[entry.state]||entry.state)+' · '+amount+' · '+(Number.isNaN(date.getTime())?'Zeitpunkt unbekannt':date.toLocaleString('de-DE'));
        details.append(line);
      }
      if(!journal.entries?.length){const line=document.createElement('p');line.textContent='Noch keine eigenen Zahlungsvorgänge erfasst.';details.append(line);}
      root.append(details);
    } catch(e) {const line=document.createElement('p');line.textContent='Zahlungsübersicht nicht verfügbar: '+e.message;root.append(line);}
    if (sub) {
      const card = document.createElement('section'); card.className = 'v215-membership';
      const states = {ACTIVE:'Aktiv',APPROVAL_PENDING:'Bestätigung offen',APPROVED:'Bestätigt',SUSPENDED:'Ausgesetzt',CANCELLED:'Gekündigt',CANCELLED_PAID:'Gekündigt · Restlaufzeit aktiv',CANCELLED_REVIEW:'Gekündigt · Zahlung prüfen',REFUND_REVIEW:'Rückerstattung in Prüfung',DOWNGRADE_PAID:'Downgrade bestätigt',DOWNGRADE_CANCELLED:'Gekündigt · Restlaufzeit aktiv',EXPIRED:'Abgelaufen'};
      const heading = document.createElement('strong'); heading.textContent = data.current_plan + ' · ' + (states[sub.status] || sub.status); card.append(heading);
      if (['ACTIVE','CANCELLED_PAID','DOWNGRADE_PAID','DOWNGRADE_CANCELLED'].includes(sub.status)) card.classList.add('v215-active');
      if (sub.current_period_end && ['ACTIVE','CANCELLED_PAID','CANCELLED_REVIEW','DOWNGRADE_PAID','DOWNGRADE_CANCELLED','REFUND_REVIEW'].includes(sub.status)) {
        const date = new Date(sub.current_period_end); const p = document.createElement('p');
        if (!isNaN(date.getTime())) {p.textContent = (['ACTIVE','DOWNGRADE_PAID'].includes(sub.status)?'Nächste Abbuchung laut PayPal: ':['CANCELLED_PAID','DOWNGRADE_CANCELLED'].includes(sub.status)?'Bezahlt bis: ':'Bisheriges Laufzeitende (noch zu prüfen): ') + date.toLocaleString('de-DE'); card.append(p);}
      }
      const note = document.createElement('p'); note.textContent = ['CANCELLED_PAID','DOWNGRADE_CANCELLED'].includes(sub.status)?'Keine reguläre Verlängerung. Der bestätigte Tarif bleibt bis zum Laufzeitende verfügbar. Danach PayPal-Status aktualisieren.':sub.status==='CANCELLED_REVIEW'?'Restlaufzeit nicht bestätigt. Bitte PayPal-Status aktualisieren; keine erneute Buchung auslösen.':sub.status==='DOWNGRADE_PAID'?'Erstattung bestätigt, günstigerer Tarif für die Restlaufzeit freigeschaltet. Weitere Wechsel nach bestätigter regulärer Folgezahlung.':sub.status==='REFUND_REVIEW'?'Zahlungsstatus ungeklärt. Keine erneute Buchung oder Auszahlung starten; Status aktualisieren.':'Sandbox-Mitgliedschaft · kein echtes Geld.'; card.append(note);
      const action = (label, route, confirmText) => {
        const btn = document.createElement('button'); btn.type='button'; btn.className='outline'; btn.textContent=label;
        btn.onclick=async()=>{if(confirmText && !confirm(confirmText)) return; btn.disabled=true; try {
          const result=await api('/api/billing/paypal/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({subscription_id:sub.external_subscription_id})});
          await loadBilling();
        } catch(e){toast(e.message,true);} finally{btn.disabled=false;}}; card.append(btn);
      };
      if(data.billing_enabled && !revision && ['ACTIVE','APPROVED','SUSPENDED','DOWNGRADE_PAID'].includes(sub.status)) action('Testabo kündigen','cancel','Dieses PayPal-Testabo wirklich kündigen?');
      if(data.billing_enabled && sub.status==='APPROVAL_PENDING' && !data.active_count) { action('Offenen Checkout abbrechen','abandon','Offenen Kaufversuch bei PayPal abbrechen? Die Sperre wird nur nach bestätigtem Abbruch aufgehoben.'); }
      root.append(card);
    }
    if(data.active_count>1 || data.pending_count>1 || data.checkout_guard){
      const warning=document.createElement('p'); warning.className='v215-wide'; warning.textContent=data.checkout_guard?'Ein Checkout läuft oder muss manuell geprüft werden. Keine weiteren Käufe möglich.':'Ältere Kaufversuche vorhanden. Bitte im PayPal-Sandbox-Konto prüfen; keine weiteren Käufe starten.'; root.append(warning);
    }
    if(data.billing_enabled && data.checkout_guard) {
      const recover=document.createElement('button'); recover.type='button'; recover.className='outline'; recover.textContent='PayPal-Kauf anhand Abo-ID prüfen';
      recover.onclick=async()=>{const id=prompt('Abo-ID (I-…) aus PayPal eingeben.'); if(!id) return; recover.disabled=true; try {await api('/api/billing/paypal/native-register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({subscription_id:id.trim()})}); await loadBilling();} catch(e){toast(e.message,true);} finally{recover.disabled=false;}}; root.append(recover);
    }
    if (data.billing_enabled && data.subscriptions?.length) {
      const refresh = document.createElement('button'); refresh.type = 'button'; refresh.textContent = 'PayPal-Status aktualisieren';
      refresh.onclick = async () => { refresh.disabled = true; try { const result=await api('/api/billing/paypal/refresh',{method:'POST'}); await loadBilling(); if(result.errors?.length) { const msg=document.createElement('p'); msg.setAttribute('role','status'); msg.textContent=result.errors.map(e=>e.subscription_id+' ('+e.status+'): '+e.message).join(' | '); root.append(msg); } } catch(e) { toast(e.message,true); } finally { refresh.disabled = false; } };
      root.append(refresh);
    }
    if(data.billing_enabled && data.missing_review_allowed) {
      for(const row of (data.subscriptions || []).filter(r=>r.status==='APPROVAL_PENDING')) {
        const review=document.createElement('button'); review.type='button'; review.className='outline'; review.textContent='Fehlenden Test-Kaufversuch prüfen: '+row.external_subscription_id;
        review.onclick=async()=>{if(!confirm('Nur fortfahren, wenn du im richtigen PayPal-Sandbox-Verkäuferkonto geprüft hast, dass dieser Kaufversuch nicht existiert und keine Zahlung oder Mitgliedschaft dazu besteht. Ein 404 allein reicht nicht.')) return; review.disabled=true; try {await api('/api/billing/paypal/review-missing',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({subscription_id:row.external_subscription_id})}); await loadBilling();} catch(e){await loadBilling(); toast(e.message,true);} finally{review.disabled=false;}};
        root.append(review);
        const reset=document.createElement('button'); reset.type='button'; reset.className='outline'; reset.textContent='Offenen Sandbox-Kaufversuch zurücksetzen: '+row.external_subscription_id;
        reset.onclick=async()=>{if(!confirm('Nur Sandbox: Alle alten PayPal-Zahlungsfenster schließen und im richtigen Verkäuferkonto prüfen, dass keine Zahlung erfolgt ist. Falls PayPal keine Kündigung erlaubt, wird der offene Versuch nur lokal archiviert. Den alten Link niemals erneut bestätigen. Fortfahren?')) return; reset.disabled=true; try {const result=await api('/api/billing/paypal/sandbox-reset',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({subscription_id:row.external_subscription_id})}); await loadBilling(); toast(result.message || 'Test-Kaufversuch beendet.');} catch(e){await loadBilling(); toast(e.message,true);} finally{reset.disabled=false;}}; root.append(reset);

      }
    }
    for (const plan of (data.draft_plans || [])) {
      const box = document.createElement('div');
      box.className = 'v211-plan';
      const name = document.createElement('strong');
      name.textContent = plan.name;
      const price = document.createElement('b');
      price.textContent = new Intl.NumberFormat('de-DE',{style:'currency',currency:'EUR'}).format(plan.monthly_eur);
      const unit = document.createElement('small');
      unit.textContent = plan.checkout_ready ? ' / Monat (Sandbox)' : ' / Monat (Vorschau)';
      const p = document.createElement('p');
      p.textContent = plan.description;
      box.append(name,price,unit,p);
      if (plan.checkout_ready) {
        const diagnostic = document.createElement('button'); diagnostic.type = 'button'; diagnostic.textContent = 'PayPal-Verbindung testen'; diagnostic.className = 'outline';
        const resultLine = document.createElement('p'); resultLine.setAttribute('role','status'); resultLine.style.overflowWrap = 'anywhere';
        diagnostic.onclick = async () => { diagnostic.disabled = true; resultLine.textContent = 'Sandbox und Tarif werden geprüft …'; try { const result = await api('/api/billing/paypal/diagnose',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plan_code:plan.code})}); resultLine.textContent = result.message; } catch(e) { resultLine.textContent = e.message; } finally { diagnostic.disabled = false; } };
        if (!data.checkout_blocked) { nativeButton(box,plan); }
        else {const lock=document.createElement('p'); lock.textContent='Neuer Kauf gesperrt: bestehendes oder offenes Testabo.'; box.append(lock);}
        if (!revision && data.active_count === 1 && sub?.status === 'ACTIVE' && sub.plan_code !== plan.code) {
          const change=document.createElement('button'); change.type='button'; change.className='outline'; change.textContent='Tarifwechsel berechnen';
          change.onclick=async()=>{change.disabled=true; resultLine.textContent='Abrechnungsdaten werden geprüft …'; try {
            const r=await api('/api/billing/paypal/switch-preview',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({plan_code:plan.code})});
            const amount=Number(r.estimated_difference_eur);
            resultLine.textContent=r.old_plan+' → '+r.new_plan+' · Geschätzte '+(amount<0?'Rückerstattung: ':'Nachzahlung: ')+euro(Math.abs(amount))+' · Neuer Monatsbetrag: '+euro(Number(r.next_monthly_eur))+' · Nächster Abrechnungstermin: '+new Date(r.next_billing_time).toLocaleString('de-DE')+'. Nur Vorschau: kein Tarifwechsel, keine Zahlung oder Erstattung ausgelöst.';
          } catch(e){resultLine.textContent=e.message;} finally{change.disabled=false;}};
          box.append(change);
          if(revisionAvailable) nativeRevision(box,plan);
        }
        box.append(diagnostic, resultLine);
      } else {
        const note = document.createElement('small'); note.textContent = 'Checkout noch nicht verfügbar'; box.append(note);
      }
      root.appendChild(box);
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
