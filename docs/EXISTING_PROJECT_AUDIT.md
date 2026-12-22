# EXISTING PROJECT AUDIT — NAIJA PULSE OS

**Project Root:** `C:\Users\DELL\.gemini\antigravity\scratch\naija-pulse-os`  
**Local Runtime:** `http://localhost:3001` (Next.js 16.5.1, Turbopack, Node.js 24.16.0)  
**Deployed Mirror:** `https://naija-pulse-os.vercel.app` (Note: local workspace is ahead of the earlier Vercel deployment; Vercel deploys are paused until explicitly requested)

## Stack & Dependencies
- **Framework:** Next.js `16.5.1` (App Router, React `19.3.1`, TypeScript `^5`, Tailwind CSS `4.3.3`)
- **Database:** Built-in `node:sqlite` (`DatabaseSync` with WAL mode) in `src/lib/intel-db.ts` (`.data/naija_pulse_intel.db`)
- **Auth:** `jose` (HS256 HTTP-only JWT cookies) + `bcryptjs` (salted PIN/password hashing)
- **Maps & 3D:** `maplibre-gl`, `react-globe.gl`, `cobe`, `three`
- **Visualizations:** `echarts`, `recharts`, `d3-force`, `@xyflow/react`, `motion`
- **Media:** `hls.js`, `fast-xml-parser`, `html-to-image`
- **PWA:** `public/manifest.webmanifest`, `public/sw.js`, `public/icon.svg`
