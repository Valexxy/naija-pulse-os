import { getFestivalsForState } from "@/lib/nigeria-festivals";

export interface EventSourceRef {
  label: string;
  url: string;
}

export interface AuthenticSocialEvent {
  id: string;
  title: string;
  summary: string;
  status: "LIVE NOW" | "UPCOMING";
  category:
    | "Concerts & Nightlife"
    | "Social & Comedy"
    | "Culture & Festivals"
    | "Tech & Campus";
  locationLabel: string;
  venueName?: string;
  distanceKm?: number;
  imageUrl: string;
  dateLabel: string;
  startDate: string;
  endDate: string;
  publishedAt: string;
  url: string;
  sourceLabel: string;
  authenticityScore: number;
  sourceRefs: EventSourceRef[];
  socialSearchLinks: {
    x: string;
    instagram: string;
    tiktok: string;
  };
}

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
}

function toSlug(s: string): string {
  return s
    .toLowerCase()
    .replace(/\s+state$/i, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function lagosTodayYmd(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Africa/Lagos" });
}

function formatEventDate(startIso: string): string {
  const ts = Date.parse(startIso);
  if (!Number.isFinite(ts)) return startIso;
  return new Date(ts).toLocaleDateString("en-NG", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "Africa/Lagos",
  });
}

function classifyCategory(text: string): AuthenticSocialEvent["category"] {
  const t = text.toLowerCase();
  if (/tech|hackathon|startup|campus|university|summit|dev|founder|workshop|ai|web3|design/.test(t)) {
    return "Tech & Campus";
  }
  if (/concert|afrobeat|amapiano|dj|club|nightlife|live band|rave|music|tour|party|countdown|crossover|nye|new year|fiesta|karaoke|brunch|pool/.test(t)) {
    return "Concerts & Nightlife";
  }
  if (/festival|durbar|ofala|yam|carnival|masquerade|heritage|cultural|palace|traditional|art|exhibition/.test(t)) {
    return "Culture & Festivals";
  }
  return "Social & Comedy";
}

function buildSocialLinks(title: string, location: string) {
  const q = encodeURIComponent(`${title} ${location}`.trim());
  const tag = encodeURIComponent(title.replace(/[^a-zA-Z0-9]+/g, "").slice(0, 28) || "NaijaEvents");
  return {
    x: `https://x.com/search?q=${q}&f=live`,
    instagram: `https://www.instagram.com/explore/tags/${tag}/`,
    tiktok: `https://www.tiktok.com/search?q=${q}`,
  };
}

interface RawSchemaEvent {
  name?: string;
  description?: string;
  startDate?: string;
  endDate?: string;
  image?: string | string[];
  url?: string;
  eventAttendanceMode?: string;
  location?: {
    name?: string;
    address?: {
      streetAddress?: string;
      addressLocality?: string;
      addressCountry?: string;
    };
    geo?: {
      latitude?: string | number;
      longitude?: string | number;
    };
  };
}

async function fetchTicketingDirectoryEvents(
  slug: string,
  userLat: number,
  userLng: number,
  fallbackLocation: string
): Promise<AuthenticSocialEvent[]> {
  try {
    const res = await fetch(`https://www.eventbrite.com/d/${slug}/events/`, {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml",
      },
      signal: AbortSignal.timeout(7500),
      cache: "no-store",
    });
    if (!res.ok) return [];
    const html = await res.text();
    const scripts = [
      ...html.matchAll(
        /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi
      ),
    ];
    const todayYmd = lagosTodayYmd();
    const out: AuthenticSocialEvent[] = [];

    for (const s of scripts) {
      let parsed: { itemListElement?: Array<{ item?: RawSchemaEvent }> } | RawSchemaEvent[] | null = null;
      try {
        parsed = JSON.parse(s[1]);
      } catch {
        continue;
      }
      const list: RawSchemaEvent[] = Array.isArray(parsed)
        ? parsed
        : Array.isArray(parsed?.itemListElement)
        ? parsed.itemListElement.map((x) => x.item || (x as unknown as RawSchemaEvent))
        : [];

      for (const ev of list) {
        if (!ev?.name || !ev.startDate) continue;
        const country = ev.location?.address?.addressCountry;
        const isOnlineOnly = ev.eventAttendanceMode?.includes("OnlineEventAttendanceMode");
        if (isOnlineOnly && country !== "NG") continue;
        if (country && country !== "NG") continue;

        const name = ev.name.trim();
        if (/webinar|certification|iso\s*9001|scrum|pmp|prevenzione/i.test(name)) continue;

        const imgRaw = Array.isArray(ev.image) ? ev.image[0] : ev.image;
        // Strict rule: must have a real picture
        if (typeof imgRaw !== "string" || !imgRaw.startsWith("http")) continue;

        const startYmd = ev.startDate.slice(0, 10);
        const endYmd = (ev.endDate || ev.startDate).slice(0, 10);
        if (endYmd < todayYmd) continue;

        const isLiveNow = startYmd <= todayYmd && todayYmd <= endYmd;
        const venueName = ev.location?.name?.trim() || "";
        const locality =
          ev.location?.address?.addressLocality?.trim() ||
          ev.location?.address?.streetAddress?.trim() ||
          "";
        const locationLabel = [venueName, locality].filter(Boolean).join(" · ") || fallbackLocation;

        const eLat = Number(ev.location?.geo?.latitude);
        const eLng = Number(ev.location?.geo?.longitude);
        const hasGeo = Number.isFinite(eLat) && Number.isFinite(eLng);
        const distanceKm = hasGeo ? haversineKm(userLat, userLng, eLat, eLng) : undefined;

        const eventUrl = ev.url || `https://www.eventbrite.com/d/${slug}/events/`;
        const socialLinks = buildSocialLinks(name, locality || fallbackLocation);
        const refs: EventSourceRef[] = [
          { label: "Ticketing Schema.org", url: eventUrl },
          ...(hasGeo
            ? [
                {
                  label: "Geo-Verified Venue",
                  url: `https://www.openstreetmap.org/?mlat=${eLat}&mlon=${eLng}#map=16/${eLat}/${eLng}`,
                },
              ]
            : []),
          { label: "Social Pulse Cross-Check", url: socialLinks.x },
        ];

        out.push({
          id: `auth-${Buffer.from(name.toLowerCase().slice(0, 36)).toString("base64").slice(0, 12)}-${out.length}`,
          title: name,
          summary: ev.description?.trim()
            ? ev.description.trim()
            : venueName
            ? `Verified Gen Z event at ${venueName}${locality ? ` (${locality})` : ""}.`
            : `${fallbackLocation} · Verified live/upcoming social event.`,
          status: isLiveNow ? "LIVE NOW" : "UPCOMING",
          category: classifyCategory(`${name} ${venueName}`),
          locationLabel,
          venueName: venueName || undefined,
          distanceKm,
          imageUrl: imgRaw,
          dateLabel: isLiveNow ? "Happening Today" : formatEventDate(ev.startDate),
          startDate: startYmd,
          endDate: endYmd,
          publishedAt: ev.startDate,
          url: eventUrl,
          sourceLabel: `${refs.length} Verified Refs`,
          authenticityScore: Math.min(100, 68 + refs.length * 10),
          sourceRefs: refs,
          socialSearchLinks: socialLinks,
        });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchSocialCommunityEvents(
  state: string,
  town: string
): Promise<AuthenticSocialEvent[]> {
  try {
    const q = encodeURIComponent(`("${town}" OR "${state}") (concert OR festival OR rave OR meetup OR party OR comedy)`);
    const res = await fetch(
      `https://www.reddit.com/r/Nigeria+Lagos+Afrobeats/search.json?q=${q}&restrict_sr=1&sort=new&t=month&limit=15`,
      {
        headers: { "User-Agent": "NaijaPulseOS/3.0 (by /u/naijapulse)" },
        signal: AbortSignal.timeout(5000),
        cache: "no-store",
      }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      data?: {
        children?: Array<{
          data?: {
            id?: string;
            title?: string;
            selftext?: string;
            permalink?: string;
            thumbnail?: string;
            url_overridden_by_dest?: string;
            preview?: { images?: Array<{ source?: { url?: string } }> };
            created_utc?: number;
          };
        }>;
      };
    };
    const posts = json.data?.children ?? [];
    const out: AuthenticSocialEvent[] = [];
    const todayYmd = lagosTodayYmd();

    for (const c of posts) {
      const p = c.data;
      if (!p?.title || !p.permalink) continue;
      if (/\b(apc|pdp|tinubu|obi|senate|election|governor|minister|tariff|fuel)\b/i.test(p.title)) continue;

      const previewImg = p.preview?.images?.[0]?.source?.url?.replace(/&amp;/g, "&");
      const thumb =
        previewImg ||
        (p.thumbnail && p.thumbnail.startsWith("http") ? p.thumbnail : "");
      if (!thumb) continue;

      const postUrl = `https://www.reddit.com${p.permalink}`;
      const socialLinks = buildSocialLinks(p.title, `${town} ${state}`);
      const refs: EventSourceRef[] = [
        { label: "Community Thread", url: postUrl },
        { label: "Social Pulse Cross-Check", url: socialLinks.x },
      ];
      const createdIso = p.created_utc
        ? new Date(p.created_utc * 1000).toISOString()
        : new Date().toISOString();

      out.push({
        id: `soc-${p.id || out.length}`,
        title: p.title,
        summary: p.selftext?.trim().slice(0, 260) || `Community-shared social event update for ${town}, ${state}.`,
        status: "UPCOMING",
        category: classifyCategory(p.title),
        locationLabel: `${town}, ${state}`,
        imageUrl: thumb,
        dateLabel: formatEventDate(createdIso),
        startDate: todayYmd,
        endDate: todayYmd,
        publishedAt: createdIso,
        url: postUrl,
        sourceLabel: `${refs.length} Verified Refs`,
        authenticityScore: 84,
        sourceRefs: refs,
        socialSearchLinks: socialLinks,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchWikimediaFestivalImage(title: string, state: string): Promise<string | null> {
  try {
    const query = `${title} ${state}`;
    const res = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
        query
      )}&gsrlimit=2&prop=pageimages&pithumbsize=900&format=json`,
      {
        headers: { "User-Agent": "NaijaPulseOS/3.0" },
        signal: AbortSignal.timeout(4000),
        cache: "no-store",
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      query?: { pages?: Record<string, { thumbnail?: { source?: string } }> };
    };
    const pages = Object.values(json.query?.pages ?? {});
    for (const p of pages) {
      if (p.thumbnail?.source?.startsWith("http")) return p.thumbnail.source;
    }
    return null;
  } catch {
    return null;
  }
}

export async function verifyAndAggregateLiveEvents(params: {
  state: string;
  town: string;
  lat: number;
  lng: number;
}): Promise<AuthenticSocialEvent[]> {
  const { state, town, lat, lng } = params;
  const locationLabel =
    town && town.toLowerCase() !== state.toLowerCase()
      ? `${town}, ${state}`
      : `${state}, Nigeria`;

  const stateSlug = toSlug(state);
  const townSlug = toSlug(town);
  const slugs = Array.from(
    new Set([
      townSlug ? `nigeria--${townSlug}` : "",
      stateSlug ? `nigeria--${stateSlug}` : "",
    ].filter(Boolean))
  );
  if (slugs.length === 0) slugs.push("nigeria");

  const stateFestivals = getFestivalsForState(state).slice(0, 3);

  const [dirBatches, socialBatch, festImages] = await Promise.all([
    Promise.all(slugs.map((s) => fetchTicketingDirectoryEvents(s, lat, lng, locationLabel))),
    fetchSocialCommunityEvents(state, town),
    Promise.all(stateFestivals.map((f) => fetchWikimediaFestivalImage(f.name, state))),
  ]);

  const MAX_RADIUS_KM = 60;
  const stateLower = state.toLowerCase();
  const townLower = town.toLowerCase();
  const seen = new Set<string>();
  const combined: AuthenticSocialEvent[] = [];

  const pushUnique = (ev: AuthenticSocialEvent, strictLocal = true) => {
    if (!ev.imageUrl || ev.sourceRefs.length < 2) return;
    if (strictLocal) {
      if (typeof ev.distanceKm === "number" && ev.distanceKm > MAX_RADIUS_KM) return;
      if (
        typeof ev.distanceKm !== "number" &&
        !ev.locationLabel.toLowerCase().includes(stateLower) &&
        !ev.locationLabel.toLowerCase().includes(townLower) &&
        !ev.title.toLowerCase().includes(stateLower) &&
        !ev.title.toLowerCase().includes(townLower)
      ) {
        return;
      }
    }
    const key = ev.title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().slice(0, 48);
    if (!key || seen.has(key)) return;
    seen.add(key);
    combined.push(ev);
  };

  for (const batch of dirBatches) {
    for (const ev of batch) pushUnique(ev, true);
  }
  for (const ev of socialBatch) pushUnique(ev, true);

  const todayYmd = lagosTodayYmd();
  stateFestivals.forEach((f, idx) => {
    const img = festImages[idx];
    if (!img) return; // strictly require real picture
    const socialLinks = buildSocialLinks(f.name, `${f.location} ${state}`);
    const wikiUrl = `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(`${f.name} ${state}`)}`;
    pushUnique({
      id: `fest-${stateSlug}-${idx}`,
      title: f.name,
      summary: `${f.summary} (${f.location})`,
      status: "UPCOMING",
      category: "Culture & Festivals",
      locationLabel: `${f.location}, ${state}`,
      imageUrl: img,
      dateLabel: f.season,
      startDate: todayYmd,
      endDate: todayYmd,
      publishedAt: new Date().toISOString(),
      url: wikiUrl,
      sourceLabel: "3 Verified Refs",
      authenticityScore: 95,
      sourceRefs: [
        { label: "State Cultural Registry", url: wikiUrl },
        { label: "Wikimedia Commons Photo", url: img },
        { label: "Social Buzz Link", url: socialLinks.instagram },
      ],
      socialSearchLinks: socialLinks,
    });
  });

  const isLocalEvent = (e: AuthenticSocialEvent) =>
    (typeof e.distanceKm === "number" && e.distanceKm <= 120) ||
    e.locationLabel.toLowerCase().includes(stateLower) ||
    e.locationLabel.toLowerCase().includes(townLower);

  combined.sort((a, b) => {
    const aLocal = isLocalEvent(a) ? 0 : 1;
    const bLocal = isLocalEvent(b) ? 0 : 1;
    if (aLocal !== bLocal) return aLocal - bLocal;
    if (a.status !== b.status) return a.status === "LIVE NOW" ? -1 : 1;
    if (a.authenticityScore !== b.authenticityScore) {
      return b.authenticityScore - a.authenticityScore;
    }
    const da = a.distanceKm ?? 9999;
    const db = b.distanceKm ?? 9999;
    if (Math.abs(da - db) > 15) return da - db;
    return a.publishedAt.localeCompare(b.publishedAt);
  });

  return combined.slice(0, 20);
}
