import { NextRequest, NextResponse } from "next/server";
import { XMLParser } from "fast-xml-parser";
import { callGroq } from "@/lib/agentic-ai";
import { fetchNigeriaSectorFeeds } from "@/lib/nigeria-sector-feeds";

export const dynamic = "force-dynamic";

const xmlParser = new XMLParser({ ignoreAttributes: false });

export interface CredibleSourceItem {
  title: string;
  publisher: string;
  url: string;
  date: string;
  snippet: string;
  kind: "NEWS_1Y" | "WIKIPEDIA" | "RELIEFWEB";
}

export async function searchCredibleIntel1Year(
  query: string,
  state = "Nigeria",
  town = ""
): Promise<CredibleSourceItem[]> {
  const cleanQ = query.trim();
  if (!cleanQ) return [];

  const areaSuffix = town && town.toLowerCase() !== "nigeria" ? ` ${town}` : state && state.toLowerCase() !== "nigeria" ? ` ${state}` : "";
  const gnUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(`${cleanQ}${areaSuffix} Nigeria when:365d`)}&hl=en-NG&gl=NG&ceid=NG:en`;
  const wikiUrl = `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`${cleanQ} ${state}`)}&srlimit=4&format=json`;
  const reliefUrl = `https://api.reliefweb.int/v1/reports?appname=naijapulse&query[value]=${encodeURIComponent(cleanQ)}&filter[field]=country.iso3&filter[value]=NGA&limit=4&fields[include][]=title&fields[include][]=url&fields[include][]=date.created&fields[include][]=source.name`;

  const [gnRes, wikiRes, rwRes] = await Promise.allSettled([
    fetch(gnUrl, { signal: AbortSignal.timeout(4500), cache: "no-store" }).then((r) => (r.ok ? r.text() : "")),
    fetch(wikiUrl, { signal: AbortSignal.timeout(3500), cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
    fetch(reliefUrl, { signal: AbortSignal.timeout(3500), cache: "no-store" }).then((r) => (r.ok ? r.json() : null)),
  ]);

  const out: CredibleSourceItem[] = [];
  const seen = new Set<string>();

  if (gnRes.status === "fulfilled" && gnRes.value) {
    try {
      const parsed = xmlParser.parse(gnRes.value) as {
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
      for (const it of arr.slice(0, 12)) {
        const rawTitle = (it.title || "").trim();
        const url = (it.link || "").trim();
        if (!rawTitle || !url.startsWith("http")) continue;
        const pub =
          typeof it.source === "string"
            ? it.source
            : it.source?.["#text"] || rawTitle.split(" - ").pop() || "Verified News";
        const cleanTitle = rawTitle.replace(/\s+-\s+[^-]+$/, "").trim();
        const key = cleanTitle.toLowerCase().slice(0, 40);
        if (seen.has(key)) continue;
        seen.add(key);
        const dateStr = it.pubDate
          ? new Date(it.pubDate).toLocaleDateString("en-NG", { year: "numeric", month: "short", day: "numeric" })
          : "Past 12 months";
        out.push({
          title: cleanTitle,
          publisher: pub,
          url,
          date: dateStr,
          snippet: `${pub} · ${dateStr}`,
          kind: "NEWS_1Y",
        });
      }
    } catch {}
  }

  if (rwRes.status === "fulfilled" && rwRes.value?.data) {
    try {
      for (const r of rwRes.value.data as Array<{
        fields?: { title?: string; url?: string; date?: { created?: string }; source?: Array<{ name?: string }> };
      }>) {
        const title = r.fields?.title?.trim();
        const url = r.fields?.url?.trim();
        if (!title || !url) continue;
        const pub = r.fields?.source?.[0]?.name || "ReliefWeb / UN";
        const dateStr = r.fields?.date?.created
          ? new Date(r.fields.date.created).toLocaleDateString("en-NG", { year: "numeric", month: "short", day: "numeric" })
          : "Past 12 months";
        out.push({
          title,
          publisher: pub,
          url,
          date: dateStr,
          snippet: `${pub} Humanitarian Report · ${dateStr}`,
          kind: "RELIEFWEB",
        });
      }
    } catch {}
  }

  if (wikiRes.status === "fulfilled" && wikiRes.value?.query?.search) {
    try {
      for (const w of wikiRes.value.query.search as Array<{ pageid: number; title: string; snippet?: string }>) {
        const cleanSnip = (w.snippet || "").replace(/<[^>]+>/g, "").trim();
        out.push({
          title: w.title,
          publisher: "Wikipedia Reference",
          url: `https://en.wikipedia.org/?curid=${w.pageid}`,
          date: "Reference Archive",
          snippet: cleanSnip,
          kind: "WIKIPEDIA",
        });
      }
    } catch {}
  }

  try {
    const sectorRes = await fetchNigeriaSectorFeeds({ sector: "ALL", state, query: cleanQ });
    for (const s of sectorRes.items.slice(0, 5)) {
      const key = s.title.toLowerCase().slice(0, 40);
      if (seen.has(key)) continue;
      seen.add(key);
      out.unshift({
        title: s.title,
        publisher: `${s.sector} · ${s.source}`,
        url: s.url,
        date: new Date(s.publishedAt).toLocaleDateString("en-NG", {
          year: "numeric",
          month: "short",
          day: "numeric",
        }),
        snippet: s.summary,
        kind: s.sector === "NGO" ? "RELIEFWEB" : "NEWS_1Y",
      });
    }
  } catch {}

  return out.slice(0, 14);
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const state = (searchParams.get("state") || "Nigeria").trim();
  const town = (searchParams.get("town") || "").trim();

  if (!q) {
    return NextResponse.json({ ok: false, error: "Query is required" }, { status: 400 });
  }

  const sources = await searchCredibleIntel1Year(q, state, town);

  let answer = "";
  if (sources.length > 0) {
    const context = sources
      .slice(0, 8)
      .map((s, i) => `[${i + 1}] ${s.title} (${s.publisher}, ${s.date}) — ${s.snippet}`)
      .join("\n");
    const ai = await callGroq(
      `You are Naija Pulse OS Fact & Intelligence Analyst. Answer the user's question concisely in 3-5 crisp sentences using ONLY the verified sources below. Cite source numbers like [1], [2]. Do not invent facts or URLs. If the sources do not cover the exact question, say so honestly.`,
      `Question: ${q}\nLocation Context: ${town ? `${town}, ` : ""}${state}\n\nVerified Sources (Past 1 Year):\n${context}`,
      { model: "qwen/qwen3.8-27b", maxTokens: 320, temperature: 0.2 }
    );
    answer =
      ai ||
      `Found ${sources.length} verified records from the past 12 months matching "${q}". Review the linked sources below for full details.`;
  } else {
    answer = `No verified records were found in the past 1-year archive for "${q}". Try broader keywords or include the State name.`;
  }

  return NextResponse.json({
    ok: true,
    query: q,
    range: "365d",
    answer,
    sources,
    generatedAt: new Date().toISOString(),
  });
}
