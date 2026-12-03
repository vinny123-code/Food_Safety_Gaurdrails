# FoodBridge

FoodBridge is a local food-rescue website for recording surplus food, organization requests, and volunteer pickup updates. The site uses saved platform records and reports unavailable services explicitly; it does not generate sample donations, safety scores, or impact totals.

## Run locally

1. Double-click `START_WEBSITE.bat`.
2. Open the website URL printed in its window. It uses port 5000 when free, otherwise it selects an available port from 5001–5020.
3. Check **Service overview** for API version 4 and integration status.

The current website source is served from this project folder. If the browser reports that its server is outdated, use the URL printed by the updated launcher; it can start beside an older service without stopping it.

## Current features

- Record donations and requests in Firestore when Firebase Admin is connected.
- Match and update tasks using verified organization and volunteer records.
- View totals, weekly delivery history, reports, and map points from saved records.
- Look up nutrition from USDA FoodData Central when a matching result is available.
- Identify food with Groq name and possible visible-condition-cue suggestions or the limited local YOLO baseline. Neither provides a food-safety assessment.
- Share a volunteer's device location only after the volunteer chooses to start sharing.
- Show an OpenRouteService driving route and estimate for an active saved task when pickup and organization coordinates exist.
- Review handling guidance. FoodBridge does not certify food as safe.

SMS and email notifications are implemented as opt-in operational updates. They remain unavailable until Twilio and SendGrid are configured in `backend/.env`; a provider's sender number/address must also be approved. A route estimate is not live traffic guidance.

## Hosted live demo (Render)

This repository includes a Render Blueprint in `render.yaml`. In Render, create a new Blueprint and connect this private GitHub repository; Render builds and runs the Node server, which serves both the website and API from one URL. The health check is `/api/health`.

Before the first deploy, add the Firebase Admin project ID, service-account email and private key, Firebase Web API key, web app ID, auth domain, and the comma-separated administrator UID list as Render environment variables. Never paste these values into GitHub or a source file. Optional integrations (USDA, OpenRouteService, Groq, Twilio, and SendGrid) can be configured later in the Render service environment. After Render assigns the live hostname, add that hostname to Firebase Authentication's authorized domains. Firebase email/password sign-in must be enabled.

Donors must create a donor account, verify their email, and sign in before a donation can be posted. The API derives donor identity and contact details from the verified Firebase profile; it rejects anonymous donation posts. Organizations and volunteers continue to use their separate role accounts and approval workflow.

The free Render service can sleep while idle and may take about a minute to wake on its next visit. Its filesystem is temporary; FoodBridge records belong in Firestore. See [Render's free service limits](https://render.com/docs/free).

## API configuration

Keep credentials in `backend/.env`; never place service-account credentials in browser code or commit `.env`.

### Email and SMS notifications

Configure `TWILIO_ACCOUNT_SID` and `TWILIO_PHONE_NUMBER` for SMS. Preferred authentication uses `TWILIO_API_KEY_SID` plus `TWILIO_API_KEY_SECRET`; alternatively use `TWILIO_AUTH_TOKEN` instead. Keep these credentials only in `backend/.env`. The Twilio number and recipient contact numbers must use international E.164 format (for example, `+14155552671`). Configure `SENDGRID_API_KEY` and `SENDGRID_FROM_EMAIL` with a sender address verified by SendGrid. `APP_PUBLIC_URL` controls the link included in operational email messages. Restart the server after changing these values. The admin service overview shows whether the providers are ready.

Partner email and SMS choices are optional and can be changed from the **Notifications** link in the signed-in volunteer or organization workspace. Donors separately opt in to the one-time donation-posted SMS on the donation form. FoodBridge sends match and pickup progress updates only to opted-in accounts. Provider delivery errors do not undo saved donations or task status changes. SMS phone numbers must be entered in E.164 format.

This local checkout has Firebase Admin, USDA, and OpenRouteService credentials configured. The OpenRouteService key was verified with a live directions request. Its key stays in `backend/.env`; the app calls `https://api.heigit.org/openrouteservice`, not the retiring `api.openrouteservice.org` host. Groq, Twilio, and SendGrid are not configured. The map display uses OpenStreetMap, so Google Maps is not required.

Firebase Admin enables server-side database access, but Firebase Web Authentication and server-side identity/role checks still need to be configured before opening donation or administration actions to the public. The current project has no verified public deployment URL.

## Optional local vision bridge

Run `START_AI_BRIDGE.bat` in a separate window to enable the local COCO YOLO baseline. It detects only ten common food classes and does not detect spoilage or packaging. When local detection is unavailable or finds no supported food, Groq may suggest food names and visible condition cues; a human must inspect every concern. The repository has no approved FoodBridge dataset or custom checkpoint. See [the FoodVision training and evaluation guide](ml/foodvision/README.md).

## Main pages

- Home: `index.html`
- Donation form: `pages/donor.html`
- Food requests: `pages/needs-board.html`
- Volunteer pickups: `pages/volunteer.html`
- Dashboard: `pages/dashboard.html`
- Food identification: `pages/ai-scanner.html`
- Live location: `pages/live-tracking.html`
- Service overview: `pages/admin.html`
- Notification settings: `pages/notifications.html` (available to signed-in partners)

The root-level `donor.html`, `dashboard.html`, `volunteer.html`, and `pitch.html` files redirect to their single current page under `pages/`.
