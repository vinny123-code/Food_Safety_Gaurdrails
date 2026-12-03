# Retired safety prototype notes

This document described an older prototype and is not a guide to the current FoodBridge application.

The current page is `pages/safety-guard.html`. A person records handling details and explicit observations. The page gives one of three workflow outcomes: do not donate through FoodBridge when food is reported as served/tasted/returned or its supplied expiry has passed; hold for organization review when key details are unknown or packaging is compromised; or continue to the donation form when no listed blockers are reported. The last outcome is not an approval that food is safe.

For the no-listed-blockers path, the page passes the entered food name and handling notes through browser session storage into `pages/donor.html`. The donor must verify the prefilled details and separately complete the required untouched-food attestation. The browser-generated review is not saved as a server inspection record, independently verified, or a certificate. A qualified organization reviewer must apply its own procedures and local requirements.

FoodBridge does not test for pathogens or determine safety, freshness, or remaining shelf life. Optional photo identification cannot replace a physical inspection. When history or suitability is uncertain, hold the food and contact the receiving organization's qualified food-safety lead.

For current setup and feature status, see `README.md` and `DELIVERY_CHECKLIST.md`.
