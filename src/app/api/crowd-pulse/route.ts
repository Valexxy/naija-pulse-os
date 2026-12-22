import { NextRequest, NextResponse } from "next/server";
import { getIntelDb } from "@/lib/intel-db";

export const dynamic = "force-dynamic";

export interface CrowdAlert {
  id: string;
  kind: "TRAFFIC" | "FUEL" | "POWER_ON" | "POWER_OFF" | "CLEAR" | "FLOOD";
  message: string;
  town: string;
  lga: string;
  state: string;
  lat: number;
  lng: number;
  reporterHandle: string;
  trustScore: number;
  verificationTags: string[];
  confirmCount: number;
  flagCount: number;
  createdAt: string;
  ts: number;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function computeTrustScore(baseScore: number, confirms: number, flags: number): number {
  return Math.max(0, Math.min(100, baseScore + confirms * 12 - flags * 28));
}

const crowdStore: CrowdAlert[] = [
  {
    id: "seed-1",
    kind: "TRAFFIC",
    message: "Slow build-up around bridge approach — use inner bypass",
    town: "Onitsha",
    lga: "Onitsha South",
    state: "Anambra",
    lat: 6.1355,
    lng: 6.7845,
    reporterHandle: "@OnitshaGodsEye",
    trustScore: 84,
    verificationTags: ["GPS PROXIMITY VERIFIED", "PEER CONFIRMED"],
    confirmCount: 3,
    flagCount: 0,
    createdAt: new Date(Date.now() - 8 * 60_000).toISOString(),
    ts: Date.now() - 8 * 60_000,
  },
  {
    id: "seed-2",
    kind: "POWER_ON",
    message: "Grid supply restored on feeder line (steady voltage)",
    town: "Ikeja",
    lga: "Ikeja",
    state: "Lagos",
    lat: 6.6018,
    lng: 3.3515,
    reporterHandle: "@IkejaCommander",
    trustScore: 88,
    verificationTags: ["GPS PROXIMITY VERIFIED", "PEER CONFIRMED"],
    confirmCount: 4,
    flagCount: 0,
    createdAt: new Date(Date.now() - 14 * 60_000).toISOString(),
    ts: Date.now() - 14 * 60_000,
  },
  {
    id: "seed-3",
    kind: "CLEAR",
    message: "Expressway moving smoothly, no checkpoints",
    town: "Wuse II",
    lga: "Abuja Municipal",
    state: "FCT Abuja",
    lat: 9.0765,
    lng: 7.4799,
    reporterHandle: "@WuseScout",
    trustScore: 76,
    verificationTags: ["GPS PROXIMITY VERIFIED"],
    confirmCount: 2,
    flagCount: 0,
    createdAt: new Date(Date.now() - 22 * 60_000).toISOString(),
    ts: Date.now() - 22 * 60_000,
  },
];

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const state = (searchParams.get("state") ?? "").trim().toLowerCase();
  const db = getIntelDb();

  // Seed initial baseline if DB table is empty
  const countRow = db.prepare("SELECT COUNT(*) as c FROM ground_truth_intel").get() as { c: number };
  if (countRow.c === 0) {
    const ins = db.prepare(
      `INSERT OR IGNORE INTO ground_truth_intel (id, kind, message, town, lga, state, lat, lng, reporter_handle, trust_score, verification_tags_json, confirm_count, flag_count, created_at, ts)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    for (const s of crowdStore) {
      ins.run(
        s.id,
        s.kind,
        s.message,
        s.town,
        s.lga,
        s.state,
        s.lat,
        s.lng,
        s.reporterHandle,
        s.trustScore,
        JSON.stringify(s.verificationTags),
        s.confirmCount,
        s.flagCount,
        s.createdAt,
        s.ts
      );
    }
  }

  const rows = db
    .prepare(
      "SELECT * FROM ground_truth_intel WHERE NOT (flag_count >= 3 AND flag_count > confirm_count) ORDER BY ts DESC LIMIT 30"
    )
    .all() as Array<{
    id: string;
    kind: CrowdAlert["kind"];
    message: string;
    town: string;
    lga: string;
    state: string;
    lat: number;
    lng: number;
    reporter_handle: string;
    trust_score: number;
    verification_tags_json: string;
    confirm_count: number;
    flag_count: number;
    created_at: string;
    ts: number;
  }>;

  const mapped: CrowdAlert[] = rows.map((r) => ({
    id: r.id,
    kind: r.kind,
    message: r.message,
    town: r.town,
    lga: r.lga,
    state: r.state,
    lat: r.lat,
    lng: r.lng,
    reporterHandle: r.reporter_handle,
    trustScore: r.trust_score,
    verificationTags: JSON.parse(r.verification_tags_json || "[]") as string[],
    confirmCount: r.confirm_count,
    flagCount: r.flag_count,
    createdAt: r.created_at,
    ts: r.ts,
  }));

  const filtered = state
    ? [
        ...mapped.filter((a) => a.state.toLowerCase() === state),
        ...mapped.filter((a) => a.state.toLowerCase() !== state),
      ]
    : mapped;
  return NextResponse.json({ alerts: filtered.slice(0, 20) });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<CrowdAlert> & {
      deviceLat?: number;
      deviceLng?: number;
    };
    if (!body.kind || !body.message?.trim()) {
      return NextResponse.json({ error: "Missing alert kind or message" }, { status: 400 });
    }

    const msg = body.message.trim().slice(0, 180);
    const handle = (body.reporterHandle ?? "@AnonymousScout").trim().slice(0, 24);

    // Anti-spam check: prevent duplicate reports within 45 seconds
    const recentDup = crowdStore.find(
      (a) =>
        Date.now() - a.ts < 45_000 &&
        (a.message.toLowerCase() === msg.toLowerCase() || a.reporterHandle === handle)
    );
    if (recentDup) {
      return NextResponse.json(
        { error: "Rate limit: wait 45s before posting another ground-truth report." },
        { status: 429 }
      );
    }

    const lat = typeof body.lat === "number" ? body.lat : 6.5244;
    const lng = typeof body.lng === "number" ? body.lng : 3.3792;
    const verificationTags: string[] = [];
    let baseTrust = 45;

    // Layer 1: Device GPS Geofence Check (<= 5km from reported pinpoint)
    if (
      typeof body.deviceLat === "number" &&
      typeof body.deviceLng === "number" &&
      !Number.isNaN(body.deviceLat) &&
      !Number.isNaN(body.deviceLng)
    ) {
      const distKm = haversineKm(body.deviceLat, body.deviceLng, lat, lng);
      if (distKm <= 5) {
        baseTrust += 30;
        verificationTags.push("GPS PROXIMITY VERIFIED");
      } else {
        verificationTags.push(`REMOTE REPORT (${distKm.toFixed(0)}km away)`);
      }
    } else {
      verificationTags.push("UNVERIFIED GPS");
    }

    // Layer 2: Open-Meteo Live Weather Cross-Check for Flood/Rain claims
    if (body.kind === "FLOOD" || /rain|flood|storm/i.test(msg)) {
      try {
        const wRes = await fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=precipitation,rain&hourly=precipitation_probability&forecast_days=1`,
          { signal: AbortSignal.timeout(3500) }
        );
        if (wRes.ok) {
          const wj = (await wRes.json()) as {
            current?: { precipitation?: number; rain?: number };
            hourly?: { precipitation_probability?: number[] };
          };
          const rainNow = (wj.current?.precipitation ?? 0) + (wj.current?.rain ?? 0);
          const maxProb = Math.max(0, ...(wj.hourly?.precipitation_probability?.slice(0, 4) ?? [0]));
          if (rainNow > 0 || maxProb >= 40) {
            baseTrust += 20;
            verificationTags.push("OPEN-METEO CONFIRMED");
          } else {
            baseTrust -= 20;
            verificationTags.push("WEATHER MISMATCH");
          }
        }
      } catch {
        // ignore timeout
      }
    }

    const item: CrowdAlert = {
      id: `cp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      kind: body.kind,
      message: msg,
      town: (body.town ?? "Nigeria").trim(),
      lga: (body.lga ?? "").trim(),
      state: (body.state ?? "Nigeria").trim(),
      lat,
      lng,
      reporterHandle: handle,
      trustScore: computeTrustScore(baseTrust, 0, 0),
      verificationTags,
      confirmCount: 0,
      flagCount: 0,
      createdAt: new Date().toISOString(),
      ts: Date.now(),
    };
    const db = getIntelDb();
    db.prepare(
      `INSERT INTO ground_truth_intel (id, kind, message, town, lga, state, lat, lng, reporter_handle, trust_score, verification_tags_json, confirm_count, flag_count, created_at, ts)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      item.id,
      item.kind,
      item.message,
      item.town,
      item.lga,
      item.state,
      item.lat,
      item.lng,
      item.reporterHandle,
      item.trustScore,
      JSON.stringify(item.verificationTags),
      item.confirmCount,
      item.flagCount,
      item.createdAt,
      item.ts
    );
    return NextResponse.json({ ok: true, alert: item });
  } catch {
    return NextResponse.json({ error: "Invalid payload" }, { status: 400 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const body = (await req.json()) as { id?: string; vote?: "confirm" | "flag" };
    if (!body.id || (body.vote !== "confirm" && body.vote !== "flag")) {
      return NextResponse.json({ error: "Invalid vote" }, { status: 400 });
    }
    const db = getIntelDb();
    const row = db.prepare("SELECT * FROM ground_truth_intel WHERE id = ?").get(body.id) as
      | { confirm_count: number; flag_count: number; verification_tags_json: string }
      | undefined;
    if (!row) {
      return NextResponse.json({ error: "Alert not found" }, { status: 404 });
    }
    const confirms = row.confirm_count + (body.vote === "confirm" ? 1 : 0);
    const flags = row.flag_count + (body.vote === "flag" ? 1 : 0);
    const tags = JSON.parse(row.verification_tags_json || "[]") as string[];
    if (body.vote === "confirm" && confirms >= 2 && !tags.includes("PEER CONFIRMED")) {
      tags.push("PEER CONFIRMED");
    }
    const trust = computeTrustScore(55, confirms, flags);
    db.prepare(
      "UPDATE ground_truth_intel SET confirm_count = ?, flag_count = ?, trust_score = ?, verification_tags_json = ? WHERE id = ?"
    ).run(confirms, flags, trust, JSON.stringify(tags), body.id);
    return NextResponse.json({ ok: true, trustScore: trust, confirmCount: confirms, flagCount: flags });
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }
}
