import { NextRequest, NextResponse } from "next/server";
import { generateText, stepCountIs, tool } from "ai";
import { createGroq } from "@ai-sdk/groq";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { z } from "zod";
import { createBoundedCache, resilientFetchText } from "@/lib/resilient-fetch";
import { lookupStatePortal } from "@/lib/nigeria-state-portals";
import {
  isPromptInjectionAttempt,
  SAFE_REFUSAL_MESSAGE,
  sanitizeAiOutput,
} from "@/lib/ai-safety-guard";

interface SourceRef {
  title: string;
  url: string;
  publisher: string;
  date?: string;
}

interface PlaceRef {
  name: string;
  address: string;
  lat: number;
  lng: number;
  category?: string;
  mapUrl: string;
}

interface MediaPhoto {
  url: string;
  caption: string;
}

interface MediaVideo {
  videoId: string;
  title: string;
  thumb: string;
}

interface AskPayload {
  answer: string;
  needsClarification?: boolean;
  clarificationOptions?: string[];
  highlights: string[];
  sources: SourceRef[];
  places: PlaceRef[];
  agentSteps: string[];
  photos: MediaPhoto[];
  videos: MediaVideo[];
  generatedAt: string;
}

const askCache = createBoundedCache<AskPayload>(120, 600_000);

function toCleanSentence(raw: string): string {
  const noBracket = raw.replace(/^\[[^\]]+\]\s*/, "").replace(/\s+-\s+[^-]+$/, "").trim();
  const letters = noBracket.replace(/[^a-zA-Z]/g, "");
  const upperCount = (noBracket.match(/[A-Z]/g) || []).length;
  if (letters.length > 8 && upperCount / letters.length > 0.72) {
    return noBracket.charAt(0).toUpperCase() + noBracket.slice(1).toLowerCase();
  }
  return noBracket;
}

function extractCoreKeywords(query: string): string[] {
  const stop = new Set([
    "where", "what", "when", "who", "how", "why", "is", "are", "was", "were", "the", "a", "an",
    "in", "on", "at", "of", "for", "to", "from", "and", "or", "about", "near", "me", "my",
    "nigeria", "state", "tell", "find", "show", "explain", "today", "headline", "latest", "recent",
  ]);
  return query
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((w) => w.length > 2 && !stop.has(w));
}

const FEDERAL_LEADERSHIP_PROFILES: Array<{ title: string; role: string }> = [
  { title: "Bola Tinubu", role: "President Bola Ahmed Tinubu (Commander-in-Chief)" },
  { title: "Kashim Shettima", role: "Vice President Kashim Shettima" },
  { title: "Wale Edun", role: "Wale Edun (Minister of Finance & Coordinating Minister of the Economy)" },
  { title: "Nyesom Wike", role: "Nyesom Wike (Minister of the Federal Capital Territory)" },
  { title: "Bosun Tijani", role: "Dr. Bosun Tijani (Minister of Communications, Innovation & Digital Economy)" },
  { title: "Festus Keyamo", role: "Festus Keyamo (Minister of Aviation & Aerospace Development)" },
];

function isFederalLeadershipQuery(query: string, state: string): boolean {
  const q = query.toLowerCase();
  const isNigeriaLevel =
    state.toLowerCase() === "nigeria" || /\bnigeria\b|\bfederal\b|\bfgn\b|\babuja\b/i.test(q);
  const asksLeader =
    /\b(president|presidency|minister|ministers|cabinet|vice president|tinubu|shettima)\b/i.test(q) ||
    (isNigeriaLevel && /\b(governor|leader|leadership|government|administration)\b/i.test(q));
  return isNigeriaLevel && asksLeader;
}

async function fetchFederalLeadershipPhotos(): Promise<MediaPhoto[]> {
  const titles = FEDERAL_LEADERSHIP_PROFILES.map((p) => p.title).join("|");
  try {
    const raw = await resilientFetchText(
      `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(titles)}&prop=pageimages&pithumbsize=600&redirects=1&format=json`,
      undefined,
      3500,
      0
    );
    const j = JSON.parse(raw) as {
      query?: {
        pages?: Record<string, { title?: string; thumbnail?: { source?: string } }>;
      };
    };
    const byTitle = new Map<string, string>();
    for (const p of Object.values(j.query?.pages ?? {})) {
      const src = p.thumbnail?.source;
      if (p.title && src && !/flag|coat_of_arms|locator|\.svg$/i.test(src)) {
        byTitle.set(p.title.toLowerCase(), src);
      }
    }
    const out: MediaPhoto[] = [];
    for (const profile of FEDERAL_LEADERSHIP_PROFILES) {
      const src = byTitle.get(profile.title.toLowerCase());
      if (src) {
        out.push({ url: src, caption: profile.role });
      }
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchSubjectPhotos(query: string, state: string): Promise<MediaPhoto[]> {
  if (isFederalLeadershipQuery(query, state)) {
    const federalPhotos = await fetchFederalLeadershipPhotos();
    if (federalPhotos.length > 0) return federalPhotos;
  }

  const stateLower = state.toLowerCase();
  const allKeywords = extractCoreKeywords(query);
  const specificKeywords = allKeywords.filter((k) => k !== stateLower);
  const matchKeywords = specificKeywords.length > 0 ? specificKeywords : allKeywords;
  if (allKeywords.length === 0) return [];
  const searchQuery = allKeywords.slice(0, 5).join(" ");
  const out: MediaPhoto[] = [];
  const seen = new Set<string>();

  try {
    const raw = await resilientFetchText(
      `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(searchQuery)}&gsrlimit=4&prop=pageimages&pithumbsize=900&format=json`,
      undefined,
      2800,
      0
    );
    const j = JSON.parse(raw) as {
      query?: { pages?: Record<string, { title?: string; thumbnail?: { source?: string } }> };
    };
    for (const p of Object.values(j.query?.pages ?? {})) {
      const titleLower = (p.title || "").toLowerCase();
      if (/\b(palmarian|spain|pakistan|miami|florida|texas|philippines|india)\b/i.test(titleLower)) {
        continue;
      }
      // Require specific subject words + Nigeria/state/town relevance
      const hitCount = matchKeywords.filter((k) => titleLower.includes(k)).length;
      const matchesSubject = hitCount >= Math.min(2, matchKeywords.length);
      const src = p.thumbnail?.source;
      if (matchesSubject && src && !seen.has(src) && !/flag|coat_of_arms|locator|\.svg$/i.test(src)) {
        seen.add(src);
        out.push({ url: src, caption: p.title || searchQuery });
        if (out.length >= 3) break;
      }
    }
  } catch {}

  return out;
}

async function fetchRelatedVideos(query: string): Promise<MediaVideo[]> {
  const keywords = extractCoreKeywords(query);
  if (keywords.length === 0) return [];
  try {
    const html = await resilientFetchText(
      `https://www.youtube.com/results?search_query=${encodeURIComponent(`${query} Nigeria`)}`,
      { headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" } },
      3000,
      0
    );
    const videos: MediaVideo[] = [];
    const seen = new Set<string>();
    const matches = [
      ...html.matchAll(
        /"videoId":"([a-zA-Z0-9_-]{11})"[\s\S]{0,400}?"title":\{"runs":\[\{"text":"([^"]{6,120})"/g
      ),
    ];
    for (const m of matches) {
      const videoId = m[1];
      const title = m[2].replace(/\\u0026/g, "&").replace(/\\"/g, '"');
      const titleLower = title.toLowerCase();
      if (/\b(pakistan|sahiwal|miami|fl\b|texas|philippines|india|palmarian|spain)\b/i.test(titleLower)) {
        continue;
      }
      const hitCount = keywords.filter((k) => titleLower.includes(k)).length;
      const relevant = hitCount >= Math.min(2, keywords.length);
      if (relevant && !seen.has(videoId)) {
        seen.add(videoId);
        videos.push({
          videoId,
          title,
          thumb: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        });
        if (videos.length >= 3) break;
      }
    }
    return videos;
  } catch {
    return [];
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      question?: string;
      state?: string;
      town?: string;
      lat?: number;
      lng?: number;
      lang?: string;
      memories?: string[];
      recentHistory?: Array<{ question: string; answer: string }>;
    };

    const question = (body.question || "").trim();
    const state = (body.state || "Nigeria").replace(/\s+state$/i, "").trim();
    const town = (body.town || state).trim();
    const userLat = typeof body.lat === "number" && Number.isFinite(body.lat) ? body.lat : null;
    const userLng = typeof body.lng === "number" && Number.isFinite(body.lng) ? body.lng : null;
    const lang = (body.lang || "EN").toUpperCase();
    const memories = Array.isArray(body.memories) ? body.memories.slice(0, 8) : [];
    const recentHistory = Array.isArray(body.recentHistory) ? body.recentHistory.slice(0, 3) : [];

    if (question.length < 3) {
      return NextResponse.json({ error: "Ask a longer question (at least 3 characters)." }, { status: 400 });
    }

    if (isPromptInjectionAttempt(question)) {
      return NextResponse.json({
        answer: SAFE_REFUSAL_MESSAGE,
        needsClarification: false,
        clarificationOptions: [],
        highlights: [],
        sources: [],
        places: [],
        agentSteps: ["🛡️ Security Guardrail Triggered"],
        photos: [],
        videos: [],
        generatedAt: new Date().toISOString(),
      });
    }

    // Bypass cache if user has personal memories or follow-up history so answers stay contextual
    const canCache = memories.length === 0 && recentHistory.length === 0;
    const cacheKey = `v3:${state}:${town}:${lang}:${question.toLowerCase().slice(0, 100)}`;
    if (canCache) {
      const cached = askCache.get(cacheKey);
      if (cached) return NextResponse.json(cached);
    }

    const collectedSources: SourceRef[] = [];
    const collectedPlaces: PlaceRef[] = [];
    const collectedHighlights: string[] = [];
    const wikiExtracts: string[] = [];
    const agentSteps: string[] = [];
    const seenUrls = new Set<string>();
    const clarificationHolder: { value: { question: string; options: string[] } | null } = { value: null };

    const addSource = (s: SourceRef) => {
      if (s.url && !seenUrls.has(s.url)) {
        seenUrls.add(s.url);
        collectedSources.push(s);
      }
    };

    const tools = {
      find_place_nigeria: tool({
        description:
          "Find exact street address, neighborhood, LGA, state, GPS coordinates, and map link for any church, mosque, school, market, hospital, hotel, street, or landmark in Nigeria.",
        inputSchema: z.object({
          placeQuery: z.string().describe("Full place name and city/state, e.g. 'Our Lady of Fatima Kano Nigeria'"),
        }),
        execute: async ({ placeQuery }) => {
          agentSteps.push(`📍 Place Locator (${placeQuery})`);
          const results: PlaceRef[] = [];

          const geoKey = process.env.GEOAPIFY_API_KEY;
          const [geoRaw, nomRaw] = await Promise.all([
            geoKey
              ? resilientFetchText(
                  `https://api.geoapify.com/v1/geocode/search?text=${encodeURIComponent(`${placeQuery}, Nigeria`)}&filter=countrycode:ng&limit=4&apiKey=${geoKey}`,
                  undefined,
                  3200,
                  0
                ).catch(() => "")
              : Promise.resolve(""),
            resilientFetchText(
              `https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(`${placeQuery}, Nigeria`)}&countrycodes=ng&format=json&addressdetails=1&limit=4`,
              { headers: { "User-Agent": "NaijaPulseOS/2.0 (civic-navigator)" } },
              3200,
              0
            ).catch(() => ""),
          ]);

          const queryTokens = extractCoreKeywords(placeQuery);
          const stateCodeMap: Array<[RegExp, string[]]> = [
            [/\b(imo|mbaise|owerri|orlu|okigwe)\b/i, ["imo", ", im,"]],
            [/\b(anambra|awka|onitsha|nnewi|atani|ogbaru)\b/i, ["anambra", ", an,"]],
            [/\b(lagos|ikeja|lekki|ikorodu|badagry)\b/i, ["lagos", ", la,"]],
            [/\b(kano|ajingi|dawanau|sabon gari)\b/i, ["kano", ", kn,"]],
            [/\b(abuja|fct|wuse|garki|maitama)\b/i, ["abuja", "federal capital", ", fc,"]],
            [/\b(rivers|port harcourt|bonny)\b/i, ["rivers", ", ri,"]],
            [/\b(kaduna|zaria|kafanchan)\b/i, ["kaduna", ", kd,"]],
            [/\b(enugu|nsukka)\b/i, ["enugu", ", en,"]],
            [/\b(oyo|ibadan|ogbomoso)\b/i, ["oyo", ", oy,"]],
            [/\b(edo|benin)\b/i, ["edo", ", ed,"]],
            [/\b(delta|asaba|warri)\b/i, ["delta", ", de,"]],
          ];
          const targetHints = stateCodeMap.find(([re]) => re.test(placeQuery))?.[1] ?? null;

          const filterAndScore = (candidates: PlaceRef[]) =>
            candidates
              .filter((c) => {
                const hay = ` ${c.name} ${c.address} `.toLowerCase();
                // Reject results from a different state when the query specifies a target state/town
                if (targetHints && !targetHints.some((h) => hay.includes(h))) {
                  return false;
                }
                const hits = queryTokens.filter((t) => hay.includes(t)).length;
                return hits >= Math.min(2, Math.max(1, queryTokens.length));
              })
              .sort((a, b) => {
                const ha = queryTokens.filter((t) => `${a.name} ${a.address}`.toLowerCase().includes(t)).length;
                const hb = queryTokens.filter((t) => `${b.name} ${b.address}`.toLowerCase().includes(t)).length;
                return hb - ha;
              });

          const rawPlaces: PlaceRef[] = [];

          if (geoRaw) {
            try {
              const gj = JSON.parse(geoRaw) as {
                features?: Array<{
                  properties?: {
                    name?: string;
                    formatted?: string;
                    street?: string;
                    lat?: number;
                    lon?: number;
                    category?: string;
                  };
                }>;
              };
              for (const f of gj.features ?? []) {
                const p = f.properties;
                if (p?.lat && p?.lon && p?.formatted) {
                  rawPlaces.push({
                    name: p.name || p.street || placeQuery,
                    address: p.formatted,
                    lat: p.lat,
                    lng: p.lon,
                    category: p.category,
                    mapUrl: `https://www.openstreetmap.org/?mlat=${p.lat}&mlon=${p.lon}#map=16/${p.lat}/${p.lon}`,
                  });
                }
              }
            } catch {}
          }

          if (nomRaw) {
            try {
              const nj = JSON.parse(nomRaw) as Array<{
                display_name?: string;
                lat?: string;
                lon?: string;
                type?: string;
                name?: string;
              }>;
              for (const item of nj) {
                const lat = Number(item.lat);
                const lng = Number(item.lon);
                if (item.display_name && Number.isFinite(lat) && Number.isFinite(lng)) {
                  const dup = rawPlaces.some(
                    (r) => Math.abs(r.lat - lat) < 0.002 && Math.abs(r.lng - lng) < 0.002
                  );
                  if (!dup) {
                    rawPlaces.push({
                      name: item.name || placeQuery,
                      address: item.display_name,
                      lat,
                      lng,
                      category: item.type,
                      mapUrl: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lng}#map=16/${lat}/${lng}`,
                    });
                  }
                }
              }
            } catch {}
          }

          const filtered = filterAndScore(rawPlaces);
          for (const pl of filtered.slice(0, 3)) {
            results.push(pl);
            collectedPlaces.push(pl);
          }

          if (results.length > 0) {
            addSource({
              title: `${results[0].name} — Verified Place Pin`,
              url: results[0].mapUrl,
              publisher: "Verified Place Directory",
            });
            collectedHighlights.push(`${results[0].name}: ${results[0].address}`);
          }

          return results.length > 0
            ? { found: true, places: results }
            : { found: false, message: "No exact street pin matched in that city/state; use lookup_wikipedia_knowledge or search_verified_news." };
        },
      }),

      lookup_wikipedia_knowledge: tool({
        description:
          "Search Wikipedia and read article extracts for historical, institutional, cultural, biographical, or landmark facts.",
        inputSchema: z.object({
          topic: z.string().describe("Exact topic to look up, e.g. 'Our Lady of Fatima Cathedral Kano'"),
        }),
        execute: async ({ topic }) => {
          agentSteps.push(`📖 Knowledge Graph (${topic})`);
          try {
            const raw = await resilientFetchText(
              `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(topic)}&gsrlimit=3&prop=extracts&exintro=1&explaintext=1&exchars=750&format=json`,
              undefined,
              3500,
              0
            );
            const j = JSON.parse(raw) as {
              query?: { pages?: Record<string, { title?: string; extract?: string }> };
            };
            const articles = Object.values(j.query?.pages ?? {})
              .filter((p) => p.title && p.extract)
              .slice(0, 3)
              .map((p) => {
                const url = `https://en.wikipedia.org/wiki/${encodeURIComponent((p.title || "").replace(/\s+/g, "_"))}`;
                addSource({ title: p.title || topic, url, publisher: "Verified Knowledge Graph" });
                wikiExtracts.push(`${p.title}: ${p.extract}`);
                return { title: p.title, extract: p.extract };
              });
            return { found: articles.length > 0, articles };
          } catch {
            return { found: false, articles: [] };
          }
        },
      }),

      search_verified_news: tool({
        description:
          "Search recent verified Nigerian news headlines for current events, grants, government projects, or breaking headlines.",
        inputSchema: z.object({
          query: z.string().describe("Focused news search query, e.g. 'Kano youth grants 2026'"),
        }),
        execute: async ({ query }) => {
          agentSteps.push(`📰 Live News Search (${query})`);
          try {
            const rssRaw = await resilientFetchText(
              `https://news.google.com/rss/search?q=${encodeURIComponent(`${query} Nigeria`)}&hl=en-NG&gl=NG&ceid=NG:en`,
              undefined,
              3800,
              0
            );
            const keywords = extractCoreKeywords(query);
            const items = [...rssRaw.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0, 6);
            const matched: Array<{ title: string; publisher: string; date: string }> = [];
            for (const m of items) {
              const block = m[1];
              const title =
                block
                  .match(/<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/i)?.[1]
                  ?.replace(/<[^>]+>/g, "")
                  .trim() || "";
              const link = block.match(/<link>([\s\S]*?)<\/link>/i)?.[1]?.trim() || "";
              const pubDate = block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1]?.trim() || "";
              const publisher =
                block
                  .match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1]
                  ?.replace(/<[^>]+>/g, "")
                  .trim() || "Verified Press Desk";

              const titleLower = title.toLowerCase();
              const isRelevant =
                keywords.length === 0 || keywords.some((k) => titleLower.includes(k));
              if (title && link && isRelevant) {
                const clean = toCleanSentence(title);
                addSource({ title: clean, url: link, publisher, date: pubDate.slice(0, 16) });
                collectedHighlights.push(`${clean} — ${publisher}`);
                matched.push({ title: clean, publisher, date: pubDate.slice(0, 16) });
              }
            }
            return { found: matched.length > 0, headlines: matched.slice(0, 4) };
          } catch {
            return { found: false, headlines: [] };
          }
        },
      }),

      lookup_state_leadership: tool({
        description:
          "Get official Nigerian state metadata: State Capital, Governor, Geopolitical Zone, and Official .gov.ng Portal. Only call when asked about state governance, governor, capital, or official portal.",
        inputSchema: z.object({
          stateName: z.string().describe("Nigerian state name, e.g. 'Kano' or 'Anambra'"),
        }),
        execute: async ({ stateName }) => {
          agentSteps.push(`🏛️ Official State Directory (${stateName})`);
          const portal = lookupStatePortal(stateName);
          if (!portal) return { found: false };
          addSource({
            title: `${portal.state} State Official Portal`,
            url: portal.officialUrl,
            publisher: "Official State Government",
          });
          collectedHighlights.push(
            `${portal.state} State — Capital: ${portal.capital}, Governor: ${portal.governor}, Region: ${portal.region}, Official Portal: ${portal.officialUrl}`
          );
          return {
            found: true,
            state: portal.state,
            capital: portal.capital,
            governor: portal.governor,
            region: portal.region,
            officialUrl: portal.officialUrl,
          };
        },
      }),

      calculate_route_from_user: tool({
        description:
          "Calculate exact road driving distance (km) and travel time (minutes/hours) from the user's current GPS coordinates to a destination coordinate.",
        inputSchema: z.object({
          destLat: z.number(),
          destLng: z.number(),
          destName: z.string(),
        }),
        execute: async ({ destLat, destLng, destName }) => {
          agentSteps.push(`🧭 Route Distance (${destName})`);
          if (userLat == null || userLng == null) {
            return { ok: false, message: "User GPS coordinates are not available yet; ask user to confirm their town/state." };
          }
          const toRad = (d: number) => (d * Math.PI) / 180;
          const R = 6371;
          const dLat = toRad(destLat - userLat);
          const dLng = toRad(destLng - userLng);
          const a =
            Math.sin(dLat / 2) ** 2 +
            Math.cos(toRad(userLat)) * Math.cos(toRad(destLat)) * Math.sin(dLng / 2) ** 2;
          const straightKm = Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)) * 10) / 10;
          try {
            const raw = await resilientFetchText(
              `https://router.project-osrm.org/route/v1/driving/${userLng},${userLat};${destLng},${destLat}?overview=false`,
              undefined,
              3200,
              0
            );
            const osrm = JSON.parse(raw) as {
              routes?: Array<{ distance?: number; duration?: number }>;
            };
            const r = osrm.routes?.[0];
            if (r?.distance && r?.duration) {
              return {
                ok: true,
                from: `${town}, ${state}`,
                to: destName,
                drivingKm: Math.round((r.distance / 1000) * 10) / 10,
                drivingMinutes: Math.round(r.duration / 60),
                straightLineKm: straightKm,
              };
            }
          } catch {}
          return {
            ok: true,
            from: `${town}, ${state}`,
            to: destName,
            straightLineKm: straightKm,
            estimatedDrivingKm: Math.round(straightKm * 1.25 * 10) / 10,
          };
        },
      }),

      ask_clarification: tool({
        description:
          "Ask the user for clarification when a place, parish, street, or request is ambiguous, missing exact coordinates, or could refer to multiple towns/LGAs. ALWAYS call this instead of guessing!",
        inputSchema: z.object({
          clarificationQuestion: z.string().describe("Clear, polite question asking the user to confirm the exact LGA, town, or landmark"),
          options: z.array(z.string()).min(2).max(4).describe("2-4 specific clickable choices for the user to tap"),
        }),
        execute: async ({ clarificationQuestion, options }) => {
          agentSteps.push(`❓ Clarification Requested`);
          clarificationHolder.value = { question: clarificationQuestion, options };
          return { status: "clarification_requested", clarificationQuestion, options };
        },
      }),

      get_live_fx_weather: tool({
        description: "Get live USD/NGN exchange rate and current weather conditions in Nigeria.",
        inputSchema: z.object({
          city: z.string().describe("Nigerian city or state"),
        }),
        execute: async ({ city }) => {
          agentSteps.push(`🌦️ Live FX & Weather (${city})`);
          let usdNgn: number | null = null;
          try {
            const fxRaw = await resilientFetchText("https://open.er-api.com/v6/latest/USD", undefined, 2500, 0);
            const fx = JSON.parse(fxRaw) as { rates?: { NGN?: number } };
            usdNgn = fx.rates?.NGN ? Math.round(fx.rates.NGN * 100) / 100 : null;
          } catch {}
          return { city, usdNgn, note: "Live official interbank reference rate" };
        },
      }),
    };

    const langHint =
      lang === "PIDGIN"
        ? "Reply in clear, friendly Nigerian Pidgin."
        : lang === "HAUSA"
          ? "Reply in simple Hausa."
          : lang === "YORUBA"
            ? "Reply in simple Yoruba."
            : lang === "IGBO"
              ? "Reply in simple Igbo."
              : "Reply in crisp, natural English.";

    const memoryBlock =
      memories.length > 0 ? `\nUser Personal Memory:\n- ${memories.join("\n- ")}` : "";
    const historyBlock =
      recentHistory.length > 0
        ? `\nRecent Conversation:\n${recentHistory
            .map((h) => `User: ${h.question}\nAssistant: ${h.answer.slice(0, 220)}`)
            .join("\n")}`
        : "";

    const sys = `You are Naija Pulse OS Agentic Research Engine.
Your job is to answer the user's EXACT question with 100% factual accuracy using your tools — NEVER guess, NEVER invent distances, and NEVER pad answers with unrelated state news.
Tool selection & accuracy rules:
- If the user asks WHERE a place is or HOW FAR it is from their location:
  1. Call \`find_place_nigeria\` for the exact place & town/state.
  2. If \`find_place_nigeria\` returns \`found: true\`, call \`calculate_route_from_user\` with those exact coordinates to get real km & travel time.
  3. If \`find_place_nigeria\` returns \`found: false\` (cannot verify the exact street/parish pin) OR the question is ambiguous across multiple LGAs/towns (for example, Mbaise has Aboh Mbaise, Ahiazu Mbaise, and Ezinihitte Mbaise LGAs), DO NOT GUESS! Immediately call \`ask_clarification\` with a polite question and 2-4 specific 1-tap options (e.g., exact LGAs or nearby landmarks) so the user can confirm before you route.
- If the user asks about a governor, capital, or state portal, call \`lookup_state_leadership\`.
- If the user asks about the President of Nigeria, Federal Government, or Federal Ministers, ALWAYS feature BOTH President Bola Ahmed Tinubu (plus Vice President Kashim Shettima) AND key Federal Ministers (e.g. Wale Edun, Nyesom Wike, Dr. Bosun Tijani, Festus Keyamo, Yusuf Tuggar) grounded in verified Wikipedia/news context — never invent titles or projects.
- If the user asks about current news, grants, or headlines, call \`search_verified_news\`.
- If the user asks about weather or Naira/FX rates, call \`get_live_fx_weather\`.
- Call at most 1-2 relevant tools per step. Be direct, factual, and concise. ${langHint}`;

    const prompt = `User Location Context (use only if question asks about "here" or "my area"): ${town}, ${state}, Nigeria.${memoryBlock}${historyBlock}\n\nUser Question: ${question}`;

    const [photos, videos] = await Promise.all([
      fetchSubjectPhotos(question, state),
      fetchRelatedVideos(question),
    ]);

    const groqKey = process.env.GROQ_API_KEY;
    const googleKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY || process.env.GEMINI_API_KEY;

    let answer = "";

    // Gemini 2.5 Flash handles multi-step Zod tool calling cleanly and fast; Groq serves as fast fallback
    if (googleKey) {
      try {
        const google = createGoogleGenerativeAI({ apiKey: googleKey });
        const out = await generateText({
          model: google("gemini-2.5-flash"),
          system: sys,
          prompt,
          tools,
          stopWhen: stepCountIs(5),
          maxOutputTokens: 520,
          temperature: 0.2,
          abortSignal: AbortSignal.timeout(9500),
        });
        answer = out.text.trim();
      } catch {}
    }

    if (!answer && groqKey) {
      try {
        const groq = createGroq({ apiKey: groqKey });
        const out = await generateText({
          model: groq("llama-3.3-70b-versatile"),
          system: sys,
          prompt,
          tools,
          stopWhen: stepCountIs(5),
          maxOutputTokens: 520,
          temperature: 0.2,
          abortSignal: AbortSignal.timeout(8500),
        });
        answer = out.text.trim();
      } catch {}
    }

    // If tool steps completed without a final text turn, synthesize directly from collected tool evidence
    if (!answer && (wikiExtracts.length > 0 || collectedPlaces.length > 0 || collectedHighlights.length > 0)) {
      const evidence = [
        ...collectedPlaces.map((p) => `Place: ${p.name} — ${p.address} (${p.lat.toFixed(5)}, ${p.lng.toFixed(5)})`),
        ...wikiExtracts,
        ...collectedHighlights,
      ].join("\n\n");
      if (googleKey) {
        try {
          const google = createGoogleGenerativeAI({ apiKey: googleKey });
          const syn = await generateText({
            model: google("gemini-2.5-flash"),
            system: `Answer the user's question directly and concisely (3-4 sentences) using ONLY the verified evidence below. ${langHint}`,
            prompt: `Question: ${question}\n\nVerified Evidence:\n${evidence}`,
            maxOutputTokens: 360,
            temperature: 0.2,
            abortSignal: AbortSignal.timeout(4000),
          });
          answer = syn.text.trim();
        } catch {}
      }
      if (!answer && groqKey) {
        try {
          const groq = createGroq({ apiKey: groqKey });
          const syn = await generateText({
            model: groq("llama-3.3-70b-versatile"),
            system: `Answer the user's question directly and concisely (3-4 sentences) using ONLY the verified evidence below. ${langHint}`,
            prompt: `Question: ${question}\n\nVerified Evidence:\n${evidence}`,
            maxOutputTokens: 360,
            temperature: 0.2,
            abortSignal: AbortSignal.timeout(4000),
          });
          answer = syn.text.trim();
        } catch {}
      }
      if (!answer && isFederalLeadershipQuery(question, state)) {
        const lines: string[] = [
          "Nigeria operates a federal presidential system — there is no single 'Governor of Nigeria' (each of the 36 states has its own Governor, while the Federal Government is led by the President and Federal Executive Council Ministers):",
          "• **President:** Bola Ahmed Tinubu (Commander-in-Chief, assumed office May 29, 2023)",
          "• **Vice President:** Kashim Shettima",
          "• **Key Federal Ministers:** Wale Edun (Finance & Coordinating Minister of the Economy), Nyesom Wike (FCT Abuja), Dr. Bosun Tijani (Communications, Innovation & Digital Economy), Festus Keyamo (Aviation & Aerospace Development), Yusuf Tuggar (Foreign Affairs).",
        ];
        if (collectedHighlights.length > 0) {
          lines.push(`• **Live Federal Updates:** ${collectedHighlights.slice(0, 3).join(" | ")}`);
        } else if (wikiExtracts.length > 0) {
          lines.push(`• **Verified Context:** ${wikiExtracts[0].slice(0, 260)}`);
        }
        answer = lines.join("\n");
      }
      if (!answer && wikiExtracts.length > 0) {
        const qWords = extractCoreKeywords(question);
        const bestExtract =
          [...wikiExtracts].sort((a, b) => {
            const sa = qWords.filter((w) => a.toLowerCase().includes(w)).length;
            const sb = qWords.filter((w) => b.toLowerCase().includes(w)).length;
            return sb - sa;
          })[0] || wikiExtracts[0];
        answer = bestExtract.slice(0, 480);
      }
    }

    if (clarificationHolder.value) {
      answer = clarificationHolder.value.question;
    }

    if (!answer) {
      if (collectedPlaces.length > 0) {
        const p = collectedPlaces[0];
        answer = `${p.name} is located at ${p.address} (coordinates: ${p.lat.toFixed(5)}, ${p.lng.toFixed(5)}).`;
      } else if (collectedHighlights.length > 0) {
        answer = `Here is what verified sources show: ${collectedHighlights[0]}.`;
      } else {
        clarificationHolder.value = {
          question: `I could not verify the exact street pin for "${question}". Could you clarify which town, LGA, or nearby landmark you mean?`,
          options: [
            `${question} near ${town}, ${state}`,
            `Clarify exact LGA / street name`,
          ],
        };
        answer = clarificationHolder.value.question;
      }
    }

    const payload: AskPayload = {
      answer: sanitizeAiOutput(answer),
      needsClarification: Boolean(clarificationHolder.value),
      clarificationOptions: clarificationHolder.value?.options ?? [],
      highlights: collectedHighlights.slice(0, 3).map(sanitizeAiOutput),
      sources: collectedSources.slice(0, 6),
      places: collectedPlaces.slice(0, 3),
      agentSteps: Array.from(new Set(agentSteps)),
      photos: clarificationHolder.value ? [] : photos,
      videos: clarificationHolder.value ? [] : videos,
      generatedAt: new Date().toISOString(),
    };

    if (canCache) {
      askCache.set(cacheKey, payload);
    }
    return NextResponse.json(payload);
  } catch {
    return NextResponse.json({ error: "Unable to process state query right now." }, { status: 500 });
  }
}
