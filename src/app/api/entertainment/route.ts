import { NextRequest, NextResponse } from "next/server";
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
  isFullMovie?: boolean;
  durationMin?: number;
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

const MIN_RELEASE_DATE = "2026-10-01";
// Unix timestamp for 2026-06-01 to keep Dailymotion uploads fresh
const RECENT_CREATED_AFTER = 1780272000;

interface ArchiveDoc {
  identifier?: string;
  title?: string;
  year?: string | number;
  description?: string | string[];
}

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

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const searchQ = (searchParams.get("q") || "").trim();
  const dayPage = (new Date().getDate() % 3) + 1;
  const dmFields = "id,title,thumbnail_480_url,description,duration,created_time,url";

  // Live server-side search across Internet Archive + Dailymotion + iTunes Movies
  if (searchQ) {
    const [dmSearch, iaSearch, itSearch] = await Promise.allSettled([
      fetchJson(
        `https://api.dailymotion.com/videos?search=${encodeURIComponent(searchQ + " movie")}&longer_than=5&sort=relevance&fields=${dmFields}&limit=16`
      ),
      fetchJson(
        `https://archive.org/advancedsearch.php?q=${encodeURIComponent(`mediatype:movies AND collection:feature_films AND (${searchQ})`)}&fl[]=identifier,title,year,description&sort[]=downloads+desc&rows=10&output=json`
      ),
      fetchJson(
        `https://itunes.apple.com/search?term=${encodeURIComponent(searchQ)}&media=movie&entity=movie&limit=8`
      ),
    ]);
    const searchMovies: MovieItem[] = [];
    const seenSearch = new Set<string>();
    if (dmSearch.status === "fulfilled" && Array.isArray(dmSearch.value?.list)) {
      for (const v of dmSearch.value.list as DailymotionItem[]) {
        if (!v.id || !v.title || seenSearch.has(v.id)) continue;
        seenSearch.add(v.id);
        const mins = v.duration ? Math.round(v.duration / 60) : 0;
        searchMovies.push({
          id: `dm-s-${v.id}`,
          title: v.title.trim(),
          category: /nollywood|yoruba|igbo|nigeria/i.test(v.title) ? "nigerian" : /bollywood|hindi/i.test(v.title) ? "bollywood" : /chinese|kung|wuxia/i.test(v.title) ? "chinese" : "hollywood",
          genre: mins >= 35 ? `Full Movie (${mins}m)` : `Cinema (${mins}m)`,
          isFullMovie: mins >= 35,
          durationMin: mins,
          isThriller: /thriller|action|horror|suspense|crime/i.test(v.title),
          cover: v.thumbnail_480_url || "",
          trailerUrl: "",
          embedUrl: `https://www.dailymotion.com/embed/video/${v.id}?autoplay=1`,
          summary: (v.description || "").replace(/<[^>]+>/g, " ").trim().slice(0, 150) || "Stream directly in-app",
          releaseDate: v.created_time ? new Date(v.created_time * 1000).toISOString().slice(0, 10) : "2026",
          url: v.url || `https://www.dailymotion.com/video/${v.id}`,
        });
      }
    }
    if (iaSearch.status === "fulfilled" && Array.isArray(iaSearch.value?.response?.docs)) {
      for (const doc of iaSearch.value.response.docs as ArchiveDoc[]) {
        if (!doc.identifier || !doc.title) continue;
        if (/\b(sex|porn|xxx|erotic|adult)\b/i.test(doc.title)) continue;
        const desc = Array.isArray(doc.description) ? doc.description[0] : doc.description;
        searchMovies.push({
          id: `ia-${doc.identifier}`,
          title: doc.title,
          category: "hollywood",
          genre: "Internet Archive · Full Movie",
          isFullMovie: true,
          isThriller: /thriller|mystery|noir|crime|action|sci-fi/i.test(`${doc.title} ${desc || ""}`),
          cover: `https://archive.org/services/img/${doc.identifier}`,
          trailerUrl: "",
          embedUrl: `https://archive.org/embed/${doc.identifier}?autoplay=1`,
          summary: (desc || "Free legal full-length feature film via Internet Archive.").replace(/<[^>]+>/g, " ").trim().slice(0, 160),
          releaseDate: String(doc.year || "Classic"),
          url: `https://archive.org/details/${doc.identifier}`,
        });
      }
    }
    if (itSearch.status === "fulfilled" && Array.isArray(itSearch.value?.results)) {
      for (const r of itSearch.value.results as Array<{ trackId?: number; trackName?: string; primaryGenreName?: string; artworkUrl100?: string; previewUrl?: string; releaseDate?: string; longDescription?: string; trackViewUrl?: string }>) {
        if (!r.trackName) continue;
        searchMovies.push({
          id: `it-s-${r.trackId}`,
          title: r.trackName,
          category: "hollywood",
          genre: `Hollywood · ${r.primaryGenreName || "Film"}`,
          isThriller: /thriller|action|horror|crime/i.test(`${r.primaryGenreName || ""} ${r.trackName}`),
          cover: (r.artworkUrl100 || "").replace("100x100bb", "600x600bb"),
          trailerUrl: r.previewUrl || "",
          summary: (r.longDescription || "").slice(0, 150) || `${r.primaryGenreName || "Cinema"}`,
          releaseDate: (r.releaseDate || "").slice(0, 10) || "2026",
          url: r.trackViewUrl || "https://tv.apple.com",
        });
      }
    }
    return NextResponse.json({ movies: searchMovies, query: searchQ, updatedAt: new Date().toISOString() });
  }

  const [
    nollyFullRes,
    nollyThrillerRes,
    hollyItunesRes,
    hollyThrillerRes,
    bollyItunesRes,
    bollyDmRes,
    chineseItunesRes,
    chineseDmRes,
    iaFullRes,
    upcomingNewsRes,
  ] = await Promise.allSettled([
    fetchJson(
      `https://api.dailymotion.com/videos?search=nollywood+2026+full+movie&language=en&longer_than=35&sort=recent&page=${dayPage}&fields=${dmFields}&limit=8`
    ),
    fetchJson(
      `https://api.dailymotion.com/videos?search=nollywood+2026+thriller+trailer&language=en&longer_than=1&created_after=${RECENT_CREATED_AFTER}&sort=recent&page=${dayPage}&fields=${dmFields}&limit=6`
    ),
    fetchJson("https://itunes.apple.com/us/rss/topmovies/limit=12/json"),
    fetchJson(
      `https://api.dailymotion.com/videos?search=hollywood+december+2026+thriller+trailer+full+movie&language=en&longer_than=1&created_after=${RECENT_CREATED_AFTER}&sort=recent&page=${dayPage}&fields=${dmFields}&limit=8`
    ),
    fetchJson("https://itunes.apple.com/in/rss/topmovies/limit=12/json"),
    fetchJson(
      `https://api.dailymotion.com/videos?search=bollywood+2026+full+movie+thriller&longer_than=20&sort=recent&page=${dayPage}&fields=${dmFields}&limit=8`
    ),
    fetchJson("https://itunes.apple.com/hk/rss/topmovies/limit=12/json"),
    fetchJson(
      `https://api.dailymotion.com/videos?search=chinese+2026+action+full+movie&longer_than=20&sort=recent&page=${dayPage}&fields=${dmFields}&limit=8`
    ),
    fetchJson(
      `https://archive.org/advancedsearch.php?q=mediatype%3Amovies+AND+collection%3Afeature_films+AND+(thriller+OR+action+OR+sci-fi)&fl[]=identifier,title,year,description&sort[]=downloads+desc&rows=8&output=json`
    ),
    fetchText(
      "https://news.google.com/rss/search?q=(Nollywood+OR+Hollywood+OR+Bollywood+OR+Chinese)+upcoming+thriller+movie+trailer+december+2026+when:14d&hl=en-NG&gl=NG&ceid=NG:en"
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
      const isFullMovie = mins >= 35;
      const isThriller =
        forceThriller || /thriller|action|trailer|upcoming|teaser|suspense|horror|crime/i.test(title);
      const isUpcoming = /trailer|upcoming|teaser|2027|coming soon/i.test(title);

      movies.push({
        id: `dm-${category}-${v.id}`,
        title,
        category,
        genre: isUpcoming
          ? `${label} · Upcoming Trailer`
          : isFullMovie
            ? `${label} · Full Movie (${mins}m)`
            : `${label} · ${forceThriller ? "Thriller" : "Cinema"} (${mins}m)`,
        isThriller,
        isUpcoming,
        isFullMovie,
        durationMin: mins,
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

  if (iaFullRes.status === "fulfilled" && Array.isArray(iaFullRes.value?.response?.docs)) {
    for (const doc of iaFullRes.value.response.docs as ArchiveDoc[]) {
      if (!doc.identifier || !doc.title || seen.has(doc.title.toLowerCase())) continue;
      if (/\b(sex|porn|xxx|erotic|adult)\b/i.test(doc.title)) continue;
      seen.add(doc.title.toLowerCase());
      const desc = Array.isArray(doc.description) ? doc.description[0] : doc.description;
      movies.push({
        id: `ia-${doc.identifier}`,
        title: doc.title,
        category: "hollywood",
        genre: "Full Feature Film · Internet Archive",
        isFullMovie: true,
        isThriller: /thriller|mystery|noir|crime|action|sci-fi/i.test(`${doc.title} ${desc || ""}`),
        cover: `https://archive.org/services/img/${doc.identifier}`,
        trailerUrl: "",
        embedUrl: `https://archive.org/embed/${doc.identifier}?autoplay=1`,
        summary: (desc || "Free legal full-length feature film via Internet Archive.").replace(/<[^>]+>/g, " ").trim().slice(0, 160),
        releaseDate: String(doc.year || "Full Movie"),
        url: `https://archive.org/details/${doc.identifier}`,
      });
    }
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
