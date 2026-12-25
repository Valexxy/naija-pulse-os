import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

interface CacheEntry {
  ts: number;
  payload: Record<string, unknown>;
}
let feedCache: CacheEntry | null = null;
const CACHE_TTL = 10 * 60 * 1000;

export async function GET() {
  if (feedCache && Date.now() - feedCache.ts < CACHE_TTL) {
    return NextResponse.json({ ...feedCache.payload, fromCache: true });
  }

  const year = new Date().getFullYear();
  const [radioRes, holidayRes, devtoRes, remoteRes] = await Promise.allSettled([
    fetch(
      "https://de1.api.radio-browser.info/json/stations/bycountrycodeexact/NG?limit=24&order=clickcount&reverse=true&hidebroken=true",
      { signal: AbortSignal.timeout(5000), headers: { "User-Agent": "NaijaPulseOS/4.0" } }
    ),
    fetch(
      `https://date.nager.at/api/v3/PublicHolidays/${year}/NG`,
      { signal: AbortSignal.timeout(5000) }
    ),
    fetch(
      "https://dev.to/api/articles?top=1&per_page=8",
      { signal: AbortSignal.timeout(5000) }
    ),
    fetch(
      "https://remoteok.com/api",
      { signal: AbortSignal.timeout(5000), headers: { "User-Agent": "NaijaPulseOS/4.0" } }
    ),
  ]);

  let radioStations: Array<{
    id: string;
    name: string;
    url: string;
    tags: string;
    state: string;
    votes: number;
    clicks: number;
  }> = [];

  if (radioRes.status === "fulfilled" && radioRes.value.ok) {
    try {
      const arr = (await radioRes.value.json()) as Array<{
        stationuuid?: string;
        name?: string;
        url_resolved?: string;
        url?: string;
        tags?: string;
        state?: string;
        votes?: number;
        clickcount?: number;
      }>;
      radioStations = arr
        .filter((s) => Boolean(s.url_resolved || s.url))
        .slice(0, 18)
        .map((s) => ({
          id: s.stationuuid || s.name || Math.random().toString(36),
          name: (s.name || "Nigerian FM").trim(),
          url: s.url_resolved || s.url || "",
          tags: s.tags || "nigeria,fm",
          state: s.state || "Nigeria",
          votes: Number(s.votes ?? 0),
          clicks: Number(s.clickcount ?? 0),
        }));
    } catch {}
  }

  let nextHoliday: { name: string; date: string; daysLeft: number } | null = null;
  let upcomingHolidays: Array<{ name: string; date: string; daysLeft: number }> = [];
  if (holidayRes.status === "fulfilled" && holidayRes.value.ok) {
    try {
      const hs = (await holidayRes.value.json()) as Array<{ date?: string; localName?: string; name?: string }>;
      const nowMs = Date.now();
      upcomingHolidays = hs
        .map((h) => {
          const ms = Date.parse(h.date || "");
          const daysLeft = Math.ceil((ms - nowMs) / 86_400_000);
          return {
            name: h.localName || h.name || "Nigerian Holiday",
            date: h.date || "",
            daysLeft,
          };
        })
        .filter((h) => h.daysLeft >= 0)
        .slice(0, 4);
      if (upcomingHolidays.length === 0) {
        const nextYrRes = await fetch(`https://date.nager.at/api/v3/PublicHolidays/${year + 1}/NG`, {
          signal: AbortSignal.timeout(4000),
        });
        if (nextYrRes.ok) {
          const nhs = (await nextYrRes.json()) as Array<{ date?: string; localName?: string; name?: string }>;
          upcomingHolidays = nhs
            .map((h) => ({
              name: h.localName || h.name || "Nigerian Holiday",
              date: h.date || "",
              daysLeft: Math.ceil((Date.parse(h.date || "") - nowMs) / 86_400_000),
            }))
            .filter((h) => h.daysLeft >= 0)
            .slice(0, 4);
        }
      }
      nextHoliday = upcomingHolidays[0] || null;
    } catch {}
  }

  let devtoArticles: Array<{ id: number; title: string; url: string; user: string; tags: string[] }> = [];
  if (devtoRes.status === "fulfilled" && devtoRes.value.ok) {
    try {
      const ds = (await devtoRes.value.json()) as Array<{
        id: number;
        title: string;
        url: string;
        user?: { name?: string };
        tag_list?: string[];
      }>;
      devtoArticles = ds.slice(0, 6).map((a) => ({
        id: a.id,
        title: a.title,
        url: a.url,
        user: a.user?.name || "Dev.to",
        tags: a.tag_list ?? [],
      }));
    } catch {}
  }

  let remoteGigs: Array<{ id: string; position: string; company: string; url: string; tags: string[] }> = [];
  if (remoteRes.status === "fulfilled" && remoteRes.value.ok) {
    try {
      const rs = (await remoteRes.value.json()) as Array<{
        id?: string;
        position?: string;
        company?: string;
        url?: string;
        tags?: string[];
      }>;
      remoteGigs = rs
        .filter((r) => Boolean(r.position && r.company))
        .slice(0, 6)
        .map((r) => ({
          id: String(r.id || r.position),
          position: r.position || "Remote Role",
          company: r.company || "Remote",
          url: r.url || "https://remoteok.com",
          tags: (r.tags ?? []).slice(0, 3),
        }));
    } catch {}
  }

  const payload = {
    ok: true,
    radioStations,
    nextHoliday,
    upcomingHolidays,
    devtoArticles,
    remoteGigs,
    fetchedAt: new Date().toISOString(),
  };
  feedCache = { ts: Date.now(), payload };

  return NextResponse.json(payload, {
    headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200" },
  });
}
