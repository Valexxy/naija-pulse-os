import { NextResponse } from "next/server";
import { checkRateLimit } from "@/lib/rate-limit";
import { currentHourBucket, makePseudonym } from "@/lib/geohash";
import { ensurePresence, voteClaim } from "@/lib/presence-store";

/**
 * POST /api/ground-truth/vote
 * Body: { claimId, vote: "confirm" | "deny", deviceId }
 *
 * One alias = one vote per hour (aliases rotate hourly via the
 * time-bucketed pseudonym). Voting raises the alias's trust score, which
 * weights its future claims more heavily.
 */
export async function POST(req: Request) {
  const rl = checkRateLimit(req, "gt-vote", 30, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }
  try {
    const body = (await req.json()) as {
      claimId?: string;
      vote?: "confirm" | "deny";
      deviceId?: string;
      townLabel?: string;
      claimText?: string;
      category?: "shop-status" | "road" | "price" | "event" | "safety";
      confirmations?: number;
      denials?: number;
    };

    if (!body.claimId || (body.vote !== "confirm" && body.vote !== "deny")) {
      return NextResponse.json({ ok: false, error: "claimId and vote(confirm|deny) required" }, { status: 400 });
    }

    const deviceId = body.deviceId || "np-anon-voter";
    const alias = makePseudonym(deviceId, currentHourBucket());
    ensurePresence(alias, body.townLabel || "Unknown", 6.52, 3.38); // default Lagos center; coords only used server-side
    const result = voteClaim(body.claimId, alias, body.vote, {
      town: body.townLabel,
      text: body.claimText,
      category: body.category,
      confirmations: body.confirmations,
      denials: body.denials,
    });

    if (!result.ok && result.error === "Claim not found") {
      return NextResponse.json(result, { status: 404 });
    }
    return NextResponse.json({
      ...result,
      alias,
      hint: result.ok
        ? "Vote counted — your trust score just went up"
        : "One vote per alias per hour",
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }
}
