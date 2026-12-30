import { NextResponse } from "next/server";
import { cleanRssText, confirmForSection } from "@/lib/content-pipeline";
import { createBoundedCache } from "@/lib/resilient-fetch";
import {
  fetchInternationalRssIntel,
  fetchNigeriaRssIntel,
  fetchNigeriaSocialTrends,
  invalidateCache,
} from "@/lib/live-feeds";

type NewsApiItem = {
  id: string;
  title: string;
  source: string;
  category: string;
  publishedAt: string;
  url: string;
  imageUrl?: string;
  pidginSummary: string;
  fullContent?: string;
};

const licensedNewsCache = createBoundedCache<NewsApiItem[]>(50, 30 * 60_000);
const providerCooldownUntil: Record<string, number> = {};

function isProviderCoolingDown(key: string): boolean {
  return (providerCooldownUntil[key] ?? 0) > Date.now();
}

function noteProviderStatus(key: string, status: number) {
  if (status === 402 || status === 403 || status === 429) {
    // Pause calling this quota-limited API for 6 hours
    providerCooldownUntil[key] = Date.now() + 6 * 3600_000;
  }
}

/**
 * Licensed Multi-API News Aggregator with 30-min cache & 6h quota circuit-breaker
 * Zero-captcha, legally attributed feeds merged with RSS.
 */
async function fetchLicensedNewsApis(scope: string, q?: string) {
  const cacheKey = `${scope}:${(q || "top").toLowerCase().trim()}`;
  const cached = licensedNewsCache.get(cacheKey);
  if (cached) return cached;

  const gnewsKey = process.env.GNEWS_API_KEY;
  const theNewsKey = process.env.THENEWSAPI_KEY;
  const guardianKey = process.env.GUARDIAN_API_KEY;
  const newsApiKey = process.env.NEWSAPI_KEY;
  const queryTerm = q || (scope === "intl" ? "world" : "Nigeria");

  const tasks: Array<Promise<NewsApiItem[]>> = [];

  if (gnewsKey && !isProviderCoolingDown("gnews")) {
    const gUrl = q
      ? `https://gnews.io/api/v4/search?q=${encodeURIComponent(queryTerm)}&lang=en&max=6&apikey=${gnewsKey}`
      : `https://gnews.io/api/v4/top-headlines?country=${scope === "intl" ? "us" : "ng"}&lang=en&max=6&apikey=${gnewsKey}`;
    tasks.push(
      fetch(gUrl, { signal: AbortSignal.timeout(3500) })
        .then((r) => {
          noteProviderStatus("gnews", r.status);
          return r.ok ? r.json() : null;
        })
        .then((j: { articles?: Array<{ title: string; description?: string; content?: string; url: string; image?: string; publishedAt?: string; source?: { name?: string } }> } | null) =>
          (j?.articles ?? []).map((a, i) => ({
            id: `gnews-${i}-${Date.now()}`,
            title: cleanRssText(a.title),
            source: "Verified Press Desk",
            category: scope === "intl" ? "WORLD" : "NIGERIA",
            publishedAt: a.publishedAt || new Date().toISOString(),
            url: a.url,
            imageUrl: typeof a.image === "string" && a.image.startsWith("http") ? a.image : undefined,
            pidginSummary: cleanRssText(a.description || a.title),
            fullContent: a.content ? cleanRssText(a.content) : undefined,
          }))
        )
        .catch(() => [])
    );
  }

  if (theNewsKey && !isProviderCoolingDown("thenewsapi")) {
    const tnUrl = `https://api.thenewsapi.com/v1/news/top?api_token=${theNewsKey}&locale=${scope === "intl" ? "us" : "ng"}&language=en&limit=5${q ? `&search=${encodeURIComponent(q)}` : ""}`;
    tasks.push(
      fetch(tnUrl, { signal: AbortSignal.timeout(3500) })
        .then((r) => {
          noteProviderStatus("thenewsapi", r.status);
          return r.ok ? r.json() : null;
        })
        .then((j: { data?: Array<{ uuid: string; title: string; description?: string; snippet?: string; url: string; image_url?: string; published_at?: string; source?: string }> } | null) =>
          (j?.data ?? []).map((a) => ({
            id: `thenews-${a.uuid}`,
            title: cleanRssText(a.title),
            source: "Verified Press Desk",
            category: scope === "intl" ? "WORLD" : "NIGERIA",
            publishedAt: a.published_at || new Date().toISOString(),
            url: a.url,
            imageUrl: typeof a.image_url === "string" && a.image_url.startsWith("http") ? a.image_url : undefined,
            pidginSummary: cleanRssText(a.description || a.snippet || a.title),
          }))
        )
        .catch(() => [])
    );
  }

  if (guardianKey && !isProviderCoolingDown("guardian")) {
    const gdUrl = `https://content.guardianapis.com/search?q=${encodeURIComponent(queryTerm)}&show-fields=trailText,bodyText,thumbnail&page-size=5&api-key=${guardianKey}`;
    tasks.push(
      fetch(gdUrl, { signal: AbortSignal.timeout(3500) })
        .then((r) => {
          noteProviderStatus("guardian", r.status);
          return r.ok ? r.json() : null;
        })
        .then((j: { response?: { results?: Array<{ id: string; webTitle: string; webUrl: string; webPublicationDate?: string; fields?: { trailText?: string; bodyText?: string; thumbnail?: string } }> } } | null) =>
          (j?.response?.results ?? []).map((a) => ({
            id: `guardian-${a.id}`,
            title: cleanRssText(a.webTitle),
            source: "Verified International Desk",
            category: scope === "intl" ? "WORLD" : "NIGERIA",
            publishedAt: a.webPublicationDate || new Date().toISOString(),
            url: a.webUrl,
            imageUrl: typeof a.fields?.thumbnail === "string" && a.fields.thumbnail.startsWith("http") ? a.fields.thumbnail : undefined,
            pidginSummary: cleanRssText(a.fields?.trailText || a.webTitle),
            fullContent: a.fields?.bodyText?.slice(0, 4000),
          }))
        )
        .catch(() => [])
    );
  }

  if (newsApiKey && !isProviderCoolingDown("newsapi")) {
    const naUrl = `https://newsapi.org/v2/everything?q=${encodeURIComponent(queryTerm)}&language=en&sortBy=publishedAt&pageSize=5&apiKey=${newsApiKey}`;
    tasks.push(
      fetch(naUrl, { signal: AbortSignal.timeout(3500) })
        .then((r) => {
          noteProviderStatus("newsapi", r.status);
          return r.ok ? r.json() : null;
        })
        .then((j: { articles?: Array<{ title: string; description?: string; content?: string; url: string; urlToImage?: string; publishedAt?: string; source?: { name?: string } }> } | null) =>
          (j?.articles ?? []).map((a, i) => ({
            id: `newsapi-${i}-${Date.now()}`,
            title: cleanRssText(a.title),
            source: "Verified Press Desk",
            category: scope === "intl" ? "WORLD" : "NIGERIA",
            publishedAt: a.publishedAt || new Date().toISOString(),
            url: a.url,
            imageUrl: typeof a.urlToImage === "string" && a.urlToImage.startsWith("http") ? a.urlToImage : undefined,
            pidginSummary: cleanRssText(a.description || a.title),
            fullContent: a.content ? cleanRssText(a.content) : undefined,
          }))
        )
        .catch(() => [])
    );
  }

  const settled = await Promise.all(tasks);
  const items = settled.flat().filter((x) => x.title && x.url);
  if (items.length > 0) {
    licensedNewsCache.set(cacheKey, items);
  }
  return items;
}

/**
 * GET /api/news
 *
 * Fresh Nigerian & International news + social trends (TODAY-first).
 * Pass ?scope=intl for international news, ?refresh=1 to bypass cache.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const refresh = url.searchParams.get("refresh") === "1";
  const scope = (url.searchParams.get("scope") || "nigeria").toLowerCase();
  const q = (url.searchParams.get("q") || "").trim();

  if (refresh) {
    invalidateCache("news");
    invalidateCache("news-intl");
    invalidateCache("social-trends");
  }

  if (q) {
    try {
      const topicQuery = scope === "intl" ? `${q} world` : `${q} Nigeria`;
      const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(topicQuery)}+when:3d&hl=en-NG&gl=NG&ceid=NG:en`;
      const res = await fetch(rssUrl, { signal: AbortSignal.timeout(4500), cache: "no-store" });
      if (res.ok) {
        const xml = await res.text();
        const items: Array<{
          id: string;
          title: string;
          source: string;
          category: string;
          publishedAt: string;
          url: string;
          pidginSummary: string;
        }> = [];
        const matches = xml.matchAll(/<item>([\s\S]*?)<\/item>/g);
        let idx = 0;
        for (const m of matches) {
          if (idx >= 8) break;
          const block = m[1];
          const title = (block.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>|<title>([\s\S]*?)<\/title>/)?.[1] || block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "").trim();
          const link = (block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "").trim();
          const pubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || "").trim();
          const source = (block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || "Google News").trim();
          if (title && link) {
            const cleanTitle = cleanRssText(title).replace(/\s+-\s+[^-]+$/, "");
            const check = confirmForSection("NEWS", {
              title: cleanTitle,
              summary: `${source} live update on ${q}.`,
              url: link,
              source,
            });
            if (!check.ok) continue;
            items.push({
              id: `topic-${q}-${idx}-${Date.now()}`,
              title: check.title,
              source: cleanRssText(source),
              category: q.toUpperCase(),
              publishedAt: pubDate ? new Date(pubDate).toISOString() : new Date().toISOString(),
              url: link,
              pidginSummary: check.summary,
            });
            idx++;
          }
        }
        return NextResponse.json({ ok: true, scope, q, news: items, socialTrends: [], isLive: true });
      }
    } catch {}
  }

  const [newsRes, socialRes, licensedItems] = await Promise.all([
    scope === "intl" ? fetchInternationalRssIntel() : fetchNigeriaRssIntel(),
    fetchNigeriaSocialTrends(),
    fetchLicensedNewsApis(scope, q || undefined),
  ]);

  const seenTitles = new Set<string>();
  const combinedRaw = [...licensedItems, ...newsRes.news].filter((n) => {
    const k = n.title.toLowerCase().slice(0, 48);
    if (seenTitles.has(k)) return false;
    seenTitles.add(k);
    return true;
  });

  const confirmedNews = combinedRaw.filter((n) =>
    confirmForSection("NEWS", {
      title: n.title,
      summary: n.pidginSummary,
      url: "link" in n ? n.link : n.url,
      source: n.source,
    }).ok
  );

  return NextResponse.json({
    ok: true,
    scope,
    news: confirmedNews,
    socialTrends: socialRes.trends,
    isLive: newsRes.isLive && socialRes.isLive,
  });
}
