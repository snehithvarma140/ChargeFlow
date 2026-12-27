# EVFlow (formerly ChargeFlow)

EVFlow retains the existing project URL, PWA ID, owner-only analytics and interactive charging/EV Care map. The new device-local profile, animated schematic vehicle parts, trip routes and candidate charging stops, local sample bookings/session timers/receipts, sourced facility information and sample preferences, swapping-provider handoffs, local experience ranking, commercial waiting-time comparison, and manual-linked warning guidance are implemented in the current prototype. No real charging or payment, vehicle telemetry, ride-demand feeds, facility or service reservations, public reputation, or automated AI diagnosis is connected. Demo completion alerts do not prove battery safety. The future operator dashboard and demand heatmaps are separate planned work.

Area labels use the nearest populated place from a filtered India GeoNames extract (2026-12-27), [GeoNames CC BY attribution](https://www.geonames.org/export/). Coordinates are resolved against local data; labels are approximate, not exact street addresses. Additional independent charging points are public operator/community listings in src/extra-stations.mjs, not verified partners or live status.

# ChargeFlow ⚡

A map-first mobile web application for exploring EV charging stations. The map opens at the browser-reported location when permission is granted, marks its accuracy radius, and refreshes while the page is visible. If permission is unavailable, it shows a clearly labelled city reference point. Accuracy depends on the device and browser. Select a glowing EV marker to reveal a navy glass information and trial-booking panel.

## Working features
- Real public station locations from the Bureau of Energy Efficiency's published charging-station list in selected Andhra Pradesh areas. Overpass/OpenStreetMap lookup for other areas when available.
- Closest-station ordering by great-circle distance and actual OSRM driving routes (no live traffic).
- Station connector information from the source, map search, location permission and manual city fallback.
- Explicitly simulated port availability, waiting times, rates and 30-minute reservation flow. Bookings persist and prevent overlapping reservations in the same browser. No actual reservations, payments or live occupancy.
- Responsive, full-screen night map with glass panels, current-location car marker and blue/green station markers for demo status.

## Run
Requires Node.js 22+; no runtime npm packages.
```sh
npm test
npm run dev
```
Open http://localhost:3000. Vercel output is `public/` and functions are under `api/`.

## Data and limitations
- [BEE public station list](https://beeindia.gov.in/WriteReadData/RTF1984/EV_PCS_Data_29277.pdf) (PDF metadata February 2026, retrieved December 25, 2026). The factual coordinate and connector subset was extracted using `scripts/extract-bee.py`; 350 deduplicated records within selected AP city areas, with source pages (compressed JSON; reproduce using the extraction script then gzip). Listing may be outdated or incomplete. Source fields are not proof of present operation. No real-time occupancy data is claimed.
- [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) supply tiles and alternate public station discovery, and [OSRM](https://project-osrm.org/) supplies driving route estimates. Community service limits apply; API errors are surfaced rather than invented locations. No guarantee of production availability.
- Location is queried only after browser permission; no location history is stored. Demo bookings remain in the browser. Real bookings require an authorized charge-point operator's inventory/availability/booking API, server-side concurrency guarantees, real pricing, and authentication.

## Install as an app
Open the production HTTPS URL in Chrome on Android and select **Install ChargeFlow** (when browser promotion is available) or the Chrome menu's **Install app / Add to Home screen** option. On desktop Chrome, use the address-bar installation control. The app has an install manifest and same-origin offline fallback; maps/routing require an internet connection. It does not cache API responses or location history. No Play Store listing or APK is provided in this version.

## Appearance
The sun/moon button switches between the original dark map and a daytime map with emerald-tinted light glass panels. The app follows your device's appearance until you choose a mode; that choice is remembered in your browser. Switching colors does not change location tracking, station information or demo bookings.

## Owner-only usage dashboard
Open `/admin.html` to sign in with the authorized admin email. The existing verified owner account is the only account allowed; all public registration is closed. For an initial deployment, provision and verify the owner before applying the lockdown migration. Administrative access is independently enforced by the server and database; sign-in uses an HttpOnly secure session cookie. Configure `CF_SUPABASE_URL`, `CF_SUPABASE_KEY` (publishable key), `CF_ADMIN_EMAIL`, and `CF_ORIGIN` as server-only environment variables. Apply `database/chargeflow-analytics.sql` to a dedicated Supabase project and add the authorized normalized admin email to `cf_private.admin_allowlist` using the SQL editor (do not publish it in code). After verifying exactly one owner, apply `database/chargeflow-owner-lockdown.sql`; it binds permissions to the existing Auth user ID and blocks all future user creation. Use the existing owner's password for sign-in.
Public analytics is opt-in. It stores only event types, a mode (browser or app), daily random IDs and the server's India-local date. No GPS location, charger IDs, search text, email or reservation details. PWA installations are detected only when supported by the browser; historical installations and uninstallations cannot be counted reliably. The dashboard reports daily unique IDs as estimates and shows detected installs separately from app opens. Usage is collected from consenting visitors from the deployment onward.

## EV Care (starter directory)

The first visit asks for the electric vehicle category (car/SUV, bike/scooter, auto/e-rickshaw, bus, or truck) and brand. This is kept locally in the browser; no registration or analytics identity is added. The same map shows green charging locations, blue brand-matched service centres, and amber wrench icons for potentially suitable basic repair shops. Each category can be independently hidden. The existing route service is shared.

The dated `public/care-data.json` contains publicly listed coordinates and links from Ather's service locator, Ola Electric's service-centre listing, MG and Tata's service locators, Mahindra's dealer workshop listing, JK/MRF tyre-service locators and TSERV's multibrand workshop locator. It is deliberately partial (Andhra Pradesh and selected nearby metro locations), not a complete EV service network. The browser filters the catalogue within 25 km by vehicle category and brand. A separate optional community repair query uses a rounded area via OpenStreetMap/Overpass; it never treats an OSM repair tag as official EV authorization. If the public source is unavailable, the catalogue remains usable. No live capacity, booking, pricing or EV repair certification is claimed. Confirm model, parts, warranty, and job acceptance before visiting. Battery, motor, inverter and high-voltage service requires qualified technicians.

EV Care also shows published weekly opening/closing times (IST) where available, with explicit unknown or closed days and a note for locations without confirmed schedules. The service appointment form offers 30-minute demo windows during published hours (or a clearly unconfirmed preferred time when hours are missing). Appointments and cancellations are kept locally, remain separate from charger reservations, and never send a booking to the provider. Check the original listing or call before visiting. The top-bar Near me button has been removed; automatic location tracking and the existing map recenter control remain.
