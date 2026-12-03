# Project status

## Implemented in the current source

- Demo donations and fabricated impact totals are removed from the new backend state.
- Browser data calls require API version 4; an older running service is detected and its data calls are paused.
- Donation, request, task, report, carbon, map, nutrition, and AI pages use backend results or show an unavailable state.
- Recipe planning no longer preloads sample ingredients or meal counts.
- The home page uses a real map layer and saved coordinates; addresses are not placed on markers.
- Active delivery tracking requests real route geometry and distance/duration from OpenRouteService using saved task coordinates. The API key is server-only and the endpoint is rate-limited.
- Food safety guidance does not issue a safety score or certification.
- Root-level page aliases redirect to canonical pages under `pages/`.

## Still required before public use

- The server currently on `localhost:5000` is old API version 3. The updated launcher now selects another free port so the new backend can run without stopping an unidentified process; use the URL printed by the launcher.
- Configure Firebase Web Authentication and enforce verified identity and roles on write routes.
- Configure and verify the optional AI provider if recipe or vision features are needed.
- Review Firestore rules, production CORS, data retention, and notification consent before public deployment.
- Complete live API verification against the restarted version 4 server and real authorized accounts.
- Confirm route display using an active task with real pickup and verified organization coordinates.

## Confirmed local configuration

Firebase Admin, USDA, and OpenRouteService values are present in the ignored `backend/.env`; their secret values are intentionally not printed. The OpenRouteService key returned a real route during a provider check. Groq, SMS, and email remain unconfigured. Google Maps is not used.
