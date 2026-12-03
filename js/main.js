/* ============================================================
   FoodBridge client scripts
   API-backed records, forms, and live events
   ============================================================ */

'use strict';

// ──────────────────────────────────────
// BACKEND URL (matches server.js)
// ──────────────────────────────────────
const BACKEND = window.location.origin;

// ──────────────────────────────────────
// GLOBAL STATE
// ──────────────────────────────────────
const FB = {
  donations: [],
  ngos: [],
  volunteers: [],
  analytics: {
    totalDonations: 0,
    totalDelivered: 0,
    totalVolunteers: 0,
    co2Saved: 0,
    weeklyData: [],
    days: [],
    forecast: [],
  },
  socket: null,
  mealCount: 0,
};

// ──────────────────────────────────────
// SOCKET.IO CLIENT (real-time)
// ──────────────────────────────────────
function initSocket(verifiedApi = false) {
  if (!verifiedApi) {
    fetch(`${BACKEND}/api/health`, { cache: 'no-store' })
      .then(response => response.json())
      .then(health => {
        if (health.status !== 'ok' || health.apiVersion !== 4) return;
        if (typeof io !== 'undefined') return initSocket(true);
        const script = document.createElement('script');
        script.src = `${BACKEND}/socket.io/socket.io.js`;
        script.onload = () => initSocket(true);
        script.onerror = () => {};
        document.head.appendChild(script);
      })
      .catch(() => {});
    return;
  }
  if (typeof io === 'undefined') return;
  try {
    FB.socket = io(BACKEND, { transports: ['polling', 'websocket'], timeout: 5000, reconnectionAttempts: 3 });
    FB.socket.on('connect', () => FB.socket.emit('user:online', { role: 'guest' }));
    FB.socket.on('connect_error', () => {});
    FB.socket.on('donation:new', data => {
      const quantity = Number(data.quantity ?? data.qty ?? 0);
      showToast('New donation', `${data.donorName || 'A donor'} posted ${data.title || 'food'} (${quantity} ${data.unit || ''})`, 'info', 4000);
      addToActivityFeed('🍱', `${data.donorName || 'A donor'} posted ${data.title || 'food'}`, 'just now');
      liveAnalyticsRefresh?.();
    });
    FB.socket.on('donation:matched', data => {
      const match = data.match || data;
      showToast('Donation matched', match.explanation || 'A verified organization was matched.', 'success', 5000);
      if (match.name) addToActivityFeed('🤖', `${match.name} matched a donation (${match.score}/100)`, 'just now');
    });
    FB.socket.on('task:accepted', data => {
      showToast('Pickup accepted', 'A volunteer accepted a pickup task.', 'info', 4000);
      if (data.volunteer) addToActivityFeed('🚴', `${data.volunteer} accepted a pickup task`, 'just now');
      // The organization task list is private and is reloaded with its own auth token.
      // The public socket event is only a refresh hint; it never carries task details.
      window.refreshOrganizationHandoffs?.();
    });
    FB.socket.on('task:completed', () => {
      liveAnalyticsRefresh?.();
      window.refreshOrganizationHandoffs?.();
    });
    FB.socket.on('donation:expiring', data => showToast('Donation expiring', `${data.title || 'A donation'} expires soon.`, 'warning', 6000));
    FB.socket.on('volunteer:location', data => updateTrackingMap(Number(data.lat), Number(data.lng)));
  } catch (_) {}
}
// UPDATE GLOBAL COUNTER
// ──────────────────────────────────────
function updateGlobalCounter(count) {
  const el = document.getElementById('globalMealCount');
  if (el) {
    el.textContent = count.toLocaleString();
    el.style.color = 'var(--green-400)';
    el.style.transform = 'scale(1.1)';
    el.style.transition = 'transform .3s ease';
    setTimeout(() => { el.style.transform = 'scale(1)'; }, 350);
  }
}

// ──────────────────────────────────────
// ADD TO ACTIVITY FEED
// ──────────────────────────────────────
function addToActivityFeed(icon, text, time) {
  const feed = document.getElementById('activityFeed');
  if (!feed) return;
  const item = document.createElement('div');
  item.className = 'activity-item';
  const avatar = document.createElement('div'); avatar.className = 'activity-avatar'; avatar.textContent = icon;
  const body = document.createElement('div'); body.className = 'activity-text';
  const description = document.createElement('div'); description.textContent = text;
  const timestamp = document.createElement('div'); timestamp.className = 'activity-time'; timestamp.textContent = time || 'just now';
  body.append(description, timestamp); item.append(avatar, body); feed.prepend(item);
  while (feed.children.length > 6) feed.lastElementChild.remove();
}
// NAVIGATION
// ──────────────────────────────────────
function initNav() {
  const navbar = document.querySelector('.navbar');
  const hamburger = document.querySelector('.hamburger');
  const mobileMenu = document.querySelector('.mobile-menu');

  if (navbar) {
    window.addEventListener('scroll', () => {
      navbar.classList.toggle('scrolled', window.scrollY > 20);
    });
  }

  if (hamburger && mobileMenu && !hamburger.getAttribute('onclick')) {
    hamburger.addEventListener('click', (e) => {
      e.stopPropagation();
      mobileMenu.classList.toggle('open');
    });
    document.addEventListener('click', e => {
      if (hamburger && !hamburger.contains(e.target) && mobileMenu && !mobileMenu.contains(e.target)) {
        mobileMenu.classList.remove('open');
      }
    });
  }
}

// Keep the home-page account action consistent with the signed-in session.
function initAccountNavigation() {
  const link = document.getElementById('accountNavLink');
  if (!link) return;

  try {
    const token = sessionStorage.getItem('fbIdToken');
    const role = sessionStorage.getItem('fbUserRole');
    if (!token || !['ngo', 'volunteer'].includes(role)) return;

    link.href = role === 'ngo' ? 'pages/needs-board.html' : 'pages/volunteer.html';
    link.textContent = role === 'ngo' ? 'Organization workspace' : 'Volunteer workspace';
    link.setAttribute('aria-label', `Open ${role === 'ngo' ? 'organization' : 'volunteer'} workspace`);
  } catch (_) {
    // Keep the public sign-in link when browser storage is unavailable.
  }
}

// ──────────────────────────────────────
// TOAST NOTIFICATION SYSTEM
// ──────────────────────────────────────
function showToast(title, msg, type = 'success', duration = 5000) {
  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    document.body.appendChild(container);
  }

  const icons = { success: '✅', warning: '⚠️', error: '❌', info: 'ℹ️' };
  const toast = document.createElement('div');
  toast.className = `toast${type !== 'success' ? ' ' + type : ''}`;
  toast.innerHTML = `
    <div class="toast-icon">${icons[type] || icons.success}</div>
    <div class="toast-body">
      <div class="toast-title">${title}</div>
      <div class="toast-msg">${msg}</div>
    </div>
    <span class="toast-close" onclick="this.parentElement.remove()">✕</span>
  `;
  container.appendChild(toast);

  while (container.children.length > 4) {
    container.removeChild(container.firstChild);
  }

  setTimeout(() => {
    if (toast.parentElement) {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(120%)';
      toast.style.transition = 'all .4s ease';
      setTimeout(() => { if (toast.parentElement) toast.remove(); }, 400);
    }
  }, duration);
}

// ──────────────────────────────────────
// ANIMATED COUNTERS
// ──────────────────────────────────────
function animateCounter(el, target, duration = 2000, suffix = '') {
  const start = performance.now();
  function update(now) {
    const elapsed = now - start;
    const progress = Math.min(elapsed / duration, 1);
    const ease = 1 - Math.pow(1 - progress, 3);
    const current = Math.floor(target * ease);
    el.textContent = current.toLocaleString() + suffix;
    if (progress < 1) requestAnimationFrame(update);
    else el.textContent = target.toLocaleString() + suffix;
  }
  requestAnimationFrame(update);
}

function initCounters() {
  const counters = document.querySelectorAll('[data-count]:not([data-live-metric])');
  if (!counters.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting && !entry.target.dataset.counted) {
        entry.target.dataset.counted = 'true';
        const target = parseInt(entry.target.dataset.count);
        const suffix = entry.target.dataset.suffix || '';
        animateCounter(entry.target, target, 2000, suffix);
      }
    });
  }, { threshold: 0.5 });

  counters.forEach(c => observer.observe(c));
}

// ──────────────────────────────────────
// SCROLL REVEAL ANIMATIONS
// ──────────────────────────────────────
function initScrollReveal() {
  const observer = new IntersectionObserver((entries) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('visible');
      }
    });
  }, { threshold: 0.08, rootMargin: '0px 0px -40px 0px' });

  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
}

// ──────────────────────────────────────
// FOOD IDENTIFICATION FEATURE

// ──────────────────────────────────────
function initFoodScanner() {
  const scanBtn = document.getElementById('scanFoodBtn');
  if (!scanBtn) return;
  // The actual scanner runs on ai-scanner.html and requires a camera frame.
}

// FEATURE 7: VOICE COMMAND DONATION
// ──────────────────────────────────────
// FEATURE 2: LIVE HUNGER HEATMAP
// ──────────────────────────────────────
function initHeatmap() {
  const container = document.getElementById('heatmapContainer');
  if (!container) return;

  container.replaceChildren();
  const mapElement = document.createElement('div');
  mapElement.id = 'platformMap';
  mapElement.setAttribute('aria-label', 'OpenStreetMap showing saved donation and request locations');
  container.appendChild(mapElement);

  const status = document.createElement('p');
  status.className = 'heatmap-status';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.textContent = 'Loading saved locations...';
  container.appendChild(status);

  if (!window.L) {
    status.textContent = 'The map library is unavailable. Saved location data was not loaded.';
    return;
  }

  const map = L.map(mapElement, { scrollWheelZoom: false }).setView([20.5937, 78.9629], 5);
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
  }).addTo(map);

  fetch(`${BACKEND}/api/analytics/heatmap`)
    .then(async response => {
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Map data unavailable.');
      const zones = (result.zones || []).filter(zone => Number.isFinite(Number(zone.lat)) && Number.isFinite(Number(zone.lng)));
      if (!zones.length) {
        status.textContent = 'No saved donations or requests with coordinates yet.';
        return;
      }

      const bounds = [];
      zones.forEach(zone => {
        const point = [Number(zone.lat), Number(zone.lng)];
        const kind = zone.type === 'supply' ? 'Donation' : 'Food request';
        L.circleMarker(point, {
          radius: 8,
          color: zone.type === 'supply' ? '#166534' : '#b91c1c',
          fillColor: zone.type === 'supply' ? '#22c55e' : '#ef4444',
          fillOpacity: 0.9,
          weight: 2,
        }).addTo(map).bindPopup(kind);
        bounds.push(point);
      });
      map.fitBounds(bounds, { padding: [28, 28], maxZoom: 12 });
      status.textContent = `${zones.length} saved location${zones.length === 1 ? '' : 's'} shown. Addresses are not displayed on this map.`;
    })
    .catch(error => {
      status.textContent = error.message || 'Map data unavailable.';
    });
}
// FEATURE 3: DEMAND FORECAST CHART
// ──────────────────────────────────────
function initForecastChart() {
  const chartEl = document.getElementById('forecastChart');
  if (!chartEl) return;
  const container = chartEl.closest('.card-body, .forecast-container') || chartEl.parentElement;
  if (!container) return;
  container.replaceChildren();
  const message = document.createElement('p');
  message.className = 'activity-empty';
  message.textContent = 'Checking donation history…';
  container.appendChild(message);
  fetch(`${BACKEND}/api/analytics/forecast`)
    .then(async response => {
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Forecast unavailable.');
      message.textContent = result.reason || 'The forecasting model is not configured yet.';
    })
    .catch(error => { message.textContent = error.message || 'Forecast unavailable.'; });
}
// FEATURE 9: LIVE VOLUNTEER TRACKING
// ──────────────────────────────────────
let trackingInterval = null;

function initTracking() {
  const map = document.querySelector('.tracking-map');
  if (!map) return;
  const state = document.createElement('p');
  state.className = 'tracking-empty';
  state.textContent = 'A task must be selected before live location can be shown.';
  map.replaceChildren(state);
}

function updateTrackingMap(lat, lng) {
  const map = document.querySelector('.tracking-map');
  if (!map || !Number.isFinite(Number(lat)) || !Number.isFinite(Number(lng))) return;
  map.dataset.latitude = String(lat);
  map.dataset.longitude = String(lng);
  const state = map.querySelector('.tracking-empty');
  if (state) state.textContent = `Last volunteer location: ${Number(lat).toFixed(5)}, ${Number(lng).toFixed(5)}`;
}
// DONOR FORM SUBMISSION — Calls Backend API
// ──────────────────────────────────────
function initDonorForm() {
  const form = document.getElementById('donorForm');
  if (!form) return;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!form.reportValidity()) return;
    if (window.foodBridgePhotoNeedsAnalysis) {
      showToast('Analyze or clear the photo', 'Analyze this photo before posting, or clear it to enter a donation manually.', 'error', 7000);
      document.getElementById('cameraResults')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (window.foodBridgeDonationBlocked) {
      showToast('Donation blocked for inspection', 'The photo did not identify food or flagged possible serving evidence or another visible concern. Inspect the actual food. Do not donate it if it is served, spoiled, contaminated, or unsafe.', 'error', 7000);
      document.getElementById('cameraResults')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    const button = form.querySelector('[type="submit"]');
    const originalText = button?.textContent || 'Post Donation';
    if (button) { button.disabled = true; button.textContent = 'Saving donation…'; }
    const fields = {
      donorName: form.querySelector('input[type="text"]')?.value.trim() || '',
      donorPhone: form.querySelector('input[type="tel"]')?.value.trim() || '',
      donorSmsConsent: document.getElementById('donorSmsConsent')?.checked === true,
      donorConfirmsUntouched: document.getElementById('donorConfirmsUntouched')?.checked === true,
      donorConfirmsInspected: document.getElementById('donorConfirmsInspected')?.checked === true,
      title: document.getElementById('foodTitle')?.value.trim() || '',
      category: document.getElementById('foodCategory')?.value || '',
      quantity: Number(document.getElementById('foodQty')?.value),
      unit: document.getElementById('foodUnit')?.value || 'items',
      availableFrom: new Date(document.getElementById('foodPickupTime')?.value || '').getTime(),
      expiryTime: new Date(document.getElementById('foodExpiry')?.value || '').getTime(),
      location: { address: document.getElementById('foodAddress')?.value.trim() || '', ...(Number.isFinite(Number(document.getElementById('pickupLat')?.value)) && document.getElementById('pickupLat')?.value !== '' ? { lat: Number(document.getElementById('pickupLat').value) } : {}), ...(Number.isFinite(Number(document.getElementById('pickupLng')?.value)) && document.getElementById('pickupLng')?.value !== '' ? { lng: Number(document.getElementById('pickupLng').value) } : {}) },
      description: document.getElementById('foodNotes')?.value.trim() || '',
    };
    if (fields.donorSmsConsent && !/^\+[1-9]\d{7,14}$/.test(fields.donorPhone)) {
      showToast('Add your country code', 'For SMS updates, enter the phone number with + and country code, such as +14155552671.', 'warning', 7000);
      document.getElementById('donorPhone')?.focus();
      if (button) { button.disabled = false; button.textContent = originalText; }
      return;
    }
    try {
      const response = await fetch(`${BACKEND}/api/donations`, {
        method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionStorage.getItem('fbIdToken') || ''}` }, body: JSON.stringify(fields),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'The donation could not be saved.');
      const formContainer = document.getElementById('donorFormContainer');
      const successState = document.getElementById('donorSuccess');
      const resultText = successState?.querySelector('[data-donation-result]');
      if (resultText) resultText.textContent = result.match?.best
        ? `Saved and matched with ${result.match.best.name} (score ${result.match.best.score}/100).`
        : 'Saved. No verified organization is currently available for matching.';
      if (formContainer) formContainer.style.display = 'none';
      if (successState) successState.style.display = 'block';
      showToast('Donation saved', result.match?.best ? `Matched with ${result.match.best.name}.` : 'No verified organization is available for matching yet.', 'success', 6000);
    } catch (error) {
      showToast('Could not post donation', error.message || 'Check the details and try again.', 'error', 6000);
    } finally {
      if (button) { button.disabled = false; button.textContent = originalText; }
    }
  });
}
// VOLUNTEER TASK ACTIONS
// ──────────────────────────────────────
function initTaskActions() {
  if (document.body.dataset.taskActionsBound) return;
  document.body.dataset.taskActionsBound = 'true';
  document.body.addEventListener('click', async event => {
    const accept = event.target.closest('.task-accept-btn');
    const statusButton = event.target.closest('.task-status-btn');
    const button = accept || statusButton;
    if (!button) return;
    const card = button.closest('.task-card');
    if (!card) return;
    const token = sessionStorage.getItem('fbIdToken') || '';
    if (!token) { showToast('Sign in required', 'Sign in with a verified volunteer account before managing pickups.', 'error'); return; }
    const actionStatus = document.getElementById('taskActionStatus');
    const previousLabel = button.textContent;
    button.disabled = true;
    if (actionStatus) {
      actionStatus.hidden = false;
      actionStatus.classList.remove('error');
      actionStatus.textContent = accept ? 'Saving pickup acceptance…' : statusButton.dataset.nextStatus === 'delivered' ? 'Saving delivery confirmation…' : 'Saving pickup update…';
    }
    try {
      if (accept) {
        const response = await fetch(`${BACKEND}/api/tasks`, {
          method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
          body: JSON.stringify({ donationId: card.dataset.donationId }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.success) throw new Error(result.error || 'Could not accept this task.');
        if (actionStatus) actionStatus.textContent = 'Pickup accepted and saved. This is now your active task.';
        await window.loadVolunteerTasks?.();
      } else {
        const nextStatus = statusButton.dataset.nextStatus;
        const response = await fetch(`${BACKEND}/api/tasks/${encodeURIComponent(statusButton.dataset.taskId)}/status`, {
          method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: JSON.stringify({ status: nextStatus }),
        });
        const result = await response.json().catch(() => ({}));
        if (!response.ok || !result.success) throw new Error(result.error || `The server could not save this update (HTTP ${response.status}).`);
        if (actionStatus) actionStatus.textContent = result.unchanged
          ? (nextStatus === 'delivered' ? 'Delivery was already confirmed and saved.' : 'This pickup status was already saved.')
          : (nextStatus === 'picked_up' ? 'Pickup confirmed and saved.' : nextStatus === 'cancelled' ? 'Pickup cancelled and saved.' : 'Delivery confirmed and saved. The pickup is now complete.');
        const refreshTasks = window.loadVolunteerTasks?.();
        // The update is already committed; do not keep the action handler waiting
        // for the follow-up list refresh before completing the visible response.
        if (nextStatus === 'picked_up') await refreshTasks;
      }
    } catch (error) {
      button.disabled = false;
      button.textContent = previousLabel;
      if (actionStatus) {
        actionStatus.hidden = false;
        actionStatus.classList.add('error');
        actionStatus.textContent = `Task update failed: ${error.message || 'Please check your connection and try again.'}`;
      } else showToast('Task update failed', 'Please check your connection and try again.', 'error');
    }
  });
}

function initVolunteerTasks() {
  const grid = document.querySelector('.tasks-grid');
  if (!grid) return;
  const loadingMessage = document.createElement('p'); loadingMessage.className = 'activity-empty';
  const showMessage = text => { const message = document.createElement('p'); message.className = 'activity-empty'; message.textContent = text; grid.replaceChildren(message); };
  const authHeaders = { Authorization: `Bearer ${sessionStorage.getItem('fbIdToken') || ''}` };
  window.loadVolunteerTasks = async () => {
    if (!sessionStorage.getItem('fbIdToken')) { showMessage('Sign in as a verified volunteer to view and accept pickups.'); return; }
    loadingMessage.textContent = 'Loading your current pickup…'; grid.replaceChildren(loadingMessage);
    try {
      const activeResponse = await fetch(`${BACKEND}/api/tasks/active`, { headers: authHeaders, cache: 'no-store' });
      const activeResult = await activeResponse.json();
      if (!activeResponse.ok || !activeResult.success) throw new Error(activeResult.error || 'Your pickup status is unavailable.');
      const activeTasks = activeResult.tasks || (activeResult.task ? [activeResult.task] : []);
      if (activeTasks.length) {
        const cards = activeTasks.map(task => {
          const card = document.createElement('article'); card.className = 'task-card';
          const title = document.createElement('h3'); title.textContent = activeTasks.length === 1 ? 'Your active pickup' : 'Active pickup to finish';
          const details = document.createElement('p'); details.textContent = `${task.donation?.title || 'Food pickup'} · ${task.donation?.quantity ?? 'Quantity pending'} ${task.donation?.unit || 'items'} · Status: ${String(task.status).replaceAll('_', ' ')} · Complete or cancel this pickup before accepting another.`;
          const taskIdLabel = document.createElement('p'); taskIdLabel.className = 'muted'; taskIdLabel.textContent = 'Task ID: ' + String(task.id);
          const actions = document.createElement('div'); actions.className = 'task-actions';
          const track = document.createElement('a'); track.className = 'btn btn-outline btn-sm'; track.href = `live-tracking.html?taskId=${encodeURIComponent(task.id)}`; track.textContent = 'Open live map';
          actions.append(track);
          if (task.status === 'accepted') {
            const pickedUp = document.createElement('button'); pickedUp.type = 'button'; pickedUp.className = 'btn btn-primary btn-sm task-status-btn'; pickedUp.dataset.taskId = task.id; pickedUp.dataset.nextStatus = 'picked_up'; pickedUp.textContent = 'Confirm pickup';
            const cancel = document.createElement('button'); cancel.type = 'button'; cancel.className = 'btn btn-outline btn-sm task-status-btn'; cancel.dataset.taskId = task.id; cancel.dataset.nextStatus = 'cancelled'; cancel.textContent = 'Cancel pickup';
            actions.append(pickedUp, cancel);
          } else {
            const delivered = document.createElement('button'); delivered.type = 'button'; delivered.className = 'btn btn-primary btn-sm task-status-btn'; delivered.dataset.taskId = task.id; delivered.dataset.nextStatus = 'delivered'; delivered.textContent = 'Confirm delivery';
            actions.append(delivered);
          }
          card.append(title, details, taskIdLabel, actions); return card;
        });
        if (activeTasks.length > 1) {
          const notice = document.createElement('p'); notice.className = 'activity-empty'; notice.textContent = 'These pickups were already active before the one-pickup limit. Finish or cancel them to return to the single-pickup flow.';
          grid.replaceChildren(notice, ...cards);
        } else grid.replaceChildren(...cards);
        return;
      }

      loadingMessage.textContent = 'Loading matched donations…'; grid.replaceChildren(loadingMessage);
      const response = await fetch(`${BACKEND}/api/donations?status=matched`, { cache: 'no-store' });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Tasks are unavailable.');
      const tasks = result.donations || [];
      if (!tasks.length) { showMessage('No matched donations are available for pickup yet.'); return; }
      const cards = tasks.map(donation => {
        const card = document.createElement('article'); card.className = 'task-card'; card.dataset.donationId = donation.id;
        const title = document.createElement('h3'); title.textContent = donation.title || 'Food donation';
        const details = document.createElement('p');
        const expiry = Number(donation.expiryTime);
        details.textContent = `${donation.quantity} ${donation.unit || 'items'} · Matched to ${donation.receivingOrganization || 'a verified organization'} by FoodBridge · ${Number.isFinite(expiry) ? `Available until ${new Date(expiry).toLocaleString()}` : 'Pickup window not available'}`;
        const actions = document.createElement('div'); actions.className = 'task-actions';
        const accept = document.createElement('button'); accept.type = 'button'; accept.className = 'btn btn-primary btn-sm task-accept-btn'; accept.textContent = 'Accept pickup';
        actions.append(accept); card.append(title, details, actions); return card;
      });
      grid.replaceChildren(...cards);
    } catch (error) { showMessage(error.message || 'Could not load matched donations.'); }
  };
  window.loadVolunteerTasks();
}
// DASHBOARD: CLAIM BUTTONS
// ──────────────────────────────────────
function initClaimButtons() {
  if (document.body.dataset.claimActionsBound) return;
  document.body.dataset.claimActionsBound = 'true';
  document.body.addEventListener('click', async event => {
    const button = event.target.closest('.claim-btn');
    if (!button) return;
    const donationId = button.dataset.donationId;
    if (!donationId) return;
    const token = sessionStorage.getItem('fbIdToken') || '';
    if (!token) { showToast('Sign in required', 'Sign in with a verified organization account to claim a donation.', 'error'); return; }
    button.disabled = true;
    try {
      const response = await fetch(`${BACKEND}/api/donations/${encodeURIComponent(donationId)}/status`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ status: 'matched' }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not claim this donation.');
      button.textContent = 'Claimed'; showToast('Donation claimed', 'The status has been saved.', 'success');
    } catch (error) {
      button.disabled = false; showToast('Could not claim donation', error.message || 'Please try again.', 'error');
    }
  });
}
// NEEDS BOARD: PLEDGE BUTTONS — with real SMS
// ──────────────────────────────────────

// EXPIRY COUNTDOWN TIMERS
// ──────────────────────────────────────
function initExpiryTimers() {
  const timers = document.querySelectorAll('[data-expiry]');
  if (!timers.length) return;

  function formatTime(ms) {
    if (ms <= 0) return 'EXPIRED';
    const h = Math.floor(ms / 3600000);
    const m = Math.floor((ms % 3600000) / 60000);
    if (h > 0) return `${h}h ${m}m`;
    return `${m}m`;
  }

  function updateTimers() {
    timers.forEach(el => {
      const expiry = parseInt(el.dataset.expiry);
      if (isNaN(expiry)) return;
      const remaining = expiry - Date.now();
      el.textContent = formatTime(remaining);
      el.className = 'expiry-countdown';
      if (remaining <= 0)           el.classList.add('urgent');
      else if (remaining < 3600000) el.classList.add('urgent');
      else if (remaining < 7200000) el.classList.add('warning');
      else                          el.classList.add('safe');
    });
  }

  updateTimers();
  setInterval(updateTimers, 30000);
}

// ──────────────────────────────────────
// LIVE ACTIVITY FEED
// ──────────────────────────────────────
function initActivityFeed() {
  const feed = document.getElementById('activityFeed');
  if (!feed) return;
  feed.replaceChildren();
  const empty = document.createElement('p');
  empty.className = 'activity-empty';
  empty.textContent = 'New donation and delivery activity will appear here.';
  feed.appendChild(empty);
}

// ──────────────────────────────────────
// ──────────────────────────────────────
// DASHBOARD WEEKLY CHART (Canvas)
// ──────────────────────────────────────
function initDashboardChart() {
  const canvas = document.getElementById('weeklyChart');
  if (!canvas) return;

  const data   = FB.analytics.weeklyData;
  const labels = FB.analytics.days;
  const max    = Math.max(...data);

  if (!data.length || !data.some(value => Number(value) > 0)) {
    const ctx = canvas.getContext('2d');
    canvas.width = canvas.offsetWidth || 500; canvas.height = 180;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = '#6b7280'; ctx.font = '14px DM Sans, sans-serif';
    ctx.fillText('No deliveries recorded in the last 7 days.', 16, 32);
    return;
  }

  requestAnimationFrame(() => {
    canvas.width  = canvas.offsetWidth  || 500;
    canvas.height = 180;

    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    const padding = { left: 30, right: 10, top: 20, bottom: 30 };
    const chartW = W - padding.left - padding.right;
    const chartH = H - padding.top  - padding.bottom;
    const barW   = (chartW / data.length) * 0.6;
    const gap    = chartW / data.length;

    ctx.clearRect(0, 0, W, H);

    // Grid lines
    ctx.strokeStyle = 'rgba(0,0,0,.06)';
    ctx.lineWidth = 1;
    [0, 0.25, 0.5, 0.75, 1].forEach(t => {
      const y = padding.top + chartH * (1 - t);
      ctx.beginPath();
      ctx.moveTo(padding.left, y);
      ctx.lineTo(W - padding.right, y);
      ctx.stroke();
    });

    // Bars
    data.forEach((val, i) => {
      const x = padding.left + gap * i + (gap - barW) / 2;
      const h = (val / max) * chartH;
      const y = padding.top + chartH - h;

      const grad = ctx.createLinearGradient(0, y, 0, y + h);
      grad.addColorStop(0, '#4dbf7e');
      grad.addColorStop(1, '#1a7a4a');
      ctx.fillStyle = grad;

      const r = Math.min(4, barW/2);
      ctx.beginPath();
      if (ctx.roundRect) {
        ctx.roundRect(x, y, barW, h, [r, r, 0, 0]);
      } else {
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + barW - r, y);
        ctx.quadraticCurveTo(x + barW, y, x + barW, y + r);
        ctx.lineTo(x + barW, y + h);
        ctx.lineTo(x, y + h);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
      }
      ctx.fill();

      ctx.fillStyle = '#1a7a4a';
      ctx.font = 'bold 11px DM Sans, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(val, x + barW / 2, y - 5);

      ctx.fillStyle = '#9ca3af';
      ctx.font = '11px DM Sans, sans-serif';
      ctx.fillText(labels[i], x + barW / 2, H - 8);
    });
  });
}

// ──────────────────────────────────────
// FOOD STORY TIMELINE ANIMATION
// ──────────────────────────────────────
function initFoodStory() {
  const events = document.querySelectorAll('.story-event');
  if (!events.length) return;
  events.forEach((event, i) => {
    event.style.opacity = '0';
    event.style.transform = 'translateX(-15px)';
    setTimeout(() => {
      event.style.transition = 'opacity .5s ease, transform .5s ease';
      event.style.opacity = '1';
      event.style.transform = 'translateX(0)';
    }, i * 250 + 200);
  });
}

// ──────────────────────────────────────
// NGO VOLUNTEER STATUS LIVE UPDATE
// ──────────────────────────────────────
function initLiveVolunteers() {
  // Volunteer status is driven by task events; never rotate placeholder states.
}

// ──────────────────────────────────────
// GLOBAL LIVE COUNTER (Firebase/polling)
// ──────────────────────────────────────
let liveAnalyticsTimer = null;
let liveAnalyticsRefresh = null;

function initGlobalCounter() {
  const refresh = () => fetch(`${BACKEND}/api/analytics/summary`)
    .then(async response => {
      const data = await response.json();
      if (!response.ok || !data.success || !data.analytics) throw new Error(data.error || 'Analytics unavailable');
      const analytics = data.analytics;
      const values = {
        totalMealsSaved: analytics.totalMealsSaved,
        totalDelivered: analytics.totalDelivered,
        totalDonations: analytics.totalDonations,
        totalVolunteers: analytics.totalVolunteers,
        activeDonations: analytics.activeDonations,
        volunteersAssigned: analytics.volunteersAssigned,
        ngoPartners: analytics.ngoPartners,
        totalCO2Saved: analytics.totalCO2Saved,
        avgMatchTime: analytics.avgMatchTime,
      };
      FB.analytics.weeklyData = Array.isArray(analytics.weeklyData) ? analytics.weeklyData.map(value => Number(value) || 0) : [];
      FB.analytics.days = Array.isArray(analytics.weeklyLabels) ? analytics.weeklyLabels.map(String) : [];
      FB.mealCount = Number(values.totalMealsSaved) || 0;
      document.querySelectorAll('[data-live-metric]').forEach(element => {
        const value = values[element.dataset.liveMetric];
        if (value === null || value === undefined || !Number.isFinite(Number(value))) {
          element.textContent = '—';
          return;
        }
        element.textContent = Number(value).toLocaleString() + (element.dataset.suffix || '');
      });
      const globalCount = document.getElementById('globalMealCount');
      if (globalCount) globalCount.textContent = FB.mealCount.toLocaleString();
      initDashboardChart();
    })
    .catch(error => console.warn('[FoodBridge] Live analytics unavailable:', error.message));
  refresh();
  window.setInterval(refresh, 30000);
}
// SMOOTH PAGE TRANSITIONS
// ──────────────────────────────────────
function initPageTransitions() {
  document.body.style.opacity = '0';
  requestAnimationFrame(() => {
    document.body.style.transition = 'opacity .4s ease';
    document.body.style.opacity = '1';
  });

  document.querySelectorAll('a[href]').forEach(link => {
    const href = link.getAttribute('href');
    if (href && href.endsWith('.html') && !href.startsWith('http') && !href.startsWith('#')) {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        document.body.style.opacity = '0';
        document.body.style.transition = 'opacity .25s ease';
        setTimeout(() => { window.location.href = href; }, 260);
      });
    }
  });
}

// ──────────────────────────────────────
// GENERATE REPORT BUTTON
// ──────────────────────────────────────
function initReportButton() {
  document.querySelectorAll('[data-report]').forEach(button => {
    button.addEventListener('click', async () => {
      const ngoId = button.dataset.ngoId;
      if (!ngoId) {
        showToast('Organization ID required', 'Add the registered organization ID to this report button.', 'warning');
        return;
      }
      button.disabled = true;
      try {
        const response = await fetch(`${BACKEND}/api/reports/${encodeURIComponent(ngoId)}`);
        const result = await response.json();
        if (!response.ok || !result.success) throw new Error(result.error || 'Could not generate report.');
        showToast('Report generated', `${result.report.deliveries} deliveries and ${result.report.mealsReceived} meals in saved records.`, 'success', 6000);
      } catch (error) {
        showToast('Could not generate report', error.message || 'Please try again.', 'error');
      } finally {
        button.disabled = false;
      }
    });
  });
}
// NEEDS FORM SUBMISSION
// ──────────────────────────────────────
function appendPostedNeed(need) {
  const grid = document.getElementById('activeNeedsGrid');
  if (!grid || !need) return;
  const card = document.createElement('article');
  card.className = 'need-card reveal visible';
  card.dataset.needId = need.id;
  const addText = (className, text) => {
    const element = document.createElement('div');
    element.className = className;
    element.textContent = text;
    card.appendChild(element);
    return element;
  };
  addText('need-org', need.ngoName || 'Organization');
  addText('need-title', need.title || 'Food request');
  addText('need-desc', need.description || '');
  const categoryLabels = { cooked: 'Cooked meals', fresh: 'Fresh produce', bakery: 'Bakery', packaged: 'Packaged food', dairy: 'Dairy' };
  const meta = addText('need-meta', categoryLabels[need.category] || 'Food');
  if (need.deadline && Number.isFinite(Number(need.deadline))) {
    const date = new Date(Number(need.deadline));
    meta.textContent += ` · Due ${date.toLocaleString()}`;
  }
  const total = Math.max(0, Number(need.quantity) || 0);
  const fulfilled = Math.min(total, Math.max(0, Number(need.fulfilled) || 0));
  const progress = document.createElement('div');
  progress.className = 'need-progress';
  const label = document.createElement('div');
  label.className = 'need-progress-label';
  label.textContent = `Fulfilled: ${fulfilled} / ${total} ${need.unit || 'units'}`;
  progress.appendChild(label);
  const bar = document.createElement('div');
  bar.className = 'progress-bar-container';
  const fill = document.createElement('div');
  fill.className = 'progress-bar-fill';
  fill.style.width = `${total ? Math.round(fulfilled / total * 100) : 0}%`;
  bar.appendChild(fill);
  progress.appendChild(bar);
  card.appendChild(progress);
  const pledge = document.createElement('button');
  pledge.type = 'button';
  pledge.className = 'btn btn-amber w-full pledge-btn';
  pledge.textContent = 'Pledge to fulfill';
  pledge.disabled = fulfilled >= total;
  pledge.addEventListener('click', async () => {
    const donorName = window.prompt('Your name to include with this pledge:');
    if (!donorName?.trim()) return;
    pledge.disabled = true;
    try {
      const response = await fetch(`${BACKEND}/api/needs/${encodeURIComponent(need.id)}/pledge`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ donorName: donorName.trim(), amount: Math.min(10, total - fulfilled) }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Pledge could not be saved.');
      const updated = Math.min(total, fulfilled + Number(result.amount || 0));
      label.textContent = `Fulfilled: ${updated} / ${total} ${need.unit || 'units'}`;
      fill.style.width = `${total ? Math.round(updated / total * 100) : 0}%`;
      pledge.textContent = 'Pledge saved';
      pledge.disabled = updated >= total;
      showToast('Pledge saved', 'Your pledge has been recorded.', 'success');
    } catch (error) {
      pledge.disabled = false;
      showToast('Could not save pledge', error.message || 'Please try again.', 'error');
    }
  });
  card.appendChild(pledge);
  grid.appendChild(card);
}
function initNeedsForm() {
  const needsForm = document.querySelector('form[data-needs-form]');
  if (!needsForm) return;
  const deadlineInput = needsForm.elements.namedItem('deadline');
  if (deadlineInput) {
    const localDateTimeValue = date => {
      const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
      return local.toISOString().slice(0, 16);
    };
    const earliest = Math.ceil(Date.now() / 60000) * 60000 + 5 * 60000;
    deadlineInput.min = localDateTimeValue(new Date(earliest));
    if (!deadlineInput.value) deadlineInput.value = localDateTimeValue(new Date(earliest + 55 * 60000));
    deadlineInput.addEventListener('input', () => deadlineInput.setCustomValidity(''));
  }
  needsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const fields = new FormData(needsForm);
    const requestedBy = new Date(String(fields.get('deadline') || '')).getTime();
    if (!Number.isFinite(requestedBy) || requestedBy < Date.now() + 5 * 60000) {
      if (deadlineInput) {
        deadlineInput.setCustomValidity('Choose a needed-by time at least five minutes from now.');
        deadlineInput.reportValidity();
      }
      showToast('Choose a future deadline', 'Set “Needed by” at least five minutes from now, then save the request again.', 'warning');
      return;
    }
    if (deadlineInput) deadlineInput.setCustomValidity('');
    const submitBtn = needsForm.querySelector('[type="submit"]');
    if (submitBtn) submitBtn.disabled = true;
    try {
      const response = await fetch(BACKEND + '/api/needs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionStorage.getItem('fbIdToken') || ''}` },
        body: JSON.stringify({
          ngoName: String(fields.get('ngoName') || '').trim(),
          title: String(fields.get('title') || '').trim(),
          category: fields.get('category'),
          quantity: Number(fields.get('quantity')),
          unit: fields.get('unit'),
          deadline: new Date(fields.get('deadline')).getTime(),
          description: String(fields.get('description') || '').trim(),
        }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Could not post this need.');
      appendPostedNeed(result.need);
      showToast('📋 Need Posted!', 'Your request is saved. Matching donors have been notified.', 'success');
      needsForm.reset();
    } catch (error) {
      showToast('⚠️ Could Not Post Need', error.message || 'Please try again when the server is available.', 'warning');
    } finally {
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}

async function initLiveNeeds() {
  const grid = document.getElementById('activeNeedsGrid');
  if (!grid) return;
  grid.replaceChildren();
  const message = document.createElement('p');
  message.className = 'activity-empty';
  message.textContent = 'Loading saved food requests…';
  grid.appendChild(message);
  try {
    const response = await fetch(`${BACKEND}/api/needs`, { cache: 'no-store' });
    const result = await response.json();
    if (!response.ok || !result.success) throw new Error(result.error || 'Requests are unavailable.');
    const currentNeeds = (result.needs || []).filter(need => Number.isFinite(Number(need.deadline)) && Number(need.deadline) > Date.now());
    grid.replaceChildren();
    if (!currentNeeds.length) {
      message.textContent = 'No current food requests. Requests disappear from this list after their needed-by time.';
      grid.appendChild(message);
      return;
    }
    currentNeeds.forEach(appendPostedNeed);
  } catch (error) {
    message.textContent = error.message || 'Could not load saved food requests.';
  }
}
function initOrganizationHandoffs() {
  const section = document.getElementById('organizationHandoffs');
  const list = document.getElementById('organizationHandoffList');
  const refresh = document.getElementById('refreshOrgHandoffs');
  if (!section || !list || !refresh) return;
  let role = '';
  let loading = false;
  try { role = sessionStorage.getItem('fbUserRole') || ''; } catch (_) {}
  section.hidden = false;

  const load = async () => {
    if (loading || document.visibilityState === 'hidden') return;
    const token = (() => { try { return sessionStorage.getItem('fbIdToken') || ''; } catch (_) { return ''; } })();
    list.replaceChildren();
    const message = document.createElement('p');
    message.className = 'activity-empty';
    if (role !== 'ngo') {
      message.textContent = 'Organization view: sign in through the Organization portal to see pickups assigned to that organization. The volunteer must start GPS sharing before a location appears.';
      list.appendChild(message);
      return;
    }
    if (!token) {
      message.textContent = 'Sign in as your organization to view its active volunteer pickups.';
      list.appendChild(message);
      return;
    }
    message.textContent = 'Loading active volunteer pickups…';
    list.appendChild(message);
    loading = true;
    refresh.disabled = true;
    try {
      const response = await fetch(BACKEND + '/api/tasks/organization/active', {
        headers: { Authorization: 'Bearer ' + token },
        cache: 'no-store',
      });
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Active pickups are unavailable.');
      list.replaceChildren();
      if (!result.tasks?.length) {
        message.textContent = 'No active volunteer pickups for this organization yet. A task appears here after a volunteer accepts one of your matched donations.';
        list.appendChild(message);
        return;
      }
      result.tasks.forEach(task => {
        const card = document.createElement('article');
        card.className = 'task-card';
        const title = document.createElement('h3');
        title.textContent = task.donation?.title || 'Food pickup';
        const details = document.createElement('p');
        details.className = 'muted';
        details.textContent = (task.donation?.quantity ?? 'Quantity pending') + ' ' + (task.donation?.unit || 'items') + ' · ' + (task.volunteer?.name || 'Assigned volunteer') + ' · ' + String(task.status || 'unknown').replaceAll('_', ' ');
        const id = document.createElement('p');
        id.className = 'muted';
        id.textContent = 'Task ID: ' + String(task.id);
        const track = document.createElement('a');
        track.className = 'btn btn-primary';
        track.href = 'live-tracking.html?taskId=' + encodeURIComponent(task.id);
        track.textContent = 'Open live location';
        card.append(title, details, id, track);
        list.appendChild(card);
      });
    } catch (error) {
      message.textContent = error.message || 'Could not load active volunteer pickups.';
      list.replaceChildren(message);
    } finally {
      loading = false;
      refresh.disabled = false;
    }
  };
  window.refreshOrganizationHandoffs = load;
  refresh.addEventListener('click', load);
  load();
  // Refresh after socket hints, on return to the page, and periodically as a fallback.
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') load(); });
  window.setInterval(load, 12000);
}
function initDashboardLiveFeed() {
  const tbody = document.getElementById('liveDonationsTableBody');
  if (!tbody) return;
  const emptyRow = document.createElement('tr');
  const emptyCell = document.createElement('td'); emptyCell.colSpan = 7;
  emptyCell.className = 'activity-empty'; emptyCell.textContent = 'Loading saved donations…';
  emptyRow.appendChild(emptyCell); tbody.replaceChildren(emptyRow);
  const load = async () => {
    try {
      const response = await fetch(`${BACKEND}/api/donations`);
      const result = await response.json();
      if (!response.ok || !result.success) throw new Error(result.error || 'Donations unavailable.');
      const donations = result.donations || [];
      tbody.replaceChildren();
      if (!donations.length) {
        emptyCell.textContent = 'No saved donations yet.'; emptyRow.replaceChildren(emptyCell); tbody.appendChild(emptyRow); return;
      }
      donations.forEach(donation => {
        const row = document.createElement('tr');
        const food = document.createElement('td');
        const title = document.createElement('div'); title.className = 'food-name'; title.textContent = donation.title || 'Food donation';
        const location = document.createElement('div'); location.className = 'food-qty'; location.textContent = 'Pickup address is shared after an assignment is saved.';
        food.append(title, location);
        const donor = document.createElement('td'); donor.textContent = donation.donorName || 'Donor';
        const quantity = document.createElement('td'); quantity.textContent = `${donation.quantity} ${donation.unit || 'items'}`;
        const expiry = document.createElement('td');
        expiry.textContent = Number.isFinite(Number(donation.expiryTime)) ? new Date(Number(donation.expiryTime)).toLocaleString() : '—';
        const status = document.createElement('td');
        const badge = document.createElement('span'); badge.className = 'badge badge-green'; badge.textContent = String(donation.status || 'unknown').replaceAll('_', ' '); status.appendChild(badge);
        const score = document.createElement('td'); score.textContent = Number.isFinite(Number(donation.matchScore)) ? `${donation.matchScore}/100` : '—';
        const action = document.createElement('td');
        if (donation.status === 'available') {
          const claim = document.createElement('button'); claim.type = 'button'; claim.className = 'btn btn-sm btn-primary claim-btn'; claim.dataset.donationId = donation.id; claim.textContent = 'Claim'; action.appendChild(claim);
        } else action.textContent = '—';
        row.append(food, donor, quantity, expiry, status, score, action); tbody.appendChild(row);
      });
    } catch (error) {
      emptyCell.textContent = error.message || 'Could not load donations.'; emptyRow.replaceChildren(emptyCell); tbody.replaceChildren(emptyRow);
    }
  };
  load(); window.setInterval(load, 30000);
}
// INIT ALL
// ──────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const initializers = [
    initSocket, initNav, initAccountNavigation, initCounters, initScrollReveal, initFoodScanner,
    initHeatmap, initForecastChart, initTracking,
    initDonorForm, initTaskActions, initVolunteerTasks, initClaimButtons,
    initExpiryTimers, initActivityFeed, initDashboardChart,
    initFoodStory, initLiveVolunteers, initGlobalCounter, initDashboardLiveFeed,
    initPageTransitions, initReportButton, initNeedsForm, initLiveNeeds, initOrganizationHandoffs,
  ];
  initializers.forEach(initialize => {
    try { initialize(); }
    catch (error) { console.error(`[FoodBridge] ${initialize.name} failed:`, error); }
  });
});
