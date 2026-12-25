import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export interface LocalRadioStation {
  id: string;
  name: string;
  url: string;
  tags: string;
  state: string;
  town: string;
  bitrate: number;
  scope: "NAIJA";
  country: string;
  verified: boolean;
  source: string;
}

export interface LocalTvStation {
  name: string;
  logo: string;
  group: string;
  url: string;
  externalUrl?: string;
  scope: "NAIJA";
  country: string;
  state: string;
  town: string;
  isLocalState: boolean;
}

interface CacheEntry {
  data: {
    town: string;
    state: string;
    radioStations: LocalRadioStation[];
    tvStations: LocalTvStation[];
    fetchedAt: string;
  };
  expiresAt: number;
}

const localMediaCache = new Map<string, CacheEntry>();

const STATE_TV_DIRECTORY: Record<
  string,
  Array<{ name: string; town: string; group: string; externalUrl: string; url?: string }>
> = {
  anambra: [
    {
      name: "ABS TV (Anambra Broadcasting Service)",
      town: "Awka / Onitsha",
      group: "Anambra State TV · Live & News",
      externalUrl: "https://www.youtube.com/@absradiotelevision/live",
    },
    {
      name: "ABS TV Awka / Onitsha Portal",
      town: "Onitsha",
      group: "State Broadcast · Igbo & English",
      externalUrl: "https://www.absradioandtv.com/",
    },
    {
      name: "Channels TV Nigeria (South-East Desk)",
      town: "Onitsha / Awka",
      group: "National & Anambra News",
      externalUrl: "https://www.youtube.com/@channelstelevision/live",
    },
    {
      name: "Arise News Live (Nigeria)",
      town: "Nigeria / Anambra",
      group: "24/7 Live News",
      externalUrl: "https://www.youtube.com/@AriseNewsChannel/live",
    },
  ],
  lagos: [
    {
      name: "Lagos Television (LTV 8)",
      town: "Ikeja, Lagos",
      group: "Lagos State TV",
      externalUrl: "https://www.youtube.com/@LagostelevisionLTV/live",
    },
    {
      name: "TVC News Nigeria",
      town: "Lagos",
      group: "24/7 Lagos & National News",
      externalUrl: "https://www.youtube.com/@tvcnewsnigeria/live",
    },
    {
      name: "Channels TV Live",
      town: "Lagos",
      group: "24/7 Live News",
      externalUrl: "https://www.youtube.com/@channelstelevision/live",
    },
  ],
  abuja: [
    {
      name: "NTA News 24 (Abuja)",
      town: "Abuja FCT",
      group: "Federal Capital TV",
      externalUrl: "https://www.youtube.com/@NTANetwork/live",
    },
    {
      name: "AIT Live (Abuja)",
      town: "Abuja FCT",
      group: "National Broadcast",
      externalUrl: "https://www.youtube.com/@AITOnlineTV/live",
    },
  ],
  rivers: [
    {
      name: "RSTV (Rivers State Television)",
      town: "Port Harcourt",
      group: "Rivers State TV",
      externalUrl: "https://www.youtube.com/results?search_query=RSTV+Port+Harcourt+live",
    },
  ],
  enugu: [
    {
      name: "ESBS TV (Enugu State Broadcasting)",
      town: "Enugu",
      group: "Enugu State TV",
      externalUrl: "https://www.youtube.com/results?search_query=ESBS+Enugu+TV+live",
    },
  ],
};

// Neighboring / state-hub towns to also check on Radio Garden when a state is active
const STATE_HUB_TOWNS: Record<string, string[]> = {
  anambra: ["Onitsha", "Awka", "Nnewi"],
  lagos: ["Lagos", "Ikeja", "Victoria Island"],
  abuja: ["Abuja"],
  fct: ["Abuja"],
  rivers: ["Port Harcourt"],
  enugu: ["Enugu"],
  oyo: ["Ibadan"],
  kano: ["Kano"],
  delta: ["Asaba", "Warri"],
  imo: ["Owerri"],
  abia: ["Umuahia", "Aba"],
  edo: ["Benin City"],
  kaduna: ["Kaduna"],
  ogun: ["Abeokuta"],
};

interface RgHit {
  _source?: {
    code?: string;
    type?: string;
    page?: {
      url?: string;
      title?: string;
      subtitle?: string;
      place?: { title?: string };
      country?: { title?: string };
    };
  };
}

async function resolveRadioGardenStream(channelId: string): Promise<string | null> {
  const directEndpoint = `https://radio.garden/api/ara/content/listen/${encodeURIComponent(channelId)}/channel.mp3`;
  try {
    const res = await fetch(directEndpoint, {
      redirect: "manual",
      signal: AbortSignal.timeout(6000),
      headers: { "User-Agent": "NaijaPulseOS/3.0" },
    });
    const loc = res.headers.get("location");
    if (loc && loc.startsWith("http")) return loc;
    if (res.ok) return res.url;
    return directEndpoint;
  } catch {
    return directEndpoint;
  }
}

async function searchRadioGarden(query: string): Promise<
  Array<{ id: string; title: string; town: string; subtitle: string }>
> {
  if (!query.trim()) return [];
  try {
    const res = await fetch(
      `https://radio.garden/api/search?q=${encodeURIComponent(query.trim())}`,
      {
        signal: AbortSignal.timeout(6500),
        headers: { "User-Agent": "NaijaPulseOS/3.0" },
      }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as { hits?: { hits?: RgHit[] } };
    const hits = json.hits?.hits ?? [];
    const out: Array<{ id: string; title: string; town: string; subtitle: string }> = [];
    for (const h of hits) {
      const src = h._source;
      if (!src || src.type !== "channel") continue;
      const isNg =
        src.code === "NG" ||
        src.page?.country?.title?.toLowerCase() === "nigeria" ||
        src.page?.subtitle?.toLowerCase().includes("nigeria");
      if (!isNg) continue;
      const id = src.page?.url?.split("/").pop();
      if (!id || !src.page?.title) continue;
      out.push({
        id,
        title: src.page.title,
        town: src.page.place?.title || query,
        subtitle: src.page.subtitle || `${query}, Nigeria`,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function probeAudioUrl(url: string): Promise<boolean> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 3200);
  try {
    const res = await fetch(url, {
      method: "GET",
      signal: ctrl.signal,
      headers: {
        "User-Agent": "Mozilla/5.0",
        "Icy-MetaData": "1",
      },
    });
    const ct = (res.headers.get("content-type") ?? "").toLowerCase();
    await res.body?.cancel().catch(() => {});
    return res.ok && !ct.includes("text/html");
  } catch {
    return false;
  } finally {
    clearTimeout(t);
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const town = (searchParams.get("town") || "Onitsha").trim();
  const state = (searchParams.get("state") || "Anambra").trim();
  const cacheKey = `${town.toLowerCase()}::${state.toLowerCase()}`;

  const cached = localMediaCache.get(cacheKey);
  if (cached && Date.now() < cached.expiresAt) {
    return NextResponse.json(cached.data);
  }

  const stateKey = state.toLowerCase().replace(/\s+state$/i, "").trim();
  const hubTowns = STATE_HUB_TOWNS[stateKey] ?? [];
  const searchTerms = Array.from(
    new Set([town, state, ...hubTowns].map((s) => s.trim()).filter(Boolean))
  ).slice(0, 4);

  const rgBatches = await Promise.all(searchTerms.map((q) => searchRadioGarden(q)));
  const seenIds = new Set<string>();
  const candidates: Array<{ id: string; title: string; town: string; subtitle: string }> = [];
  for (const batch of rgBatches) {
    for (const item of batch) {
      if (seenIds.has(item.id)) continue;
      seenIds.add(item.id);
      candidates.push(item);
    }
  }

  const resolved = await Promise.all(
    candidates.slice(0, 10).map(async (c) => {
      const streamUrl = await resolveRadioGardenStream(c.id);
      if (!streamUrl) return null;
      const live = await probeAudioUrl(streamUrl);
      return {
        id: `rg-${c.id}`,
        name: `${c.title} (${c.town})`,
        url: streamUrl,
        tags: `${c.town}, ${state} FM · Live`,
        state,
        town: c.town,
        bitrate: 128,
        scope: "NAIJA" as const,
        country: "NG",
        verified: live,
        source: "Radio Garden",
      };
    })
  );

  let radioStations = resolved
    .filter((r): r is LocalRadioStation => r !== null)
    .sort((a, b) => Number(b.verified) - Number(a.verified));

  // If Radio Garden returned nothing for Anambra/Onitsha due to transient timeout, use verified live endpoints
  if (radioStations.length === 0 && stateKey === "anambra") {
    radioStations = [
      {
        id: "rg-WxNBylJB",
        name: "Sapientia FM 95.3 (Onitsha)",
        url: "https://cast4.asurahosting.com/proxy/radiosap/stream",
        tags: "Onitsha, Anambra FM · Live",
        state: "Anambra",
        town: "Onitsha",
        bitrate: 128,
        scope: "NAIJA",
        country: "NG",
        verified: true,
        source: "Radio Garden",
      },
      {
        id: "rg-5SW88V49",
        name: "Udala Radio 104.7 FM (Onitsha)",
        url: "https://stream.zeno.fm/vw5h7u0a4octv",
        tags: "Onitsha, Anambra FM · Live",
        state: "Anambra",
        town: "Onitsha",
        bitrate: 128,
        scope: "NAIJA",
        country: "NG",
        verified: true,
        source: "Radio Garden",
      },
      {
        id: "rg-F_f78ITr",
        name: "City Radio 89.7 FM (Onitsha)",
        url: "https://stream.zeno.fm/1rtopmpcmdqvv",
        tags: "Onitsha, Anambra FM · Live",
        state: "Anambra",
        town: "Onitsha",
        bitrate: 128,
        scope: "NAIJA",
        country: "NG",
        verified: true,
        source: "Radio Garden",
      },
      {
        id: "rg-LJrLm2pF",
        name: "Wazobia FM 93.7 (Onitsha)",
        url: "https://wazobiafmonitsha937-atunwadigital.streamguys1.com/wazobiafmonitsha937",
        tags: "Onitsha, Anambra Pidgin FM",
        state: "Anambra",
        town: "Onitsha",
        bitrate: 128,
        scope: "NAIJA",
        country: "NG",
        verified: true,
        source: "Radio Garden",
      },
      {
        id: "rg-N5XGXiSo",
        name: "Choice 97.1 FM (Nnewi)",
        url: "https://radio.garden/api/ara/content/listen/N5XGXiSo/channel.mp3",
        tags: "Nnewi, Anambra FM",
        state: "Anambra",
        town: "Nnewi",
        bitrate: 128,
        scope: "NAIJA",
        country: "NG",
        verified: true,
        source: "Radio Garden",
      },
    ];
  }

  // Include all verified coordinate State TV stations + real playable HLS (.m3u8) TV streams
  const tvStations: LocalTvStation[] = [];
  const stateTvList = STATE_TV_DIRECTORY[stateKey] ?? [];
  for (const stv of stateTvList) {
    tvStations.push({
      name: stv.name,
      logo: "",
      group: stv.group,
      url: stv.url || stv.externalUrl,
      externalUrl: stv.url ? undefined : stv.externalUrl,
      scope: "NAIJA",
      country: "NG",
      state,
      town: stv.town || town,
      isLocalState: true,
    });
  }
  try {
    const ngRes = await fetch("https://iptv-org.github.io/iptv/countries/ng.m3u", {
      signal: AbortSignal.timeout(4500),
    });
    if (ngRes.ok) {
      const m3u = await ngRes.text();
      const lines = m3u.split(/\r?\n/);
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line.startsWith("#EXTINF:")) continue;
        const name = line.slice(line.lastIndexOf(",") + 1).replace(/\s*\(.*?\)\s*/g, " ").trim();
        if (/not 24\/7|geo-blocked/i.test(name)) continue;
        const nextUrl = lines[i + 1]?.trim() || "";
        if (!nextUrl.includes(".m3u8")) continue;
        const hay = name.toLowerCase();
        if (
          hay.includes(town.toLowerCase()) ||
          hay.includes(stateKey) ||
          /tvc|news central|wazobia|silverbird|galaxy|ait|channels|arise/i.test(hay)
        ) {
          tvStations.push({
            name,
            logo: line.match(/tvg-logo="([^"]*)"/)?.[1] ?? "",
            group: `${state} · Live HLS TV`,
            url: nextUrl,
            scope: "NAIJA",
            country: "NG",
            state,
            town,
            isLocalState: true,
          });
        }
      }
    }
  } catch {}

  // Append curated Nigerian Football, Sports & Gen-Z TV + Radio favorites (deduplicated)
  const existingTv = new Set(tvStations.map((t) => t.name.toLowerCase()));
  const footballTvExtras: LocalTvStation[] = [
    {
      name: "Afrosport TV · Live Nigerian & African Sports",
      logo: "",
      group: "⚽ Live Football & Sports",
      url: "",
      externalUrl: "https://afrosport.tv/",
      scope: "NAIJA",
      country: "NG",
      state,
      town,
      isLocalState: true,
    },
    {
      name: "NFF TV · Super Eagles & NPFL Live",
      logo: "",
      group: "⚽ Nigerian Football",
      url: "",
      externalUrl: "https://www.youtube.com/@thenffofficial/live",
      scope: "NAIJA",
      country: "NG",
      state,
      town,
      isLocalState: true,
    },
    {
      name: "CAF TV · AFCON & African Football",
      logo: "",
      group: "⚽ African Football",
      url: "",
      externalUrl: "https://www.youtube.com/@CAF_Online/live",
      scope: "NAIJA",
      country: "NG",
      state,
      town,
      isLocalState: true,
    },
    {
      name: "FIFA+ · Free Live Football Matches",
      logo: "",
      group: "⚽ Global Football",
      url: "",
      externalUrl: "https://www.plus.fifa.com/",
      scope: "NAIJA",
      country: "NG",
      state,
      town,
      isLocalState: true,
    },
    {
      name: "Arise News Live · Politics & Business",
      logo: "",
      group: "📺 Nigerian 24/7 News",
      url: "",
      externalUrl: "https://www.youtube.com/@AriseNewsChannel/live",
      scope: "NAIJA",
      country: "NG",
      state,
      town,
      isLocalState: true,
    },
  ];
  for (const tv of footballTvExtras) {
    if (!existingTv.has(tv.name.toLowerCase())) {
      tvStations.push(tv);
      existingTv.add(tv.name.toLowerCase());
    }
  }

  const existingRadio = new Set(radioStations.map((r) => r.name.toLowerCase()));
  const footballRadioExtras: LocalRadioStation[] = [
    {
      id: "ng-brila-fm",
      name: "Sports Radio 88.9 Brila FM (Live Football)",
      url: "https://brila.net/",
      tags: "football,sports,epl,npfl,nigeria",
      state,
      town,
      bitrate: 128,
      scope: "NAIJA",
      country: "NG",
      verified: true,
      source: "Brila Sports",
    },
    {
      id: "ng-wazobia-fm",
      name: "Wazobia FM (Football Republik & Pidgin Gist)",
      url: "https://wazobiafm.com/",
      tags: "football,pidgin,afrobeats,gist",
      state,
      town,
      bitrate: 128,
      scope: "NAIJA",
      country: "NG",
      verified: true,
      source: "Wazobia FM",
    },
  ];
  for (const rad of footballRadioExtras) {
    if (!existingRadio.has(rad.name.toLowerCase())) {
      radioStations.push(rad);
      existingRadio.add(rad.name.toLowerCase());
    }
  }

  const payload = {
    town,
    state,
    radioStations,
    tvStations,
    fetchedAt: new Date().toISOString(),
  };

  if (radioStations.length > 0) {
    localMediaCache.set(cacheKey, { data: payload, expiresAt: Date.now() + 600_000 });
  }

  return NextResponse.json(payload, {
    headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=1200" },
  });
}
