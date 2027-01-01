import { NextRequest, NextResponse } from "next/server";
import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import {
  decodeHtmlEntities,
  extractVerifiedArticleParagraphs,
  hasTopicOverlap,
} from "@/lib/validation-engine";

export const dynamic = "force-dynamic";

const BOILERPLATE_RX = /^(read also|also read|advertisement|sponsored|follow us|subscribe|cookie|sign in|menu|share this|leave a reply|copyright|all rights reserved|click here|join our whatsapp|related news|trending now)/i;
const CAPTCHA_OR_JUNK_RX = /(unusual traffic from your computer|recaptcha|verify you are human|enable javascript|cloudflare|access denied|403 forbidden|robot check|automated queries|malware.*google)/i;

function isValidArticleBody(paras: string[], title: string, targetUrl = ""): boolean {
  if (paras.length < 2) return false;
  const joined = paras.join(" ");
  if (CAPTCHA_OR_JUNK_RX.test(joined)) return false;
  if (/\.gov\.ng/i.test(targetUrl)) return true;
  return hasTopicOverlap(title, joined);
}

function extractArticleImages(html: string, baseUrl?: string): string[] {
  const found = new Set<string>();
  const addUrl = (raw?: string) => {
    if (!raw) return;
    let u = raw.trim().replace(/&amp;/g, "&");
    if (u.startsWith("//")) u = `https:${u}`;
    else if (u.startsWith("/") && baseUrl) {
      try {
        u = new URL(u, baseUrl).href;
      } catch {
        return;
      }
    }
    if (!/^https?:\/\//i.test(u)) return;
    if (/(favicon|icon|logo|avatar|sprite|pixel|1x1|badge|ads|doubleclick|\.svg(\?|$))/i.test(u)) return;
    found.add(u);
  };

  for (const m of html.matchAll(/<meta[^>]+(?:property|name)=["'](?:og:image|og:image:secure_url|twitter:image|twitter:image:src)["'][^>]+content=["']([^"']+)["']/gi)) {
    addUrl(m[1]);
  }
  for (const m of html.matchAll(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image|twitter:image)["']/gi)) {
    addUrl(m[1]);
  }
  for (const m of html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)) {
    if (found.size >= 4) break;
    addUrl(m[1]);
  }
  return Array.from(found).slice(0, 4);
}

function extractViaReadability(html: string): string[] {
  try {
    const { document } = parseHTML(html);
    const reader = new Readability(document as unknown as Document);
    const article = reader.parse();
    if (!article?.textContent) return [];
    return article.textContent
      .split(/\n+/)
      .map((p) => p.replace(/\s+/g, " ").trim())
      .filter((p) => p.length >= 50 && !BOILERPLATE_RX.test(p))
      .slice(0, 20);
  } catch {
    return [];
  }
}

async function extractViaJinaReader(
  targetUrl: string,
  title: string
): Promise<{ paragraphs: string[]; images: string[] }> {
  try {
    const res = await fetch(`https://r.jina.ai/${targetUrl}`, {
      signal: AbortSignal.timeout(6500),
      headers: { Accept: "text/plain", "User-Agent": "NaijaPulseOS/3.0" },
      cache: "no-store",
    });
    if (!res.ok) return { paragraphs: [], images: [] };
    const text = await res.text();
    const images = Array.from(
      new Set(
        [...text.matchAll(/!\[[^\]]*\]\((https?:\/\/[^)\s]+)\)/g)]
          .map((m) => m[1])
          .filter(
            (u) =>
              !/(favicon|icon|logo|avatar|sprite|pixel|1x1|badge|ads|doubleclick|\.svg(\?|$))/i.test(
                u
              )
          )
      )
    ).slice(0, 4);
    const lines = text
      .split(/\n+/)
      .map((l) =>
        l
          .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
          .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
          .replace(/^#+\s*/, "")
          .replace(/\s+/g, " ")
          .trim()
      )
      .filter(
        (l) =>
          l.length >= 65 &&
          !/^(Title:|URL Source:|Markdown Content:|Published Time:|Warning:|Subscribe|Cookie|Sign in|Menu|Share|Follow us)/i.test(
            l
          )
      );
    // Find first paragraph that overlaps title, or take rich body paragraphs
    const startIdx = Math.max(
      0,
      lines.findIndex((l) => hasTopicOverlap(title, l))
    );
    return { paragraphs: lines.slice(startIdx, startIdx + 18), images };
  } catch {
    return { paragraphs: [], images: [] };
  }
}

async function resolveGoogleNewsUrl(gUrl: string): Promise<string> {
  try {
    const res = await fetch(gUrl, {
      signal: AbortSignal.timeout(4000),
      redirect: "follow",
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0 Safari/537.36",
      },
    });
    if (res.url && !res.url.includes("news.google.com")) return res.url;
    const html = await res.text();
    const m = html.match(/data-n-au="([^"]+)"/) || html.match(/<a[^>]+href="(https?:\/\/(?!news\.google)[^"]+)"/);
    return m?.[1] || gUrl;
  } catch {
    return gUrl;
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const url = (searchParams.get("url") ?? "").trim();
  const title = (searchParams.get("title") ?? "Live Signal").trim();
  const source = (searchParams.get("source") ?? "Naija Pulse").trim();

  if (!url || !url.startsWith("http")) {
    return NextResponse.json({
      title,
      source,
      url,
      paragraphs: ["Live signal loaded directly inside Naija Pulse OS."],
      comments: [],
      mode: "INLINE",
    });
  }

  // 1. Wikipedia pages -> use clean REST summary API
  if (url.includes("wikipedia.org")) {
    try {
      const curidMatch = url.match(/curid=(\d+)/);
      const slugMatch = url.match(/\/wiki\/([^#?]+)/);
      let apiUrl = "";
      if (curidMatch) {
        apiUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&pageids=${curidMatch[1]}&format=json`;
      } else if (slugMatch) {
        apiUrl = `https://en.wikipedia.org/w/api.php?action=query&prop=extracts&explaintext=1&titles=${slugMatch[1]}&format=json`;
      }
      if (apiUrl) {
        const res = await fetch(apiUrl, { signal: AbortSignal.timeout(4500) });
        if (res.ok) {
          const j = (await res.json()) as {
            extract?: string;
            query?: { pages?: Record<string, { extract?: string; title?: string }> };
          };
          const pageExtract = j.query?.pages
            ? Object.values(j.query.pages)[0]?.extract
            : j.extract;
          if (pageExtract) {
            return NextResponse.json({
              title,
              source: "Wikipedia Live",
              url,
              paragraphs: pageExtract.split(/\n+/).filter((p) => p.trim().length > 25).slice(0, 14),
              comments: [],
              mode: "WIKI",
            });
          }
        }
      }
    } catch {
      // fall through
    }
  }

  // 2. Reddit threads -> pull post selftext + top comments via .json
  if (url.includes("reddit.com/r/")) {
    try {
      const cleanUrl = url.split("?")[0].replace(/\/$/, "");
      const res = await fetch(`${cleanUrl}.json?limit=8`, {
        signal: AbortSignal.timeout(5000),
        headers: { "User-Agent": "NaijaPulseOS/3.0" },
      });
      if (res.ok) {
        const arr = (await res.json()) as Array<{
          data?: {
            children?: Array<{
              data?: {
                selftext?: string;
                body?: string;
                author?: string;
                score?: number;
              };
            }>;
          };
        }>;
        const postBody = arr[0]?.data?.children?.[0]?.data?.selftext?.trim();
        const comments = (arr[1]?.data?.children ?? [])
          .map((c) => ({
            author: c.data?.author ? `u/${c.data.author}` : "u/anon",
            score: c.data?.score ?? 0,
            body: (c.data?.body ?? "").trim(),
          }))
          .filter((c) => c.body && c.body !== "[deleted]")
          .slice(0, 8);

        return NextResponse.json({
          title,
          source: "Reddit r/Nigeria (In-App)",
          url,
          paragraphs: postBody
            ? postBody.split(/\n+/).filter(Boolean).slice(0, 6)
            : ["Community discussion thread loaded live inside Naija Pulse OS."],
          comments,
          mode: "REDDIT",
        });
      }
    } catch {
      // fall through
    }
  }

  // 3. Standard web article / resolved Google News link -> direct extract + Jina Reader full-article fallback
  const targetUrl = url.includes("news.google.com") ? await resolveGoogleNewsUrl(url) : url;
  if (!targetUrl.includes("news.google.com") && !targetUrl.includes("support.google.com")) {
    try {
      const res = await fetch(targetUrl, {
        signal: AbortSignal.timeout(5500),
        redirect: "follow",
        headers: {
          "User-Agent":
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0 Safari/537.36",
        },
      });
      if (res.ok) {
        const html = await res.text();
        const readParas = extractViaReadability(html);
        const { paragraphs } = extractVerifiedArticleParagraphs(html, title);
        const finalParas = isValidArticleBody(readParas, title, targetUrl)
          ? readParas
          : isValidArticleBody(paragraphs, title, targetUrl)
            ? paragraphs
            : [];
        if (finalParas.length >= 2) {
          return NextResponse.json({
            title: decodeHtmlEntities(title),
            source,
            url: targetUrl,
            paragraphs: finalParas,
            images: extractArticleImages(html, targetUrl),
            comments: [],
            mode: isValidArticleBody(readParas, title, targetUrl) ? "MOZILLA_READABILITY" : "ARTICLE",
          });
        }
      }
    } catch {}

    const jinaRes = await extractViaJinaReader(targetUrl, title);
    if (isValidArticleBody(jinaRes.paragraphs, title, targetUrl)) {
      return NextResponse.json({
        title: decodeHtmlEntities(title),
        source: "Verified Press Desk",
        url: targetUrl,
        paragraphs: jinaRes.paragraphs,
        images: jinaRes.images,
        comments: [],
        mode: "JINA_FULL_ARTICLE",
      });
    }

    // If direct scrape + Jina returned too little, pull live multi-source context about the story
    try {
      const [rssText, bskyJson] = await Promise.all([
        fetch(
          `https://news.google.com/rss/search?q=${encodeURIComponent(title + " Nigeria")}&hl=en-NG&gl=NG&ceid=NG:en`,
          { signal: AbortSignal.timeout(4000) }
        ).then((r) => (r.ok ? r.text() : "")),
        fetch(
          `https://public.api.bsky.app/xrpc/app.bsky.feed.searchPosts?q=${encodeURIComponent(title)}&limit=4`,
          { signal: AbortSignal.timeout(4000) }
        ).then((r) => (r.ok ? r.json() : null)),
      ]);
      const trendParas: string[] = [];
      const titles = [...rssText.matchAll(/<title><!\[CDATA\[(.*?)\]\]><\/title>|<title>(.*?)<\/title>/g)]
        .map((m) => decodeHtmlEntities((m[1] || m[2] || "").replace(/\s+-\s+[^-]+$/, "").trim()))
        .filter((t) => t.length > 15 && !/^google news$/i.test(t))
        .slice(0, 4);
      titles.forEach((t) => trendParas.push(`📰 Related Report: ${t}`));
      const posts = (bskyJson as { posts?: Array<{ record?: { text?: string }; author?: { handle?: string } }> } | null)?.posts ?? [];
      posts.forEach((p) => {
        if (p.record?.text) {
          trendParas.push(`💬 @${p.author?.handle || "social"}: ${p.record.text}`);
        }
      });
      if (trendParas.length > 0) {
        return NextResponse.json({
          title: decodeHtmlEntities(title),
          source: `${source} · Multi-Source Trend Brief`,
          url: targetUrl,
          paragraphs: trendParas,
          comments: [],
          mode: "TREND_MULTI_SOURCE",
        });
      }
    } catch {}
  }

  // 4. Google News wrapper or blocked publisher -> resolve direct publisher URLs & full summaries via Bing News RSS
  try {
    const cleanTopic = title.replace(/\s+-\s+[^-]+$/, "").trim();
    const bingUrl = `https://www.bing.com/news/search?q=${encodeURIComponent(cleanTopic)}&format=rss`;
    const bRes = await fetch(bingUrl, {
      signal: AbortSignal.timeout(5000),
      headers: { "User-Agent": "NaijaPulseOS/1.0" },
      cache: "no-store",
    });
    if (bRes.ok) {
      const xml = await bRes.text();
      const items = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
      const collected: string[] = [];
      let directUrl = "";

      for (const item of items.slice(0, 6)) {
        const rawTitle = decodeHtmlEntities(
          (item.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "")
            .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
            .replace(/<[^>]+>/g, " ")
            .trim()
        );
        const rawLink = decodeHtmlEntities((item.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "").trim());
        const urlMatch = rawLink.match(/[?&]url=([^&]+)/);
        const decodedLink = urlMatch ? decodeURIComponent(urlMatch[1]) : rawLink;

        const desc = decodeHtmlEntities(
          (item.match(/<description>([\s\S]*?)<\/description>/)?.[1] || "")
            .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
            .replace(/<[^>]+>/g, " ")
        )
          .replace(/\s+/g, " ")
          .trim();

        if (!hasTopicOverlap(cleanTopic, `${rawTitle} ${desc}`)) continue;
        if (!directUrl && decodedLink.startsWith("http")) directUrl = decodedLink;
        if (desc.length > 35) collected.push(desc);
      }

      if (directUrl) {
        try {
          const artRes = await fetch(directUrl, {
            signal: AbortSignal.timeout(4500),
            redirect: "follow",
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/125.0 Safari/537.36",
            },
          });
          if (artRes.ok) {
            const artHtml = await artRes.text();
            const { paragraphs: artParas, verifiedMatch } = extractVerifiedArticleParagraphs(artHtml, title);
            if (verifiedMatch && artParas.length >= 2) {
              return NextResponse.json({
                title: decodeHtmlEntities(title),
                source,
                url: directUrl,
                paragraphs: artParas,
                images: extractArticleImages(artHtml, directUrl),
                comments: [],
                mode: "ARTICLE",
              });
            }
          }
        } catch {}

        const jinaDirect = await extractViaJinaReader(directUrl, title);
        if (jinaDirect.paragraphs.length >= 2 || (jinaDirect.paragraphs.length === 1 && jinaDirect.paragraphs[0].length >= 180)) {
          return NextResponse.json({
            title: decodeHtmlEntities(title),
            source: "Verified Press Desk",
            url: directUrl,
            paragraphs: jinaDirect.paragraphs,
            images: jinaDirect.images,
            comments: [],
            mode: "ARTICLE",
          });
        }
      }

      // 4B. Try NewsData.io direct link + Jina Reader if Bing directUrl was unavailable
      const ndKey = process.env.NEWSDATA_API_KEY;
      if (ndKey) {
        try {
          const ndRes = await fetch(
            `https://newsdata.io/api/1/latest?apikey=${ndKey}&q=${encodeURIComponent(cleanTopic.slice(0, 55))}&country=ng&size=2`,
            { signal: AbortSignal.timeout(4500) }
          );
          if (ndRes.ok) {
            const nj = (await ndRes.json()) as { results?: Array<{ link?: string; description?: string; image_url?: string }> };
            const hit = nj.results?.[0];
            if (hit?.link) {
              const ndResJina = await extractViaJinaReader(hit.link, title);
              if (ndResJina.paragraphs.length >= 2) {
                return NextResponse.json({
                  title: decodeHtmlEntities(title),
                  source: "Verified Press Desk",
                  url: hit.link,
                  paragraphs: ndResJina.paragraphs,
                  images: ndResJina.images.length > 0 ? ndResJina.images : (hit.image_url ? [hit.image_url] : []),
                  comments: [],
                  mode: "ARTICLE",
                });
              }
            }
            if (hit?.description && hit.description.length > 140) {
              return NextResponse.json({
                title: decodeHtmlEntities(title),
                source,
                url: hit.link || url,
                paragraphs: [hit.description],
                comments: [],
                mode: "ARTICLE",
              });
            }
          }
        } catch {}
      }

      if (collected.length > 0) {
        return NextResponse.json({
          title,
          source,
          url: directUrl || url,
          paragraphs: collected,
          comments: [],
          mode: "LIVE BRIEF",
        });
      }
    }
  } catch {}

  return NextResponse.json({
    title,
    source,
    url,
    paragraphs: [
      `Headline captured live by Naija Pulse Swarm from ${source}.`,
      `Topic: ${title}`,
    ],
    comments: [],
    mode: "SYNTHESIS",
  });
}
