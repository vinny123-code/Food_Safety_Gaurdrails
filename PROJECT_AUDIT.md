# FoodBridge project audit

**Audit scope:** static repository review plus local checkpoint metadata inspection, performed 1 November 2026; updated after the Groq visible-condition suggestion change. No end-to-end, security exploit, or food-accuracy test was run. Claims below distinguish source-code evidence from runtime validation.

## Executive summary

- The project is a static multi-page site served by an Express API. Firebase Admin/Firestore is the intended persistent store, Firebase Realtime Database stores live tracking, and an optional FastAPI process hosts local YOLO inference. Groq, USDA, OpenRouteService, Twilio, SendGrid, Firebase Auth, and OpenStreetMap are optional external integrations.
- The current local vision implementation uses a local **YOLOv8n COCO checkpoint** as a limited baseline if no custom FoodBridge checkpoint exists. I loaded the checkpoint metadata with the installed Ultralytics package: task `detect`, 80 classes, and all ten mapped food labels are present. The project filters output to those ten labels. This does not establish that it recognizes those foods reliably in user photos.
- The Python bridge returns pixel and normalized bounding boxes; the donor browser draws the normalized boxes on a canvas. This is a composed API/UI behavior, not drawing done by the bridge itself.
- A Groq fallback is present in code and a Groq key is configured in the ignored local `.env`; provider connectivity was not tested. No app process was listening during the audit.
- There is no FoodBridge training dataset under the configured dataset path and no `ml/foodvision/weights/best.pt`. The two local `yolov8n.pt` files are byte-identical general COCO weights (SHA-256 `F59B3D833E2FF32E194B5BB8E08D211DC7C5BDF144B90D2C8412C47CCFC83B36`). No custom FoodBridge model metrics exist.
- The most urgent security issues are unauthenticated messaging/call and match actions, a likely cross-user DOM XSS path through Socket.IO donation titles, an unvalidated page-file path, public data/analytics endpoints, and open-by-default CORS. Several are conditional on notification credentials or a deployed Firebase database.
- The project has no automated backend test suite, CI workflow, deployment manifest, or database rules file. `Food_Inside/.../test_yolo.py` is an interactive webcam script, not an automated test.

## Phase 1 — project discovery

### Repository map

| Area | Contents / responsibility |
|---|---|
| `index.html`, root `donor.html`, `dashboard.html`, `volunteer.html`, `pitch.html` | Landing and redirects to current pages. |
| `pages/` | Multipage UI: donor, volunteer, needs, dashboard, tracking, login, scanner, chatbot, recipe, impact, admin, and safety information. Most pages are static HTML with inline scripts. |
| `js/main.js` | Shared page behavior, backend API calls, socket listeners, forms, toast notifications, maps/analytics UI. |
| `js/donor-camera.js` | Photo preparation, calls `/api/ai/vision`, draws YOLO boxes, displays fallback limitations and review notices. |
| `js/firebase-config.js`, `js/firebase-web-config.js`, `js/api-guard.js` | Frontend API wrapper, public Firebase web configuration, and backend health guard. |
| `css/` | Shared styling and navigation fixes. |
| `backend/server.js` | Express API, Firebase Admin integration, matching, auth checks, notifications, routing proxy, Groq/USDA calls, Socket.IO, and static hosting. |
| `backend/ai_bridge.py` | FastAPI service on loopback port 5001; loads the local detector once, accepts base64 images, returns detection JSON, and proxies nutrition to USDA. |
| `backend/yolov8n.pt` | Local COCO-pretrained YOLOv8n checkpoint used by the current limited baseline. Ignored by Git. |
| `backend/.env` | Local integration credentials/configuration. It is ignored by Git; values are intentionally omitted from this report. |
| `ml/foodvision/` | Taxonomies, manifest validation/splitting, training, tuning, evaluation, export, inference, review queue, and documentation. No prepared dataset or custom weights were found. |
| `Food_Inside/food_detection_and_calories_estimator/` | Separate/legacy webcam or video agent, another copy of `yolov8n.pt`, and an interactive webcam script. It is not the active `/api/ai/vision` request path. |
| `START_*.bat`, `RUN_PROJECT.bat`, `SETUP_FIRST_TIME.bat` | Windows launch/setup scripts. They install or launch Node/Python services. |
| `backend/package.json` / `ml/foodvision/requirements.txt` | Node and Python dependencies. Node has only `start` and `dev` scripts; Python dependencies are bounded ranges, not a fully locked environment. |

Not found: Firebase CLI config/rules, Firestore rules, Docker/Compose, deployment config, CI workflow, database migration/schema files, or an automated API/UI test suite. Node includes `multer` and `node-cron`, but no active upload handler was found and scheduled jobs are explicitly disabled.

### Architecture diagram

```text
Browser: static HTML + CSS + JS
  |  JSON HTTP, Socket.IO; Firebase Auth REST for sign-in
  v
Node/Express server (default :5000)
  |-- Firebase Admin --> Firestore (users, ngos, donations, needs, tasks, pledges)
  |                    --> Firebase Realtime Database (tracking locations)
  |-- HTTP localhost:5001 --> FastAPI --> Ultralytics YOLO + Pillow (+ optional OpenCV)
  |-- HTTPS --> Groq, USDA FoodData Central, OpenRouteService
  |-- SDK --> Twilio SMS/voice; Nodemailer/SendGrid email
  |-- Socket.IO broadcasts --> connected browsers

Browser map tiles --> OpenStreetMap / Leaflet CDN

Separate legacy experiment:
Food_Inside webcam/video agent --> vision-agents plugins + its own YOLOv8n copy
```

`AI_BRIDGE_URL` is read in `backend/server.js`, but the current proxy helpers call hard-coded `localhost:5001`; that setting does not configure the active bridge path.

### Data flows

**Food photo:** donor chooses a JPEG/PNG/WebP; `js/donor-camera.js` downsizes it to at most 1440 px and JPEG-encodes it in-browser. The browser posts base64 JSON to `/api/ai/vision`. Express checks the encoded string and attempts `/detect` on port 5001. FastAPI decodes it, caps decoded bytes at 8 MiB and image area at 30 megapixels, and calls `ml/foodvision/inference.py`. The API returns detections with pixel and normalized coordinates. Node adapts edible detections; the browser overlays boxes on a canvas and asks for human review. If local detection produces no supported food or errors, Node may send the image to Groq; that response can suggest visible concern cues but cannot verify condition or food safety. The browser does not persist the photo through this flow.

**Donation:** the browser posts donor-entered information to `/api/donations`; Express validates a few required fields, writes a Firestore document, emits a Socket.IO event, may send SMS, runs a heuristic NGO match, and may update the donation and notify the NGO. The endpoint currently has no authentication check.

**Account / task / tracking:** the browser signs in with Firebase Identity Toolkit using a web API key and stores the ID token in `sessionStorage`. Protected Express routes verify the token with Firebase Admin and read the profile/role/verified flag in Firestore. Task transitions use transactions. Live locations are written to RTDB if configured and also held in process memory; participants can retrieve them.

**Other integrations:** nutrition calls the local bridge and/or USDA; routing calls OpenRouteService using server-side credentials; assistant, voice parsing, report summaries, recipes, and vision fallback call Groq; SMS and calls use Twilio; email uses Nodemailer/SendGrid. Public analytics and lookup pages call Express directly.

## Phase 2 — claim verification

Scores express confidence that the **code/metadata claim** is true, not model accuracy.

| Claim | Finding / evidence | Confidence |
|---|---|---:|
| An existing YOLO checkpoint is wired into the local detector | `ml/foodvision/inference.py:13–15, 47–75` chooses `ml/foodvision/weights/best.pt` when present and otherwise `backend/yolov8n.pt`. `backend/ai_bridge.py:107–118, 251–253` loads it at service start. The checkpoint file exists and is ignored by Git. | 0.99 |
| The AI bridge can draw bounding boxes | More precisely, `inference.py:138–150` returns `bbox_xyxy` and `bbox_normalized`; `js/donor-camera.js:101–126` paints those coordinates on a canvas. The bridge does not render an image itself. | 0.99 |
| It recognizes apples, bananas, oranges, broccoli, carrots, sandwiches, pizza, donuts, cake, hot dogs | `inference.py:41–44, 131–133` restricts the baseline to these ten names. Loading the checkpoint metadata confirmed the names at COCO IDs 46–55 (with `apple` at 47). The model/UI labels are singular (`apple`, `banana`, etc.). Metadata proves those classes exist, not real-world precision/recall. | 1.00 availability; 0.30 accuracy |
| Fallback to Groq exists | `backend/server.js:1166–1177, 1188–1247` tries local inference then sends the image to fixed `api.groq.com` when the local result is absent/fails and `GROQ_API_KEY` is configured. It now requests a possible visible-condition cue as well as food/category. The local `.env` has a non-empty Groq key; connectivity and the cue on the supplied apple image were not tested. | 0.98 |
| Bridge, web API, inference path, donor page were updated | Current source contains the fallback loader (`ai_bridge.py`), accepted baseline response mode (`server.js:1166–1185`), baseline model output (`inference.py:47–75, 199–200`), and status/UI behavior (`donor-camera.js:16–41`, `pages/donor.html:5`). Git shows a broadly modified working tree, so Git alone cannot attribute every change to the prior turn. | 0.98 current code; 0.65 attribution |
| Human review is required | Baseline inference always adds `limited_food_coverage` and sets `human_review_required` (`inference.py:184–201`); Node maps flags to `visualReview: 'review'`; UI displays the flag (`donor-camera.js:142–185`). Groq responses always set review required and only return a suggested visual cue, never a safety verdict (`server.js:1225–1247`). | 0.99 |
| Current model is only a limited baseline | Runtime mode is named `yolo-coco-baseline`; only ten COCO food labels are allowed (`inference.py:41–44, 131–133, 199–200`). | 1.00 |
| System cannot assess spoilage or certify food safety | COCO baseline has no spoilage class; the pipeline only emits a limitation notice. Safety endpoint explicitly returns 503 and says no certification (`server.js:1365`; `ai_bridge.py:235–238`). Even the proposed custom taxonomy is a visual pre-screen, not certification (`inference.py:215–217`). | 1.00 |
| No custom FoodBridge dataset/checkpoint exists | No `datasets/foodbridge-v1` image splits, no `ml/foodvision/weights/best.pt`, and no custom run artifacts were found. Only the manifest template, YAML taxonomies, scripts, and generic `yolov8n.pt` files exist. `train.py` aborts without training images. | 0.99 |

## Phase 3 — model validation

### Version and weights

- **Current web baseline:** YOLOv8n COCO detection checkpoint at `backend/yolov8n.pt`; `Food_Inside/food_detection_and_calories_estimator/yolov8n.pt` is a duplicate (identical SHA-256). The local package reports Ultralytics `8.4.192`; checkpoint metadata reports task `detect` and 80 classes.
- **Intended custom training:** `ml/foodvision/train.py:15` defaults to `yolo26n.pt`; the ML README calls YOLO26n the planned edge model. No training run/checkpoint exists. Therefore it is incorrect to describe the active baseline as YOLO26.
- **Loading:** environment override `FOODBRIDGE_YOLO_WEIGHTS` or default `ml/foodvision/weights/best.pt`; if that path is absent, `FOODBRIDGE_COCO_BASELINE_WEIGHTS` or default `backend/yolov8n.pt`. `backend/ai_bridge.py` preloads once on startup. A present but taxonomy-mismatched custom file is rejected rather than treated as the baseline.

### Class availability and UI

The 80-name checkpoint metadata includes these exact output names:

| COCO ID | Checkpoint name | FoodBridge baseline UI label | Category |
|---:|---|---|---|
| 46 | banana | banana | fresh |
| 47 | apple | apple | fresh |
| 48 | sandwich | sandwich | bakery |
| 49 | orange | orange | fresh |
| 50 | broccoli | broccoli | fresh |
| 51 | carrot | carrot | fresh |
| 52 | hot dog | hot dog | cooked |
| 53 | pizza | pizza | bakery |
| 54 | donut | donut | bakery |
| 55 | cake | cake | bakery |

The model has 80 classes, but `COCO_BASELINE_FOODS` permits only those ten into the FoodBridge baseline output. The UI renders `class_name` directly, so it shows singular labels. The separate legacy `Food_Inside/food_detection.py` filters a different group of COCO IDs; it does not change the web route's ten-label filter.

### Thresholds, hardware, failure handling, caching

- Defaults in `inference.py:16–18`: edible 0.35, safety 0.25, packaging 0.35. `model.predict` initially uses 0.25 and IoU 0.60 (`:113–120`), then each emitted class is filtered against its own threshold (`:133–135`). This is internally consistent with those intended thresholds; no calibration data proves they are optimal.
- `device=None` is passed to Ultralytics, so it chooses automatically. The inspected environment has PyTorch `2.15.0+cpu`, `torch.cuda.is_available() == False`, and zero CUDA devices. Current inference cannot use a CUDA GPU in this environment. No mobile latency measurement exists.
- Bridge input handling: malformed base64 → 400; empty/oversized payload → 413; too-large image dimensions → 413; invalid image/value errors → 400; inference exceptions → generic 500 with “No safety decision was made” (`ai_bridge.py:182–222`). Node catches local errors and attempts Groq.
- Model object is held in module-global `yolo_model` and loaded once (`ai_bridge.py:95–118, 251–253`). Prediction results are not cached in the new FoodVision inference function. The legacy video processor keeps recent detections for three seconds (`Food_Inside/.../food_detection.py`).
- Runtime was **not** operational at audit time: no listener on ports 5000, 5001, or 5002. Thus no end-to-end box-rendering or Groq fallback request was observed.

## Phase 4 — security audit

Severity is a source-review priority, not a formal CVSS score. “Conditional” means the exploit impact depends on credentials/services being enabled or a deployment path.

| Severity | Finding | Evidence and impact | Confidence |
|---|---|---|---:|
| **High** | Public Twilio SMS/call actions; no auth or route-specific throttling | `server.js:886–909` accepts arbitrary `to` and message on `/api/sms` and `/api/call`. With Twilio configured, anonymous callers can cause cost/abuse. Call text is interpolated directly into TwiML (`:900–904`), permitting XML/TwiML markup injection. Twilio is not configured in this local `.env`, reducing current local exploitability. | 0.98 |
| **High** | Public match endpoint can repeatedly trigger notifications | `server.js:660–677` exposes GET and POST matching with no auth; `runMatchForDonation` sends SMS/email and broadcasts (`:639–657`). Repeated calls can trigger repeated third-party notifications and cost. | 0.97 |
| **High** | Cross-user DOM XSS via Socket.IO donation title | Unauthenticated donation creation accepts a user-controlled title (`server.js:524–574`) and broadcasts it (`:559`). `js/main.js:57–60` puts `data.title` into a toast; `showToast` writes title/message through `innerHTML` (`:134–153`). A malicious title can execute in other connected browsers. Firebase ID tokens are stored in `sessionStorage` (`pages/access.html:108–124`), increasing impact if a victim has an active session. This was identified by code review; no payload was run. | 0.94 |
| **High** | Unauthenticated donation creation and pledge mutation | `/api/donations` lacks `getFirebaseProfile` (`server.js:524–574`); `/api/needs/:id/pledge` lacks it (`:947–970`). Public donors may be a product choice, but current validation cannot prevent forged/spam listings or fabricated pledges; donation creation can trigger texts/emails. | 0.99 |
| **High** | Likely path traversal in page-serving route | `server.js:1377–1381` joins an unvalidated `req.params.page` to the pages directory and sends the resulting absolute path. Encoded traversal segments may escape `pages/` and expose any readable non-dotfile. No request exploit was run; replace with a strict allowlist/`basename` containment check. | 0.82 |
| **High** | Groq cost/denial-of-service exposure | AI vision, chat, voice, recipe, and report routes are public. Only a shared general limiter of 500 requests / 15 minutes is applied (`server.js:43–58`); no per-route/model-cost budgets. Vision can process image payloads and call Groq. | 0.98 |
| **Medium** | Sensitive records accessible by identifier without authorization | `/api/carbon/:userId` returns a donor's totals without ownership check (`server.js:1090–1100`). `/api/reports/:ngoId` returns report data and can email to caller-supplied `?email=` without proving organization membership (`:1064–1089`). Donation list and detail are public; DB-backed versions redact direct donor contact fields, but status and other donation details remain public (`:581–613`). | 0.98 |
| **Medium** | Public precise-ish location/analytics endpoints | `/api/analytics/heatmap` is unauthenticated and returns coordinates rounded to 0.01 degrees (`server.js:1036–1057`); `/api/analytics/summary` reads several collections (`:974–1022`). This can reveal operational patterns/location even without names. | 0.95 |
| **Medium** | CORS is open by default; CSP disabled | `server.js:17, 36–42` defaults `FRONTEND_ORIGIN` to `*` and disables Helmet CSP. The AI bridge itself adds `allow_origins=['*']` (`ai_bridge.py:156`). This broadens cross-site access and weakens XSS containment. Main server is additionally exposed to unauthenticated routes. | 0.99 |
| **Medium** | Public static root serves the repository tree | `server.js:61–62` serves the project root, which includes backend source, package files, temporary JSON, and logs. Express static normally ignores dotfiles, so `.env` is not established as directly retrievable through static middleware; however ordinary files are exposed. The custom `/pages/:page` path adds the traversal concern above. | 0.95 |
| **Medium** | Cloud photo processing and visual cue uncertainty | If local detection is unavailable or finds no supported class, `/api/ai/vision` sends the photo to Groq. The scanner and donor pages now disclose this fallback. No face/license-plate redaction is applied; Groq condition cues remain unvalidated model suggestions. | 0.99 |
| **Low/Medium** | Prompt injection / output schema weakness | Voice transcript is interpolated into a prompt string (`server.js:1275–1298`); chatbot history and recipe ingredients are user-controlled (`:1305–1355`). Parsed voice/recipe JSON receives limited or no schema validation. No tools are connected to these prompts, so impact is mostly manipulated content, not direct server command execution. | 0.90 |
| **Low** | Hard-coded browser Firebase key | `js/firebase-web-config.js` contains a Firebase Web API key. This is a public client identifier, not a service-account secret; restrict it by API and allowed referrers, and enforce Firebase Auth/DB rules. The backend private credentials are in ignored `backend/.env`, not tracked. | 0.99 |

### Requested search categories

- **Hard-coded secrets:** no private-key/token pattern found in tracked source. A public Firebase Web API key is hard-coded. Local `.env` contains non-empty credentials (Firebase Admin private key, USDA, OpenRouteService, Groq); it is ignored by Git and not tracked. Never publish its contents. `backend/.env.example` is placeholders only.
- **Exposed endpoints:** many API routes are unauthenticated, as listed above; `express.static` exposes ordinary repository files.
- **Uploads:** no Multer route was found. Vision accepts base64 JSON rather than multipart files; it has size, base64, and pixel-area limits. No on-disk upload storage was found. There is no content redaction before cloud vision.
- **Prompt injection:** untrusted content is passed to LLM prompts. No downstream tools/commands were found; impact is limited to model output integrity and schema confusion.
- **Command injection:** no `child_process`, shell `exec`, or `spawn` call found in active backend source.
- **Path traversal:** likely in `/pages/:page`; source evidence above, not exploit-tested.
- **SSRF:** no user-controlled URL fetch was found. OpenRouteService host is environment-configured; Groq/USDA hosts are fixed in code. `AI_BRIDGE_URL` is not used by the hard-coded localhost bridge helper.
- **XSS:** one concrete unescaped Socket.IO toast sink is described above. Other dynamic rendering inspected generally uses `textContent`; the access page's `innerHTML` only selects fixed role strings and fixed arrow markup.
- **CSRF:** no CSRF token or origin check exists. Bearer-auth routes are less exposed to classic form CSRF, but unauthenticated mutation routes accept cross-site form-compatible requests and CORS defaults to `*`.
- **Authentication:** several sensitive routes lack backend auth; UI-only checks do not secure those routes. Protected task/claim/tracking routes do verify Firebase ID token and profile role/verification.
- **Permissions:** Firebase Admin uses a service-account credential and bypasses client security rules; its IAM scope cannot be verified here. No Firestore/Realtime Database rules file is in the repo. Enforce least-privilege IAM and server-side authorization.

## Phase 5 — test execution plan

The tests below are proposed, not run. Use a disposable Firebase project, test Twilio/Groq accounts or mocked clients, synthetic photos, and a staging deployment. Do not use real donor data for adversarial tests.

| Test | Objective and steps | Expected result | Failure indicators |
|---|---|---|---|
| Backend unit: matching | Unit-test distance, urgency, capacity, preferences, empty/invalid coordinates. | Deterministic ordering and bounded scores; malformed input is rejected. | NaN scores, crashes, or unverified NGOs included. |
| Backend unit: state transitions | Test accepted → picked_up → delivered/cancelled and invalid transitions with Firestore emulator. | Only allowed transitions commit; active-task lock is consistent. | Double acceptance or invalid transition succeeds. |
| Backend auth/role | Call protected endpoints with no token, expired token, wrong role, unverified profile, valid participant. | 401/403 for invalid sessions; only authorized participant succeeds. | Any invalid actor reads/changes another user's task/location. |
| API: donations | POST missing/invalid fields, valid form, anonymous spam; inspect Firestore and emitted events. | Valid schema only; ideally authenticated/verified donor; personal fields not broadcast. | forged users, arbitrary PII, or repeated notification trigger. |
| API: notification abuse | In Twilio sandbox call `/api/sms`, `/api/call`, `/api/match/:id` without auth and repeatedly; test markup in message. | Unauthorized requests are rejected and calls are XML-escaped/rate-limited. | provider sends occur or markup is interpreted. |
| API: privacy/IDOR | Request report/carbon endpoints for other IDs; list/detail donations; heatmap. | Owner/role checks protect private aggregates; public responses are minimized/coarsened. | cross-user report, tracking, contact or location disclosure. |
| API: traversal | Request `/pages/..%2fbackend%2fserver.js` and Windows-encoded traversal variants in isolated test server. | 404; only allowlisted page files are served. | Any file outside `pages/` is returned. |
| API: payload validation | Send malformed base64, invalid image bytes, oversized body, >8 MiB bytes, >30MP image, MIME/content mismatch. | 400/413 and bounded memory; no crash or fallback leak. | 500, unbounded allocation, or accepting invalid inputs. |
| Frontend: boxes and labels | Mock `/api/ai/vision` with normalized boxes at all edges, empty detections, custom and baseline modes. | Correct overlay alignment; labels/classes and human-review notice match response. | boxes shifted/scaled incorrectly, unsupported label shown, or review hidden. |
| Frontend: XSS | Submit harmless marker payload as donation title and observe a second browser receiving Socket.IO event. | Text rendered inert. | Script/HTML executes in another session. |
| Frontend: auth/session | Sign in/out, refresh, expired token, pending profile, role changes. | Protected actions follow server state; sign-out clears all session state. | UI grants access based only on sessionStorage flags. |
| Model metadata test | Load checkpoint; assert task, names, taxonomy, thresholds, device report. | Baseline mode and exact ten-name allowlist; custom model rejects mismatch. | model silently labels COCO classes as FoodBridge taxonomy. |
| Model functional set | Create independently labeled held-out images for all ten foods plus hard negatives, mixed plates, low-light, and occlusion; run inference and calculate per-class precision/recall. | Report metrics by class and condition; no unsupported performance claim. | missed common foods, false food boxes, or any reported safety verdict. |
| Model safety boundary | Feed spoiled/molded, damaged, expired-label, and ambiguous examples to baseline; inspect output. | It never claims to detect condition or certify safety; human review remains visible. | model or UI labels safe/unsafe without human confirmation. |
| Failure/fallback | Stop bridge; use unsupported-food photo with bridge on; mock Groq timeout/invalid JSON/429. | Local failures are bounded; fallback is clearly identified; errors are safe and actionable. | silent safety decision, indefinite request, unbounded retries, malformed result accepted. |
| Load/abuse | Load test vision and text AI endpoints from many clients; measure latency, CPU/RAM, rate limits, provider calls. | Per-route quotas and bounded queues protect service and costs. | 500 requests/IP allows cost exhaustion or CPU saturation. |
| Security regression | Run dependency audit, static secret scan, SAST, DAST on staging; repeat traversal, XSS, CSRF, IDOR, TwiML tests. | No secrets in source/artifacts; high-risk findings fixed and regression tests pass. | active P1 issues remain or sensitive data is retrievable. |
| Deployment smoke | Start Node + Python bridge with test credentials; exercise health, registration, donation, image detection, route, task, location. | Correct API versions, health flags, DB writes, no console/runtime errors. | stale frontend/server, broken ports, missing dependencies, config ignored. |

## Phase 6 — actual model capability

### What the active baseline can do

The underlying COCO model has 80 generic object classes. The FoodBridge baseline code keeps only apple, banana, orange, broccoli, carrot, sandwich, pizza, donut, cake, and hot dog. For retained detections it emits class ID/name, confidence, box coordinates, category, visible-object count, image-quality warning heuristics, and a mandatory limited-coverage human-review warning. The web page can draw those boxes.

### What it cannot do

- Recognize the majority of cooked meals, rice, dal, curry, roti, dairy, packaged meals, or Indian/global dishes outside the ten mapped COCO labels.
- Detect packaging/container type, opened/damaged packaging, mold, spoilage, expired labels, or food waste with this checkpoint. Groq may suggest visible condition cues only when the local path falls back; those suggestions are not validated detections.
- Estimate mass, serving quantity, food age, storage/temperature history, allergens, or safety. A count is a count of visible detections, not portions or weight.
- Prove food is safe or unsafe. Neither COCO model classes nor a photo can provide safety certification.
- Meet stated mobile latency, model-size, mAP, recall, or safety-precision goals: no custom training/evaluation results or mobile benchmarks exist.

### Unsupported or overstated claims

- “YOLOv8/YOLO26 detects all FoodBridge target classes” is unsupported. Current web inference uses COCO YOLOv8n with a ten-food allowlist; YOLO26 is only the future training default.
- “Detects spoilage/unsafe food” is unsupported as a dependable product capability. The COCO model has no such class; Groq now offers an unvalidated visual-cue suggestion on fallback only. Neither path makes a safety decision.
- “Real-time under 150 ms on mid-range mobile” and “under 20 MB export” are target requirements only; they are unmeasured.
- “Automated listing” is partial: photo names can prefill title/category; actual quantity, availability, expiry, address, handling, and allergens are entered/confirmed by the donor.
- GPS is browser geolocation on explicit user action; volunteer allocation is a simple server-side heuristic, not a sophisticated optimization model. `/api/bundle` returns 503.
- “Forecasting” is not implemented: `/api/analytics/forecast` explicitly returns `available:false` and `forecast:null`.
- “Safety guard” is guidance only: `/api/safety-inspection` and the AI bridge safety endpoint reject certification requests.
- The app has matching, route estimates, tracking, reports, and carbon arithmetic in code, but no evidence here proves production accuracy, active service connectivity, or regulatory compliance.

## Phase 7 — code quality review

Scores are current-state engineering judgment, 1 = weak, 10 = strong.

| Area | Score | Reason |
|---|---:|---|
| Architecture | 4/10 | Clear Node/Python separation and Firebase boundary, but one large Express file and static HTML with inline scripts; a separate legacy vision stack overlaps. |
| Maintainability | 4/10 | Several hundred-route backend lines, hard-coded bridge host, duplicated model assets, inline HTML scripts, mixed current/legacy docs. |
| Scalability | 3/10 | Single-process state/rate limiter, global Socket.IO broadcasts, in-memory tracking fallback, synchronous local inference in async handler, no queue/workers. |
| Security | 3/10 | Helmet/rate limiting and token checks exist, but unauthenticated expensive/mutating routes, XSS sink, open CORS default, traversal risk, no CSP/CSRF, weak privacy boundary. |
| ML/data quality | 3/10 | Thoughtful taxonomies and training/eval scripts, but no approved data/custom model/metrics; limited baseline could be misinterpreted without UI notice. |
| Documentation | 6/10 | ML guide is unusually detailed; the main README was aligned with the current baseline and Groq cue suggestion, though marketing pages may still imply features broader than implementation. |
| Logging | 4/10 | Basic console logs and errors exist; sensitive/provider details may be logged; no structured correlation IDs or retention policy. |
| Observability | 2/10 | Health flags only; no metrics/traces, model latency, GPU/device telemetry, provider success rates, or alerting. |
| Error handling | 5/10 | Many explicit status paths and user-safe messages; some routes leak raw errors, catches hide local model failures, configuration errors may surface as generic 503/500. |
| Product readiness | 3/10 | Useful local prototype and conservative safety wording, but auth/admin verification, model data, service readiness, cost controls, privacy controls, and test coverage are incomplete. |

### Main technical debt

1. Split routing, auth, storage, notifications, and model proxy into modules with explicit schemas.
2. Add runtime input schemas, ownership checks, auth on mutations, per-route rate limits, notification quotas, and role-based admin verification.
3. Replace static root serving with an allowlisted public directory; remove the `/pages/:page` arbitrary path join.
4. Escape all user-controlled output, restore a strict CSP, configure exact CORS origins, and document CSRF posture.
5. Pin Node/Python dependencies, use a virtual environment, add CI and an automated test suite, and record a reproducible model artifact/metrics manifest.
6. Reconcile remaining product language with runtime capabilities; validate Groq visual-cue suggestions against labeled data before presenting them as a dependable feature.
7. Add structured logs, request IDs, provider usage/latency metrics, health readiness, model version/device reporting, and data-retention controls.

## Phase 8

The request ended after the heading “PHASE 8”; no instructions or deliverable were included for that phase. Provide the missing Phase 8 text if it should be included in this audit.
