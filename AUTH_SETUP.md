# FoodBridge account access setup

FoodBridge now has separate volunteer and organization sign-in and registration at `pages/access.html`. Authentication uses Firebase Authentication; profile records are written by the server to the Firestore `users` collection.

## Firebase configuration

1. In Firebase Console, enable **Authentication → Sign-in method → Email/Password** and create a Firebase Web App.
2. In `backend/.env`, set the Firebase Admin service-account values and the Web App values listed in `backend/.env.example`:
   - `FIREBASE_PROJECT_ID`
   - `FIREBASE_CLIENT_EMAIL`
   - `FIREBASE_PRIVATE_KEY`
   - `FIREBASE_WEB_API_KEY`
   - `FIREBASE_WEB_APP_ID`
   - `FIREBASE_AUTH_DOMAIN` (optional; defaults to `<project-id>.firebaseapp.com`)
3. Add the local website host and production host to Firebase Authentication's **Authorized domains**.
4. Restart the backend. Visit `pages/access.html`; the page reports if its server-side Firebase configuration is missing.

The Firebase Web API key identifies the Firebase project and is intended for browser use. Keep the Admin service-account private key server-side and out of source control.

## Partner verification

Registration sends an email-verification link and creates a Firestore profile with `verified: false`. New accounts cannot use verified-partner actions until a trusted administrator has reviewed them. For a volunteer, set `verified: true` on `users/<uid>`. For an organization, set it on both `users/<uid>` and `ngos/<uid>`, and add approved coordinates (`lat` and `lng`) to `ngos/<uid>` so donation matching and routes can use its location. The organization record is created with `name` and `ngoName` from registration. Do not expose Firestore writes for `verified` through public client rules or a public admin page.

Sign-in checks the Firebase ID token against the server and requires a profile whose role matches the selected portal. Volunteers are sent to pickup tasks; organizations are sent to the food requests workspace.
