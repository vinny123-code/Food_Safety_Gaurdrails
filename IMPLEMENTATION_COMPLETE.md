# Implementation status

The source has been updated to use real backend records and provider results. Missing integrations now report unavailable instead of returning generated records.

## Working-tree state

- Current server API contract: version 4.
- Current active browser service at `localhost:5000`: older version 3. Its seeded records are blocked by the updated website until that service is restarted.
- New server startup from `backend/.env` connected Firebase Admin during this session. USDA key presence was confirmed without printing the value; provider response has not been verified through the current browser service.
- OpenRouteService was configured in the ignored backend environment and its key returned a real directions route. The active delivery page now requests routes through the backend using saved task coordinates.
- Groq, SMS, and email are not configured. The website uses OpenStreetMap tiles and does not require Google Maps.
- User sign-in and role authorization are not implemented; this is not ready for an unauthenticated public launch.

## Pages

The canonical screens live under `pages/`. Root-level donor, dashboard, volunteer, and pitch files redirect to their canonical screens. See `README.md` for run steps and current limitations.
