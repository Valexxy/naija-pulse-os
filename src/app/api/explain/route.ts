import { NextRequest, NextResponse } from "next/server";
import { callGroq } from "@/lib/agentic-ai";

export const dynamic = "force-dynamic";

interface ExplainCacheEntry {
  summary: string;
  culturalNote: string;
  visitorTip: string;
  image?: string;
  sourceUrl?: string;
  expiresAt: number;
}

const cache = new Map<string, ExplainCacheEntry>();

async function fetchWikipediaSummary(query: string): Promise<{
  extract?: string;
  thumbnail?: string;
  url?: string;
} | null> {
  try {
    const searchUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(
      query
    )}&srlimit=1&format=json&origin=*`;
    const sRes = await fetch(searchUrl, {
      signal: AbortSignal.timeout(3500),
      headers: { "User-Agent": "NaijaPulseOS/1.0" },
    });
    if (!sRes.ok) return null;
    const sJson = (await sRes.json()) as {
      query?: { search?: Array<{ title?: string }> };
    };
    const pageTitle = sJson.query?.search?.[0]?.title;
    if (!pageTitle) return null;

    const sumRes = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(pageTitle)}`,
      {
        signal: AbortSignal.timeout(3500),
        headers: { "User-Agent": "NaijaPulseOS/1.0" },
      }
    );
    if (!sumRes.ok) return null;
    const sum = (await sumRes.json()) as {
      extract?: string;
      thumbnail?: { source?: string };
      content_urls?: { desktop?: { page?: string } };
    };
    return {
      extract: sum.extract,
      thumbnail: sum.thumbnail?.source,
      url: sum.content_urls?.desktop?.page,
    };
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const title = (searchParams.get("title") || "").trim().slice(0, 120);
  const category = (searchParams.get("category") || "Cultural Spotlight").trim().slice(0, 60);
  const state = (searchParams.get("state") || "Nigeria").trim().slice(0, 60);

  if (!title) {
    return NextResponse.json({ ok: false, error: "Title required" }, { status: 400 });
  }

  const cacheKey = `${title.toLowerCase()}::${state.toLowerCase()}::${category.toLowerCase()}`;
  const hit = cache.get(cacheKey);
  if (hit && Date.now() < hit.expiresAt) {
    return NextResponse.json({ ok: true, title, category, state, ...hit });
  }

  const [wikiPrimary, wikiFallback] = await Promise.all([
    fetchWikipediaSummary(`${title} ${state} Nigeria`),
    fetchWikipediaSummary(`${title} Nigeria`),
  ]);
  const wiki = wikiPrimary?.extract ? wikiPrimary : wikiFallback;

  let groqNote: string | null = null;
  if (!wiki?.extract || wiki.extract.length < 140) {
    groqNote = await callGroq(
      `You are a Nigerian cultural & travel encyclopedist. Give a clear, accurate 2-sentence explanation of "${title}" (${category}) in ${state}, Nigeria, plus 1 short practical visitor tip. Never invent fake statistics.`,
      `Explain ${title} in ${state}, Nigeria.`,
      { maxTokens: 220, temperature: 0.2 }
    ).catch(() => null);
  }

  const summary =
    wiki?.extract ||
    groqNote ||
    `${title} is a recognized ${category.toLowerCase()} highlight in ${state}, Nigeria, celebrated locally for its heritage value, community identity, and visitor interest.`;

  const culturalNote =
    category.toLowerCase().includes("dish")
      ? `Traditional ${state} cuisine prepared with fresh regional ingredients and served at family gatherings, local bukas, and festivals.`
      : category.toLowerCase().includes("craft") || category.toLowerCase().includes("resource")
      ? `A signature economic & artisanal pillar of ${state}, supporting local trade, craftsmanship, and regional markets.`
      : `A landmark point of pride in ${state} connecting local history, community traditions, and modern Nigerian travel.`;

  const visitorTip =
    category.toLowerCase().includes("dish")
      ? `Best enjoyed fresh at reputable local kitchens or market-day food stalls in ${state}. Ask for spice level before ordering.`
      : `Visit during daylight hours, greet local hosts respectfully, and ask before taking close-up photos at heritage or community sites.`;

  const payload: ExplainCacheEntry = {
    summary,
    culturalNote,
    visitorTip,
    image: wiki?.thumbnail,
    sourceUrl: wiki?.url,
    expiresAt: Date.now() + 12 * 3600_000,
  };
  cache.set(cacheKey, payload);

  return NextResponse.json({
    ok: true,
    title,
    category,
    state,
    ...payload,
  });
}
