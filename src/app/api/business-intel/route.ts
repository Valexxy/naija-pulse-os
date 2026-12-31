import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";
import { callGroq } from "@/lib/agentic-ai";

export const dynamic = "force-dynamic";

interface RouteStep {
  instruction: string;
  distanceKm: number;
}

interface ExtractedLink {
  platform: string;
  url: string;
  snippet?: string;
}

interface BusinessIntelResult {
  phones: string[];
  whatTheyDo: string;
  directories: ExtractedLink[];
  socials: ExtractedLink[];
  routeGuide: {
    distanceKm: number;
    durationMin: number;
    summary: string;
    steps: RouteStep[];
  } | null;
}

const intelCache = new Map<string, { data: BusinessIntelResult; expiresAt: number }>();

const NIGERIA_DIRECTORIES = [
  "finelib.com",
  "businesslist.com.ng",
  "vconnect.com",
  "naijayellowpages.com",
  "nigeriagalleria.com",
  "ngcontacts.com",
  "connectnigeria.com",
  "nigerianbulletin.com",
];

const SOCIAL_DOMAINS: Array<{ domain: string; label: string }> = [
  { domain: "instagram.com", label: "Instagram" },
  { domain: "facebook.com", label: "Facebook" },
  { domain: "tiktok.com", label: "TikTok" },
  { domain: "x.com", label: "X / Twitter" },
  { domain: "twitter.com", label: "X / Twitter" },
  { domain: "linkedin.com", label: "LinkedIn" },
  { domain: "youtube.com", label: "YouTube" },
  { domain: "wa.me", label: "WhatsApp" },
];

const PHONE_RE = /(?:\+?234[\s-]?(?:\(0\)[\s-]?)?|0)(?:70|80|81|90|91|1|2)\d[\d\s-]{6,10}/g;

function extractPhones(text: string): string[] {
  const matches = text.match(PHONE_RE) || [];
  const cleaned = matches
    .map((m) => m.replace(/[^\d+]/g, ""))
    .filter((m) => m.length >= 10 && m.length <= 15);
  return Array.from(new Set(cleaned)).slice(0, 4);
}

async function fetchOsrmRoute(
  fromLat: number,
  fromLng: number,
  toLat: number,
  toLng: number
): Promise<BusinessIntelResult["routeGuide"]> {
  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${fromLng},${fromLat};${toLng},${toLat}?overview=false&steps=true`;
    const res = await fetch(url, { signal: AbortSignal.timeout(4000) });
    if (!res.ok) return null;
    const json = (await res.json()) as {
      routes?: Array<{
        distance?: number;
        duration?: number;
        legs?: Array<{
          summary?: string;
          steps?: Array<{
            name?: string;
            distance?: number;
            maneuver?: { type?: string; modifier?: string };
          }>;
        }>;
      }>;
    };
    const route = json.routes?.[0];
    if (!route) return null;
    const leg = route.legs?.[0];
    const steps: RouteStep[] = (leg?.steps || [])
      .slice(0, 8)
      .map((s) => {
        const action = [s.maneuver?.type, s.maneuver?.modifier].filter(Boolean).join(" ").replace(/_/g, " ");
        const road = s.name ? `onto ${s.name}` : "";
        return {
          instruction: `${action || "Continue"} ${road}`.trim(),
          distanceKm: Number((((s.distance || 0) / 1000)).toFixed(2)),
        };
      })
      .filter((s) => s.instruction.length > 2);

    return {
      distanceKm: Number((((route.distance || 0) / 1000)).toFixed(1)),
      durationMin: Math.max(1, Math.round((route.duration || 0) / 60)),
      summary: leg?.summary || "Primary road corridor",
      steps,
    };
  } catch {
    return null;
  }
}

async function searchDuckDuckGoHtml(query: string): Promise<Array<{ title: string; url: string; snippet: string }>> {
  try {
    const res = await fetch(`https://html.duckduckgo.com/html/?q=${encodeURIComponent(query)}`, {
      signal: AbortSignal.timeout(4500),
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; NaijaPulseOS/1.0)",
      },
    });
    if (!res.ok) return [];
    const html = await res.text();
    const $ = cheerio.load(html);
    const out: Array<{ title: string; url: string; snippet: string }> = [];
    $(".result").each((_, el) => {
      const a = $(el).find(".result__a").first();
      const title = a.text().trim();
      let href = a.attr("href") || "";
      if (href.includes("uddg=")) {
        try {
          const u = new URL(href.startsWith("http") ? href : `https:${href}`);
          href = u.searchParams.get("uddg") || href;
        } catch {}
      }
      const snippet = $(el).find(".result__snippet").text().trim();
      if (title && href.startsWith("http")) {
        out.push({ title, url: href, snippet });
      }
    });
    return out.slice(0, 10);
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const name = (searchParams.get("name") || "").trim().slice(0, 100);
  const category = (searchParams.get("category") || "Business").trim().slice(0, 60);
  const state = (searchParams.get("state") || "Nigeria").trim().slice(0, 50);
  const lga = (searchParams.get("lga") || "").trim().slice(0, 50);
  const address = (searchParams.get("address") || "").trim().slice(0, 160);
  const fromLat = Number(searchParams.get("fromLat"));
  const fromLng = Number(searchParams.get("fromLng"));
  const toLat = Number(searchParams.get("toLat"));
  const toLng = Number(searchParams.get("toLng"));

  if (!name) {
    return NextResponse.json({ ok: false, error: "Business name required" }, { status: 400 });
  }

  const cacheKey = `${name.toLowerCase()}::${state.toLowerCase()}::${fromLat.toFixed(2)},${fromLng.toFixed(2)}::${toLat.toFixed(2)},${toLng.toFixed(2)}`;
  const hit = intelCache.get(cacheKey);
  if (hit && Date.now() < hit.expiresAt) {
    return NextResponse.json({ ok: true, ...hit.data });
  }

  const placeHint = lga && lga !== state ? `${lga} ${state}` : state;
  const [dirResults, socialResults, routeGuide] = await Promise.all([
    searchDuckDuckGoHtml(`"${name}" ${placeHint} Nigeria phone OR address OR finelib OR businesslist OR vconnect`),
    searchDuckDuckGoHtml(`"${name}" ${state} Nigeria (site:instagram.com OR site:facebook.com OR site:tiktok.com OR site:x.com OR site:linkedin.com)`),
    Number.isFinite(fromLat) && Number.isFinite(fromLng) && Number.isFinite(toLat) && Number.isFinite(toLng)
      ? fetchOsrmRoute(fromLat, fromLng, toLat, toLng)
      : Promise.resolve(null),
  ]);

  const allText = [...dirResults, ...socialResults].map((r) => `${r.title} ${r.snippet}`).join(" ");
  const phones = extractPhones(allText);

  const directories: ExtractedLink[] = [];
  const socials: ExtractedLink[] = [];

  for (const r of [...dirResults, ...socialResults]) {
    const low = r.url.toLowerCase();
    const socialMatch = SOCIAL_DOMAINS.find((s) => low.includes(s.domain));
    if (socialMatch && !socials.some((s) => s.url === r.url)) {
      socials.push({ platform: socialMatch.label, url: r.url, snippet: r.snippet });
      continue;
    }
    const dirMatch = NIGERIA_DIRECTORIES.find((d) => low.includes(d));
    if (dirMatch && !directories.some((d) => d.url === r.url)) {
      directories.push({ platform: dirMatch, url: r.url, snippet: r.snippet });
    } else if (directories.length < 4 && !directories.some((d) => d.url === r.url)) {
      try {
        directories.push({ platform: new URL(r.url).hostname.replace(/^www\./, ""), url: r.url, snippet: r.snippet });
      } catch {}
    }
  }

  const firstSnippet = dirResults.find((r) => r.snippet.length > 35)?.snippet;
  const groqDesc =
    !firstSnippet
      ? await callGroq(
          `You are a Nigerian local business guide. In 2 concise sentences, describe what "${name}" (category: ${category}) at "${address || placeHint}, Nigeria" typically does or sells for visitors.`,
          `Describe ${name} (${category}) in ${placeHint}.`,
          { maxTokens: 130, temperature: 0.2 }
        ).catch(() => null)
      : null;

  const whatTheyDo =
    firstSnippet ||
    groqDesc ||
    `${name} operates in the ${category} sector in ${placeHint}, serving walk-in customers and local residents with ${category.toLowerCase()} products and services.`;

  const data: BusinessIntelResult = {
    phones,
    whatTheyDo,
    directories: directories.slice(0, 6),
    socials: socials.slice(0, 6),
    routeGuide,
  };

  intelCache.set(cacheKey, { data, expiresAt: Date.now() + 6 * 3600_000 });
  return NextResponse.json({ ok: true, ...data });
}
