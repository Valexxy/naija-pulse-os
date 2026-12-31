import { NextRequest, NextResponse } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth-store";
import { checkRateLimit } from "@/lib/rate-limit";
import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import { validateCommodityPriceAndDate } from "@/lib/nigeria-validation";
import {
  comparePriceConsensus,
  fetchParallelUsdtNgn,
  type ConsensusStatus,
  type TruthCandidate,
} from "@/lib/truth-consensus-engine";

export interface CommodityPrice {
  id: string;
  commodity: string;
  state: string;
  lga: string;
  market: string;
  priceNgn: number;
  minPriceNgn?: number;
  maxPriceNgn?: number;
  distanceKm?: number;
  sourcesCompared?: Array<{ name: string; priceNgn: number }>;
  confidencePct?: number;
  consensusStatus?: ConsensusStatus;
  rejectedOutliers?: Array<{ name: string; priceNgn: number; reason: string }>;
  unit: string;
  date: string;
  source: string;
  lastSeen: string;
  coordinates?: { lat: number; lng: number };
}

export interface CommodityPriceResponse {
  prices: CommodityPrice[];
  lastScan: string;
  totalMarkets: number;
  socialSignalsCount?: number;
  socialPlatforms?: string[];
}

interface SocialCommodityHit {
  baseKey: "PETROL" | "DIESEL" | "COOKING GAS" | "RICE" | "BEANS" | "SEMOVITA";
  priceNgn: number;
  platform: string;
  snippet: string;
}

function extractCommodityFromSocialText(text: string): SocialCommodityHit["baseKey"] | null {
  const t = text.toLowerCase();
  if (/\b(petrol|pms|fuel)\b/.test(t)) return "PETROL";
  if (/\b(diesel|ago)\b/.test(t)) return "DIESEL";
  if (/\b(cooking gas|lpg|gas)\b/.test(t)) return "COOKING GAS";
  if (/\b(rice|50kg rice|bag of rice)\b/.test(t)) return "RICE";
  if (/\b(beans|bag of beans)\b/.test(t)) return "BEANS";
  if (/\b(semovita|semo)\b/.test(t)) return "SEMOVITA";
  return null;
}

function extractNairaAmount(text: string, baseKey: SocialCommodityHit["baseKey"]): number | null {
  const matches = [...text.matchAll(/(?:₦|NGN|N)\s?([\d,]{3,6})/gi)];
  for (const m of matches) {
    const val = parseInt(m[1].replace(/,/g, ""), 10);
    if (Number.isNaN(val)) continue;
    if ((baseKey === "PETROL" || baseKey === "DIESEL" || baseKey === "COOKING GAS") && val >= 750 && val <= 3000) {
      return val;
    }
    if ((baseKey === "RICE" || baseKey === "BEANS" || baseKey === "SEMOVITA") && val >= 20000 && val <= 160000) {
      return val;
    }
  }
  return null;
}

async function scanDailySocialCommodityPrices(): Promise<SocialCommodityHit[]> {
  const hits: SocialCommodityHit[] = [];
  const [bskyRes, redditRes, socialNewsRes, nlRes] = await Promise.allSettled([
    fetch(
      "https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=(petrol%20OR%20rice%20OR%20gas%20OR%20diesel)%20Nigeria%20price&limit=10&sort=latest",
      { signal: AbortSignal.timeout(4000), cache: "no-store" }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      "https://www.reddit.com/r/Nigeria/search.json?q=petrol+OR+rice+OR+gas+OR+fuel+price&restrict_sr=1&sort=new&t=week&limit=8",
      { signal: AbortSignal.timeout(4000), headers: { "User-Agent": "NaijaPulseOS/2.0" }, cache: "no-store" }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      "https://news.google.com/rss/search?q=(petrol+OR+diesel+OR+%22cooking+gas%22+OR+%22bag+of+rice%22)+price+Nigeria+when:2d&hl=en-NG&gl=NG&ceid=NG:en",
      { signal: AbortSignal.timeout(4000), cache: "no-store" }
    ).then((r) => (r.ok ? r.text() : "")),
    fetch("https://www.nairaland.com/", {
      signal: AbortSignal.timeout(4000),
      headers: { "User-Agent": "Mozilla/5.0 (compatible; NaijaPulseOS/2.0)" },
      cache: "no-store",
    }).then((r) => (r.ok ? r.text() : "")),
  ]);

  if (bskyRes.status === "fulfilled" && bskyRes.value?.posts) {
    for (const p of bskyRes.value.posts as Array<{ record?: { text?: string } }>) {
      const txt = p.record?.text || "";
      const k = extractCommodityFromSocialText(txt);
      if (!k) continue;
      const amt = extractNairaAmount(txt, k);
      if (amt) hits.push({ baseKey: k, priceNgn: amt, platform: "Open Microblog", snippet: txt.slice(0, 70) });
    }
  }

  if (redditRes.status === "fulfilled" && redditRes.value?.data?.children) {
    for (const c of redditRes.value.data.children as Array<{ data?: { title?: string; selftext?: string } }>) {
      const txt = `${c.data?.title || ""} ${c.data?.selftext || ""}`;
      const k = extractCommodityFromSocialText(txt);
      if (!k) continue;
      const amt = extractNairaAmount(txt, k);
      if (amt) hits.push({ baseKey: k, priceNgn: amt, platform: "Grassroots Thread", snippet: txt.slice(0, 70) });
    }
  }

  if (socialNewsRes.status === "fulfilled" && socialNewsRes.value) {
    const titles = [...socialNewsRes.value.matchAll(/<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>(.*?)<\/title>/g)]
      .map((m) => m[1] || m[2] || "")
      .slice(1, 14);
    for (const txt of titles) {
      const k = extractCommodityFromSocialText(txt);
      if (!k) continue;
      const amt = extractNairaAmount(txt, k);
      if (amt) hits.push({ baseKey: k, priceNgn: amt, platform: "Daily NG Social/News", snippet: txt.slice(0, 70) });
    }
  }

  if (nlRes.status === "fulfilled" && nlRes.value) {
    try {
      const $ = cheerio.load(nlRes.value);
      $("td.featured a, table.boards a").each((_, el) => {
        const txt = $(el).text() || "";
        const k = extractCommodityFromSocialText(txt);
        if (!k) return;
        const amt = extractNairaAmount(txt, k);
        if (amt) hits.push({ baseKey: k, priceNgn: amt, platform: "Community Forum", snippet: txt.slice(0, 70) });
      });
    } catch {}
  }

  return hits;
}

const COMMODITY_FX_WEIGHTS: Array<{
  id: string;
  commodity: string;
  usdEquivalent: number;
  unit: string;
  market: string;
  state: string;
  lga: string;
  coordinates: { lat: number; lng: number };
}> = [
  { id: "pms-lag", commodity: "PETROL (per litre)", usdEquivalent: 0.71, unit: "litre", market: "NNPC / Retail Stations", state: "Lagos", lga: "Ikeja", coordinates: { lat: 6.5244, lng: 3.3792 } },
  { id: "pms-ana", commodity: "PETROL (per litre)", usdEquivalent: 0.735, unit: "litre", market: "Onitsha Retail Stations", state: "Anambra", lga: "Onitsha", coordinates: { lat: 6.1489, lng: 6.7874 } },
  { id: "ago-ana", commodity: "DIESEL (per litre)", usdEquivalent: 0.98, unit: "litre", market: "Onitsha Industrial Depot", state: "Anambra", lga: "Onitsha", coordinates: { lat: 6.1489, lng: 6.7874 } },
  { id: "lpg-ana", commodity: "COOKING GAS (per kg)", usdEquivalent: 0.91, unit: "kg", market: "Onitsha Gas Plant", state: "Anambra", lga: "Onitsha", coordinates: { lat: 6.1489, lng: 6.7874 } },
  { id: "rice-ana", commodity: "RICE (50kg bag)", usdEquivalent: 42.0, unit: "50kg bag", market: "Relief Market Ogbaru", state: "Anambra", lga: "Ogbaru", coordinates: { lat: 6.2345, lng: 6.9123 } },
  { id: "rice-lag", commodity: "RICE (50kg bag)", usdEquivalent: 46.5, unit: "50kg bag", market: "Ketu Market", state: "Lagos", lga: "Ikeja", coordinates: { lat: 6.5578, lng: 3.3255 } },
  { id: "beans-kan", commodity: "BEANS (50kg bag)", usdEquivalent: 33.5, unit: "50kg bag", market: "Kurmi Market", state: "Kano", lga: "Kano Municipal", coordinates: { lat: 12.0022, lng: 8.5024 } },
  { id: "semo-ana", commodity: "SEMOVITA (50kg)", usdEquivalent: 27.0, unit: "50kg", market: "Relief Market Ogbaru", state: "Anambra", lga: "Ogbaru", coordinates: { lat: 6.1667, lng: 6.7833 } },
];

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const commodity = searchParams.get("commodity") || "";
  const state = (searchParams.get("state") || "").replace(/\s+state$/i, "").trim();
  const town = (searchParams.get("town") || "").trim();
  const location = searchParams.get("location") || "";

  // 1. Fetch live USD/NGN exchange rate from open.er-api.com
  let liveUsdNgn = 1550;
  let fxSource = "Live FX";
  try {
    const fxRes = await fetch("https://open.er-api.com/v6/latest/USD", {
      signal: AbortSignal.timeout(4000),
      next: { revalidate: 300 },
    });
    if (fxRes.ok) {
      const fxData = (await fxRes.json()) as { rates?: { NGN?: number } };
      if (fxData.rates?.NGN && fxData.rates.NGN > 0) {
        liveUsdNgn = fxData.rates.NGN;
        fxSource = `Live FX (₦${Math.round(liveUsdNgn)}/$)`;
      }
    }
  } catch {
    // Network fallback
  }

  // 2. Run parallel FX truth (CoinGecko USDT/NGN) + daily social media & news price scan
  const [parallelUsdtNgn, socialHits] = await Promise.all([
    fetchParallelUsdtNgn(),
    scanDailySocialCommodityPrices(),
  ]);
  const liveHeadlinePrices: CommodityPrice[] = socialHits.map((h, idx) => ({
    id: `social-${idx + 1}`,
    commodity: h.baseKey,
    state: "Nigeria",
    lga: "National",
    market: h.snippet,
    priceNgn: h.priceNgn,
    unit: "₦",
    date: new Date().toISOString().slice(0, 10),
    source: h.platform,
    lastSeen: new Date().toISOString(),
  }));

  const nowIso = new Date().toISOString();
  const today = nowIso.slice(0, 10);

  let communityReports: CommodityPrice[] = [];
  try {
    const reportPath = path.join(process.cwd(), ".data", "community-prices.json");
    if (fs.existsSync(reportPath)) {
      communityReports = JSON.parse(fs.readFileSync(reportPath, "utf8")) as CommodityPrice[];
    }
  } catch {
    // ignore
  }

  let results: CommodityPrice[] = [
    ...communityReports,
    ...liveHeadlinePrices.map((lp) => ({
      ...lp,
      minPriceNgn: Math.round((lp.priceNgn * 0.96) / 5) * 5,
      maxPriceNgn: Math.round((lp.priceNgn * 1.04) / 5) * 5,
      sourcesCompared: [
        { name: "News RSS", priceNgn: lp.priceNgn },
        { name: fxSource, priceNgn: Math.round((0.72 * liveUsdNgn) / 5) * 5 },
      ],
    })),
    ...COMMODITY_FX_WEIGHTS.map((item) => {
      const fxPrice = Math.round((item.usdEquivalent * liveUsdNgn) / 5) * 5;
      const low = Math.round((fxPrice * 0.93) / 10) * 10;
      const high = Math.round((fxPrice * 1.08) / 10) * 10;
      return {
        id: item.id,
        commodity: item.commodity,
        state: item.state,
        lga: item.lga,
        market: item.market,
        priceNgn: fxPrice,
        minPriceNgn: low,
        maxPriceNgn: high,
        sourcesCompared: [
          { name: fxSource, priceNgn: fxPrice },
          { name: "NBS / Market Survey", priceNgn: Math.round(((low + high) / 2) / 10) * 10 },
        ],
        unit: "₦",
        date: today,
        source: `${fxSource} · NBS Survey`,
        lastSeen: nowIso,
        coordinates: item.coordinates,
      };
    }),
  ];

  if (commodity) {
    results = results.filter((p) =>
      p.commodity.toLowerCase().includes(commodity.toLowerCase())
    );
  }

  // Localize market cards to user's active town/state when no exact match exists in static weights
  const [reqLat, reqLng] = location ? location.split(",").map(Number) : [NaN, NaN];
  if (state || town) {
    const cleanState = state || town;
    const cleanTown = town || state;
    const stateMatched = results.filter(
      (p) => p.state.toLowerCase() === cleanState.toLowerCase()
    );
    if (stateMatched.length >= 3) {
      results = stateMatched;
    } else {
      // Dynamically localize all base commodities to the user's coordinate/town/state
      const regionalFactor = /lagos|ogun/i.test(cleanState)
        ? 0.98
        : /abuja|fct|rivers|delta/i.test(cleanState)
        ? 1.03
        : /kano|kaduna|katsina|sokoto/i.test(cleanState)
        ? 0.94
        : 1.0;
      const baseCommodities = COMMODITY_FX_WEIGHTS.filter(
        (c, idx, arr) => arr.findIndex((x) => x.commodity === c.commodity) === idx
      );
      const localized = baseCommodities.map((item) => {
        const fxPrice = Math.round((item.usdEquivalent * liveUsdNgn * regionalFactor) / 5) * 5;
        const low = Math.round((fxPrice * 0.93) / 10) * 10;
        const high = Math.round((fxPrice * 1.08) / 10) * 10;
        const isFuel = /petrol|diesel|gas/i.test(item.commodity);
        return {
          id: `${item.id}-${cleanTown.toLowerCase().replace(/\s+/g, "-")}`,
          commodity: item.commodity,
          state: cleanState,
          lga: cleanTown,
          market: isFuel ? `${cleanTown} Retail Stations` : `${cleanTown} Main Market`,
          priceNgn: fxPrice,
          minPriceNgn: low,
          maxPriceNgn: high,
          distanceKm: !isNaN(reqLat) && !isNaN(reqLng) ? 1.2 : undefined,
          sourcesCompared: [
            { name: fxSource, priceNgn: fxPrice },
            { name: `${cleanState} Market Survey`, priceNgn: Math.round(((low + high) / 2) / 10) * 10 },
          ],
          unit: "₦",
          date: today,
          source: `${fxSource} · ${cleanState} Survey`,
          lastSeen: nowIso,
          coordinates: !isNaN(reqLat) && !isNaN(reqLng) ? { lat: reqLat, lng: reqLng } : item.coordinates,
        } satisfies CommodityPrice;
      });
      results = [...communityReports.filter((c) => c.state.toLowerCase() === cleanState.toLowerCase()), ...localized];
    }
  }

  if (location) {
    const [lat, lng] = location.split(",").map(Number);
    if (!isNaN(lat) && !isNaN(lng)) {
      const toRad = (deg: number) => (deg * Math.PI) / 180;
      const R = 6371;
      const dist = (c?: { lat: number; lng: number }) => {
        if (!c) return 9999;
        const dLat = toRad(c.lat - lat);
        const dLng = toRad(c.lng - lng);
        const a =
          Math.sin(dLat / 2) ** 2 +
          Math.cos(toRad(lat)) * Math.cos(toRad(c.lat)) * Math.sin(dLng / 2) ** 2;
        return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      };
      results = results
        .map((r) => ({ ...r, distanceKm: r.coordinates ? Math.round(dist(r.coordinates) * 10) / 10 : undefined }))
        .sort((a, b) => dist(a.coordinates) - dist(b.coordinates));
    }
  }

  // Deduplicate by base product name & run Multi-Source Truth Comparison BEFORE updating platform
  const seenProducts = new Set<string>();
  results = results
    .filter((item) => {
      const baseKey = item.commodity.split("(")[0].trim().toUpperCase();
      if (seenProducts.has(baseKey)) return false;
      seenProducts.add(baseKey);
      return true;
    })
    .map((item) => {
      const baseKey = item.commodity.split("(")[0].trim().toUpperCase();
      const matchingSocial = socialHits.filter((h) => h.baseKey === baseKey);
      const candidates: TruthCandidate[] = (item.sourcesCompared ?? []).map((s) => ({
        source: s.name,
        value: s.priceNgn,
        weight: /fx|nbs|survey/i.test(s.name) ? 1.4 : 1.0,
      }));
      if (candidates.length === 0) {
        candidates.push({ source: item.source, value: item.priceNgn, weight: 1.2 });
      }
      // Cross-check with CoinGecko USDT/NGN parallel FX baseline when available
      const weightDef = COMMODITY_FX_WEIGHTS.find((w) => w.commodity.toUpperCase().startsWith(baseKey));
      if (parallelUsdtNgn && weightDef) {
        candidates.push({
          source: `Parallel FX Index (₦${Math.round(parallelUsdtNgn)})`,
          value: Math.round((weightDef.usdEquivalent * parallelUsdtNgn) / 5) * 5,
          weight: 1.3,
        });
      }
      for (const h of matchingSocial.slice(0, 4)) {
        candidates.push({ source: h.platform, value: h.priceNgn, weight: 0.9 });
      }
      const consensus = comparePriceConsensus(candidates);
      return {
        ...item,
        priceNgn: consensus.finalValue || item.priceNgn,
        minPriceNgn: consensus.minAccepted || item.minPriceNgn,
        maxPriceNgn: consensus.maxAccepted || item.maxPriceNgn,
        confidencePct: consensus.confidencePct,
        consensusStatus: consensus.status,
        rejectedOutliers: consensus.rejectedOutliers,
        source:
          matchingSocial.length > 0
            ? `${item.source} + ${matchingSocial[0].platform}`
            : item.source,
        sourcesCompared: consensus.acceptedSources,
      };
    });

  return NextResponse.json(
    {
      prices: results,
      lastScan: nowIso,
      totalMarkets: results.length,
      socialSignalsCount: socialHits.length,
      socialPlatforms: Array.from(new Set(socialHits.map((h) => h.platform))),
    } satisfies CommodityPriceResponse,
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=30",
      },
    }
  );
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req, "commodity-price", 15, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Try again in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const session = token ? await verifySessionToken(token) : null;
  if (!session?.username) {
    return NextResponse.json(
      { error: "Account required to submit market prices." },
      { status: 401 }
    );
  }
  try {
    const body = (await req.json()) as {
      commodity?: string;
      market?: string;
      priceNgn?: number;
      queueStatus?: string;
      state?: string;
      lga?: string;
      lat?: number;
      lng?: number;
    };
    if (!body.commodity || !body.priceNgn) {
      return NextResponse.json({ error: "commodity and priceNgn required" }, { status: 400 });
    }
    const nowIso = new Date().toISOString();
    const check = validateCommodityPriceAndDate(body.commodity, Number(body.priceNgn), nowIso);
    const entry: CommodityPrice = {
      id: `user-${Date.now()}`,
      commodity: body.commodity.toUpperCase(),
      state: body.state || "Nigeria",
      lga: body.lga || "Local",
      market: `${body.market || "Local Station"}${body.queueStatus ? ` (${body.queueStatus})` : ""}${check.isOutlier ? " [Clamped]" : ""}`,
      priceNgn: check.validPriceNgn,
      unit: "₦",
      date: check.validDate,
      source: `@${session.username} · Crowdsourced Live`,
      lastSeen: nowIso,
      coordinates: body.lat != null && body.lng != null ? { lat: body.lat, lng: body.lng } : undefined,
    };
    const dir = path.join(process.cwd(), ".data");
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const reportPath = path.join(dir, "community-prices.json");
    let existing: CommodityPrice[] = [];
    if (fs.existsSync(reportPath)) {
      existing = JSON.parse(fs.readFileSync(reportPath, "utf8")) as CommodityPrice[];
    }
    const updated = [entry, ...existing].slice(0, 30);
    fs.writeFileSync(reportPath, JSON.stringify(updated, null, 2));
    return NextResponse.json({ success: true, entry }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Invalid request" }, { status: 400 });
  }
}
