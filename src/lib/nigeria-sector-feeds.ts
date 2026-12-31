import Parser from "rss-parser";
import * as cheerio from "cheerio";
import pLimit from "p-limit";
import { cleanRssText, confirmForSection } from "./content-pipeline";
import { createBoundedCache, resilientFetchText } from "./resilient-fetch";

export type SectorKind = "GOV" | "NGO" | "PRIVATE";
export type ConnectorMethod = "RSS_PARSER" | "HTML_CHEERIO" | "OPEN_API" | "SITE_INDEX";

export interface SectorFeedItem {
  id: string;
  title: string;
  summary: string;
  url: string;
  source: string;
  sector: SectorKind;
  channel: string;
  stateScope: string;
  publishedAt: string;
  imageUrl?: string;
  verifiedOrigin: boolean;
  connectorMethod: ConnectorMethod;
}

interface SectorSourceDef {
  id: string;
  name: string;
  channel: string;
  sector: SectorKind;
  method: ConnectorMethod;
  url: string;
  /** CSS selectors to try when scraping HTML portals via Cheerio */
  selectors?: string[];
  baseOrigin?: string;
}

const rssParser = new Parser({
  timeout: 4500,
  headers: {
    "User-Agent": "NaijaPulseOS-CivicAggregator/2.0 (+https://localhost:3001)",
    Accept: "application/rss+xml, application/atom+xml, application/xml, text/xml, */*",
  },
  customFields: {
    item: [
      ["media:content", "mediaContent", { keepArray: true }],
      ["media:thumbnail", "mediaThumbnail", { keepArray: true }],
    ],
  },
});

const SECTOR_SOURCES: SectorSourceDef[] = [
  // ── FEDERAL & STATE GOVERNMENT (.gov.ng & Official Agencies) ──
  {
    id: "gov-cbn",
    name: "Central Bank of Nigeria (CBN)",
    channel: "CBN",
    sector: "GOV",
    method: "HTML_CHEERIO",
    url: "https://www.cbn.gov.ng/Out/2025/CCD/Press%20Release.html",
    baseOrigin: "https://www.cbn.gov.ng",
    selectors: ["a[href*='Press']", "a[href*='News']", "table a", ".news-item a", "article a"],
  },
  {
    id: "gov-ncdc",
    name: "NCDC Nigeria",
    channel: "NCDC Health",
    sector: "GOV",
    method: "HTML_CHEERIO",
    url: "https://ncdc.gov.ng/news/press",
    baseOrigin: "https://ncdc.gov.ng",
    selectors: [".news-title a", ".card-title a", "h3 a", "h4 a", "article a"],
  },
  {
    id: "gov-fmino",
    name: "Federal Ministry of Information",
    channel: "FG Information",
    sector: "GOV",
    method: "RSS_PARSER",
    url: "https://fmino.gov.ng/feed/",
  },
  {
    id: "gov-inec",
    name: "INEC Nigeria",
    channel: "INEC",
    sector: "GOV",
    method: "RSS_PARSER",
    url: "https://www.inecnigeria.org/feed/",
  },
  {
    id: "gov-nimc",
    name: "NIMC Nigeria",
    channel: "NIMC",
    sector: "GOV",
    method: "RSS_PARSER",
    url: "https://nimc.gov.ng/feed/",
  },
  {
    id: "gov-nema",
    name: "NEMA Nigeria",
    channel: "NEMA Emergency",
    sector: "GOV",
    method: "RSS_PARSER",
    url: "https://nema.gov.ng/feed/",
  },
  {
    id: "gov-ng-index",
    name: "Official .gov.ng Portals",
    channel: "FG & State .gov.ng",
    sector: "GOV",
    method: "SITE_INDEX",
    url: "https://news.google.com/rss/search?q=site:gov.ng+when:14d&hl=en-NG&gl=NG&ceid=NG:en",
  },
  {
    id: "gov-agencies-index",
    name: "CBN / FIRS / NNPC / SEC / NCC",
    channel: "Federal Agencies",
    sector: "GOV",
    method: "SITE_INDEX",
    url: "https://news.google.com/rss/search?q=(CBN+OR+FIRS+OR+NNPC+OR+NCC+OR+NEMA+OR+NCDC+OR+NIMC)+Nigeria+when:7d&hl=en-NG&gl=NG&ceid=NG:en",
  },

  // ── NIGERIAN & INTERNATIONAL NGOs ──
  {
    id: "ngo-budgit",
    name: "BudgIT Nigeria",
    channel: "BudgIT",
    sector: "NGO",
    method: "RSS_PARSER",
    url: "https://yourbudgit.com/feed/",
  },
  {
    id: "ngo-tracka",
    name: "Tracka Nigeria (BudgIT)",
    channel: "Tracka Projects",
    sector: "NGO",
    method: "RSS_PARSER",
    url: "https://tracka.ng/feed/",
  },
  {
    id: "ngo-dataphyte",
    name: "Dataphyte Open Data",
    channel: "Dataphyte",
    sector: "PRIVATE",
    method: "RSS_PARSER",
    url: "https://www.dataphyte.com/feed/",
  },
  {
    id: "gov-nbs",
    name: "National Bureau of Statistics (NBS)",
    channel: "NBS Statistics",
    sector: "GOV",
    method: "SITE_INDEX",
    url: "https://news.google.com/rss/search?q=site:nigerianstat.gov.ng+OR+%22National+Bureau+of+Statistics%22+Nigeria+when:14d&hl=en-NG&gl=NG&ceid=NG:en",
  },
  {
    id: "ngo-reliefweb-ng",
    name: "UN OCHA ReliefWeb Nigeria",
    channel: "ReliefWeb UN",
    sector: "NGO",
    method: "RSS_PARSER",
    url: "https://reliefweb.int/updates/rss.xml?search=primary_country.iso3%3ANGA",
  },
  {
    id: "priv-nairametrics",
    name: "Nairametrics Market Data",
    channel: "Nairametrics",
    sector: "PRIVATE",
    method: "RSS_PARSER",
    url: "https://nairametrics.com/feed/",
  },
  {
    id: "ngo-serap",
    name: "SERAP Nigeria",
    channel: "SERAP",
    sector: "NGO",
    method: "RSS_PARSER",
    url: "https://serapnigeria.org/feed/",
  },
  {
    id: "ngo-yiaga",
    name: "Yiaga Africa",
    channel: "Yiaga Africa",
    sector: "NGO",
    method: "RSS_PARSER",
    url: "https://yiaga.org/feed/",
  },
  {
    id: "ngo-unicef-ng",
    name: "UNICEF Nigeria",
    channel: "UNICEF Nigeria",
    sector: "NGO",
    method: "HTML_CHEERIO",
    url: "https://www.unicef.org/nigeria/press-releases",
    baseOrigin: "https://www.unicef.org",
    selectors: [".list-item a", "h3 a", "article a", ".card a"],
  },
  {
    id: "ngo-index",
    name: "Nigerian Civil Society & NGOs",
    channel: "NGO & Civic",
    sector: "NGO",
    method: "SITE_INDEX",
    url: "https://news.google.com/rss/search?q=(BudgIT+OR+SERAP+OR+UNICEF+Nigeria+OR+ActionAid+Nigeria+OR+Red+Cross+Nigeria+OR+Yiaga)+when:14d&hl=en-NG&gl=NG&ceid=NG:en",
  },

  // ── PRIVATE SECTOR, BANKS, TELECOMS, ENERGY & TECH ──
  {
    id: "priv-nairametrics",
    name: "Nairametrics",
    channel: "Private Markets",
    sector: "PRIVATE",
    method: "RSS_PARSER",
    url: "https://nairametrics.com/feed/",
  },
  {
    id: "priv-businessday",
    name: "BusinessDay Nigeria",
    channel: "Corporate & NGX",
    sector: "PRIVATE",
    method: "RSS_PARSER",
    url: "https://businessday.ng/feed/",
  },
  {
    id: "priv-techcabal",
    name: "TechCabal",
    channel: "Startups & Fintech",
    sector: "PRIVATE",
    method: "RSS_PARSER",
    url: "https://techcabal.com/feed/",
  },
  {
    id: "priv-ngx",
    name: "NGX / Banks / Telecoms / Dangote",
    channel: "Private Sector",
    sector: "PRIVATE",
    method: "SITE_INDEX",
    url: "https://news.google.com/rss/search?q=(NGX+OR+Dangote+OR+MTN+Nigeria+OR+Access+Bank+OR+GTCO+OR+Zenith+Bank+OR+Paystack+OR+Flutterwave)+when:7d&hl=en-NG&gl=NG&ceid=NG:en",
  },
];

const sectorCache = createBoundedCache<{ items: SectorFeedItem[] }>(120, 180_000);

export function invalidateSectorCache(): void {
  sectorCache.clear();
}

function resolveUrl(href: string, baseOrigin?: string): string {
  if (!href) return "";
  if (href.startsWith("http://") || href.startsWith("https://")) return href;
  if (baseOrigin && href.startsWith("/")) return `${baseOrigin}${href}`;
  if (baseOrigin) return `${baseOrigin}/${href.replace(/^\.?\//, "")}`;
  return "";
}

function extractImageFromRssItem(item: Record<string, unknown>): string | undefined {
  const enc = item.enclosure as { url?: string } | undefined;
  if (enc?.url && enc.url.startsWith("http")) return enc.url;
  const mc = item.mediaContent as Array<{ $?: { url?: string } }> | undefined;
  if (mc?.[0]?.$?.url && mc[0].$.url.startsWith("http")) return mc[0].$.url;
  const mt = item.mediaThumbnail as Array<{ $?: { url?: string } }> | undefined;
  if (mt?.[0]?.$?.url && mt[0].$.url.startsWith("http")) return mt[0].$.url;
  const html = String(item["content:encoded"] || item.content || "");
  const imgMatch = html.match(/<img[^>]+src=["'](https?:\/\/[^"']+)["']/i);
  return imgMatch?.[1];
}

async function fetchRssSource(src: SectorSourceDef, stateScope: string): Promise<SectorFeedItem[]> {
  try {
    const feed = await rssParser.parseURL(src.url);
    const out: SectorFeedItem[] = [];
    for (const [idx, raw] of (feed.items || []).slice(0, 8).entries()) {
      const rec = raw as unknown as Record<string, unknown>;
      const rawTitle = cleanRssText(String(raw.title || ""));
      const link = String(raw.link || "").trim();
      if (!rawTitle || !link.startsWith("http")) continue;
      const cleanTitle =
        src.method === "SITE_INDEX" ? rawTitle.replace(/\s+-\s+[^-]+$/, "").trim() : rawTitle;
      const rawSummary = cleanRssText(
        String(raw.contentSnippet || raw.content || `${src.name} verified update.`)
      ).slice(0, 220);
      const check = confirmForSection("NEWS", {
        title: cleanTitle,
        summary: rawSummary || `${src.name} update.`,
        url: link,
        source: src.name,
      });
      if (!check.ok) continue;

      const pubSource =
        src.method === "SITE_INDEX" && rawTitle.includes(" - ")
          ? rawTitle.split(" - ").pop()?.trim() || src.name
          : src.name;

      out.push({
        id: `${src.id}-${idx}-${Buffer.from(link).toString("base64").slice(0, 10)}`,
        title: check.title,
        summary: check.summary,
        url: link,
        source: pubSource,
        sector: src.sector,
        channel: src.channel,
        stateScope,
        publishedAt: raw.isoDate || (raw.pubDate ? new Date(raw.pubDate).toISOString() : new Date().toISOString()),
        imageUrl: extractImageFromRssItem(rec),
        verifiedOrigin: link.includes(".gov.ng") || src.method !== "SITE_INDEX",
        connectorMethod: src.method,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchCheerioPortal(src: SectorSourceDef, stateScope: string): Promise<SectorFeedItem[]> {
  try {
    const html = await resilientFetchText(
      src.url,
      {
        headers: {
          "User-Agent": "NaijaPulseOS-CivicAggregator/2.0",
          Accept: "text/html,application/xhtml+xml",
        },
        cache: "no-store",
      },
      4500,
      1
    );
    const $ = cheerio.load(html);
    const out: SectorFeedItem[] = [];
    const seen = new Set<string>();

    const selectors = src.selectors || ["article a", "h2 a", "h3 a"];
    for (const sel of selectors) {
      $(sel).each((idx, el) => {
        if (out.length >= 6) return false;
        const text = cleanRssText($(el).text() || "");
        const href = resolveUrl($(el).attr("href") || "", src.baseOrigin);
        if (!text || text.length < 18 || !href.startsWith("http")) return;
        const key = text.toLowerCase().slice(0, 48);
        if (seen.has(key)) return;
        seen.add(key);

        const check = confirmForSection("NEWS", {
          title: text,
          summary: `Direct portal update from ${src.name}.`,
          url: href,
          source: src.name,
        });
        if (!check.ok) return;

        out.push({
          id: `${src.id}-html-${idx}-${out.length}`,
          title: check.title,
          summary: check.summary,
          url: href,
          source: src.name,
          sector: src.sector,
          channel: src.channel,
          stateScope,
          publishedAt: new Date().toISOString(),
          verifiedOrigin: true,
          connectorMethod: "HTML_CHEERIO",
        });
      });
      if (out.length >= 4) break;
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchReliefWebNga(): Promise<SectorFeedItem[]> {
  try {
    const res = await fetch(
      "https://api.reliefweb.int/v1/reports?appname=naijapulse&filter[field]=country.iso3&filter[value]=NGA&limit=8&preset=latest&fields[include][]=title&fields[include][]=url&fields[include][]=date.created&fields[include][]=source.name",
      { signal: AbortSignal.timeout(4500), cache: "no-store" }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      data?: Array<{
        id?: string;
        fields?: {
          title?: string;
          url?: string;
          date?: { created?: string };
          source?: Array<{ name?: string }>;
        };
      }>;
    };
    const out: SectorFeedItem[] = [];
    for (const r of json.data || []) {
      const title = cleanRssText(r.fields?.title || "");
      const url = (r.fields?.url || "").trim();
      if (!title || !url.startsWith("http")) continue;
      const pub = r.fields?.source?.[0]?.name || "ReliefWeb / UN";
      out.push({
        id: `ngo-rw-${r.id || out.length}`,
        title,
        summary: `${pub} humanitarian & NGO field update for Nigeria.`,
        url,
        source: pub,
        sector: "NGO",
        channel: "ReliefWeb / UN",
        stateScope: "Nigeria",
        publishedAt: r.fields?.date?.created || new Date().toISOString(),
        verifiedOrigin: true,
        connectorMethod: "OPEN_API",
      });
    }
    return out;
  } catch {
    return [];
  }
}

export async function fetchNigeriaSectorFeeds(opts?: {
  sector?: SectorKind | "ALL";
  state?: string;
  query?: string;
  refresh?: boolean;
}): Promise<{
  items: SectorFeedItem[];
  counts: Record<SectorKind, number>;
  channelsConnected: number;
  generatedAt: string;
}> {
  const sector = opts?.sector || "ALL";
  const state = (opts?.state || "Nigeria").replace(/\s+state$/i, "").trim();
  const query = (opts?.query || "").trim();
  const cacheKey = `${sector}:${state}:${query.toLowerCase()}`;

  if (!opts?.refresh) {
    const hit = sectorCache.get(cacheKey);
    if (hit) {
      const counts: Record<SectorKind, number> = {
        GOV: hit.items.filter((i) => i.sector === "GOV").length,
        NGO: hit.items.filter((i) => i.sector === "NGO").length,
        PRIVATE: hit.items.filter((i) => i.sector === "PRIVATE").length,
      };
      return {
        items: hit.items,
        counts,
        channelsConnected: SECTOR_SOURCES.length + 2,
        generatedAt: new Date().toISOString(),
      };
    }
  }

  const limit = pLimit(6);
  const selectedSources = SECTOR_SOURCES.filter((s) => sector === "ALL" || s.sector === sector);

  const dynamicSources: SectorSourceDef[] = [];
  if (state && state.toLowerCase() !== "nigeria") {
    if (sector === "ALL" || sector === "GOV") {
      dynamicSources.push({
        id: `gov-state-${state.toLowerCase().replace(/\s+/g, "-")}`,
        name: `${state} State Government`,
        channel: `${state} State Gov`,
        sector: "GOV",
        method: "SITE_INDEX",
        url: `https://news.google.com/rss/search?q=${encodeURIComponent(`"${state} State" (government OR governor OR ministry OR "press release") when:14d`)}&hl=en-NG&gl=NG&ceid=NG:en`,
      });
    }
    if (sector === "ALL" || sector === "NGO") {
      dynamicSources.push({
        id: `ngo-state-${state.toLowerCase().replace(/\s+/g, "-")}`,
        name: `${state} NGOs & Humanitarian`,
        channel: `${state} NGOs`,
        sector: "NGO",
        method: "SITE_INDEX",
        url: `https://news.google.com/rss/search?q=${encodeURIComponent(`"${state}" (NGO OR UNICEF OR humanitarian OR foundation OR outreach) Nigeria when:21d`)}&hl=en-NG&gl=NG&ceid=NG:en`,
      });
    }
    if (sector === "ALL" || sector === "PRIVATE") {
      dynamicSources.push({
        id: `priv-state-${state.toLowerCase().replace(/\s+/g, "-")}`,
        name: `${state} Private & Commerce`,
        channel: `${state} Private Sector`,
        sector: "PRIVATE",
        method: "SITE_INDEX",
        url: `https://news.google.com/rss/search?q=${encodeURIComponent(`"${state}" (business OR bank OR factory OR investment OR tech) Nigeria when:14d`)}&hl=en-NG&gl=NG&ceid=NG:en`,
      });
    }
  }

  if (query) {
    dynamicSources.push({
      id: `sector-query-${Date.now()}`,
      name: `Official Search: ${query}`,
      channel: "Verified Search",
      sector: sector === "ALL" ? "GOV" : sector,
      method: "SITE_INDEX",
      url: `https://news.google.com/rss/search?q=${encodeURIComponent(`${query} ${state !== "Nigeria" ? state : ""} Nigeria (gov.ng OR NGO OR corporate OR CBN OR UNICEF) when:30d`)}&hl=en-NG&gl=NG&ceid=NG:en`,
    });
  }

  const allSources = [...dynamicSources, ...selectedSources];

  const tasks: Promise<SectorFeedItem[]>[] = allSources.map((src) =>
    limit(() =>
      src.method === "HTML_CHEERIO"
        ? fetchCheerioPortal(src, state)
        : fetchRssSource(src, state)
    )
  );

  if (sector === "ALL" || sector === "NGO") {
    tasks.push(limit(() => fetchReliefWebNga()));
  }

  const results = await Promise.allSettled(tasks);
  const combined: SectorFeedItem[] = [];
  const seen = new Set<string>();

  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    for (const item of r.value) {
      const key = item.title.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 44);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      combined.push(item);
    }
  }

  combined.sort((a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime());
  const finalItems = combined.slice(0, 60);

  sectorCache.set(cacheKey, {
    items: finalItems,
  });

  const counts: Record<SectorKind, number> = {
    GOV: finalItems.filter((i) => i.sector === "GOV").length,
    NGO: finalItems.filter((i) => i.sector === "NGO").length,
    PRIVATE: finalItems.filter((i) => i.sector === "PRIVATE").length,
  };

  return {
    items: finalItems,
    counts,
    channelsConnected: allSources.length + (sector === "ALL" || sector === "NGO" ? 1 : 0),
    generatedAt: new Date().toISOString(),
  };
}
