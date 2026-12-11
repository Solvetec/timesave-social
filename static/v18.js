/* TimeSave Social V18 · Multi-User Auth, Role-Aware Workspace, Invite Management & Theme Switcher */
'use strict';

let v18CurrentUser = null;
let v2203OpenSignup = false;
let v2203AuthBusy = false;
let v2203TabTouched = false;
function v2203SignupMode(open) {
  v2203OpenSignup = open === true;
  const labels = {v2203RegHeading: v2203OpenSignup ? 'Konto erstellen' : 'Einladung einlösen',
    v2203RegTab: v2203OpenSignup ? 'Konto erstellen' : 'Einladung verwenden',
    v2203CodeLabel: v2203OpenSignup ? 'Einladungscode (optional)' : 'Einladungscode',
    v2203RegInfo: v2203OpenSignup ? 'Erstelle dein Konto kostenlos. Starter kostet 19,99 € monatlich; ein Abonnement wird separat abgeschlossen.' : 'Für die Registrierung benötigst du eine Einladung.'};
  for (const [id,label] of Object.entries(labels)) if ($(id)) $(id).textContent=label;
}
function v2203AuthLock(busy) {
  v2203AuthBusy=busy;
  for(const id of ['v18EmailLoginBtn','v18RegBtn','loginButton','v2204RecoveryBtn']) if($(id)) $(id).disabled=busy;
  document.querySelectorAll('.v18-auth-tabs button').forEach(b=>b.disabled=busy);
}
function v2203RegistrationError(code,name,email,password,confirm) {
  if (!v2203OpenSignup && !code) return 'Bitte gib deinen Einladungscode ein.';
  if (!name || name.length>80) return 'Bitte gib einen Namen mit höchstens 80 Zeichen ein.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length>160) return 'Bitte gib eine gültige E-Mail-Adresse ein.';
  if (password.length<8 || password.length>200) return 'Das Passwort muss 8 bis 200 Zeichen lang sein.';
  if (password!==confirm) return 'Die Passwörter stimmen nicht überein.';
  return '';
}

// 1. Dark / Light Studio Theme Toggle
function v18ApplyTheme(theme) {
  const dark = theme === 'dark';
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  const btn = $('v18ThemeToggle');
  if (btn) btn.textContent = dark ? '☀ Hell' : '🌙 Studio';
}

function v18ToggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem('timesave_theme', next); } catch {}
  v18ApplyTheme(next);
}

// 2. Auth Tabs (Email Login / Invite Registration / Admin Key)
function v18AuthTab(tab, automatic=false) {
  if (v2203AuthBusy) return;
  if (!automatic) v2203TabTouched=true;
  const active = ['email', 'register', 'token', 'recover'].includes(tab) ? tab : 'email';
  document.querySelectorAll('.v18-auth-tabs button').forEach(b => {
    const selected = b.dataset.authTab === active;
    b.classList.toggle('selected', selected);
    b.setAttribute('aria-pressed', String(selected));
  });
  if ($('v18AuthEmailPane')) $('v18AuthEmailPane').hidden = active !== 'email';
  if ($('v18AuthRegisterPane')) $('v18AuthRegisterPane').hidden = active !== 'register';
  if ($('v18AuthTokenPane')) $('v18AuthTokenPane').hidden = active !== 'token';
  if ($('v2204RecoveryPane')) $('v2204RecoveryPane').hidden = active !== 'recover';
  if (active !== 'recover') for (const id of ['v2204RecoveryCode','v2204RecoveryPassword','v2204RecoveryConfirm']) if ($(id)) $(id).value='';
  if ($('loginMessage')) $('loginMessage').textContent = '';
}

async function v2204Recover() {
  if (v2203AuthBusy) return;
  const email=($('v2204RecoveryEmail')?.value || '').trim(), code=($('v2204RecoveryCode')?.value || '').trim(), new_password=$('v2204RecoveryPassword')?.value || '';
  if (!email || !code || new_password.length<8 || new_password.length>200 || new_password!==$('v2204RecoveryConfirm')?.value) { $('loginMessage').textContent='Bitte E-Mail, Code und zwei übereinstimmende Passwörter (8–200 Zeichen) eingeben.'; return; }
  v2203AuthLock(true);
  try {
    const resp=await fetch('/api/auth/recover',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,code,new_password,lang:window.tsLanguage?.get()||"de"})});
    const body=await resp.json().catch(()=>({}));
    if (!resp.ok || body.ok!==true) throw new Error(typeof body.detail==='string'?body.detail:'Passwort konnte nicht geändert werden.');
    v2203AuthLock(false); v18AuthTab('email'); $('v18LoginEmail').value=email; $('v18LoginPass').value=''; $('loginMessage').textContent='Passwort geändert. Bitte erneut anmelden.';
  } catch(e) { $('loginMessage').textContent=e.message; } finally { v2203AuthLock(false); }
}

async function v18FinishSession(token) {
  if (auth !== token) v1714ResetRuntime();
  auth = token;
  try { sessionStorage.setItem(V1725_SESSION_KEY, auth); } catch {}
  await v18SyncCurrentUser();
  if ($('loginScreen')) $('loginScreen').hidden = true;
  if ($('appShell')) $('appShell').hidden = false;
  await refresh();
  nav('dashboard');
}

async function v18EmailLogin() {
  if (v2203AuthBusy) return;
  const email = ($('v18LoginEmail')?.value || '').trim();
  const password = $('v18LoginPass')?.value || '';
  const btn = $('v18EmailLoginBtn');
  if (!email || !password) { if ($('loginMessage')) $('loginMessage').textContent = 'Bitte E-Mail und Passwort eingeben.'; return; }
  v2203AuthLock(true);
  if ($('loginMessage')) $('loginMessage').textContent = '';
  try {
    const resp = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password, remember: !!$('v186RememberEmail')?.checked }),
    });
    const body = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(typeof body.detail === 'string' ? body.detail : 'Anmeldung fehlgeschlagen.');
    if ($('v18LoginPass')) $('v18LoginPass').value = '';
    if (typeof body.token !== 'string' || !body.token.trim()) throw new Error('Ungültige Serverantwort. Bitte melde dich erneut an.');
    await v18FinishSession(body.token);
  } catch (e) {
    if ($('loginMessage')) $('loginMessage').textContent = e.message;
  } finally {
    v2203AuthLock(false);
  }
}

async function v18Register() {
  if (v2203AuthBusy) return;
  const invite_code = ($('v18RegCode')?.value || '').trim();
  const display_name = ($('v18RegName')?.value || '').trim();
  const email = ($('v18RegEmail')?.value || '').trim();
  const password = $('v18RegPass')?.value || '';
  const btn = $('v18RegBtn');
  const validation = v2203RegistrationError(invite_code,display_name,email,password,$('v2203RegConfirm')?.value || '');
  if (validation) {
    if ($('loginMessage')) $('loginMessage').textContent = validation;
    return;
  }
  v2203AuthLock(true);
  if ($('loginMessage')) $('loginMessage').textContent = '';
  try {
    const resp = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ invite_code, display_name, email, password,lang:window.tsLanguage?.get()||"de" }),
    });
    const body = await resp.json().catch(() => ({}));
    if (!resp.ok) throw new Error(typeof body.detail === 'string' ? body.detail : 'Registrierung fehlgeschlagen.');
    if ($('v18RegPass')) $('v18RegPass').value = '';
    if ($('v2203RegConfirm')) $('v2203RegConfirm').value = ''; 
    if (typeof body.token !== 'string' || !body.token.trim()) throw new Error('Ungültige Serverantwort. Bitte melde dich erneut an.');
    await v18FinishSession(body.token);
    toast('Willkommen im Studio, ' + (body.user?.display_name || '') + '!');
  } catch (e) {
    if ($('loginMessage')) $('loginMessage').textContent = e.message;
  } finally {
    v2203AuthLock(false);
  }
}

// 3. Sync logged-in user profile & enforce clean role-based UI
async function v18SyncCurrentUser() {
  if (!auth) return null;
  const me = await api('/api/auth/me');
  v18CurrentUser = me;
  if (v2294ReviewSession && v2294ReviewSession !== auth) v2294ResetReview();
  if (me.id !== 'owner' || me.role !== 'admin' || (v2291UsersState && v2291UsersState.token !== auth)) v2291ResetCustomers();
  const isAdmin = me.role === 'admin';
  const isOwner = isAdmin && me.id === 'owner';
  if (!isOwner) $('v195DbStatusCard')?.remove();
  else window.v2213InitDbStatusCard?.();
  const name = me.display_name || 'Benutzer';
  if ($('v18UserAvatar')) $('v18UserAvatar').textContent = name.trim().charAt(0).toUpperCase() || 'U';
  if ($('v18UserName')) $('v18UserName').textContent = name;
  if ($('v18UserEmail')) $('v18UserEmail').textContent = me.email || '';
  if ($('v18UserRole')) $('v18UserRole').textContent = isAdmin ? 'Admin' : 'Mitglied';
  if ($('v18DbBadge')) $('v18DbBadge').textContent = 'Datenbank: ' + String(me.db_backend || 'sqlite').toUpperCase();
  if ($('v18ProfileInfo')) {
    $('v18ProfileInfo').textContent = 'Angemeldet als ' + name + ' (' + me.email + ') · Rolle: ' + (isAdmin ? 'Administrator' : 'Mitglied') + '. Dein Arbeitsbereich (Medien, Entwürfe, Konten, Planung) ist vollständig isoliert.';
  }
  if ($('v18PasswordBox')) $('v18PasswordBox').hidden = me.auth_type !== 'session';
  document.querySelectorAll('.v18-admin-only').forEach(el => { el.hidden = !isOwner; });
  // Hide admin-only Telegram Render-ENV button & Backup/Restore controls for regular members
  const envBtn = document.querySelector('button[onclick="v1722ConnectTelegramEnv()"]');
  if (envBtn?.parentElement) envBtn.parentElement.hidden = !isOwner;
  const backupBtn = document.querySelector('button[onclick="v1723Backup()"]');
  if (backupBtn) backupBtn.hidden = !(me.id === 'owner' && me.auth_type === 'admin_token');
  const restoreBox = document.querySelector('.v1723-restore');
  if (restoreBox) restoreBox.hidden = !(me.id === 'owner' && me.auth_type === 'admin_token');
  if ($('v2206MailCard')) $('v2206MailCard').hidden = !isAdmin || me.id !== 'owner';
  if ($('v2206History')) $('v2206History').replaceChildren();
  if ($('v2206VerifyBox')) {
    $('v2206VerifyBox').hidden = me.auth_type !== 'session';
    $('v2206VerifyStatus').textContent = 'Bestätigungsstatus wird geladen …';
    $('v2206VerifyCode').value = '';
    if (me.auth_type === 'session') v2206Verify('status');
  }
  if ($('v2219DeletionBox')) {
    $('v2219DeletionBox').hidden = me.id === 'owner' || me.auth_type !== 'session';
    $('v2219DeletionBox').open = false;
    $('v2219DeletionPassword').value = '';
    $('v2219DeletionConfirm').value = '';
    $('v2219DeletionStatus').textContent = '';
    $('v2219DeletionForm').hidden = true;
    $('v2229CancelDeletionForm').hidden = true;
    $('v2229CancelPassword').value = '';
    if (!$('v2219DeletionBox').hidden) v2219LoadDeletion(me.id);
  }
  return me;
}

// Wrap login & logout so both ADMIN_TOKEN and session logins stay 100% synced
const v18PrevLogin = login;
login = async function() {
  if (v2203AuthBusy) return;
  const btn = $('loginButton');
  auth = ($('admin')?.value || '').trim();
  if (!auth) { if ($('loginMessage')) $('loginMessage').textContent = 'Bitte Zugangsschlüssel eingeben.'; return; }
  if ($('loginMessage')) $('loginMessage').textContent = '';
  v2203AuthLock(true);
  try {
    await v18SyncCurrentUser();
    if ($('v186RememberAdmin')?.checked && v18CurrentUser?.auth_type === 'admin_token') {
      const result = await api('/api/auth/remember-admin', {method:'POST'});
      auth = result.token;
    }
    else { await api('/api/auth/forget', {method:'POST'}); }
    if ($('admin')) $('admin').value = '';
    try { sessionStorage.setItem(V1725_SESSION_KEY, auth); } catch {}
    if ($('loginScreen')) $('loginScreen').hidden = true;
    if ($('appShell')) $('appShell').hidden = false;
    await refresh();
    nav('dashboard');
  } catch (e) {
    auth = '';
    if ($('loginMessage')) $('loginMessage').textContent = e.message;
  } finally {
    v2203AuthLock(false);
  }
};

const v18PrevLogout = v1725Logout;
v1725Logout = async function() {
  v2291AdminClosing = true;
  v2291ResetCustomers();
  if (typeof v178Close === 'function') v178Close();
  if (auth) {
    try { await fetch('/api/auth/logout', { method: 'POST', headers: { 'X-Admin-Token': auth } }); } catch {}
  }
  v18CurrentUser = null;
  $('v195DbStatusCard')?.remove();
  v2291ResetCustomers();
  try { v18PrevLogout(); } finally { v2291AdminClosing = false; }
};

// Only call /api/config for admins on Settings page so regular members never get 403!
const v18PrevLoadConfig = loadConfig;
loadConfig = async function() {
  if (!v18CurrentUser) {
    try { await v18SyncCurrentUser(); } catch {}
  }
  if (v18CurrentUser?.role !== 'admin' || v18CurrentUser?.id !== 'owner') return;
  await v18PrevLoadConfig();
  await v18LoadUsers();
};

async function v18ChangePassword() {
  const cur = $('v18CurPass')?.value || '';
  const nxt = $('v18NewPass')?.value || '';
  if (!cur || nxt.length < 8) { toast('Bitte aktuelles Passwort und ein neues Passwort (mind. 8 Zeichen) eingeben.', true); return; }
  try {
    const res = await json('/api/auth/password', { current_password: cur, new_password: nxt });
    if ($('v18CurPass')) $('v18CurPass').value = '';
    if ($('v18NewPass')) $('v18NewPass').value = '';
    toast(res.message || 'Passwort geändert.');
  } catch (e) {
    toast(e.message, true);
  }
}

// 4. Admin User & Invite Management
// Owner-only customer view. Keep the existing protected API; never cache customer data on disk.
let v2291UsersState = null, v2291UsersRequest = 0, v2291UsersLimit = 25, v2291AdminClosing = false;
function v2291OwnerSession(token) {
  return !v2291AdminClosing && !!token && auth === token && v18CurrentUser?.id === 'owner' && v18CurrentUser?.role === 'admin';
}
function v2291ResetCustomers() {
  ++v2291UsersRequest;
  v2294ResetReview();
  v2291UsersState = null;
  v2291UsersLimit = 25;
  for (const id of ['v18UserList','v18InviteList','v18InviteResult','v2291CustomerSummary','v2291CustomerCount']) $(id)?.replaceChildren();
  for (const id of ['v2291CustomerSearch','v18OwnerName','v18OwnerEmail','v18OwnerPass','v18NewUserName','v18NewUserEmail','v18NewUserPass','v18InviteNote']) if ($(id)) $(id).value = '';
  if ($('v2291CustomerFilter')) $('v2291CustomerFilter').value = 'all';
  if ($('v18InviteRole')) $('v18InviteRole').value = 'user';
  if ($('v2291CustomerMore')) $('v2291CustomerMore').hidden = true;
  if ($('v18OwnerClaimBox')) $('v18OwnerClaimBox').hidden = true;
}
function v2291Node(tag, text, cls) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (cls) node.className = cls;
  return node;
}
function v2291Date(value) {
  if (!value) return '–';
  const date = new Date(value);
  return Number.isFinite(date.getTime()) ? date.toLocaleString('de-DE') : '–';
}
function v2291ReviewActive(u, now) {
  return u.id !== 'owner' && u.role === 'user' && !!u.active && !u.deletion_requested_at && !u.deletion_prepared_at && Date.parse(u.reviewer_until) > now;
}
function v2291CustomerMatches(u, query, filter, now) {
  if (query && ![u.display_name,u.email].some(v => String(v ?? '').toLocaleLowerCase('de-DE').includes(query))) return false;
  switch (filter) {
    case 'active': return u.id !== 'owner' && !!u.active && !u.deletion_prepared_at;
    case 'blocked': return u.id !== 'owner' && (!u.active || !!u.deletion_prepared_at);
    case 'review': return v2291ReviewActive(u,now);
    case 'deletion': return !!(u.deletion_requested_at || u.deletion_prepared_at);
    default: return true;
  }
}
function v2291Action(label, callback, token, danger=false) {
  const button = v2291Node('button',label,(danger?'danger':'outline')+' tiny');
  button.type = 'button';
  button.addEventListener('click', async () => {
    if (!v2291OwnerSession(token) || button.disabled) return;
    button.disabled = true;
    try { await callback(); }
    catch(e) { if (v2291OwnerSession(token)) toast(e.message,true); }
    finally { button.disabled = false; }
  });
  return button;
}
function v2291CustomerCard(u, token, now) {
  const card = v2291Node('article',undefined,'v18-user-row ts-customer-card');
  const info = v2291Node('div',undefined,'ts-customer-info');
  const heading = v2291Node('strong',u.display_name || 'Ohne Namen');
  const badges = v2291Node('div',undefined,'ts-customer-badges');
  const protectedUser = u.id === 'owner';
  const blocked = !u.active || !!u.deletion_prepared_at;
  badges.append(v2291Node('span',protectedUser?'Inhaber':u.role==='admin'?'Admin':'Mitglied','pill'),
    v2291Node('span',blocked?'Gesperrt':'Konto aktiv',blocked?'pill red':'pill green'));
  if (v2291ReviewActive(u,now)) badges.append(v2291Node('span','Prüfzugang aktiv','pill amber'));
  if (u.deletion_requested_at || u.deletion_prepared_at) badges.append(v2291Node('span',u.deletion_prepared_at?'Löschung vorbereitet':'Löschanfrage','pill red'));
  info.append(heading,badges,v2291Node('small',u.email || 'Keine E-Mail'),
    v2291Node('small','Registriert: '+v2291Date(u.created_at)+' · Letzte Anmeldung: '+v2291Date(u.last_login_at)),
    v2291Node('small',`${u.media_count ?? 0} Medien · ${u.connection_count ?? 0} Konten · ${u.scheduled_count ?? 0} geplant`));
  if (u.deletion_requested_at) info.append(v2291Node('small','Löschanfrage: '+v2291Date(u.deletion_requested_at)));
  if (u.reviewer_until) info.append(v2291Node('small',(v2291ReviewActive(u,now)?'Prüfzugang bis: ':'Prüfzugang nicht aktiv · hinterlegtes Ende: ')+v2291Date(u.reviewer_until)));
  const actions = v2291Node('div',undefined,'row ts-customer-actions');
  const add = (label,fn,danger=false) => actions.append(v2291Action(label,fn,token,danger));
  add('Passwort',()=>v18ResetUserPass(u.id,u.display_name || 'Benutzer'));
  if (!protectedUser && u.active && u.role==='user') add('Einmalcode',()=>v2204IssueRecovery(u.id));
  if (!protectedUser && u.deletion_requested_at) add(u.deletion_prepared_at?'Endgültige Löschung prüfen':'Löschung prüfen',()=>v2220DeletionCheck(u.id));
  if (!protectedUser && u.active && u.role==='user' && !u.deletion_requested_at && !u.deletion_prepared_at) add('Prüfzugang (14 Tage)',()=>v2225ReviewAccess(u.id,false));
  if (!protectedUser && u.reviewer_until) add('Prüfzugang widerrufen',()=>v2225ReviewAccess(u.id,true),true);
  if (!protectedUser && !u.deletion_prepared_at) add(u.active?'Sperren':'Freischalten',()=>{
    if (u.active && !confirm('Konto '+(u.display_name || u.email)+' wirklich sperren? Bestehende Sitzungen werden beendet.')) return;
    return v18ToggleUserActive(u.id,!u.active);
  },!!u.active);
  card.append(info,actions);
  return card;
}
function v2291RenderCustomers() {
  const state=v2291UsersState, list=$('v18UserList');
  if (!state || !list || !v2291OwnerSession(state.token)) return;
  const now=Date.now(), users=state.users, query=($('v2291CustomerSearch')?.value || '').trim().toLocaleLowerCase('de-DE');
  const filter=$('v2291CustomerFilter')?.value || 'all';
  const customers=users.filter(u=>u.id!=='owner');
  const active=customers.filter(u=>u.active && !u.deletion_prepared_at).length;
  const summary=$('v2291CustomerSummary');
  if (summary) summary.replaceChildren(...[['Kundenkonten',customers.length],['Konten aktiv',active],['Gesperrt',customers.length-active],['Aktive Prüfzugänge',customers.filter(u=>v2291ReviewActive(u,now)).length],['Löschanfragen',customers.filter(u=>u.deletion_requested_at || u.deletion_prepared_at).length]].map(([label,count])=>{
    const tile=v2291Node('div',undefined,'ts-customer-stat'); tile.append(v2291Node('strong',String(count)),v2291Node('span',label)); return tile;
  }));
  const matched=users.filter(u=>v2291CustomerMatches(u,query,filter,now));
  const visible=matched.slice(0,v2291UsersLimit);
  list.replaceChildren(...visible.map(u=>v2291CustomerCard(u,state.token,now)));
  if (!visible.length) list.append(v2291Node('p',users.length?'Keine passenden Benutzer.':'Noch keine E-Mail-Benutzer angelegt.','hint'));
  if ($('v2291CustomerCount')) $('v2291CustomerCount').textContent=`${visible.length} von ${matched.length} Treffern · ${users.length} Benutzer insgesamt`;
  if ($('v2291CustomerMore')) $('v2291CustomerMore').hidden=visible.length>=matched.length;
}
function v2291FilterCustomers(reset=false) {
  if (reset) {
    $('v2291CustomerSearch').value=''; $('v2291CustomerFilter').value='all';
  }
  v2291UsersLimit=25; v2291RenderCustomers();
}
function v2291MoreCustomers() { v2291UsersLimit+=25; v2291RenderCustomers(); }
function v2291RenderInvites(invites,token) {
  const list=$('v18InviteList'); if (!list) return;
  const now=Date.now();
  const open=invites.filter(i=>!i.used_by);
  list.replaceChildren(...open.map(inv=>{
    const valid=Date.parse(inv.expires_at)>now;
    const card=v2291Node('div',undefined,'v18-user-row ts-customer-card');
    const info=v2291Node('div',undefined,'ts-customer-info');
    info.append(v2291Node('strong',inv.note || 'Einladung'),v2291Node('code',inv.code),v2291Node('small',`Rolle: ${inv.role==='admin'?'Admin':'Mitglied'} · ${valid?'Gültig bis':'Abgelaufen / ungültig seit'} ${v2291Date(inv.expires_at)}`));
    const actions=v2291Node('div',undefined,'row ts-customer-actions');
    if (valid) actions.append(v2291Action('Link kopieren',()=>v18CopyText((window.timesavePublicOrigin||location.origin)+'/?invite='+encodeURIComponent(inv.code)),token));
    actions.append(v2291Action('Widerrufen',()=>v18RevokeInvite(inv.code),token,true));
    card.append(info,actions); return card;
  }));
  if (!open.length) list.append(v2291Node('p','Keine offenen Einladungen in der geladenen Liste.','hint'));
}
async function v18LoadUsers() {
  const token=auth;
  if (!v2291OwnerSession(token)) return;
  const request=++v2291UsersRequest;
  const current=()=>request===v2291UsersRequest && v2291OwnerSession(token);
  v2291UsersState=null;
  for (const id of ['v18InviteList','v2291CustomerSummary','v2291CustomerCount']) $(id)?.replaceChildren();
  if ($('v18UserList')) $('v18UserList').textContent='Benutzerliste wird geladen …';
  if ($('v2291CustomerMore')) $('v2291CustomerMore').hidden=true;
  if ($('v18OwnerClaimBox')) $('v18OwnerClaimBox').hidden=true;
  try {
    const data=await api('/api/admin/users');
    if (!current()) return;
    v2291UsersState={token,users:Array.isArray(data.users)?data.users:[]};
    if ($('v18OwnerClaimBox')) $('v18OwnerClaimBox').hidden=!!data.owner_claimed;
    v2291RenderCustomers();
    v2291RenderInvites(Array.isArray(data.invites)?data.invites:[],token);
  } catch(e) {
    if (!current()) return;
    v2291UsersState=null;
    if ($('v18UserList')) $('v18UserList').textContent='⚠ '+e.message;
  }
}

async function v18ClaimOwner() {
  const display_name = ($('v18OwnerName')?.value || '').trim();
  const email = ($('v18OwnerEmail')?.value || '').trim();
  const password = $('v18OwnerPass')?.value || '';
  if (!display_name || !email || password.length < 8) { toast('Bitte Name, E-Mail und Passwort (mind. 8 Zeichen) eingeben.', true); return; }
  try {
    await json('/api/admin/users', { display_name, email, password, role: 'admin', claim_owner: true });
    if ($('v18OwnerPass')) $('v18OwnerPass').value = '';
    await v18LoadUsers();
    toast('Dein Admin-E-Mail-Login ist aktiv! Du kannst dich künftig per E-Mail & Passwort anmelden.');
  } catch (e) {
    toast(e.message, true);
  }
}

async function v18CreateUserDirect() {
  const display_name = ($('v18NewUserName')?.value || '').trim();
  const email = ($('v18NewUserEmail')?.value || '').trim();
  const password = $('v18NewUserPass')?.value || '';
  if (!display_name || !email || password.length < 8) { toast('Bitte Name, gültige E-Mail und Startpasswort (mind. 8 Zeichen) eingeben.', true); return; }
  try {
    await json('/api/admin/users', { display_name, email, password, role: 'user' });
    if ($('v18NewUserName')) $('v18NewUserName').value = '';
    if ($('v18NewUserEmail')) $('v18NewUserEmail').value = '';
    if ($('v18NewUserPass')) $('v18NewUserPass').value = '';
    await v18LoadUsers();
    toast('Benutzerkonto angelegt. Starter-Funktionen benötigen eine gültige Freischaltung.');
  } catch (e) {
    toast(e.message, true);
  }
}

async function v18CreateInvite() {
  const token=auth;
  if (!v2291OwnerSession(token)) return;
  const note = ($('v18InviteNote')?.value || '').trim();
  const role = $('v18InviteRole')?.value || 'user';
  try {
    const res = await json('/api/admin/invites', { note, role, days: 7 });
    if (!v2291OwnerSession(token)) return;
    const fullUrl = res.invite_url.startsWith('http') ? res.invite_url : (location.origin + res.invite_url);
    if ($('v18InviteResult')) {
      const box=v2291Node('div',undefined,'v18-invite-link-box');
      box.append(v2291Node('b','Einladungslink bereit:'),document.createElement('br'),v2291Node('code',fullUrl),document.createElement('br'),v2291Action('Link kopieren',()=>v18CopyText(fullUrl),token));
      $('v18InviteResult').replaceChildren(box);
    }
    if ($('v18InviteNote')) $('v18InviteNote').value = '';
    await v18LoadUsers();
    toast('Einladungslink erstellt.');
  } catch (e) {
    toast(e.message, true);
  }
}

async function v18RevokeInvite(code) {
  try {
    await api('/api/admin/invites/' + encodeURIComponent(code), { method: 'DELETE' });
    await v18LoadUsers();
    toast('Einladung widerrufen.');
  } catch (e) { toast(e.message, true); }
}

async function v18ToggleUserActive(uid, active) {
  try {
    await json('/api/admin/users/' + encodeURIComponent(uid), { active }, 'PATCH');
    await v18LoadUsers();
    toast(active ? 'Benutzer wieder freigeschaltet.' : 'Benutzer gesperrt und abgemeldet.');
  } catch (e) { toast(e.message, true); }
}

async function v2204IssueRecovery(uid) {
  if (v18CurrentUser?.id!=='owner' || !confirm('Identität des Kunden geprüft? Ein neuer Code ersetzt den bisherigen. Nur über einen sicheren, verifizierten Kanal weitergeben.')) return;
  try {
    const res=await json('/api/admin/users/'+encodeURIComponent(uid)+'/recovery-code',{});
    if (typeof res.code!=='string' || !res.code) throw new Error('Ungültige Serverantwort.');
    prompt('Einmalcode (30 Minuten gültig). Nur dem verifizierten Kunden mitteilen:',res.code);
  } catch(e) { toast(e.message,true); }
}

async function v18ResetUserPass(uid, name) {
  const pw = prompt('Neues Passwort für ' + name + ' (mindestens 8 Zeichen):');
  if (!pw) return;
  if (pw.length < 8) { toast('Passwort muss mindestens 8 Zeichen haben.', true); return; }
  try {
    await json('/api/admin/users/' + encodeURIComponent(uid), { password: pw }, 'PATCH');
    toast('Neues Passwort für ' + name + ' gespeichert.');
  } catch (e) { toast(e.message, true); }
}

async function v18CopyText(text) {
  try { await navigator.clipboard.writeText(text); toast('Link in die Zwischenablage kopiert.'); }
  catch { prompt('Link kopieren:', text); }
}

// 5. Initialize Theme + Check ?invite=CODE URL param + Smart Default Login Tab
window.addEventListener('DOMContentLoaded', async () => {
  try {
    const savedTheme = localStorage.getItem('timesave_theme') || 'light';
    v18ApplyTheme(savedTheme);
  } catch {}

  const params = new URLSearchParams(location.search);
  const invite = params.get('invite');
  if (invite) {
    if ($('v18RegCode')) $('v18RegCode').value = invite.trim().toUpperCase();
    v18AuthTab('register');
  }
  try {
    const r = await fetch('/api/branding');
    if (r.ok) {
      const b = await r.json();
      window.timesavePublicOrigin = b.public_origin || '';
      v2203SignupMode(b.open_signup);
      if (!invite && !auth && !v2203AuthBusy && !v2203TabTouched && !$('v18LoginEmail')?.value && !$('v18LoginPass')?.value) v18AuthTab(b.has_users ? 'email' : 'token',true);
    }
  } catch {}
});

async function v2205RequestMail() {
  const button = $('v2205MailRequest');
  if (button.disabled || v2203AuthBusy) return;
  button.disabled = true;
  try {
    const email = $('v2204RecoveryEmail').value.trim();
    const response = await fetch('/api/auth/recovery-email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,lang:window.tsLanguage?.get()||"de"})});
    const data = await response.json();
    $('loginMessage').textContent = response.ok ? data.message : 'Bitte überprüfe deine E-Mail-Adresse oder versuche es später erneut.';
  } catch { $('loginMessage').textContent = 'Verbindung fehlgeschlagen. Bitte später erneut versuchen.'; }
  finally { button.disabled = false; }
}
let v2205AdminBusy = false;
async function v2205MailAdmin(test) {
  if (v2205AdminBusy) return;
  v2205AdminBusy = true;
  const status = $('v2205MailStatus');
  status.textContent = 'Prüfung läuft …';
  try {
    const data = test ? await json('/api/admin/mail/test',{email:$('v2205TestEmail').value.trim()}) : await api('/api/admin/mail');
    status.textContent = test ? ({accepted:'Vom Versanddienst angenommen (keine Zustellbestätigung).',disabled:'Versand deaktiviert oder nicht konfiguriert.',failed:'Versand fehlgeschlagen.',invalid:'Ungültige Adresse.'}[data.status] || 'Unbekannter Status') : Object.entries(data.events).map(([k,v])=>({welcome:'Willkommen',password_changed:'Passwortänderung',recovery:'Wiederherstellung',verify:'E-Mail-Bestätigung',test:'Test'}[k]+': '+(v?'aktiv':'inaktiv'))).join(' · ');
  } catch { status.textContent = 'Prüfung fehlgeschlagen oder keine Inhaberberechtigung.'; }
  finally { v2205AdminBusy = false; }
}

let v2206Busy = false;
async function v2206Verify(action) {
  if (v2206Busy) return;
  v2206Busy = true;
  const out = $('v2206VerifyStatus');
  const box = $('v2206VerifyBox');
  const session = auth;
  box.querySelectorAll('button').forEach(b=>b.disabled=true);
  try {
    const base='/api/auth/email-verification';
    const data=action==='status' ? await api(base) : await json(base+'/'+action,action==='confirm'?{code:$('v2206VerifyCode').value.trim()}:{});
    if (auth !== session) return;
    if (data.verified || data.status==='verified') { out.textContent='E-Mail-Adresse bestätigt ✓'; $('v2206VerifyCode').value=''; }
    else if(action==='status') out.textContent=data.sending_enabled?'E-Mail-Adresse noch nicht bestätigt.':'E-Mail-Adresse noch nicht bestätigt – Versand nicht verfügbar.';
    else out.textContent=data.status==='accepted'?'Code vom Versanddienst angenommen. Bitte Postfach prüfen.':'Versand nicht bestätigt. Bitte später erneut versuchen.';
  } catch(e) { if(auth===session) out.textContent='Anfrage fehlgeschlagen: '+(e.message||'Bitte später erneut versuchen.'); }
  finally { v2206Busy=false; box.querySelectorAll('button').forEach(b=>b.disabled=false); }
}
async function v2206History() {
  const out=$('v2206History');
  out.textContent='Lade Versandverlauf …';
  const session=auth;
  try {
    const data=await api('/api/admin/mail/history');
    if(auth!==session) return;
    out.replaceChildren();
    const labels={accepted:'Angenommen',failed:'Fehlgeschlagen',disabled:'Deaktiviert',invalid:'Ungültig'};
    const events={welcome:'Willkommen',password_changed:'Passwortänderung',recovery:'Wiederherstellung',verify:'E-Mail-Bestätigung',test:'Test'};
    for(const item of data.items) { const row=document.createElement('p'); row.textContent=new Date(item.created_at).toLocaleString('de-DE')+' · '+(events[item.event]||item.event)+' · '+(labels[item.status]||item.status); out.append(row); }
    if(!data.items.length) out.textContent='Noch keine Versandversuche gespeichert.';
  } catch { if(auth===session) out.textContent='Versandverlauf nicht verfügbar.'; }
}

async function v2219LoadDeletion(uid) {
  try {
    const data = await api('/api/auth/deletion-request');
    if (v18CurrentUser?.id !== uid) return;
    v2219ShowDeletion(data);
  } catch (e) {
    if (v18CurrentUser?.id === uid) $('v2219DeletionStatus').textContent = e.message;
  }
}
function v2219ShowDeletion(data) {
  $('v2219DeletionStatus').textContent = data.requested_at ? 'Löschanfrage eingegangen: ' + new Date(data.requested_at).toLocaleString('de-DE') : 'Keine offene Löschanfrage.';
  $('v2219DeletionForm').hidden = !!data.requested_at;
  $('v2229CancelDeletionForm').hidden = !data.requested_at || !!data.prepared_at;
}
async function v2219RequestDeletion(event) {
  event.preventDefault();
  const uid = v18CurrentUser?.id;
  const form = $('v2219DeletionForm');
  const button = form.querySelector('button');
  if (button.disabled || !uid || uid === 'owner') return;
  button.disabled = true;
  try {
    const data = await json('/api/auth/deletion-request', {password: $('v2219DeletionPassword').value, confirmation: $('v2219DeletionConfirm').value});
    if (v18CurrentUser?.id === uid) v2219ShowDeletion(data);
  } catch (e) {
    if (v18CurrentUser?.id === uid) toast(e.message, true);
  } finally {
    $('v2219DeletionPassword').value = '';
    $('v2219DeletionConfirm').value = '';
    button.disabled = false;
  }
}

async function v2229CancelDeletion(event) {
  event.preventDefault();
  const uid = v18CurrentUser?.id, auth = session;
  const form = $('v2229CancelDeletionForm'), button = form.querySelector('button');
  if (!uid || uid === 'owner' || button.disabled) return;
  button.disabled = true;
  try {
    const data = await json('/api/auth/deletion-cancel', {password: $('v2229CancelPassword').value});
    if (auth === session && v18CurrentUser?.id === uid) { v2219ShowDeletion(data); toast('Löschanfrage zurückgezogen.'); }
  } catch(e) { if (auth === session && v18CurrentUser?.id === uid) toast(e.message,true); }
  finally { $('v2229CancelPassword').value = ''; button.disabled = false; }
}

async function v2220DeletionCheck(uid) {
  try {
    const path = '/api/admin/users/' + encodeURIComponent(uid);
    const d = await api(path + '/deletion-check');
    if (v18CurrentUser?.id !== 'owner') return;
    const c = d.counts;
    const details = `Medien: ${c.media} (Cloud: ${c.cloud_media})\nEntwürfe: ${c.drafts}, Designs: ${c.designs}\nVerbindungen: ${c.connections}\nGeplant: ${c.pending_jobs}, laufend/Bestätigung offen: ${c.inflight_jobs}\nAbonnementdatensätze: ${c.billing_subscriptions}, Stripe-Zugänge: ${c.billing_stripe_access}, Zahlungsereignisse: ${c.billing_payment_events}\nStripe-Pilot: ${c.billing_stripe_pilot}, Checkout-Vorgänge: ${c.billing_native_intents}, Tarifwechsel: ${c.billing_plan_changes}\n\nWeitere Abrechnungsdatensätze: ${c.billing_stripe_events + c.billing_upgrade_orders + c.billing_upgrade_refunds + c.billing_regular_refunds + c.billing_checkout_guard}\nKontoeinstellungen: ${c.user_prefs}, Meta-Sitzungen: ${c.meta_sessions}, OAuth-Vorgänge: ${c.oauth_states}, App-Sitzungen: ${c.user_sessions}\nAbrechnung, externe Berechtigungen und Dateien separat prüfen.`;
    if (d.prepared_at) {
      if (!confirm(details + '\n\nEndgültige lokale Löschung? Vorher externe Berechtigungen, Sicherungen, Abrechnung und laufende Anfragen prüfen. Nur im Einzelinstanzbetrieb nach Abschluss aller Medienaufträge durchführen. Nicht rückgängig zu machen.')) return;
      const confirmation = prompt('ENDGÜLTIG LÖSCHEN eingeben.');
      if (confirmation !== 'ENDGÜLTIG LÖSCHEN') return;
      const result = await json(path + '/deletion-finalize', {confirmation});
      toast(result.message); await v18LoadUsers(); return;
    }
    if (c.inflight_jobs) { alert(details + '\nLaufende Veröffentlichungen zuerst prüfen.'); return; }
    if (!confirm(details + '\n\nKonto sperren, Sitzungen beenden und geplante Beiträge stornieren? Keine endgültige Löschung.')) return;
    const confirmation = prompt('Zur Bestätigung VORBEREITEN eingeben.');
    if (confirmation !== 'VORBEREITEN') return;
    const result = await json(path + '/deletion-prepare', {confirmation});
    toast(result.message);
    await v18LoadUsers();
  } catch (e) { toast(e.message, true); }
}

async function v2225ReviewAccess(uid,revoke) {
  if(v18CurrentUser?.id !== 'owner' || !confirm(revoke ? 'Prüfzugang widerrufen?' : 'Dieses separate Benutzerkonto für 14 Tage kostenlos zur Plattformprüfung freischalten?')) return;
  try {
    const path='/api/admin/users/'+encodeURIComponent(uid)+'/review-access';
    if(revoke) await api(path,{method:'DELETE'}); else await json(path,{days:14});
    await v18LoadUsers(); toast(revoke?'Prüfzugang widerrufen.':'Prüfzugang aktiviert.');
  } catch(e) { toast(e.message,true); }
}

// Production review: manual, owner-only configuration snapshot. No provider calls.
let v2294ReviewGeneration = 0, v2294ReviewSession = null;
function v2294ResetReview() {
  ++v2294ReviewGeneration;
  v2294ReviewSession = null;
  $('v2294ReviewResult')?.replaceChildren();
  if ($('v2294ReviewButton')) $('v2294ReviewButton').disabled = false;
  if ($('v2294ReviewBox')) $('v2294ReviewBox').open = false;
}
async function v2294LoadReview() {
  const session = auth, button = $('v2294ReviewButton'), out = $('v2294ReviewResult');
  if (!button || !out || button.disabled || !v2291OwnerSession(session)) return;
  const generation = ++v2294ReviewGeneration;
  v2294ReviewSession = session;
  const current = () => generation === v2294ReviewGeneration && v2291OwnerSession(session);
  button.disabled = true;
  out.textContent = 'Konfiguration wird geprüft …';
  try {
    const data = await api('/api/admin/production-review');
    if (!current()) return;
    out.replaceChildren();
    const add = text => out.append(v2291Node('p', text, 'hint'));
    add('Website: ' + (data.website_origin || 'Keine gültige HTTPS-Basis konfiguriert'));
    add('Anbieterangaben: ' + (data.missing_operator_fields.length ? 'Fehlt: ' + data.missing_operator_fields.join(', ') : 'Pflichtfelder ausgefüllt (Inhalt nicht geprüft)'));
    add('Gültige befristete Prüfzugänge: ' + data.active_reviewer_grants);
    if (Array.isArray(data.registration_urls) && data.registration_urls.length) {
      const urls = v2291Node('div', undefined, 'v18-subbox');
      urls.append(v2291Node('strong', 'Adressen für Developer-Portale'));
      urls.append(v2291Node('p', 'Aus der konfigurierten Domain erzeugt. Webhooks nur beim tatsächlich verwendeten Zahlungsanbieter eintragen. Medienpräfix separat bei TikTok bestätigen. Keine externe Prüfung.', 'hint'));
      for (const item of data.registration_urls) {
        const label = document.createElement('label');
        label.textContent = item.label;
        const field = document.createElement('input');
        field.type = 'text'; field.readOnly = true; field.value = item.url;
        field.style.width = '100%'; field.addEventListener('focus', () => field.select());
        label.append(field); urls.append(label);
      }
      out.append(urls);
    }
    add(data.tiktok_video_media_configured ? 'TikTok-Video: HTTPS-Medienpräfix passt (externe Verifizierung und Videoabruf nicht geprüft).' : 'TikTok-Video: HTTPS-Medienbasis oder verifiziertes Medienpräfix fehlt bzw. passt nicht.');
    for (const p of data.providers) {
      const row = v2291Node('div', undefined, 'v18-subbox');
      row.append(v2291Node('strong', p.name));
      row.append(v2291Node('p', p.credentials_configured ? 'Zugangsdaten hinterlegt (Gültigkeit nicht geprüft)' : 'Zugangsdaten fehlen oder sind nicht prüfbar', 'hint'));
      row.append(v2291Node('p', p.callback_valid ? 'Callback: ' + p.callback : 'HTTPS-Callback fehlt oder ist ungültig', 'hint'));
      if (p.callback_valid && !p.same_origin) row.append(v2291Node('p', 'Andere Origin als die Website: Registrierung beim Anbieter separat prüfen.', 'hint'));
      row.append(v2291Node('p', 'Externe Freigabe: nicht geprüft', 'hint'));
      out.append(row);
    }
  } catch (e) {
    if (current()) out.textContent = 'Konfiguration konnte nicht geprüft werden. Bitte erneut versuchen.';
  } finally {
    if (current()) button.disabled = false;
  }
}
