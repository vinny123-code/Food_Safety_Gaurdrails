# FoodBridge Review 2 — end-to-end workflow

## One-sentence summary

FoodBridge records surplus food, connects it to a verified receiving organization, assigns a verified volunteer, and records the handoff using a real saved task.

## Workflow diagram

```text
ADMIN REVIEWS ACCOUNTS
        │ approves only verified partners
        ▼
DONOR POSTS FOOD ─────────────── ORGANIZATION POSTS A NEED
        │                                  │
        └───────────────┬──────────────────┘
                        ▼
             BACKEND CHECKS / MATCHES
      saved donation + compatible need + verified org
                        │
                        ▼
             VOLUNTEER ACCEPTS PICKUP
        Backend creates a real task and Task ID
                        │
                        ▼
            VOLUNTEER COLLECTS THE FOOD
         Volunteer updates task to “picked up”
                        │
                        ▼
            VOLUNTEER DELIVERS THE FOOD
         Volunteer confirms delivery in the app
                        │
                        ▼
           SAVED COMPLETION / IMPACT REPORT
```

Optional location and route flow:

```text
Donor saves pickup coordinates ─┐
                                ├─ task loaded → route provider returns estimated route
Organization saves entrance GPS ┘

Volunteer chooses “Share my location” + allows browser GPS
        → latest volunteer location can appear on the task map
        → volunteer can stop sharing; location sharing is optional
```

Optional food-photo flow:

```text
Donor selects a food photo
        → website backend receives the image
        → local YOLO may identify supported classes if the bridge/model is available
        → configured cloud vision may suggest names if local detection cannot help
        → donor/person reviews the result and enters accurate donation details
```

Photo analysis is an aid to identification. It cannot verify freshness, spoilage, expiry, actual weight, allergens, or food safety. A person must inspect the food.

## Explain each stage

### 1. Administrator verifies partner accounts

The administrator reviews volunteer and organization registrations and approves accounts only after independently checking them. Approval controls access to partner workflows. It does not create a food donation, match, or delivery task.

**Say:** “We verify the people and organizations who will use the handoff process before they can perform partner actions.”

**Show:** Admin sign-in → pending account review → approved account status.

### 2. Donor records a real surplus-food donation

The donor enters the food name, confirmed quantity and unit, availability, expiry, pickup address, and relevant handling/allergen details. The donor may add a photo and pickup GPS coordinates. The backend saves the listing when storage is configured.

**Say:** “The donor provides the source information. The system stores the donation so it can be matched and tracked.”

**Show:** Donate food → saved listing. Use an actual available donation for a live demonstration.

### 3. Organization posts its need and receiving location

A verified organization can post what it needs and save GPS at its receiving entrance. That saved destination coordinate is needed to plot a route; a text address alone may not provide precise map coordinates.

**Say:** “The receiving organization tells the platform what it needs and where a volunteer should deliver it.”

**Show:** Organization sign-in → Food requests → saved need and destination location.

### 4. Backend finds a possible match

The backend compares available donations with organization requests and eligibility/location information available to the application. A suggested or saved match connects the donation to a receiving organization. A match by itself is not a completed delivery.

**Say:** “Matching identifies a possible recipient. The food is not considered delivered just because it appears as a match.”

**Show:** Organization donation/matches view and the matched listing.

### 5. Volunteer accepts and receives a real Task ID

A verified volunteer views eligible matched pickups and accepts one. The backend saves a task that links the donation, volunteer, and receiving organization. The resulting Task ID identifies that real saved task and can be loaded on Live tracking.

**Say:** “The Task ID is created by accepting a real matched pickup. We do not invent it or use the demo ID for a real handoff.”

**Show:** Volunteer pickups → accept pickup → active pickup card with Task ID.

### 6. Volunteer picks up the food

The volunteer collects the donation and records the pickup status. The task status is updated in the backend so the organization and volunteer see the same saved progress.

**Say:** “Task status keeps both sides aligned on whether the food is still waiting or has been collected.”

**Show:** Active pickup → confirm pickup/update task status.

### 7. Optional route and location sharing

For directions, the task needs saved pickup and organization coordinates, and the route service must be configured. The map can show an estimated road route, distance, and travel time. It is not live-traffic guidance. Volunteer GPS sharing is separate and starts only when the volunteer explicitly chooses to share and grants browser permission.

**Say:** “The route is an estimate between saved locations. The volunteer controls whether their live GPS is shared.”

**Show:** Open live map → load the real task → load route. If using GPS, select Share my location and allow permission. Stop sharing when finished.

### 8. Volunteer confirms delivery

After handing the food to the organization, the volunteer records the delivery completion. The backend changes the saved task status. Organization and reporting pages can then use the recorded completed delivery.

**Say:** “Delivery is complete when the assigned volunteer records the handoff against the real task.”

**Show:** Confirm delivery → verify the task shows delivered/completed → open the corresponding report or dashboard.

### 9. Reports use saved outcomes

Dashboards and impact reports summarize records that were actually saved. If there are no completed deliveries, totals should remain zero or unavailable; the demo walkthrough is labeled as simulated data and must not be presented as a real delivery.

**Say:** “Impact numbers come from recorded outcomes. We do not count a planned or simulated handoff as a real delivery.”

**Show:** Organization impact/report page or dashboard, using the organization account linked to the real task.

## Technical flow in plain language

```text
Browser page (HTML + shared CSS + JavaScript)
        → same-origin request to Node/Express API
        → backend validates the request and accesses configured services
        → Firebase stores/retrieves the record when configured
        → backend returns the result to the browser
        → the page displays saved state or a clear service/error message
```

For AI, the browser sends the selected image to the website backend. The backend can call the optional local Python/FastAPI bridge for YOLO and use configured external AI services where the feature allows. Private provider credentials belong on the server, never in the browser.

## Suggested Review 2 demonstration order

1. Open the Service overview and point out which integrations are available.
2. Sign in to the donor portal and show a real saved donation.
3. Show the verified organization and its matching request.
4. Sign in as the verified volunteer and accept that match.
5. Point out the newly created real Task ID.
6. Update the task to picked up.
7. Open Live tracking and load the task; show route only if coordinates and routing service are working.
8. Confirm delivery and verify the saved completed status.
9. Open reports and show that the outcome appears in saved impact data.

Use separate verified accounts for each role. Do not use `handoff-demo.html` or `DEMO-MAP-001` to claim that a real donation or delivery occurred. If a service is unavailable, explain the requirement and show the page's status instead of claiming the step succeeded.

## Closing summary to say

> “FoodBridge follows a traceable handoff: verified partners, a donor's saved listing, an organization match, a volunteer-accepted task with a real ID, pickup and delivery updates, and reports based on saved completed outcomes. Maps and AI are supporting features with clear requirements and limits; people remain responsible for inspecting food and confirming its details.”
