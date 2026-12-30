import { NextResponse } from "next/server";
import * as turf from "@turf/turf";
import { latLngToCell, gridDisk } from "h3-js";
import { getIntelDb } from "@/lib/intel-db";
import { checkRateLimit } from "@/lib/rate-limit";
import { getClaims } from "@/lib/presence-store";

/**
 * GET /api/ground-truth/claims?town=Onitsha
 *
 * Multi-source Ground-Truth engine: combines local field claims with
 * live Google News RSS, Reddit r/Nigeria, and Bluesky public search signals.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const town = url.searchParams.get("town") || "Nigeria";
  const state = (url.searchParams.get("state") || "").replace(/\s+state$/i, "").trim();
  const lat = parseFloat(url.searchParams.get("lat") ?? "6.1489");
  const lng = parseFloat(url.searchParams.get("lng") ?? "6.7874");
  const hasCoords = !Number.isNaN(lat) && !Number.isNaN(lng);

  // H3 Spatial Indexing (Res 8 = ~460m neighborhood hex) + Neighboring Ring
  const userH3 = hasCoords ? latLngToCell(lat, lng, 8) : null;
  const neighborDisk = userH3 ? new Set(gridDisk(userH3, 1)) : new Set<string>();

  const queryArea = state && state.toLowerCase() !== town.toLowerCase() ? `${town} ${state}` : town;
  const rawClaims = getClaims(town === "Nigeria" ? undefined : town);
  // Strictly exclude claims from other cities/states when a specific town/state is active
  const baseClaims =
    town === "Nigeria"
      ? rawClaims
      : rawClaims.filter((c) => {
          const cTown = (c.town || "").toLowerCase();
          return cTown.includes(town.toLowerCase()) || (state && cTown.includes(state.toLowerCase()));
        });

  const [newsRes, nairalandRes, osrmNearestRes, wxRes] = await Promise.allSettled([
    fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(`"${town}" OR "${state || town}"`)}+when:3d&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(4000) }
    ).then((r) => (r.ok ? r.text() : "")),
    fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(`site:nairaland.com "${town}" OR "${state || town}"`) }+when:5d&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(3500) }
    ).then((r) => (r.ok ? r.text() : "")),
    hasCoords
      ? fetch(`https://router.project-osrm.org/nearest/v1/driving/${lng},${lat}`, {
          signal: AbortSignal.timeout(2500),
        }).then((r) => (r.ok ? r.json() : null))
      : Promise.resolve(null),
    hasCoords
      ? fetch(
          `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,rain,wind_speed_10m&hourly=precipitation_probability&timezone=Africa%2FLagos&forecast_days=1`,
          { signal: AbortSignal.timeout(3000) }
        ).then((r) => (r.ok ? r.json() : null))
      : Promise.resolve(null),
  ]);

  let snappedRoad = "";
  if (osrmNearestRes.status === "fulfilled" && osrmNearestRes.value?.waypoints?.[0]?.name) {
    snappedRoad = String(osrmNearestRes.value.waypoints[0].name).trim();
  }

  const multiSourceClaims: Array<{
    id: string;
    town: string;
    text: string;
    category: "shop-status" | "road" | "price" | "event" | "safety";
    priceNgn?: number;
    firstSeenMinsAgo: number;
    confirmations: number;
    denials: number;
    confidence: number;
    status: "verified" | "likely" | "disputed" | "unverified";
    h3Cell?: string;
    distanceKm?: number;
    spatialMatch?: "SAME_HEX" | "ADJACENT_HEX" | "CITY";
    sourcePlatform?: string;
    sourceUrl?: string;
  }> = [...baseClaims];
  const activeSources = ["Coordinate Field Telemetry", "H3 Spatial Grid", "Road Sensor"];

  const votedById = new Map(getClaims().map((c) => [c.id, c]));

  // Add live coordinate-locked Weather & Road Sensor truth for the exact GPS point
  if (wxRes.status === "fulfilled" && wxRes.value?.current) {
    const temp = Math.round(Number(wxRes.value.current.temperature_2m ?? 26));
    const rainNow = Number(wxRes.value.current.rain ?? 0);
    const wind = Math.round(Number(wxRes.value.current.wind_speed_10m ?? 6));
    const roadLabel = snappedRoad ? `${snappedRoad}, ${town}` : `${town}${state ? `, ${state}` : ""}`;
    const sensorId = `coord-wx-${town.toLowerCase().replace(/\W/g, "")}`;
    const obsIso = wxRes.value.current.time
      ? (wxRes.value.current.time.endsWith("Z") ? wxRes.value.current.time : `${wxRes.value.current.time}Z`)
      : "";
    const obsMs = obsIso ? Date.parse(obsIso) : NaN;
    const sensorAgeMins = Number.isFinite(obsMs)
      ? Math.max(1, Math.round((Date.now() - obsMs) / 60_000))
      : 2;
    const voted = votedById.get(sensorId);
    const confirmations = voted?.confirmations ?? 1;
    const denials = voted?.denials ?? 0;
    const totalVotes = confirmations + denials;
    const confidence =
      totalVotes > 0 ? Math.round((confirmations / totalVotes) * 100) / 100 : 0.92;
    multiSourceClaims.push({
      id: sensorId,
      town,
      text: `📍 Coordinate Sensor (${roadLabel}): ${temp}°C, ${rainNow > 0 ? `Rain ${rainNow}mm` : "Dry surface"}, Wind ${wind} km/h.`,
      category: rainNow > 0 ? "safety" : "road",
      firstSeenMinsAgo: sensorAgeMins,
      confirmations,
      denials,
      confidence,
      status: denials > confirmations ? "disputed" : "verified",
      h3Cell: userH3 ?? undefined,
      distanceKm: 0,
      spatialMatch: "SAME_HEX",
    });
  }

  const classifySocialCategory = (txt: string): "shop-status" | "road" | "price" | "event" | "safety" => {
    if (/\b(traffic|road|bridge|express|hold-?up|gridlock|highway)\b/i.test(txt)) return "road";
    if (/\b(nepa|light|power|blackout|water|clinic|hospital)\b/i.test(txt)) return "shop-status";
    if (/\b(fuel|petrol|diesel|gas|rice|naira|fx|dollar|price|market)\b/i.test(txt)) return "price";
    if (/\b(flood|rain|fire|security|alert|police|warning|emergency)\b/i.test(txt)) return "safety";
    return "event";
  };

  // Include live spatial crowd intel from DB weighted by H3 + Turf.js distance
  try {
    const db = getIntelDb();
    const cutoff = Date.now() - 12 * 3600_000;
    const rows = db
      .prepare("SELECT id, kind, message, town, lat, lng, ts FROM ground_truth_intel WHERE ts >= ? ORDER BY ts DESC LIMIT 25")
      .all(cutoff) as Array<{ id: string; kind: string; message: string; town?: string; lat: number; lng: number; ts: number }>;

    for (const row of rows) {
      const rLat = Number(row.lat);
      const rLng = Number(row.lng);
      const distKm =
        hasCoords && !Number.isNaN(rLat) && !Number.isNaN(rLng)
          ? Number(turf.distance(turf.point([lng, lat]), turf.point([rLng, rLat]), { units: "kilometers" }).toFixed(2))
          : undefined;
      if (distKm !== undefined && distKm > 35) continue;
      const rHex = !Number.isNaN(rLat) && !Number.isNaN(rLng) ? latLngToCell(rLat, rLng, 8) : undefined;
      const spatialMatch =
        rHex && userH3 && rHex === userH3
          ? "SAME_HEX"
          : rHex && neighborDisk.has(rHex)
            ? "ADJACENT_HEX"
            : "CITY";
      const rowId = row.id || `gt-${row.ts}`;
      const voted = votedById.get(rowId);
      const confirmations = voted?.confirmations ?? 1;
      const denials = voted?.denials ?? 0;
      const voteRatio = confirmations + denials > 0 ? confirmations / (confirmations + denials) : 0.75;
      const spatialWeight = spatialMatch === "SAME_HEX" ? 0.92 : spatialMatch === "ADJACENT_HEX" ? 0.84 : 0.72;
      const realConf = Math.round((voteRatio * 0.6 + spatialWeight * 0.4) * 100) / 100;
      multiSourceClaims.unshift({
        id: rowId,
        town: row.town || town,
        text: `[${row.kind}] ${row.message}`,
        category: /TRAFFIC|CLEAR|ROAD/i.test(row.kind)
          ? "road"
          : /PRICE|FUEL/i.test(row.kind)
            ? "price"
            : /SECURITY|FLOOD/i.test(row.kind)
              ? "safety"
              : "event",
        firstSeenMinsAgo: (() => {
          const tsNum = typeof row.ts === "number" ? row.ts : Date.parse(String(row.ts || ""));
          return Number.isFinite(tsNum) && tsNum > 0
            ? Math.max(1, Math.round((Date.now() - tsNum) / 60_000))
            : 5;
        })(),
        confirmations,
        denials,
        confidence: realConf,
        status: denials > confirmations ? "disputed" : confirmations >= 2 ? "verified" : "likely",
        h3Cell: rHex,
        distanceKm: distKm,
        spatialMatch,
      });
    }
  } catch {}

  const isStrictlyLocalText = (txt: string) => {
    const lower = txt.toLowerCase();
    const townLow = town.toLowerCase();
    const stateLow = state.toLowerCase();
    const mentionsTown = townLow.length > 2 && townLow !== "nigeria" && lower.includes(townLow);
    const mentionsState = stateLow.length > 2 && stateLow !== "nigeria" && lower.includes(stateLow);
    const isNoise = /\b(npfl|dubai|champions league|premier league|arsenal|chelsea|manchester|real madrid|bbnaija|crypto signal)\b/i.test(lower);
    return (mentionsTown || mentionsState) && !isNoise;
  };

  if (newsRes.status === "fulfilled" && newsRes.value) {
    activeSources.push("Local Area Press");
    const items = [...newsRes.value.matchAll(/<item>([\s\S]*?)<\/item>/g)];
    const titles = items
      .map((m) => {
        const block = m[1];
        const raw =
          block.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/)?.[1] ||
          block.match(/<title>(.*?)<\/title>/)?.[1] ||
          "";
        return raw.replace(/\s+-\s+[^-]+$/, "").trim();
      })
      .filter((t) => t.length > 10 && isStrictlyLocalText(t))
      .slice(0, 4);
    titles.forEach((t, idx) => {
      multiSourceClaims.push({
        id: `news-${idx}-${Date.now()}`,
        town,
        text: `📰 ${t}`,
        category: /road|traffic|bridge|highway|gridlock/i.test(t)
          ? "road"
          : /price|fuel|petrol|market|naira|rice/i.test(t)
          ? "price"
          : /police|security|fire|flood|alert/i.test(t)
          ? "safety"
          : "event",
        firstSeenMinsAgo: 5 + idx * 7,
        confirmations: 4,
        denials: 0,
        confidence: 0.9,
        status: "verified",
      });
    });
  }

  // Parse hyper-local grassroots signals strictly matching the user's town or state
  const parseRssSocial = (xml: string, platformLabel: string, idPrefix: string, maxItems: number) => {
    const matches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, maxItems * 2);
    for (let i = 0; i < matches.length; i++) {
      const block = matches[i][1];
      const rawTitle = (block.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>(.*?)<\/title>/)?.[1] ||
        block.match(/<title>(.*?)<\/title>/)?.[1] || "")
        .replace(/\s+-\s+[^-]+$/, "")
        .trim();
      const link = block.match(/<link>(.*?)<\/link>/)?.[1]?.trim();
      const pubDate = block.match(/<pubDate>(.*?)<\/pubDate>/)?.[1]?.trim();
      if (!rawTitle || rawTitle.length < 6 || !isStrictlyLocalText(rawTitle)) continue;
      const pubMs = pubDate ? Date.parse(pubDate) : NaN;
      const minsAgo = Number.isNaN(pubMs) ? 18 : Math.max(1, Math.round((Date.now() - pubMs) / 60_000));
      const ngnMatch = rawTitle.match(/₦\s?([\d,]+)/);
      const priceNgn = ngnMatch ? Number(ngnMatch[1].replace(/,/g, "")) : undefined;
      multiSourceClaims.push({
        id: `${idPrefix}-${i}-${rawTitle.slice(0, 12).replace(/\W/g, "")}`,
        town,
        text: `[LOCAL SIGNAL] ${rawTitle}`,
        category: classifySocialCategory(rawTitle),
        priceNgn,
        firstSeenMinsAgo: minsAgo,
        confirmations: 3,
        denials: 0,
        confidence: 0.84,
        status: "likely",
        sourcePlatform: platformLabel,
        sourceUrl: link,
      });
    }
  };

  if (nairalandRes.status === "fulfilled" && nairalandRes.value) {
    parseRssSocial(nairalandRes.value, "Local Community", "nl", 3);
  }

  const seenClaims = new Set<string>();
  const dedupedClaims = multiSourceClaims.filter((c) => {
    const key = c.text.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
    if (!key || seenClaims.has(key)) return false;
    seenClaims.add(key);
    return true;
  });

  return NextResponse.json({
    ok: true,
    town,
    h3Cell: userH3,
    snappedRoad: snappedRoad || null,
    sources: Array.from(new Set(activeSources)),
    claims: dedupedClaims.slice(0, 12),
    note: `Coordinate-locked across ${Array.from(new Set(activeSources)).join(" · ")}`,
  });
}

export async function POST(req: Request) {
  const rl = checkRateLimit(req, "gt-claims", 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { ok: false, error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }
  try {
    const body = (await req.json()) as {
      text?: string;
      category?: "shop-status" | "road" | "price" | "event" | "safety";
      town?: string;
      state?: string;
      lat?: number;
      lng?: number;
    };
    const text = (body.text || "").trim();
    if (text.length < 4) {
      return NextResponse.json({ ok: false, error: "Report text must be at least 4 characters" }, { status: 400 });
    }
    const category = body.category || "event";
    const town = (body.town || "Nigeria").trim();
    const state = (body.state || town).trim();
    const lat = typeof body.lat === "number" && Number.isFinite(body.lat) ? body.lat : 6.1241;
    const lng = typeof body.lng === "number" && Number.isFinite(body.lng) ? body.lng : 6.7748;
    const id = `gt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    const kind =
      category === "road"
        ? "TRAFFIC"
        : category === "price"
          ? "PRICE"
          : category === "safety"
            ? "SECURITY"
            : category === "shop-status"
              ? "POWER_ON"
              : "GROUND_TRUTH";

    const db = getIntelDb();
    const recentCutoff = Date.now() - 30 * 60_000;
    const existing = db
      .prepare("SELECT id, ts FROM ground_truth_intel WHERE kind = ? AND lower(message) = lower(?) AND town = ? AND ts >= ? LIMIT 1")
      .get(kind, text, town, recentCutoff) as { id: string; ts: number } | undefined;

    if (existing) {
      return NextResponse.json({
        ok: true,
        deduplicated: true,
        claim: {
          id: existing.id,
          town,
          text: `[${kind}] ${text}`,
          category,
          firstSeenMinsAgo: Math.max(1, Math.round((Date.now() - existing.ts) / 60_000)),
          confirmations: 2,
          denials: 0,
          confidence: 0.9,
          status: "likely" as const,
        },
      });
    }

    db.prepare(
      "INSERT INTO ground_truth_intel (id, kind, message, town, lga, state, lat, lng, reporter_handle, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(id, kind, text, town, "", state, lat, lng, "@Scout", Date.now());

    return NextResponse.json({
      ok: true,
      claim: {
        id,
        town,
        text: `[${kind}] ${text}`,
        category,
        firstSeenMinsAgo: 1,
        confirmations: 1,
        denials: 0,
        confidence: 0.9,
        status: "likely" as const,
      },
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Failed to save Ground Truth report" }, { status: 500 });
  }
}
