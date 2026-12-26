import { NextResponse } from "next/server";
import { cleanRssText, confirmForSection } from "@/lib/content-pipeline";
import {
  fetchInternationalRssIntel,
  fetchNigeriaRssIntel,
  fetchNigeriaSocialTrends,
  invalidateCache,
} from "@/lib/live-feeds";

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

  const [newsRes, socialRes] = await Promise.all([
    scope === "intl" ? fetchInternationalRssIntel() : fetchNigeriaRssIntel(),
    fetchNigeriaSocialTrends(),
  ]);

  const confirmedNews = newsRes.news.filter((n) =>
    confirmForSection("NEWS", {
      title: n.title,
      summary: n.pidginSummary,
      url: n.link,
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
