import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";
import { createBoundedCache, resilientFetchText } from "@/lib/resilient-fetch";
import { lookupStatePortal } from "@/lib/nigeria-state-portals";
import { getOrRefreshStateMemory } from "@/lib/stateMemoryCache";

interface NewsItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
}

interface GeoLandmark {
  title: string;
  distMeters: number;
  summary: string;
  imageUrl?: string;
  url: string;
}

interface HotSpot {
  name: string;
  category: string;
  address: string;
  lat: number;
  lng: number;
  mapUrl: string;
}

interface MediaVideo {
  videoId: string;
  title: string;
  thumb: string;
}

const showcaseCache = createBoundedCache<Record<string, unknown>>(120, 3600_000);

async function fetchJsonCached<T>(
  url: string,
  cacheKey: string,
  headers?: Record<string, string>,
  timeoutMs = 3500
): Promise<T | null> {
  const hit = showcaseCache.get(cacheKey);
  if (hit) return hit as T;
  try {
    const raw = await resilientFetchText(url, { headers }, timeoutMs, 1);
    const parsed = JSON.parse(raw) as T;
    if (parsed && typeof parsed === "object") {
      showcaseCache.set(cacheKey, parsed as Record<string, unknown>);
    }
    return parsed;
  } catch {
    return null;
  }
}

async function fetchGoogleNewsRss(query: string, limit = 5): Promise<NewsItem[]> {
  try {
    const res = await fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(3500), cache: "no-store" }
    );
    if (!res.ok) return [];
    const xml = await res.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, limit);
    return items
      .map((m) => {
        const block = m[1];
        const title = block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i)?.[1]?.replace(/<[^>]+>/g, "").trim() || "";
        const link = block.match(/<link>([\s\S]*?)<\/link>/i)?.[1]?.trim() || "";
        const pubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1]?.trim() || "";
        const source = block.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1]?.replace(/<[^>]+>/g, "").trim() || "Nigeria Press";
        return { title, link, pubDate, source };
      })
      .filter((x) => x.title.length > 8);
  } catch {
    return [];
  }
}

async function scrapeStatePortalHeadlines(officialUrl: string, stateName: string): Promise<NewsItem[]> {
  try {
    const html = await resilientFetchText(
      officialUrl,
      { headers: { "User-Agent": "Mozilla/5.0 (compatible; NaijaPulseOS/3.0)" } },
      3500,
      0
    );
    const $ = cheerio.load(html);
    const out: NewsItem[] = [];
    const seen = new Set<string>();
    $("a, h2, h3").each((_, el) => {
      const text = $(el).text().replace(/\s+/g, " ").trim();
      const href = $(el).attr("href") || $(el).find("a").attr("href") || "";
      if (text.length < 24 || text.length > 130 || seen.has(text.toLowerCase())) return;
      if (/menu|home|contact|about|login|cookie|privacy/i.test(text)) return;
      seen.add(text.toLowerCase());
      let absUrl = officialUrl;
      if (href.startsWith("http")) absUrl = href;
      else if (href.startsWith("/")) absUrl = `${officialUrl.replace(/\/$/, "")}${href}`;
      out.push({
        title: text,
        link: absUrl,
        pubDate: new Date().toUTCString().slice(0, 16),
        source: `${stateName} State Official Portal`,
      });
    });
    return out.slice(0, 3);
  } catch {
    return [];
  }
}

async function fetchStateVideos(query: string): Promise<MediaVideo[]> {
  try {
    const html = await resilientFetchText(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`,
      { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" } },
      3500,
      0
    );
    const videos: MediaVideo[] = [];
    const seen = new Set<string>();
    const matches = [...html.matchAll(/"videoId":"([a-zA-Z0-9_-]{11})"[\s\S]{0,400}?"title":\{"runs":\[\{"text":"([^"]{6,120})"/g)];
    for (const m of matches) {
      const videoId = m[1];
      const title = m[2].replace(/\\u0026/g, "&").replace(/\\"/g, '"');
      if (!seen.has(videoId)) {
        seen.add(videoId);
        videos.push({
          videoId,
          title,
          thumb: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        });
        if (videos.length >= 4) break;
      }
    }
    return videos;
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawState = (searchParams.get("state") || "Anambra").replace(/\s+state$/i, "").trim();
  const town = (searchParams.get("town") || rawState).trim();
  const lga = (searchParams.get("lga") || town).trim();
  const lat = parseFloat(searchParams.get("lat") || "6.5244");
  const lng = parseFloat(searchParams.get("lng") || "3.3792");
  const hasCoords = !Number.isNaN(lat) && !Number.isNaN(lng);
  const forceRefresh = searchParams.get("refresh") === "1";

  const memoryResult = await getOrRefreshStateMemory(
    `state-showcase:${rawState.toLowerCase()}:${town.toLowerCase()}`,
    4 * 3600_000,
    async () => buildStateShowcase(rawState, town, lga, lat, lng, hasCoords),
    forceRefresh
  );

  return NextResponse.json({
    ...memoryResult.data,
    fromMemory: memoryResult.fromMemory,
    contentHash: memoryResult.contentHash,
    memoryUpdatedAt: new Date(memoryResult.updatedAt).toISOString(),
  });
}

async function buildStateShowcase(
  rawState: string,
  town: string,
  lga: string,
  lat: number,
  lng: number,
  hasCoords: boolean
) {
  const portal = lookupStatePortal(rawState);
  const wikiStateTitle =
    rawState.toLowerCase() === "fct" || rawState.toLowerCase() === "abuja" || rawState.toLowerCase() === "fct abuja"
      ? "Federal_Capital_Territory_(Nigeria)"
      : `${rawState.replace(/\s+/g, "_")}_State`;

  const sparql = `
    SELECT ?capitalLabel ?governorLabel ?population WHERE {
      ?state wdt:P31 wd:Q11626;
             rdfs:label ?label.
      FILTER(LANG(?label) = "en" && CONTAINS(LCASE(?label), "${rawState.toLowerCase()}"))
      OPTIONAL { ?state wdt:P36 ?capital. }
      OPTIONAL { ?state wdt:P6 ?governor. }
      OPTIONAL { ?state wdt:P1082 ?population. }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
    } LIMIT 1
  `;

  const [wdData, wikiSummary, lgaWikiSearch, geoRaw, leadershipNews, portalNews, newSpotsNews, photonSpots, videos] =
    await Promise.all([
      fetchJsonCached<{
        results?: {
          bindings?: Array<{
            capitalLabel?: { value?: string };
            governorLabel?: { value?: string };
            population?: { value?: string };
          }>;
        };
      }>(
        `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(sparql)}`,
        `wd-state-${rawState.toLowerCase()}`,
        { Accept: "application/sparql-results+json", "User-Agent": "NaijaPulseOS/3.0" },
        3800
      ),
      fetchJsonCached<{
        title?: string;
        extract?: string;
        thumbnail?: { source?: string };
        content_urls?: { desktop?: { page?: string } };
      }>(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(wikiStateTitle)}`,
        `wiki-sum-${wikiStateTitle}`,
        undefined,
        3500
      ),
      fetchJsonCached<{
        query?: { pages?: Record<string, { title?: string; extract?: string; thumbnail?: { source?: string }; fullurl?: string }> };
      }>(
        `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(`${lga} ${rawState} Nigeria`)}&gsrlimit=2&prop=extracts|pageimages|info&exintro=1&explaintext=1&inprop=url&pithumbsize=900&format=json`,
        `wiki-lga-${rawState.toLowerCase()}-${lga.toLowerCase()}`,
        undefined,
        3500
      ),
      hasCoords
        ? fetchJsonCached<{
            query?: { geosearch?: Array<{ pageid: number; title: string; dist: number }> };
          }>(
            `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lng}&gsradius=10000&gslimit=6&format=json`,
            `wiki-geo-${lat.toFixed(2)}-${lng.toFixed(2)}`,
            undefined,
            3500
          )
        : Promise.resolve(null),
      fetchGoogleNewsRss(`${rawState} State Governor OR development OR infrastructure Nigeria`, 5),
      portal?.officialUrl ? scrapeStatePortalHeadlines(portal.officialUrl, rawState) : Promise.resolve([]),
      fetchGoogleNewsRss(`${rawState} ${lga} new OR festival OR hub OR tourism OR investment Nigeria`, 5),
      hasCoords
        ? Promise.allSettled([
            ...["restaurant", "hotel", "eatery", "hospital", "club", "market"].map((q) =>
              fetch(
                `https://photon.komoot.io/api/?q=${encodeURIComponent(`${q} ${town} ${rawState} Nigeria`)}&lat=${lat}&lon=${lng}&bbox=${(lng - 0.18).toFixed(4)},${(lat - 0.18).toFixed(4)},${(lng + 0.18).toFixed(4)},${(lat + 0.18).toFixed(4)}&limit=5`,
                { signal: AbortSignal.timeout(3500) }
              ).then((r) => (r.ok ? r.json() : null))
            ),
            fetch("https://overpass-api.de/api/interpreter", {
              method: "POST",
              signal: AbortSignal.timeout(4500),
              headers: { "Content-Type": "application/x-www-form-urlencoded" },
              body: `data=${encodeURIComponent(
                `[out:json][timeout:4];(nwr(around:12000,${lat},${lng})["amenity"~"restaurant|fast_food|cafe|hospital|clinic|marketplace|community_centre"];nwr(around:12000,${lat},${lng})["tourism"~"hotel|guest_house|attraction"];nwr(around:12000,${lat},${lng})["club"];);out center 40;`
              )}`,
            })
              .then((r) => (r.ok ? r.json() : null))
              .then((j) => ({ _overpass: true, elements: j?.elements || [] })),
          ])
        : Promise.resolve([]),
      fetchStateVideos(`${rawState} State ${lga} Nigeria`),
    ]);

  const binding = wdData?.results?.bindings?.[0];
  const populationNum = binding?.population?.value ? Number(binding.population.value) : null;

  const lgaPages = Object.values(lgaWikiSearch?.query?.pages ?? {});
  const lgaPage = lgaPages[0];
  const lgaInfo = {
    name: lga,
    summary:
      lgaPage?.extract?.slice(0, 380) ||
      `${lga} is a key Local Government Area in ${rawState} State (${portal?.region || "Nigeria"}), connecting local commerce, markets, and community life.`,
    imageUrl:
      lgaPage?.thumbnail?.source && !/\.svg$/i.test(lgaPage.thumbnail.source)
        ? lgaPage.thumbnail.source
        : null,
    url: lgaPage?.fullurl || `https://en.wikipedia.org/wiki/${encodeURIComponent(`${lga}_${rawState}_State`)}`,
  };

  const geoList = geoRaw?.query?.geosearch ?? [];
  const hiddenTruths: GeoLandmark[] = (
    await Promise.all(
      geoList.slice(0, 4).map(async (g: { pageid: number; title: string; dist: number }) => {
        const sum = await fetchJsonCached<{
          extract?: string;
          thumbnail?: { source?: string };
          content_urls?: { desktop?: { page?: string } };
        }>(
          `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(g.title)}`,
          `wiki-gem-${g.pageid}`,
          undefined,
          2500
        );
        const thumb = sum?.thumbnail?.source;
        const safeThumb = thumb && !/\.(svg|pdf)$/i.test(thumb) ? thumb : undefined;
        return {
          title: g.title,
          distMeters: Math.round(g.dist),
          summary: sum?.extract || `Historic & community landmark near ${town}, ${rawState}.`,
          imageUrl: safeThumb,
          url: sum?.content_urls?.desktop?.page || `https://en.wikipedia.org/wiki/${encodeURIComponent(g.title)}`,
        };
      })
    )
  ).filter((x) => x.summary.length > 20);

  const isInNigeriaAndNear = (sLat: number, sLng: number, country?: string) => {
    if (country && !/nigeria/i.test(country)) return false;
    if (sLat < 4.0 || sLat > 14.0 || sLng < 2.5 || sLng > 15.0) return false;
    if (hasCoords) {
      const dLat = ((sLat - lat) * Math.PI) / 180;
      const dLng = ((sLng - lng) * Math.PI) / 180;
      const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos((lat * Math.PI) / 180) * Math.cos((sLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
      const distKm = 2 * 6371 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
      if (distKm > 35) return false;
    }
    return true;
  };

  const seenSpot = new Set<string>();
  const hottestSpots: HotSpot[] = [];
  if (Array.isArray(photonSpots)) {
    for (const res of photonSpots) {
      if (res.status !== "fulfilled" || !res.value) continue;
      const val = res.value as {
        _overpass?: boolean;
        elements?: Array<{
          lat?: number;
          lon?: number;
          center?: { lat: number; lon: number };
          tags?: Record<string, string>;
        }>;
        features?: Array<{
          geometry?: { coordinates?: [number, number] };
          properties?: { name?: string; osm_value?: string; street?: string; city?: string; country?: string };
        }>;
      };
      if (val._overpass && Array.isArray(val.elements)) {
        for (const el of val.elements) {
          const sName = el.tags?.name?.trim();
          const sLat = el.lat ?? el.center?.lat;
          const sLng = el.lon ?? el.center?.lon;
          if (!sName || sLat == null || sLng == null || seenSpot.has(sName.toLowerCase())) continue;
          if (!isInNigeriaAndNear(sLat, sLng)) continue;
          seenSpot.add(sName.toLowerCase());
          const cat = el.tags?.amenity || el.tags?.tourism || el.tags?.club || "hotspot";
          hottestSpots.push({
            name: sName,
            category: cat.replace(/_/g, " "),
            address: [el.tags?.["addr:street"], el.tags?.["addr:city"] || town, rawState].filter(Boolean).join(", "),
            lat: sLat,
            lng: sLng,
            mapUrl: `https://www.google.com/maps?q=${sLat},${sLng}`,
          });
        }
        continue;
      }
      if (!val.features) continue;
      for (const f of val.features) {
        const sName = f.properties?.name?.trim();
        const coords = f.geometry?.coordinates;
        if (!sName || !coords || seenSpot.has(sName.toLowerCase())) continue;
        const sLng = coords[0];
        const sLat = coords[1];
        if (!isInNigeriaAndNear(sLat, sLng, f.properties?.country)) continue;
        seenSpot.add(sName.toLowerCase());
        hottestSpots.push({
          name: sName,
          category: (f.properties?.osm_value || "hotspot").replace(/_/g, " "),
          address: [f.properties?.street, f.properties?.city || town, rawState].filter(Boolean).join(", "),
          lat: sLat,
          lng: sLng,
          mapUrl: `https://www.google.com/maps?q=${sLat},${sLng}`,
        });
      }
    }
  }

  return {
    state: rawState,
    town,
    lga: lgaInfo,
    facts: {
      capital: portal?.capital || binding?.capitalLabel?.value || rawState,
      governor: portal?.governor || binding?.governorLabel?.value || "State Executive Council",
      region: portal?.region || "Nigeria",
      officialUrl: portal?.officialUrl || `https://nigeria.gov.ng`,
      population: populationNum && !Number.isNaN(populationNum) ? populationNum : null,
      summary:
        wikiSummary?.extract ||
        `${rawState} State is one of Nigeria's vibrant cultural, agricultural, and commercial hubs.`,
      imageUrl: wikiSummary?.thumbnail?.source || null,
      wikipediaUrl:
        wikiSummary?.content_urls?.desktop?.page ||
        `https://en.wikipedia.org/wiki/${encodeURIComponent(wikiStateTitle)}`,
    },
    leadershipUpdates: [...portalNews, ...leadershipNews].slice(0, 6),
    hiddenTruths,
    hottestSpots: hottestSpots.slice(0, 10),
    trendingOpenings: newSpotsNews,
    videos,
    updatedAt: new Date().toISOString(),
  };
}
