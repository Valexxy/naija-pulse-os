import { NextResponse } from "next/server";
import { validatePremiumBatch } from "@/lib/validation-engine";

export const dynamic = "force-dynamic";

export type CinemaCategory = "nigerian" | "hollywood" | "bollywood" | "chinese";

export interface MovieItem {
  id: string;
  title: string;
  category: CinemaCategory;
  genre: string;
  isThriller?: boolean;
  isUpcoming?: boolean;
  cover: string;
  trailerUrl: string;
  youtubeId?: string;
  embedUrl?: string;
  summary: string;
  releaseDate: string;
  url: string;
}

interface DailymotionItem {
  id?: string;
  title?: string;
  thumbnail_480_url?: string;
  description?: string;
  duration?: number;
  created_time?: number;
  url?: string;
}

interface ItunesEntry {
  id?: { attributes?: { "im:id"?: string } };
  "im:name"?: { label?: string };
  "im:image"?: Array<{ label?: string }>;
  summary?: { label?: string };
  category?: { attributes?: { label?: string } };
  "im:releaseDate"?: { label?: string };
  link?: Array<{ attributes?: { rel?: string; type?: string; href?: string } }>;
}

const MIN_RELEASE_DATE = "2025-01-01";
// Unix timestamp for 2025-06-01 to guarantee recent uploads only
const RECENT_CREATED_AFTER = 1748736000;

async function fetchJson(url: string, ms = 5500) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(ms),
    headers: { "User-Agent": "NaijaPulseOS/3.0" },
    cache: "no-store",
  });
  return res.ok ? res.json() : null;
}

async function fetchText(url: string, ms = 5000): Promise<string> {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(ms),
    headers: { "User-Agent": "NaijaPulseOS/3.0" },
    cache: "no-store",
  });
  return res.ok ? res.text() : "";
}

function parseUpcomingNewsRss(
  xml: string,
  category: CinemaCategory,
  label: string,
  limit = 4
): MovieItem[] {
  const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  const out: MovieItem[] = [];
  for (const item of items.slice(0, limit)) {
    const title = (
      item.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1] ||
      item.match(/<title>([\s\S]*?)<\/title>/)?.[1] ||
      ""
    ).trim();
    const link = (item.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "").trim();
    const pubDate = (item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || "").trim().slice(0, 16);
    const source = (item.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || label).trim();
    if (!title || /\b(dw|bbc|channelstv|politics|election|turkish)\b/i.test(title)) continue;
    const cleanTitle =
      source && title.endsWith(` - ${source}`) ? title.slice(0, -(` - ${source}`).length) : title;
    const isThriller = /thriller|trailer|upcoming|teaser|2026|2027|action|horror|suspense/i.test(cleanTitle);
    out.push({
      id: `${category}-news-${out.length}`,
      title: cleanTitle,
      category,
      genre: `${label} · Upcoming`,
      isThriller,
      isUpcoming: true,
      cover: "",
      trailerUrl: "",
      summary: `Upcoming ${label} thriller & cinema buzz via ${source}`,
      releaseDate: pubDate || "2026",
      url: link,
    });
  }
  return out;
}

export async function GET() {
  const dayPage = (new Date().getDate() % 3) + 1;
  const dmFields = "id,title,thumbnail_480_url,description,duration,created_time,url";
  const [
    nollyFullRes,
    nollyThrillerRes,
    hollyItunesRes,
    hollyThrillerRes,
    bollyItunesRes,
    bollyDmRes,
    chineseItunesRes,
    chineseDmRes,
    upcomingNewsRes,
  ] = await Promise.allSettled([
    fetchJson(
      `https://api.dailymotion.com/videos?search=nollywood+2026+full+movie&language=en&longer_than=15&created_after=${RECENT_CREATED_AFTER}&sort=recent&page=${dayPage}&fields=${dmFields}&limit=8`
    ),
    fetchJson(
      `https://api.dailymotion.com/videos?search=nollywood+2026+thriller+trailer&language=en&longer_than=1&created_after=${RECENT_CREATED_AFTER}&sort=recent&page=${dayPage}&fields=${dmFields}&limit=6`
    ),
    fetchJson("https://itunes.apple.com/us/rss/topmovies/limit=12/json"),
    fetchJson(
      `https://api.dailymotion.com/videos?search=hollywood+2026+thriller+upcoming+trailer&language=en&longer_than=1&created_after=${RECENT_CREATED_AFTER}&sort=recent&page=${dayPage}&fields=${dmFields}&limit=8`
    ),
    fetchJson("https://itunes.apple.com/in/rss/topmovies/limit=12/json"),
    fetchJson(
      `https://api.dailymotion.com/videos?search=bollywood+2026+thriller+trailer&longer_than=1&created_after=${RECENT_CREATED_AFTER}&sort=recent&page=${dayPage}&fields=${dmFields}&limit=8`
    ),
    fetchJson("https://itunes.apple.com/hk/rss/topmovies/limit=12/json"),
    fetchJson(
      `https://api.dailymotion.com/videos?search=chinese+2026+action+thriller+movie&longer_than=5&created_after=${RECENT_CREATED_AFTER}&sort=recent&page=${dayPage}&fields=${dmFields}&limit=8`
    ),
    fetchText(
      "https://news.google.com/rss/search?q=(Nollywood+OR+Hollywood+OR+Bollywood+OR+Chinese)+upcoming+thriller+movie+trailer+2026+when:14d&hl=en-NG&gl=NG&ceid=NG:en"
    ),
  ]);

  const seen = new Set<string>();
  const movies: MovieItem[] = [];

  const pushItunes = (feed: unknown, category: CinemaCategory, label: string) => {
    const entries = ((feed as { feed?: { entry?: ItunesEntry[] } })?.feed?.entry ?? []);
    for (const e of entries) {
      const title = (e["im:name"]?.label || "").trim();
      const rel = (e["im:releaseDate"]?.label || "").slice(0, 10);
      if (!title || !rel || rel < MIN_RELEASE_DATE) continue;
      const key = title.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);

      const rawImg = e["im:image"]?.[e["im:image"].length - 1]?.label || "";
      const cover = rawImg.replace(/\/\d+x\d+bb\./, "/600x600bb.");
      const trailerLink = e.link?.find((l) => l.attributes?.type?.includes("video"))?.attributes?.href || "";
      const pageLink = e.link?.find((l) => l.attributes?.rel === "alternate")?.attributes?.href || "";
      const rawGenre = e.category?.attributes?.label || "Cinema";
      const isThriller = /thriller|action|horror|mystery|crime|sci-fi|suspense/i.test(
        `${rawGenre} ${title} ${e.summary?.label || ""}`
      );
      const isUpcoming = rel > new Date().toISOString().slice(0, 10) || rel.startsWith("2026");

      movies.push({
        id: `it-${category}-${e.id?.attributes?.["im:id"] || movies.length}`,
        title,
        category,
        genre: `${label} · ${rawGenre}`,
        isThriller,
        isUpcoming,
        cover,
        trailerUrl: trailerLink,
        summary: (e.summary?.label || "").replace(/\s+/g, " ").trim().slice(0, 160) || `${label} ${rawGenre} (${rel})`,
        releaseDate: rel,
        url: pageLink,
      });
    }
  };

  const pushDailymotion = (
    list: DailymotionItem[] | undefined,
    category: CinemaCategory,
    label: string,
    forceThriller = false
  ) => {
    for (const v of list ?? []) {
      if (!v.id || !v.title) continue;
      const title = v.title.trim();
      const key = title.toLowerCase();
      if (seen.has(v.id) || seen.has(key)) continue;
      if (/\b(documentary|bbc|dw|channelstv|news|interview|turkish|espanol)\b/i.test(title)) continue;
      const dateStr = v.created_time
        ? new Date(v.created_time * 1000).toISOString().slice(0, 10)
        : "2026-01-01";
      if (dateStr < MIN_RELEASE_DATE) continue;
      seen.add(v.id);
      seen.add(key);

      const mins = v.duration ? Math.round(v.duration / 60) : 0;
      const isThriller =
        forceThriller || /thriller|action|trailer|upcoming|teaser|suspense|horror|crime/i.test(title);
      const isUpcoming = /trailer|upcoming|teaser|2027|coming soon/i.test(title);

      movies.push({
        id: `dm-${category}-${v.id}`,
        title,
        category,
        genre: isUpcoming
          ? `${label} · Upcoming Trailer`
          : mins >= 15
            ? `${label} · Full Movie (${mins}m)`
            : `${label} · ${forceThriller ? "Thriller" : "Cinema"} (${mins}m)`,
        isThriller,
        isUpcoming,
        cover: v.thumbnail_480_url || "",
        trailerUrl: "",
        embedUrl: `https://www.dailymotion.com/embed/video/${v.id}?autoplay=1`,
        summary:
          (v.description || "").replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim().slice(0, 150) ||
          `Stream recent ${label} ${isThriller ? "thriller" : "release"} in-app`,
        releaseDate: dateStr,
        url: v.url || `https://www.dailymotion.com/video/${v.id}`,
      });
    }
  };

  if (nollyFullRes.status === "fulfilled" && Array.isArray(nollyFullRes.value?.list)) {
    pushDailymotion(nollyFullRes.value.list as DailymotionItem[], "nigerian", "Nigerian", false);
  }
  if (nollyThrillerRes.status === "fulfilled" && Array.isArray(nollyThrillerRes.value?.list)) {
    pushDailymotion(nollyThrillerRes.value.list as DailymotionItem[], "nigerian", "Nigerian", true);
  }

  if (hollyItunesRes.status === "fulfilled" && hollyItunesRes.value) {
    pushItunes(hollyItunesRes.value, "hollywood", "Hollywood");
  }
  if (hollyThrillerRes.status === "fulfilled" && Array.isArray(hollyThrillerRes.value?.list)) {
    pushDailymotion(hollyThrillerRes.value.list as DailymotionItem[], "hollywood", "Hollywood", true);
  }

  if (bollyItunesRes.status === "fulfilled" && bollyItunesRes.value) {
    pushItunes(bollyItunesRes.value, "bollywood", "Bollywood");
  }
  if (bollyDmRes.status === "fulfilled" && Array.isArray(bollyDmRes.value?.list)) {
    pushDailymotion(bollyDmRes.value.list as DailymotionItem[], "bollywood", "Bollywood", true);
  }

  if (chineseItunesRes.status === "fulfilled" && chineseItunesRes.value) {
    pushItunes(chineseItunesRes.value, "chinese", "Chinese");
  }
  if (chineseDmRes.status === "fulfilled" && Array.isArray(chineseDmRes.value?.list)) {
    pushDailymotion(chineseDmRes.value.list as DailymotionItem[], "chinese", "Chinese", true);
  }

  const upcomingNews =
    upcomingNewsRes.status === "fulfilled"
      ? parseUpcomingNewsRss(upcomingNewsRes.value, "hollywood", "Cinema", 5)
      : [];

  // Interleave categories so ALL tab shows a fresh mix of Nigerian, Hollywood, Bollywood, Chinese
  const byCat: Record<CinemaCategory, MovieItem[]> = {
    nigerian: movies.filter((m) => m.category === "nigerian"),
    hollywood: movies.filter((m) => m.category === "hollywood"),
    bollywood: movies.filter((m) => m.category === "bollywood"),
    chinese: movies.filter((m) => m.category === "chinese"),
  };
  const interleaved: MovieItem[] = [];
  const maxLen = Math.max(
    byCat.nigerian.length,
    byCat.hollywood.length,
    byCat.bollywood.length,
    byCat.chinese.length
  );
  for (let i = 0; i < maxLen; i++) {
    for (const c of ["nigerian", "hollywood", "bollywood", "chinese"] as CinemaCategory[]) {
      if (byCat[c][i]) interleaved.push(byCat[c][i]);
    }
  }

  const allMovies = await validatePremiumBatch("movies", [...interleaved, ...upcomingNews]);

  return NextResponse.json(
    {
      movies: allMovies,
      counts: {
        nigerian: byCat.nigerian.length,
        hollywood: byCat.hollywood.length,
        bollywood: byCat.bollywood.length,
        chinese: byCat.chinese.length,
        thrillers: allMovies.filter((m) => m.isThriller || m.isUpcoming).length,
      },
      updatedAt: new Date().toISOString(),
    },
    {
      headers: { "Cache-Control": "public, s-maxage=900, stale-while-revalidate=1800" },
    }
  );
}
