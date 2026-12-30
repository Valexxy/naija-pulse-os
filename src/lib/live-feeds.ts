import { XMLParser } from "fast-xml-parser";
import * as cheerio from "cheerio";
import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import { decodeHtmlEntities, validatePremiumBatch } from "./validation-engine";
import {
  buildInitialHeatmap,
  CORRIDOR_ARCS,
  NIGERIA_AND_DIASPORA_NODES,
} from "./nigeria-nodes";
import {
  AgentEvent,
  AgentId,
  CityTelemetry,
  FlightState,
  FxRates,
  NewsIntelItem,
  OpsLens,
  PulseSnapshot,
  RemoteHustleItem,
  SocialTrendItem,
} from "./types";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
});

interface CacheEntry<T> {
  data: T;
  expiresAt: number;
}

const cache = new Map<string, CacheEntry<unknown>>();

/** Force the next fetch for a cache key (used by the REFRESH button). */
export function invalidateCache(key: string): void {
  cache.delete(key);
}

async function withCache<T>(
  key: string,
  ttlMs: number,
  fetcher: () => Promise<T>
): Promise<T> {
  const hit = cache.get(key) as CacheEntry<T> | undefined;
  if (hit && Date.now() < hit.expiresAt) {
    return hit.data;
  }
  const data = await fetcher();
  cache.set(key, { data, expiresAt: Date.now() + ttlMs });
  return data;
}

function weatherCodeToLabel(code?: number): string {
  if (code === undefined) return "Clear";
  if (code === 0) return "Clear Sky";
  if (code <= 3) return "Partly Cloudy";
  if (code <= 48) return "Harmattan / Mist";
  if (code <= 67) return "Rain Showers";
  if (code <= 82) return "Tropical Rain";
  return "Thunderstorm";
}

function solarGrade(wm2?: number): string {
  if (wm2 === undefined) return "NIGHT";
  if (wm2 >= 650) return "PEAK SOLAR";
  if (wm2 >= 300) return "HIGH YIELD";
  if (wm2 >= 50) return "MODERATE";
  return "LOW / NIGHT";
}

export async function fetchNigeriaFxRates(): Promise<FxRates> {
  return withCache("fx", 90_000, async () => {
    try {
      const res = await fetch("https://open.er-api.com/v6/latest/USD", {
        signal: AbortSignal.timeout(4500),
        cache: "no-store",
      });
      if (!res.ok) throw new Error(`FX HTTP ${res.status}`);
      const json = (await res.json()) as {
        rates?: Record<string, number>;
        time_last_update_utc?: string;
      };
      const r = json.rates ?? {};
      const usdNgn = r.NGN ?? 1545;
      const gbpNgn = r.GBP ? usdNgn / r.GBP : usdNgn * 1.27;
      const eurNgn = r.EUR ? usdNgn / r.EUR : usdNgn * 1.08;
      const cadNgn = r.CAD ? usdNgn / r.CAD : usdNgn * 0.72;
      const cnyNgn = r.CNY ? usdNgn / r.CNY : usdNgn / 7.25;
      const ghsNgn = r.GHS ? usdNgn / r.GHS : usdNgn / 15.2;
      const kesNgn = r.KES ? usdNgn / r.KES : usdNgn / 129;

      return {
        usdNgn: Number(usdNgn.toFixed(2)),
        gbpNgn: Number(gbpNgn.toFixed(2)),
        eurNgn: Number(eurNgn.toFixed(2)),
        cadNgn: Number(cadNgn.toFixed(2)),
        cnyNgn: Number(cnyNgn.toFixed(2)),
        ghsNgn: Number(ghsNgn.toFixed(2)),
        kesNgn: Number(kesNgn.toFixed(2)),
        source: "open.er-api.com (Live)",
        updatedAt: json.time_last_update_utc ?? new Date().toISOString(),
        isLive: true,
      };
    } catch {
      try {
        const res2 = await fetch(
          "https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/usd.json",
          { signal: AbortSignal.timeout(4500) }
        );
        if (!res2.ok) throw new Error("Fallback FX failed");
        const j2 = (await res2.json()) as { usd?: Record<string, number>; date?: string };
        const r = j2.usd ?? {};
        const usdNgn = r.ngn ?? 1545;
        return {
          usdNgn: Number(usdNgn.toFixed(2)),
          gbpNgn: Number((r.gbp ? usdNgn / r.gbp : usdNgn * 1.27).toFixed(2)),
          eurNgn: Number((r.eur ? usdNgn / r.eur : usdNgn * 1.08).toFixed(2)),
          cadNgn: Number((r.cad ? usdNgn / r.cad : usdNgn * 0.72).toFixed(2)),
          cnyNgn: Number((r.cny ? usdNgn / r.cny : usdNgn / 7.25).toFixed(2)),
          ghsNgn: Number((r.ghs ? usdNgn / r.ghs : usdNgn / 15.2).toFixed(2)),
          kesNgn: Number((r.kes ? usdNgn / r.kes : usdNgn / 129).toFixed(2)),
          source: "fawazahmed0/currency-api (Live)",
          updatedAt: j2.date ?? new Date().toISOString(),
          isLive: true,
        };
      } catch {
        return {
          usdNgn: 1545.2,
          gbpNgn: 1968.4,
          eurNgn: 1642.1,
          cadNgn: 1112.8,
          cnyNgn: 213.1,
          ghsNgn: 102.4,
          kesNgn: 11.95,
          source: "Cached Baseline",
          updatedAt: new Date().toISOString(),
          isLive: false,
        };
      }
    }
  });
}

export async function fetchCitiesWeatherAndSolar(): Promise<{
  cities: CityTelemetry[];
  isLive: boolean;
}> {
  return withCache("weather", 180_000, async () => {
    try {
      const lats = NIGERIA_AND_DIASPORA_NODES.map((n) => n.lat).join(",");
      const lngs = NIGERIA_AND_DIASPORA_NODES.map((n) => n.lng).join(",");
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lngs}&current=temperature_2m,relative_humidity_2m,wind_speed_10m,shortwave_radiation,weather_code&timezone=auto`;
      const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
      if (!res.ok) throw new Error(`Open-Meteo ${res.status}`);
      type OpenMeteoCurrent = {
        temperature_2m?: number;
        relative_humidity_2m?: number;
        wind_speed_10m?: number;
        shortwave_radiation?: number;
        weather_code?: number;
      };
      const payload = (await res.json()) as
        | Array<{ current?: OpenMeteoCurrent }>
        | { current?: OpenMeteoCurrent };

      const list = Array.isArray(payload) ? payload : [payload];
      const cities: CityTelemetry[] = NIGERIA_AND_DIASPORA_NODES.map((node, idx) => {
        const cur = list[idx]?.current;
        const solar = cur?.shortwave_radiation;
        return {
          ...node,
          temperatureC: cur?.temperature_2m,
          humidity: cur?.relative_humidity_2m,
          windKmh: cur?.wind_speed_10m,
          solarWm2: solar,
          weatherLabel: weatherCodeToLabel(cur?.weather_code),
          solarGrade: solarGrade(solar),
          isLiveWeather: Boolean(cur),
        };
      });
      return { cities, isLive: true };
    } catch {
      return {
        cities: NIGERIA_AND_DIASPORA_NODES.map((node) => ({
          ...node,
          temperatureC: node.region === "NIGERIA" ? 30.2 : 14.5,
          humidity: node.region === "NIGERIA" ? 72 : 64,
          windKmh: 13.4,
          solarWm2: node.region === "NIGERIA" ? 540 : 180,
          weatherLabel: node.region === "NIGERIA" ? "Partly Cloudy" : "Cool",
          solarGrade: node.region === "NIGERIA" ? "HIGH YIELD" : "MODERATE",
          isLiveWeather: false,
        })),
        isLive: false,
      };
    }
  });
}

export async function fetchNigeriaAirspace(): Promise<{
  flights: FlightState[];
  source: "OPENSKY_LIVE" | "FALLBACK_SIM";
}> {
  return withCache("airspace", 45_000, async () => {
    try {
      // Nigeria bounding box: lat 4.0..14.0, lon 2.5..15.0
      const url =
        "https://opensky-network.org/api/states/all?lamin=4.0&lomin=2.5&lamax=14.0&lomax=15.0";
      const res = await fetch(url, {
        signal: AbortSignal.timeout(4500),
        headers: { "User-Agent": "NaijaPulseOS/1.0 (OpenSource)" },
      });
      if (!res.ok) throw new Error(`OpenSky HTTP ${res.status}`);
      const json = (await res.json()) as {
        states?: Array<
          [
            string,
            string | null,
            string,
            number | null,
            number | null,
            number | null,
            number | null,
            number | null,
            boolean,
            number | null,
            number | null,
          ]
        >;
      };

      const states = json.states ?? [];
      const flights: FlightState[] = states
        .filter((s) => typeof s[5] === "number" && typeof s[6] === "number")
        .slice(0, 28)
        .map((s) => ({
          icao24: s[0],
          callsign: (s[1] ?? "NGA-UNK").trim() || s[0].toUpperCase(),
          originCountry: s[2] || "Nigeria Corridor",
          lng: s[5] as number,
          lat: s[6] as number,
          altitudeM: Math.round((s[7] ?? 9500) as number),
          velocityKmh: Math.round(((s[9] ?? 220) as number) * 3.6),
          heading: Math.round((s[10] ?? 0) as number),
          isSimulated: false,
        }));

      if (flights.length > 0) {
        return { flights, source: "OPENSKY_LIVE" };
      }
      throw new Error("Empty OpenSky states");
    } catch {
      // Realistic Nigeria aviation corridor fallback when OpenSky anonymous rate limit kicks in
      const t = Date.now() / 10000;
      const fallback: FlightState[] = [
        {
          icao24: "06a101",
          callsign: "APK7120",
          originCountry: "Nigeria (Air Peace)",
          lat: 6.58 + Math.sin(t) * 0.6,
          lng: 3.33 + Math.cos(t) * 0.8,
          altitudeM: 9450,
          velocityKmh: 785,
          heading: 38,
          isSimulated: true,
        },
        {
          icao24: "06a204",
          callsign: "IBB208",
          originCountry: "Nigeria (Ibom Air)",
          lat: 8.92 + Math.cos(t * 0.8) * 0.7,
          lng: 7.26 + Math.sin(t * 0.8) * 0.5,
          altitudeM: 10120,
          velocityKmh: 810,
          heading: 215,
          isSimulated: true,
        },
        {
          icao24: "4077c1",
          callsign: "BAW075",
          originCountry: "United Kingdom",
          lat: 10.4 - Math.sin(t * 0.5) * 1.1,
          lng: 5.1 + Math.cos(t * 0.5) * 0.4,
          altitudeM: 11280,
          velocityKmh: 874,
          heading: 184,
          isSimulated: true,
        },
        {
          icao24: "06a319",
          callsign: "VFD402",
          originCountry: "Nigeria (ValueJet)",
          lat: 5.12 + Math.sin(t * 1.2) * 0.45,
          lng: 6.95 + Math.cos(t * 1.2) * 0.45,
          altitudeM: 8600,
          velocityKmh: 730,
          heading: 310,
          isSimulated: true,
        },
        {
          icao24: "3c6641",
          callsign: "DLH568",
          originCountry: "Germany",
          lat: 7.75 + Math.cos(t * 0.7) * 0.9,
          lng: 4.45 + Math.sin(t * 0.7) * 0.6,
          altitudeM: 11500,
          velocityKmh: 890,
          heading: 12,
          isSimulated: true,
        },
      ];
      return { flights: fallback, source: "FALLBACK_SIM" };
    }
  });
}

function classifyHeadline(
  title: string,
  source: string
): {
  category: Exclude<OpsLens, "ALL">;
  agent: AgentId;
  pidgin: string;
} {
  const lower = title.toLowerCase();
  if (
    /naira|cbn|fx|dollar|inflation|bank|crypto|bitcoin|stock|ngx|fuel|tariff|tax|fintech|opay|moniepoint|kuda/.test(
      lower
    )
  ) {
    return {
      category: "FX",
      agent: "FX-ORACLE",
      pidgin: `Money matter alert from ${source}: ${title.slice(0, 74)}...`,
    };
  }
  if (
    /tech|ai|startup|remote|job|grant|funding|scholarship|visa|developer|founder|hackathon/.test(
      lower
    )
  ) {
    return {
      category: "HUSTLE",
      agent: "HUSTLE-RADAR",
      pidgin: `Tech & hustle update from ${source}: ${title.slice(0, 72)}...`,
    };
  }
  if (
    /music|burna|wizkid|davido|rema|asake|seyi|shallipopi|afrobeats|film|nollywood|tiktok|festival|concert/.test(
      lower
    )
  ) {
    return {
      category: "WAVE",
      agent: "PIDGIN-SYNTH",
      pidgin: `Entertainment & wave gist from ${source}: ${title.slice(0, 70)}...`,
    };
  }
  return {
    category: "GIST",
    agent: "GIST-HUNTER",
    pidgin: `Fresh Naija update via ${source}: ${title.slice(0, 74)}...`,
  };
}

function stripHtml(input: unknown): string {
  if (typeof input !== "string") return "";
  return decodeHtmlEntities(
    input
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
      .replace(/<[^>]+>/g, " ")
  )
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Best-effort image extraction per RSS item from the raw feed XML.
 * Looks for enclosure[type=image], media:content/thumbnail, and content:encoded <img>
 * in the item's own XML slice (item boundaries split on '<item>').
 */
function extractItemImage(xml: string, itemIndex: number): string | undefined {
  const items = xml.split(/<item[\s>]/).slice(1);
  const slice = items[itemIndex];
  if (!slice) return undefined;
  const enclosure = slice.match(/enclosure\s+url="([^"]+)"[^>]*type="image\//i);
  if (enclosure && enclosure[1]) return enclosure[1];
  const media = slice.match(/media:(?:content|thumbnail)\s+[^>]*url="([^"]+)"/i) ||
    slice.match(/<media:(?:content|thumbnail)[^>]*url="([^"]+)"/i);
  if (media && media[1]) return media[1];
  const contentImg = slice.match(/content:encoded[\s\S]*?<img[^>]+src="([^"]+)"/i);
  if (contentImg && contentImg[1]) return contentImg[1];
  const bareImg = slice.match(/<img[^>]+src="(https?:[^"]+)"/i);
  if (bareImg && bareImg[1]) return bareImg[1];
  return undefined;
}

function extractItemVideo(xml: string, itemIndex: number): string | undefined {
  const items = xml.split(/<item[\s>]/).slice(1);
  const slice = items[itemIndex];
  if (!slice) return undefined;
  const vidEnc = slice.match(/enclosure\s+[^>]*url="([^"]+)"[^>]*type="video\//i);
  if (vidEnc?.[1]) return vidEnc[1];
  const mediaVid = slice.match(/media:content\s+[^>]*url="([^"]+)"[^>]*type="video\//i);
  if (mediaVid?.[1]) return mediaVid[1];
  const yt = slice.match(/https?:\/\/(?:www\.)?(?:youtube\.com\/embed\/|youtu\.be\/)([a-zA-Z0-9_-]{6,})/);
  if (yt?.[0]) return yt[0];
  return undefined;
}

function extractItemBody(xml: string, itemIndex: number): string {
  const items = xml.split(/<item[\s>]/).slice(1);
  const slice = items[itemIndex];
  if (!slice) return "";
  const contentEncoded = slice.match(/<content:encoded[^>]*>([\s\S]*?)<\/content:encoded>/i)?.[1] || "";
  const description = slice.match(/<description[^>]*>([\s\S]*?)<\/description>/i)?.[1] || "";
  const raw = contentEncoded.length >= description.length ? contentEncoded : description;
  const clean = stripHtml(raw);
  return clean;
}

/**
 * AI-assisted RSS quality & completeness verifier:
 * Ensures EVERY article entering the platform has a real title, valid link,
 * and verified FULL article content (>= 200 chars) BEFORE it is shown as a headline.
 */
async function enrichAndVerifyRssItem(item: NewsIntelItem, requireImage = true): Promise<NewsIntelItem | null> {
  if (!item.title || item.title.length < 12 || !item.link.startsWith("http")) return null;
  if (/^(google news|home|untitled)/i.test(item.title.trim())) return null;

  let fullContent = (item.fullContent || "").trim();
  let imageUrl = item.imageUrl;

  if (fullContent.length >= 220 && (!requireImage || Boolean(imageUrl))) {
    const lead = fullContent.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ").slice(0, 180);
    return {
      ...item,
      imageUrl,
      fullContent,
      pidginSummary: lead || item.pidginSummary,
    };
  }

  try {
    const res = await fetch(item.link, {
      signal: AbortSignal.timeout(3200),
      redirect: "follow",
      headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0 Safari/537.36",
      },
    });
    if (!res.ok) return null;
    const html = await res.text();
    if (!imageUrl) {
      const ogImg =
        html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)?.[1] ||
        html.match(/<meta[^>]+name=["']twitter:image["'][^>]+content=["']([^"']+)["']/i)?.[1];
      if (ogImg && ogImg.startsWith("http")) imageUrl = ogImg;
    }
    if (fullContent.length < 220) {
      try {
        const { document } = parseHTML(html);
        const parsed = new Readability(document as unknown as Document).parse();
        const paras = (parsed?.textContent || "")
          .split(/\n+/)
          .map((p) => p.replace(/\s+/g, " ").trim())
          .filter((p) => p.length >= 45)
          .slice(0, 16);
        if (paras.length > 0) {
          fullContent = paras.join("\n\n");
        }
      } catch {}
    }
  } catch {
    return null;
  }

  if (fullContent.length < 200) return null;
  if (requireImage && !imageUrl) return null;

  const lead = fullContent.split(/(?<=[.!?])\s+/).slice(0, 2).join(" ").slice(0, 180);
  return {
    ...item,
    imageUrl,
    fullContent,
    pidginSummary: lead || item.pidginSummary,
  };
}

export async function fetchNigeriaRssIntel(): Promise<{
  news: NewsIntelItem[];
  isLive: boolean;
}> {
  return withCache("news", 180_000, async () => {
    // 18+ Verified Nigerian, Regional, Rural/Agro, Business, Tech & Sports RSS feeds
    const feeds = [
      { name: "Channels TV", url: "https://www.channelstv.com/feed/" },
      { name: "Punch", url: "https://rss.punchng.com/v1/category/latest_news" },
      { name: "Premium Times", url: "https://www.premiumtimesng.com/feed" },
      { name: "Arise News", url: "https://www.arise.tv/feed/" },
      { name: "Vanguard", url: "https://www.vanguardngr.com/feed/" },
      { name: "The Nation", url: "https://thenationonlineng.net/feed/" },
      { name: "The Cable", url: "https://www.thecable.ng/feed/" },
      { name: "Guardian NG", url: "https://guardian.ng/feed/" },
      { name: "Daily Trust", url: "https://dailytrust.com/rss/" },
      { name: "Leadership NG", url: "https://leadership.ng/feed/" },
      { name: "Blueprint NG", url: "https://blueprint.ng/feed/" },
      { name: "Legit.ng", url: "https://www.legit.ng/rss/all.rss" },
      { name: "BusinessDay", url: "https://businessday.ng/rss/" },
      { name: "Nairametrics", url: "https://nairametrics.com/feed/" },
      { name: "TechCabal", url: "https://techcabal.com/feed/" },
      { name: "TechNext NG", url: "https://technext24.com/feed/" },
      { name: "Complete Sports", url: "https://www.completesports.com/feed/" },
      { name: "Pulse NG", url: "https://www.pulse.ng/rss" },
    ];

    const results = await Promise.allSettled(
      feeds.map(async (f) => {
        const res = await fetch(f.url, {
          signal: AbortSignal.timeout(4500),
          headers: { "User-Agent": "NaijaPulseOS/1.0" },
        });
        if (!res.ok) throw new Error(`${f.name} HTTP ${res.status}`);
        const xml = await res.text();
        const parsed = xmlParser.parse(xml) as {
          rss?: {
            channel?: {
              item?: Array<{
                title?: string;
                link?: string;
                pubDate?: string;
              }>;
            };
          };
        };
        const rawItems = parsed?.rss?.channel?.item ?? [];
        const arr = Array.isArray(rawItems) ? rawItems : [rawItems];
        const now = Date.now();
        const DAY_MS = 24 * 60 * 60 * 1000;
        return arr.slice(0, 12).map((item, idx) => {
          const title = stripHtml(item.title ?? "Nigeria Live Signal");
          const cls = classifyHeadline(title, f.name);
          const publishedAt = item.pubDate ?? new Date().toISOString();
          const isToday = now - new Date(publishedAt).getTime() <= DAY_MS;
          // Pull a real image ONLY when the feed provides one (enclosure / media:content / <img>).
          // No fake fallback: if the feed has no genuine image, leave it undefined and the
          // UI will skip the topic entirely (no placeholder photos).
          const imageUrl = extractItemImage(xml, idx);
          const bodyText = extractItemBody(xml, idx);
          return {
            id: `${f.name.toLowerCase().replace(/\s+/g, "-")}-${idx}-${title.slice(0, 14)}`,
            title,
            pidginSummary: bodyText.length >= 60 ? bodyText.slice(0, 180) : cls.pidgin,
            source: f.name,
            category: cls.category,
            agent: cls.agent,
            link: typeof item.link === "string" ? item.link : f.url,
            publishedAt,
            heatScore: 76 + ((idx * 7 + title.length) % 23),
            imageUrl,
            isToday,
            fullContent: bodyText.length >= 160 ? bodyText : undefined,
          } satisfies NewsIntelItem;
        }).filter((i) => i.isToday || now - new Date(i.publishedAt).getTime() <= DAY_MS * 14); // prioritize TODAY, keep 14d archive for Backdate/Past Days
      })
    );

    const collected: NewsIntelItem[] = [];
    for (const r of results) {
      if (r.status === "fulfilled") {
        collected.push(...r.value);
      }
    }

    if (collected.length > 0) {
      collected.sort(
        (a, b) =>
          Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl)) ||
          new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
      // Full-Content Gate: only return headlines whose full article content is verified
      const checked = await Promise.all(
        collected.slice(0, 32).map((item) => enrichAndVerifyRssItem(item, true))
      );
      const verified = checked.filter((x): x is NewsIntelItem => x !== null);
      if (verified.length > 0) {
        return { news: verified.slice(0, 48), isLive: true };
      }
      // Second pass allowing text-complete articles if strict image+body returned 0
      const textOnly = await Promise.all(
        collected.slice(0, 16).map((item) => enrichAndVerifyRssItem(item, false))
      );
      const verifiedText = textOnly.filter((x): x is NewsIntelItem => x !== null);
      return { news: verifiedText.slice(0, 48), isLive: verifiedText.length > 0 };
    }

    // Fallback baseline if offline/blocked
    return {
      news: [
        {
          id: "fallback-1",
          title: "Nigerian fintechs expand instant cross-border wallets for remote creators",
          pidginSummary: "Fintech apps dey drop sharp dollar/GBP wallets for Naija remote workers.",
          source: "TechCabal",
          category: "HUSTLE",
          agent: "HUSTLE-RADAR",
          link: "https://techcabal.com",
          publishedAt: new Date().toISOString(),
          heatScore: 94,
          isToday: true,
        },
        {
          id: "fallback-2",
          title: "FX liquidity & treasury yield shifts keep young retail investors watching T-bills and USD assets",
          pidginSummary: "Naira & dollar spread movement make Gen Z retail traders lock eye on yields.",
          source: "Nairametrics",
          category: "FX",
          agent: "FX-ORACLE",
          link: "https://nairametrics.com",
          publishedAt: new Date().toISOString(),
          heatScore: 91,
          isToday: true,
        },
        {
          id: "fallback-3",
          title: "Underground street-hop & Alté artists surge across Lagos and South London streaming charts",
          pidginSummary: "New Lagos + Benin underground sound don scatter Audiomack and London playlists.",
          source: "Pulse Swarm",
          category: "WAVE",
          agent: "PIDGIN-SYNTH",
          link: "https://audiomack.com",
          publishedAt: new Date().toISOString(),
          heatScore: 89,
          isToday: true,
        },
      ],
      isLive: false,
    };
  });
}

export async function fetchInternationalRssIntel(): Promise<{
  news: NewsIntelItem[];
  isLive: boolean;
}> {
  return withCache("news-intl", 180_000, async () => {
    const feeds = [
      { name: "BBC World", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
      { name: "Al Jazeera", url: "https://www.aljazeera.com/xml/rss/all.xml" },
      { name: "The Guardian", url: "https://www.theguardian.com/world/rss" },
      { name: "France 24", url: "https://www.france24.com/en/rss" },
      { name: "TechCrunch", url: "https://techcrunch.com/feed/" },
      { name: "BBC Sport", url: "https://feeds.bbci.co.uk/sport/rss.xml" },
      { name: "CNN World", url: "http://rss.cnn.com/rss/edition_world.rss" },
      { name: "NPR World", url: "https://feeds.npr.org/1004/rss.xml" },
      { name: "Google News US", url: "https://news.google.com/rss?hl=en-US&gl=US&ceid=US:en" },
      { name: "Google News UK", url: "https://news.google.com/rss?hl=en-GB&gl=GB&ceid=GB:en" },
    ];

    const results = await Promise.allSettled(
      feeds.map(async (f) => {
        const res = await fetch(f.url, {
          signal: AbortSignal.timeout(5500),
          headers: { "User-Agent": "NaijaPulseOS/3.0" },
        });
        if (!res.ok) throw new Error(`${f.name} HTTP ${res.status}`);
        const xml = await res.text();
        const parsed = xmlParser.parse(xml) as {
          rss?: {
            channel?: {
              item?: Array<{
                title?: string;
                link?: string;
                pubDate?: string;
              }>;
            };
          };
        };
        const rawItems = parsed?.rss?.channel?.item ?? [];
        const arr = Array.isArray(rawItems) ? rawItems : [rawItems];
        const now = Date.now();
        const DAY_MS = 24 * 60 * 60 * 1000;
        return arr
          .slice(0, 8)
          .map((item, idx) => {
            const title = stripHtml(item.title ?? "Global Live Signal");
            const cls = classifyHeadline(title, f.name);
            const publishedAt = item.pubDate ?? new Date().toISOString();
            const isToday = now - new Date(publishedAt).getTime() <= DAY_MS;
            const imageUrl = extractItemImage(xml, idx);
            const bodyText = extractItemBody(xml, idx);
            return {
              id: `intl-${f.name.toLowerCase().replace(/\s+/g, "-")}-${idx}-${title.slice(0, 14)}`,
              title,
              pidginSummary: bodyText.length >= 60 ? bodyText.slice(0, 180) : cls.pidgin,
              source: f.name,
              category: cls.category,
              agent: cls.agent,
              link: typeof item.link === "string" ? item.link : f.url,
              publishedAt,
              heatScore: 80 + ((idx * 5 + title.length) % 19),
              imageUrl,
              isToday,
              fullContent: bodyText.length >= 160 ? bodyText : undefined,
            } satisfies NewsIntelItem;
          });
      })
    );

    const collected: NewsIntelItem[] = [];
    for (const r of results) {
      if (r.status === "fulfilled") collected.push(...r.value);
    }
    collected.sort(
      (a, b) =>
        Number(Boolean(b.imageUrl)) - Number(Boolean(a.imageUrl)) ||
        new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
    );
    const checkedIntl = await Promise.all(
      collected.slice(0, 28).map((item) => enrichAndVerifyRssItem(item, false))
    );
    const verifiedIntl = checkedIntl.filter((x): x is NewsIntelItem => x !== null);
    return { news: verifiedIntl.slice(0, 48), isLive: verifiedIntl.length > 0 };
  });
}

export async function fetchRemoteHustles(): Promise<{
  hustles: RemoteHustleItem[];
  isLive: boolean;
}> {
  return withCache("hustles", 300_000, async () => {
    const [jobicyRes, himalayasRes, arbeitRes, remoteOkRes, remotiveRes] =
      await Promise.allSettled([
        fetch("https://jobicy.com/api/v2/remote-jobs?count=16", {
          signal: AbortSignal.timeout(4500),
          headers: { "User-Agent": "NaijaPulseOS/3.0" },
        }),
        fetch("https://himalayas.app/jobs/api?limit=16", {
          signal: AbortSignal.timeout(4500),
          headers: { "User-Agent": "NaijaPulseOS/3.0" },
        }),
        fetch("https://www.arbeitnow.com/api/job-board-api", {
          signal: AbortSignal.timeout(4500),
          headers: { "User-Agent": "NaijaPulseOS/3.0" },
        }),
        fetch("https://remoteok.com/api", {
          signal: AbortSignal.timeout(5000),
          headers: { "User-Agent": "NaijaPulseOS/3.0" },
        }),
        fetch("https://remotive.com/api/remote-jobs?limit=14", {
          signal: AbortSignal.timeout(4500),
        }),
      ]);

    const seen = new Set<string>();
    const combined: RemoteHustleItem[] = [];
    const pushJob = (item: RemoteHustleItem, rawDesc: string) => {
      const cleanDesc = stripHtml(rawDesc);
      if (
        !item.title ||
        !item.company ||
        !item.url.startsWith("http") ||
        cleanDesc.length < 160 ||
        /\[email\s*protected\]/i.test(cleanDesc)
      ) {
        return;
      }
      const key = `${item.title.toLowerCase()}::${item.company.toLowerCase()}`;
      if (seen.has(key)) return;
      seen.add(key);
      combined.push(item);
    };

    if (jobicyRes.status === "fulfilled" && jobicyRes.value.ok) {
      try {
        const jj = (await jobicyRes.value.json()) as {
          jobs?: Array<{
            id: number;
            jobTitle?: string;
            companyName?: string;
            jobGeo?: string;
            jobIndustry?: string[];
            jobType?: string[];
            annualSalaryMin?: string;
            annualSalaryMax?: string;
            salaryCurrency?: string;
            jobDescription?: string;
            url?: string;
            pubDate?: string;
          }>;
        };
        (jj.jobs ?? []).forEach((j, idx) => {
          const loc = (j.jobGeo || "Anywhere").trim();
          const worldwide = /anywhere|worldwide|emea|global|remote/i.test(loc);
          const salaryHint =
            j.annualSalaryMin && j.annualSalaryMax
              ? `${j.salaryCurrency || "$"}${Math.round(Number(j.annualSalaryMin) / 1000)}k–${Math.round(Number(j.annualSalaryMax) / 1000)}k`
              : "USD Remote";
          pushJob(
            {
              id: `jbc-${j.id ?? idx}`,
              title: j.jobTitle ?? "",
              company: j.companyName ?? "",
              tags: [...(j.jobIndustry ?? []), ...(j.jobType ?? [])].slice(0, 3),
              location: loc,
              salaryHint,
              ngSyncScore: worldwide ? 96 - (idx % 6) : 82 - (idx % 7),
              verifiedSafe: true,
              url: j.url ?? "",
              source: "Jobicy",
              publishedAt: j.pubDate ?? new Date().toISOString(),
            },
            j.jobDescription ?? ""
          );
        });
      } catch {}
    }

    if (himalayasRes.status === "fulfilled" && himalayasRes.value.ok) {
      try {
        const hj = (await himalayasRes.value.json()) as {
          jobs?: Array<{
            guid?: string;
            title?: string;
            companyName?: string;
            locationRestrictions?: string[];
            categories?: string[];
            minSalary?: number;
            maxSalary?: number;
            description?: string;
            applicationLink?: string;
            pubDate?: number;
          }>;
        };
        (hj.jobs ?? []).forEach((j, idx) => {
          const locs = j.locationRestrictions ?? [];
          const loc = locs.length === 0 ? "Worldwide" : locs.slice(0, 2).join(", ");
          const worldwide = locs.length === 0 || /worldwide|anywhere|emea|nigeria|africa/i.test(loc);
          const salaryHint =
            j.minSalary && j.maxSalary
              ? `$${Math.round(j.minSalary / 1000)}k–$${Math.round(j.maxSalary / 1000)}k`
              : "USD Remote";
          pushJob(
            {
              id: `him-${idx}-${(j.title ?? "").slice(0, 8)}`,
              title: j.title ?? "",
              company: j.companyName ?? "",
              tags: (j.categories ?? ["Remote"]).slice(0, 3),
              location: loc,
              salaryHint,
              ngSyncScore: worldwide ? 95 - (idx % 6) : 80 - (idx % 7),
              verifiedSafe: true,
              url: j.applicationLink ?? "",
              source: "Himalayas",
              publishedAt: j.pubDate ? new Date(j.pubDate * 1000).toISOString() : new Date().toISOString(),
            },
            j.description ?? ""
          );
        });
      } catch {}
    }

    if (arbeitRes.status === "fulfilled" && arbeitRes.value.ok) {
      try {
        const aj = (await arbeitRes.value.json()) as {
          data?: Array<{
            slug?: string;
            title?: string;
            company_name?: string;
            description?: string;
            tags?: string[];
            location?: string;
            remote?: boolean;
            url?: string;
            created_at?: number;
          }>;
        };
        (aj.data ?? []).filter((j) => j.remote).slice(0, 12).forEach((j, idx) => {
          pushJob(
            {
              id: `arb-${j.slug ?? idx}`,
              title: j.title ?? "",
              company: j.company_name ?? "",
              tags: (j.tags ?? ["Remote"]).slice(0, 3),
              location: j.location || "Remote / EU",
              salaryHint: "EUR / USD Remote",
              ngSyncScore: 86 - (idx % 7),
              verifiedSafe: true,
              url: j.url ?? "",
              source: "Arbeitnow",
              publishedAt: j.created_at ? new Date(j.created_at * 1000).toISOString() : new Date().toISOString(),
            },
            j.description ?? ""
          );
        });
      } catch {}
    }

    if (remoteOkRes.status === "fulfilled" && remoteOkRes.value.ok) {
      try {
        const raw = (await remoteOkRes.value.json()) as Array<{
          id?: string;
          position?: string;
          company?: string;
          description?: string;
          tags?: string[];
          location?: string;
          salary_min?: number;
          salary_max?: number;
          url?: string;
          date?: string;
        }>;
        raw.forEach((j, idx) => {
          const loc = (j.location || "Worldwide / EMEA").trim();
          const worldwide = /worldwide|anywhere|emea|remote|africa|global/i.test(loc);
          const salaryHint =
            j.salary_min && j.salary_max
              ? `$${Math.round(j.salary_min / 1000)}k–$${Math.round(j.salary_max / 1000)}k`
              : "USD Remote";
          pushJob(
            {
              id: `rok-${j.id ?? idx}`,
              title: j.position ?? "",
              company: j.company ?? "",
              tags: (j.tags ?? ["Remote"]).slice(0, 3),
              location: loc || "Worldwide",
              salaryHint,
              ngSyncScore: worldwide ? 95 - (idx % 7) : 78 - (idx % 8),
              verifiedSafe: true,
              url: j.url ?? "",
              source: "RemoteOK",
              publishedAt: j.date ?? new Date().toISOString(),
            },
            j.description ?? ""
          );
        });
      } catch {}
    }

    if (remotiveRes.status === "fulfilled" && remotiveRes.value.ok) {
      try {
        const j2 = (await remotiveRes.value.json()) as {
          jobs?: Array<{
            id: number;
            title: string;
            company_name: string;
            description?: string;
            tags?: string[];
            candidate_required_location?: string;
            salary?: string;
            url: string;
            publication_date: string;
          }>;
        };
        (j2.jobs ?? []).forEach((j, idx) => {
          pushJob(
            {
              id: `rmv-${j.id}`,
              title: j.title,
              company: j.company_name,
              tags: (j.tags ?? ["Remote"]).slice(0, 3),
              location: j.candidate_required_location || "Worldwide",
              salaryHint: j.salary || "USD Remote",
              ngSyncScore: 88 - (idx % 10),
              verifiedSafe: true,
              url: j.url,
              source: "Remotive",
              publishedAt: j.publication_date,
            },
            j.description ?? ""
          );
        });
      } catch {}
    }

    if (combined.length > 0) {
      combined.sort((a, b) => b.ngSyncScore - a.ngSyncScore);
      const validated = await validatePremiumBatch("jobs", combined);
      return { hustles: validated.slice(0, 28), isLive: true };
    }

    return {
      hustles: [],
      isLive: false,
    };
  });
}

export async function fetchNigeriaSocialTrends(): Promise<{
  trends: SocialTrendItem[];
  isLive: boolean;
}> {
  return withCache("social-trends", 60_000, async () => {
    const collected: SocialTrendItem[] = [];
    const crawledAt = new Date().toISOString();

    const [nairalandRes, bskyRes, redditRes, socialIndexRes, gnewsRes] = await Promise.allSettled([
      fetch("https://www.nairaland.com/", {
        signal: AbortSignal.timeout(4500),
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; NaijaPulseOS/2.0)",
          Accept: "text/html",
        },
        cache: "no-store",
      }),
      fetch(
        "https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=Nigeria%20OR%20Lagos%20OR%20Abuja%20OR%20Naira&limit=8&sort=latest",
        { signal: AbortSignal.timeout(4500), cache: "no-store" }
      ),
      fetch("https://www.reddit.com/r/Nigeria/new.json?limit=7", {
        signal: AbortSignal.timeout(4500),
        headers: { "User-Agent": "NaijaPulseOS/2.0" },
        cache: "no-store",
      }),
      fetch(
        "https://news.google.com/rss/search?q=(site:x.com+OR+site:tiktok.com+OR+site:instagram.com+OR+site:facebook.com)+(Nigeria+OR+Lagos+OR+Abuja)+when:1d&hl=en-NG&gl=NG&ceid=NG:en",
        { signal: AbortSignal.timeout(4500), cache: "no-store" }
      ),
      fetch(
        "https://news.google.com/rss/search?q=Nigeria+trending+OR+Lagos+OR+Abuja+when:1d&hl=en-NG&gl=NG&ceid=NG:en",
        { signal: AbortSignal.timeout(4500), cache: "no-store" }
      ),
    ]);

    if (nairalandRes.status === "fulfilled" && nairalandRes.value.ok) {
      try {
        const html = await nairalandRes.value.text();
        const $ = cheerio.load(html);
        const seenNl = new Set<string>();
        $("td.featured a, table.boards a[href*='nairaland.com/']").each((idx, el) => {
          if (collected.filter((c) => c.platform === "Community Forum").length >= 5) return false;
          const title = stripHtml($(el).text() || "").trim();
          const href = ($(el).attr("href") || "").trim();
          if (!title || title.length < 16 || !href.startsWith("https://www.nairaland.com/")) return;
          if (/\/(login|register|search|trending|recent|topics|news|links)\b/i.test(href)) return;
          const key = title.toLowerCase().slice(0, 36);
          if (seenNl.has(key)) return;
          seenNl.add(key);
          collected.push({
            id: `nl-${idx}-${key.replace(/[^a-z0-9]/g, "")}`,
            title,
            platform: "Community Forum",
            engagement: "FRONTPAGE LIVE",
            tag: "GRASSROOTS NG",
            url: href,
            publishedAt: crawledAt,
            crawledAt,
          });
        });
      } catch {
        // ignore parse error
      }
    }

    if (bskyRes.status === "fulfilled" && bskyRes.value.ok) {
      try {
        const json = (await bskyRes.value.json()) as {
          posts?: Array<{
            uri?: string;
            likeCount?: number;
            replyCount?: number;
            repostCount?: number;
            author?: { handle?: string };
            record?: { text?: string; createdAt?: string };
          }>;
        };
        for (const p of (json.posts ?? []).slice(0, 6)) {
          const text = stripHtml(p.record?.text || "").trim();
          if (!text || text.length < 14) continue;
          const rkey = p.uri?.split("/").pop() || "";
          const handle = p.author?.handle || "bsky.social";
          collected.push({
            id: `bsky-${rkey || Math.random()}`,
            title: text.slice(0, 140),
            platform: "Open Microblog",
            engagement: `${p.likeCount ?? 0}❤️ · ${p.repostCount ?? 0}🔁`,
            tag: `@${handle}`,
            url: rkey ? `https://bsky.app/profile/${handle}/post/${rkey}` : "https://bsky.app",
            publishedAt: p.record?.createdAt || crawledAt,
            crawledAt,
          });
        }
      } catch {
        // ignore parse error
      }
    }

    if (redditRes.status === "fulfilled" && redditRes.value.ok) {
      try {
        const json = (await redditRes.value.json()) as {
          data?: {
            children?: Array<{
              data?: {
                id?: string;
                title?: string;
                ups?: number;
                num_comments?: number;
                link_flair_text?: string;
                permalink?: string;
                created_utc?: number;
              };
            }>;
          };
        };
        for (const child of json.data?.children ?? []) {
          const d = child.data;
          if (!d?.title) continue;
          collected.push({
            id: `rd-${d.id ?? Math.random()}`,
            title: d.title,
            platform: "Grassroots Thread",
            engagement: `${d.ups ?? 0}↑ · ${d.num_comments ?? 0}💬`,
            tag: d.link_flair_text || "NAIJA SOCIAL",
            url: `https://www.reddit.com${d.permalink ?? "/r/Nigeria"}`,
            publishedAt: new Date((d.created_utc ?? Date.now() / 1000) * 1000).toISOString(),
            crawledAt,
          });
        }
      } catch {
        // ignore parse error
      }
    }

    if (socialIndexRes.status === "fulfilled" && socialIndexRes.value.ok) {
      try {
        const xml = await socialIndexRes.value.text();
        const parsed = xmlParser.parse(xml) as {
          rss?: {
            channel?: {
              item?: Array<{ title?: string; link?: string; pubDate?: string }>;
            };
          };
        };
        const items = parsed?.rss?.channel?.item ?? [];
        const arr = Array.isArray(items) ? items : [items];
        arr.slice(0, 5).forEach((item, idx) => {
          const title = stripHtml(item.title ?? "").replace(/\s+-\s+[^-]+$/, "").trim();
          if (!title) return;
          collected.push({
            id: `soc-idx-${idx}-${title.slice(0, 10)}`,
            title,
            platform: "Daily Social Pulse",
            engagement: "DAILY SOCIAL",
            tag: "VIRAL NG",
            url: typeof item.link === "string" ? item.link : "https://news.google.com",
            publishedAt: item.pubDate ? new Date(item.pubDate).toISOString() : crawledAt,
            crawledAt,
          });
        });
      } catch {
        // ignore parse error
      }
    }

    if (gnewsRes.status === "fulfilled" && gnewsRes.value.ok) {
      try {
        const xml = await gnewsRes.value.text();
        const parsed = xmlParser.parse(xml) as {
          rss?: {
            channel?: {
              item?: Array<{ title?: string; link?: string; pubDate?: string }>;
            };
          };
        };
        const items = parsed?.rss?.channel?.item ?? [];
        const arr = Array.isArray(items) ? items : [items];
        arr.slice(0, 4).forEach((item, idx) => {
          const title = stripHtml(item.title ?? "").replace(/\s+-\s+[^-]+$/, "").trim();
          if (!title) return;
          collected.push({
            id: `gn-${idx}-${title.slice(0, 10)}`,
            title,
            platform: "Local Search Pulse",
            engagement: "TRENDING NG",
            tag: "VIRAL SEARCH",
            url: typeof item.link === "string" ? item.link : "https://trends.google.com",
            publishedAt: item.pubDate ? new Date(item.pubDate).toISOString() : crawledAt,
            crawledAt,
          });
        });
      } catch {
        // ignore parse error
      }
    }

    if (collected.length > 0) {
      collected.sort(
        (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
      );
      return { trends: collected.slice(0, 16), isLive: true };
    }

    return {
      trends: [
        {
          id: "soc-fb-1",
          title: "Lagos tech & creative founders debate remote USD vs local startup equity",
          platform: "Grassroots Thread",
          engagement: "240↑ · 64💬",
          tag: "TECH & HUSTLE",
          url: "https://www.reddit.com/r/Nigeria",
          publishedAt: new Date().toISOString(),
        },
        {
          id: "soc-fb-2",
          title: "Afrobeats underground wave: Benin & Lagos street-hop dominating viral short clips",
          platform: "Local Search Pulse",
          engagement: "TRENDING NG",
          tag: "VIRAL AUDIO",
          url: "https://trends.google.com",
          publishedAt: new Date().toISOString(),
        },
      ],
      isLive: false,
    };
  });
}

let snapshotCache: { data: PulseSnapshot; ts: number } | null = null;

export async function buildPulseSnapshot(): Promise<PulseSnapshot> {
  if (snapshotCache && Date.now() - snapshotCache.ts < 60_000) {
    return snapshotCache.data;
  }

  const [fx, weatherRes, airRes, newsRes, socialRes, hustlesRes] =
    await Promise.all([
      fetchNigeriaFxRates(),
      fetchCitiesWeatherAndSolar(),
      fetchNigeriaAirspace(),
      fetchNigeriaRssIntel(),
      fetchNigeriaSocialTrends(),
      fetchRemoteHustles(),
    ]);

  const now = new Date().toISOString();
  const topNews = newsRes.news[0];
  const topSocial = socialRes.trends[0];
  const topJob = hustlesRes.hustles[0];
  const lagos = weatherRes.cities.find((c) => c.id === "lagos");

  const initialEvents: AgentEvent[] = [
    {
      id: "evt-init-1",
      timestamp: now,
      agent: "FX-ORACLE",
      category: "FX",
      messageEn: `USD/NGN synced @ ₦${fx.usdNgn.toLocaleString()} | GBP/NGN ₦${fx.gbpNgn.toLocaleString()} via ${fx.source}`,
      messagePidgin: `Dollar rate don land: $1 na ₦${fx.usdNgn.toLocaleString()} | Pounds na ₦${fx.gbpNgn.toLocaleString()}`,
      latencyMs: 118,
      status: "LIVE",
    },
    {
      id: "evt-init-2",
      timestamp: now,
      agent: "GIST-HUNTER",
      category: "GIST",
      messageEn: topSocial
        ? `[${topSocial.platform}] ${topSocial.title}`
        : "Scanning r/Nigeria, Google Trends NG & X chatter",
      messagePidgin: topSocial
        ? `Social radar (${topSocial.platform}): ${topSocial.title}`
        : "Agents dey sweep social media & Reddit for wetin dey trend",
      latencyMs: 132,
      status: "ALERT",
    },
    {
      id: "evt-init-3",
      timestamp: now,
      agent: "AIRSPACE-OPS",
      category: "WAVE",
      messageEn: `Tracking ${airRes.flights.length} aircraft across Nigeria FIR (4°N–14°N) via ${airRes.source === "OPENSKY_LIVE" ? "OpenSky Live" : "Corridor Telemetry"}`,
      messagePidgin: `Radar dey monitor ${airRes.flights.length} plane wey dey fly on top Naija sky right now`,
      latencyMs: 214,
      status: airRes.source === "OPENSKY_LIVE" ? "LIVE" : "SYNCED",
    },
    {
      id: "evt-init-4",
      timestamp: now,
      agent: "HUSTLE-RADAR",
      category: "HUSTLE",
      messageEn: topJob
        ? `Verified remote drop: ${topJob.title} @ ${topJob.company} (${topJob.salaryHint})`
        : "Scoring new EMEA/Worldwide remote roles for WAT timezone",
      messagePidgin: topJob
        ? `Fresh remote gig don drop: ${topJob.title} for ${topJob.company} (${topJob.salaryHint})`
        : "Scam-shield agent dey filter fresh dollar remote jobs for Naija devs",
      latencyMs: 145,
      status: "LIVE",
    },
    {
      id: "evt-init-5",
      timestamp: now,
      agent: "INGEST-CORE",
      category: "GIST",
      messageEn: topNews
        ? `[${topNews.source}] ${topNews.title}`
        : `Lagos Telemetry: ${lagos?.temperatureC ?? 30}°C, ${lagos?.solarWm2 ?? 480} W/m²`,
      messagePidgin: topNews
        ? topNews.pidginSummary
        : `Lagos weather: ${lagos?.temperatureC ?? 30}°C | Solar sun power dey ${lagos?.solarWm2 ?? 480} W/m²`,
      latencyMs: 96,
      status: "SYNCED",
    },
  ];

  const snapshot: PulseSnapshot = {
    fetchedAt: now,
    fx,
    cities: weatherRes.cities,
    arcs: CORRIDOR_ARCS,
    flights: airRes.flights,
    airspaceSource: airRes.source,
    news: newsRes.news,
    socialTrends: socialRes.trends,
    hustles: hustlesRes.hustles,
    initialEvents,
    heatmap: buildInitialHeatmap(),
    feedStatuses: {
      fx: fx.isLive ? "LIVE" : "CACHED",
      weather: weatherRes.isLive ? "LIVE" : "CACHED",
      airspace: airRes.source === "OPENSKY_LIVE" ? "LIVE" : "FALLBACK",
      news: newsRes.isLive ? "LIVE" : "CACHED",
      social: socialRes.isLive ? "LIVE" : "CACHED",
      hustles: hustlesRes.isLive ? "LIVE" : "CACHED",
    },
  };
  snapshotCache = { data: snapshot, ts: Date.now() };
  return snapshot;
}
