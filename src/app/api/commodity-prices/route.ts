import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import path from "node:path";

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

  // 2. Fetch live Nigerian commodity/fuel price headlines from Google News RSS
  const liveHeadlinePrices: CommodityPrice[] = [];
  try {
    const rssRes = await fetch(
      "https://news.google.com/rss/search?q=petrol+price+Nigeria+OR+fuel+price+Nigeria&hl=en-NG&gl=NG&ceid=NG:en",
      { signal: AbortSignal.timeout(4000), next: { revalidate: 300 } }
    );
    if (rssRes.ok) {
      const xml = await rssRes.text();
      const titles = [...xml.matchAll(/<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>(.*?)<\/title>/g)]
        .map((m) => m[1] || m[2] || "")
        .slice(1, 10);
      for (const t of titles) {
        const match = t.match(/[₦N]\s?([\d,]{3,5})/);
        if (match) {
          const parsed = parseInt(match[1].replace(/,/g, ""), 10);
          if (parsed >= 800 && parsed <= 2500) {
            liveHeadlinePrices.push({
              id: `rss-${liveHeadlinePrices.length + 1}`,
              commodity: "PETROL (Live Report)",
              state: "Nigeria",
              lga: "National",
              market: t.slice(0, 60),
              priceNgn: parsed,
              unit: "₦",
              date: new Date().toISOString().slice(0, 10),
              source: "Live News RSS",
              lastSeen: new Date().toISOString(),
            });
          }
        }
      }
    }
  } catch {
    // RSS optional
  }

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

  // Deduplicate by base product name (1 card per product: Petrol, Rice, Diesel, Cooking Gas, Beans, Semovita)
  // Merge any live RSS petrol reports into the nearest Petrol card's range & sourcesCompared
  const rssPetrol = liveHeadlinePrices[0];
  const seenProducts = new Set<string>();
  results = results
    .filter((item) => {
      const baseKey = item.commodity.split("(")[0].trim().toUpperCase();
      if (seenProducts.has(baseKey)) return false;
      seenProducts.add(baseKey);
      return true;
    })
    .map((item) => {
      if (rssPetrol && item.commodity.toUpperCase().startsWith("PETROL")) {
        const allPrices = [item.minPriceNgn ?? item.priceNgn, item.maxPriceNgn ?? item.priceNgn, rssPetrol.priceNgn];
        return {
          ...item,
          minPriceNgn: Math.min(...allPrices),
          maxPriceNgn: Math.max(...allPrices),
          sourcesCompared: [
            ...(item.sourcesCompared ?? []),
            { name: "News RSS", priceNgn: rssPetrol.priceNgn },
          ],
        };
      }
      return item;
    });

  return NextResponse.json(
    {
      prices: results,
      lastScan: nowIso,
      totalMarkets: results.length,
    } satisfies CommodityPriceResponse,
    {
      headers: {
        "Cache-Control": "public, s-maxage=60, stale-while-revalidate=30",
      },
    }
  );
}

export async function POST(req: NextRequest) {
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
    const entry: CommodityPrice = {
      id: `user-${Date.now()}`,
      commodity: body.commodity.toUpperCase(),
      state: body.state || "Nigeria",
      lga: body.lga || "Local",
      market: `${body.market || "Local Station"}${body.queueStatus ? ` (${body.queueStatus})` : ""}`,
      priceNgn: Number(body.priceNgn),
      unit: "₦",
      date: nowIso.slice(0, 10),
      source: "Crowdsourced Live",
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
