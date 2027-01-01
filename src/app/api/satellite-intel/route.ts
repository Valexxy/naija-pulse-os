import { NextRequest, NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";

export const dynamic = "force-dynamic";

const xmlParser = new XMLParser({ ignoreAttributes: false });

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") || "6.5244");
  const lng = parseFloat(searchParams.get("lng") || "3.3792");
  const state = (searchParams.get("state") || "Nigeria").replace(/\s+state$/i, "").trim();
  const town = (searchParams.get("town") || state).trim();

  const watHour = new Date(Date.now() + 3_600_000).getUTCHours();
  const isRushHour = (watHour >= 7 && watHour <= 10) || (watHour >= 16 && watHour <= 20);

  const [eonetRes, satWxRes, osmRoadRes, troubleRssRes] = await Promise.allSettled([
    // 1. NASA EONET v3 Satellite Natural Events (Fires, Floods, Storms)
    fetch("https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=60", {
      signal: AbortSignal.timeout(4500),
    }).then((r) => (r.ok ? r.json() : null)),

    // 2. Open-Meteo Copernicus/ECMWF Satellite Radiation, Cloud Cover & Precipitation
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=cloud_cover,precipitation,direct_radiation,wind_speed_10m&timezone=Africa%2FLagos`,
      { signal: AbortSignal.timeout(4000) }
    ).then((r) => (r.ok ? r.json() : null)),

    // 3. OpenStreetMap Overpass Major Roads/Junctions/Bridges around coordinate for Traffic Jam assessment
    fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      signal: AbortSignal.timeout(4500),
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(
        `[out:json][timeout:4];(way(around:5000,${lat},${lng})["highway"~"trunk|primary|secondary"]["name"];node(around:5000,${lat},${lng})["highway"="traffic_signals"];);out center 25;`
      )}`,
    }).then((r) => (r.ok ? r.json() : null)),

    // 4. Live Roadblock, Traffic Jam & Flood Alerts ONLY (strictly no general/political news)
    fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(
        `"${town}" OR "${state}" (traffic OR gridlock OR roadblock OR "road block" OR expressway OR "bridge" OR flood OR accident) Nigeria when:7d`
      )}&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(4000) }
    ).then((r) => (r.ok ? r.text() : "")),
  ]);

  // Parse NASA EONET events near Nigeria / West Africa (4°–14°N, 2.5°–15°E)
  const eonetEvents: Array<{ title: string; category: string; distKm: number; date: string }> = [];
  if (eonetRes.status === "fulfilled" && eonetRes.value?.events) {
    for (const ev of eonetRes.value.events as Array<{
      title: string;
      categories?: Array<{ title?: string }>;
      geometry?: Array<{ date?: string; coordinates?: [number, number] }>;
    }>) {
      const geo = ev.geometry?.[ev.geometry.length - 1];
      const coords = geo?.coordinates;
      if (!coords || coords.length < 2) continue;
      const [eLng, eLat] = coords;
      if (eLat >= 2 && eLat <= 16 && eLng >= 0 && eLng <= 18) {
        eonetEvents.push({
          title: ev.title,
          category: ev.categories?.[0]?.title || "Satellite Event",
          distKm: haversineKm(lat, lng, eLat, eLng),
          date: geo?.date?.slice(0, 10) || "Live",
        });
      }
    }
    eonetEvents.sort((a, b) => a.distKm - b.distKm);
  }

  // Satellite Cloud & Solar
  const cur = satWxRes.status === "fulfilled" ? satWxRes.value?.current : null;
  const cloudPct = typeof cur?.cloud_cover === "number" ? cur.cloud_cover : null;
  const rainMm = typeof cur?.precipitation === "number" ? cur.precipitation : 0;
  const directRad = typeof cur?.direct_radiation === "number" ? cur.direct_radiation : null;

  // Traffic Corridors from OSM
  const roads: string[] = [];
  let signalCount = 0;
  if (osmRoadRes.status === "fulfilled" && osmRoadRes.value?.elements) {
    for (const el of osmRoadRes.value.elements as Array<{ tags?: Record<string, string> }>) {
      if (el.tags?.highway === "traffic_signals") signalCount++;
      const nm = el.tags?.name?.trim();
      if (nm && !roads.includes(nm)) roads.push(nm);
    }
  }

  // Troubled Areas / Traffic Alerts from RSS (strictly within last 7 days — never stale archive stories)
  const alerts: Array<{ title: string; source: string; link: string; kind: "traffic" | "trouble"; pubDate: string; pubMs: number }> = [];
  if (troubleRssRes.status === "fulfilled" && troubleRssRes.value) {
    try {
      const parsed = xmlParser.parse(troubleRssRes.value) as {
        rss?: { channel?: { item?: Array<{ title?: string; link?: string; source?: string; pubDate?: string }> | { title?: string; link?: string; source?: string; pubDate?: string } } };
      };
      const rawItems = parsed.rss?.channel?.item;
      const list = Array.isArray(rawItems) ? rawItems : rawItems ? [rawItems] : [];
      const sevenDaysMs = 7 * 86_400_000;
      const nowMs = Date.now();
      for (const it of list) {
        const title = String(it.title || "").trim();
        if (!title) continue;
        const pubRaw = String(it.pubDate || "").trim();
        const pubMs = pubRaw ? Date.parse(pubRaw) : NaN;
        if (Number.isNaN(pubMs) || nowMs - pubMs > sevenDaysMs || pubMs - nowMs > 86_400_000) {
          continue;
        }
        // Strict roadblock / traffic / flood / accident filter — exclude general politics/greetings/unrelated news
        if (
          !/\b(traffic|gridlock|roadblock|road\s*block|accident|crash|flood|bridge|expressway|highway|blocked|diversion|collapse|tanker|congestion)\b/i.test(title) ||
          /\b(election|wishes|happy new year|background|honours|calls for unity|swearing|campaign|birthday|appointment)\b/i.test(title)
        ) {
          continue;
        }
        const kind = /traffic|gridlock|highway|bridge|road|expressway|tanker|congestion/i.test(title) ? "traffic" : "trouble";
        alerts.push({
          title,
          source: typeof it.source === "string" ? it.source : "Live Desk",
          link: String(it.link || "#"),
          kind,
          pubDate: new Date(pubMs).toISOString().slice(0, 10),
          pubMs,
        });
      }
      alerts.sort((a, b) => b.pubMs - a.pubMs);
      alerts.splice(5);
    } catch {}
  }

  const hasTrafficAlert = alerts.some((a) => a.kind === "traffic");
  const trafficStatus =
    hasTrafficAlert
      ? { level: "GRIDLOCK ALERT", color: "amber", summary: `Active traffic/gridlock alert reported near ${town}, ${state} (${roads.slice(0, 2).join(" & ") || "main corridor"}).` }
      : rainMm >= 2 || isRushHour || signalCount >= 3
        ? { level: "MODERATE-HEAVY", color: "amber", summary: `${isRushHour ? "Peak WAT rush hour" : "Active corridor"} along ${roads.slice(0, 2).join(" & ") || `${town} main roads`}.` }
        : { level: "FLOWING", color: "emerald", summary: `Normal movement reported along ${roads.slice(0, 2).join(" & ") || `${town} trunk roads`}.` };

  return NextResponse.json({
    ok: true,
    satellite: {
      provider: "NASA EONET + Copernicus/ECMWF",
      cloudCoverPct: cloudPct,
      directRadiationWm2: directRad,
      precipitationMm: rainMm,
      regionalEvents: eonetEvents.slice(0, 4),
    },
    traffic: {
      ...trafficStatus,
      corridors: roads.slice(0, 5),
      signalCount,
    },
    troubledAlerts: alerts,
  });
}
