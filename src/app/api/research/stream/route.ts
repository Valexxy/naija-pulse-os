import { XMLParser } from "fast-xml-parser";
import { NextRequest } from "next/server";

export const dynamic = "force-dynamic";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
});

function stripHtml(input: unknown): string {
  if (typeof input !== "string") return "";
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function categorizeFinding(title: string): {
  bucket: "FINANCE & FX" | "TECH & HUSTLE" | "CULTURE & SOCIAL" | "POLICY & INFRA";
  sentiment: "BULLISH" | "HEATED" | "NEUTRAL";
} {
  const l = title.toLowerCase();
  let bucket:
    | "FINANCE & FX"
    | "TECH & HUSTLE"
    | "CULTURE & SOCIAL"
    | "POLICY & INFRA" = "CULTURE & SOCIAL";
  if (/naira|dollar|fx|cbn|bank|crypto|btc|inflation|tax|invest|stock|ngx|fintech/.test(l)) {
    bucket = "FINANCE & FX";
  } else if (/tech|ai|startup|remote|dev|software|app|funding|hackathon|solar|data/.test(l)) {
    bucket = "TECH & HUSTLE";
  } else if (/policy|visa|japa|govt|fuel|power|grid|election|senate|court|road/.test(l)) {
    bucket = "POLICY & INFRA";
  }

  let sentiment: "BULLISH" | "HEATED" | "NEUTRAL" = "NEUTRAL";
  if (/surge|launch|win|record|growth|expand|boost|raise|drop|new/.test(l)) {
    sentiment = "BULLISH";
  } else if (/crisis|crash|ban|protest|hike|delay|strike|scam|warn|risk/.test(l)) {
    sentiment = "HEATED";
  }
  return { bucket, sentiment };
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const query = (searchParams.get("q") || "Nigeria tech FX").trim().slice(0, 80);
  const city = (searchParams.get("city") || "Nigeria").trim();
  const category = (searchParams.get("category") || "ALL").trim();
  const horizon = (searchParams.get("horizon") || "7d").trim();

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          // stream closed
        }
      };

      const startTime = Date.now();
      const searchTerms = [query, city !== "All Nigeria" ? city : "Nigeria", category !== "ALL" ? category : ""]
        .filter(Boolean)
        .join(" ");

      send("phase", {
        agent: "NEWS-CRAWLER",
        status: "RUNNING",
        progress: 25,
        logEn: `Dispatching live query "${searchTerms}" (${horizon}) across Google News NG...`,
        logPidgin: `Agent don enter Google News NG dey find "${searchTerms}" (${horizon})...`,
      });

      const whenFilter = horizon === "24h" ? "+when:1d" : horizon === "7d" ? "+when:7d" : "+when:30d";
      const gnewsUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(
        searchTerms
      )}${whenFilter}&hl=en-NG&gl=NG&ceid=NG:en`;
      const redditUrl = `https://www.reddit.com/r/Nigeria/search.json?q=${encodeURIComponent(
        query
      )}&restrict_sr=1&sort=new&limit=6`;
      const hnUrl = `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(
        `${query} Nigeria`
      )}&tags=story&hitsPerPage=5`;
      const wikiUrl = `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(
        query
      )}&limit=3&namespace=0&format=json`;

      const [gnewsRes, redditRes, hnRes, wikiRes] = await Promise.allSettled([
        fetch(gnewsUrl, { signal: AbortSignal.timeout(5000) }),
        fetch(redditUrl, {
          signal: AbortSignal.timeout(5000),
          headers: { "User-Agent": "NaijaPulseOS/2.0" },
        }),
        fetch(hnUrl, { signal: AbortSignal.timeout(5000) }),
        fetch(wikiUrl, { signal: AbortSignal.timeout(4500) }),
      ]);

      const newsFindings: Array<{
        id: string;
        title: string;
        source: string;
        url: string;
        publishedAt: string;
        bucket: string;
        sentiment: string;
      }> = [];

      if (gnewsRes.status === "fulfilled" && gnewsRes.value.ok) {
        try {
          const xml = await gnewsRes.value.text();
          const parsed = xmlParser.parse(xml) as {
            rss?: {
              channel?: {
                item?: Array<{
                  title?: string;
                  link?: string;
                  pubDate?: string;
                  source?: string | { "#text"?: string };
                }>;
              };
            };
          };
          const items = parsed?.rss?.channel?.item ?? [];
          const arr = Array.isArray(items) ? items : [items];
          arr.slice(0, 8).forEach((item, idx) => {
            const title = stripHtml(item.title ?? "");
            if (!title) return;
            const cls = categorizeFinding(title);
            const srcName =
              typeof item.source === "string"
                ? item.source
                : item.source?.["#text"] ?? "Google News NG";
            newsFindings.push({
              id: `res-gn-${idx}`,
              title,
              source: srcName,
              url: typeof item.link === "string" ? item.link : "https://news.google.com",
              publishedAt: item.pubDate ?? new Date().toISOString(),
              bucket: cls.bucket,
              sentiment: cls.sentiment,
            });
          });
        } catch {
          // ignore
        }
      }

      send("phase", {
        agent: "NEWS-CRAWLER",
        status: "DONE",
        progress: 100,
        logEn: `Indexed ${newsFindings.length} live Nigerian news reports in ${Date.now() - startTime}ms`,
        logPidgin: `We don pack ${newsFindings.length} live Naija news inside net (${Date.now() - startTime}ms)`,
        findings: newsFindings,
      });

      send("phase", {
        agent: "SOCIAL-PULSE",
        status: "RUNNING",
        progress: 55,
        logEn: `Cross-checking Reddit r/Nigeria & Hacker News discussions...`,
        logPidgin: `Dey check wetin people dey yarn for Reddit r/Nigeria & Hacker News...`,
      });

      const socialFindings: Array<{
        id: string;
        title: string;
        platform: string;
        engagement: string;
        url: string;
      }> = [];

      if (redditRes.status === "fulfilled" && redditRes.value.ok) {
        try {
          const rJson = (await redditRes.value.json()) as {
            data?: {
              children?: Array<{
                data?: {
                  id?: string;
                  title?: string;
                  ups?: number;
                  num_comments?: number;
                  permalink?: string;
                };
              }>;
            };
          };
          for (const c of rJson.data?.children ?? []) {
            const d = c.data;
            if (!d?.title) continue;
            socialFindings.push({
              id: `res-rd-${d.id}`,
              title: d.title,
              platform: "Reddit r/Nigeria",
              engagement: `${d.ups ?? 0}↑ · ${d.num_comments ?? 0}💬`,
              url: `https://www.reddit.com${d.permalink ?? "/r/Nigeria"}`,
            });
          }
        } catch {
          // ignore
        }
      }

      if (hnRes.status === "fulfilled" && hnRes.value.ok) {
        try {
          const hJson = (await hnRes.value.json()) as {
            hits?: Array<{
              objectID: string;
              title?: string;
              points?: number;
              num_comments?: number;
              url?: string;
            }>;
          };
          for (const h of hJson.hits ?? []) {
            if (!h.title) continue;
            socialFindings.push({
              id: `res-hn-${h.objectID}`,
              title: h.title,
              platform: "Hacker News",
              engagement: `${h.points ?? 0} pts · ${h.num_comments ?? 0}💬`,
              url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
            });
          }
        } catch {
          // ignore
        }
      }

      send("phase", {
        agent: "SOCIAL-PULSE",
        status: "DONE",
        progress: 100,
        logEn: `Captured ${socialFindings.length} live community threads & sentiment signals`,
        logPidgin: `Gist check complete: ${socialFindings.length} hot community threads found`,
        social: socialFindings,
      });

      send("phase", {
        agent: "WIKI-CONTEXT",
        status: "RUNNING",
        progress: 75,
        logEn: `Pulling verified reference entities from Wikipedia OpenSearch...`,
        logPidgin: `Dey verify background facts from Wikipedia...`,
      });

      const wikiRefs: Array<{ title: string; url: string }> = [];
      if (wikiRes.status === "fulfilled" && wikiRes.value.ok) {
        try {
          const wJson = (await wikiRes.value.json()) as [string, string[], string[], string[]];
          const titles = wJson[1] ?? [];
          const urls = wJson[3] ?? [];
          titles.forEach((t, i) => {
            if (t && urls[i]) wikiRefs.push({ title: t, url: urls[i] });
          });
        } catch {
          // ignore
        }
      }

      // Compute category breakdown
      const counts: Record<string, number> = {};
      let bullish = 0;
      let heated = 0;
      for (const f of newsFindings) {
        counts[f.bucket] = (counts[f.bucket] ?? 0) + 1;
        if (f.sentiment === "BULLISH") bullish += 1;
        if (f.sentiment === "HEATED") heated += 1;
      }

      const overallMood =
        heated > bullish ? "HEATED / ALERT" : bullish > 0 ? "MOMENTUM / BULLISH" : "STEADY / WATCH";

      const totalLatency = Date.now() - startTime;

      send("complete", {
        query,
        city,
        category,
        horizon,
        totalLatencyMs: totalLatency,
        overallMood,
        categoryCounts: counts,
        wikiRefs,
        summaryEn: `Swarm scanned ${newsFindings.length} news reports + ${socialFindings.length} social threads for "${query}" in ${city} (${horizon}). Dominant mood: ${overallMood}.`,
        summaryPidgin: `Swarm check ${newsFindings.length} news + ${socialFindings.length} social gist for "${query}" inside ${city} (${horizon}). Street mood: ${overallMood}.`,
      });

      controller.close();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
