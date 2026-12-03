(() => {
  'use strict';

  const names = { ngo: 'organization', volunteer: 'volunteer' };
  const required = document.body.dataset.requiredRole || '';
  const allowed = required
    ? [required]
    : String(document.body.dataset.allowedRoles || '').split(',').map(value => value.trim()).filter(Boolean);
  if (!allowed.length) return;

  let token = '';
  let role = '';
  let displayName = '';
  try {
    token = sessionStorage.getItem('fbIdToken') || '';
    role = sessionStorage.getItem('fbUserRole') || '';
    displayName = sessionStorage.getItem('fbDisplayName') || sessionStorage.getItem('fbOrgName') || '';
  } catch (_) {}

  const pageUrl = `${location.pathname}${location.search}${location.hash}`;
  const login = new URL('access.html', location.href);
  if (required) {
    login.searchParams.set('role', required);
    login.searchParams.set('next', pageUrl);
  }

  if (!token || !['ngo', 'volunteer'].includes(role)) {
    const destination = required ? login : new URL('portals.html', location.href);
    if (!required) destination.searchParams.set('next', pageUrl);
    location.replace(destination.href);
    return;
  }

  if (!allowed.includes(role)) {
    try {
      sessionStorage.setItem('fbPortalNotice', `This is the ${required === 'ngo' ? 'organization' : 'volunteer'} workspace. You are signed in as a ${names[role]}; we opened your ${names[role]} workspace instead.`);
    } catch (_) {}
    location.replace(new URL(role === 'ngo' ? 'needs-board.html' : 'volunteer.html', location.href).href);
    return;
  }

  function setupRoleNavigation() {
    const items = role === 'ngo'
    ? [
        ['Home', '../index.html', 'index.html'],
        ['Food requests', 'needs-board.html', 'needs-board.html'],
        ['Donations & matches', 'dashboard.html', 'dashboard.html'],
        ['Live delivery', 'live-tracking.html', 'live-tracking.html'],
        ['Notifications', 'notifications.html', 'notifications.html'],
      ]
    : [
        ['Home', '../index.html', 'index.html'],
        ['My pickups', 'volunteer.html', 'volunteer.html'],
        ['Live delivery', 'live-tracking.html', 'live-tracking.html'],
        ['Notifications', 'notifications.html', 'notifications.html'],
      ];

    const nav = document.getElementById('roleNav');
    const makeLink = ([label, href, page]) => {
      const link = document.createElement('a');
      link.href = href;
      link.textContent = label;
      if (location.pathname.endsWith(`/${page}`)) {
        link.classList.add('active');
        link.setAttribute('aria-current', 'page');
      }
      return link;
    };
    if (nav) {
      nav.replaceChildren(...items.map(([label, href, page]) => {
        const item = document.createElement('li');
        item.append(makeLink([label, href, page]));
        return item;
      }));
    }

    const navbar = document.getElementById('navbar');
    if (navbar && !document.getElementById('roleMenuToggle')) {
    const toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.id = 'roleMenuToggle';
    toggle.className = 'hamburger';
    toggle.setAttribute('aria-label', 'Open role navigation');
    toggle.setAttribute('aria-expanded', 'false');
    toggle.setAttribute('aria-controls', 'roleMobileMenu');
    toggle.innerHTML = '<span></span><span></span><span></span>';
    navbar.append(toggle);

    const menu = document.createElement('div');
    menu.id = 'roleMobileMenu';
    menu.className = 'mobile-menu';
    menu.append(...items.map(makeLink));
    const mobileSignOut = document.createElement('button');
    mobileSignOut.type = 'button';
    mobileSignOut.className = 'btn btn-outline';
    mobileSignOut.textContent = 'Sign out';
    mobileSignOut.addEventListener('click', () => document.getElementById('roleSignOut')?.click());
    menu.append(mobileSignOut);
    navbar.insertAdjacentElement('afterend', menu);

    toggle.addEventListener('click', () => {
      const open = menu.classList.toggle('open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close role navigation' : 'Open role navigation');
    });
    menu.addEventListener('click', event => {
      if (event.target.closest('a')) {
        menu.classList.remove('open');
        toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

    const identity = document.getElementById('roleIdentity');
    if (identity) identity.textContent = `${role === 'ngo' ? 'Organization' : 'Volunteer'}${displayName ? ` · ${displayName}` : ''}`;

    const noticeText = (() => {
    try {
      const value = sessionStorage.getItem('fbPortalNotice') || '';
      sessionStorage.removeItem('fbPortalNotice');
      return value;
    } catch (_) { return ''; }
  })();
    const notice = document.getElementById('portalNotice');
    if (notice && noticeText) {
      notice.textContent = noticeText;
      notice.hidden = false;
    }

    const signOut = document.getElementById('roleSignOut');
    if (signOut) signOut.addEventListener('click', () => {
      try {
        ['fbVolunteerId', 'fbIdToken', 'fbUserRole', 'fbAccountVerified', 'fbDisplayName', 'fbOrgName', 'fbAdminIdToken'].forEach(key => sessionStorage.removeItem(key));
      } catch (_) {}
      location.assign('portals.html');
    });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setupRoleNavigation, { once: true });
  else setupRoleNavigation();
})();
