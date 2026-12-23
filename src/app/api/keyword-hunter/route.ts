import { XMLParser } from "fast-xml-parser";
import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
});

export interface HuntedKeyword {
  keyword: string;
  region: string;
  traffic: string;
  whereUsed: string[];
  context: string;
  url: string;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const region = (searchParams.get("region") ?? "NG").toUpperCase();
  const customQ = (searchParams.get("q") ?? "").trim();
  const detailKw = (searchParams.get("detail") ?? "").trim();

  // Multi-source Keyword Deep Detail mode (Google News + Reddit + Wikipedia + DuckDuckGo)
  if (detailKw) {
    const cleanKw = detailKw.replace(/^#/, "").trim();
    const [gnDetail, rdDetail, wikiDetail, ddgDetail] = await Promise.allSettled([
      fetch(
        `https://news.google.com/rss/search?q=${encodeURIComponent(cleanKw)}+when:7d&hl=en-NG&gl=NG&ceid=NG:en`,
        { signal: AbortSignal.timeout(4500), cache: "no-store" }
      ).then((r) => (r.ok ? r.text() : "")),
      fetch(
        `https://www.reddit.com/search.json?q=${encodeURIComponent(cleanKw)}&sort=relevance&t=week&limit=4`,
        { signal: AbortSignal.timeout(4000), headers: { "User-Agent": "NaijaPulseOS/3.0" } }
      ).then((r) => (r.ok ? r.json() : null)),
      fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(cleanKw)}`,
        { signal: AbortSignal.timeout(3500) }
      ).then((r) => (r.ok ? r.json() : null)),
      fetch(
        `https://api.duckduckgo.com/?q=${encodeURIComponent(cleanKw)}&format=json&no_html=1&skip_disambig=1`,
        { signal: AbortSignal.timeout(3500) }
      ).then((r) => (r.ok ? r.json() : null)),
    ]);

    const articles: Array<{ title: string; url: string; source: string; pubDate: string }> = [];
    if (gnDetail.status === "fulfilled" && gnDetail.value) {
      const items = [...gnDetail.value.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 6);
      for (const m of items) {
        const block = m[1];
        const rawTitle =
          block.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/)?.[1] ||
          block.match(/<title>(.*?)<\/title>/)?.[1] ||
          "";
        const link = block.match(/<link>(.*?)<\/link>/)?.[1] || "";
        const pubDate = block.match(/<pubDate>(.*?)<\/pubDate>/)?.[1] || "";
        const src = block.match(/<source[^>]*>(.*?)<\/source>/)?.[1] || "News";
        const title = rawTitle.replace(/\s+-\s+[^-]+$/, "").trim();
        if (title) articles.push({ title, url: link, source: src, pubDate });
      }
    }

    const redditPosts: Array<{ title: string; subreddit: string; score: number; url: string }> = [];
    if (rdDetail.status === "fulfilled" && rdDetail.value?.data?.children?.length) {
      for (const ch of rdDetail.value.data.children.slice(0, 4)) {
        if (ch?.data?.title) {
          redditPosts.push({
            title: ch.data.title,
            subreddit: ch.data.subreddit_name_prefixed || "r/all",
            score: ch.data.score || 0,
            url: `https://www.reddit.com${ch.data.permalink || ""}`,
          });
        }
      }
    }

    const wikiExtract =
      wikiDetail.status === "fulfilled" && wikiDetail.value?.extract
        ? String(wikiDetail.value.extract)
        : "";
    const ddgAbstract =
      ddgDetail.status === "fulfilled" && ddgDetail.value?.AbstractText
        ? String(ddgDetail.value.AbstractText)
        : "";

    return NextResponse.json({
      keyword: detailKw,
      summary:
        wikiExtract ||
        ddgAbstract ||
        articles[0]?.title ||
        `Live rising search & social spike for "${cleanKw}" across ${region}.`,
      articles,
      redditPosts,
      hashtags: [
        `#${cleanKw.replace(/[^a-zA-Z0-9]/g, "")}`,
        `#${cleanKw.replace(/[^a-zA-Z0-9]/g, "")}NG`,
        "#NaijaPulse",
        "#TrendingNow",
      ],
      angles: [
        `🎬 Short-Form Video: Break down "${cleanKw}" in 45s using the latest headlines for TikTok / IG Reels.`,
        `🛍️ Commerce / Affiliate: Bundle search intent around "${cleanKw}" into WhatsApp Status & creator promos.`,
        `📰 News & Thread Hook: Post a 3-point verified summary citing ${articles[0]?.source || "Google Trends"} & Reddit discussions.`,
      ],
      fetchedAt: new Date().toISOString(),
    });
  }

  const geo = region === "AFRICA" ? "ZA" : region === "GLOBAL" ? "US" : region;

  const ndKey = process.env.NEWSDATA_API_KEY;
  const [gtRes, redditNgRes, redditAfRes, gnRes, ndRes] = await Promise.allSettled([
    fetch(`https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`, {
      signal: AbortSignal.timeout(4500),
      cache: "no-store",
    }),
    fetch("https://www.reddit.com/r/Nigeria/hot.json?limit=8", {
      signal: AbortSignal.timeout(4500),
      headers: { "User-Agent": "NaijaPulseOS/2.0" },
      cache: "no-store",
    }),
    fetch("https://www.reddit.com/r/Africa/hot.json?limit=6", {
      signal: AbortSignal.timeout(4500),
      headers: { "User-Agent": "NaijaPulseOS/2.0" },
      cache: "no-store",
    }),
    fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(
        customQ || (region === "NG" ? "Nigeria trending viral" : region === "AFRICA" ? "Africa trending viral" : "world trending")
      )}+when:1d&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(4500), cache: "no-store" }
    ),
    ndKey && region === "NG"
      ? fetch(`https://newsdata.io/api/1/latest?apikey=${ndKey}&country=ng&language=en`, {
          signal: AbortSignal.timeout(4500),
          cache: "no-store",
        }).then((r) => (r.ok ? r.json() : null))
      : Promise.resolve(null),
  ]);

  const keywords: HuntedKeyword[] = [];
  const seen = new Set<string>();

  if (gtRes.status === "fulfilled" && gtRes.value.ok) {
    try {
      const xml = await gtRes.value.text();
      const parsed = xmlParser.parse(xml) as {
        rss?: {
          channel?: {
            item?: Array<{
              title?: string;
              link?: string;
              "ht:approx_traffic"?: string;
              "ht:news_item"?:
                | { "ht:news_item_title"?: string; "ht:news_item_source"?: string }
                | Array<{ "ht:news_item_title"?: string; "ht:news_item_source"?: string }>;
            }>;
          };
        };
      };
      const items = parsed?.rss?.channel?.item ?? [];
      const arr = Array.isArray(items) ? items : [items];
      for (const it of arr.slice(0, 12)) {
        const kw = String(it.title ?? "").trim();
        if (!kw || seen.has(kw.toLowerCase())) continue;
        seen.add(kw.toLowerCase());
        const newsItem = Array.isArray(it["ht:news_item"])
          ? it["ht:news_item"][0]
          : it["ht:news_item"];
        const src = newsItem?.["ht:news_item_source"] || "Google Search";
        keywords.push({
          keyword: kw,
          region,
          traffic: it["ht:approx_traffic"] || "Rising",
          whereUsed: ["Google Search", src, "X / Social"],
          context: newsItem?.["ht:news_item_title"] || `Trending search spike in ${region}`,
          url: it.link || `https://trends.google.com/trends/explore?q=${encodeURIComponent(kw)}`,
        });
      }
    } catch {
      // ignore
    }
  }

  const parseReddit = async (res: PromiseSettledResult<Response>, label: string) => {
    if (res.status !== "fulfilled" || !res.value.ok) return;
    try {
      const json = (await res.value.json()) as {
        data?: {
          children?: Array<{
            data?: { title?: string; ups?: number; num_comments?: number; permalink?: string };
          }>;
        };
      };
      for (const c of json.data?.children ?? []) {
        const title = c.data?.title?.trim();
        if (!title) continue;
        const shortKw = title.split(/[:\-|]/)[0].trim().slice(0, 48);
        if (!shortKw || seen.has(shortKw.toLowerCase())) continue;
        seen.add(shortKw.toLowerCase());
        keywords.push({
          keyword: shortKw,
          region: label,
          traffic: `${c.data?.ups ?? 0}↑ · ${c.data?.num_comments ?? 0}💬`,
          whereUsed: [`Reddit ${label}`, "Community Forums"],
          context: title,
          url: `https://www.reddit.com${c.data?.permalink ?? ""}`,
        });
      }
    } catch {
      // ignore
    }
  };

  await Promise.all([parseReddit(redditNgRes, "r/Nigeria"), parseReddit(redditAfRes, "r/Africa")]);

  if (gnRes.status === "fulfilled" && gnRes.value.ok) {
    try {
      const xml = await gnRes.value.text();
      const parsed = xmlParser.parse(xml) as {
        rss?: { channel?: { item?: Array<{ title?: string; link?: string; source?: string | { "#text"?: string } }> } };
      };
      const items = parsed?.rss?.channel?.item ?? [];
      const arr = Array.isArray(items) ? items : [items];
      for (const it of arr.slice(0, 6)) {
        const t = String(it.title ?? "").trim();
        const kw = t.split(" - ")[0].trim().slice(0, 50);
        if (!kw || seen.has(kw.toLowerCase())) continue;
        seen.add(kw.toLowerCase());
        const src = typeof it.source === "string" ? it.source : it.source?.["#text"] ?? "News";
        keywords.push({
          keyword: kw,
          region,
          traffic: "Breaking",
          whereUsed: ["Google News", src],
          context: t,
          url: it.link || "https://news.google.com",
        });
      }
    } catch {
      // ignore
    }
  }

  if (ndRes.status === "fulfilled" && Array.isArray(ndRes.value?.results)) {
    for (const r of (ndRes.value.results as Array<{ title?: string; link?: string; source_name?: string }>).slice(0, 6)) {
      const t = String(r.title ?? "").trim();
      const kw = t.split(" - ")[0].trim().slice(0, 50);
      if (!kw || seen.has(kw.toLowerCase())) continue;
      seen.add(kw.toLowerCase());
      keywords.push({
        keyword: kw,
        region,
        traffic: "Live NewsData",
        whereUsed: ["NewsData NG", r.source_name || "NG Press"],
        context: t,
        url: r.link || "https://newsdata.io",
      });
    }
  }

  const hashtagged = keywords.slice(0, 18).map((k) => {
    const words = k.keyword
      .replace(/[^a-zA-Z0-9\s]/g, " ")
      .trim()
      .split(/\s+/)
      .slice(0, 3)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join("");
    return {
      ...k,
      keyword: `#${words || "NaijaTrend"}`,
    };
  });

  return NextResponse.json(
    { region, keywords: hashtagged },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    }
  );
}
