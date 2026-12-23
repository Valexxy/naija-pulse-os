import { NextRequest, NextResponse } from "next/server";
import { findUserByUsername, SESSION_COOKIE, verifySessionToken } from "@/lib/auth-store";
import { currentHourBucket, makePseudonym } from "@/lib/geohash";
import { ensurePresence } from "@/lib/presence-store";
import { getRankInfo } from "@/lib/xp-engine";

/**
 * POST /api/presence/publish
 * Publishes live Gen-Z telemetry (battery %, charging, vibe, state, username)
 * without exposing exact raw coordinates to other users.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      deviceId?: string;
      lat?: number;
      lng?: number;
      townLabel?: string;
      stateLabel?: string;
      batteryPct?: number;
      charging?: boolean;
      vibe?: string;
      power?: string;
      deviceType?: string;
      networkType?: string;
      statusText?: string;
    };

    const lat = typeof body.lat === "number" && !Number.isNaN(body.lat) ? body.lat : 6.5244;
    const lng = typeof body.lng === "number" && !Number.isNaN(body.lng) ? body.lng : 3.3792;
    if (Math.abs(lat) > 90 || Math.abs(lng) > 180) {
      return NextResponse.json({ ok: false, error: "Coordinates out of range" }, { status: 400 });
    }

    let username: string | undefined;
    let xp: number | undefined;
    let rankTitle: string | undefined;
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    if (token) {
      const session = await verifySessionToken(token);
      if (session) {
        const u = findUserByUsername(session.username);
        if (u) {
          username = u.username;
          xp = u.xp;
          rankTitle = getRankInfo(u.xp).title;
        }
      }
    }

    const deviceId = body.deviceId || "np-unknown-device";
    const hourBucket = currentHourBucket();
    const alias = makePseudonym(username || deviceId, hourBucket);
    const rec = ensurePresence(alias, body.townLabel || "Nigeria", lat, lng, {
      username,
      xp,
      rankTitle,
      stateLabel: body.stateLabel || body.townLabel || "Nigeria",
      batteryPct: typeof body.batteryPct === "number" ? Math.max(1, Math.min(100, Math.round(body.batteryPct))) : undefined,
      charging: typeof body.charging === "boolean" ? body.charging : undefined,
      vibe: body.vibe?.slice(0, 32),
      power: body.power?.slice(0, 24),
      deviceType: body.deviceType?.slice(0, 24),
      networkType: body.networkType?.slice(0, 16),
      statusText: body.statusText?.slice(0, 140),
      isRealUser: true,
    });

    return NextResponse.json({
      ok: true,
      alias: rec.alias,
      username: rec.username ?? null,
      region: rec.cell,
      townLabel: rec.townLabel,
      stateLabel: rec.stateLabel,
      trust: rec.trust,
      vouchCount: rec.vouchCount,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid body" }, { status: 400 });
  }
}
