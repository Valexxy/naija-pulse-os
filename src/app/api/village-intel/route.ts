import { NextRequest, NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";
import { NIGERIA_37_STATES } from "@/lib/nigeria-states";
import { cleanRssText } from "@/lib/content-pipeline";

export const dynamic = "force-dynamic";

const xmlParser = new XMLParser({ ignoreAttributes: false });

const geoCoordCache = new Map<
  string,
  { lat: number; lng: number; precision: "VILLAGE" | "LGA" | "STATE_FALLBACK"; expiresAt: number }
>();

const villagePayloadCache = new Map<string, { data: unknown; expiresAt: number }>();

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

async function geocodeVillage(
  village: string,
  lga: string,
  state: string
): Promise<{ lat: number; lng: number; precision: "VILLAGE" | "LGA" | "STATE_FALLBACK" }> {
  const cacheKey = `${state.toLowerCase()}:${lga.toLowerCase()}:${village.toLowerCase()}`;
  const hit = geoCoordCache.get(cacheKey);
  if (hit && Date.now() < hit.expiresAt) {
    return { lat: hit.lat, lng: hit.lng, precision: hit.precision };
  }

  const queries: Array<{ q: string; precision: "VILLAGE" | "LGA" }> = [];
  if (village && village.toLowerCase() !== lga.toLowerCase()) {
    queries.push({ q: `${village}, ${lga}, ${state}, Nigeria`, precision: "VILLAGE" });
  }
  if (lga) {
    queries.push({ q: `${lga}, ${state}, Nigeria`, precision: "LGA" });
  }

  for (const item of queries) {
    const [nomRes, phoRes] = await Promise.allSettled([
      fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(item.q)}&countrycodes=ng&limit=1`,
        {
          signal: AbortSignal.timeout(4000),
          headers: { "User-Agent": "NaijaPulseOS/2.0 (opensource)" },
        }
      ).then((r) => (r.ok ? r.json() : null)),
      fetch(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(item.q)}&lat=9.0&lon=7.5&limit=3`,
        { signal: AbortSignal.timeout(4000) }
      ).then((r) => (r.ok ? r.json() : null)),
    ]);

    if (nomRes.status === "fulfilled" && Array.isArray(nomRes.value) && nomRes.value[0]?.lat) {
      const lat = parseFloat(nomRes.value[0].lat);
      const lng = parseFloat(nomRes.value[0].lon);
      if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
        geoCoordCache.set(cacheKey, {
          lat,
          lng,
          precision: item.precision,
          expiresAt: Date.now() + 30 * 86_400_000,
        });
        return { lat, lng, precision: item.precision };
      }
    }

    if (phoRes.status === "fulfilled" && Array.isArray(phoRes.value?.features)) {
      const feat =
        phoRes.value.features.find(
          (f: { properties?: { countrycode?: string } }) => f.properties?.countrycode === "NG"
        ) || phoRes.value.features[0];
      const coords = feat?.geometry?.coordinates;
      if (Array.isArray(coords) && coords.length >= 2) {
        const lat = Number(coords[1]);
        const lng = Number(coords[0]);
        if (!Number.isNaN(lat) && !Number.isNaN(lng)) {
          geoCoordCache.set(cacheKey, {
            lat,
            lng,
            precision: item.precision,
            expiresAt: Date.now() + 30 * 86_400_000,
          });
          return { lat, lng, precision: item.precision };
        }
      }
    }
  }

  const stateDef = NIGERIA_37_STATES.find(
    (s) => s.name.toLowerCase() === state.toLowerCase()
  );
  const lat = stateDef?.lat ?? 9.0765;
  const lng = stateDef?.lng ?? 7.3986;
  geoCoordCache.set(cacheKey, {
    lat,
    lng,
    precision: "STATE_FALLBACK",
    expiresAt: Date.now() + 86_400_000,
  });
  return { lat, lng, precision: "STATE_FALLBACK" };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const state = (searchParams.get("state") || "Nigeria").replace(/\s+state$/i, "").trim();
  const lga = (searchParams.get("lga") || "").trim();
  const village = (searchParams.get("village") || lga || state).trim();
  const refresh = searchParams.get("refresh") === "1";

  const cacheKey = `${state.toLowerCase()}:${lga.toLowerCase()}:${village.toLowerCase()}`;
  if (!refresh) {
    const hit = villagePayloadCache.get(cacheKey);
    if (hit && Date.now() < hit.expiresAt) {
      return NextResponse.json(hit.data);
    }
  }

  const { lat, lng, precision } = await geocodeVillage(village, lga, state);

  const overpassQ = `
    [out:json][timeout:8];
    (
      node(around:15000,${lat},${lng})["place"~"^(village|hamlet|town)$"];
      nwr(around:15000,${lat},${lng})["amenity"~"^(clinic|hospital|doctors|marketplace|school|drinking_water|fuel)$"];
      nwr(around:15000,${lat},${lng})["man_made"~"^(water_well|borehole)$"];
    );
    out center 55;
  `;

  const newsQ1 = `"${village}" "${state}" Nigeria when:30d`;
  const newsQ2 = `"${lga}" "${state}" (flood OR road OR market OR security OR clinic OR farmer OR school) when:30d`;
  const rwNewsQ = `site:reliefweb.int ("${village}" OR "${lga}" OR "${state}") Nigeria`;

  const [wxRes, floodRes, osmRes, wikiRes, rss1Res, rss2Res, rwRes] = await Promise.allSettled([
    fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lng}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,precipitation&hourly=precipitation_probability,soil_moisture_0_to_1cm,soil_moisture_3_to_9cm&daily=precipitation_sum&timezone=Africa%2FLagos&forecast_days=3`,
      { signal: AbortSignal.timeout(4500), cache: "no-store" }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://flood-api.open-meteo.com/v1/flood?latitude=${lat}&longitude=${lng}&daily=river_discharge,river_discharge_max,river_discharge_median&forecast_days=7`,
      { signal: AbortSignal.timeout(4500), cache: "no-store" }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `data=${encodeURIComponent(overpassQ)}`,
      signal: AbortSignal.timeout(6500),
      cache: "no-store",
    }).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(`${village} ${lga} ${state} Nigeria`)}&gsrlimit=4&prop=extracts|pageimages|info&inprop=url&exintro=1&explaintext=1&exsentences=3&piprop=thumbnail&pithumbsize=240&format=json&origin=*`,
      { signal: AbortSignal.timeout(4000), cache: "no-store" }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(newsQ1)}&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(4500), cache: "no-store" }
    ).then((r) => (r.ok ? r.text() : "")),
    fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(newsQ2)}&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(4500), cache: "no-store" }
    ).then((r) => (r.ok ? r.text() : "")),
    fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(rwNewsQ)}&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(4500), cache: "no-store" }
    ).then((r) => (r.ok ? r.text() : "")),
  ]);

  // 1. Weather & Agro
  const tempC = wxRes.status === "fulfilled" ? (wxRes.value?.current?.temperature_2m ?? null) : null;
  const humidity = wxRes.status === "fulfilled" ? (wxRes.value?.current?.relative_humidity_2m ?? null) : null;
  const rainProb =
    wxRes.status === "fulfilled" ? (wxRes.value?.hourly?.precipitation_probability?.[0] ?? 0) : 0;
  const soilMoist =
    wxRes.status === "fulfilled" ? (wxRes.value?.hourly?.soil_moisture_0_to_1cm?.[0] ?? null) : null;
  const rain3dMm =
    wxRes.status === "fulfilled" && Array.isArray(wxRes.value?.daily?.precipitation_sum)
      ? Math.round(
          (wxRes.value.daily.precipitation_sum as Array<number | null>).reduce(
            (a: number, b) => a + (b ?? 0),
            0
          ) * 10
        ) / 10
      : 0;

  // 2. Flood
  const riverDischarge =
    floodRes.status === "fulfilled" ? (floodRes.value?.daily?.river_discharge?.[0] ?? null) : null;
  const riverMedian =
    floodRes.status === "fulfilled" ? (floodRes.value?.daily?.river_discharge_median?.[0] ?? null) : null;
  const floodRisk: "LOW" | "MODERATE" | "HIGH" =
    riverDischarge !== null && riverMedian !== null && riverMedian > 0 && riverDischarge > riverMedian * 2.2
      ? "HIGH"
      : riverDischarge !== null && riverDischarge >= 400
      ? "HIGH"
      : riverDischarge !== null && riverDischarge >= 120
      ? "MODERATE"
      : "LOW";

  // 3. Overpass 15km Neighbors & Infrastructure
  const neighboringVillages: Array<{ name: string; kind: string; distKm: number }> = [];
  const infraCounts = { health: 0, markets: 0, water: 0, schools: 0, fuel: 0 };
  const nearestInfra: Array<{ name: string; kind: string; distKm: number; lat: number; lng: number }> = [];

  if (osmRes.status === "fulfilled" && Array.isArray(osmRes.value?.elements)) {
    const seenPlace = new Set<string>();
    for (const el of osmRes.value.elements as Array<{
      lat?: number;
      lon?: number;
      center?: { lat: number; lon: number };
      tags?: Record<string, string>;
    }>) {
      const pLat = el.lat ?? el.center?.lat;
      const pLng = el.lon ?? el.center?.lon;
      if (!pLat || !pLng) continue;
      const tags = el.tags || {};
      const distKm = Math.round(haversineKm(lat, lng, pLat, pLng) * 10) / 10;

      if (tags.place && tags.name) {
        const k = tags.name.toLowerCase();
        if (!seenPlace.has(k) && k !== village.toLowerCase()) {
          seenPlace.add(k);
          neighboringVillages.push({ name: tags.name, kind: tags.place, distKm });
        }
      } else if (tags.amenity || tags.man_made) {
        const am = tags.amenity || "";
        const mm = tags.man_made || "";
        let kind = "Service";
        if (/clinic|hospital|doctors/.test(am)) {
          infraCounts.health++;
          kind = "Clinic";
        } else if (am === "marketplace") {
          infraCounts.markets++;
          kind = "Market";
        } else if (am === "school") {
          infraCounts.schools++;
          kind = "School";
        } else if (am === "drinking_water" || /water_well|borehole/.test(mm)) {
          infraCounts.water++;
          kind = "Water";
        } else if (am === "fuel") {
          infraCounts.fuel++;
          kind = "Fuel";
        }
        nearestInfra.push({
          name: tags.name || `${kind} Point`,
          kind,
          distKm,
          lat: pLat,
          lng: pLng,
        });
      }
    }
    neighboringVillages.sort((a, b) => a.distKm - b.distKm);
    nearestInfra.sort((a, b) => a.distKm - b.distKm);
  }

  // 4. Local Press + ReliefWeb RSS Parsing
  const parseNewsXml = (xml: string, defaultTag: "VILLAGE" | "LGA" | "RELIEFWEB") => {
    const out: Array<{
      title: string;
      url: string;
      source: string;
      publishedAt: string;
      scopeTag: "VILLAGE" | "LGA" | "RELIEFWEB";
    }> = [];
    try {
      const parsed = xmlParser.parse(xml) as {
        rss?: {
          channel?: {
            item?: Array<{
              title?: string;
              link?: string;
              pubDate?: string;
              source?: string | { "#text"?: string };
            }>;
          };
        };
      };
      const arr = parsed?.rss?.channel?.item ?? [];
      const items = Array.isArray(arr) ? arr : [arr];
      for (const it of items.slice(0, 10)) {
        const rawTitle = cleanRssText(String(it.title || ""));
        const url = String(it.link || "").trim();
        if (!rawTitle || !url.startsWith("http")) continue;
        const pub =
          typeof it.source === "string"
            ? it.source
            : it.source?.["#text"] || rawTitle.split(" - ").pop() || "Local Report";
        const title = rawTitle.replace(/\s+-\s+[^-]+$/, "").trim();
        const tLow = title.toLowerCase();
        const scopeTag =
          defaultTag === "RELIEFWEB"
            ? "RELIEFWEB"
            : tLow.includes(village.toLowerCase())
            ? "VILLAGE"
            : "LGA";
        out.push({
          title,
          url,
          source: pub,
          publishedAt: it.pubDate ? new Date(it.pubDate).toISOString() : new Date().toISOString(),
          scopeTag,
        });
      }
    } catch {}
    return out;
  };

  const localNews = [
    ...(rss1Res.status === "fulfilled" && rss1Res.value ? parseNewsXml(rss1Res.value, "VILLAGE") : []),
    ...(rss2Res.status === "fulfilled" && rss2Res.value ? parseNewsXml(rss2Res.value, "LGA") : []),
  ];
  const seenNews = new Set<string>();
  const dedupedNews = localNews.filter((n) => {
    const k = n.title.toLowerCase().slice(0, 38);
    if (seenNews.has(k)) return false;
    seenNews.add(k);
    return true;
  });

  const reliefReports =
    rwRes.status === "fulfilled" && rwRes.value ? parseNewsXml(rwRes.value, "RELIEFWEB") : [];

  // 5. Wikipedia Heritage
  const heritage: Array<{ title: string; extract: string; url: string }> = [];
  if (wikiRes.status === "fulfilled" && wikiRes.value?.query?.pages) {
    for (const p of Object.values(
      wikiRes.value.query.pages as Record<string, { title?: string; extract?: string; fullurl?: string }>
    )) {
      if (!p.title || !p.extract) continue;
      heritage.push({
        title: p.title,
        extract: p.extract,
        url: p.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(p.title)}`,
      });
    }
  }

  const voiceBriefing = `Update for ${village} in ${lga}, ${state}. Temperature is ${
    tempC ?? "--"
  } degrees, rain chance ${rainProb} percent, flood risk ${floodRisk}. ${
    dedupedNews[0] ? `Latest local report: ${dedupedNews[0].title}.` : "No urgent crisis alerts reported."
  }`;

  const payload = {
    ok: true,
    target: { state, lga, village, lat, lng, precision },
    weatherFlood: { tempC, humidity, rainProb, soilMoist, rain3dMm, riverDischarge, floodRisk },
    neighbors15km: neighboringVillages.slice(0, 8),
    infra15km: { counts: infraCounts, nearest: nearestInfra.slice(0, 6) },
    localNews: dedupedNews.slice(0, 8),
    reliefReports: reliefReports.slice(0, 6),
    heritage: heritage.slice(0, 3),
    voiceBriefing,
    updatedAt: new Date().toISOString(),
  };

  villagePayloadCache.set(cacheKey, { data: payload, expiresAt: Date.now() + 10 * 60_000 });
  return NextResponse.json(payload);
}
