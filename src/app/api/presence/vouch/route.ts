import { NextResponse } from "next/server";
import { currentHourBucket, makePseudonym } from "@/lib/geohash";
import { bumpVouch, ensurePresence } from "@/lib/presence-store";

/**
 * POST /api/presence/vouch
 * Body: { deviceId, townLabel? }
 *
 * "Vouch that this area is safe/busy/normal" — raises the caller alias's
 * trust score. Trust-weighted vouches are what make ground-truth claims
 * earned rather than raw vote counts.
 */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { deviceId?: string; townLabel?: string };
    const deviceId = body.deviceId || "np-anon";
    const alias = makePseudonym(deviceId, currentHourBucket());
    ensurePresence(alias, body.townLabel || "Unknown", 6.5244, 3.3792);
    const vouchCount = bumpVouch(alias);
    return NextResponse.json({
      ok: vouchCount >= 0,
      alias,
      vouchCount,
      message: "Vouched — trust raised",
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }
}
