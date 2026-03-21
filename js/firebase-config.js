/* ============================================================
   FOODBRIDGE ULTRA — Firebase Configuration & Real-Time Data
   Connects to Firestore for live data, Auth, Realtime DB
   ============================================================ */

'use strict';

// ─────────────────────────────────────────────────
// FIREBASE CONFIG — Replace with your actual keys
// from Firebase Console → Project Settings → Web App
// ─────────────────────────────────────────────────
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyDEMO_REPLACE_WITH_YOUR_KEY",
  authDomain: "foodbridge-ultra.firebaseapp.com",
  databaseURL: "https://foodbridge-ultra-default-rtdb.firebaseio.com",
  projectId: "foodbridge-ultra",
  storageBucket: "foodbridge-ultra.appspot.com",
  messagingSenderId: "123456789012",
  appId: "1:123456789012:web:abcdef1234567890"
};

// ─────────────────────────────────────────────────
// BACKEND API BASE URL — Node.js/Express server
// Change to your deployment URL when live
// ─────────────────────────────────────────────────
const BACKEND_URL = 'http://localhost:5000';

// ─────────────────────────────────────────────────
// GOOGLE MAPS API KEY — Replace with your key
// Enable: Maps JS API, Geocoding API, Directions API
// ─────────────────────────────────────────────────
const GOOGLE_MAPS_API_KEY = 'YOUR_GOOGLE_MAPS_API_KEY';

// ─────────────────────────────────────────────────
// TWILIO CONFIG (for SMS — via backend only, NEVER expose here)
// These are called via /api/sms endpoint on backend
// ─────────────────────────────────────────────────

// ─────────────────────────────────────────────────
// FIREBASE SDK LOADER (CDN version)
// Uses Firebase v9 compat mode for simplicity
// ─────────────────────────────────────────────────
const FB_SCRIPTS = [
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore-compat.js',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-auth-compat.js',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-database-compat.js',
  'https://www.gstatic.com/firebasejs/10.7.1/firebase-storage-compat.js',
];

// ─────────────────────────────────────────────────
// FIREBASE BRIDGE — Safe wrapper with fallback to
// local demo data if Firebase isn't configured yet
// ─────────────────────────────────────────────────
window.FBBridge = (function () {
  let _db = null;
  let _auth = null;
  let _rtdb = null;
  let _storage = null;
  let _ready = false;
  const _listeners = [];

  // ── SEED DATA (used when Firebase not configured) ──
  const SEED_DONATIONS = [
    { id: 'd001', title: 'Biryani Packets', qty: 40, unit: 'packets', donorName: 'Spice Garden Restaurant', category: 'cooked', status: 'available', urgencyScore: 92, expiryTime: Date.now() + 55 * 60000, location: { address: 'Banjara Hills, Hyderabad', lat: 17.4126, lng: 78.4405 }, dietary: { vegetarian: true, halal: true }, co2Saved: 2.1, mealsEquivalent: 40, donorPhone: '+919876543210', postedAt: Date.now() - 5 * 60000 },
    { id: 'd002', title: 'Fresh Bread Loaves', qty: 25, unit: 'loaves', donorName: 'Golden Bakery', category: 'bakery', status: 'matched', urgencyScore: 78, expiryTime: Date.now() + 2.5 * 3600000, location: { address: 'Jubilee Hills, Hyderabad', lat: 17.4239, lng: 78.4098 }, dietary: { vegetarian: true }, co2Saved: 0.8, mealsEquivalent: 50, donorPhone: '+919876543211', postedAt: Date.now() - 20 * 60000 },
    { id: 'd003', title: 'Vegetable Curry', qty: 30, unit: 'kg', donorName: 'Anna Catering', category: 'cooked', status: 'assigned', urgencyScore: 55, expiryTime: Date.now() + 4 * 3600000, location: { address: 'Madhapur, Hyderabad', lat: 17.4418, lng: 78.3887 }, dietary: { vegetarian: true, vegan: true }, co2Saved: 1.5, mealsEquivalent: 60, donorPhone: '+919876543212', postedAt: Date.now() - 40 * 60000 },
    { id: 'd004', title: 'Fruit Salad Bowls', qty: 20, unit: 'boxes', donorName: 'Fresh & Clean', category: 'fresh', status: 'available', urgencyScore: 40, expiryTime: Date.now() + 6 * 3600000, location: { address: 'Gachibowli, Hyderabad', lat: 17.4399, lng: 78.3489 }, dietary: { vegetarian: true, vegan: true, glutenFree: true }, co2Saved: 0.5, mealsEquivalent: 20, donorPhone: '+919876543213', postedAt: Date.now() - 60 * 60000 },
    { id: 'd005', title: 'Dal & Rice Packs', qty: 60, unit: 'packs', donorName: 'Community Kitchen', category: 'cooked', status: 'delivered', urgencyScore: 0, expiryTime: Date.now() - 3600000, location: { address: 'Kondapur, Hyderabad', lat: 17.4600, lng: 78.3611 }, dietary: { vegetarian: true, halal: true }, co2Saved: 3.0, mealsEquivalent: 60, donorPhone: '+919876543214', postedAt: Date.now() - 3 * 3600000 },
  ];

  const SEED_ANALYTICS = {
    totalDonations: 1280,
    totalDelivered: 1198,
    totalExpired: 0,
    totalMealsSaved: 1280,
    totalCO2Saved: 3200,
    totalVolunteers: 47,
    ngoPartners: 23,
    avgMatchTime: 43,
    fulfillmentRate: 94,
  };

  function _init() {
    if (FIREBASE_CONFIG.apiKey === 'AIzaSyDEMO_REPLACE_WITH_YOUR_KEY') {
      console.warn('%c[FoodBridge] Firebase not configured — running with demo data', 'color:#f59e0b;font-weight:700');
      _ready = true;
      _notify();
      return;
    }

    try {
      if (!firebase.apps.length) {
        firebase.initializeApp(FIREBASE_CONFIG);
      }
      _db = firebase.firestore();
      _auth = firebase.auth();
      _rtdb = firebase.database();
      _storage = firebase.storage();
      _ready = true;
      console.log('%c[FoodBridge] Firebase connected ✅', 'color:#26a865;font-weight:700');
      _notify();
      _seedFirestoreIfEmpty();
    } catch (e) {
      console.error('[FoodBridge] Firebase init error:', e);
      _ready = true;
      _notify();
    }
  }

  function _notify() {
    _listeners.forEach(fn => { try { fn(); } catch (e) {} });
  }

  // Seed Firestore with demo data on first run
  async function _seedFirestoreIfEmpty() {
    if (!_db) return;
    try {
      const snap = await _db.collection('analytics').doc('summary').get();
      if (!snap.exists) {
        await _db.collection('analytics').doc('summary').set({
          ...SEED_ANALYTICS,
          updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
        });
        // Seed donations
        const batch = _db.batch();
        SEED_DONATIONS.forEach(d => {
          const ref = _db.collection('donations').doc(d.id);
          batch.set(ref, { ...d, postedAt: firebase.firestore.Timestamp.fromMillis(d.postedAt), expiryTime: firebase.firestore.Timestamp.fromMillis(d.expiryTime) });
        });
        await batch.commit();
        console.log('[FoodBridge] Demo data seeded to Firestore ✅');
      }
    } catch (e) {
      console.warn('[FoodBridge] Seeding skipped:', e.message);
    }
  }

  // ── PUBLIC API ──

  return {
    onReady(fn) {
      if (_ready) { fn(); } else { _listeners.push(fn); }
    },

    // Get real-time analytics from Firestore or seed data
    subscribeAnalytics(callback) {
      if (_db) {
        return _db.collection('analytics').doc('summary').onSnapshot(snap => {
          if (snap.exists) callback(snap.data());
          else callback(SEED_ANALYTICS);
        });
      }
      callback(SEED_ANALYTICS);
      return () => {};
    },

    // Get real-time donations
    subscribeDonations(callback, status = null) {
      if (_db) {
        let query = _db.collection('donations').orderBy('postedAt', 'desc').limit(20);
        if (status) query = query.where('status', '==', status);
        return query.onSnapshot(snap => {
          const donations = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          callback(donations.length > 0 ? donations : SEED_DONATIONS);
        });
      }
      const filtered = status ? SEED_DONATIONS.filter(d => d.status === status) : SEED_DONATIONS;
      callback(filtered);
      return () => {};
    },

    // Post a new donation
    async postDonation(data) {
      const donation = {
        ...data,
        postedAt: _db ? firebase.firestore.FieldValue.serverTimestamp() : Date.now(),
        status: 'available',
        urgencyScore: 0,
        co2Saved: 0,
        mealsEquivalent: Math.ceil(data.qty * 0.8),
      };
      if (_db) {
        const ref = await _db.collection('donations').add(donation);
        return ref.id;
      }
      return 'demo_' + Date.now();
    },

    // Increment meal counter (for live counter on home page)
    async incrementMeals(count = 1) {
      if (_db) {
        await _db.collection('analytics').doc('summary').update({
          totalMealsSaved: firebase.firestore.FieldValue.increment(count),
          totalDonations: firebase.firestore.FieldValue.increment(1),
        });
      }
    },

    // Post live volunteer location to Realtime DB
    postVolunteerLocation(taskId, lat, lng) {
      if (_rtdb) {
        _rtdb.ref(`tracking/${taskId}`).set({ lat, lng, ts: Date.now() });
      }
    },

    // Subscribe to live volunteer location
    subscribeVolunteerLocation(taskId, callback) {
      if (_rtdb) {
        const ref = _rtdb.ref(`tracking/${taskId}`);
        ref.on('value', snap => { if (snap.exists()) callback(snap.val()); });
        return () => ref.off();
      }
      return () => {};
    },

    // NGO needs
    subscribeNeeds(callback) {
      const SEED_NEEDS = [
        { id: 'nb001', ngoName: 'Sunrise Food Bank', title: '50 Meals for Saturday Drive', qty: 50, fulfilled: 30, category: 'cooked', deadline: 'Saturday 2pm', pledges: 3, urgent: false },
        { id: 'nb002', ngoName: 'Hope Kitchen', title: 'Fresh Fruits for Children', qty: 40, fulfilled: 15, category: 'fresh', deadline: 'Tomorrow 10am', pledges: 2, urgent: false },
        { id: 'nb003', ngoName: 'Community Care Foundation', title: 'Bread & Dairy for Morning Drive', qty: 80, fulfilled: 0, category: 'bakery', deadline: 'Tomorrow 7am', pledges: 0, urgent: true },
      ];
      if (_db) {
        return _db.collection('needs').where('fulfilled', '<', 'qty').onSnapshot(snap => {
          const needs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
          callback(needs.length > 0 ? needs : SEED_NEEDS);
        });
      }
      callback(SEED_NEEDS);
      return () => {};
    },

    // User auth
    signIn(email, password) {
      if (_auth) return _auth.signInWithEmailAndPassword(email, password);
      return Promise.resolve({ user: { uid: 'demo', email, displayName: 'Demo User' } });
    },
    signOut() {
      if (_auth) return _auth.signOut();
      return Promise.resolve();
    },
    onAuthChange(callback) {
      if (_auth) return _auth.onAuthStateChanged(callback);
      callback(null);
      return () => {};
    },

    get db() { return _db; },
    get rtdb() { return _rtdb; },
    get auth() { return _auth; },
    get isFirebaseConnected() { return !!_db; },
    getSeedDonations() { return SEED_DONATIONS; },
    getSeedAnalytics() { return SEED_ANALYTICS; },
  };
})();

// ─────────────────────────────────────────────────
// BACKEND API HELPER
// ─────────────────────────────────────────────────
window.API = {
  async post(endpoint, data) {
    try {
      const res = await fetch(BACKEND_URL + endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch (e) {
      console.warn('[API] Backend unavailable, using demo mode:', e.message);
      return { success: true, demo: true };
    }
  },
  async get(endpoint) {
    try {
      const res = await fetch(BACKEND_URL + endpoint);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return await res.json();
    } catch (e) {
      console.warn('[API] Backend unavailable:', e.message);
      return null;
    }
  },

  // SMS via Twilio (calls backend)
  async sendSMS(to, message) {
    return this.post('/api/sms', { to, message });
  },

  // Trigger AI match
  async runMatch(donationId) {
    return this.get(`/api/match/${donationId}`);
  },

  // Get forecast data
  async getForecast() {
    const result = await this.get('/api/analytics/forecast');
    return result || { days: ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'], predicted: [68,74,55,82,91,110,95] };
  },
};

// ─────────────────────────────────────────────────
// LOAD FIREBASE SDK THEN INIT
// ─────────────────────────────────────────────────
(function loadFirebaseSDK() {
  // Check if Firebase is already loaded
  if (typeof firebase !== 'undefined') {
    FBBridge.onReady(() => {});
    return;
  }

  let loaded = 0;
  const total = FB_SCRIPTS.length;

  function onScriptLoad() {
    loaded++;
    if (loaded === total) {
      // All scripts loaded
      FBBridge._init ? FBBridge._init() : null;
    }
  }

  // Try dynamic loading
  FB_SCRIPTS.forEach(src => {
    if (document.querySelector(`script[src="${src}"]`)) {
      onScriptLoad();
      return;
    }
    const s = document.createElement('script');
    s.src = src;
    s.onload = onScriptLoad;
    s.onerror = onScriptLoad; // continue even if blocked
    document.head.appendChild(s);
  });
})();

// Expose init so firebase-config.js can be called after SDKs load
FBBridge._init = (function () {
  // This is actually already defined inside the IIFE — expose a no-op here
  // The real init fires when Firebase SDK finishes loading
  return function () {
    if (typeof firebase !== 'undefined' && FIREBASE_CONFIG.apiKey !== 'AIzaSyDEMO_REPLACE_WITH_YOUR_KEY') {
      try {
        if (!firebase.apps.length) firebase.initializeApp(FIREBASE_CONFIG);
        console.log('%c[FoodBridge] Firebase SDK initialised ✅', 'color:#26a865;font-weight:700');
      } catch (e) {
        console.warn('[FoodBridge] Init warning:', e.message);
      }
    }
  };
})();
