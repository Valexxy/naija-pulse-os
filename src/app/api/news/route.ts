import { NextResponse } from "next/server";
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

  if (refresh) {
    invalidateCache("news");
    invalidateCache("news-intl");
    invalidateCache("social-trends");
  }

  const [newsRes, socialRes] = await Promise.all([
    scope === "intl" ? fetchInternationalRssIntel() : fetchNigeriaRssIntel(),
    fetchNigeriaSocialTrends(),
  ]);

  return NextResponse.json({
    ok: true,
    scope,
    news: newsRes.news,
    socialTrends: socialRes.trends,
    isLive: newsRes.isLive && socialRes.isLive,
  });
}
