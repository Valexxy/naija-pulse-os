import assert from "node:assert/strict";

const BASE = process.env.TEST_BASE_URL || "http://localhost:3001";

async function check(name, fn) {
  const start = Date.now();
  try {
    await fn();
    console.log(`PASS [${Date.now() - start}ms] ${name}`);
    return true;
  } catch (err) {
    console.error(`FAIL [${Date.now() - start}ms] ${name}:`, err.message);
    return false;
  }
}

const results = await Promise.all([
  check("GET /api/health returns 200", async () => {
    const r = await fetch(`${BASE}/api/health`);
    assert.equal(r.status, 200);
  }),
  check("SSRF guard blocks 127.0.0.1 & metadata IP", async () => {
    const r1 = await fetch(`${BASE}/api/stream-proxy?url=http://127.0.0.1:3001`);
    const r2 = await fetch(`${BASE}/api/stream-proxy?url=http://169.254.169.254/latest`);
    assert.equal(r1.status, 400);
    assert.equal(r2.status, 400);
  }),
  check("Admin endpoints reject unauthenticated requests (403)", async () => {
    const r1 = await fetch(`${BASE}/api/admin/overview`);
    const r2 = await fetch(`${BASE}/api/admin/backup`);
    assert.equal(r1.status, 403);
    assert.equal(r2.status, 403);
  }),
  check("DELETE /api/auth rejects unauthenticated requests (401)", async () => {
    const r = await fetch(`${BASE}/api/auth`, { method: "DELETE" });
    assert.equal(r.status, 401);
  }),
  check("SEO endpoints (/robots.txt, /sitemap.xml, /terms, /privacy) return 200", async () => {
    const [rob, map, terms, priv] = await Promise.all([
      fetch(`${BASE}/robots.txt`),
      fetch(`${BASE}/sitemap.xml`),
      fetch(`${BASE}/terms`),
      fetch(`${BASE}/privacy`),
    ]);
    assert.equal(rob.status, 200);
    assert.equal(map.status, 200);
    assert.equal(terms.status, 200);
    assert.equal(priv.status, 200);
  }),
  check("Custom 404 returns 404", async () => {
    const r = await fetch(`${BASE}/non-existent-coordinate-check-404`);
    assert.equal(r.status, 404);
  }),
  check("GET /api/tts returns 200 audio/mpeg", async () => {
    const r = await fetch(`${BASE}/api/tts?voice=ezinne&lang=EN&text=System+test+ok`);
    assert.equal(r.status, 200);
    assert.ok((r.headers.get("content-type") || "").includes("audio/mpeg"));
  }),
  check("GET /api/ground-truth/claims returns valid claims", async () => {
    const r = await fetch(`${BASE}/api/ground-truth/claims?lat=6.12406&lng=6.77478`);
    assert.equal(r.status, 200);
    const j = await r.json();
    assert.equal(j.ok, true);
    assert.ok(Array.isArray(j.claims));
  }),
  check("POST & GET /api/telemetry record events cleanly", async () => {
    const p = await fetch(`${BASE}/api/telemetry`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ type: "pageview", name: "/" }),
    });
    assert.equal(p.status, 200);
    const g = await fetch(`${BASE}/api/telemetry`);
    assert.equal(g.status, 200);
  }),
]);

const passed = results.filter(Boolean).length;
console.log(`\nSummary: ${passed}/${results.length} checks passed.`);
if (passed !== results.length) process.exit(1);
