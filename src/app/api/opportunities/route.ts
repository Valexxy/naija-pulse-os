import { NextRequest, NextResponse } from "next/server";
import { confirmForSection } from "@/lib/content-pipeline";
import type { RemoteHustleItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const state = req.nextUrl.searchParams.get("state") || "Lagos";
  const city = req.nextUrl.searchParams.get("city") || state;

  const query = `(${city} OR ${state} OR Nigeria) (jobs OR recruitment OR scholarship OR grant OR NYSC OR "remote work")`;
  const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-NG&gl=NG&ceid=NG:en`;

  const [rssRes, remotiveRes, arbeitRes] = await Promise.allSettled([
    fetch(rssUrl, {
      headers: { "User-Agent": "NaijaPulseOS/1.0" },
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    }).then((r) => (r.ok ? r.text() : "")),
    fetch("https://remotive.com/api/remote-jobs?limit=15", {
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    }).then((r) => (r.ok ? r.json() : null)),
    fetch("https://www.arbeitnow.com/api/job-board-api", {
      signal: AbortSignal.timeout(5000),
      cache: "no-store",
    }).then((r) => (r.ok ? r.json() : null)),
  ]);

  const items: Array<{ title: string; link: string; pubDate: string; source: string }> = [];
  if (rssRes.status === "fulfilled" && rssRes.value) {
    const xml = rssRes.value;
    const matches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
    for (const item of matches.slice(0, 10)) {
      const title = (
        item.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1] ||
        item.match(/<title>([\s\S]*?)<\/title>/)?.[1] ||
        ""
      ).trim();
      const link = (item.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "").trim();
      const pubDate = (item.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || "").trim();
      const source = (item.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || "Nigeria Opportunities").trim();
      if (title && link) items.push({ title, link, pubDate, source });
    }
  }

  const remoteJobs: RemoteHustleItem[] = [];
  if (remotiveRes.status === "fulfilled" && remotiveRes.value?.jobs) {
    for (const j of (remotiveRes.value.jobs as Array<Record<string, unknown>>).slice(0, 10)) {
      remoteJobs.push({
        id: `remotive-${j.id ?? remoteJobs.length}`,
        title: String(j.title ?? "Remote Role"),
        company: String(j.company_name ?? "Global Team"),
        location: String(j.candidate_required_location ?? "Worldwide"),
        salaryHint: String(j.salary || "Competitive USD"),
        tags: Array.isArray(j.tags) ? j.tags.slice(0, 3).map(String) : [String(j.category ?? "Remote")],
        url: String(j.url ?? "https://remotive.com"),
        source: "Remotive",
        ngSyncScore: 88,
        verifiedSafe: true,
        publishedAt: String(j.publication_date ?? new Date().toISOString()),
      });
    }
  }

  if (arbeitRes.status === "fulfilled" && arbeitRes.value?.data) {
    for (const j of (arbeitRes.value.data as Array<Record<string, unknown>>).slice(0, 8)) {
      remoteJobs.push({
        id: `arbeit-${j.slug ?? remoteJobs.length}`,
        title: String(j.title ?? "Remote Role"),
        company: String(j.company_name ?? "EU/Global"),
        location: j.remote ? "Remote" : String(j.location ?? "Global"),
        salaryHint: "Global / EUR-USD",
        tags: Array.isArray(j.tags) ? j.tags.slice(0, 3).map(String) : ["Remote"],
        url: String(j.url ?? "https://www.arbeitnow.com"),
        source: "Arbeitnow",
        ngSyncScore: 84,
        verifiedSafe: true,
        publishedAt: new Date().toISOString(),
      });
    }
  }

  const confirmedItems = items.filter((it) =>
    confirmForSection("OPPORTUNITIES", {
      title: it.title,
      summary: it.title,
      url: it.link,
      source: it.source,
    }).ok
  );

  const confirmedJobs = remoteJobs.filter((j) =>
    confirmForSection("JOBS", {
      title: j.title,
      summary: `${j.company} ${j.location} ${j.tags.join(" ")}`,
      url: j.url,
      source: j.source,
    }).ok
  );

  return NextResponse.json(
    { items: confirmedItems, remoteJobs: confirmedJobs },
    { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } }
  );
}
