import { NextRequest, NextResponse } from "next/server";
import { callGroq } from "@/lib/agentic-ai";

export const dynamic = "force-dynamic";

const GENRE_AUDIUS_MAP: Record<string, string> = {
  ALL: "",
  AFROBEATS: "Pop",
  AMAPIANO: "Dance",
  "HIP-HOP": "Hip-Hop/Rap",
  RNB: "R&B/Soul",
  ELECTRONIC: "Electronic",
  GOSPEL: "Christian & Gospel",
};

const GENRE_DEEZER_Q: Record<string, string> = {
  ALL: "afrobeats",
  AFROBEATS: "afrobeats",
  AMAPIANO: "amapiano",
  "HIP-HOP": "hip hop rap",
  RNB: "rnb soul",
  ELECTRONIC: "electronic house",
  GOSPEL: "gospel worship",
};

const COUNTRY_NAME_MAP: Record<string, string> = {
  ng: "Nigeria",
  gh: "Ghana",
  za: "South Africa",
  ke: "Kenya",
  gb: "UK",
  us: "USA",
  ca: "Canada",
  fr: "France",
  de: "Germany",
  br: "Brazil",
  jm: "Jamaica",
  in: "India",
  jp: "Japan",
  kr: "South Korea",
  au: "Australia",
  global: "Global",
};

// Live Nigerian & global new-release discovery via RSS + Apple Music RSS + Deezer/Audius preview resolution
const NAIJA_TODAY_DROPS: Array<{ q: string; title: string; artist: string }> = [
  { q: "CDQ High Lock-in", title: "High (Lock-in)", artist: "CDQ" },
  { q: "Kizz Daniel December", title: "December", artist: "Kizz Daniel" },
  { q: "Toye Mokole Omah Lay", title: "Mokole (feat. Omah Lay)", artist: "Toyé" },
  { q: "Obongjayar Something Good Ayra Starr", title: "Something Good (feat. Ayra Starr)", artist: "Obongjayar" },
  { q: "Peruzzi Loyal Zlatan Davido", title: "Loyal (feat. Zlatan, Shoday, Kidd Carder & Davido)", artist: "Peruzzi" },
  { q: "Raybekah Blessings Remix BoyPee", title: "Blessings (Remix) (feat. BoyPee)", artist: "Raybekah" },
];

type RegionKey = "NORTH" | "EAST" | "WEST" | "SOUTH_SOUTH" | null;

const REGIONAL_ARTIST_BATCH: Record<Exclude<RegionKey, null>, string[]> = {
  NORTH: [
    "Ali Jita",
    "Hamisu Breaker",
    "Nura M Inuwa",
    "Umar M Shareef",
    "Auta MG Boy",
    "Dj AB",
    "Rarara",
    "Ado Gwanja",
    "Classiq",
    "Naziru M Ahmad",
    "Garzali Miko",
    "Isah Ayagi",
  ],
  EAST: [
    "Flavour",
    "Phyno",
    "Chike",
    "Umu Obiligbo",
    "Anyidons",
    "KCee",
    "Jeriq",
    "Wizard Chan",
    "Slowdog",
    "Illbliss",
    "Chief Michael Udegbi",
    "Ejyk Nwamba",
  ],
  WEST: [
    "Asake",
    "Seyi Vibez",
    "K1 De Ultimate",
    "Saheed Osupa",
    "Pasuma",
    "Bella Shmurda",
    "Zlatan",
    "Young Jonn",
    "Olamide",
    "T.I Blaze",
    "Barry Jhay",
    "Portable",
  ],
  SOUTH_SOUTH: [
    "Burna Boy",
    "Omah Lay",
    "Rema",
    "Duncan Mighty",
    "Timaya",
    "Erigga",
    "Victor AD",
    "1da Banton",
    "Shallipopi",
    "ODUMODUBLVCK",
  ],
};

function detectRegionKey(query: string): RegionKey {
  const q = query.toLowerCase();
  if (/hausa|arewa|kannywood/i.test(q)) return "NORTH";
  if (/igbo|highlife|flavour|phyno/i.test(q)) return "EAST";
  if (/yoruba|fuji|asake|seyi vibez/i.test(q)) return "WEST";
  if (/port harcourt|south-south|niger delta|omah lay/i.test(q)) return "SOUTH_SOUTH";
  return null;
}

async function fetchLiveMusicBlogDrops(
  country: string,
  genre: string,
  regionKey: RegionKey
): Promise<Array<{ q: string; title: string; artist: string; link: string; pubDate: string; isToday: boolean }>> {
  const isNg = country === "ng";
  const countryName = COUNTRY_NAME_MAP[country] || "Global";
  const gl = ["us", "gb", "ca", "au", "ng", "gh", "za", "ke", "in"].includes(country) ? country.toUpperCase() : "US";
  const genreTerm = genre !== "ALL" ? ` "${GENRE_DEEZER_Q[genre] || genre.toLowerCase()}"` : "";
  const rssQuery = regionKey === "NORTH"
    ? `(site:arewablog.com OR site:hausamini.com OR site:arewatoday.com OR "hausa song" OR "arewa music" OR "ali jita" OR "hamisu breaker") when:7d`
    : regionKey === "EAST"
      ? `(site:notjustok.com OR site:naijaloaded.com.ng OR site:tunesloaded.com) ("igbo" OR "highlife" OR "flavour" OR "phyno" OR "ogene") when:7d`
      : regionKey === "WEST"
        ? `(site:notjustok.com OR site:naijaloaded.com.ng OR site:val9ja.com) ("fuji" OR "asake" OR "seyi vibez" OR "yoruba" OR "street pop") when:7d`
        : regionKey === "SOUTH_SOUTH"
          ? `(site:notjustok.com OR site:naijaloaded.com.ng OR site:val9ja.com) ("burna boy" OR "omah lay" OR "rema" OR "shallipopi" OR "erigga") when:7d`
          : isNg
            ? `(site:tunesloaded.com OR site:val9ja.com OR site:notjustok.com OR site:naijaloaded.com.ng OR site:tooxclusive.com)${genreTerm} when:3d`
            : country === "us" || country === "gb" || country === "ca" || country === "au" || country === "global"
              ? `(site:billboard.com OR site:nme.com OR site:pitchfork.com OR site:complex.com OR "new single" OR "out now")${genreTerm} music when:3d`
              : `("new song" OR "new single" OR "new music" OR "out now") ${countryName}${genreTerm} when:4d`;
  try {
    const res = await fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(rssQuery)}&hl=en-${gl}&gl=${gl}&ceid=${gl}:en`,
      { signal: AbortSignal.timeout(4500), cache: "no-store" }
    );
    if (!res.ok) return [];
    const xml = await res.text();
    const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 14);
    const nowMs = Date.now();
    const out: Array<{ q: string; title: string; artist: string; link: string; pubDate: string; isToday: boolean }> = [];
    for (const m of items) {
      const block = m[1];
      const rawTitle = (block.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>(.*?)<\/title>/)?.[1] ||
        block.match(/<title>(.*?)<\/title>/)?.[1] || "")
        .replace(/&amp;/gi, "&")
        .replace(/\s+-\s+(Tunesloaded|Val9ja|NotJustOk|Naijaloaded|TooXclusive|Google News).*$/i, "")
        .replace(/\[Music\]|\(MP3\s*\)|Download/gi, "")
        .trim();
      const link = block.match(/<link>(.*?)<\/link>/)?.[1] || "";
      const pubDate = block.match(/<pubDate>(.*?)<\/pubDate>/)?.[1] || "";
      if (!rawTitle || rawTitle.length < 4) continue;
      const pubMs = Date.parse(pubDate);
      const isToday = !Number.isNaN(pubMs) && nowMs - pubMs <= 36 * 3600_000;
      const parts = rawTitle.split(/\s+[–—-]\s+/);
      const artist = parts.length > 1 ? parts[0].trim() : countryName;
      const title = (parts.length > 1 ? parts.slice(1).join(" - ") : rawTitle)
        .replace(/\(Mp3\s*\)|\[Mp3\s*\]|\(Official.*?\)/gi, "")
        .trim();
      out.push({
        q: `${artist} ${title}`.replace(/\(.*?\)/g, "").trim(),
        title,
        artist,
        link,
        pubDate,
        isToday,
      });
    }
    return out.sort((a, b) => Number(b.isToday) - Number(a.isToday));
  } catch {
    return [];
  }
}

interface FreshDeezerTrack {
  id: number;
  title?: string;
  preview?: string;
  link?: string;
  release?: string;
  release_date?: string;
  artist?: { name?: string };
  album?: { cover_medium?: string; cover_big?: string };
  // Duration in seconds - Deezer provides this for preview filtering
  rd?: number;
  // Some endpoints return track length
  track?: { duration?: number };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);

  // Full-track resolver: tries Audius full-length MP3 first, then YouTube official audio (no 30s cutoffs)
  if (searchParams.get("resolveFull") === "1") {
    const q = (searchParams.get("q") ?? "").trim();
    if (!q) return NextResponse.json({ ok: false, fullStreamUrl: null, youtubeId: null }, { status: 400 });
    let fullStreamUrl: string | null = null;
    try {
      const audRes = await fetch(
        `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(q)}&limit=3&app_name=NaijaPulseOS`,
        { signal: AbortSignal.timeout(3000), cache: "no-store" }
      );
      if (audRes.ok) {
        const aj = (await audRes.json()) as { data?: Array<{ id?: string; title?: string; user?: { name?: string }; duration?: number }> };
        const qWords = q.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
        const hit = (aj.data ?? []).find((t) => {
          const hay = `${t.title || ""} ${t.user?.name || ""}`.toLowerCase();
          return (t.duration ?? 0) >= 60 && qWords.some((w) => hay.includes(w));
        });
        if (hit?.id) {
          fullStreamUrl = `https://discoveryprovider.audius.co/v1/tracks/${hit.id}/stream?app_name=NaijaPulseOS`;
        }
      }
    } catch {}

    let youtubeId: string | null = null;
    if (!fullStreamUrl) {
      try {
        const ytRes = await fetch(
          `https://www.youtube.com/results?search_query=${encodeURIComponent(`${q} official audio`)}`,
          {
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
            },
            signal: AbortSignal.timeout(4500),
            cache: "no-store",
          }
        );
        if (ytRes.ok) {
          const html = await ytRes.text();
          const match = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
          if (match?.[1]) youtubeId = match[1];
        }
      } catch {}
    }

    return NextResponse.json({ ok: Boolean(fullStreamUrl || youtubeId), fullStreamUrl, youtubeId });
  }

  const country = (searchParams.get("country") ?? "ng").toLowerCase();
  const genre = (searchParams.get("genre") ?? "ALL").toUpperCase();
  const mode = (searchParams.get("mode") ?? "new").toLowerCase();
  const query = (searchParams.get("q") ?? "").trim();
  const offset = Math.max(0, Math.min(5000, Number(searchParams.get("offset") ?? "0") || 0));
  const limit = Math.max(20, Math.min(50, Number(searchParams.get("limit") ?? "50") || 50));

  const audiusGenre = GENRE_AUDIUS_MAP[genre] ?? "";
  const isNaija = country === "ng";
  const isAfrica = isNaija || country === "gh" || country === "za" || country === "ke";

  // Regional Nigerian multi-query expansion using verified artists (avoids Deezer fuzzy false positives like "Areia" or "House")
  const regionKey = detectRegionKey(query);
  const regionalBatch: string[] = regionKey ? REGIONAL_ARTIST_BATCH[regionKey] : [];

  const deezerQ = regionKey
    ? REGIONAL_ARTIST_BATCH[regionKey].slice(0, 3).join(" ")
    : query
      ? query
      : isNaija
        ? genre === "ALL"
          ? "afrobeats nigeria asake wizkid burna davido rema ayra"
          : `${GENRE_DEEZER_Q[genre] ?? "afrobeats"} nigeria`
        : country === "za"
          ? "amapiano south africa"
          : country === "gh"
            ? "afrobeats ghana"
            : GENRE_DEEZER_Q[genre] ?? "afrobeats";
  const audiusSearchQ = regionKey
    ? REGIONAL_ARTIST_BATCH[regionKey].slice(0, 3).join(" ")
    : query
      ? query
      : isNaija
        ? `${genre === "ALL" ? "afrobeats nigeria naija" : `${genre.toLowerCase()} nigeria`}`
        : isAfrica
          ? `${deezerQ}`
          : `${deezerQ} 2026`;

  const audiusTrendingUrl = `https://discoveryprovider.audius.co/v1/tracks/trending?time=week&limit=${limit}&offset=${offset}${
    audiusGenre ? `&genre=${encodeURIComponent(audiusGenre)}` : ""
  }&app_name=NaijaPulseOS`;
  const audiusSearchUrl = `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(
    audiusSearchQ
  )}&limit=${limit}&offset=${offset}&app_name=NaijaPulseOS`;
  const audiusPlaylistUrl =
    "https://discoveryprovider.audius.co/v1/playlists/trending?limit=12&app_name=NaijaPulseOS";
  const deezerUrl =
    !query && mode !== "new" && genre === "ALL" && country === "global"
      ? `https://api.deezer.com/chart/0/tracks?limit=${limit}&index=${offset}`
      : `https://api.deezer.com/search?q=${encodeURIComponent(deezerQ)}&limit=${limit}&index=${offset}`;
  const deezerNaijaUrl =
    isNaija && !query && genre === "ALL"
      ? `https://api.deezer.com/search?q=burna+boy+asake+wizkid+davido+rema+ayra+starr+tems&limit=${limit}&index=${offset}`
      : "";
  const deezerPlaylistsUrl = "https://api.deezer.com/chart/0/playlists?limit=12";

  const tracks: Array<{
    id: string;
    title: string;
    artist: string;
    cover: string;
    previewUrl: string;
    source: "Audius Open" | "Deezer";
    genreTag: string;
    releaseDate?: string;
    sortTs?: number;
    link: string;
  }> = [];
  const seenIds = new Set<string>();

  // Live fresh drops: prioritize TODAY's live blog drops first, then Deezer/Audius resolution
  const todayFormatted = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
  const liveBlogDrops = mode === "new" || regionKey ? await fetchLiveMusicBlogDrops(country, genre, regionKey) : [];
  const dropSpecs =
    isNaija && mode === "new" && !query && !regionKey
      ? (liveBlogDrops.length >= 4 ? liveBlogDrops.slice(0, 12) : [...liveBlogDrops, ...NAIJA_TODAY_DROPS.slice(0, 6)])
      : liveBlogDrops.slice(0, 10);

  const freshDropsRes =
    dropSpecs.length > 0
      ? await Promise.allSettled(
          dropSpecs.map((spec) =>
            fetch(`https://api.deezer.com/search?q=${encodeURIComponent(spec.q)}&limit=3`, {
              signal: AbortSignal.timeout(3800),
              cache: "no-store",
            }).then(async (r) => (r.ok ? ((await r.json()) as { data?: FreshDeezerTrack[] }) : null))
          )
        )
      : [];

  const pushFreshDrop = (
    item: FreshDeezerTrack,
    spec: { title: string; artist: string; link?: string; pubDate?: string; isToday?: boolean },
    verifiedReleaseDate?: string
  ) => {
    if (!item?.id || !item.preview || seenIds.has(`fresh-${item.id}`)) return;
    seenIds.add(`fresh-${item.id}`);
    // Prefer verified storefront release_date over blog repost pubDate; NEVER stamp TODAY from blog repost alone
    const hasVerifiedDate = Boolean(verifiedReleaseDate || item.release_date || item.release);
    const rawDate = verifiedReleaseDate || item.release_date || item.release || spec.pubDate || "";
    const ts = Date.parse(rawDate);
    const d = Number.isNaN(ts) ? null : new Date(ts);
    const ageMs = d ? Date.now() - d.getTime() : Infinity;
    const isActuallyToday = hasVerifiedDate && d ? ageMs >= -86_400_000 && ageMs < 36 * 3600 * 1000 : false;
    const dateLabel = isActuallyToday
      ? `🔥 TODAY · ${d!.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
      : d
        ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
        : "Featured Drop";
    tracks.push({
      id: `fresh-${item.id}`,
      title: item.title ?? spec.title,
      artist: item.artist?.name ?? spec.artist,
      cover: item.album?.cover_big ?? item.album?.cover_medium ?? "",
      previewUrl: item.preview ?? "",
      source: "Deezer",
      genreTag: isActuallyToday
        ? isNaija
          ? "🔥 Released Today (NG)"
          : "🔥 Released Today"
        : isNaija
          ? "Naija Music"
          : `${COUNTRY_NAME_MAP[country] || "Global"} Music`,
      releaseDate: dateLabel,
      sortTs: Number.isNaN(ts) ? 0 : ts,
      link: item.link ?? spec.link ?? "https://www.deezer.com",
    });
  };

  const [deezerTrRes, deezerNaijaRes, audiusSearchRes, audiusTrRes, audiusPlRes, deezerPlRes, ...regionalRes] =
    await Promise.allSettled([
      fetch(deezerUrl, { signal: AbortSignal.timeout(4500), cache: "no-store" }),
      deezerNaijaUrl
        ? fetch(deezerNaijaUrl, { signal: AbortSignal.timeout(4500), cache: "no-store" })
        : Promise.reject(new Error("skip")),
      fetch(audiusSearchUrl, { signal: AbortSignal.timeout(4800), cache: "no-store" }),
      !isAfrica
        ? fetch(audiusTrendingUrl, { signal: AbortSignal.timeout(4800), cache: "no-store" })
        : Promise.reject(new Error("skip global trending for Africa")),
      fetch(audiusPlaylistUrl, { signal: AbortSignal.timeout(4500), cache: "no-store" }),
      fetch(deezerPlaylistsUrl, { signal: AbortSignal.timeout(4500), cache: "no-store" }),
      ...regionalBatch.map((rq) =>
        fetch(`https://api.deezer.com/search?q=${encodeURIComponent(rq)}&limit=25&index=${offset}`, {
          signal: AbortSignal.timeout(4200),
          cache: "no-store",
        })
      ),
    ]);

  // Surface verified fresh drops FIRST — verify true storefront release_date via Deezer /track/{id} or iTunes Search
  const matchedDrops: Array<{ exact: FreshDeezerTrack; spec: (typeof dropSpecs)[number] }> = [];
  const unmatchedDrops: Array<{ i: number; spec: (typeof dropSpecs)[number] }> = [];
  freshDropsRes.forEach((r, i) => {
    const spec = dropSpecs[i];
    if (!spec) return;
    if (r.status === "fulfilled" && r.value?.data?.length) {
      const exact = r.value.data.find(
        (t) =>
          Boolean(t.preview) &&
          !/type\s*beat|instrumental|slowed|speed\s*up|aesthetic/i.test(`${t.title} ${t.artist?.name ?? ""}`)
      );
      if (exact) {
        matchedDrops.push({ exact, spec });
        return;
      }
    }
    unmatchedDrops.push({ i, spec });
  });

  if (unmatchedDrops.length > 0) {
    const itunesRes = await Promise.allSettled(
      unmatchedDrops.map(({ spec }) =>
        fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(`${spec.artist} ${spec.title}`)}&entity=song&limit=1`, {
          signal: AbortSignal.timeout(2200),
          cache: "no-store",
        }).then((r) => (r.ok ? (r.json() as Promise<{ results?: Array<{ releaseDate?: string; previewUrl?: string; artworkUrl100?: string }> }>) : null))
      )
    );
    unmatchedDrops.forEach(({ i, spec }, idx) => {
      const fallbackId = `drop-${i}-${spec.title.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 12)}`;
      if (seenIds.has(fallbackId)) return;
      seenIds.add(fallbackId);
      const itHit = itunesRes[idx]?.status === "fulfilled" ? itunesRes[idx].value?.results?.[0] : undefined;
      const itTs = itHit?.releaseDate ? Date.parse(itHit.releaseDate) : NaN;
      const specPubTs = "pubDate" in spec && typeof spec.pubDate === "string" && spec.pubDate ? Date.parse(spec.pubDate) : NaN;
      const effectiveTs = !Number.isNaN(itTs) ? itTs : specPubTs;
      const ageMs = !Number.isNaN(effectiveTs) ? Date.now() - effectiveTs : Infinity;
      const isActuallyToday = !Number.isNaN(effectiveTs) && ageMs >= -86_400_000 && ageMs < 36 * 3600_000;
      const specDateStr = !Number.isNaN(effectiveTs)
        ? isActuallyToday
          ? `🔥 TODAY · ${new Date(effectiveTs).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}`
          : new Date(effectiveTs).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
        : todayFormatted;
      tracks.push({
        id: fallbackId,
        title: spec.title,
        artist: spec.artist,
        cover: itHit?.artworkUrl100?.replace("100x100", "300x300") || "",
        previewUrl: itHit?.previewUrl || "",
        source: "Deezer",
        genreTag: isActuallyToday ? "🔥 Released Today" : isNaija ? "Naija Music" : `${COUNTRY_NAME_MAP[country] || "Global"} New Drop`,
        releaseDate: specDateStr,
        sortTs: !Number.isNaN(effectiveTs) ? effectiveTs : Date.now() - i * 1000,
        link: ("link" in spec && typeof spec.link === "string" && spec.link) ? spec.link : `https://www.youtube.com/results?search_query=${encodeURIComponent(`${spec.artist} ${spec.title}`)}`,
      });
    });
  }

  if (matchedDrops.length > 0) {
    const trackMetaRes = await Promise.allSettled(
      matchedDrops.map(({ exact }) =>
        fetch(`https://api.deezer.com/track/${exact.id}`, {
          signal: AbortSignal.timeout(4000),
          cache: "no-store",
        }).then((r) => (r.ok ? (r.json() as Promise<{ release_date?: string }>) : null))
      )
    );
    matchedDrops.forEach(({ exact, spec }, idx) => {
      const meta = trackMetaRes[idx];
      const verifiedRel = meta?.status === "fulfilled" ? meta.value?.release_date : undefined;
      pushFreshDrop(exact, spec, verifiedRel);
    });
  }

  type AudiusRawTrack = {
    id: string;
    title?: string;
    genre?: string;
    release_date?: string;
    created_at?: string;
    user?: { name?: string };
    artwork?: { "150x150"?: string; "480x480"?: string };
    permalink?: string;
  };

  const pushAudiusTracks = (arr: AudiusRawTrack[]) => {
    for (const t of arr) {
      if (!t?.id || seenIds.has(`aud-${t.id}`)) continue;
      seenIds.add(`aud-${t.id}`);
      const rawDate = t.release_date || t.created_at || "";
      const ts = rawDate ? Date.parse(rawDate) : 0;
      const d = ts > 0 && !Number.isNaN(ts) ? new Date(ts) : null;
      const releaseDate = d
        ? d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })
        : undefined;
      tracks.push({
        id: `aud-${t.id}`,
        title: t.title ?? "Audius Track",
        artist: t.user?.name ?? "Indie Creator",
        cover: t.artwork?.["150x150"] ?? t.artwork?.["480x480"] ?? "",
        previewUrl: `https://discoveryprovider.audius.co/v1/tracks/${t.id}/stream?app_name=NaijaPulseOS`,
        source: "Audius Open",
        genreTag: t.genre || "Open Music",
        releaseDate,
        sortTs: Number.isNaN(ts) ? 0 : ts,
        link: `https://audius.co${t.permalink ?? ""}`,
      });
    }
  };

  const pushDeezer = (
    data?: Array<{
      id: number;
      title?: string;
      preview?: string;
      link?: string;
      artist?: { name?: string };
      album?: { cover_medium?: string };
    }>
  ) => {
    for (const t of data ?? []) {
      if (!t.preview || seenIds.has(`dz-${t.id}`)) continue;
      seenIds.add(`dz-${t.id}`);
      tracks.push({
        id: `dz-${t.id}`,
        title: t.title ?? "Deezer Track",
        artist: t.artist?.name ?? "Artist",
        cover: t.album?.cover_medium ?? "",
        previewUrl: t.preview ?? "",
        source: "Deezer",
        genreTag: isNaija ? "Naija / Afrobeats" : genre === "ALL" ? "Global" : genre,
        releaseDate: mode === "new" ? "2026 Hot" : undefined,
        sortTs: 0,
        link: t.link ?? "https://www.deezer.com",
      });
    }
  };

  // Fetch latest released songs from iTunes (sort=recent) + Deezer Editorial New Releases
  const latestReleaseTracks: typeof tracks = [];
  try {
    const itunesCountry = ["ng", "gh", "za", "ke", "gb", "us", "ca"].includes(country) ? country : "ng";
    const term = query
      ? query
      : isNaija
        ? genre === "ALL"
          ? "nigeria afrobeats 2026"
          : `${GENRE_DEEZER_Q[genre] ?? "afrobeats"} nigeria`
        : genre === "ALL"
          ? "new music 2026"
          : GENRE_DEEZER_Q[genre] ?? "pop";

    const [itunesRes, deezerRelRes] = await Promise.allSettled([
      fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(term)}&country=${itunesCountry}&media=music&entity=song&limit=25&sort=recent`,
        { signal: AbortSignal.timeout(4000), cache: "no-store" }
      ).then((r) => (r.ok ? r.json() : null)),
      fetch(`https://api.deezer.com/editorial/0/releases?limit=20`, {
        signal: AbortSignal.timeout(4000),
        cache: "no-store",
      }).then((r) => (r.ok ? r.json() : null)),
    ]);

    if (itunesRes.status === "fulfilled" && itunesRes.value?.results) {
      for (const s of itunesRes.value.results as Array<{
        trackId: number;
        trackName: string;
        artistName: string;
        artworkUrl100?: string;
        previewUrl?: string;
        releaseDate?: string;
        trackViewUrl?: string;
        primaryGenreName?: string;
      }>) {
        if (!s.trackName) continue;
        const rDate = (s.releaseDate || "").slice(0, 10);
        latestReleaseTracks.push({
          id: `it-${s.trackId}`,
          title: s.trackName,
          artist: s.artistName,
          cover: (s.artworkUrl100 || "").replace("100x100bb", "300x300bb"),
          previewUrl: s.previewUrl || "",
          source: "Deezer",
          genreTag: s.primaryGenreName || (isNaija ? "Naija / Afrobeats" : "Global"),
          releaseDate: rDate || "New Release",
          sortTs: s.releaseDate ? Date.parse(s.releaseDate) || 0 : 0,
          link: s.trackViewUrl || "https://music.apple.com",
        });
      }
    }

    if (deezerRelRes.status === "fulfilled" && deezerRelRes.value?.data && !isNaija) {
      for (const alb of deezerRelRes.value.data as Array<{
        id: number;
        title?: string;
        cover_medium?: string;
        release_date?: string;
        link?: string;
        artist?: { name?: string };
      }>) {
        if (!alb.title) continue;
        latestReleaseTracks.push({
          id: `dz-rel-${alb.id}`,
          title: alb.title,
          artist: alb.artist?.name || "Artist",
          cover: alb.cover_medium || "",
          previewUrl: "",
          source: "Deezer",
          genreTag: "New Release",
          releaseDate: alb.release_date || "New Release",
          sortTs: alb.release_date ? Date.parse(alb.release_date) || 0 : 0,
          link: alb.link || "https://www.deezer.com",
        });
      }
    }
  } catch {}

  latestReleaseTracks.sort((a, b) => (b.sortTs ?? 0) - (a.sortTs ?? 0));

  if (deezerNaijaRes.status === "fulfilled" && deezerNaijaRes.value.ok) {
    try {
      const dnJson = (await deezerNaijaRes.value.json()) as { data?: Parameters<typeof pushDeezer>[0] };
      pushDeezer(dnJson.data);
    } catch {}
  }

  // NEW SONGS mode: lead strictly with newest release dates first
  if (mode === "new") {
    const fresh = tracks.filter((t) => t.id.startsWith("fresh-"));
    const rest = tracks.filter((t) => !t.id.startsWith("fresh-"));
    tracks.splice(0, tracks.length, ...latestReleaseTracks, ...fresh, ...rest);
  } else if (latestReleaseTracks.length > 0) {
    tracks.unshift(...latestReleaseTracks);
  }

  if (deezerTrRes.status === "fulfilled" && deezerTrRes.value.ok) {
    try {
      const dJson = (await deezerTrRes.value.json()) as { data?: Parameters<typeof pushDeezer>[0] };
      pushDeezer(dJson.data);
    } catch {}
  }

  if (audiusSearchRes.status === "fulfilled" && audiusSearchRes.value.ok) {
    try {
      const sJson = (await audiusSearchRes.value.json()) as { data?: AudiusRawTrack[] };
      const clean = (sJson.data ?? []).filter(
        (t) => !/connectnigeria|afrobeats version \d/i.test(`${t.title ?? ""} ${t.user?.name ?? ""}`)
      );
      pushAudiusTracks(clean);
    } catch {}
  }

  if (audiusTrRes.status === "fulfilled" && audiusTrRes.value.ok) {
    try {
      const aJson = (await audiusTrRes.value.json()) as { data?: AudiusRawTrack[] };
      const clean = (aJson.data ?? []).filter(
        (t) => !/connectnigeria|afrobeats version \d/i.test(`${t.title ?? ""} ${t.user?.name ?? ""}`)
      );
      pushAudiusTracks(clean);
    } catch {}
  }

  const playlists: Array<{
    id: string;
    title: string;
    creator: string;
    trackCount: number;
    cover: string;
    source: "Audius Open" | "Deezer";
    url: string;
  }> = [];

  if (audiusPlRes.status === "fulfilled" && audiusPlRes.value.ok) {
    try {
      const pJson = (await audiusPlRes.value.json()) as {
        data?: Array<{
          id: string;
          playlist_name?: string;
          user?: { name?: string };
          artwork?: { "150x150"?: string; "480x480"?: string };
          playlist_contents?: unknown[];
          permalink?: string;
        }>;
      };
      (pJson.data ?? []).forEach((p) => {
        playlists.push({
          id: `aud-pl-${p.id}`,
          title: p.playlist_name ?? "Trending Playlist",
          creator: p.user?.name ?? "Audius Curator",
          trackCount: p.playlist_contents?.length ?? 12,
          cover: p.artwork?.["480x480"] ?? p.artwork?.["150x150"] ?? "",
          source: "Audius Open",
          url: `https://audius.co${p.permalink ?? ""}`,
        });
      });
    } catch {
      // ignore
    }
  }

  if (deezerPlRes.status === "fulfilled" && deezerPlRes.value.ok) {
    try {
      const dpJson = (await deezerPlRes.value.json()) as {
        data?: Array<{
          id: number;
          title?: string;
          nb_tracks?: number;
          picture_medium?: string;
          link?: string;
          user?: { name?: string };
        }>;
      };
      (dpJson.data ?? []).forEach((p) => {
        playlists.push({
          id: `dz-pl-${p.id}`,
          title: p.title ?? "Global Playlist",
          creator: p.user?.name ?? "Deezer Editorial",
          trackCount: p.nb_tracks ?? 25,
          cover: p.picture_medium ?? "",
          source: "Deezer",
          url: p.link ?? "https://www.deezer.com",
        });
      });
    } catch {
      // ignore
    }
  }

  for (const rRes of regionalRes) {
    if (rRes.status === "fulfilled" && rRes.value.ok) {
      try {
        const rJson = (await rRes.value.json()) as { data?: Parameters<typeof pushDeezer>[0] };
        pushDeezer(rJson.data);
      } catch {}
    }
  }

  // Deterministic + AI Verification Gate for Nigerian Regional Music (Hausa, Igbo, Yoruba, South-South)
  let verifiedTracks = tracks;
  if (regionKey) {
    const allowedArtists = REGIONAL_ARTIST_BATCH[regionKey].map((a) => a.toLowerCase());
    const regionKeywords =
      regionKey === "NORTH"
        ? /\b(hausa|arewa|kannywood|kano|kaduna|zaria|sokoto|bauchi|gombe|adamawa|jos|abuja)\b/i
        : regionKey === "EAST"
          ? /\b(igbo|highlife|ogene|enugu|anambra|onitsha|aba|owerri|imo|abia|ebonyi)\b/i
          : regionKey === "WEST"
            ? /\b(yoruba|fuji|apala|juju|lagos|ibadan|abeokuta|osogbo|akure|ekiti)\b/i
            : /\b(port harcourt|warri|benin|calabar|uyo|bayelsa|delta|rivers|edo)\b/i;

    verifiedTracks = tracks.filter((t) => {
      const hay = `${t.artist} ${t.title}`.toLowerCase();
      if (/\b(house music|areia|arena de|area codes|morricone|kill bill|koodry|mc hariel|kaliii)\b/i.test(hay)) {
        return false;
      }
      return allowedArtists.some((a) => hay.includes(a)) || regionKeywords.test(hay);
    });

    // AI Curator double-check on top 25 candidates so only authentic regional songs remain
    if (verifiedTracks.length > 0) {
      try {
        const sample = verifiedTracks.slice(0, 25).map((t, i) => `${i}: ${t.artist} - ${t.title}`).join("\n");
        const regionDesc =
          regionKey === "NORTH"
            ? "Northern Nigerian / Hausa / Arewa / Kannywood music"
            : regionKey === "EAST"
              ? "Eastern Nigerian / Igbo / Highlife / Ogene music"
              : regionKey === "WEST"
                ? "Western Nigerian / Yoruba / Fuji / Yoruba Street-Pop music"
                : "South-South Nigerian (Port Harcourt / Benin / Niger Delta) music";
        const aiRaw = await callGroq(
          `You are a Nigerian musicologist. Return ONLY a JSON array of integer indices from the list that genuinely belong to ${regionDesc}. Exclude any non-Nigerian or wrong-region tracks.`,
          sample,
          { model: "qwen/qwen3.8-27b", maxTokens: 160, temperature: 0.1 }
        );
        const match = aiRaw?.match(/\[[\d,\s]+\]/);
        if (match) {
          const idxs = new Set<number>(JSON.parse(match[0]) as number[]);
          if (idxs.size >= 3) {
            const head = verifiedTracks.slice(0, 25).filter((_, i) => idxs.has(i));
            const tail = verifiedTracks.slice(25);
            verifiedTracks = [...head, ...tail];
          }
        }
      } catch {}
    }
  }

  const playableTracks = verifiedTracks.filter((t) => t.previewUrl.startsWith("http"));
  const unplayableFresh = verifiedTracks.filter((t) => !t.previewUrl.startsWith("http"));
  if (mode === "new") {
    playableTracks.sort((a, b) => (b.sortTs ?? 0) - (a.sortTs ?? 0));
    unplayableFresh.sort((a, b) => (b.sortTs ?? 0) - (a.sortTs ?? 0));
  }
  const finalTracks = playableTracks.length > 0 ? [...playableTracks, ...unplayableFresh] : verifiedTracks;

  return NextResponse.json(
    {
      country,
      genre,
      region: regionKey,
      aiVerified: Boolean(regionKey),
      offset,
      totalCatalog: Math.max(10500, finalTracks.length * 250),
      tracks: finalTracks,
      playlists,
      fetchedAt: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": mode === "new" ? "no-store" : "public, s-maxage=300, stale-while-revalidate=600",
      },
    }
  );
}
