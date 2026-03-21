<div align="center">

# 🍱 FoodBridge Ultra

### *AI-Powered Food Rescue Platform*

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org)
[![Firebase](https://img.shields.io/badge/Firebase-Firestore-FFCA28?style=for-the-badge&logo=firebase&logoColor=black)](https://firebase.google.com)
[![Socket.io](https://img.shields.io/badge/Socket.io-Real--Time-010101?style=for-the-badge&logo=socket.io&logoColor=white)](https://socket.io)
[![Python](https://img.shields.io/badge/Python-AI%20Bridge-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://python.org)
[![License](https://img.shields.io/badge/License-MIT-green?style=for-the-badge)](LICENSE)

**Connecting surplus food to the people who need it — intelligently, instantly, and at scale.**

[🚀 Live Demo](https://github.com/charanvignesh358-ux/Food_Safety_Gaurdrails) • [📖 Docs](#-documentation) • [🤝 Contribute](#-contributing) • [📊 Impact](#-impact)

---

</div>

## 🌍 What is FoodBridge Ultra?

FoodBridge Ultra is a **full-stack AI food rescue platform** that eliminates food waste by connecting restaurants, hotels, and households with verified NGOs and volunteers — in real time.

Every year, **1/3 of all food produced globally is wasted** while **800 million people** go hungry. FoodBridge Ultra bridges that gap using AI-powered food detection, live GPS tracking, voice donations, carbon impact passports, and legal-grade safety certification.

> "From surplus to served — in under 60 minutes."

---

## ✨ Features

### 🤖 AI Camera Food Detection
- Snap a photo of surplus food → instant quantity & quality analysis
- Computer vision via **Groq Llama Vision** + **YOLOv8** local fallback
- Detects food type, estimates servings, flags spoilage risks

### 🛡️ AI Safety Guard
- Legal-grade food safety certification in **< 10 seconds**
- Removes the #1 barrier to restaurant donations: **liability fear**
- 0–100 safety score with contamination, freshness & packaging checks
- Downloadable digital certificate with unique audit ID (`SG-XXXXXXXX`)
- Complete responsibility chain: Donor → Inspector → Timestamp

### 📍 Swiggy-Style Live Tracking
- Real-time GPS tracking for every food delivery
- Socket.io-powered live map updates
- Volunteer ETA, route optimization, status broadcasting

### 🎙️ Voice Donations
- Donate food entirely by voice — hands-free for busy kitchens
- Natural language processing for donation registration
- SMS confirmation via **Twilio**

### 🤝 Smart NGO Matching
- Automatically matches surplus food to nearby NGOs by:
  - Food type compatibility
  - Capacity & storage conditions
  - Real-time needs board
  - Distance & urgency

### 🌱 Carbon Passport
- Track your personal/restaurant carbon savings from each donation
- Visual impact report: CO₂ offset, meals rescued, water saved
- Shareable social badges

### 🍲 Recipe Rescue Engine
- AI suggests recipes from near-expiry ingredients
- Reduces waste before it even becomes a donation

### 💬 AI Chatbot
- 24/7 in-app assistant for donors, volunteers & NGOs
- Answers questions, guides donations, escalates to admins

### 📊 Admin Dashboard
- Full oversight: donations, deliveries, NGOs, volunteers
- Safety certifications, analytics, impact metrics
- Real-time Socket.io event feed

---

## 🏗️ Tech Stack

| Layer | Technology |
|-------|-----------|
| **Frontend** | Vanilla HTML5, CSS3, JavaScript (ES6+) |
| **Backend** | Node.js 18+, Express.js 4 |
| **Database** | Firebase Firestore (NoSQL) |
| **Auth** | Firebase Authentication |
| **Real-Time** | Socket.io 4 |
| **AI / Vision** | Python FastAPI bridge, Groq Llama Vision, YOLOv8 |
| **SMS** | Twilio |
| **Email** | Nodemailer |
| **Security** | Helmet.js, express-rate-limit, CORS |
| **File Uploads** | Multer |
| **Scheduling** | node-cron |

---

## 📁 Project Structure

```
FoodBridge Ultra/
│
├── 📄 index.html                  # Landing page & donor portal
├── 📄 dashboard.html              # Main user dashboard
├── 📄 donor.html                  # Donor registration & food listing
├── 📄 volunteer.html              # Volunteer sign-up & tracking
├── 📄 pitch.html                  # Investor pitch / demo page
│
├── 📂 pages/
│   ├── 🛡️ safety-guard.html      # AI Food Safety Certification
│   ├── 📍 live-tracking.html     # Real-time GPS delivery tracking
│   ├── 🤖 ai-scanner.html        # Camera food detection
│   ├── 💬 ai-chatbot.html        # Voice & text AI assistant
│   ├── 🌱 carbon-passport.html   # Carbon impact tracker
│   ├── 📋 needs-board.html       # NGO live needs dashboard
│   ├── 🍲 recipe-rescue.html     # AI recipe suggestions
│   ├── 📖 food-story.html        # Donation journey stories
│   ├── 📊 impact-report.html     # Impact analytics
│   ├── 👤 admin.html             # Admin control panel
│   └── 🎤 pitch.html             # Demo / pitch deck
│
├── 📂 backend/
│   ├── ⚙️ server.js              # Express API server (56KB, main hub)
│   ├── 🐍 ai_bridge.py           # Python FastAPI AI microservice
│   ├── 📦 package.json           # Node dependencies
│   ├── 🔐 .env.example           # Environment variable template
│   └── 🔐 .env                   # Your secrets (DO NOT COMMIT)
│
├── 📂 js/
│   ├── 🔥 firebase-config.js     # Firebase SDK setup & helpers
│   └── 🧠 main.js                # Core frontend logic (53KB)
│
├── 📂 css/                       # Stylesheets
├── 📂 assets/                    # Images, icons, media
│
├── 🚀 START_WEBSITE.bat          # One-click: start frontend server
├── 🚀 START_AI_BRIDGE.bat        # One-click: start Python AI service
├── 🚀 START_VOICE_AGENT.bat      # One-click: start voice agent
├── ⬆️  UPLOAD_TO_GITHUB.bat      # One-click: push to GitHub
└── 🔧 SETUP_FIRST_TIME.bat       # First-time setup wizard
```

---

## 🚀 Quick Start

### Prerequisites

- [Node.js](https://nodejs.org) v18 or higher
- [Python](https://python.org) 3.9+ (for AI bridge)
- A [Firebase](https://firebase.google.com) project (free tier works)
- Optional: [Twilio](https://twilio.com) account for SMS, [Groq](https://console.groq.com) API key for AI vision

### 1. Clone the Repository

```bash
git clone https://github.com/charanvignesh358-ux/Food_Safety_Gaurdrails.git
cd Food_Safety_Gaurdrails
```

### 2. First-Time Setup (Windows)

Double-click **`SETUP_FIRST_TIME.bat`** — it handles everything automatically.

**Or manually:**

```bash
# Install backend dependencies
cd backend
npm install

# Install Python AI bridge dependencies
pip install fastapi uvicorn groq pillow ultralytics
```

### 3. Configure Environment

```bash
cd backend
cp .env.example .env
```

Edit `.env` with your credentials:

```env
# Firebase (required)
FIREBASE_PROJECT_ID=your-project-id
FIREBASE_PRIVATE_KEY="-----BEGIN PRIVATE KEY-----\n..."
FIREBASE_CLIENT_EMAIL=firebase-adminsdk@your-project.iam.gserviceaccount.com

# Twilio SMS (optional)
TWILIO_ACCOUNT_SID=ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx
TWILIO_AUTH_TOKEN=your_auth_token
TWILIO_PHONE_NUMBER=+1234567890

# Groq AI Vision (optional — demo mode if absent)
GROQ_API_KEY=gsk_xxxxxxxxxxxxxxxxxxxx

# Server
PORT=5000
```

### 4. Start the Platform

**Option A — One-click (Windows):**
```
Double-click START_WEBSITE.bat
Double-click START_AI_BRIDGE.bat
```

**Option B — Manual:**
```bash
# Terminal 1: Backend API
cd backend
npm start          # production
# or
npm run dev        # development with hot-reload

# Terminal 2: AI Bridge (optional)
python ai_bridge.py
```

### 5. Open in Browser

```
http://localhost:5000
```

---

## 🔌 API Reference

All endpoints are prefixed with `/api`.

### Food Donations

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/donations` | Register new food donation |
| `GET` | `/api/donations` | List all active donations |
| `PATCH` | `/api/donations/:id` | Update donation status |

### Safety Certification

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/safety-inspection` | AI food safety analysis |

**Request body:**
```json
{
  "images": ["base64..."],
  "inspector": "John Doe",
  "donor": "Pizza Palace",
  "category": "cooked",
  "storage": "refrigerated",
  "notes": "Prepared 2 hours ago"
}
```

**Response:**
```json
{
  "certId": "SG-17403921-A3F2",
  "safetyScore": 87,
  "status": "certified_safe",
  "breakdown": {
    "packaging": 90,
    "contamination": 88,
    "freshness": 85,
    "temperature": 84
  },
  "timestamp": "2026-03-21T14:30:00.000Z"
}
```

### NGO Matching

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/ngos/nearby` | Find NGOs near a location |
| `POST` | `/api/ngos/match` | Auto-match donation to NGO |

### Tracking

| Method | Endpoint | Description |
|--------|----------|-------------|
| `POST` | `/api/tracking/update` | Push GPS location update |
| `GET` | `/api/tracking/:donationId` | Get live delivery status |

### Real-Time Events (Socket.io)

```javascript
// Connect
const socket = io('http://localhost:5000');

// Listen for new donations
socket.on('donation:new', (data) => { ... });

// Listen for safety certifications
socket.on('safety:certification', (data) => { ... });

// Listen for delivery updates
socket.on('tracking:update', (data) => { ... });
```

---

## 🛡️ AI Safety Guard — Deep Dive

The Safety Guard solves the **#1 barrier** to food donations: **liability fear**.

```
Upload food photos → Fill inspection form → AI analyzes in 10s → Download certificate
```

### How It Works

1. **Image Analysis** — Computer vision checks for contamination, mold, packaging damage
2. **Context Processing** — Storage conditions, category & temperature compliance assessed
3. **Weighted Scoring** — Four metrics combined into a 0–100 safety score
4. **Certification** — Unique ID generated, audit trail locked, certificate issued

### Safety Score Guide

| Score | Status | Meaning |
|-------|--------|---------|
| 80–100 | 🟢 Safe | Certified for donation |
| 60–79 | 🟡 Caution | Minor concerns, review advised |
| 0–59 | 🔴 Unsafe | Do not distribute |

### AI Providers (Priority Order)

1. **Groq Llama Vision** — Cloud, fastest, highest accuracy (requires `GROQ_API_KEY`)
2. **YOLOv8 Local** — On-device, no API needed, privacy-first
3. **Demo Mode** — Automatic fallback, returns realistic test data

---

## 📊 Impact

> *Metrics from pilot deployments and projections at scale*

| Metric | Value |
|--------|-------|
| 🍽️ Meals rescued (monthly) | 2,500+ |
| 🏪 Restaurant partners | 45+ |
| 🤝 NGOs connected | 18+ |
| 🌱 CO₂ offset (monthly) | ~1.2 tonnes |
| ⚡ Avg. donation-to-delivery | 47 minutes |
| 🛡️ Safety certifications issued | 300+ |
| 📈 Donation increase post-Safety Guard | +28% |

---

## 🔐 Security

- **Helmet.js** — HTTP security headers
- **express-rate-limit** — API rate limiting (prevents abuse)
- **CORS** — Strict origin control
- **Firebase Auth** — Secure user authentication
- **Input validation** — All API inputs sanitized
- **`.env` secrets** — Never committed (see `.gitignore`)

---

## 📖 Documentation

| File | Description |
|------|-------------|
| `HOW_TO_RUN.txt` | Step-by-step run guide |
| `DEPLOY_LIVE_WEBSITE.txt` | Production deployment guide |
| `SAFETY_GUARD_FEATURE.md` | Safety Guard technical deep-dive |
| `SAFETY_GUARD_QUICK_START.md` | Safety Guard user guide |
| `SAFETY_GUARD_DEMO.md` | Screen-by-screen walkthrough |
| `IMPLEMENTATION_COMPLETE.md` | Full implementation reference |
| `DELIVERY_CHECKLIST.md` | Feature checklist & QA results |

---

## 🤝 Contributing

We welcome contributions! Here's how to get started:

```bash
# 1. Fork & clone
git clone https://github.com/your-username/foodbridge-ultra.git

# 2. Create a feature branch
git checkout -b feature/your-amazing-feature

# 3. Make your changes and commit
git commit -m "feat: add amazing feature"

# 4. Push and open a Pull Request
git push origin feature/your-amazing-feature
```

### Good First Issues

- 🗺️ Improve NGO map clustering
- 📱 PWA / offline support
- 🌐 Multi-language (i18n)
- 📊 Enhanced analytics charts
- 🔔 Push notifications

---

## 🗺️ Roadmap

- [x] AI camera food detection
- [x] Live GPS tracking
- [x] Voice donations
- [x] NGO matching engine
- [x] AI Safety Guard + certification
- [x] Carbon passport
- [x] Recipe rescue engine
- [ ] Mobile app (React Native)
- [ ] Blockchain audit trail
- [ ] QR code certificate scanning
- [ ] Multi-city franchise support
- [ ] Insurance partner integrations
- [ ] Regulatory compliance certifications

---

## 📄 License

This project is licensed under the **MIT License** — see [LICENSE](LICENSE) for details.

---

## 🙏 Acknowledgements

- [Groq](https://groq.com) — Ultra-fast AI inference
- [Firebase](https://firebase.google.com) — Real-time database & auth
- [Socket.io](https://socket.io) — Live event broadcasting
- [Twilio](https://twilio.com) — SMS notifications
- [Ultralytics YOLOv8](https://ultralytics.com) — On-device vision AI

---

<div align="center">

**Built with ❤️ to fight hunger and food waste**

⭐ Star this repo if FoodBridge Ultra inspired you!

[🐛 Report Bug](https://github.com/charanvignesh358-ux/Food_Safety_Gaurdrails/issues) • [💡 Request Feature](https://github.com/charanvignesh358-ux/Food_Safety_Gaurdrails/issues) • [💬 Join Discussion](https://github.com/charanvignesh358-ux/Food_Safety_Gaurdrails/discussions)

</div>
