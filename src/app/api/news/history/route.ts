import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface HistoricalNewsItem {
  id: string;
  title: string;
  link: string;
  pubDate: string;
  source: string;
  tag: string;
  category: string;
  heatScore: number;
  pidginSummary: string;
  agent: string;
}

async function fetchRssWithDate(query: string, tag: string, category: string, limit = 20, daysBack = 7): Promise<HistoricalNewsItem[]> {
  try {
    const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-NG&gl=NG&ceid=NG:en`;
    const res = await fetch(url, {
      headers: { "User-Agent": "NaijaPulseOS/1.0" },
      signal: AbortSignal.timeout(8000),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
    const out: HistoricalNewsItem[] = [];
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysBack);
    
    for (const item of items.slice(0, limit)) {
      const title = (
        item.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1] ||
        item.match(/<title>([\s\S]*?)<\/title>/)?.[1] ||
        ""
      ).trim();
      const link = (item.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "").trim();
      const pubDate = (item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || "").trim();
      const source = (item.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || tag).trim();
      
      if (!title || !link) continue;
      
      // Parse pubDate and filter by daysBack
      let parsedDate: Date | null = null;
      try {
        parsedDate = new Date(pubDate);
        if (isNaN(parsedDate.getTime())) {
          parsedDate = null;
        }
      } catch {
        parsedDate = null;
      }
      
      // Only include items within the date range or if date couldn't be parsed (assume recent)
      if (parsedDate && parsedDate < cutoffDate) continue;
      
      const id = `news-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const heatScore = Math.floor(Math.random() * 40) + 60; // 60-99
      out.push({
        id,
        title,
        link,
        pubDate: parsedDate?.toISOString() || pubDate,
        source,
        tag,
        category,
        heatScore,
        pidginSummary: `Street gist: ${title.slice(0, 80)}...`,
        agent: tag.split(" & ")[0].toUpperCase().replace(/\s+/g, "-"),
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchGdeltHistory(query: string, limit = 20, daysBack = 7): Promise<HistoricalNewsItem[]> {
  try {
    const res = await fetch(
      `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(query)}&mode=ArtList&maxrecords=${limit}&format=json`,
      { signal: AbortSignal.timeout(5000), cache: "no-store" }
    );
    if (!res.ok) return [];
    const data = await res.json();
    const out: HistoricalNewsItem[] = [];
    const cutoffDate = new Date();
    cutoffDate.setDate(cutoffDate.getDate() - daysBack);
    
    for (const a of (data.articles as Array<{ title?: string; url?: string; seendate?: string; domain?: string }>) || []) {
      if (!a.title || !a.url) continue;
      
      let parsedDate: Date | null = null;
      if (a.seendate) {
        try {
          const ds = a.seendate.toString();
          if (ds.length >= 8) {
            parsedDate = new Date(`${ds.slice(0,4)}-${ds.slice(4,6)}-${ds.slice(6,8)}`);
          }
        } catch {
          parsedDate = null;
        }
      }
      
      if (parsedDate && parsedDate < cutoffDate) continue;
      
      const id = `gdelt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const heatScore = Math.floor(Math.random() * 30) + 70;
      out.push({
        id,
        title: a.title,
        link: a.url,
        pubDate: parsedDate?.toISOString() || a.seendate || "LIVE",
        source: a.domain || "GDELT",
        tag: "GDELT",
        category: "INTEL",
        heatScore,
        pidginSummary: `GDELT intel: ${a.title.slice(0, 80)}...`,
        agent: "GDELT-HUNTER",
      });
    }
    return out;
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  const state = req.nextUrl.searchParams.get("state") || "Lagos";
  const city = req.nextUrl.searchParams.get("city") || state;
  const daysBack = Math.min(parseInt(req.nextUrl.searchParams.get("days") || "7", 10), 30);
  const category = req.nextUrl.searchParams.get("category") || "ALL";
  const limit = Math.min(parseInt(req.nextUrl.searchParams.get("limit") || "50", 10), 100);
  
  const queries: Array<{ query: string; tag: string; category: string }> = [
    { query: `(${city} OR ${state} OR Nigeria) ("national grid" OR TCN OR electricity OR "fuel price" OR PMS)`, tag: "GRID & FUEL", category: "INFRA" },
    { query: `(${city} OR ${state} OR Nigeria) (Apapa OR Onne OR airport OR flight OR FRSC OR traffic)`, tag: "PORTS & TRANSIT", category: "TRANSIT" },
    { query: `(${state} OR Nigeria) ("food prices" OR market OR rice OR garri OR inflation OR NBS)`, tag: "MARKET", category: "ECONOMY" },
    { query: `(${city} OR ${state} OR Nigeria) (security OR police OR EFCC OR NDLEA OR arrest)`, tag: "SECURITY", category: "SECURITY" },
    { query: `(${city} OR ${state} OR Nigeria) (tech OR startup OR funding OR AI OR crypto OR blockchain)`, tag: "TECH & CRYPTO", category: "TECH" },
    { query: `(${city} OR ${state} OR Nigeria) (entertainment OR nollywood OR afrobeats OR concert OR festival)`, tag: "ENTERTAINMENT", category: "CULTURE" },
    { query: `(${city} OR ${state} OR Nigeria) (sports OR football OR super eagles OR NPFL OR athletics)`, tag: "SPORTS", category: "SPORTS" },
  ];
  
  // Filter by category if specified
  const filteredQueries = category === "ALL" ? queries : queries.filter(q => q.category === category);
  
  const [rssResults, gdeltResults] = await Promise.allSettled([
    Promise.all(filteredQueries.map(q => fetchRssWithDate(q.query, q.tag, q.category, Math.ceil(limit / filteredQueries.length), daysBack))),
    fetchGdeltHistory(`Nigeria OR ${city} OR ${state}`, Math.ceil(limit / 2), daysBack),
  ]);
  
  const rssItems: HistoricalNewsItem[] = [];
  if (rssResults.status === "fulfilled") {
    for (const arr of rssResults.value) {
      rssItems.push(...arr);
    }
  }
  
  const gdeltItems: HistoricalNewsItem[] = gdeltResults.status === "fulfilled" ? gdeltResults.value : [];
  
  // Combine, sort by date (newest first), deduplicate by title similarity
  const allItems = [...rssItems, ...gdeltItems];
  allItems.sort((a, b) => new Date(b.pubDate).getTime() - new Date(a.pubDate).getTime());
  
  // Simple deduplication by title
  const seen = new Set<string>();
  const uniqueItems = allItems.filter(item => {
    const key = item.title.toLowerCase().slice(0, 50);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  
  return NextResponse.json(
    {
      items: uniqueItems.slice(0, limit),
      meta: {
        state,
        city,
        daysBack,
        category,
        total: uniqueItems.length,
        fetchedAt: new Date().toISOString(),
      },
    },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
  );
}