# EXISTING ARCHITECTURE

- **Frontend:** Single-page App Router entry (`src/app/page.tsx` -> `NaijaPulseDashboard.tsx`) + `/gps-beam` (`src/app/gps-beam/page.tsx`).
- **Backend:** 28 Next.js Route Handlers under `src/app/api/*` (`force-dynamic` with `Cache-Control` edge headers on heavy upstream routes).
- **Persistence:** `src/lib/intel-db.ts` (`node:sqlite` WAL mode) with 4 tables: `users`, `ground_truth_intel`, `market_prices_intel`, `community_poll_votes`.
- **Real-Time Transport:** SSE (`/api/swarm/stream`, `/api/research/stream`), Binance WebSocket (`useBinanceStream`), and polling intervals (visibility-paused when `document.hidden`).
