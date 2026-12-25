import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export interface TownGistItem {
  id: string;
  title: string;
  source: string;
  url: string;
  tag: "EVENT" | "GIST" | "FASHION" | "CAMPUS";
  pubDate: string;
}

export async function GET(req: NextRequest) {
  const town = (req.nextUrl.searchParams.get("town") || "Lagos").trim();
  const state = (req.nextUrl.searchParams.get("state") || "Lagos").trim();

  const area = town.toLowerCase() === state.toLowerCase() ? town : `${town} OR ${state}`;
  const query = `(${area} OR Nigeria) (concert OR festival OR pop-up OR fashion OR nollywood OR afrobeats OR trending OR gist)`;
  const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}+when:5d&hl=en-NG&gl=NG&ceid=NG:en`;

  const items: TownGistItem[] = [];
  try {
    const res = await fetch(rssUrl, {
      headers: { "User-Agent": "NaijaPulseOS/1.0" },
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    });
    if (res.ok) {
      const xml = await res.text();
      const matches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
      for (const [idx, block] of matches.slice(0, 10).entries()) {
        const title = (
          block.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1] ||
          block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ||
          ""
        ).trim();
        const link = (block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "").trim();
        const pubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || "").trim();
        const source = (block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || "Town Pulse").trim();
        if (title && link) {
          const lower = title.toLowerCase();
          const tag: TownGistItem["tag"] = /concert|festival|event|show|party|pop-up|carnival/.test(lower)
            ? "EVENT"
            : /fashion|beauty|style|outfit|makeup|hair|glow/.test(lower)
              ? "FASHION"
              : /campus|unizik|unilag|uni|student/.test(lower)
                ? "CAMPUS"
                : "GIST";
          items.push({
            id: `tg-${idx}-${Date.now()}`,
            title: title.replace(/\s+-\s+[^-]+$/, ""),
            source,
            url: link,
            tag,
            pubDate: pubDate ? new Date(pubDate).toLocaleDateString("en-NG", { month: "short", day: "numeric" }) : "Today",
          });
        }
      }
    }
  } catch {}

  return NextResponse.json({
    ok: true,
    town,
    state,
    items,
  });
}
