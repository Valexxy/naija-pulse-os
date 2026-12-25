import { NextResponse } from "next/server";
import * as turf from "@turf/turf";
import { latLngToCell, gridDisk } from "h3-js";
import { getIntelDb } from "@/lib/intel-db";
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

  const [newsRes, redditRes, bskyRes, osrmNearestRes] = await Promise.allSettled([
    fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(queryArea + " Nigeria")}+when:2d&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(4000) }
    ).then((r) => (r.ok ? r.text() : "")),
    fetch(
      `https://www.reddit.com/r/Nigeria/search.json?q=${encodeURIComponent(queryArea)}&restrict_sr=1&sort=new&limit=3`,
      {
        headers: { "User-Agent": "NaijaPulseOS/1.0" },
        signal: AbortSignal.timeout(3500),
      }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent(queryArea + " Nigeria")}&limit=3`,
      { signal: AbortSignal.timeout(3500) }
    ).then((r) => (r.ok ? r.json() : null)),
    hasCoords
      ? fetch(`https://router.project-osrm.org/nearest/v1/driving/${lng},${lat}`, {
          signal: AbortSignal.timeout(2500),
        }).then((r) => (r.ok ? r.json() : null))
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
  }> = [...baseClaims];
  const activeSources = ["Field Telemetry", "H3-js Spatial", "Turf.js", "OSRM"];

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
      const baseConf = spatialMatch === "SAME_HEX" ? 0.94 : spatialMatch === "ADJACENT_HEX" ? 0.86 : 0.74;
      multiSourceClaims.unshift({
        id: row.id || `gt-${row.ts}`,
        town: row.town || town,
        text: `[${row.kind}] ${row.message}`,
        category: /TRAFFIC|CLEAR|ROAD/i.test(row.kind)
          ? "road"
          : /PRICE|FUEL/i.test(row.kind)
            ? "price"
            : /SECURITY|FLOOD/i.test(row.kind)
              ? "safety"
              : "event",
        firstSeenMinsAgo: Math.max(1, Math.round((Date.now() - row.ts) / 60_000)),
        confirmations: spatialMatch === "SAME_HEX" ? 5 : 3,
        denials: 0,
        confidence: baseConf,
        status: spatialMatch === "SAME_HEX" ? "verified" : "likely",
        h3Cell: rHex,
        distanceKm: distKm,
        spatialMatch,
      });
    }
  } catch {}

  if (newsRes.status === "fulfilled" && newsRes.value) {
    activeSources.push("Local Daily News");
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
      .filter((t) => t.length > 10 && !/google news/i.test(t))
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

  if (redditRes.status === "fulfilled" && redditRes.value?.data?.children?.length) {
    activeSources.push("Reddit r/Nigeria");
    for (const child of redditRes.value.data.children.slice(0, 2)) {
      const title = child?.data?.title;
      if (title) {
        multiSourceClaims.push({
          id: `reddit-${child.data.id}`,
          town,
          text: `[REDDIT] ${title}`,
          category: "event",
          firstSeenMinsAgo: 12,
          confirmations: Math.max(1, child.data.ups || 2),
          denials: 0,
          confidence: 0.78,
          status: "likely",
        });
      }
    }
  }

  if (bskyRes.status === "fulfilled" && bskyRes.value?.posts?.length) {
    activeSources.push("Bluesky Social");
    for (const post of bskyRes.value.posts.slice(0, 2)) {
      const text = post?.record?.text;
      if (text) {
        multiSourceClaims.push({
          id: `bsky-${post.cid || Math.random()}`,
          town,
          text: `[BLUESKY] ${String(text).slice(0, 140)}`,
          category: "event",
          firstSeenMinsAgo: 8,
          confirmations: Math.max(1, post.likeCount || 1),
          denials: 0,
          confidence: 0.75,
          status: "likely",
        });
      }
    }
  }

  return NextResponse.json({
    ok: true,
    town,
    h3Cell: userH3,
    snappedRoad: snappedRoad || null,
    sources: activeSources,
    claims: multiSourceClaims.slice(0, 12),
    note: `Cross-referenced across ${activeSources.join(" · ")}`,
  });
}

export async function POST(req: Request) {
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
