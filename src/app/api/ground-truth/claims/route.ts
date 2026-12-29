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

  const [newsRes, nairalandRes, xSocialRes, ytNgRes, redditRes, bskyRes, mastodonRes, lemmyRes, osrmNearestRes] = await Promise.allSettled([
    fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(queryArea + " Nigeria")}+when:2d&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(4000) }
    ).then((r) => (r.ok ? r.text() : "")),
    // 1. Nairaland (Nigeria's #1 daily grassroots forum for fuel, market prices, roads & state gist)
    fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(`site:nairaland.com (${state || town || "Nigeria"} OR petrol OR rice OR traffic OR NEPA)`) }+when:3d&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(4000) }
    ).then((r) => (r.ok ? r.text() : "")),
    // 2. X (Twitter) + TikTok + Instagram + Facebook public Nigerian indexed posts
    fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(`(site:x.com OR site:twitter.com OR site:tiktok.com OR site:instagram.com) (${state || town || "Nigeria"} OR Lagos OR Abuja OR fuel OR rice OR traffic)`) }+when:3d&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(4000) }
    ).then((r) => (r.ok ? r.text() : "")),
    // 3. YouTube Nigeria (Channels TV / Nigerian street & news official XML feed)
    fetch(
      `https://www.youtube.com/feeds/videos.xml?channel_id=UCEXGDNclvmg6RW0vipJYsTQ`,
      { signal: AbortSignal.timeout(3500) }
    ).then((r) => (r.ok ? r.text() : "")),
    fetch(
      `https://www.reddit.com/r/Nigeria/search.json?q=${encodeURIComponent(state || town || "Nigeria")}&restrict_sr=1&sort=new&limit=4`,
      {
        headers: { "User-Agent": "NaijaPulseOS/1.0" },
        signal: AbortSignal.timeout(3500),
      }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent(`${state || "Nigeria"} Nigeria`)}&limit=4`,
      { signal: AbortSignal.timeout(3500) }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://mastodon.social/api/v1/timelines/tag/nigeria?limit=3`,
      { signal: AbortSignal.timeout(3500) }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://lemmy.world/api/v3/search?q=${encodeURIComponent(`${state || "Nigeria"} Nigeria`)}&type_=Posts&limit=3`,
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
    sourcePlatform?: string;
    sourceUrl?: string;
  }> = [...baseClaims];
  const activeSources = ["Field Telemetry", "H3-js Spatial", "Turf.js", "OSRM"];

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

  // Parse Nairaland, X/TikTok/IG, and YouTube Nigeria real-time grassroots posts FIRST
  const parseRssSocial = (xml: string, platformLabel: string, idPrefix: string, maxItems: number) => {
    const matches = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, maxItems);
    if (matches.length > 0) activeSources.push(platformLabel);
    for (let i = 0; i < matches.length; i++) {
      const block = matches[i][1];
      const rawTitle = (block.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>(.*?)<\/title>/)?.[1] ||
        block.match(/<title>(.*?)<\/title>/)?.[1] || "")
        .replace(/\s+-\s+[^-]+$/, "")
        .trim();
      const link = block.match(/<link>(.*?)<\/link>/)?.[1]?.trim();
      const pubDate = block.match(/<pubDate>(.*?)<\/pubDate>/)?.[1]?.trim();
      if (!rawTitle || rawTitle.length < 6) continue;
      const pubMs = pubDate ? Date.parse(pubDate) : NaN;
      const minsAgo = Number.isNaN(pubMs) ? 18 : Math.max(1, Math.round((Date.now() - pubMs) / 60_000));
      const ngnMatch = rawTitle.match(/₦\s?([\d,]+)/);
      const priceNgn = ngnMatch ? Number(ngnMatch[1].replace(/,/g, "")) : undefined;
      multiSourceClaims.push({
        id: `${idPrefix}-${i}-${rawTitle.slice(0, 12).replace(/\W/g, "")}`,
        town,
        text: `[${platformLabel.toUpperCase()}] ${rawTitle}`,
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
    parseRssSocial(nairalandRes.value, "Nairaland", "nl", 3);
  }
  if (xSocialRes.status === "fulfilled" && xSocialRes.value) {
    parseRssSocial(xSocialRes.value, "X / TikTok / IG", "xsoc", 3);
  }
  if (ytNgRes.status === "fulfilled" && ytNgRes.value) {
    const entries = [...ytNgRes.value.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 2);
    if (entries.length > 0) activeSources.push("YouTube NG");
    entries.forEach((m, i) => {
      const b = m[1];
      const title = b.match(/<title>(.*?)<\/title>/)?.[1]?.trim();
      const link = b.match(/<link[^>]+href="([^"]+)"/)?.[1]?.trim();
      const pub = b.match(/<published>(.*?)<\/published>/)?.[1]?.trim();
      if (!title) return;
      const pubMs = pub ? Date.parse(pub) : NaN;
      multiSourceClaims.push({
        id: `ytng-${i}-${title.slice(0, 10).replace(/\W/g, "")}`,
        town,
        text: `[YOUTUBE NG] ${title}`,
        category: classifySocialCategory(title),
        firstSeenMinsAgo: Number.isNaN(pubMs) ? 20 : Math.max(1, Math.round((Date.now() - pubMs) / 60_000)),
        confirmations: 4,
        denials: 0,
        confidence: 0.85,
        status: "likely",
        sourcePlatform: "YouTube NG",
        sourceUrl: link,
      });
    });
  }

  if (redditRes.status === "fulfilled" && redditRes.value?.data?.children?.length) {
    activeSources.push("Reddit r/Nigeria");
    for (const child of redditRes.value.data.children.slice(0, 3)) {
      const title = child?.data?.title;
      if (title) {
        const createdMs = child.data.created_utc ? child.data.created_utc * 1000 : Date.now() - 12 * 60_000;
        multiSourceClaims.push({
          id: `reddit-${child.data.id}`,
          town,
          text: `[REDDIT] ${title}`,
          category: classifySocialCategory(title),
          firstSeenMinsAgo: Math.max(1, Math.round((Date.now() - createdMs) / 60_000)),
          confirmations: Math.max(1, child.data.ups || 2),
          denials: 0,
          confidence: 0.78,
          status: "likely",
          sourcePlatform: "Reddit",
          sourceUrl: child.data.permalink ? `https://www.reddit.com${child.data.permalink}` : undefined,
        });
      }
    }
  }

  if (bskyRes.status === "fulfilled" && bskyRes.value?.posts?.length) {
    activeSources.push("Bluesky ATProto");
    for (const post of bskyRes.value.posts.slice(0, 3)) {
      const text = post?.record?.text;
      if (text) {
        const createdMs = post?.record?.createdAt ? Date.parse(post.record.createdAt) : Date.now() - 8 * 60_000;
        const rkey = typeof post.uri === "string" ? post.uri.split("/").pop() : "";
        const handle = post?.author?.handle;
        multiSourceClaims.push({
          id: `bsky-${post.cid || Math.random()}`,
          town,
          text: `[BLUESKY] ${String(text).replace(/\s+/g, " ").slice(0, 150)}`,
          category: classifySocialCategory(String(text)),
          firstSeenMinsAgo: Number.isNaN(createdMs) ? 8 : Math.max(1, Math.round((Date.now() - createdMs) / 60_000)),
          confirmations: Math.max(1, post.likeCount || 1),
          denials: 0,
          confidence: 0.79,
          status: "likely",
          sourcePlatform: "Bluesky",
          sourceUrl: handle && rkey ? `https://bsky.app/profile/${handle}/post/${rkey}` : undefined,
        });
      }
    }
  }

  if (mastodonRes.status === "fulfilled" && Array.isArray(mastodonRes.value)) {
    activeSources.push("Mastodon Fediverse");
    for (const st of (mastodonRes.value as Array<{ id?: string; content?: string; created_at?: string; url?: string; favourites_count?: number }>).slice(0, 3)) {
      const clean = (st.content || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
      if (!clean) continue;
      const createdMs = st.created_at ? Date.parse(st.created_at) : Date.now() - 15 * 60_000;
      multiSourceClaims.push({
        id: `masto-${st.id || Math.random()}`,
        town,
        text: `[MASTODON] ${clean.slice(0, 150)}`,
        category: classifySocialCategory(clean),
        firstSeenMinsAgo: Number.isNaN(createdMs) ? 15 : Math.max(1, Math.round((Date.now() - createdMs) / 60_000)),
        confirmations: Math.max(1, st.favourites_count || 1),
        denials: 0,
        confidence: 0.76,
        status: "likely",
        sourcePlatform: "Mastodon",
        sourceUrl: st.url,
      });
    }
  }

  if (lemmyRes.status === "fulfilled" && lemmyRes.value?.posts?.length) {
    activeSources.push("Lemmy OpenWeb");
    for (const item of (lemmyRes.value.posts as Array<{ post?: { id?: number; name?: string; published?: string; ap_id?: string }; counts?: { upvotes?: number } }>).slice(0, 2)) {
      const title = item.post?.name;
      if (!title) continue;
      const createdMs = item.post?.published ? Date.parse(item.post.published) : Date.now() - 25 * 60_000;
      multiSourceClaims.push({
        id: `lemmy-${item.post?.id || Math.random()}`,
        town,
        text: `[LEMMY] ${title}`,
        category: classifySocialCategory(title),
        firstSeenMinsAgo: Number.isNaN(createdMs) ? 25 : Math.max(1, Math.round((Date.now() - createdMs) / 60_000)),
        confirmations: Math.max(1, item.counts?.upvotes || 1),
        denials: 0,
        confidence: 0.75,
        status: "likely",
        sourcePlatform: "Lemmy",
        sourceUrl: item.post?.ap_id,
      });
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
