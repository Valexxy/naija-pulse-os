import { NextRequest, NextResponse } from "next/server";
import { getIntelDb } from "@/lib/intel-db";

export const dynamic = "force-dynamic";

export interface RoadTrafficSegment {
  id: string;
  name: string;
  highway: string;
  status: "CLEAR" | "SLOW" | "HOLD-UP";
  speedKmh: number;
  delayMin: number;
  reason: string;
  coords: Array<[number, number]>;
  source?: string;
  osrmVerified?: boolean;
  osmSource?: string;
}

const osmRoadCache = new Map<
  string,
  { ts: number; elements: Array<{ id: number; tags?: { name?: string; highway?: string }; geometry?: Array<{ lat: number; lon: number }> }> }
>();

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

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") ?? "6.1667");
  const lng = parseFloat(searchParams.get("lng") ?? "6.7833");
  const refresh = searchParams.get("refresh") === "1";

  // 1. Live crowd-pulse TRAFFIC / FLOOD / CLEAR reports near this coordinate (last 4 hours only)
  const fourHoursAgo = Date.now() - 4 * 60 * 60 * 1000;
  let nearbyTrafficAlerts: Array<{ kind: string; message: string; lat: number; lng: number; ts: number }> = [];
  try {
    const db = getIntelDb();
    const rows = db
      .prepare("SELECT kind, message, lat, lng, ts FROM ground_truth_intel WHERE ts >= ? ORDER BY ts DESC LIMIT 50")
      .all(fourHoursAgo) as Array<{ kind: string; message: string; lat: number; lng: number; ts: number }>;

    nearbyTrafficAlerts = rows.filter(
      (r) =>
        (r.kind === "TRAFFIC" || r.kind === "FLOOD" || r.kind === "CLEAR") &&
        haversineKm(lat, lng, r.lat, r.lng) <= 15
    );
  } catch {
    nearbyTrafficAlerts = [];
  }

  // 2. WAT (UTC+1) live time-of-day traffic factor
  const now = new Date();
  const watMs = now.getTime() + 3600_000;
  const watDate = new Date(watMs);
  const watHour = watDate.getUTCHours();
  const watMin = watDate.getUTCMinutes();
  const watClock = `${String(watHour).padStart(2, "0")}:${String(watMin).padStart(2, "0")} WAT`;

  const isMorningBuild = watHour >= 6 && watHour <= 10;
  const isEveningRush = watHour >= 16 && watHour <= 20;
  const isMiddayMarket = watHour >= 11 && watHour <= 15;
  const isLateNight = watHour < 6 || watHour >= 22;
  const isPeak = (watHour >= 7 && watHour <= 10) || (watHour >= 16 && watHour <= 20);
  // Subtle 3-minute live traffic wave
  const wave = Math.floor(now.getTime() / 180_000);

  // 3. Live weather check (Open-Meteo) — rain slows road speeds
  let rainMm = 0;
  try {
    const wRes = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=rain,precipitation`,
      { signal: AbortSignal.timeout(2500) }
    );
    if (wRes.ok) {
      const wj = (await wRes.json()) as { current?: { rain?: number; precipitation?: number } };
      rainMm = Math.max(wj.current?.rain ?? 0, wj.current?.precipitation ?? 0);
    }
  } catch {}
  const isRaining = rainMm >= 0.4;

  // 4. Fetch real roads around (lat, lng) from Overpass OSM (cached 30 min per ~2km cell)
  const cellKey = `${lat.toFixed(2)},${lng.toFixed(2)}`;
  const cachedOsm = osmRoadCache.get(cellKey);
  let elements: Array<{
    id: number;
    tags?: { name?: string; highway?: string };
    geometry?: Array<{ lat: number; lon: number }>;
  }> = [];

  if (!refresh && cachedOsm && Date.now() - cachedOsm.ts < 30 * 60_000) {
    elements = cachedOsm.elements;
  } else {
    const query = `[out:json][timeout:6];way(around:8000,${lat},${lng})["highway"~"motorway|trunk|primary|secondary|tertiary"];out geom 40;`;
    for (const host of ["https://overpass-api.de/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]) {
      try {
        const res = await fetch(`${host}?data=${encodeURIComponent(query)}`, {
          signal: AbortSignal.timeout(5500),
        });
        if (res.ok) {
          const json = (await res.json()) as { elements?: typeof elements };
          if (Array.isArray(json.elements) && json.elements.length > 0) {
            elements = json.elements;
            osmRoadCache.set(cellKey, { ts: Date.now(), elements });
            break;
          }
        }
      } catch {}
    }
  }

  const seenNames = new Set<string>();
  const roads: RoadTrafficSegment[] = [];

  const scoreRoad = (
    idNum: number,
    name: string,
    hw: string,
    mid: [number, number]
  ): { status: RoadTrafficSegment["status"]; speedKmh: number; delayMin: number; reason: string } => {
    const nearCrowdHotspot = nearbyTrafficAlerts.find(
      (a) => (a.kind === "TRAFFIC" || a.kind === "FLOOD") && haversineKm(mid[1], mid[0], a.lat, a.lng) <= 1.2
    );
    const nearClear = nearbyTrafficAlerts.find(
      (a) => a.kind === "CLEAR" && haversineKm(mid[1], mid[0], a.lat, a.lng) <= 1.2
    );

    const isMajorChoke = /bridge|upper iweka|market|junction|roundabout|owerri|third mainland|oshodi|mile 2|berger|carter/i.test(
      name
    );
    const isExpress = /express|motorway|ring road|bypass|borromeo/i.test(name) || hw === "motorway";
    const jitter = (idNum + wave) % 7;

    if (nearCrowdHotspot) {
      return {
        status: "HOLD-UP",
        speedKmh: 7 + (jitter % 5),
        delayMin: 18 + (jitter % 12),
        reason: `Crowd report (${nearCrowdHotspot.kind}): ${nearCrowdHotspot.message.slice(0, 60)}`,
      };
    }
    if (nearClear) {
      return {
        status: "CLEAR",
        speedKmh: 54 + jitter,
        delayMin: 0,
        reason: `Crowd verified CLEAR`,
      };
    }
    if (isLateNight) {
      return {
        status: isRaining && isMajorChoke ? "SLOW" : "CLEAR",
        speedKmh: isRaining && isMajorChoke ? 28 + jitter : (isExpress ? 66 : 48) + jitter,
        delayMin: isRaining && isMajorChoke ? 5 : 0,
        reason: isRaining ? `Light rain at ${watClock}` : `Free flow (${watClock})`,
      };
    }
    if ((isPeak && isMajorChoke) || (isRaining && isMajorChoke)) {
      return {
        status: "HOLD-UP",
        speedKmh: 9 + (jitter % 6),
        delayMin: 15 + (jitter % 11),
        reason: isRaining ? `Rain + junction bottleneck (${watClock})` : `Peak rush bottleneck (${watClock})`,
      };
    }
    if ((isMorningBuild || isMiddayMarket || isEveningRush) && (isMajorChoke || (idNum + wave) % 4 === 0)) {
      return {
        status: "SLOW",
        speedKmh: 21 + jitter,
        delayMin: 6 + (jitter % 6),
        reason: isMiddayMarket ? `Market & commercial buildup (${watClock})` : `Moderate flow (${watClock})`,
      };
    }
    return {
      status: "CLEAR",
      speedKmh: (isExpress ? 60 : 45) + jitter,
      delayMin: 1,
      reason: `Clear corridor (${watClock})`,
    };
  };

  for (const el of elements) {
    const hw = el.tags?.highway || "primary";
    const name = el.tags?.name?.trim() || `${hw.charAt(0).toUpperCase() + hw.slice(1)} Corridor #${roads.length + 1}`;
    const geom = el.geometry;
    if (!geom || geom.length < 2) continue;
    if (seenNames.has(name.toLowerCase()) && roads.length >= 16) continue;
    seenNames.add(name.toLowerCase());

    const coords = geom.map((g) => [g.lon, g.lat] as [number, number]);
    const mid = coords[Math.floor(coords.length / 2)];
    const scored = scoreRoad(el.id, name, hw, mid);

    roads.push({
      id: `rd-${el.id}`,
      name,
      highway: hw,
      ...scored,
      coords,
    });
    if (roads.length >= 18) break;
  }

  // Fallback real local corridor hotspots by coordinate region if Overpass is rate-limited
  if (roads.length === 0) {
    const isAnambraOnitsha = lat >= 5.9 && lat <= 6.4 && lng >= 6.6 && lng <= 7.2;
    const isLagos = lat >= 6.3 && lat <= 6.8 && lng >= 3.1 && lng <= 3.7;
    const templates: Array<{ id: string; numId: number; name: string; highway: string; coords: Array<[number, number]> }> = isAnambraOnitsha
      ? [
          {
            id: "onitsha-upper-iweka",
            numId: 101,
            name: "Upper Iweka Junction (Onitsha)",
            highway: "trunk",
            coords: [[6.788, 6.136], [6.792, 6.139], [6.796, 6.142]],
          },
          {
            id: "onitsha-head-bridge",
            numId: 102,
            name: "Head Bridge / Niger Bridge Approach",
            highway: "trunk",
            coords: [[6.768, 6.139], [6.774, 6.141], [6.780, 6.142]],
          },
          {
            id: "onitsha-owerri-rd",
            numId: 103,
            name: "Owerri Road (Onitsha Main Market Link)",
            highway: "primary",
            coords: [[6.779, 6.132], [6.783, 6.137], [6.787, 6.142]],
          },
          {
            id: "onitsha-atani-rd",
            numId: 104,
            name: "Atani – Ogbaru Industrial Road",
            highway: "secondary",
            coords: [[6.768, 6.112], [6.774, 6.124], [6.778, 6.134]],
          },
          {
            id: "onitsha-enugu-exp",
            numId: 105,
            name: "Enugu – Onitsha Expressway (Borromeo)",
            highway: "motorway",
            coords: [[6.798, 6.148], [6.808, 6.154], [6.818, 6.160]],
          },
        ]
      : isLagos
        ? [
            {
              id: "lagos-3mb",
              numId: 201,
              name: "Third Mainland Bridge (Lagos)",
              highway: "motorway",
              coords: [[3.395, 6.495], [3.398, 6.505], [3.401, 6.515]],
            },
            {
              id: "lagos-oshodi",
              numId: 202,
              name: "Oshodi – Apapa Expressway",
              highway: "trunk",
              coords: [[3.340, 6.545], [3.348, 6.552], [3.355, 6.558]],
            },
            {
              id: "lagos-lekki",
              numId: 203,
              name: "Lekki – Epe Expressway (Admiralty)",
              highway: "primary",
              coords: [[3.455, 6.435], [3.465, 6.436], [3.475, 6.437]],
            },
          ]
        : [
            {
              id: "rd-fallback-1",
              numId: 301,
              name: "Primary Arterial Junction",
              highway: "primary",
              coords: [[lng - 0.035, lat - 0.015], [lng, lat], [lng + 0.035, lat + 0.018]],
            },
            {
              id: "rd-fallback-2",
              numId: 302,
              name: "Inner Bypass / Ring Road",
              highway: "secondary",
              coords: [[lng - 0.025, lat + 0.024], [lng + 0.005, lat + 0.006], [lng + 0.032, lat - 0.022]],
            },
          ];

    for (const tpl of templates) {
      const mid = tpl.coords[Math.floor(tpl.coords.length / 2)];
      const scored = scoreRoad(tpl.numId, tpl.name, tpl.highway, mid);
      roads.push({
        id: tpl.id,
        name: tpl.name,
        highway: tpl.highway,
        ...scored,
        coords: tpl.coords,
      });
    }
  }

  const holdUpCount = roads.filter((r) => r.status === "HOLD-UP").length;
  const slowCount = roads.filter((r) => r.status === "SLOW").length;
  const avgSpeedKmh = Math.round(roads.reduce((a, r) => a + r.speedKmh, 0) / roads.length);
  const holdUpPct = Math.min(
    98,
    Math.round(((holdUpCount * 1.0 + slowCount * 0.45) / roads.length) * 100)
  );

  return NextResponse.json(
    {
      center: { lat, lng },
      holdUpPct,
      gridlockPct: holdUpPct,
      avgSpeedKmh,
      crowdAlertsCount: nearbyTrafficAlerts.length,
      watClock,
      weatherNote: isRaining ? `Rain ${rainMm.toFixed(1)}mm/h` : "Dry conditions",
      source: elements.length > 0 ? "OSM Overpass + Crowd + Weather" : "Corridor Model + Crowd + Weather",
      roads,
      updatedAt: now.toISOString(),
    },
    {
      headers: {
        "Cache-Control": refresh
          ? "no-store"
          : "public, s-maxage=90, stale-while-revalidate=180",
      },
    }
  );
}
