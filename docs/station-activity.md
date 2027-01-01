# Recent charging station activity

The owner details and selected booking slot show a separate usage-history
indicator. It does not read the simulated charger occupancy, reservation,
payment or charging-session ledger. The public directory is not a usage feed.
With no authorized operator integration configured, every station correctly
shows **Usage data unavailable**.

## Integrating verified operator activity

Configure server-only environment variables after a participating operator
authorizes access:

* `EVFLOW_STATION_ACTIVITY_API_URL`: HTTPS endpoint of the authorized adapter
* `EVFLOW_STATION_ACTIVITY_API_TOKEN`: its read-only authentication token

The adapter receives the stable EVFlow `stationId` query parameter (including
network/directory prefix) and must map it to the operator's actual station.
Return the following JSON contract (all times are UTC Unix milliseconds):

* `stationId`: the exact queried EVFlow location ID.
* `source`: `operator` or `estimated`. Estimates must derive from real reported
  usage, never synthetic/demo sessions.
* `simulated`: false (required).
* `asOf`: time of latest verified feed observation, within five minutes.
* `completeCoverage` and `coverageStart`: explicitly declare full coverage and
  the earliest timestamp covered to report absence over 24 hours.
* `sessions`: each real charging session at the station; include the same
  `stationId`, `simulated: false`, `status: "active" | "completed"`,
  `startedAt`, and actual `endedAt` for completion or optional measured
  `lastActivityAt` for an active session. Never include planned starts/ends,
  reservation-only events, IDs of customers, or payment information.

The adapter should retain the most recent verified session and send the updated
record whenever new charging activity is observed. Data are fetched on opening
the indicator and polled every 30 seconds while the page is visible. No feed
credentials or individual session records are exposed to browsers. Invalid,
missing, expired, unmatched, simulated or unreachable feed results are marked
unavailable, rather than extrapolated. No recent activity requires an up-to-date
operator-confirmed empty history with at least 24 hours of coverage.

Usage timestamps do not establish present occupancy, power, working status,
queue time or available booking slots.

The owner map also has a network/connector/activity filter. Recent and older
activity choices only include records with real reported times, and unknown
is a distinct category. A read-only batch request queries up to 25 public
station IDs when an activity filter is selected; there is no map-wide activity
polling with the default unfiltered view.
