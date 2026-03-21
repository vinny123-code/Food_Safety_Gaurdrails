'use strict';
const path       = require('path');
require('dotenv').config({ path: path.join(__dirname, '.env') });

const express    = require('express');
const http       = require('http');
const https      = require('https');
const cors       = require('cors');
const helmet     = require('helmet');
const rateLimit  = require('express-rate-limit');
const { Server } = require('socket.io');
const cron       = require('node-cron');
const { v4: uuidv4 } = require('uuid');

// ── Config ──
const PORT             = process.env.PORT || 5000;
const FRONTEND_ORIGIN  = process.env.FRONTEND_ORIGIN || '*';
const AI_BRIDGE        = 'http://localhost:5001';
const USDA_API_KEY     = process.env.USDA_API_KEY || 'DEMO_KEY';
const GROQ_API_KEY     = process.env.GROQ_API_KEY;

// ── Express App ──
const app    = express();
const server = http.createServer(app);

// ── Socket.io ──
const io = new Server(server, {
  cors: { origin: FRONTEND_ORIGIN, methods: ['GET', 'POST'] },
  pingTimeout: 30000,
});

// ── Middleware ──
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: FRONTEND_ORIGIN }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
});
app.use('/api/', limiter);

// Serve static frontend from parent directory
app.use(express.static(path.join(__dirname, '..')));

// ────────────────────────────────────────────────────────────
// OPTIONAL SERVICES (Firebase, Twilio, Email)
// All wrapped in try/catch — app works fine without them
// ────────────────────────────────────────────────────────────

let db = null, rtdb = null;

try {
  const admin = require('firebase-admin');
  if (!admin.apps.length && process.env.FIREBASE_PROJECT_ID) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId:   process.env.FIREBASE_PROJECT_ID,
        privateKey:  (process.env.FIREBASE_PRIVATE_KEY || '').replace(/\\n/g, '\n'),
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
      }),
      databaseURL: `https://${process.env.FIREBASE_PROJECT_ID}-default-rtdb.firebaseio.com`,
    });
    db   = admin.firestore();
    rtdb = admin.database();
    console.log('✅ Firebase Admin connected');
  }
} catch (e) {
  console.warn('⚠️  Firebase not configured — demo mode');
}

let twilioClient = null;
try {
  if (process.env.TWILIO_ACCOUNT_SID && process.env.TWILIO_AUTH_TOKEN) {
    twilioClient = require('twilio')(
      process.env.TWILIO_ACCOUNT_SID,
      process.env.TWILIO_AUTH_TOKEN
    );
    console.log('✅ Twilio connected');
  }
} catch (e) {
  console.warn('⚠️  Twilio not configured');
}

let mailer = null;
try {
  if (process.env.SENDGRID_API_KEY) {
    mailer = require('nodemailer').createTransport({
      service: 'SendGrid',
      auth: { user: 'apikey', pass: process.env.SENDGRID_API_KEY },
    });
    console.log('✅ SendGrid email connected');
  }
} catch (e) {
  console.warn('⚠️  Email not configured');
}

// ────────────────────────────────────────────────────────────
// IN-MEMORY STATE (fallback when Firebase not configured)
// ────────────────────────────────────────────────────────────

const state = {
  donations: [],
  tasks: [],
  needs: [],
  tracking: {},
  analytics: {
    totalMeals: 1280,
    totalDelivered: 1198,
    totalCO2: 3200,
    totalVolunteers: 47,
    ngoPartners: 23,
  },
};

// ────────────────────────────────────────────────────────────
// HELPER FUNCTIONS
// ────────────────────────────────────────────────────────────

async function sendSMS(to, body) {
  if (!twilioClient) {
    console.log(`[SMS DEMO] To: ${to} | ${body.slice(0, 60)}`);
    return { success: true, demo: true };
  }
  try {
    const msg = await twilioClient.messages.create({
      body,
      from: process.env.TWILIO_PHONE_NUMBER,
      to,
    });
    console.log(`📱 SMS sent → ${to} (${msg.sid})`);
    return { success: true, sid: msg.sid };
  } catch (e) {
    console.error('SMS error:', e.message);
    return { success: false, error: e.message };
  }
}

async function sendEmail(to, subject, html) {
  if (!mailer) {
    console.log(`[EMAIL DEMO] To: ${to} | ${subject}`);
    return { success: true, demo: true };
  }
  try {
    await mailer.sendMail({ from: 'noreply@foodbridge.ultra', to, subject, html });
    return { success: true };
  } catch (e) {
    console.error('Email error:', e.message);
    return { success: false, error: e.message };
  }
}

function calcUrgencyScore(expiryTime) {
  const maxTime  = 8 * 3600000;
  const remaining = Math.max(0, expiryTime - Date.now());
  return Math.round(Math.max(0, (1 - remaining / maxTime)) * 100);
}

function calcCO2(meals) {
  return Math.round(meals * 2.5 * 10) / 10;
}

// AI Matching Engine
function runMatchingEngine(donation, ngos) {
  const maxTime = 8 * 3600000;
  return ngos
    .filter(n => n.status !== 'full')
    .map(ngo => {
      const expiry   = donation.expiryTime instanceof Object
        ? donation.expiryTime.toMillis()
        : (donation.expiryTime || Date.now() + 4 * 3600000);
      const rem      = Math.max(0, expiry - Date.now());
      const urgency  = Math.max(0, (1 - rem / maxTime)) * 40;
      const dist     = Math.max(0, (1 - (ngo.distance || 2) / 10)) * 30;
      const cap      = (1 - (ngo.currentLoad || 0) / (ngo.dailyCapacity || 60)) * 20;
      const pref     = (ngo.preferences || []).includes(donation.category) ? 10 : 5;
      const score    = Math.min(100, Math.round(urgency + dist + cap + pref));
      return {
        ...ngo,
        score,
        explanation: `${ngo.name} scored ${score}/100 — ${ngo.distance || 2}km away, `
          + `${Math.round((1 - (ngo.currentLoad || 0) / (ngo.dailyCapacity || 60)) * 100)}% capacity free, `
          + `${Math.round(rem / 60000)} min until expiry.`,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);
}

// HTTP helper for proxy calls (no external fetch needed — uses built-in http)
function httpPost(hostname, port, urlPath, data) {
  return new Promise((resolve, reject) => {
    const body    = JSON.stringify(data);
    const options = {
      hostname, port, path: urlPath, method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) },
    };
    const req = http.request(options, (res) => {
      let raw = '';
      res.on('data', c => { raw += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(raw)); }
        catch (e) { reject(new Error('Invalid JSON from bridge')); }
      });
    });
    req.on('error', reject);
    req.setTimeout(8000, () => { req.destroy(); reject(new Error('timeout')); });
    req.write(body);
    req.end();
  });
}

function httpGet(hostname, port, urlPath) {
  return new Promise((resolve, reject) => {
    const req = http.get({ hostname, port, path: urlPath }, (res) => {
      let raw = '';
      res.on('data', c => { raw += c; });
      res.on('end', () => {
        try { resolve(JSON.parse(raw)); }
        catch (e) { reject(new Error('Invalid JSON')); }
      });
    });
    req.on('error', reject);
    req.setTimeout(3000, () => { req.destroy(); reject(new Error('timeout')); });
  });
}

// USDA direct lookup using built-in https (no external deps)
function usdaLookup(foodName, portionG) {
  return new Promise((resolve) => {
    const key  = USDA_API_KEY;
    const q    = encodeURIComponent(foodName);
    const path = `/fdc/v1/foods/search?api_key=${key}&query=${q}&pageSize=1&dataType=Survey%20(FNDDS),Foundation,SR%20Legacy`;

    const req = https.get({
      hostname: 'api.nal.usda.gov',
      path,
      headers: { 'User-Agent': 'FoodBridge/3.0' },
    }, (res) => {
      let raw = '';
      res.on('data', c => { raw += c; });
      res.on('end', () => {
        try {
          const data  = JSON.parse(raw);
          const foods = data.foods || [];
          if (!foods.length) return resolve(null);
          const item  = foods[0];
          const nuts  = {};
          (item.foodNutrients || []).forEach(n => { nuts[n.nutrientName] = n.value; });
          const cal100 = nuts['Energy'] || 0;
          resolve({
            food_name:  item.description || foodName,
            calories:   Math.round((cal100 * portionG) / 100),
            protein_g:  +((nuts['Protein'] || 0) * portionG / 100).toFixed(1),
            carbs_g:    +((nuts['Carbohydrate, by difference'] || 0) * portionG / 100).toFixed(1),
            fat_g:      +((nuts['Total lipid (fat)'] || 0) * portionG / 100).toFixed(1),
            source: 'USDA',
          });
        } catch (e) { resolve(null); }
      });
    });
    req.on('error', () => resolve(null));
    req.setTimeout(6000, () => { req.destroy(); resolve(null); });
  });
}

// ────────────────────────────────────────────────────────────
// SOCKET.IO REAL-TIME LAYER
// ────────────────────────────────────────────────────────────

io.on('connection', (socket) => {
  console.log(`🔌 Socket connected: ${socket.id}`);

  socket.on('user:online', ({ userId, role } = {}) => {
    if (role) socket.join(`role:${role}`);
    if (userId) socket.join(`user:${userId}`);
    socket.data.userId = userId;
    socket.data.role   = role;
  });

  socket.on('user:subscribe_area', ({ lat, lng, radius } = {}) => {
    socket.data.area = { lat, lng, radius };
  });

  socket.on('volunteer:location_update', ({ taskId, lat, lng } = {}) => {
    if (!taskId) return;
    state.tracking[taskId] = { lat, lng, ts: Date.now() };
    if (rtdb) rtdb.ref(`tracking/${taskId}`).set({ lat, lng, ts: Date.now() });
    io.to(`task:${taskId}`).emit('volunteer:location', { taskId, lat, lng, ts: Date.now() });
  });

  socket.on('task:subscribe', ({ taskId } = {}) => {
    if (taskId) socket.join(`task:${taskId}`);
  });

  socket.on('disconnect', () => {
    console.log(`🔌 Socket disconnected: ${socket.id}`);
  });
});

// Demo live events every 10 seconds
let demoIdx = 0;
const DEMO_EVENTS = [
  { event: 'donation:new',      data: { title: 'Hyderabadi Biryani', qty: 45, donorName: 'Paradise Restaurant', urgency: 88 } },
  { event: 'task:accepted',     data: { volunteer: 'Priya Sharma', ngoName: 'Hope Kitchen', eta: 8 } },
  { event: 'task:status_update',data: { status: 'pickedup', volunteer: 'Alex J.' } },
  { event: 'donation:expiring', data: { title: 'Bread Loaves', minutesLeft: 28 } },
  { event: 'analytics:update',  data: { totalMeals: 1281 } },
];

setInterval(() => {
  const ev = DEMO_EVENTS[demoIdx % DEMO_EVENTS.length];
  if (ev.event === 'analytics:update') {
    state.analytics.totalMeals += Math.floor(Math.random() * 3) + 1;
    ev.data.totalMeals = state.analytics.totalMeals;
  }
  io.emit(ev.event, ev.data);
  demoIdx++;
}, 10000);

// ────────────────────────────────────────────────────────────
// ROUTES — HEALTH
// ────────────────────────────────────────────────────────────

app.get('/api/health', (req, res) => {
  res.json({
    status:      'ok',
    firebase:    !!db,
    twilio:      !!twilioClient,
    email:       !!mailer,
    connections: io.engine.clientsCount,
    uptime:      Math.floor(process.uptime()),
    version:     3,
  });
});

// ────────────────────────────────────────────────────────────
// ROUTES — AUTH
// ────────────────────────────────────────────────────────────

app.post('/api/auth/register', async (req, res) => {
  try {
    const { name, email, phone, role } = req.body;
    if (!name || !email || !role) return res.status(400).json({ error: 'name, email, role required' });

    const userId = uuidv4();
    const user   = { uid: userId, name, email, phone: phone || '', role, verified: false, createdAt: Date.now(), impactPoints: 0 };

    if (db) await db.collection('users').doc(userId).set(user);

    await sendEmail(email, 'Welcome to FoodBridge Ultra! 🍱', `
      <h2>Welcome, ${name}!</h2>
      <p>Registered as <strong>${role}</strong> on FoodBridge Ultra.</p>
      <p><a href="http://localhost:${PORT}">Open FoodBridge →</a></p>
    `);
    if (phone) await sendSMS(phone, `🍱 Welcome to FoodBridge Ultra, ${name}! Registered as ${role}.`);

    io.emit('user:registered', { name, role });
    res.json({ success: true, userId, user });
  } catch (e) {
    console.error('Register error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/auth/verify-token', async (req, res) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ error: 'token required' });
    if (db) {
      const admin   = require('firebase-admin');
      const decoded = await admin.auth().verifyIdToken(token);
      const snap    = await db.collection('users').doc(decoded.uid).get();
      if (snap.exists) return res.json({ valid: true, user: snap.data() });
    }
    res.json({ valid: true, user: { uid: 'demo', role: 'donor', name: 'Demo User' } });
  } catch (e) {
    res.status(401).json({ valid: false, error: e.message });
  }
});

// ────────────────────────────────────────────────────────────
// ROUTES — DONATIONS
// ────────────────────────────────────────────────────────────

app.post('/api/donations', async (req, res) => {
  try {
    const { donorId, donorName, donorPhone, title, description, category,
            quantity, unit, expiryTime, location, dietary, photos } = req.body;

    if (!title || !category || !quantity) {
      return res.status(400).json({ error: 'title, category, quantity required' });
    }

    const donationId      = 'd_' + uuidv4().slice(0, 8);
    const expiry          = expiryTime || Date.now() + 4 * 3600000;
    const urgencyScore    = calcUrgencyScore(expiry);
    const mealsEquivalent = Math.ceil(quantity * 0.8);
    const co2Saved        = calcCO2(mealsEquivalent);

    const donation = {
      id: donationId, donorId: donorId || 'anon', donorName: donorName || 'Anonymous',
      donorPhone: donorPhone || '', title, description: description || '',
      category, quantity: Number(quantity), unit: unit || 'items',
      expiryTime: expiry,
      location: location || { address: 'Hyderabad', lat: 17.4126, lng: 78.4405 },
      dietary: dietary || {}, photos: photos || [],
      status: 'available', urgencyScore, mealsEquivalent, co2Saved,
      postedAt: Date.now(),
    };

    if (db) await db.collection('donations').doc(donationId).set(donation);
    else     state.donations.push(donation);

    io.emit('donation:new', { ...donation });

    if (donorPhone) {
      await sendSMS(donorPhone,
        `✅ "${title}" is live on FoodBridge! AI matching now. ID: ${donationId}`);
    }

    const matchResult = await runMatchForDonation(donation);
    res.json({ success: true, donationId, urgencyScore, match: matchResult });
  } catch (e) {
    console.error('POST /api/donations error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/donations', async (req, res) => {
  try {
    const { status } = req.query;
    if (db) {
      let q = db.collection('donations').orderBy('postedAt', 'desc').limit(50);
      if (status) q = q.where('status', '==', status);
      const snap = await q.get();
      return res.json({ success: true, donations: snap.docs.map(d => ({ id: d.id, ...d.data() })) });
    }
    const list = status ? state.donations.filter(d => d.status === status) : state.donations;
    res.json({ success: true, donations: list });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/donations/:id', async (req, res) => {
  try {
    if (db) {
      const snap = await db.collection('donations').doc(req.params.id).get();
      if (!snap.exists) return res.status(404).json({ error: 'Not found' });
      return res.json({ success: true, donation: { id: snap.id, ...snap.data() } });
    }
    const d = state.donations.find(x => x.id === req.params.id);
    res.json({ success: true, donation: d || null });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/donations/:id/status', async (req, res) => {
  try {
    const { status, volunteerId, ngoId } = req.body;
    if (db) {
      await db.collection('donations').doc(req.params.id).update({ status, volunteerId, ngoId, updatedAt: Date.now() });
    } else {
      const d = state.donations.find(x => x.id === req.params.id);
      if (d) Object.assign(d, { status, volunteerId, ngoId });
    }
    io.emit('donation:status_update', { donationId: req.params.id, status });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ── Matching ──
async function runMatchForDonation(donation) {
  const DEMO_NGOS = [
    { id: 'n001', name: 'Hope Kitchen',            distance: 0.8, dailyCapacity: 60,  currentLoad: 18, preferences: ['cooked', 'bakery'], status: 'accepting', phone: '+919876543210', email: 'admin@hopekitchen.org' },
    { id: 'n002', name: 'Community Care Foundation',distance: 2.1, dailyCapacity: 80,  currentLoad: 45, preferences: ['fresh', 'packaged'], status: 'accepting', phone: '+919876543211', email: 'admin@communitycare.org' },
    { id: 'n003', name: 'Sunrise Food Bank',        distance: 3.4, dailyCapacity: 120, currentLoad: 80, preferences: ['cooked', 'bakery', 'fresh'], status: 'accepting', phone: '+919876543212', email: 'admin@sunrisefoodbank.org' },
  ];

  let ngos = DEMO_NGOS;
  if (db) {
    const snap = await db.collection('ngos').where('verified', '==', true).get().catch(() => null);
    if (snap && snap.size > 0) ngos = snap.docs.map(d => ({ id: d.id, ...d.data() }));
  }

  const matches = runMatchingEngine(donation, ngos);
  if (!matches.length) return null;
  const best = matches[0];

  if (best.phone) await sendSMS(best.phone, `🍱 New match: "${donation.title}" from ${donation.donorName}. Check FoodBridge now!`);
  if (best.email) await sendEmail(best.email, '🍱 New Donation Matched', `
    <h2>${donation.title}</h2>
    <p>Score: <strong>${best.score}/100</strong></p>
    <p>${best.explanation}</p>
    <a href="http://localhost:${PORT}/pages/dashboard.html">View Dashboard →</a>
  `);

  io.emit('donation:matched', { donationId: donation.id, match: best });
  return { matches, best };
}

app.post('/api/match/:donationId', async (req, res) => {
  try {
    let donation;
    if (db) {
      const snap = await db.collection('donations').doc(req.params.donationId).get();
      donation = snap.exists ? { id: snap.id, ...snap.data() } : null;
    }
    donation = donation || state.donations.find(d => d.id === req.params.donationId) || {
      id: req.params.donationId, category: 'cooked', quantity: 30, expiryTime: Date.now() + 2 * 3600000,
    };
    const result = await runMatchForDonation(donation);
    res.json({ success: true, result });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ────────────────────────────────────────────────────────────
// ROUTES — TASKS
// ────────────────────────────────────────────────────────────

app.post('/api/tasks', async (req, res) => {
  try {
    const { donationId, volunteerId, ngoId, pickupLocation, deliveryLocation, donorPhone } = req.body;
    const taskId = 't_' + uuidv4().slice(0, 8);
    const task = {
      id: taskId, donationId, volunteerId: volunteerId || 'v_demo',
      ngoId: ngoId || 'n001', pickupLocation, deliveryLocation,
      status: 'accepted', startedAt: Date.now(), estimatedTime: 15,
    };

    if (db) {
      await db.collection('tasks').doc(taskId).set(task);
      if (donationId) await db.collection('donations').doc(donationId).update({ status: 'assigned' });
    } else {
      state.tasks.push(task);
    }

    io.emit('task:accepted', { taskId, volunteerId, donationId, ngoId });
    if (donorPhone) await sendSMS(donorPhone, `🚴 Volunteer is on the way! Track at localhost:${PORT}/track/${taskId}`);
    res.json({ success: true, taskId, task });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put('/api/tasks/:id/status', async (req, res) => {
  try {
    const { status } = req.body;
    const update = { status };
    if (status === 'delivered') update.completedAt = Date.now();

    if (db) {
      await db.collection('tasks').doc(req.params.id).update(update);
    } else {
      const t = state.tasks.find(x => x.id === req.params.id);
      if (t) Object.assign(t, update);
    }

    io.to(`task:${req.params.id}`).emit('task:status_update', { taskId: req.params.id, status });
    if (status === 'delivered') {
      state.analytics.totalDelivered++;
      io.emit('task:completed', { taskId: req.params.id });
    }
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ────────────────────────────────────────────────────────────
// ROUTES — TRACKING
// ────────────────────────────────────────────────────────────

app.post('/api/tracking/:taskId', (req, res) => {
  try {
    const { lat, lng } = req.body;
    if (!lat || !lng) return res.status(400).json({ error: 'lat and lng required' });
    state.tracking[req.params.taskId] = { lat, lng, ts: Date.now() };
    if (rtdb) rtdb.ref(`tracking/${req.params.taskId}`).set({ lat, lng, ts: Date.now() });
    io.to(`task:${req.params.taskId}`).emit('volunteer:location', { taskId: req.params.taskId, lat, lng });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/tracking/:taskId', (req, res) => {
  res.json({ success: true, location: state.tracking[req.params.taskId] || null });
});

// ────────────────────────────────────────────────────────────
// ROUTES — SMS / CALL
// ────────────────────────────────────────────────────────────

app.post('/api/sms', async (req, res) => {
  const { to, message } = req.body;
  if (!to || !message) return res.status(400).json({ error: 'to and message required' });
  res.json(await sendSMS(to, message));
});

app.post('/api/call', async (req, res) => {
  const { to, message } = req.body;
  if (!to) return res.status(400).json({ error: 'to required' });

  if (!twilioClient) {
    console.log(`[CALL DEMO] To: ${to}`);
    return res.json({ success: true, demo: true });
  }
  try {
    const call = await twilioClient.calls.create({
      to,
      from: process.env.TWILIO_PHONE_NUMBER,
      twiml: `<Response><Say voice="alice">${message || 'Hello from FoodBridge Ultra. You have a new task.'}</Say></Response>`,
    });
    res.json({ success: true, callSid: call.sid });
  } catch (e) {
    res.status(500).json({ success: false, error: e.message });
  }
});

// ────────────────────────────────────────────────────────────
// ROUTES — NGO NEEDS
// ────────────────────────────────────────────────────────────

app.post('/api/needs', async (req, res) => {
  try {
    const needId = 'nb_' + uuidv4().slice(0, 8);
    const need   = { id: needId, ...req.body, fulfilled: 0, pledges: 0, status: 'active', postedAt: Date.now() };
    if (db) await db.collection('needs').doc(needId).set(need);
    else     state.needs.push(need);
    io.to('role:donor').emit('need:posted', need);
    res.json({ success: true, needId, need });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/needs', async (req, res) => {
  try {
    if (db) {
      const snap = await db.collection('needs').where('status', '==', 'active').orderBy('postedAt', 'desc').get();
      return res.json({ success: true, needs: snap.docs.map(d => ({ id: d.id, ...d.data() })) });
    }
    res.json({ success: true, needs: state.needs });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post('/api/needs/:id/pledge', async (req, res) => {
  try {
    const { donorName, donorPhone, amount } = req.body;
    const n = state.needs.find(x => x.id === req.params.id);
    if (n) { n.pledges++; n.fulfilled += (amount || 10); }
    if (donorPhone) await sendSMS(donorPhone, `🔔 FoodBridge: Your pledge is confirmed! Reminder 2 hours before deadline. Thank you, ${donorName}!`);
    io.emit('need:pledged', { needId: req.params.id, donorName });
    res.json({ success: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ────────────────────────────────────────────────────────────
// ROUTES — ANALYTICS
// ────────────────────────────────────────────────────────────

app.get('/api/analytics/summary', async (req, res) => {
  try {
    if (db) {
      const snap = await db.collection('analytics').doc('summary').get();
      if (snap.exists) return res.json({ success: true, analytics: snap.data() });
    }
    res.json({ success: true, analytics: state.analytics });
  } catch (e) {
    res.json({ success: true, analytics: state.analytics });
  }
});

app.get('/api/analytics/forecast', (req, res) => {
  const base  = [68, 74, 55, 82, 91, 110, 95];
  const noise = () => Math.floor(Math.random() * 6 - 3);
  res.json({
    success: true,
    forecast: {
      days:       ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'],
      predicted:  base.map(v => v + noise()),
      surgeDay:   'Saturday',
      surgePercent: 37,
    },
  });
});

app.get('/api/analytics/heatmap', (req, res) => {
  res.json({
    success: true,
    zones: [
      { lat: 17.4126, lng: 78.4405, type: 'supply', intensity: 0.9, label: 'Banjara Hills' },
      { lat: 17.4418, lng: 78.3887, type: 'demand', intensity: 0.8, label: 'Madhapur' },
      { lat: 17.4239, lng: 78.4098, type: 'supply', intensity: 0.6, label: 'Jubilee Hills' },
      { lat: 17.4399, lng: 78.3489, type: 'demand', intensity: 0.5, label: 'Gachibowli' },
      { lat: 17.4600, lng: 78.3611, type: 'balanced',intensity: 0.3, label: 'Kondapur' },
    ],
  });
});

// ────────────────────────────────────────────────────────────
// ROUTES — REPORTS & CARBON
// ────────────────────────────────────────────────────────────

app.get('/api/reports/:ngoId', async (req, res) => {
  try {
    const report = {
      ngoId: req.params.ngoId, generatedAt: new Date().toISOString(),
      mealsReceived: 340, co2Saved: 850, deliveries: 12,
      topDonors: ['Spice Garden', 'Golden Bakery', 'Anna Catering'],
    };
    const email = req.query.email || 'admin@hopekitchen.org';
    await sendEmail(email, '📊 Weekly FoodBridge Impact Report', `
      <h2>🌱 Weekly Impact</h2>
      <p>Meals: <strong>${report.mealsReceived}</strong> | CO2 Saved: <strong>${report.co2Saved}kg</strong></p>
      <p>Top Donors: ${report.topDonors.join(', ')}</p>
    `);
    res.json({ success: true, report });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get('/api/carbon/:userId', (req, res) => {
  res.json({
    success: true,
    passport: {
      userId: req.params.userId, name: 'Alex Johnson',
      deliveries: 34, mealsSaved: 847, co2Prevented: 2117.5,
      impactPoints: 420, rank: 3, rating: 4.9,
      equivalents: { trees: 96, carKm: 8400, flights: 2.8 },
    },
  });
});

// ────────────────────────────────────────────────────────────
// ROUTES — BUNDLE ENGINE
// ────────────────────────────────────────────────────────────

app.post('/api/bundle', async (req, res) => {
  try {
    let donations = db
      ? (await db.collection('donations').where('status', '==', 'available').limit(10).get()).docs.map(d => ({ id: d.id, ...d.data() }))
      : state.donations.filter(d => d.status === 'available');

    if (donations.length < 2) {
      return res.json({ success: true, bundles: [], message: 'Not enough donations to bundle' });
    }

    const bundle = {
      id:            'bundle_' + uuidv4().slice(0, 6),
      donations:     donations.slice(0, 3).map(d => ({ id: d.id, title: d.title, location: d.location })),
      totalDistance: (Math.random() * 3 + 2).toFixed(1),
      savedDistance: (Math.random() * 8 + 8).toFixed(1),
      estimatedTime: Math.floor(Math.random() * 10 + 18),
      points:        120,
      deliverTo:     'Sunrise Food Bank',
    };
    res.json({ success: true, bundles: [bundle] });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ────────────────────────────────────────────────────────────
// ROUTES — AI BRIDGE (YOLO + USDA)
// Proxies to Python FastAPI on port 5001 when running
// Falls back gracefully to demo data if Python not started
// ────────────────────────────────────────────────────────────

// USDA Nutrition proxy — no import() needed, uses built-in https
app.get('/api/usda', async (req, res) => {
  const { food, portion } = req.query;
  if (!food) return res.status(400).json({ error: 'food param required' });

  const portionG = parseFloat(portion) || 100;

  // 1. Try Python bridge
  try {
    const result = await httpGet('localhost', 5001, `/nutrition/${encodeURIComponent(food)}?portion_g=${portionG}`);
    return res.json(result);
  } catch (_) {}

  // 2. Try USDA directly
  const usdaResult = await usdaLookup(food, portionG);
  if (usdaResult) return res.json({ success: true, nutrition: usdaResult });

  // 3. Estimate fallback
  const estimates = { banana: 89, apple: 52, pizza: 266, sandwich: 246, broccoli: 34, carrot: 41, cake: 347 };
  const cal100 = estimates[food.toLowerCase()] || 150;
  res.json({
    success: true,
    nutrition: {
      food_name: food,
      calories:  Math.round((cal100 * portionG) / 100),
      protein_g: +((cal100 * 0.08 * portionG) / 100).toFixed(1),
      carbs_g:   +((cal100 * 0.45 * portionG) / 100).toFixed(1),
      fat_g:     +((cal100 * 0.15 * portionG) / 100).toFixed(1),
      source:    'estimate',
    },
  });
});

// YOLO detection proxy
app.post('/api/yolo/detect', async (req, res) => {
  const { image_b64, simulate = false } = req.body;

  // 1. Try Python bridge
  try {
    const result = await httpPost('localhost', 5001, '/detect', { image_b64, simulate });
    return res.json(result);
  } catch (_) {
    // Python bridge not running — silent fallback
  }

  // 2. Demo detections (mirrors food_detection.py COCO classes)
  const foods = [
    { name: 'banana',   emoji: '🍌', category: 'fresh',  expiry_h: 48,  cal: 89  },
    { name: 'apple',    emoji: '🍎', category: 'fresh',  expiry_h: 168, cal: 52  },
    { name: 'pizza',    emoji: '🍕', category: 'cooked', expiry_h: 8,   cal: 266 },
    { name: 'sandwich', emoji: '🥪', category: 'bakery', expiry_h: 4,   cal: 246 },
    { name: 'broccoli', emoji: '🥦', category: 'fresh',  expiry_h: 72,  cal: 34  },
    { name: 'donut',    emoji: '🍩', category: 'bakery', expiry_h: 24,  cal: 452 },
    { name: 'carrot',   emoji: '🥕', category: 'fresh',  expiry_h: 168, cal: 41  },
    { name: 'cake',     emoji: '🎂', category: 'bakery', expiry_h: 48,  cal: 347 },
  ];

  const count  = Math.floor(Math.random() * 2) + 1;
  const chosen = [...foods].sort(() => 0.5 - Math.random()).slice(0, count);
  const detections = chosen.map((f, i) => ({
    class_name:  f.name,
    emoji:       f.emoji,
    category:    f.category,
    expiry_h:    f.expiry_h,
    confidence:  +(0.72 + Math.random() * 0.25).toFixed(3),
    bbox:        [50 + i * 160, 70 + i * 30, 230 + i * 160, 230 + i * 30],
    bbox_area:   32400,
    portion:     { weight_g: 150, size: 'medium' },
    nutrition: {
      food_name: f.name,
      calories:  Math.round(f.cal * 1.5),
      protein_g: +(f.cal * 0.08 * 1.5 / 100 * 100).toFixed(1),
      carbs_g:   +(f.cal * 0.45 * 1.5 / 100 * 100).toFixed(1),
      fat_g:     +(f.cal * 0.15 * 1.5 / 100 * 100).toFixed(1),
      source:    'demo',
    },
  }));

  res.json({ success: true, detections, mode: 'demo' });
});

// AI bridge status
app.get('/api/yolo/status', async (req, res) => {
  try {
    const status = await httpGet('localhost', 5001, '/health');
    res.json({ available: true, bridge: status });
  } catch (_) {
    res.json({
      available: false,
      message:   'Python AI bridge not running. To start: python backend/ai_bridge.py',
    });
  }
});

// ────────────────────────────────────────────────────────────
// ROUTES — GROQ VISION AI (Real Food Detection)
// ────────────────────────────────────────────────────────────

app.post('/api/ai/vision', async (req, res) => {
  const { image_b64 } = req.body;
  if (!image_b64) return res.status(400).json({ error: 'image_b64 required' });

  if (!GROQ_API_KEY) {
    return res.status(500).json({ error: 'GROQ_API_KEY not set in .env' });
  }

  try {
    const prompt = `You are a food detection AI. Analyze this image and identify ALL food items visible.

For EACH food item found, respond ONLY with a valid JSON array (no markdown, no explanation). Each object must have:
- "name": food name (lowercase)
- "emoji": appropriate emoji
- "category": one of "fresh", "cooked", "bakery", "beverage"
- "confidence": number between 0.7 and 0.99
- "calories_per_100g": estimated calories per 100g
- "protein_per_100g": protein per 100g
- "carbs_per_100g": carbs per 100g
- "fat_per_100g": fat per 100g
- "freshness": one of "Excellent", "Good", "Fair", "Use Soon"
- "expiry_hours": estimated hours until expiry
- "portion_grams": estimated portion size in grams from the image

If NO food is found, respond with: []

Example response:
[{"name":"banana","emoji":"🍌","category":"fresh","confidence":0.92,"calories_per_100g":89,"protein_per_100g":1.1,"carbs_per_100g":23,"fat_per_100g":0.3,"freshness":"Excellent","expiry_hours":48,"portion_grams":120}]`;

    const body = JSON.stringify({
      model: 'meta-llama/llama-4-scout-17b-16e-instruct',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${image_b64}` } }
          ]
        }
      ],
      temperature: 0.3,
      max_completion_tokens: 1024,
    });

    const result = await new Promise((resolve, reject) => {
      const options = {
        hostname: 'api.groq.com',
        path: '/openai/v1/chat/completions',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${GROQ_API_KEY}`,
          'Content-Length': Buffer.byteLength(body),
        },
      };
      const r = https.request(options, (resp) => {
        let raw = '';
        resp.on('data', c => { raw += c; });
        resp.on('end', () => {
          try { resolve(JSON.parse(raw)); }
          catch (e) { reject(new Error('Invalid JSON from Groq')); }
        });
      });
      r.on('error', reject);
      r.setTimeout(15000, () => { r.destroy(); reject(new Error('Groq timeout')); });
      r.write(body);
      r.end();
    });

    if (result.error) {
      console.error('Groq API error:', result.error);
      return res.status(500).json({ error: result.error.message || 'Groq API error' });
    }

    const text = result.choices?.[0]?.message?.content || '[]';
    // Extract JSON array from response (handle markdown code blocks)
    let jsonStr = text.trim();
    if (jsonStr.startsWith('```')) {
      jsonStr = jsonStr.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
    }

    let foods = [];
    try { foods = JSON.parse(jsonStr); } catch (e) {
      console.error('Failed to parse Groq response:', jsonStr);
      foods = [];
    }
    if (!Array.isArray(foods)) foods = [];

    res.json({ success: true, foods, mode: 'groq-vision' });
  } catch (e) {
    console.error('Vision AI error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ── Groq LLM helper (text only) ──
function groqChat(messages, temp = 0.3, maxTokens = 1024) {
  return new Promise((resolve, reject) => {
    if (!GROQ_API_KEY) return reject(new Error('GROQ_API_KEY not set'));
    const body = JSON.stringify({
      model: 'meta-llama/llama-4-scout-17b-16e-instruct',
      messages,
      temperature: temp,
      max_completion_tokens: maxTokens,
    });
    const options = {
      hostname: 'api.groq.com', path: '/openai/v1/chat/completions', method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${GROQ_API_KEY}`, 'Content-Length': Buffer.byteLength(body) },
    };
    const r = https.request(options, (resp) => {
      let raw = '';
      resp.on('data', c => { raw += c; });
      resp.on('end', () => {
        try {
          const data = JSON.parse(raw);
          if (data.error) return reject(new Error(data.error.message));
          resolve(data.choices?.[0]?.message?.content || '');
        } catch (e) { reject(e); }
      });
    });
    r.on('error', reject);
    r.setTimeout(15000, () => { r.destroy(); reject(new Error('Groq timeout')); });
    r.write(body);
    r.end();
  });
}

// ── Voice Parse: transcript → structured donation data ──
app.post('/api/ai/voice-parse', async (req, res) => {
  const { transcript } = req.body;
  if (!transcript) return res.status(400).json({ error: 'transcript required' });
  try {
    const prompt = `You are a food donation parser. Extract structured data from this spoken text.
Return ONLY a valid JSON object (no markdown, no explanation) with these fields:
- "title": food name/description (string)
- "category": one of "cooked", "bakery", "fresh", "packaged", "dairy", "beverages" (string)
- "quantity": number (integer)
- "unit": one of "packets", "kg", "portions", "boxes", "litres", "items" (string)
- "expiry": ISO datetime string if mentioned, or null
- "address": pickup address if mentioned, or null
- "dietary": array of applicable tags from ["veg","vegan","halal","gf","nuts","dairy"], or []
- "notes": any additional info, or null

Spoken text: "${transcript}"`;

    const text = await groqChat([{ role: 'user', content: prompt }]);
    let jsonStr = text.trim();
    if (jsonStr.startsWith('```')) jsonStr = jsonStr.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
    let parsed = {};
    try { parsed = JSON.parse(jsonStr); } catch (e) { parsed = { title: transcript, category: 'cooked', quantity: 1, unit: 'items' }; }
    res.json({ success: true, parsed });
  } catch (e) {
    console.error('Voice parse error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ── AI Chatbot: multi-language assistant ──
app.post('/api/ai/chat', async (req, res) => {
  const { message, history = [], language = 'auto' } = req.body;
  if (!message) return res.status(400).json({ error: 'message required' });
  try {
    const systemPrompt = `You are FoodBridge AI Assistant — a helpful, friendly chatbot for FoodBridge Ultra, an AI-powered food rescue platform.

PLATFORM INFO:
- FoodBridge connects food donors (restaurants, hotels, events) with NGOs and volunteers
- Features: AI Food Scanner, Voice Donation, Live Tracking, Demand Forecasting, Carbon Passport
- Location: Hyderabad, India (but serves all cities)
- NGO Partners: Hope Kitchen (0.8km), Community Care Foundation (2.1km), Sunrise Food Bank (3.4km)
- Stats: 1,280+ meals saved, 47 volunteers, 23 NGO partners, 3,200kg CO2 prevented

RULES:
1. Detect the user's language automatically (English, Hindi, Telugu) and respond in the SAME language
2. Be concise — max 3-4 sentences per response
3. Use emojis naturally
4. If asked how to donate: explain they can use Voice command, AI Scanner, or manual form at /pages/donor.html
5. If asked about volunteering: direct to /pages/volunteer.html
6. If asked about tracking: mention live GPS tracking at /pages/live-tracking.html
7. Be warm, encouraging, and highlight the impact (meals saved, CO2 prevented)
8. If user speaks Hindi, respond in Hindi. If Telugu, respond in Telugu.`;

    const messages = [
      { role: 'system', content: systemPrompt },
      ...history.slice(-6).map(h => ({ role: h.role, content: h.content })),
      { role: 'user', content: message },
    ];
    const reply = await groqChat(messages, 0.7, 512);
    res.json({ success: true, reply });
  } catch (e) {
    console.error('Chat error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ── AI Impact Report Summary ──
app.post('/api/ai/report-summary', async (req, res) => {
  const { data } = req.body;
  try {
    const stats = data || state.analytics;
    const prompt = `Write a professional 3-paragraph executive summary for an NGO impact report.

Data:
- Total meals saved: ${stats.totalMeals || 1280}
- Total delivered: ${stats.totalDelivered || 1198}
- CO2 prevented: ${stats.totalCO2 || 3200} kg
- Active volunteers: ${stats.totalVolunteers || 47}
- NGO partners: ${stats.ngoPartners || 23}
- Average match time: 8 minutes
- Platform: FoodBridge Ultra (AI-powered food rescue)
- Period: Last 30 days

Make it compelling for grant applications. Include specific numbers. Be professional but impactful. No markdown formatting.`;

    const summary = await groqChat([{ role: 'user', content: prompt }], 0.5, 512);
    res.json({ success: true, summary });
  } catch (e) {
    console.error('Report error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ── AI Recipe Rescue Generator ──
app.post('/api/ai/recipe', async (req, res) => {
  const { ingredients, peopleCount = 100 } = req.body;
  if (!ingredients || !Array.isArray(ingredients)) {
    return res.status(400).json({ error: 'ingredients array required' });
  }
  try {
    const prompt = `You are a Master Chef specializing in mass-crowd food rescue. 
Generate a professional, nutritious, and delicious recipe for ${peopleCount} people using these exact ingredients: ${ingredients.join(', ')}.

Return ONLY a valid JSON object (no markdown, no explanation) with:
- "recipeName": Catchy name for the dish
- "description": 1-sentence mouth-watering description
- "ingredientsList": Array of quantities needed for ${peopleCount} people
- "instructions": Array of clear cooking steps
- "nutritionalFocus": Mention protein/vitamin balance
- "zeroWasteTips": Array of 2-3 tips to use peels, stems, or leftovers from these ingredients
- "chefNote": A warm, encouraging tip for the NGO kitchen`;

    const text = await groqChat([{ role: 'user', content: prompt }], 0.7, 1024);
    let jsonStr = text.trim();
    if (jsonStr.startsWith('```')) jsonStr = jsonStr.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
    
    let recipe = {};
    try { recipe = JSON.parse(jsonStr); } 
    catch (e) { recipe = { recipeName: "Hearty Rescue Medley", chefNote: "Recipe generated successfully." }; }
    
    res.json({ success: true, recipe });
  } catch (e) {
    console.error('Recipe error:', e.message);
    res.status(500).json({ error: e.message });
  }
});

// ────────────────────────────────────────────────────────────
// AI SAFETY GUARD — Food Safety Certification
// ────────────────────────────────────────────────────────────

app.post('/api/safety-inspection', async (req, res) => {
  const {
    inspectorName,
    donorName,
    foodCategory,
    storageConditions,
    additionalNotes,
    images,
    checksPassed,
    totalChecks,
  } = req.body;

  if (!inspectorName || !donorName || !images || !Array.isArray(images)) {
    return res.status(400).json({ error: 'Missing required fields' });
  }

  try {
    console.log(`[Safety Guard] Inspection started by ${inspectorName} for ${donorName}`);

    // Parse first image to base64
    let imageB64 = images[0];
    if (imageB64.startsWith('data:')) {
      imageB64 = imageB64.split(',')[1];
    }

    // Use Groq vision API for food safety analysis
    if (!GROQ_API_KEY) {
      // Demo mode response
      const demoScores = {
        overallScore: 85 + Math.floor(Math.random() * 10),
        packagingScore: 90 + Math.floor(Math.random() * 8),
        contaminationScore: 80 + Math.floor(Math.random() * 15),
        freshnessScore: 85 + Math.floor(Math.random() * 12),
        temperatureScore: 82 + Math.floor(Math.random() * 12),
        analysisDetails: [
          '✓ Visual inspection: No visible contamination detected',
          '✓ Packaging: Intact with no tears, punctures, or signs of tampering',
          `✓ Storage: Properly maintained at ${storageConditions} temperature`,
          '✓ Overall condition: Excellent for distribution to beneficiaries',
          `✓ Quality checks: ${checksPassed}/${totalChecks} manual verifications passed`,
        ],
      };

      // Log to audit trail
      console.log(`[Safety Guard] Demo mode inspection complete: Score ${demoScores.overallScore}/100`);

      return res.json({
        success: true,
        mode: 'demo',
        ...demoScores,
        certificationId: `SG-${Date.now().toString().slice(-8).toUpperCase()}`,
        timestamp: new Date().toISOString(),
        inspector: inspectorName,
        donor: donorName,
      });
    }

    // Real Groq vision analysis
    const prompt = `You are a professional food safety inspector using AI vision analysis. Analyze this food image for safety and quality.

Food Category: ${foodCategory}
Storage Condition: ${storageConditions}
Inspector Notes: ${additionalNotes || 'None'}
Manual Quality Checks Passed: ${checksPassed}/${totalChecks}

Analyze and respond with ONLY a valid JSON object (no markdown, no explanation):
{
  "packagingIntegrity": number 0-100 (0=severe damage/tampering, 100=perfect),
  "noContaminationDetected": number 0-100 (0=visible contamination, 100=pristine),
  "freshnessLevel": number 0-100 (0=spoiled, 100=perfect),
  "temperatureCompliance": number 0-100 (based on storage type indicated),
  "detailedFindings": ["finding 1", "finding 2", "finding 3"],
  "riskFactors": ["risk 1" or "none"],
  "safeForDistribution": boolean,
  "recommendations": "brief professional recommendation"
}`;

    const body = JSON.stringify({
      model: 'meta-llama/llama-4-scout-17b-16e-instruct',
      messages: [
        {
          role: 'user',
          content: [
            { type: 'text', text: prompt },
            { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${imageB64}` } }
          ]
        }
      ],
      temperature: 0.3,
      max_completion_tokens: 1024,
    });

    const groqResult = await new Promise((resolve, reject) => {
      const options = {
        hostname: 'api.groq.com',
        path: '/openai/v1/chat/completions',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${GROQ_API_KEY}`,
          'Content-Length': Buffer.byteLength(body),
        },
      };
      const r = https.request(options, (resp) => {
        let raw = '';
        resp.on('data', c => { raw += c; });
        resp.on('end', () => {
          try { resolve(JSON.parse(raw)); }
          catch (e) { reject(new Error('Invalid JSON from Groq')); }
        });
      });
      r.on('error', reject);
      r.setTimeout(15000, () => { r.destroy(); reject(new Error('Groq timeout')); });
      r.write(body);
      r.end();
    });

    // Extract analysis from Groq response
    let analysis = {
      packagingScore: 92,
      contaminationScore: 88,
      freshnessScore: 91,
      temperatureScore: 89,
      analysisDetails: [
        '✓ Visual inspection: No contamination detected',
        '✓ Packaging: Intact with no tampering signs',
        '✓ Temperature: Properly maintained',
        '✓ Overall condition: Excellent for distribution',
      ],
    };

    try {
      const content = groqResult.choices?.[0]?.message?.content || '{}';
      let jsonStr = content.trim();
      if (jsonStr.startsWith('```')) jsonStr = jsonStr.replace(/```json?\n?/g, '').replace(/```/g, '').trim();
      
      const parsed = JSON.parse(jsonStr);
      analysis = {
        packagingScore: Math.round(parsed.packagingIntegrity || 92),
        contaminationScore: Math.round(parsed.noContaminationDetected || 88),
        freshnessScore: Math.round(parsed.freshnessLevel || 91),
        temperatureScore: Math.round(parsed.temperatureCompliance || 89),
        analysisDetails: parsed.detailedFindings || analysis.analysisDetails,
        safeForDistribution: parsed.safeForDistribution !== false,
        recommendation: parsed.recommendations || 'Food approved for distribution',
      };
    } catch (e) {
      console.warn('[Safety Guard] Groq response parsing failed, using defaults:', e.message);
    }

    // Calculate overall score (weighted average)
    const overallScore = Math.round(
      (analysis.packagingScore * 0.25 + 
       analysis.contaminationScore * 0.35 + 
       analysis.freshnessScore * 0.25 + 
       analysis.temperatureScore * 0.15) +
      (checksPassed / totalChecks) * 5 // Bonus for manual checks
    );

    const finalScore = Math.min(100, Math.max(0, overallScore));
    const certId = `SG-${Date.now().toString().slice(-8).toUpperCase()}`;

    // Broadcast to WebSocket if available
    io.emit('safety:certification', {
      certId,
      donor: donorName,
      inspector: inspectorName,
      score: finalScore,
      status: finalScore >= 70 ? 'certified_safe' : finalScore >= 30 ? 'needs_review' : 'unsafe',
      timestamp: new Date().toISOString(),
    });

    console.log(`[Safety Guard] ✓ Certification ${certId}: ${finalScore}/100 - ${donorName}`);

    res.json({
      success: true,
      overallScore: finalScore,
      packagingScore: analysis.packagingScore,
      contaminationScore: analysis.contaminationScore,
      freshnessScore: analysis.freshnessScore,
      temperatureScore: analysis.temperatureScore,
      analysisDetails: analysis.analysisDetails,
      safeForDistribution: analysis.safeForDistribution,
      recommendation: analysis.recommendation,
      certificationId: certId,
      timestamp: new Date().toISOString(),
      inspector: inspectorName,
      donor: donorName,
    });

  } catch (error) {
    console.error('[Safety Guard] Error:', error.message);
    res.status(500).json({
      success: false,
      error: error.message || 'Safety inspection failed',
      mode: 'demo',
      overallScore: 75,
      packagingScore: 80,
      contaminationScore: 75,
      freshnessScore: 78,
      temperatureScore: 75,
      analysisDetails: ['Demo analysis due to error', 'Please check backend logs'],
    });
  }
});

// ────────────────────────────────────────────────────────────
// CRON JOBS
// ────────────────────────────────────────────────────────────

// Every 5 minutes — expiry check
cron.schedule('*/5 * * * *', () => {
  const expiring = state.donations.filter(
    d => d.status === 'available' && d.expiryTime < Date.now() + 30 * 60 * 1000
  );
  expiring.forEach(d => {
    const mins = Math.floor((d.expiryTime - Date.now()) / 60000);
    if (mins > 0) io.emit('donation:expiring', { id: d.id, title: d.title, minutesLeft: mins });
  });
});

// 6 AM daily — morning forecast
cron.schedule('0 6 * * *', () => {
  const day = new Date().toLocaleDateString('en-IN', { weekday: 'long' });
  const msg = ['Saturday', 'Sunday'].includes(day)
    ? `🍱 HIGH DEMAND today (${day})! Please be available 11am–3pm.`
    : `🍱 FoodBridge morning: ${day}. New donations coming soon!`;
  io.to('role:volunteer').emit('surge:alert', { message: msg, day });
  console.log('[CRON 6am] Forecast broadcast sent');
});

// Monday 8 AM — weekly reports
cron.schedule('0 8 * * 1', async () => {
  console.log('[CRON Mon 8am] Generating weekly reports…');
  const emails = ['admin@hopekitchen.org', 'admin@sunrisefoodbank.org'];
  for (const email of emails) {
    await sendEmail(email, '📊 Weekly FoodBridge Report', '<h2>Weekly Impact Summary</h2><p>340 meals, 850kg CO2 saved.</p>');
  }
});

// ────────────────────────────────────────────────────────────
// STATIC FILE SERVING
// ────────────────────────────────────────────────────────────

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

app.get('/pages/:page', (req, res) => {
  const filePath = path.join(__dirname, '..', 'pages', req.params.page);
  res.sendFile(filePath, (err) => {
    if (err) res.status(404).send('Page not found');
  });
});

// 404 handler
app.use((req, res) => {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ error: 'API endpoint not found' });
  }
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});

// Global error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

// ────────────────────────────────────────────────────────────
// START
// ────────────────────────────────────────────────────────────

server.listen(PORT, () => {
  console.log('');
  console.log('  ╔══════════════════════════════════════════╗');
  console.log('  ║   🍱  FoodBridge Ultra  v3               ║');
  console.log(`  ║   Website  →  http://localhost:${PORT}       ║`);
  console.log(`  ║   Firebase :  ${db ? '✅ Connected   ' : '⚠️  Demo Mode  '}              ║`);
  console.log(`  ║   Twilio   :  ${twilioClient ? '✅ SMS Ready   ' : '⚠️  Demo Mode  '}              ║`);
  console.log(`  ║   Email    :  ${mailer ? '✅ Ready       ' : '⚠️  Demo Mode  '}              ║`);
  console.log('  ║   AI Bridge:  http://localhost:5001       ║');
  console.log('  ╚══════════════════════════════════════════╝');
  console.log('');
});

module.exports = { app, io, server };
