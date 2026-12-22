# EXISTING FEATURE INVENTORY & CLASSIFICATION

| Feature | File(s) | Status | Action |
| :--- | :--- | :--- | :--- |
| **37-State + Town/Area Location Radar** | `LocalFirstIntelCard.tsx`, `/api/location-intel`, `/api/geo-hierarchy` | WORKING | Preserve & extend with Pulse Radius |
| **3D Globe + Touch Map + Heatmap** | `GlobeStage.tsx`, `LiveNigeriaMap.tsx` | WORKING | Preserve |
| **Deep-Link URLs (`?lat=&lng=`, `#sec-media`)** | `NaijaPulseDashboard.tsx` | WORKING | Preserve strictly |
| **Auth (`SIGN IN` / `CREATE ACCOUNT`)** | `AuthModal.tsx`, `/api/auth`, `auth-store.ts` | WORKING | Preserve |
| **SQLite Intelligence DB** | `intel-db.ts` | WORKING | Preserve & migrate to Postgres/PostGIS for multi-region scale |
| **Compulsory Ground-Truth Game** | `GroundTruthGameModal.tsx`, `/api/community-poll` | WORKING | Preserve |
| **Live Music + Local Music** | `GenZMusicSection.tsx`, `/api/music`, `/api/music/download` | PARTIALLY WORKING | Refresh to focus on newest/freshest tracks |
| **Live TV + Local Videos** | `GenZVideoSection.tsx`, `/api/media` | PARTIALLY WORKING | Improve Nigerian TV reliability & add movie trailers/thrillers |
| **Live FM Radio** | `GenZMusicSection.tsx`, `/api/media` | PARTIALLY WORKING | Sort by active State/Town first |
| **Sports Stadium** | `GenZSportsSection.tsx`, `/api/sports*` | WORKING | Preserve |
| **Viral Keyword & Product Hunter** | `ViralIntelligenceHub.tsx`, `/api/keyword-hunter`, `/api/trending-products` | WORKING | Add State/Town relevance |
| **Visual Swarm Lab (ECharts / D3)** | `VisualSwarmLab.tsx` | WORKING | Preserve |
| **Ambient Sensory Radar (Mic + Deep Scan)** | `AmbientSensoryRadar.tsx` | WORKING | Preserve |
| **Smart Tools (FX, Solar, QR, Campuses, USSD)** | `SmartToolsModal.tsx` | WORKING | Preserve |
| **Nearby Businesses + Contact Numbers + Bypass Routes** | `/api/route-eta` (basic) | INCOMPLETE | Build full Overpass business/phone + OSRM multi-route |
| **Privacy-First Nearby Scouts (Fuzzy Grid)** | — | MISSING | Build ~1 km geohash presence |
| **Flood/Elevation, ISS/Space, Outage, Scam Inspector** | — | MISSING | Build unified connectors |
| **Android App** | — | MISSING | Plan shared-backend React Native / Expo client |
