import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface ScoutPresence {
  handle: string;
  gridLat: number;
  gridLng: number;
  town: string;
  state: string;
  lastSeen: number;
}

const scoutStore = new Map<string, ScoutPresence>();

function snapToFuzzyGrid(val: number): number {
  // ~1.1 km privacy-preserving grid
  return Math.round(val * 100) / 100;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") ?? "6.5244");
  const lng = parseFloat(searchParams.get("lng") ?? "3.3792");
  const gLat = snapToFuzzyGrid(lat);
  const gLng = snapToFuzzyGrid(lng);

  const cutoff = Date.now() - 20 * 60_000;
  for (const [k, v] of scoutStore.entries()) {
    if (v.lastSeen < cutoff) scoutStore.delete(k);
  }

  const nearby = Array.from(scoutStore.values()).filter(
    (s) => Math.abs(s.gridLat - gLat) <= 0.03 && Math.abs(s.gridLng - gLng) <= 0.03
  );

  return NextResponse.json({
    grid: `${gLat.toFixed(2)}, ${gLng.toFixed(2)}`,
    nearbyCount: nearby.length,
    scouts: nearby.slice(0, 10).map((s) => ({
      handle: s.handle,
      town: s.town,
      state: s.state,
    })),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      handle?: string;
      lat?: number;
      lng?: number;
      town?: string;
      state?: string;
    };
    if (typeof body.lat !== "number" || typeof body.lng !== "number") {
      return NextResponse.json({ error: "Missing coordinates" }, { status: 400 });
    }
    const handle = (body.handle || "@Scout").trim().slice(0, 24);
    scoutStore.set(handle.toLowerCase(), {
      handle,
      gridLat: snapToFuzzyGrid(body.lat),
      gridLng: snapToFuzzyGrid(body.lng),
      town: body.town || "Nigeria",
      state: body.state || "Nigeria",
      lastSeen: Date.now(),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }
}
