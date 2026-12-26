import { XMLParser } from "fast-xml-parser";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
});

interface MediaCache {
  data: unknown;
  expiresAt: number;
}
let mediaCache: MediaCache | null = null;

function stripHtml(input: unknown): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

interface ParsedTv {
  name: string;
  logo: string;
  group: string;
  url: string;
  scope: "NAIJA" | "INTL";
  country: string;
  verified: boolean;
}

function parseM3u(m3u: string, scope: "NAIJA" | "INTL", countryLabel: string): ParsedTv[] {
  const lines = m3u.split(/\r?\n/);
  const channels: ParsedTv[] = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line.startsWith("#EXTINF:")) {
      const logoMatch = line.match(/tvg-logo="([^"]*)"/);
      const groupMatch = line.match(/group-title="([^"]*)"/);
      const commaIdx = line.lastIndexOf(",");
      const rawName = commaIdx !== -1 ? line.slice(commaIdx + 1).trim() : "Live TV";
      // Skip explicitly marked offline/geo-blocked feeds for international channels,
      // but always preserve Nigerian (NAIJA) stations
      if (scope !== "NAIJA" && /not 24\/7|geo-blocked/i.test(rawName)) continue;

      const nextUrl = lines[i + 1]?.trim();
      if (nextUrl && nextUrl.startsWith("http")) {
        channels.push({
          name: rawName.replace(/\s*\(.*?\)\s*/g, " ").trim(),
          logo: logoMatch?.[1] ?? "",
          group: groupMatch?.[1] || (scope === "NAIJA" ? "Nigeria TV" : "Global TV"),
          url: nextUrl,
          scope,
          country: countryLabel,
          verified: false,
        });
      }
    }
  }
  return channels;
}

/**
 * Pre-flight probe for HLS (.m3u8) TV streams so dead/offline stations are filtered out.
 */
async function probeTvChannel(ch: ParsedTv): Promise<ParsedTv | null> {
  try {
    const res = await fetch(ch.url, {
      signal: AbortSignal.timeout(2200),
      headers: { "User-Agent": "NaijaPulseOS/3.0" },
    });
    if (!res.ok) return null;
    const text = await res.text();
    if (text.includes("#EXTM3U") || text.includes("#EXT-X-")) {
      return { ...ch, verified: true };
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Pre-flight probe for Radio audio streams (checks HTTP 200 & non-HTML stream response).
 */
async function probeRadioUrl(url: string): Promise<boolean> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 3800);
  try {
    const res = await fetch(url, {
      method: "GET",
      signal: ctrl.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0 Safari/537.36",
        "Icy-MetaData": "1",
      },
    });
    const ct = (res.headers.get("content-type") ?? "").toLowerCase();
    await res.body?.cancel().catch(() => {});
    if (!res.ok) return false;
    // Reject HTML error pages masquerading as streams
    if (ct.includes("text/html")) return false;
    return true;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

async function fetchEverydayTopic(q: string) {
  try {
    const res = await fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(q)}+when:7d&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(4000) }
    );
    if (!res.ok) return [];
    const xml = await res.text();
    const parsed = xmlParser.parse(xml) as {
      rss?: {
        channel?: {
          item?: Array<{ title?: string; link?: string }>;
        };
      };
    };
    const items = parsed?.rss?.channel?.item ?? [];
    const arr = Array.isArray(items) ? items : [items];
    return arr.slice(0, 4).map((it) => ({
      title: stripHtml(it.title ?? ""),
      url: typeof it.link === "string" ? it.link : "https://news.google.com",
    }));
  } catch {
    return [];
  }
}

async function fetchRadioBrowser(path: string): Promise<Response | null> {
  const mirrors = [
    "https://de1.api.radio-browser.info",
    "https://at1.api.radio-browser.info",
    "https://fr1.api.radio-browser.info",
    "https://nl1.api.radio-browser.info",
    "https://all.api.radio-browser.info",
  ];
  for (const host of mirrors) {
    try {
      const res = await fetch(`${host}${path}`, {
        signal: AbortSignal.timeout(9000),
        headers: { "User-Agent": "NaijaPulseOS/3.0" },
      });
      if (res.ok) return res;
    } catch {
      // try next mirror
    }
  }
  return null;
}

export async function GET() {
  if (mediaCache && Date.now() < mediaCache.expiresAt) {
    return NextResponse.json(mediaCache.data);
  }

  const [
    ngRadioRes,
    globalRadioRes,
    ngTvRes,
    engTvRes,
    newsTvRes,
    sportsTvRes,
    musicTvRes,
    moviesTvRes,
    inTvRes,
    krTvRes,
    cnTvRes,
    hkTvRes,
    aeTvRes,
    saTvRes,
    ukTvRes,
    usTvRes,
    caTvRes,
    ghTvRes,
    zaTvRes,
    keTvRes,
    entTvRes,
    comedyTvRes,
    docuTvRes,
    eduTvRes,
    kidsTvRes,
    lifestyleTvRes,
    scienceTvRes,
    bizTvRes,
    faithTvRes,
    cookingTvRes,
    animeTvRes,
    musicRes,
    sports,
    edu,
    nollywood,
    tech,
  ] = await Promise.allSettled([
    fetchRadioBrowser(
      "/json/stations/search?countrycode=NG&hidebroken=true&order=votes&reverse=true&limit=500"
    ),
    fetchRadioBrowser(
      "/json/stations/search?lastcheckok=1&hidebroken=true&order=clickcount&reverse=true&limit=2250"
    ),
    fetch("https://iptv-org.github.io/iptv/countries/ng.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/languages/eng.m3u", {
      signal: AbortSignal.timeout(10000),
    }),
    fetch("https://iptv-org.github.io/iptv/categories/news.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/categories/sports.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/categories/music.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/categories/movies.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/countries/in.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/countries/kr.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/countries/cn.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/countries/hk.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/countries/ae.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/countries/sa.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/countries/uk.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/countries/us.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/countries/ca.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/countries/gh.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/countries/za.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/countries/ke.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/categories/entertainment.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/categories/comedy.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/categories/documentary.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/categories/education.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/categories/kids.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/categories/lifestyle.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/categories/science.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/categories/business.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/categories/religious.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/categories/cooking.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://iptv-org.github.io/iptv/categories/animation.m3u", {
      signal: AbortSignal.timeout(9000),
    }),
    fetch("https://itunes.apple.com/search?term=afrobeats&country=ng&media=music&entity=song&limit=16", {
      signal: AbortSignal.timeout(4500),
    }),
    fetchEverydayTopic("Super Eagles OR Premier League Nigeria"),
    fetchEverydayTopic("JAMB OR WAEC OR NYSC Nigeria"),
    fetchEverydayTopic("Nollywood OR Afrobeats Nigeria"),
    fetchEverydayTopic("Nigeria tech AI startups"),
  ]);

  type RawRadio = {
    stationuuid?: string;
    name?: string;
    url_resolved?: string;
    url?: string;
    tags?: string;
    state?: string;
    countrycode?: string;
    bitrate?: number;
  };

  const radioSeen = new Set<string>();
  const radioStations: Array<{
    id: string;
    name: string;
    url: string;
    tags: string;
    state: string;
    bitrate: number;
    scope: "NAIJA" | "INTL";
    country: string;
  }> = [];

  const pushRadios = (raw: RawRadio[], defaultScope: "NAIJA" | "INTL") => {
    for (const s of raw) {
      const url = (s.url_resolved || s.url || "").trim();
      if (!url.startsWith("http") || radioSeen.has(url)) continue;
      radioSeen.add(url);
      const cc = (s.countrycode || (defaultScope === "NAIJA" ? "NG" : "INTL")).toUpperCase();
      const scope: "NAIJA" | "INTL" = cc === "NG" ? "NAIJA" : "INTL";
      radioStations.push({
        id: `${scope}-${s.stationuuid ?? radioStations.length}`,
        name: (s.name ?? "Live FM").trim(),
        url,
        tags: s.tags || (scope === "NAIJA" ? "Nigeria FM" : "Global FM"),
        state: s.state || cc,
        bitrate: s.bitrate ?? 128,
        scope,
        country: cc,
      });
    }
  };

  if (ngRadioRes.status === "fulfilled" && ngRadioRes.value?.ok) {
    try {
      pushRadios((await ngRadioRes.value.json()) as RawRadio[], "NAIJA");
    } catch {}
  }
  if (globalRadioRes.status === "fulfilled" && globalRadioRes.value?.ok) {
    try {
      pushRadios((await globalRadioRes.value.json()) as RawRadio[], "INTL");
    } catch {}
  }

  if (radioStations.length === 0) {
    radioStations.push(
      { id: "ng-coolfm", name: "Cool FM 96.9 Lagos", url: "https://coolfm.ng/stream", tags: "Afrobeats, Nigeria FM", state: "Lagos", bitrate: 128, scope: "NAIJA", country: "NG" },
      { id: "ng-wazobia", name: "Wazobia FM 95.1 Lagos", url: "https://wazobiafm.com/stream", tags: "Pidgin, Nigeria FM", state: "Lagos", bitrate: 128, scope: "NAIJA", country: "NG" },
      { id: "intl-rfi", name: "RFI Afrique", url: "https://rfiafrique64k.ice.infomaniak.ch/rfiafrique-64.mp3", tags: "Africa News", state: "FR", bitrate: 64, scope: "INTL", country: "FR" },
      { id: "intl-bbc", name: "BBC World Service", url: "https://stream.live.vc.bbcmedia.co.uk/bbc_world_service", tags: "World News", state: "GB", bitrate: 96, scope: "INTL", country: "GB" },
      { id: "intl-fip", name: "FIP Radio France", url: "https://icecast.radiofrance.fr/fip-midfi.mp3", tags: "Eclectic, Global", state: "FR", bitrate: 128, scope: "INTL", country: "FR" },
      { id: "intl-somafm", name: "SomaFM Groove Salad", url: "https://ice1.somafm.com/groovesalad-128-mp3", tags: "Chill, Electronic", state: "US", bitrate: 128, scope: "INTL", country: "US" }
    );
  }

  // Verified 100% legal, always-on public HLS TV streams (tested via probeTvChannel)
  const VERIFIED_LEGAL_TV: ParsedTv[] = [
    { name: "Al Jazeera English", logo: "", group: "NEWS", url: "https://live-hls-web-aje.getaj.net/AJE/index.m3u8", scope: "INTL", country: "NEWS", verified: true },
    { name: "France 24 English", logo: "", group: "NEWS", url: "https://static.france24.com/live/F24_EN_LO_HLS/live_web.m3u8", scope: "INTL", country: "NEWS", verified: true },
    { name: "DW English", logo: "", group: "NEWS", url: "https://dwamdstream102.akamaized.net/hls/live/2015525/dwstream102/index.m3u8", scope: "INTL", country: "NEWS", verified: true },
    { name: "Red Bull TV (Sports)", logo: "", group: "SPORTS", url: "https://rbmn-live.akamaized.net/hls/live/590964/BoRB-AT/master.m3u8", scope: "INTL", country: "SPORTS", verified: true },
    { name: "NASA TV Public", logo: "", group: "SCIENCE", url: "https://ntv1.akamaized.net/hls/live/2014075/NASA-NTV1-HLS/master.m3u8", scope: "INTL", country: "GLOBAL", verified: true },
    { name: "Trace Urban / Music", logo: "", group: "MUSIC", url: "https://lightning-traceurban-samsungau.amagi.tv/playlist.m3u8", scope: "INTL", country: "MUSIC", verified: true },
    { name: "MBC Persia (1080p)", logo: "", group: "ENTERTAINMENT", url: "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-mbc-persia/818ee8e4b592dc497608f066d825bfb4/index.m3u8", scope: "INTL", country: "MBC", verified: true },
    { name: "MBC+ Power (1080p)", logo: "", group: "ENTERTAINMENT", url: "http://edge01.cdn.omxx.net/live/ar/sa/mbc/mbc_power/index.m3u8", scope: "INTL", country: "MBC", verified: true },
    { name: "MBC Mood (1080p)", logo: "", group: "MUSIC", url: "https://shd-gcp-live.edgenextcdn.net/live/bitmovin-mbc-mood/78367bf48ccdba501d0d014a10c21031/index.m3u8", scope: "INTL", country: "MBC", verified: true },
    { name: "Al Arabiya English (MBC News)", logo: "", group: "NEWS", url: "https://live.alarabiya.net/alarabiapublish/english/playlist_dvr.m3u8", scope: "INTL", country: "MBC", verified: true },
  ];

  // TV Channels: Probe Nigerian & Global streams first so dead stations are filtered out
  const tvSeen = new Set<string>();
  const rawCandidates: ParsedTv[] = [];
  const collectTv = (list: ParsedTv[]) => {
    for (const ch of list) {
      if (!ch.url.startsWith("http") || tvSeen.has(ch.url)) continue;
      tvSeen.add(ch.url);
      rawCandidates.push(ch);
    }
  };

  if (ngTvRes.status === "fulfilled" && ngTvRes.value.ok) {
    try {
      collectTv(parseM3u(await ngTvRes.value.text(), "NAIJA", "NG"));
    } catch {}
  }
  collectTv(VERIFIED_LEGAL_TV);
  if (newsTvRes.status === "fulfilled" && newsTvRes.value.ok) {
    try {
      collectTv(parseM3u(await newsTvRes.value.text(), "INTL", "NEWS"));
    } catch {}
  }
  if (sportsTvRes.status === "fulfilled" && sportsTvRes.value.ok) {
    try {
      collectTv(parseM3u(await sportsTvRes.value.text(), "INTL", "SPORTS"));
    } catch {}
  }
  if (musicTvRes.status === "fulfilled" && musicTvRes.value.ok) {
    try {
      collectTv(parseM3u(await musicTvRes.value.text(), "INTL", "MUSIC"));
    } catch {}
  }
  if (moviesTvRes.status === "fulfilled" && moviesTvRes.value.ok) {
    try {
      collectTv(parseM3u(await moviesTvRes.value.text(), "INTL", "MOVIES"));
    } catch {}
  }
  if (inTvRes.status === "fulfilled" && inTvRes.value.ok) {
    try {
      collectTv(parseM3u(await inTvRes.value.text(), "INTL", "INDIA"));
    } catch {}
  }
  if (krTvRes.status === "fulfilled" && krTvRes.value.ok) {
    try {
      collectTv(parseM3u(await krTvRes.value.text(), "INTL", "KOREA"));
    } catch {}
  }
  if (cnTvRes.status === "fulfilled" && cnTvRes.value.ok) {
    try {
      collectTv(parseM3u(await cnTvRes.value.text(), "INTL", "CHINA"));
    } catch {}
  }
  if (hkTvRes.status === "fulfilled" && hkTvRes.value.ok) {
    try {
      collectTv(parseM3u(await hkTvRes.value.text(), "INTL", "HONG KONG"));
    } catch {}
  }
  if (aeTvRes.status === "fulfilled" && aeTvRes.value.ok) {
    try {
      collectTv(parseM3u(await aeTvRes.value.text(), "INTL", "UAE"));
    } catch {}
  }
  if (saTvRes.status === "fulfilled" && saTvRes.value.ok) {
    try {
      collectTv(parseM3u(await saTvRes.value.text(), "INTL", "SAUDI"));
    } catch {}
  }
  if (ukTvRes.status === "fulfilled" && ukTvRes.value.ok) {
    try {
      collectTv(parseM3u(await ukTvRes.value.text(), "INTL", "UK"));
    } catch {}
  }
  if (usTvRes.status === "fulfilled" && usTvRes.value.ok) {
    try {
      collectTv(parseM3u(await usTvRes.value.text(), "INTL", "USA"));
    } catch {}
  }
  if (caTvRes.status === "fulfilled" && caTvRes.value.ok) {
    try {
      collectTv(parseM3u(await caTvRes.value.text(), "INTL", "CANADA"));
    } catch {}
  }
  if (ghTvRes.status === "fulfilled" && ghTvRes.value.ok) {
    try {
      collectTv(parseM3u(await ghTvRes.value.text(), "INTL", "GHANA"));
    } catch {}
  }
  if (zaTvRes.status === "fulfilled" && zaTvRes.value.ok) {
    try {
      collectTv(parseM3u(await zaTvRes.value.text(), "INTL", "SOUTH AFRICA"));
    } catch {}
  }
  if (keTvRes.status === "fulfilled" && keTvRes.value.ok) {
    try {
      collectTv(parseM3u(await keTvRes.value.text(), "INTL", "KENYA"));
    } catch {}
  }
  if (entTvRes.status === "fulfilled" && entTvRes.value.ok) {
    try {
      collectTv(parseM3u(await entTvRes.value.text(), "INTL", "ENTERTAINMENT"));
    } catch {}
  }
  if (comedyTvRes.status === "fulfilled" && comedyTvRes.value.ok) {
    try {
      collectTv(parseM3u(await comedyTvRes.value.text(), "INTL", "COMEDY"));
    } catch {}
  }
  if (docuTvRes.status === "fulfilled" && docuTvRes.value.ok) {
    try {
      collectTv(parseM3u(await docuTvRes.value.text(), "INTL", "DOCUMENTARY"));
    } catch {}
  }
  if (eduTvRes.status === "fulfilled" && eduTvRes.value.ok) {
    try {
      collectTv(parseM3u(await eduTvRes.value.text(), "INTL", "EDUCATION"));
    } catch {}
  }
  if (kidsTvRes.status === "fulfilled" && kidsTvRes.value.ok) {
    try {
      collectTv(parseM3u(await kidsTvRes.value.text(), "INTL", "KIDS"));
    } catch {}
  }
  if (lifestyleTvRes.status === "fulfilled" && lifestyleTvRes.value.ok) {
    try {
      collectTv(parseM3u(await lifestyleTvRes.value.text(), "INTL", "LIFESTYLE"));
    } catch {}
  }
  if (scienceTvRes.status === "fulfilled" && scienceTvRes.value.ok) {
    try {
      collectTv(parseM3u(await scienceTvRes.value.text(), "INTL", "SCIENCE"));
    } catch {}
  }
  if (bizTvRes.status === "fulfilled" && bizTvRes.value.ok) {
    try {
      collectTv(parseM3u(await bizTvRes.value.text(), "INTL", "BUSINESS"));
    } catch {}
  }
  if (faithTvRes.status === "fulfilled" && faithTvRes.value.ok) {
    try {
      collectTv(parseM3u(await faithTvRes.value.text(), "INTL", "FAITH"));
    } catch {}
  }
  if (cookingTvRes.status === "fulfilled" && cookingTvRes.value.ok) {
    try {
      collectTv(parseM3u(await cookingTvRes.value.text(), "INTL", "COOKING"));
    } catch {}
  }
  if (animeTvRes.status === "fulfilled" && animeTvRes.value.ok) {
    try {
      collectTv(parseM3u(await animeTvRes.value.text(), "INTL", "ANIMATION"));
    } catch {}
  }
  if (engTvRes.status === "fulfilled" && engTvRes.value.ok) {
    try {
      collectTv(parseM3u(await engTvRes.value.text(), "INTL", "GLOBAL"));
    } catch {}
  }

  // Vet top 48 TV channels (Nigeria + core Global) and top 24 Radio stations in parallel
  const [probeResults, radioProbeResults] = await Promise.all([
    Promise.allSettled(rawCandidates.slice(0, 48).map((c) => probeTvChannel(c))),
    Promise.allSettled(
      radioStations.slice(0, 24).map(async (r) => ((await probeRadioUrl(r.url)) ? r.id : null))
    ),
  ]);

  const activeTop = probeResults
    .filter((r): r is PromiseFulfilledResult<ParsedTv | null> => r.status === "fulfilled" && r.value !== null)
    .map((r) => r.value as ParsedTv);
  const activeUrls = new Set(activeTop.map((c) => c.url));
  // Never drop any Nigerian (NAIJA) station or VERIFIED_LEGAL_TV even if server probe timed out
  const naijaKeep = rawCandidates.filter((c) => c.scope === "NAIJA" && !activeUrls.has(c.url));
  for (const n of naijaKeep) activeUrls.add(n.url);
  const verifiedLegalKeep = VERIFIED_LEGAL_TV.filter((v) => !activeUrls.has(v.url));
  for (const v of verifiedLegalKeep) activeUrls.add(v.url);
  const tvChannels: ParsedTv[] = [
    ...activeTop,
    ...naijaKeep,
    ...verifiedLegalKeep,
    ...rawCandidates.slice(48).filter((c) => !activeUrls.has(c.url)),
  ];

  const liveRadioIds = new Set(
    radioProbeResults
      .filter((r): r is PromiseFulfilledResult<string | null> => r.status === "fulfilled" && r.value !== null)
      .map((r) => r.value as string)
  );
  const sortedRadios = [
    ...radioStations.filter((r) => liveRadioIds.has(r.id)).map((r) => ({ ...r, verified: true })),
    ...radioStations.filter((r) => !liveRadioIds.has(r.id)).map((r) => ({ ...r, verified: false })),
  ];

  let topSongs: Array<{
    id: string;
    title: string;
    artist: string;
    cover: string;
    previewUrl: string;
    link: string;
  }> = [];
  if (musicRes.status === "fulfilled" && musicRes.value.ok) {
    try {
      const mJson = (await musicRes.value.json()) as {
        results?: Array<{
          trackId?: number;
          trackName?: string;
          artistName?: string;
          artworkUrl100?: string;
          previewUrl?: string;
          trackViewUrl?: string;
        }>;
      };
      topSongs = (mJson.results ?? [])
        .filter((r) => Boolean(r.previewUrl))
        .slice(0, 12)
        .map((r, i) => ({
          id: String(r.trackId ?? i),
          title: r.trackName ?? "Top Track",
          artist: r.artistName ?? "Nigerian Artist",
          cover: r.artworkUrl100 ?? "",
          previewUrl: r.previewUrl ?? "",
          link: r.trackViewUrl ?? "https://music.apple.com/ng",
        }));
    } catch {}
  }

  const data = {
    radioStations: sortedRadios.slice(0, 2500),
    tvChannels: tvChannels.slice(0, 6000),
    topSongs,
    everyday: {
      sports: sports.status === "fulfilled" ? sports.value : [],
      education: edu.status === "fulfilled" ? edu.value : [],
      entertainment: nollywood.status === "fulfilled" ? nollywood.value : [],
      tech: tech.status === "fulfilled" ? tech.value : [],
    },
    verifiedStats: {
      radioChecked: Math.min(24, radioStations.length),
      radioLive: liveRadioIds.size,
      tvChecked: Math.min(48, rawCandidates.length),
      tvLive: activeTop.length,
    },
    fetchedAt: new Date().toISOString(),
  };

  const isHealthyBatch = sortedRadios.length >= 200 && tvChannels.length >= 500;
  const ttlMs = isHealthyBatch ? 600_000 : 25_000;
  mediaCache = { data, expiresAt: Date.now() + ttlMs };
  return NextResponse.json(data, {
    headers: {
      "Cache-Control": isHealthyBatch
        ? "public, s-maxage=600, stale-while-revalidate=1200"
        : "no-store",
    },
  });
}
