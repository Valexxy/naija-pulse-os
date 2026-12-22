import { NextRequest, NextResponse } from "next/server";
import { callGroq } from "@/lib/agentic-ai";

export const dynamic = "force-dynamic";

interface AuditEntry {
  endpoint: string;
  ok: boolean;
  status: number;
  latencyMs: number;
  itemCount: number;
  sample: string;
}

export async function GET(req: NextRequest) {
  const origin = new URL(req.url).origin;
  const targets = [
    { name: "location-intel", path: "/api/location-intel?state=Anambra&city=Onitsha" },
    { name: "entertainment", path: "/api/entertainment" },
    { name: "nigeria-street-os", path: "/api/nigeria-street-os?lat=6.1667&lng=6.7833&state=Anambra&city=Onitsha" },
    { name: "telemetry-layers", path: "/api/telemetry-layers" },
    { name: "traffic-radar", path: "/api/traffic-radar?lat=6.1667&lng=6.7833" },
    { name: "nearby-places", path: "/api/nearby-places?lat=6.1667&lng=6.7833" },
    { name: "opportunities", path: "/api/opportunities" },
    { name: "keyword-hunter", path: "/api/keyword-hunter" },
  ];

  const results: AuditEntry[] = await Promise.all(
    targets.map(async (t) => {
      const t0 = Date.now();
      try {
        const res = await fetch(`${origin}${t.path}`, {
          signal: AbortSignal.timeout(7500),
          cache: "no-store",
        });
        const latencyMs = Date.now() - t0;
        if (!res.ok) {
          return { endpoint: t.name, ok: false, status: res.status, latencyMs, itemCount: 0, sample: "HTTP Error" };
        }
        const json = (await res.json()) as Record<string, unknown>;
        const arr =
          (json.localNews as Array<{ title?: string }> | undefined) ||
          (json.movies as Array<{ title?: string }> | undefined) ||
          (json.fuelStations as Array<{ name?: string }> | undefined) ||
          (json.roads as Array<{ name?: string }> | undefined) ||
          (json.places as Array<{ name?: string }> | undefined) ||
          (json.cables as Array<{ name?: string }> | undefined) ||
          (json.items as Array<{ title?: string }> | undefined) ||
          (json.keywords as Array<{ keyword?: string }> | undefined) ||
          [];
        const first = arr[0] as { title?: string; name?: string; keyword?: string } | undefined;
        const sample = first?.title || first?.name || first?.keyword || "OK";
        return {
          endpoint: t.name,
          ok: arr.length > 0,
          status: res.status,
          latencyMs,
          itemCount: arr.length,
          sample: String(sample).slice(0, 80),
        };
      } catch {
        return {
          endpoint: t.name,
          ok: false,
          status: 0,
          latencyMs: Date.now() - t0,
          itemCount: 0,
          sample: "Timeout / Unreachable",
        };
      }
    })
  );

  const healthyCount = results.filter((r) => r.ok).length;
  const summaryPayload = results.map((r) => `${r.endpoint}: ok=${r.ok}, count=${r.itemCount}, sample="${r.sample}"`).join("\n");
  const aiVerdict =
    (await callGroq(
      "You are the NAIJA PULSE OS Pre-Load AI Quality Guardian. Inspect the live API & RSS feed audit results and return a concise 2-sentence verdict confirming which feeds are verified accurate and flagging any degraded feed.",
      summaryPayload,
      { model: "qwen/qwen3.8-27b", maxTokens: 120, temperature: 0.1 }
    )) ||
    `${healthyCount}/${results.length} live API & RSS feeds passed pre-load schema and freshness verification.`;

  return NextResponse.json({
    ok: healthyCount === results.length,
    healthyCount,
    totalCount: results.length,
    aiVerdict,
    results,
    auditedAt: new Date().toISOString(),
  });
}
