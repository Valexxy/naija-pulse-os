import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface BeamRecord {
  lat: number;
  lng: number;
  accuracy: number;
  updatedAt: number;
}

const beamStore = new Map<string, BeamRecord>();

function pruneExpired() {
  const cutoff = Date.now() - 15 * 60 * 1000;
  for (const [k, v] of beamStore.entries()) {
    if (v.updatedAt < cutoff) beamStore.delete(k);
  }
}

export async function GET(req: NextRequest) {
  pruneExpired();
  const room = (new URL(req.url).searchParams.get("room") ?? "").trim().toUpperCase();
  if (!room) {
    return NextResponse.json({ error: "Missing room" }, { status: 400 });
  }
  const rec = beamStore.get(room);
  return NextResponse.json({ room, fix: rec ?? null });
}

export async function POST(req: NextRequest) {
  pruneExpired();
  try {
    const body = (await req.json()) as {
      room?: string;
      lat?: number;
      lng?: number;
      accuracy?: number;
    };
    const room = (body.room ?? "").trim().toUpperCase();
    if (
      !room ||
      typeof body.lat !== "number" ||
      typeof body.lng !== "number" ||
      Number.isNaN(body.lat) ||
      Number.isNaN(body.lng)
    ) {
      return NextResponse.json({ error: "Invalid GPS beam payload" }, { status: 400 });
    }
    const rec: BeamRecord = {
      lat: body.lat,
      lng: body.lng,
      accuracy: typeof body.accuracy === "number" ? Math.round(body.accuracy) : 0,
      updatedAt: Date.now(),
    };
    beamStore.set(room, rec);
    return NextResponse.json({ ok: true, room, fix: rec });
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }
}
