# ChargeFlow ⚡

A mobile-first EV charging and journey assistant. This independent student project focuses on Andhra Pradesh first and supports several Indian cities.

## Features
- Charging-station discovery using public OpenStreetMap data (Overpass API), city or explicit browser location.
- Connector filtering and approximate distance-based ranking with unknown occupancy (never fabricates live availability).
- Editable vehicle profile, usable range with reserve, estimated charging time and user-entered cost.
- City-to-city routing using OSRM when available. Surface estimates and source limitations.
- Browser-local saved stations and vehicle preferences.

## Run
Node.js 22+ is required, no runtime npm dependencies.
```sh
npm test
npm run dev
```
Open http://localhost:3000. Vercel static output is `public/` and serverless endpoints are under `api/`.

## Data & limitations
Station mapping © OpenStreetMap contributors; see https://www.openstreetmap.org/copyright. Tiles display attribution; Overpass and routing are public community services with fair-use limits. Requests are bounded and station responses cached in memory for 10 minutes. No guaranteed completeness, real-time traffic, tariffs, charger occupancy, or reservation ability. OSRM is a community demo routing service, not a commercial SLA. Never assume an unlisted or unverified charger is unavailable or available. Always confirm connector, operating hours and access with the operator. Geolocation requires explicit browser permission. No location history is retained by the application.
