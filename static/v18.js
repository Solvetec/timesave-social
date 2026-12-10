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
    const resp=await fetch('/api/auth/recover',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email,code,new_password})});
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
      body: JSON.stringify({ invite_code, display_name, email, password }),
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
  if (typeof v178Close === 'function') v178Close();
  if (auth) {
    try { await fetch('/api/auth/logout', { method: 'POST', headers: { 'X-Admin-Token': auth } }); } catch {}
  }
  v18CurrentUser = null;
  $('v195DbStatusCard')?.remove();
  v18PrevLogout();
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
async function v18LoadUsers() {
  if (v18CurrentUser?.role !== 'admin' || v18CurrentUser?.id !== 'owner') return;
  try {
    const data = await api('/api/admin/users');
    if ($('v18OwnerClaimBox')) $('v18OwnerClaimBox').hidden = !!data.owner_claimed;
    const uList = $('v18UserList');
    if (uList) {
      uList.innerHTML = (data.users || []).map(u => {
        const isProtected = u.id === 'owner' || u.id === v18CurrentUser?.id;
        return `<div class="v18-user-row"><div><strong>${esc(u.display_name)} <span class="pill ${u.role === 'admin' ? 'amber' : ''}">${u.role === 'admin' ? 'Admin' : 'Mitglied'}</span> ${u.active ? '<span class="pill green">Aktiv</span>' : '<span class="pill red">Gesperrt</span>'}</strong>` +
          `<small>${u.deletion_requested_at ? "⚠ Löschanfrage vom " + esc(new Date(u.deletion_requested_at).toLocaleString("de-DE")) + " · " : ""}${esc(u.email)} · ${u.media_count} Medien · ${u.connection_count} Konten · ${u.scheduled_count} geplant</small></div>` +
          `<div class="row"><button type="button" class="outline tiny" onclick="v18ResetUserPass('${esc(u.id)}','${esc(u.display_name)}')">🔑 Passwort</button>` +
          (!isProtected && u.active && u.role==='user' && /^[a-zA-Z0-9_-]+$/.test(u.id) ? `<button type="button" class="outline tiny" onclick="v2204IssueRecovery('${u.id}')">Einmalcode</button>` : '') +
          (!isProtected && u.deletion_requested_at && /^[a-zA-Z0-9_-]+$/.test(u.id) ? `<button type="button" class="outline tiny" onclick="v2220DeletionCheck('${u.id}')">${u.deletion_prepared_at ? 'Löschung vorbereitet' : 'Löschung prüfen'}</button>` : '') +
          (!isProtected && u.active && u.role==='user' && !u.deletion_requested_at && /^[a-zA-Z0-9_-]+$/.test(u.id) ? `<button type="button" class="outline tiny" onclick="v2225ReviewAccess('${u.id}',false)">Prüfzugang (14 Tage)</button>` : '') +
          (u.reviewer_until ? `<button type="button" class="danger tiny" onclick="v2225ReviewAccess('${u.id}',true)">Prüfzugang widerrufen</button><small>Prüfzugang bis ${esc(new Date(u.reviewer_until).toLocaleString('de-DE'))}</small>` : '') +
          (isProtected || u.deletion_prepared_at ? '' : `<button type="button" class="${u.active ? 'danger' : 'outline'} tiny" onclick="v18ToggleUserActive('${esc(u.id)}',${u.active ? 'false' : 'true'})">${u.active ? 'Sperren' : 'Freischalten'}</button>`) +
          `</div></div>`;
      }).join('') || '<p class="hint">Noch keine E-Mail-Benutzer angelegt. Erstelle oben dein eigenes Admin-Login oder lade jemanden ein.</p>';
    }
    const iList = $('v18InviteList');
    if (iList) {
      const openInvites = (data.invites || []).filter(i => !i.used_by);
      iList.innerHTML = openInvites.map(inv => {
        const link = location.origin + '/?invite=' + encodeURIComponent(inv.code);
        return `<div class="v18-user-row"><div><strong><code>${esc(inv.code)}</code> · ${esc(inv.note || 'Einladung')}</strong>` +
          `<small>Rolle: ${inv.role === 'admin' ? 'Admin' : 'Mitglied'} · Gültig bis ${new Date(inv.expires_at).toLocaleDateString('de-DE')}</small></div>` +
          `<div class="row"><button type="button" class="outline tiny" onclick="v18CopyText('${esc(link)}')">📋 Link kopieren</button>` +
          `<button type="button" class="danger tiny" onclick="v18RevokeInvite('${esc(inv.code)}')">Widerrufen</button></div></div>`;
      }).join('') || '<p class="hint">Keine offenen Einladungen.</p>';
    }
  } catch (e) {
    if ($('v18UserList')) $('v18UserList').textContent = '⚠ ' + e.message;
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
    toast('Benutzerkonto angelegt und sofort einsatzbereit.');
  } catch (e) {
    toast(e.message, true);
  }
}

async function v18CreateInvite() {
  const note = ($('v18InviteNote')?.value || '').trim();
  const role = $('v18InviteRole')?.value || 'user';
  try {
    const res = await json('/api/admin/invites', { note, role, days: 7 });
    const fullUrl = res.invite_url.startsWith('http') ? res.invite_url : (location.origin + res.invite_url);
    if ($('v18InviteResult')) {
      $('v18InviteResult').innerHTML = `<div class="v18-invite-link-box"><b>Einladungslink bereit:</b><br><code>${esc(fullUrl)}</code><br><button type="button" class="outline tiny" style="margin-top:6px" onclick="v18CopyText('${esc(fullUrl)}')">📋 Link kopieren</button></div>`;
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
    const response = await fetch('/api/auth/recovery-email',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email})});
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
    if (d.prepared_at || c.inflight_jobs) { alert(details + '\n' + (d.prepared_at ? 'Konto bereits vorbereitet.' : 'Laufende Veröffentlichungen zuerst prüfen.')); return; }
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
