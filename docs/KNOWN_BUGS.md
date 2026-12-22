# KNOWN BUGS & GAPS

1. **Live TV (`NAIJA`):** Some `iptv-org` Nigerian streams are offline or HTTP-only; need stricter stream health/fallback.
2. **Live FM Radio:** Not yet sorted by the user's active State/Town first.
3. **Music Freshness:** Charts/new songs need fresher 2026 release prioritization without stale rankings.
4. **Routing & Businesses:** `/api/route-eta` only returns single-route distance/duration; lacks OSRM `alternatives=true&steps=true` and Overpass business contact numbers/opening hours.
5. **Database:** Local `node:sqlite` works great locally, but serverless multi-instance production (Vercel) requires PostgreSQL/PostGIS (`DATABASE_URL`) for cross-instance persistence.
6. **Android:** No native/Expo Android client exists yet.
