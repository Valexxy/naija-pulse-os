import { NextRequest, NextResponse } from "next/server";
import { createBoundedCache, resilientFetchText } from "@/lib/resilient-fetch";
import { getFestivalsForState } from "@/lib/nigeria-festivals";

const festCache = createBoundedCache<Record<string, unknown>>(60, 1800_000);

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const state = (searchParams.get("state") || "Nigeria").replace(/\s+state$/i, "").trim();
  const lga = (searchParams.get("lga") || state).trim();

  const cacheKey = `${state.toLowerCase()}:${lga.toLowerCase()}`;
  const hit = festCache.get(cacheKey);
  if (hit) return NextResponse.json(hit);

  const staticList = getFestivalsForState(state);

  // Live Google News RSS for upcoming festivals, palace assemblies & rural gatherings in this state
  let liveNews: Array<{ title: string; link: string; source: string; pubDate: string }> = [];
  try {
    const q = `${state} festival OR ofala OR durbar OR "new yam" OR carnival OR "town hall" Nigeria`;
    const xml = await resilientFetchText(
      `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=en-NG&gl=NG&ceid=NG:en`,
      undefined,
      3500,
      1
    );
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, 4);
    liveNews = items
      .map((m) => {
        const block = m[1];
        const title = block.match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i)?.[1]?.replace(/<[^>]+>/g, "").trim() || "";
        const link = block.match(/<link>([\s\S]*?)<\/link>/i)?.[1]?.trim() || "";
        const pubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1]?.trim() || "";
        const source = block.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1]?.replace(/<[^>]+>/g, "").trim() || "Culture Desk";
        return { title, link, source, pubDate: pubDate.slice(0, 16) };
      })
      .filter((x) => x.title.length > 10 && x.link);
  } catch {}

  const payload = {
    state,
    lga,
    festivals: staticList,
    liveUpdates: liveNews,
    ruralCivicChannels: [
      {
        title: `${lga} Village Square & Age-Grade Meetings`,
        note: "Community road, borehole, market-day & peace resolutions",
      },
      {
        title: `${state} Traditional Palaces & Council of Elders`,
        note: "Customary law, festival calendar dates & royal proclamations",
      },
    ],
    updatedAt: new Date().toISOString(),
  };
  festCache.set(cacheKey, payload);
  return NextResponse.json(payload);
}
