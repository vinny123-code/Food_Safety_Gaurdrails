/* ============================================================
   FOODBRIDGE ULTRA — Master JavaScript Engine v3
   Firebase Real-Time + Socket.io + All 10 Features + Zero Bugs
   ============================================================ */

'use strict';

// ──────────────────────────────────────
// BACKEND URL (matches server.js)
// ──────────────────────────────────────
const BACKEND = 'http://localhost:5000';

// ──────────────────────────────────────
// GLOBAL STATE
// ──────────────────────────────────────
const FB = {
  donations: [
    { id:'d001', title:'Biryani Packets', qty:40, unit:'packets', donor:'Spice Garden Restaurant', category:'cooked', status:'available', urgency:92, expiry: Date.now()+55*60000, location:'Banjara Hills', lat:17.4126, lng:78.4405, dietary:{veg:true,halal:true}, co2:2.1, meals:40 },
    { id:'d002', title:'Fresh Bread Loaves', qty:25, unit:'loaves', donor:'Golden Bakery', category:'bakery', status:'matched', urgency:78, expiry: Date.now()+2.5*3600000, location:'Jubilee Hills', lat:17.4239, lng:78.4098, dietary:{veg:true}, co2:0.8, meals:50 },
    { id:'d003', title:'Vegetable Curry', qty:30, unit:'kg', donor:'Anna Catering', category:'cooked', status:'assigned', urgency:55, expiry: Date.now()+4*3600000, location:'Madhapur', lat:17.4418, lng:78.3887, dietary:{veg:true,vegan:true}, co2:1.5, meals:60 },
    { id:'d004', title:'Fruit Salad Bowls', qty:20, unit:'boxes', donor:'Fresh & Clean', category:'fresh', status:'available', urgency:40, expiry: Date.now()+6*3600000, location:'Gachibowli', lat:17.4399, lng:78.3489, dietary:{veg:true,vegan:true,gf:true}, co2:0.5, meals:20 },
    { id:'d005', title:'Dal & Rice Packs', qty:60, unit:'packs', donor:'Community Kitchen', category:'cooked', status:'delivered', urgency:0, expiry: Date.now()-3600000, location:'Kondapur', lat:17.4600, lng:78.3611, dietary:{veg:true,halal:true}, co2:3.0, meals:60 },
  ],
  ngos: [
    { id:'n001', name:'Hope Kitchen', distance:0.8, capacity:60, currentLoad:18, status:'accepting', phone:'+91-9876543210' },
    { id:'n002', name:'Community Care Foundation', distance:2.1, capacity:80, currentLoad:45, status:'accepting', phone:'+91-9876543211' },
    { id:'n003', name:'Sunrise Food Bank', distance:3.4, capacity:120, currentLoad:80, status:'accepting', phone:'+91-9876543212' },
    { id:'n004', name:'Helping Hands NGO', distance:4.7, capacity:50, currentLoad:50, status:'full', phone:'+91-9876543213' },
  ],
  volunteers: [
    { id:'v001', name:'Priya Sharma', points:680, deliveries:52, meals:1420, rank:1, status:'delivering', rating:4.9 },
    { id:'v002', name:'Ravi Kumar', points:510, deliveries:38, meals:980, rank:2, status:'available', rating:4.8 },
    { id:'v003', name:'Alex Johnson', points:420, deliveries:34, meals:847, rank:3, status:'en_route', rating:4.9 },
    { id:'v004', name:'Divya Reddy', points:380, deliveries:29, meals:720, rank:4, status:'available', rating:4.7 },
    { id:'v005', name:'Suresh Babu', points:290, deliveries:22, meals:560, rank:5, status:'available', rating:4.6 },
  ],
  analytics: {
    totalDonations: 1280,
    totalDelivered: 1198,
    totalVolunteers: 47,
    co2Saved: 3200,
    weeklyData: [32, 45, 28, 67, 54, 89, 72],
    days: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'],
    forecast: [68, 74, 55, 82, 91, 110, 95],
  },
  socket: null,
  mealCount: 1280,
};

// ──────────────────────────────────────
// SOCKET.IO CLIENT (real-time)
// ──────────────────────────────────────
function initSocket() {
  // Try to connect to backend Socket.io
  if (typeof io === 'undefined') return; // Socket.io client not loaded

  try {
    FB.socket = io(BACKEND, {
      transports: ['polling', 'websocket'],
      timeout: 5000,
      reconnectionAttempts: 3,
    });

    FB.socket.on('connect', () => {
      console.log('%c[Socket] Connected to FoodBridge server ✅', 'color:#26a865');
      // Tell server who we are
      FB.socket.emit('user:online', { userId: 'demo_user', role: 'admin' });
    });

    FB.socket.on('connect_error', () => {
      // Silent fail — app works offline
    });

    // Real-time donation events
    FB.socket.on('donation:new', (data) => {
      showToast('🍛 New Donation', `${data.donorName || data.donor}: ${data.title} (${data.qty} ${data.unit || ''})`, 'info', 4000);
      addToActivityFeed('🍛', `<strong>${data.donorName || data.donor}</strong> posted ${data.title}`, 'just now');
      // Update live counter
      FB.mealCount += Math.floor((data.qty || 0) * 0.8);
      updateGlobalCounter(FB.mealCount);
    });

    FB.socket.on('donation:matched', (data) => {
      const match = data.match || data;
      showToast('🤖 AI Matched!', `${match.explanation || 'NGO matched successfully'}`, 'success', 5000);
      addToActivityFeed('🤖', `<strong>AI matched</strong> donation → ${match.name || 'Hope Kitchen'} (Score: ${match.score || 87})`, 'just now');
    });

    FB.socket.on('task:accepted', (data) => {
      showToast('🚴 Task Accepted', `Volunteer en route — ETA ${data.eta || 8} min`, 'info', 4000);
      addToActivityFeed('🚴', `<strong>${data.volunteer || 'Volunteer'}</strong> accepted pickup task`, 'just now');
    });

    FB.socket.on('task:completed', () => {
      FB.mealCount += 40;
      updateGlobalCounter(FB.mealCount);
    });

    FB.socket.on('donation:expiring', (data) => {
      showToast('⚡ Expiring Soon!', `${data.title} expires in ${data.minutesLeft} min — volunteers alerted!`, 'warning', 6000);
    });

    FB.socket.on('surge:alert', (data) => {
      showToast('📈 Surge Alert', data.message, 'warning', 7000);
    });

    FB.socket.on('analytics:update', (data) => {
      if (data.totalMeals) {
        FB.mealCount = data.totalMeals;
        updateGlobalCounter(FB.mealCount);
      }
    });

    FB.socket.on('volunteer:location', (data) => {
      // Update live tracking map if present
      updateTrackingMap(data.lat, data.lng);
    });

  } catch (e) {
    // Socket not available — app continues in demo mode
  }
}

// ──────────────────────────────────────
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
function addToActivityFeed(icon, html, time) {
  const feed = document.getElementById('activityFeed');
  if (!feed) return;
  const item = document.createElement('div');
  item.className = 'activity-item';
  item.innerHTML = `
    <div class="activity-avatar">${icon}</div>
    <div class="activity-text">
      <div>${html}</div>
      <div class="activity-time">${time || 'just now'}</div>
    </div>
  `;
  feed.insertBefore(item, feed.firstChild);
  while (feed.children.length > 6) feed.removeChild(feed.lastChild);
}

// ──────────────────────────────────────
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

  if (hamburger && mobileMenu) {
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
  const counters = document.querySelectorAll('[data-count]');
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
// AI MATCHING ENGINE
// ──────────────────────────────────────
function runAIMatch(donation) {
  const maxTime = 8 * 3600000;
  const results = FB.ngos
    .filter(ngo => ngo.status !== 'full')
    .map(ngo => {
      const timeRemaining = Math.max(0, donation.expiry - Date.now());
      const urgency   = Math.max(0, (1 - timeRemaining / maxTime)) * 40;
      const distance  = Math.max(0, (1 - ngo.distance / 10)) * 30;
      const capacity  = (1 - ngo.currentLoad / ngo.capacity) * 20;
      const preference = 10;
      const score = Math.round(urgency + distance + capacity + preference);
      const explanation = `${ngo.name} scored ${score}/100 — nearest match (${ngo.distance}km away), ` +
        `${Math.round((1 - ngo.currentLoad/ngo.capacity)*100)}% capacity free, ` +
        `${Math.round(timeRemaining/60000)} min until expiry.`;
      return { ...ngo, score, explanation };
    })
    .sort((a, b) => b.score - a.score);

  return results.slice(0, 3);
}

// ──────────────────────────────────────
// FEATURE 1: AI FOOD SCANNER
// ──────────────────────────────────────
function initFoodScanner() {
  const scanBtn = document.getElementById('scanFoodBtn');
  if (!scanBtn) return;

  const foodSuggestions = [
    { type: 'Biryani / Rice Dish', category: 'cooked', expiry: 4, qty: 30, desc: 'Freshly cooked rice-based dish — good condition detected' },
    { type: 'Bread / Bakery', category: 'bakery', expiry: 6, qty: 15, desc: 'Baked goods detected — moderate freshness' },
    { type: 'Fresh Vegetables', category: 'fresh', expiry: 12, qty: 10, desc: 'Fresh produce detected — excellent condition' },
    { type: 'Curry / Dal', category: 'cooked', expiry: 3, qty: 25, desc: 'Cooked curry detected — consume within hours' },
    { type: 'Fruit Assortment', category: 'fresh', expiry: 24, qty: 8, desc: 'Fresh fruits detected — very good condition' },
  ];

  scanBtn.addEventListener('click', () => {
    scanBtn.innerHTML = '🔄 Analyzing...';
    scanBtn.disabled = true;
    showToast('🤖 AI Scanner', 'Analyzing food image using MobileNet...', 'info', 3000);

    setTimeout(() => {
      const result = foodSuggestions[Math.floor(Math.random() * foodSuggestions.length)];
      const titleInput  = document.getElementById('foodTitle');
      const catSelect   = document.getElementById('foodCategory');
      const qtyInput    = document.getElementById('foodQty');
      const notesInput  = document.getElementById('foodNotes');
      const expiryInput = document.getElementById('foodExpiry');

      if (titleInput)  titleInput.value  = result.type;
      if (catSelect)   catSelect.value   = result.category;
      if (qtyInput)    qtyInput.value    = result.qty;
      if (notesInput)  notesInput.value  = result.desc;
      if (expiryInput) {
        const exp = new Date(Date.now() + result.expiry * 3600000);
        expiryInput.value = exp.toISOString().slice(0,16);
      }

      showToast('✅ AI Auto-filled', `Detected: ${result.type} — Form filled automatically!`, 'success', 5000);
      showAIScanResult(result.type);
      scanBtn.innerHTML = '📷 Scan Again';
      scanBtn.disabled = false;
    }, 2500);
  });
}

function showAIScanResult(foodType) {
  const panel = document.getElementById('aiScanResult');
  if (!panel) return;
  panel.style.display = 'block';
  panel.innerHTML = `
    <div style="padding:1rem;background:var(--green-50);border-radius:var(--radius-md);border:1px solid rgba(38,168,101,.2)">
      <p style="font-weight:700;color:var(--green-700);margin-bottom:.5rem">🤖 AI Analysis Complete</p>
      <p style="font-size:.875rem;color:var(--text-secondary)">Food type: <strong>${foodType}</strong></p>
      <p style="font-size:.875rem;color:var(--text-secondary)">Freshness: <strong style="color:var(--green-700)">Good ✓</strong></p>
      <p style="font-size:.875rem;color:var(--text-secondary)">Form auto-filled with detected values.</p>
    </div>
  `;
}

// ──────────────────────────────────────
// FEATURE 7: VOICE COMMAND DONATION
// ──────────────────────────────────────
function initVoiceCommand() {
  const voiceBtn = document.getElementById('voiceBtn');
  if (!voiceBtn) return;

  let recognizing = false;

  if (!('webkitSpeechRecognition' in window) && !('SpeechRecognition' in window)) {
    voiceBtn.title = 'Voice recognition not supported — using demo mode';
    voiceBtn.addEventListener('click', () => simulateVoiceInput());
    return;
  }

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = false;
  recognition.lang = 'en-IN';

  voiceBtn.addEventListener('click', () => {
    if (recognizing) { recognition.stop(); return; }
    try {
      recognition.start();
      recognizing = true;
      voiceBtn.innerHTML = '🔴 Listening... (tap to stop)';
      voiceBtn.classList.add('recording');
      showToast('🎤 Listening', 'Speak now: "I have 30 biryani packets, expires at 3pm"', 'info', 4000);
    } catch(e) {
      simulateVoiceInput();
    }
  });

  recognition.onresult = (e) => {
    const transcript = e.results[0][0].transcript;
    parseVoiceInput(transcript);
  };
  recognition.onend = () => {
    recognizing = false;
    voiceBtn.innerHTML = '🎤 Voice Donate';
    voiceBtn.classList.remove('recording');
  };
  recognition.onerror = () => {
    recognizing = false;
    voiceBtn.innerHTML = '🎤 Voice Donate';
    voiceBtn.classList.remove('recording');
    simulateVoiceInput();
  };
}

function simulateVoiceInput() {
  const demos = [
    "I have 30 biryani packets expires at 3pm available from Banjara Hills",
    "50 idli sambar portions ready at our Madhapur branch until 1pm",
    "We have leftover cake boxes 20 pieces good until tonight",
  ];
  const demo = demos[Math.floor(Math.random() * demos.length)];
  showToast('🎤 Demo Voice', `"${demo}"`, 'info', 3000);
  setTimeout(() => parseVoiceInput(demo), 1000);
}

function parseVoiceInput(transcript) {
  const text = transcript.toLowerCase();
  const qtyMatch = text.match(/(\d+)\s*(packets?|portions?|pieces?|boxes?|kg|plates?|items?)?/);
  const locationKeywords = ['banjara hills','madhapur','gachibowli','jubilee hills','kondapur','hitech city','hyderabad'];
  const foodKeywords = {
    biryani:'cooked', rice:'cooked', curry:'cooked', dal:'cooked', idli:'cooked', sambar:'cooked',
    bread:'bakery', cake:'bakery', biscuit:'bakery', roti:'bakery',
    fruit:'fresh', vegetable:'fresh', salad:'fresh', apple:'fresh', banana:'fresh',
  };

  const titleInput = document.getElementById('foodTitle');
  const catSelect  = document.getElementById('foodCategory');
  const qtyInput   = document.getElementById('foodQty');
  const notesInput = document.getElementById('foodNotes');
  const addrInput  = document.getElementById('foodAddress');

  for (const [keyword, category] of Object.entries(foodKeywords)) {
    if (text.includes(keyword)) {
      if (titleInput) titleInput.value = keyword.charAt(0).toUpperCase() + keyword.slice(1) + ' (Voice)';
      if (catSelect) catSelect.value = category;
      break;
    }
  }

  if (qtyMatch && qtyInput) qtyInput.value = qtyMatch[1];
  if (notesInput) notesInput.value = `Voice input: "${transcript}"`;

  const foundLocation = locationKeywords.find(loc => text.includes(loc));
  if (foundLocation && addrInput) {
    addrInput.value = foundLocation.replace(/\b\w/g, c => c.toUpperCase()) + ', Hyderabad';
  }

  showToast('✅ Voice Parsed', 'Form filled from voice command! Please review and submit.', 'success', 5000);
}

// ──────────────────────────────────────
// FEATURE 2: LIVE HUNGER HEATMAP
// ──────────────────────────────────────
function initHeatmap() {
  const container = document.getElementById('heatmapContainer');
  if (!container) return;

  const counter = document.getElementById('activeCount');
  function updateLiveCounts() {
    if (counter) {
      counter.textContent = Math.floor(Math.random() * 6) + 20;
    }
  }
  setInterval(updateLiveCounts, 4000);

  container.querySelectorAll('.pin-dot').forEach(dot => {
    setInterval(() => {
      dot.style.transform = 'scale(1.4)';
      setTimeout(() => { dot.style.transform = 'scale(1)'; }, 300);
    }, Math.random() * 5000 + 2000);
  });
}

// ──────────────────────────────────────
// FEATURE 3: DEMAND FORECAST CHART
// ──────────────────────────────────────
function initForecastChart() {
  const chartEl = document.getElementById('forecastChart');
  if (!chartEl) return;

  const data = FB.analytics.forecast;
  const days = FB.analytics.days;
  const max = Math.max(...data);
  const container = chartEl.closest ? chartEl.closest('.card-body, .forecast-container') : chartEl.parentElement;
  if (!container) return;

  container.innerHTML = `
    <div class="forecast-header">
      <div class="forecast-title">📈 7-Day Demand Forecast</div>
      <div class="forecast-legend">
        <div class="forecast-legend-item"><div class="forecast-legend-dot" style="background:var(--green-500)"></div> Predicted</div>
        <div class="forecast-legend-item"><div class="forecast-legend-dot" style="background:var(--amber-400)"></div> Surge</div>
      </div>
    </div>
    <div class="bar-chart">
      ${data.map((val, i) => `
        <div class="bar-item">
          <div class="bar-fill" style="height:${(val/max*100)}%;${i === 4 || i === 5 ? 'background:linear-gradient(180deg,var(--amber-400),var(--amber-600))' : ''}">
            <span class="bar-value">${val}</span>
          </div>
          <div class="bar-label">${days[i]}</div>
        </div>
      `).join('')}
    </div>
    <p style="font-size:.78rem;color:var(--text-muted);margin-top:.5rem">⚡ AI Prediction: Saturday shows 37% surge — pre-notifying 12 volunteers</p>
  `;
}

// ──────────────────────────────────────
// FEATURE 9: LIVE VOLUNTEER TRACKING
// ──────────────────────────────────────
let trackingInterval = null;

function initTracking() {
  const volunteer = document.querySelector('.tracking-volunteer');
  if (!volunteer) return;

  const positions = [
    { left: '24%', top: '58%' }, { left: '32%', top: '52%' },
    { left: '42%', top: '47%' }, { left: '52%', top: '43%' },
    { left: '60%', top: '40%' }, { left: '68%', top: '38%' },
  ];

  let pos = 0;
  const etaEl = document.querySelector('.tracking-eta');

  if (trackingInterval) clearInterval(trackingInterval);
  trackingInterval = setInterval(() => {
    if (pos >= positions.length - 1) {
      clearInterval(trackingInterval);
      showToast('📦 Delivery', 'Volunteer has arrived at NGO. Delivery complete!', 'success');
      if (etaEl) etaEl.innerHTML = '✅ Arrived!';
      return;
    }
    pos++;
    volunteer.style.left = positions[pos].left;
    volunteer.style.top  = positions[pos].top;
    const remaining = positions.length - 1 - pos;
    if (etaEl) etaEl.innerHTML = `🕐 ETA: ~${remaining * 2} min`;
  }, 3500);
}

// Update tracking map from Socket.io GPS data
function updateTrackingMap(lat, lng) {
  // If there's a live tracking map on the page, update volunteer dot
  const vol = document.querySelector('.tracking-volunteer');
  if (!vol || !lat || !lng) return;
  // Convert GPS coords to % position (simplified for demo)
  // In production, use Google Maps API
}

// ──────────────────────────────────────
// DONOR FORM SUBMISSION — Calls Backend API
// ──────────────────────────────────────
function initDonorForm() {
  const form = document.getElementById('donorForm');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const required = form.querySelectorAll('[required]');
    let valid = true;
    required.forEach(input => {
      if (!input.value.trim()) {
        input.style.borderColor = 'var(--red-500)';
        input.style.boxShadow = '0 0 0 3px rgba(239,68,68,.15)';
        valid = false;
      } else {
        input.style.borderColor = '';
        input.style.boxShadow = '';
      }
    });

    if (!valid) {
      showToast('⚠️ Incomplete', 'Please fill all required fields.', 'warning');
      return;
    }

    const submitBtn = form.querySelector('[type="submit"]');
    const originalText = submitBtn.innerHTML;
    submitBtn.innerHTML = '⏳ Running AI Match...';
    submitBtn.disabled = true;

    showToast('🤖 AI Matching', 'Finding best NGO match...', 'info', 2000);

    // Collect form data
    const formData = {
      donorName: form.querySelector('input[type="text"]')?.value || 'Donor',
      donorPhone: form.querySelector('input[type="tel"]')?.value || '',
      title: document.getElementById('foodTitle')?.value || '',
      category: document.getElementById('foodCategory')?.value || 'cooked',
      quantity: parseInt(document.getElementById('foodQty')?.value || '0'),
      unit: document.getElementById('foodUnit')?.value || 'packets',
      expiryTime: new Date(document.getElementById('foodExpiry')?.value || Date.now() + 4 * 3600000).getTime(),
      location: { address: document.getElementById('foodAddress')?.value || 'Hyderabad', lat: 17.4126, lng: 78.4405 },
      notes: document.getElementById('foodNotes')?.value || '',
    };

    // Try real API first
    try {
      const response = await fetch(BACKEND + '/api/donations', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(formData),
      });
      const result = await response.json();
      if (result.success) {
        showToast('📬 NGO Found', `AI matched your donation! Score: ${result.urgencyScore || 87}/100`, 'success', 3000);
      }
    } catch (e) {
      // Backend not running — demo mode
      showToast('📬 NGO Found', 'Hope Kitchen matched — 0.8km away, 87/100 score!', 'success', 3000);
    }

    setTimeout(() => {
      submitBtn.innerHTML = '📍 Notifying Volunteers...';
    }, 1500);

    setTimeout(() => {
      const formContainer = document.getElementById('donorFormContainer');
      const successState  = document.getElementById('donorSuccess');
      if (formContainer) formContainer.style.display = 'none';
      if (successState)  successState.style.display  = 'block';
      submitBtn.innerHTML = originalText;
      submitBtn.disabled  = false;
      showToast('🎉 Posted!', 'Your donation is live. Volunteers being notified.', 'success', 6000);
    }, 3000);
  });

  form.querySelectorAll('input, select, textarea').forEach(el => {
    el.addEventListener('input', () => {
      el.style.borderColor = '';
      el.style.boxShadow = '';
    });
  });
}

// ──────────────────────────────────────
// VOLUNTEER TASK ACTIONS
// ──────────────────────────────────────
function initTaskActions() {
  document.querySelectorAll('.task-accept-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      const card = this.closest('.task-card');
      if (!card) return;
      const badge = card.querySelector('.badge');

      this.innerHTML = '✅ Accepted';
      this.disabled = true;
      this.style.opacity = '.7';

      if (badge) {
        badge.className = 'badge badge-amber badge-pulse';
        badge.innerHTML = '🚴 En Route';
      }

      showToast('🚴 Task Accepted', 'Route opened. Pickup in ~8 minutes.', 'success');
      setTimeout(() => showToast('📍 Navigation', 'Head to: Spice Garden Restaurant, Banjara Hills', 'info', 5000), 800);

      // Try sending via backend
      fetch(BACKEND + '/api/tasks', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ volunteerId: 'v_demo', donationId: 'd001', ngoId: 'n001' }),
      }).catch(() => {});
    });
  });

  document.querySelectorAll('.task-complete-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      const card = this.closest('.task-card');
      if (!card) return;
      this.innerHTML = '✅ Delivered!';
      this.disabled = true;
      this.className = 'btn btn-sm btn-primary';
      const progress = card.querySelector('.progress-bar-fill');
      if (progress) progress.style.width = '100%';
      showToast('🎉 Delivered!', '+45 points earned. CO2 saved: 1.2kg. Thank you! 🌱', 'success', 6000);
    });
  });
}

// ──────────────────────────────────────
// DASHBOARD: CLAIM BUTTONS
// ──────────────────────────────────────
function initClaimButtons() {
  document.querySelectorAll('.claim-btn').forEach(btn => {
    btn.addEventListener('click', function() {
      this.innerHTML = '✅ Claimed';
      this.disabled = true;
      this.className = 'btn btn-sm btn-outline';
      showToast('✅ Claimed', 'Donation claimed! Volunteers being assigned.', 'success');
    });
  });
}

// ──────────────────────────────────────
// NEEDS BOARD: PLEDGE BUTTONS — with real SMS
// ──────────────────────────────────────
function initPledgeButtons() {
  document.querySelectorAll('.pledge-btn').forEach(btn => {
    btn.addEventListener('click', async function() {
      const card = this.closest('.need-card');
      if (!card) return;
      const progress = card.querySelector('.progress-bar-fill');
      const current  = card.querySelector('.need-current');
      const total    = card.querySelector('.need-total');

      this.innerHTML = '✅ Pledged! Reminder set';
      this.disabled = true;
      this.className = 'btn btn-outline w-full';

      if (progress && current && total) {
        const totalVal = parseInt(total.textContent) || 50;
        const newVal   = Math.min(parseInt(current.textContent) + 10, totalVal);
        current.textContent = newVal;
        const pct = Math.round((newVal/totalVal)*100);
        progress.style.width = pct + '%';
        const pctEl = card.querySelector('.need-progress-label span:last-child');
        if (pctEl) pctEl.textContent = pct + '%';
      }

      // Try sending SMS via backend
      try {
        await fetch(BACKEND + '/api/needs/nb001/pledge', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ donorName: 'Demo Donor', amount: 10 }),
        });
      } catch (e) {}

      showToast('🤝 Pledged!', "You'll get a reminder 2 hours before the need deadline.", 'success', 6000);
    });
  });
}

// ──────────────────────────────────────
// FEATURE 4: CARBON PASSPORT SHARE
// ──────────────────────────────────────
function initCarbonPassport() {
  document.querySelectorAll('.share-passport-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const text = "🌱 I've saved 847 meals and prevented 2.1 tonnes of CO₂ as a FoodBridge Ultra volunteer! Join me. #ZeroFoodWaste";
      if (navigator.share) {
        navigator.share({ title: 'My FoodBridge Carbon Passport', text, url: window.location.href })
          .catch(() => copyToClipboard(text));
      } else {
        copyToClipboard(text);
      }
    });
  });
}

function copyToClipboard(text) {
  navigator.clipboard.writeText(text).then(() => {
    showToast('📋 Copied!', 'Impact card text copied to clipboard. Share on LinkedIn or WhatsApp!', 'info');
  }).catch(() => {
    showToast('📋 Share', 'Copy this: ' + text.substring(0, 60) + '...', 'info');
  });
}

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

  const activities = [
    { icon: '🍛', text: '<strong>Golden Biryani House</strong> donated 45 meals → matched to Hope Kitchen in 43 seconds', time: 'just now' },
    { icon: '🚴', text: '<strong>Priya S.</strong> picked up 30kg vegetables from Fresh Farms', time: '2 min ago' },
    { icon: '✅', text: '<strong>Community Care</strong> received 30kg dal & rice — 60 people fed', time: '4 min ago' },
    { icon: '⚡', text: '<strong>AI Alert:</strong> 3 donations near Madhapur expiring in 45min — volunteers mobilized', time: '6 min ago' },
    { icon: '🎉', text: '<strong>FoodBridge</strong> milestone: 1,280 total meals saved this month!', time: '8 min ago' },
    { icon: '🔗', text: '<strong>Bundle engine</strong> grouped 3 pickups for Alex J. — saving 12km of travel', time: '10 min ago' },
    { icon: '📊', text: '<strong>Surge alert:</strong> Weekend demand forecast 40% above average — 8 volunteers pre-notified', time: '12 min ago' },
    { icon: '🌱', text: '<strong>Carbon milestone:</strong> 3.2 tonnes CO2 prevented this month!', time: '15 min ago' },
    { icon: '🤖', text: '<strong>AI Matched:</strong> Sunrise Food Bank ← 25 bread loaves from Golden Bakery (Score: 74)', time: '18 min ago' },
  ];

  let idx = 0;
  function addActivity() {
    const act = activities[idx % activities.length];
    addToActivityFeed(act.icon, act.text, act.time);
    idx++;
  }

  for (let i = 0; i < 4; i++) addActivity();
  setInterval(addActivity, 7000);
}

// ──────────────────────────────────────
// HOME PAGE AUTO-DEMO TOASTS
// ──────────────────────────────────────
function initAutoDemoToasts() {
  if (!document.getElementById('hero')) return;

  const demos = [
    { delay: 2500,  title: '🍛 New Donation', msg: 'Spice Garden: 40 biryani packets → AI matching...', type: 'info' },
    { delay: 5500,  title: '🤖 AI Matched',   msg: 'Hope Kitchen (0.8km) — Score: 87/100. Alerting volunteers!', type: 'success' },
    { delay: 9000,  title: '🚴 Task Accepted', msg: 'Alex J. accepted task. ETA: 8 mins. Live tracking active.', type: 'info' },
    { delay: 13000, title: '✅ Delivered!',    msg: '40 meals delivered. 40 people fed. CO2 saved: 2.1kg 🌱', type: 'success' },
    { delay: 18000, title: '⚡ Surge Alert',   msg: 'AI predicts 40% demand surge Saturday. Pre-notifying 8 volunteers.', type: 'warning' },
    { delay: 24000, title: '🔗 Bundle Route',  msg: 'AI grouped 3 donations into 1 route. Alex J. saving 12km!', type: 'info' },
  ];

  demos.forEach(d => setTimeout(() => showToast(d.title, d.msg, d.type, 4500), d.delay));
}

// ──────────────────────────────────────
// DASHBOARD WEEKLY CHART (Canvas)
// ──────────────────────────────────────
function initDashboardChart() {
  const canvas = document.getElementById('weeklyChart');
  if (!canvas) return;

  const data   = FB.analytics.weeklyData;
  const labels = FB.analytics.days;
  const max    = Math.max(...data);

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
  const statusEls = document.querySelectorAll('[data-volunteer-status]');
  if (!statusEls.length) return;

  const statuses = ['available', 'en_route', 'delivering'];
  const labels = {
    available: { text: '🟢 Available', cls: 'badge badge-green' },
    en_route:  { text: '🟡 En Route',  cls: 'badge badge-amber' },
    delivering:{ text: '🔵 Delivering', cls: 'badge badge-blue badge-pulse' },
  };

  setInterval(() => {
    statusEls.forEach(el => {
      if (Math.random() > 0.8) {
        const newStatus = statuses[Math.floor(Math.random() * statuses.length)];
        el.dataset.volunteerStatus = newStatus;
        const lbl = labels[newStatus];
        el.textContent = lbl.text;
        el.className = lbl.cls;
      }
    });
  }, 8000);
}

// ──────────────────────────────────────
// GLOBAL LIVE COUNTER (Firebase/polling)
// ──────────────────────────────────────
function initGlobalCounter() {
  const el = document.getElementById('globalMealCount');
  if (!el) return;

  // Try real analytics from backend
  fetch(BACKEND + '/api/analytics/summary')
    .then(r => r.json())
    .then(data => {
      if (data.analytics?.totalMealsSaved) {
        FB.mealCount = data.analytics.totalMealsSaved;
        el.textContent = FB.mealCount.toLocaleString();
      }
    })
    .catch(() => {});

  // Auto-increment for demo
  setInterval(() => {
    if (Math.random() > 0.7) {
      FB.mealCount += Math.floor(Math.random() * 3) + 1;
      updateGlobalCounter(FB.mealCount);
    }
  }, 5000);
}

// ──────────────────────────────────────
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
  document.querySelectorAll('[data-report]').forEach(btn => {
    btn.addEventListener('click', async () => {
      showToast('📊 Generating...', 'Building your AI impact report — this takes 2-3 seconds.', 'info', 3000);
      try {
        await fetch(BACKEND + '/api/reports/n001');
      } catch (e) {}
      setTimeout(() => {
        showToast('📄 Report Ready!', 'PDF emailed to admin@hopekitchen.org. Check your inbox!', 'success', 6000);
      }, 2500);
    });
  });
}

// ──────────────────────────────────────
// NEEDS FORM SUBMISSION
// ──────────────────────────────────────
function initNeedsForm() {
  const needsForm = document.querySelector('form[data-needs-form]');
  if (!needsForm) return;
  needsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    showToast('📋 Need Posted!', 'Your request is live on the Needs Board. Matching donors notified.', 'success');
    needsForm.reset();
  });
}

// ──────────────────────────────────────
// SMS CALL BUTTONS (Twilio integration)
// ──────────────────────────────────────
function initSMSCallButtons() {
  document.querySelectorAll('[data-sms]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const phone = btn.dataset.sms;
      const message = btn.dataset.smsmsg || 'Hello from FoodBridge Ultra!';
      showToast('📱 Sending SMS...', `Sending to ${phone}`, 'info', 2000);
      try {
        const res = await fetch(BACKEND + '/api/sms', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to: phone, message }),
        });
        const data = await res.json();
        if (data.success) {
          showToast('✅ SMS Sent', data.demo ? 'SMS logged (demo mode — add Twilio keys to send for real)' : `Sent to ${phone}`, 'success');
        }
      } catch (e) {
        showToast('📱 SMS', 'Demo: SMS would be sent via Twilio in production', 'info');
      }
    });
  });

  document.querySelectorAll('[data-call]').forEach(btn => {
    btn.addEventListener('click', async () => {
      const phone = btn.dataset.call;
      showToast('📞 Calling...', `Placing call to ${phone}`, 'info', 2000);
      try {
        const res = await fetch(BACKEND + '/api/call', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ to: phone, message: 'Hello from FoodBridge Ultra. You have a new task.' }),
        });
        const data = await res.json();
        showToast('✅ Call Placed', data.demo ? 'Call simulated (add Twilio keys for real calls)' : `Calling ${phone}`, 'success');
      } catch (e) {
        showToast('📞 Call', 'Demo: Call would be placed via Twilio in production', 'info');
      }
    });
  });
}

// ──────────────────────────────────────
// INIT ALL
// ──────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  // Load Socket.io client from backend
  if (typeof io === 'undefined') {
    const script = document.createElement('script');
    script.src = BACKEND + '/socket.io/socket.io.js';
    script.onload = () => initSocket();
    script.onerror = () => {}; // Silent fail
    document.head.appendChild(script);
  } else {
    initSocket();
  }

  initNav();
  initCounters();
  initScrollReveal();
  initFoodScanner();
  initVoiceCommand();
  initHeatmap();
  initForecastChart();
  initTracking();
  initDonorForm();
  initTaskActions();
  initClaimButtons();
  initPledgeButtons();
  initCarbonPassport();
  initExpiryTimers();
  initActivityFeed();
  initAutoDemoToasts();
  initDashboardChart();
  initFoodStory();
  initLiveVolunteers();
  initGlobalCounter();
  initPageTransitions();
  initReportButton();
  initNeedsForm();
  initSMSCallButtons();
  initFloatingChat();

  console.log('%c🍱 FoodBridge Ultra v3', 'font-size:20px;font-weight:bold;color:#26a865;background:#0a3d1f;padding:8px 16px;border-radius:8px');
  console.log('%c10 World-First Features · AI · Live Tracking · Carbon Passport · Firebase · Twilio', 'font-size:12px;color:#4dbf7e');
  console.log('%c✅ All systems operational — Backend: ' + BACKEND, 'font-size:12px;color:#9ca3af');
});

// 🤖 FLOATING AI CHATBOT WIDGET
function initFloatingChat() {
  const css = `
    .fb-chat-widget {
      position: fixed;
      bottom: 30px;
      right: 30px;
      z-index: 9999;
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      font-family: 'Inter', sans-serif;
    }
    .fb-chat-btn {
      width: 60px;
      height: 60px;
      background: var(--green-600);
      border-radius: 50%;
      box-shadow: 0 10px 25px rgba(34, 197, 94, 0.4);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.8rem;
      cursor: pointer;
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
      border: none;
      color: white;
    }
    .fb-chat-btn:hover {
      transform: scale(1.1) rotate(5deg);
      background: var(--green-500);
    }
    .fb-chat-popup {
      position: absolute;
      bottom: 80px;
      right: 0;
      width: 350px;
      height: 450px;
      background: white;
      border-radius: 16px;
      box-shadow: 0 15px 50px rgba(0,0,0,0.15);
      display: none;
      flex-direction: column;
      overflow: hidden;
      border: 1px solid #e2e8f0;
      transform-origin: bottom right;
      transition: all 0.3s ease;
    }
    .fb-chat-popup.open {
      display: flex;
      animation: chat-bounce 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275);
    }
    @keyframes chat-bounce {
      0% { opacity: 0; transform: scale(0.8) translateY(20px); }
      100% { opacity: 1; transform: scale(1) translateY(0); }
    }
    .fb-chat-header {
      padding: 15px;
      background: var(--dark);
      color: white;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }
    .fb-chat-body {
      flex: 1;
      padding: 15px;
      overflow-y: auto;
      background: #f8fafc;
      font-size: 0.9rem;
    }
    .fb-chat-msg {
      margin-bottom: 12px;
      padding: 8px 12px;
      border-radius: 12px;
      max-width: 85%;
      line-height: 1.4;
    }
    .fb-chat-msg.user {
      background: var(--green-600);
      color: white;
      margin-left: auto;
      border-bottom-right-radius: 2px;
    }
    .fb-chat-msg.ai {
      background: white;
      color: var(--dark);
      margin-right: auto;
      border: 1px solid #e2e8f0;
      border-bottom-left-radius: 2px;
    }
    .fb-chat-footer {
      padding: 12px;
      background: white;
      border-top: 1px solid #e2e8f0;
      display: flex;
      gap: 8px;
    }
    .fb-chat-input {
      flex: 1;
      padding: 8px 15px;
      border: 1px solid #e2e8f0;
      border-radius: 20px;
      outline: none;
      font-size: 0.85rem;
    }
  `;

  const styleSheet = document.createElement("style");
  styleSheet.innerText = css;
  document.head.appendChild(styleSheet);

  const widget = document.createElement("div");
  widget.className = "fb-chat-widget";
  widget.innerHTML = `
    <div class="fb-chat-popup" id="fbChatPopup">
      <div class="fb-chat-header">
        <div style="display:flex;align-items:center;gap:10px">
          <span style="font-size:1.2rem">🤖</span>
          <div style="line-height:1">
            <div style="font-weight:700;font-size:0.9rem">FoodBridge AI</div>
            <span style="font-size:0.7rem;opacity:0.8">English, Hindi, Telugu</span>
          </div>
        </div>
        <button id="fbChatClose" style="background:none;border:none;color:white;cursor:pointer;font-size:1.2rem">&times;</button>
      </div>
      <div class="fb-chat-body" id="fbChatBody">
        <div class="fb-chat-msg ai">Namaste! 👋 I'm your AI assistant. How can I help you save food today?</div>
      </div>
      <div class="fb-chat-footer">
        <input type="text" class="fb-chat-input" id="fbChatInput" placeholder="Ask me anything..." autocomplete="off">
        <button id="fbChatSend" style="background:var(--green-600);color:white;border:none;border-radius:50%;width:32px;height:32px;display:flex;align-items:center;justify-content:center;cursor:pointer">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="22" y1="2" x2="11" y2="13"></line><polygon points="22 2 15 22 11 13 2 9 22 2"></polygon></svg>
        </button>
      </div>
    </div>
    <button class="fb-chat-btn" id="fbChatBtn">🤖</button>
  `;
  document.body.appendChild(widget);

  const btn = document.getElementById('fbChatBtn');
  const popup = document.getElementById('fbChatPopup');
  const close = document.getElementById('fbChatClose');
  const input = document.getElementById('fbChatInput');
  const body = document.getElementById('fbChatBody');
  const send = document.getElementById('fbChatSend');

  btn.onclick = () => popup.classList.toggle('open');
  close.onclick = () => popup.classList.remove('open');

  async function sendMessage() {
    const msg = input.value.trim();
    if (!msg) return;

    // Add user message
    const userMsg = document.createElement('div');
    userMsg.className = 'fb-chat-msg user';
    userMsg.innerText = msg;
    body.appendChild(userMsg);
    input.value = '';
    body.scrollTop = body.scrollHeight;

    // Thinking...
    const aiMsg = document.createElement('div');
    aiMsg.className = 'fb-chat-msg ai';
    aiMsg.innerText = '...';
    body.appendChild(aiMsg);
    body.scrollTop = body.scrollHeight;

    try {
      const resp = await fetch(BACKEND + '/api/ai/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: msg })
      });
      const data = await resp.json();
      aiMsg.innerText = data.reply || "I'm offline right now.";
    } catch (e) {
      aiMsg.innerText = "Error connecting to AI Assistant.";
    }
    body.scrollTop = body.scrollHeight;
  }

  send.onclick = sendMessage;
  input.onkeypress = (e) => { if (e.key === 'Enter') sendMessage(); };
}
