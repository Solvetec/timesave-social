/* TimeSave Social V18.2 — mobile workspace navigation and compact status. */
'use strict';
(() => {
  const mediaQuery = window.matchMedia('(max-width: 860px)');
  const sidebar = document.querySelector('#appShell .sidebar');
  const navigation = $('v182Navigation');
  const toggle = $('v182MenuToggle');
  const backdrop = $('v182MenuBackdrop');
  if (!sidebar || !navigation || !toggle || !backdrop) return;
  const setOpen = (open, restoreFocus = false) => {
    open = Boolean(open && mediaQuery.matches);
    sidebar.classList.toggle('v182-menu-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.innerHTML = open ? '<span aria-hidden="true">✕</span> Menü' : '<span aria-hidden="true">☰</span> Menü';
    backdrop.hidden = !open;
    if (restoreFocus && mediaQuery.matches) toggle.focus();
  };
  toggle.addEventListener('click', () => setOpen(!sidebar.classList.contains('v182-menu-open')));
  backdrop.addEventListener('click', () => setOpen(false, true));
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && sidebar.classList.contains('v182-menu-open')) setOpen(false, true);
  });
  mediaQuery.addEventListener('change', () => setOpen(false));
  // One set of actual controls; compact disclosure on narrow screens only.
  const actions = $('tsWorkspaceActions');
  const actionToggle = $('tsWorkspaceToggle');
  const jumps = document.querySelector('.ts-publish-jumps');
  const syncActions = (open = false) => {
    if (!actions || !actionToggle) return;
    const mobile = mediaQuery.matches;
    actionToggle.hidden = !mobile;
    actions.hidden = mobile && !open;
    actionToggle.setAttribute('aria-expanded', String(mobile && open));
    actionToggle.textContent = mobile && open ? 'Weitere Aktionen ▴' : 'Weitere Aktionen ▾';
    if (jumps) jumps.hidden = !mobile;
  };
  actionToggle?.addEventListener('click', () => syncActions(actions.hidden));
  mediaQuery.addEventListener('change', () => {
    const focusInside = actions?.contains(document.activeElement);
    const toggleFocused = document.activeElement === actionToggle;
    syncActions();
    if (mediaQuery.matches && focusInside) actionToggle?.focus();
    if (!mediaQuery.matches && toggleFocused) actions?.querySelector('button')?.focus();
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && mediaQuery.matches && !actions?.hidden &&
        (actions?.contains(document.activeElement) || document.activeElement === actionToggle)) {
      syncActions(); actionToggle?.focus();
    }
  });
  jumps?.addEventListener('click', e => {
    const trigger = e.target.closest('button[data-ts-jump]');
    if (!trigger || !jumps.contains(trigger)) return;
    const destination = $(trigger.dataset.tsJump);
    destination?.focus({preventScroll:true});
    destination?.scrollIntoView({block:'start', behavior:'instant'});
  });
  syncActions();
  let mobileAccountsVisited = false;
  const previousNav = nav;
  nav = function(id) {
    const wasOpen = sidebar.classList.contains('v182-menu-open');
    const result = previousNav(id);
    if (id === 'accounts' && mediaQuery.matches && !mobileAccountsVisited) {
      mobileAccountsVisited = true;
      if (typeof v1725AccountTab === 'function') v1725AccountTab('overview');
    }
    setOpen(false);
    syncActions();
    const activeId = ['studio','videoStudio','v17Montage'].includes(id) ? 'studio' : id;
    navigation.querySelectorAll('.nav').forEach(b => {
      if (b.dataset.pane === activeId) b.setAttribute('aria-current','page');
      else b.removeAttribute('aria-current');
    });
    if (wasOpen) $('pageTitle')?.focus({preventScroll:true});
    return result;
  };
  for (const [buttonId, containerId] of [['v182NoticeToggle','v1714FreeNotice'], ['v182PublishNoticeToggle',null]]) {
    const warningToggle = $(buttonId);
    warningToggle?.addEventListener('click', () => {
      const container = containerId ? $(containerId) : warningToggle.parentElement;
      const open = container.classList.toggle('v182-notice-open');
      warningToggle.setAttribute('aria-expanded', String(open));
    });
  }
  const previousLogout = v1725Logout;
  v1725Logout = function() { setOpen(false); syncActions(); return previousLogout(); };

  if (navigation && !document.getElementById('v205MenuQuick')) {
    const q = document.createElement('div');
    q.id = 'v205MenuQuick';
    q.className = 'v205-menu-quick';
    q.innerHTML =
      '<button type="button" id="v205QPhoto">📸 Foto aufnehmen</button>' +
      '<button type="button" class="outline" id="v205QVideo">🎬 Video aufnehmen</button>';
    navigation.insertBefore(q, navigation.firstChild);
    document.getElementById('v205QPhoto')?.addEventListener('click', () => {
      setOpen(false);
      if (typeof window.v197OpenCamera === 'function') window.v197OpenCamera('photo');
      else if (typeof nav === 'function') nav('mediaHub');
    });
    document.getElementById('v205QVideo')?.addEventListener('click', () => {
      setOpen(false);
      if (typeof window.v197OpenCamera === 'function') window.v197OpenCamera('video');
      else if (typeof nav === 'function') nav('mediaHub');
    });
  }

  setOpen(false);
})();

function v182OpenTelegramManual() {
  if (typeof v1725AccountTab === 'function') v1725AccountTab('telegram');
  const input = $('telegramToken');
  const details = input?.closest('details');
  if (details) details.open = true;
  input?.focus({preventScroll:true});
  input?.scrollIntoView({behavior:'smooth',block:'center'});
}
