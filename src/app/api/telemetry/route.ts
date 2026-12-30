import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

interface TelemetryEvent {
  type: "pageview" | "error" | "action";
  name: string;
  detail?: string;
  ts: string;
}

const recentEvents: TelemetryEvent[] = [];

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req, "telemetry", 40, 60_000);
  if (!rl.allowed) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }
  try {
    const body = (await req.json()) as Partial<TelemetryEvent>;
    const type = body.type === "error" || body.type === "action" ? body.type : "pageview";
    const name = String(body.name || "unknown").slice(0, 80);
    const detail = body.detail ? String(body.detail).slice(0, 200) : undefined;
    recentEvents.unshift({ type, name, detail, ts: new Date().toISOString() });
    if (recentEvents.length > 200) recentEvents.length = 200;
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    totalBuffered: recentEvents.length,
    errors: recentEvents.filter((e) => e.type === "error").slice(0, 10),
    pageviews: recentEvents.filter((e) => e.type === "pageview").length,
  });
}
