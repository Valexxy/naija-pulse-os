import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const state = req.nextUrl.searchParams.get("state") || "Lagos";
  const city = req.nextUrl.searchParams.get("city") || state;

  const query = `(${city} OR ${state} OR Nigeria) (jobs OR recruitment OR scholarship OR grant OR NYSC OR "remote work")`;
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-NG&gl=NG&ceid=NG:en`;

  const items: Array<{ title: string; link: string; pubDate: string; source: string }> = [];
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "NaijaPulseOS/1.0" },
      signal: AbortSignal.timeout(6000),
      cache: "no-store",
    });
    if (res.ok) {
      const xml = await res.text();
      const matches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
      for (const item of matches.slice(0, 8)) {
        const title = (
          item.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1] ||
          item.match(/<title>([\s\S]*?)<\/title>/)?.[1] ||
          ""
        ).trim();
        const link = (item.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "").trim();
        const pubDate = (item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || "").trim();
        const source = (item.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || "Nigeria Opportunities").trim();
        if (title) items.push({ title, link, pubDate, source });
      }
    }
  } catch {}

  return NextResponse.json(
    { items },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
  );
}
