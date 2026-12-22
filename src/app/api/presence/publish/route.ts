import { NextResponse } from "next/server";
import {
  currentHourBucket,
  makePseudonym,
} from "@/lib/geohash";
import { ensurePresence } from "@/lib/presence-store";

/**
 * POST /api/presence/publish
 * Body: { deviceId, lat, lng, townLabel, granularity? }
 *
 * The server is the ONLY place raw coordinates live. The client receives a
 * time-bucketed pseudonym + its own coarse geohash region — it can NEVER
 * see another user's coordinates.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as {
      deviceId?: string;
      lat?: number;
      lng?: number;
      townLabel?: string;
    };

    if (!body.lat || !body.lng || typeof body.lat !== "number" || typeof body.lng !== "number") {
      return NextResponse.json({ ok: false, error: "lat/lng required" }, { status: 400 });
    }
    if (Math.abs(body.lat) > 90 || Math.abs(body.lng) > 180) {
      return NextResponse.json({ ok: false, error: "Coordinates out of range" }, { status: 400 });
    }

    const deviceId = body.deviceId || "np-unknown-device";
    const hourBucket = currentHourBucket();
    const alias = makePseudonym(deviceId, hourBucket);
    const rec = ensurePresence(alias, body.townLabel || "Unknown", body.lat, body.lng);

    return NextResponse.json({
      ok: true,
      alias: rec.alias,
      region: rec.cell, // coarse geohash hint for the user's own location
      townLabel: rec.townLabel,
      trust: rec.trust,
      vouchCount: rec.vouchCount,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }
}
