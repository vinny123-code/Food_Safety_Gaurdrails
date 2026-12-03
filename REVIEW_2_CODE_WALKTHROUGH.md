# FoodBridge Review 2 — code and file walkthrough

This guide follows the files in the repository as they exist today. It separates the running application from documentation, setup helpers, logs, and the older computer-vision prototype so they are not accidentally described as one deployed service.

## 1. A short project explanation

FoodBridge is a web application for recording surplus-food donations, matching them with community organizations, assigning volunteer pickups, and tracking delivery status. The browser pages are HTML, CSS, and JavaScript. A Node.js/Express server serves those pages and provides the application's `/api/...` endpoints. Firebase Admin is the server-side persistence integration. Optional services include a Python FastAPI vision bridge, USDA nutrition lookup, Groq AI, OpenRouteService directions, and Socket.IO updates. A feature reports unavailable status when its required service or saved data is missing.

### Architecture diagram

```text
Donor / Organization / Volunteer / Admin browser
        │  HTML pages + shared CSS + browser JavaScript
        ▼
Node.js + Express  (backend/server.js; serves pages and /api routes)
        ├── Firebase Admin ── Firestore / Realtime Database (when configured)
        ├── Socket.IO ─────── live application events
        ├── OpenRouteService ─ road route and ETA (when configured)
        ├── USDA FoodData Central ─ nutrition lookup (when configured)
        ├── Groq ──────────── optional AI vision/chat/text (when configured)
        └── Python FastAPI (backend/ai_bridge.py, optional, port 5001)
                   └── ml/foodvision/inference.py ─ Ultralytics YOLO model
```

### Main data flow to describe aloud

1. A user opens a page served from the project folder by Express.
2. Browser JavaScript submits JSON to a same-origin `/api/...` endpoint. `js/firebase-config.js` centralizes the small browser-side API helper; Firebase Admin credentials are not placed in browser code.
3. `backend/server.js` validates the request, calls the configured storage or external service, and returns JSON. Donation, organization request, match, task, tracking, and report records use the backend's persistence layer when available.
4. A volunteer accepts an available matched pickup; the server creates a real task ID and associates the task with the donation, volunteer, and receiving organization.
5. For a route, the saved pickup and organization coordinates are sent by the backend to OpenRouteService. Optional volunteer GPS sharing is submitted only after the volunteer chooses it and grants browser permission.
6. Photo analysis goes to the backend. The optional local bridge runs YOLO; if local analysis cannot provide a supported result, configured cloud vision may provide food-name suggestions. AI output is not a food-safety certification.

## 2. The presentation walkthrough (about 3 minutes)

> “FoodBridge connects surplus-food donors, verified receiving organizations, and volunteers. The frontend is organized as separate pages for each role and feature. Those pages use a shared design system and call one Node/Express backend. The backend owns API access to Firebase and optional providers, so private service credentials stay server-side.
>
> The core path starts when a donor records real food, quantity, expiry, handling notes, and pickup details. Organizations publish needs and can be matched to available donations. A verified volunteer accepts a matched pickup, which creates a persistent task and task ID. The volunteer updates pickup and delivery status; optional location sharing and route display use saved GPS coordinates and configured map services.
>
> The AI features are assistive. The local YOLO path has limited class coverage and requires the Python bridge and model weights. It cannot determine freshness, spoilage, weight, or safety. People still inspect and enter the final donation details. The remaining review work is integration/configuration checks, role and security validation, and end-to-end testing against real saved records.”

Use “about 90% complete” only as the team's project estimate, not as a measured test pass rate. Do not say every optional provider is active; check the Service overview page while presenting.

## 3. Root-level files

| File | What it is for |
|---|---|
| `.gitignore` | Prevents local secrets, dependency folders, model weights, caches, and local output files from being committed. |
| `index.html` | Main home page and entry point for the website. |
| `donor.html` | Compatibility redirect to the current donor page under `pages/`. |
| `dashboard.html` | Compatibility redirect to the dashboard under `pages/`. |
| `volunteer.html` | Compatibility redirect to the volunteer workspace under `pages/`. |
| `pitch.html` | Compatibility redirect to the project overview under `pages/`. |
| `README.md` | Primary project description, setup directions, active features, service configuration, and key limitations. Use this as the authoritative summary. |
| `HOW_TO_RUN.txt` | Short local-run checklist. Some statements can become stale; confirm configuration against the service overview and current backend status before presenting. |
| `AUTH_SETUP.md` | Firebase web sign-in and account/role setup notes. |
| `README_SAFETY_GUARD.md` | Documentation for the food-handling review feature and its safety limitations. |
| `PRODUCT_VISION.md` | Product goals and intended direction; roadmap language is not proof that a feature is implemented. |
| `PROJECT_AUDIT.md` | Project audit notes and known gaps. Treat as an audit snapshot, not live status. |
| `AI_FEATURES_COMPLETE.md` | AI implementation notes. Verify claims against current source and service status before repeating them. |
| `IMPLEMENTATION_COMPLETE.md` | Implementation summary/notes; it may describe a broader scope than currently configured services. |
| `DELIVERY_CHECKLIST.md` | Operational or release checklist for confirming the project is ready to hand off. |
| `DEPLOY_LIVE_WEBSITE.txt` | Notes about live deployment. It is instructions/documentation, not a deployment service. |
| `RUN_PROJECT.bat` | Windows convenience launcher for the project. |
| `SETUP_FIRST_TIME.bat` | Windows first-run dependency/setup helper. |
| `START_WEBSITE.bat` | Preferred local website launcher. It checks Node, finds an available port, installs backend dependencies if needed, then starts `backend/server.js`. |
| `START_ALL.bat` | Attempts to start the website and optional local AI bridge together. |
| `START_AI_BRIDGE.bat` | Windows helper for starting the Python vision bridge. |
| `START_VOICE_AGENT.bat` | Optional voice-agent launcher; it is not required for the core website workflow. |
| `UPLOAD_TO_GITHUB.bat` | Convenience helper for publishing source to GitHub; review its actions before using it. |
| `REVIEW_2_CODE_WALKTHROUGH.md` | This file: review-ready architecture, file-by-file roles, and presentation talk track. |

## 4. Frontend pages (`pages/`)

All pages under `pages/` are browser-facing screens. Most load `../css/style.css`, the API guard, and page-specific JavaScript either inline or from the shared `js/` files.

| File | Purpose |
|---|---|
| `pages/access.html` | Firebase sign-in/registration UI with separate organization and volunteer role selection. |
| `pages/admin-access.html` | Administrator sign-in screen. |
| `pages/admin.html` | Admin console for service status, pending partner review/approval, and administrative activity. |
| `pages/ai-chatbot.html` | Help assistant interface; sends questions to the backend's grounded FoodBridge help graph and/or configured AI service. |
| `pages/ai-scanner.html` | Food-photo analysis interface, image upload/camera controls, local YOLO/cloud fallback status, and result presentation. |
| `pages/carbon-passport.html` | Impact profile/report view using recorded delivery/impact data. |
| `pages/dashboard.html` | Organization-facing dashboard for saved donations, matching, and related metrics. |
| `pages/donor.html` | Donation form for food details, amount/unit, pickup information, expiry, and handling/allergen notes. |
| `pages/food-story.html` | Food and donation history/story view. |
| `pages/handoff-demo.html` | Clearly labeled guided/simulated workflow walkthrough. It is useful for explaining the flow but does not create a real task. |
| `pages/impact-report.html` | Report view for recorded organization deliveries and impact totals. |
| `pages/live-tracking.html` | Loads a real task, shows pickup/destination and route when coordinates/provider are available, and supports opt-in volunteer location sharing. |
| `pages/needs-board.html` | Organization request board and organization GPS setup for the receiving entrance. |
| `pages/pitch.html` | In-app project overview and feature/status summary. |
| `pages/portals.html` | Entry screen for choosing the organization or volunteer portal. |
| `pages/recipe-rescue.html` | Recipe suggestion page; requires its configured AI text service for generated results. |
| `pages/safety-guard.html` | Food-handling checklist and review summary. It is guidance, not a regulator-issued certificate or automated safety determination. |
| `pages/volunteer.html` | Volunteer workspace for viewing matched pickups and updating their assigned task. |

## 5. Shared browser code and styles

| File | Purpose |
|---|---|
| `css/style.css` | Main visual system: colors, typography, layout, buttons, cards, navigation, forms, responsive rules, and shared components. |
| `css/nav-fix.css` | Targeted navigation/UI corrections layered after the primary stylesheet. |
| `js/api-guard.js` | Checks `/api/health` and blocks data API calls when an old or unavailable backend is serving the page; displays a useful restart message. |
| `js/firebase-config.js` | Browser-side same-origin API helper (`get`, `post`, `put`). Despite its name, it does not expose Firebase Admin credentials; backend handles privileged Firebase access. |
| `js/firebase-web-config.js` | Firebase Web SDK/client configuration used for browser authentication. Public web config is not the same as a private service-account key. |
| `js/main.js` | Shared page behaviors and feature wiring, including API calls, donor form, dashboard/analytics updates, notifications, and Socket.IO event handling. |
| `js/role-portal.js` | Enforces portal separation in the browser using saved role/session information, creates role-specific navigation, redirects to the correct workspace, and clears local session keys on sign-out. Server-side authorization is still essential for security. |
| `js/donor-camera.js` | Camera/photo capture support for the donor food-image workflow. |

## 6. Backend (`backend/`)

| File | Purpose |
|---|---|
| `backend/server.js` | Main Node.js application. Loads environment configuration, sets security/rate-limit middleware, serves static pages, initializes Firebase integrations and Socket.IO, and implements health, auth/admin, donation, needs/matching, task/tracking, analytics/report, route, nutrition, and AI API endpoints. This is the central backend entry point. |
| `backend/find-available-port.js` | Checks a requested port range and prints the first free port for the website launcher. |
| `backend/foodbridge-graph.js` | Curated FoodBridge help knowledge graph: facts, keywords, and relationships used to retrieve grounded chatbot answers. It is not a live database query. |
| `backend/ai_bridge.py` | Optional Python FastAPI microservice (usually port 5001). Loads the configured YOLO inference module, exposes health/detection/nutrition endpoints, validates image payloads, and returns explicit errors when dependencies/model are missing. |
| `backend/package.json` | Backend package metadata and npm scripts (`start`, `dev`) plus direct Node dependencies. |
| `backend/package-lock.json` | Exact dependency tree lockfile so npm installations are repeatable. Do not edit manually. |
| `backend/tmp-donation.json` | Local temporary/runtime donation data file, if used in a development path; it is not the authoritative application source code. |
| `backend/server-5000.stdout.log`, `backend/server-5000.stderr.log` | Captured local server output/error logs for port 5000. Useful for diagnosis; not runtime source. |
| `backend/server-5002.stdout.log`, `backend/server-5002.stderr.log` | Captured local server output/error logs for port 5002. Useful for diagnosis; not runtime source. |
| `backend/.env` *(local/ignored, when present)* | Private runtime configuration and provider credentials. It is intentionally excluded from Git; never show or publish its values. |

### Backend request example

```text
pages/donor.html → browser JS → POST /api/donations → backend/server.js
                 → validate and save using configured Firebase storage
                 → JSON success/error → page updates its status
```

## 7. FoodVision ML workflow (`ml/foodvision/`)

This folder is the reproducible workflow for preparing a dataset, training, evaluating, and serving a custom FoodBridge model. The scripts are infrastructure for ML work; they do not prove that a custom model has been trained. Check for approved data and checkpoint weights before claiming custom model performance.

| File | Purpose |
|---|---|
| `ml/__init__.py` | Marks the `ml` directory as a Python package. |
| `ml/foodvision/__init__.py` | Marks the FoodVision code directory as a Python package. |
| `ml/foodvision/README.md` | Dataset, labeling, training, evaluation, deployment, and model-limitations guide. |
| `ml/foodvision/requirements.txt` | Python package requirements for the local vision/training tools. |
| `ml/foodvision/inference.py` | Shared inference code: loads configured weights, runs YOLO, maps classes, formats detections, and applies cautious donation pre-screening rules. |
| `ml/foodvision/prepare_dataset.py` | Builds train/validation/test YOLO folder splits from the approved dataset manifest while keeping related capture events together. |
| `ml/foodvision/manifest-template.csv` | CSV template for recording image paths, annotations/classes, provenance, and split-related metadata. |
| `ml/foodvision/data.yaml` | Dataset configuration for the intended FoodBridge taxonomy and training layout. |
| `ml/foodvision/data-bootstrap.yaml` | Bootstrap dataset config for the smaller initial class set. |
| `ml/foodvision/taxonomy.yaml` | Intended/approved class taxonomy for the custom FoodBridge dataset. |
| `ml/foodvision/taxonomy-bootstrap.yaml` | Smaller starter taxonomy for an initial data-collection/training pass. |
| `ml/foodvision/train.py` | Starts a controlled YOLO fine-tuning run from a base model using the configured dataset. |
| `ml/foodvision/tune.py` | Runs a bounded hyperparameter search against validation data. |
| `ml/foodvision/evaluate.py` | Evaluates a checkpoint on held-out data and generates metrics/report output; this is required before making performance claims. |
| `ml/foodvision/annotation_agreement.py` | Compares two annotators' bounding boxes/classes to quantify annotation agreement. |
| `ml/foodvision/review_queue.py` | Produces or manages items requiring human review in the ML/data workflow. |
| `ml/foodvision/export.py` | Exports a trained model into a deployment format supported by Ultralytics. |
| `ml/foodvision/weights/best.pt` *(expected only after training; ignored if present)* | Trained checkpoint location. The repository guide says there is no approved FoodBridge dataset/checkpoint by default; do not claim custom model training unless this is actually supplied and evaluated. |

## 8. Separate older prototype (`Food_Inside/food_detection_and_calories_estimator/`)

This is a self-contained experimental food detection/calorie/voice-agent project. It has its own dependencies and behavior. It is not the primary website backend and should be described as a separate prototype unless it is explicitly integrated and run.

| File | Purpose |
|---|---|
| `Food_Inside/food_detection_and_calories_estimator/README.md` | Prototype overview, setup instructions, limitations, and usage. |
| `Food_Inside/food_detection_and_calories_estimator/main.py` | Prototype agent/application entry point for the vision and voice workflow. |
| `Food_Inside/food_detection_and_calories_estimator/food_detection.py` | YOLO video-frame detection helper used by that prototype. |
| `Food_Inside/food_detection_and_calories_estimator/test_yolo.py` | Standalone manual YOLO/webcam check script; it is not the website's automated test suite. |
| `Food_Inside/food_detection_and_calories_estimator/pyproject.toml` | Python project metadata and direct dependencies for the prototype. |
| `Food_Inside/food_detection_and_calories_estimator/uv.lock` | Locked dependency versions for the prototype's `uv` environment. |
| `Food_Inside/food_detection_and_calories_estimator/yolov8n.pt` *(ignored if downloaded)* | Optional generic pretrained model file for the prototype. Its presence does not establish FoodBridge-specific training. |

## 9. Review-ready answers to likely questions

**What is the project's entry point?**  
For startup, `START_WEBSITE.bat` launches `backend/server.js`. The server serves `index.html` and other static pages. For backend implementation, start explaining at `backend/server.js`.

**Where is the frontend?**  
The user-facing screens are in `pages/` and `index.html`; shared presentation is in `css/`; shared browser logic is in `js/`.

**Where is the database?**  
The backend uses Firebase Admin integration from `backend/server.js` when valid server credentials and services are configured. The browser sends requests to the backend; it should not hold a Firebase Admin key.

**How is the delivery task ID created?**  
The backend creates a persistent task when a volunteer accepts an eligible matched pickup. The ID belongs to a real saved task, not the handoff demo. Live tracking loads that task by ID.

**Does YOLO say food is fresh or safe?**  
No. Detection can identify only model-supported visual classes. It cannot establish freshness, spoilage, expiry, quantity by weight, or food safety. Human inspection and accurate donor-entered details remain necessary.

**What does “90% complete” mean?**  
It is a team progress estimate for Review 2, not a test coverage, model accuracy, or production-readiness measurement. Remaining work includes configured-service verification, account/role security checks, end-to-end QA with real saved records, and deployment readiness.

**What should be shown in the live demo?**  
Show the Service overview first. Then use a real donor listing, verified organization request, volunteer acceptance, created task ID, and task status update. Use live map only if both saved coordinates and the routing provider are available. Label `handoff-demo.html` as a simulation.

## 10. Files and behaviors not to overclaim

- A page, button, script, or training utility existing in the repository does not mean its external provider is configured or it has passed end-to-end QA.
- `pages/handoff-demo.html` is a guided simulation, not a real donation or task.
- `backend/foodbridge-graph.js` is a small curated help knowledge graph; it does not query live task records.
- `Food_Inside/...` is an older standalone prototype, not the web app's production request path.
- Training scripts and taxonomy files do not equal a trained custom checkpoint. Model capability must be established from actual weights and evaluation results.
- Food photo analysis and handling guidance do not issue food-safety certificates.
- API keys, passwords, Firebase private keys, and `.env` contents must not appear in slides, screenshots, or a public repository.

## 11. Repository file inventory notes

This walkthrough covers the checked-in source/docs plus the local output files listed in the repository. `node_modules/`, Python virtual environments, Python bytecode/cache folders, `.git/` internals, and editor metadata are generated or tool-managed and are not individually explained as application code. They are recreated or managed by their respective tools. Files such as `.env`, `*.pt`, and service-account keys are intentionally ignored and should be kept private.
