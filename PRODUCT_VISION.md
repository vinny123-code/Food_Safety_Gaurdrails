# FoodBridge Product Direction

## The idea

FoodBridge is a trusted, neighborhood food-rescue network. Restaurants, caterers, campus kitchens, and community kitchens post safe-to-donate surplus. Verified community organizations request what they need. Volunteers move confirmed matches from pickup to handoff, with live delivery updates.

**Product promise:** Move surplus food to people who can use it, with clear ownership and status at every step.

## Who it serves

- **Food donors:** Post an available batch quickly, including quantity, pickup window, storage and allergen details, and pickup location.
- **Community organizations:** Share current needs, accept suitable matches, and see when a delivery is on its way.
- **Volunteers:** See eligible pickups, accept an assignment, navigate to both stops, and share location only while a task is active.
- **FoodBridge coordinators:** Verify partners, resolve exceptions, and monitor the chain of custody.

## The core journey

1. A donor posts a batch with quantity, timing, handling information, and location.
2. FoodBridge finds verified organizations whose needs, distance, capacity, and timing fit the batch.
3. An organization confirms the match.
4. A verified volunteer accepts the pickup and gets the pickup and drop-off details.
5. The volunteer updates the task through pickup, in transit, and delivered. Location sharing is opt-in and limited to the active trip.
6. The donor and organization see the final handoff and the impact recorded from the completed delivery.

## What makes it valuable

FoodBridge's advantage is **trustworthy coordination**. Each rescue should have one shared timeline, named responsibility at each stage, clear pickup windows, and an honest exception path for delays, cancellations, or rejected food.

## GenAI and automation

Use AI where it removes effort and explain the result:

- Suggest a food category and draft a listing from a donor's photo and notes. The donor reviews every field before posting.
- Explain why an organization was matched using distance, its stated needs, capacity, and deadline.
- Turn verified handling guidance into a short checklist for the specific donation type.
- Answer product questions from approved FoodBridge help content and the current task record.

AI must not certify that food is safe, infer an expiry date from an image, fabricate donations or impact totals, or make an unreviewed match. Show uncertainty and ask a person to decide when details are missing.

## MVP focus

Build one complete rescue loop before expanding:

1. Role-specific registration and sign-in with explicit pending, verified, and rejected states.
2. Coordinator review of donor, organization, and volunteer profiles.
3. Donation posting and organization needs with required pickup, handling, quantity, and timing details.
4. Match confirmation and volunteer assignment with server-side role and verification checks.
5. A task timeline with pickup, in-transit, delivered, delayed, and cancelled states.
6. Opt-in live location for an assigned active task, plus clear stop-sharing controls.
7. Notifications and a dashboard based only on saved platform records.

Keep AI suggestions optional until the manual workflow is reliable. Start with a campus or one small service area and a limited set of donation types; learn from actual pickup completion and rejection reasons.

## Product quality bar

- Every primary action gives an immediate result or a specific explanation.
- Pending users can understand their status and the next step without repeatedly trying to sign in.
- Role and verification checks happen on the server, not just by hiding buttons.
- A task cannot be accepted twice or marked delivered without its assigned volunteer.
- Location is shared only for an active assignment, and users can stop it.
- Empty, loading, offline, and error states are designed as carefully as the happy path.
- Impact numbers come from completed records and state how they are calculated.

## Suggested build sequence

### 1. Stabilize access and trust

Finish the pending-account journey, create a coordinator verification flow, and verify that server endpoints enforce role and partner status consistently.

### 2. Finish the rescue loop

Prioritize donation creation, organization confirmation, volunteer assignment, status updates, and exception handling. Make every step testable with real saved records.

### 3. Make operations feel live

Add reliable notifications, assignment-level tracking, route estimates, and a coordinator view of active and overdue handoffs.

### 4. Add careful AI assistance

Ship reviewed listing drafts and transparent match explanations first. Add a grounded help assistant after the core workflows and support content are stable.

### 5. Pilot and measure

Track completed handoffs, time from post to pickup, cancellation and rejection reasons, volunteer acceptance, and the share of donations delivered before their pickup window closes. Use the pilot to decide what to improve next.
