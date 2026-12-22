import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface FeedItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
  tag: string;
}

async function fetchRss(query: string, tag: string, limit = 6): Promise<FeedItem[]> {
  try {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-NG&gl=NG&ceid=NG:en`;
    const res = await fetch(url, {
      headers: { "User-Agent": "NaijaPulseOS/1.0" },
      signal: AbortSignal.timeout(5500),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
    const out: FeedItem[] = [];
    for (const item of items.slice(0, limit)) {
      const title = (
        item.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1] ||
        item.match(/<title>([\s\S]*?)<\/title>/)?.[1] ||
        ""
      ).trim();
      const link = (item.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "").trim();
      const pubDate = (item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || "").trim();
      const source = (item.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || tag).trim();
      if (title) out.push({ title, link, pubDate, source, tag });
    }
    return out;
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  const state = req.nextUrl.searchParams.get("state") || "Lagos";
  const city = req.nextUrl.searchParams.get("city") || state;

  const ndKey = process.env.NEWSDATA_API_KEY;
  const [gridFuel, portsTransit, marketPrices, gdeltRes, nasaRes, ndRes] = await Promise.allSettled([
    fetchRss(`(${city} OR ${state} OR Nigeria) ("national grid" OR TCN OR electricity OR "fuel price" OR PMS)`, "GRID & FUEL", 6),
    fetchRss(`(${city} OR ${state} OR Nigeria) (Apapa OR Onne OR airport OR flight OR FRSC OR traffic)`, "PORTS & TRANSIT", 6),
    fetchRss(`(${state} OR Nigeria) ("food prices" OR market OR rice OR garri OR inflation OR NBS)`, "MARKET", 6),
    fetch(
      `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(`Nigeria OR ${city}`)}&mode=ArtList&maxrecords=6&format=json`,
      { signal: AbortSignal.timeout(3500), cache: "no-store" }
    ).then((r) => (r.ok ? r.json() : null)),
    fetch("https://eonet.gsfc.nasa.gov/api/v3/events?status=open&limit=6", {
      signal: AbortSignal.timeout(3500),
      cache: "no-store",
    }).then((r) => (r.ok ? r.json() : null)),
    ndKey
      ? fetch(
          `https://newsdata.io/api/1/latest?apikey=${ndKey}&country=ng&language=en`,
          { signal: AbortSignal.timeout(4500), cache: "no-store" }
        ).then((r) => (r.ok ? r.json() : null))
      : Promise.resolve(null),
  ]);

  const gdelt: FeedItem[] = [];
  if (gdeltRes.status === "fulfilled" && gdeltRes.value?.articles) {
    for (const a of gdeltRes.value.articles as Array<{
      title?: string;
      url?: string;
      seendate?: string;
      domain?: string;
    }>) {
      if (!a.title) continue;
      gdelt.push({
        title: a.title,
        link: a.url || "",
        pubDate: a.seendate ? a.seendate.slice(0, 10) : "LIVE",
        source: a.domain || "GDELT",
        tag: "GDELT",
      });
    }
  }

  const nasa: FeedItem[] = [];
  if (nasaRes.status === "fulfilled" && nasaRes.value?.events) {
    for (const ev of nasaRes.value.events as Array<{
      title?: string;
      link?: string;
      categories?: Array<{ title?: string }>;
      geometry?: Array<{ date?: string }>;
    }>) {
      if (!ev.title) continue;
      nasa.push({
        title: ev.title,
        link: ev.link || "https://eonet.gsfc.nasa.gov",
        pubDate: ev.geometry?.[0]?.date?.slice(0, 10) || "OPEN",
        source: ev.categories?.[0]?.title || "NASA EONET",
        tag: "NASA",
      });
    }
  }

  const newsDataItems: FeedItem[] = [];
  if (ndRes.status === "fulfilled" && Array.isArray(ndRes.value?.results)) {
    for (const r of (ndRes.value.results as Array<{
      title?: string;
      link?: string;
      pubDate?: string;
      source_name?: string;
    }>).slice(0, 6)) {
      if (!r.title || !r.link) continue;
      newsDataItems.push({
        title: r.title,
        link: r.link,
        pubDate: r.pubDate ? r.pubDate.slice(0, 16) : "LIVE",
        source: r.source_name || "NewsData NG",
        tag: "NEWSDATA",
      });
    }
  }

  return NextResponse.json(
    {
      gridFuel: gridFuel.status === "fulfilled" ? gridFuel.value : [],
      portsTransit: portsTransit.status === "fulfilled" ? portsTransit.value : [],
      marketPrices: marketPrices.status === "fulfilled" ? marketPrices.value : [],
      gdeltFires: [...newsDataItems, ...gdelt, ...nasa].slice(0, 10),
    },
    { headers: { "Cache-Control": "public, s-maxage=180, stale-while-revalidate=300" } }
  );
}
