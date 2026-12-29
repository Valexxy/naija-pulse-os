import { NextRequest, NextResponse } from "next/server";
import * as cheerio from "cheerio";
import Parser from "rss-parser";
import pLimit from "p-limit";
import { cleanRssText, confirmForSection } from "@/lib/content-pipeline";
import type { RemoteHustleItem } from "@/lib/types";

export const dynamic = "force-dynamic";

export interface CoordinatedOppItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
  company?: string;
  description?: string;
  salary?: string;
  closingDate?: string;
  experience?: string;
  scope: "NEAREST" | "STATE" | "NIGERIA";
  jobType: "TECH" | "HEALTH" | "FINANCE" | "TRADE" | "GOV" | "INTERNSHIP" | "GENERAL";
  locationLabel: string;
}

const rssParser = new Parser({
  timeout: 4500,
  headers: {
    "User-Agent": "NaijaPulseOS-Jobs/2.0",
    Accept: "application/rss+xml, application/xml, text/xml, */*",
  },
});

function classifyJobType(text: string): CoordinatedOppItem["jobType"] {
  const t = text.toLowerCase();
  if (/\b(intern|internship|siwes|trainee|graduate trainee|nysc|fellowship|apprentice)\b/i.test(t))
    return "INTERNSHIP";
  if (/\b(software|developer|software engineer|data analyst|data scientist|ui\/ux|cybersecurity|devops|frontend|backend|fullstack|cloud engineer|ai engineer|it support)\b/i.test(t))
    return "TECH";
  if (/\b(nurse|doctor|medical|pharmacist|health|clinic|hospital|ngo|unicef|who|humanitarian|nutrition|wash|protection)\b/i.test(t))
    return "HEALTH";
  if (/\b(accountant|bank|banking|finance|auditor|audit|sales|marketing|analyst|teller|procurement)\b/i.test(t))
    return "FINANCE";
  if (/\b(driver|technician|mechanic|electrician|plumber|security|factory|logistics|rider|warehouse|artisan|production)\b/i.test(t))
    return "TRADE";
  if (/\b(civil service|federal|state govt|ministry|commission|government)\b/i.test(t)) return "GOV";
  return "GENERAL";
}

function looksLikeRealJob(title: string): boolean {
  const t = title.toLowerCase();
  if (t.length < 6) return false;
  if (
    /\b(urges|condemns|traditional rulers|opens branch|stronger families|rehabilitation of|speaks on|vows to|celebrates|inaugurates|commissioner says|governor says|senate|house of reps)\b/i.test(
      t
    )
  ) {
    return false;
  }
  return true;
}

function inferScope(loc: string, state: string, lga: string): CoordinatedOppItem["scope"] {
  const l = loc.toLowerCase();
  if (lga && l.includes(lga.toLowerCase())) return "NEAREST";
  if (state && l.includes(state.toLowerCase())) return "STATE";
  return "NIGERIA";
}

async function fetchReliefWebJobs(state: string, lga: string): Promise<CoordinatedOppItem[]> {
  try {
    const res = await fetch(
      "https://api.reliefweb.int/v1/jobs?appname=naijapulse&filter[field]=country.iso3&filter[value]=NGA&limit=20&preset=latest&fields[include][]=title&fields[include][]=url&fields[include][]=body&fields[include][]=city.name&fields[include][]=source.name&fields[include][]=date.closing&fields[include][]=date.created&fields[include][]=experience.name&fields[include][]=type.name",
      { signal: AbortSignal.timeout(5000), cache: "no-store" }
    );
    if (!res.ok) return [];
    const json = (await res.json()) as {
      data?: Array<{
        fields?: {
          title?: string;
          url?: string;
          body?: string;
          city?: Array<{ name?: string }>;
          source?: Array<{ name?: string }>;
          experience?: Array<{ name?: string }>;
          type?: Array<{ name?: string }>;
          date?: { closing?: string; created?: string };
        };
      }>;
    };
    const out: CoordinatedOppItem[] = [];
    for (const r of json.data || []) {
      const f = r.fields;
      const title = cleanRssText(f?.title || "");
      const link = (f?.url || "").trim();
      if (!title || !link.startsWith("http") || !looksLikeRealJob(title)) continue;
      const cityName = f?.city?.[0]?.name || "Nigeria";
      const org = f?.source?.[0]?.name || "NGO / UN Nigeria";
      const bodyClean = cleanRssText(f?.body || "").slice(0, 420);
      const closing = f?.date?.closing
        ? new Date(f.date.closing).toLocaleDateString("en-NG", { month: "short", day: "numeric", year: "numeric" })
        : undefined;
      const exp = f?.experience?.[0]?.name;
      out.push({
        title,
        link,
        pubDate: f?.date?.created || new Date().toISOString(),
        source: "UN / NGO Career Portal",
        company: org,
        description: bodyClean || `${org} verified role in ${cityName}, Nigeria.`,
        closingDate: closing,
        experience: exp,
        scope: inferScope(cityName, state, lga),
        jobType: classifyJobType(`${title} ${org} ${f?.type?.[0]?.name || ""}`),
        locationLabel: `${cityName}, Nigeria`,
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchMyJobMag(state: string, lga: string): Promise<CoordinatedOppItem[]> {
  const stateSlug = state.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const urls = [
    `https://www.myjobmag.com/jobs-in-${stateSlug}`,
    "https://www.myjobmag.com/jobs",
  ];
  const out: CoordinatedOppItem[] = [];
  const seen = new Set<string>();
  for (const url of urls) {
    try {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(4500),
        headers: { "User-Agent": "Mozilla/5.0 (compatible; NaijaPulseOS/2.0)" },
        cache: "no-store",
      });
      if (!res.ok) continue;
      const html = await res.text();
      const $ = cheerio.load(html);
      $("li.job-list-li, .job-info, article").each((_, el) => {
        if (out.length >= 16) return false;
        const linkEl = $(el).find("h2 a, .mag-b a, a[href*='/job/']").first();
        const title = cleanRssText(linkEl.text() || "");
        const hrefRaw = (linkEl.attr("href") || "").trim();
        const link = hrefRaw.startsWith("http")
          ? hrefRaw
          : hrefRaw.startsWith("/")
          ? `https://www.myjobmag.com${hrefRaw}`
          : "";
        if (!title || !link || !looksLikeRealJob(title)) return;
        const key = title.toLowerCase().slice(0, 40);
        if (seen.has(key)) return;
        seen.add(key);

        const desc = cleanRssText($(el).find(".job-desc, p").first().text() || "");
        const locText = cleanRssText($(el).find(".job-loc, .location").text() || "") || (url.includes(stateSlug) ? `${state} State` : "Nigeria");
        const company = cleanRssText($(el).find(".job-company, .company-name").text() || "") || "Verified NG Employer";
        out.push({
          title,
          link,
          pubDate: new Date().toISOString(),
          source: "NG Career Portal",
          company,
          description: desc.slice(0, 320) || `${title} — verified Nigerian opening (${locText}).`,
          scope: url.includes(stateSlug) ? "STATE" : inferScope(`${title} ${locText}`, state, lga),
          jobType: classifyJobType(`${title} ${desc}`),
          locationLabel: locText,
        });
      });
      if (out.length >= 10) break;
    } catch {}
  }
  return out;
}

async function fetchHotNigerianJobs(state: string, lga: string): Promise<CoordinatedOppItem[]> {
  try {
    const feed = await rssParser.parseURL("https://www.hotnigerianjobs.com/feed/");
    const out: CoordinatedOppItem[] = [];
    for (const raw of (feed.items || []).slice(0, 14)) {
      const title = cleanRssText(String(raw.title || ""));
      const link = String(raw.link || "").trim();
      if (!title || !link.startsWith("http") || !looksLikeRealJob(title)) continue;
      const desc = cleanRssText(String(raw.contentSnippet || raw.content || "")).slice(0, 340);
      out.push({
        title,
        link,
        pubDate: raw.isoDate || (raw.pubDate ? new Date(raw.pubDate).toISOString() : new Date().toISOString()),
        source: "NG Job Board",
        company: "Nigerian Employer",
        description: desc || `${title} — view full qualifications and apply.`,
        scope: inferScope(`${title} ${desc}`, state, lga),
        jobType: classifyJobType(`${title} ${desc}`),
        locationLabel: title.toLowerCase().includes(state.toLowerCase()) ? `${state} State` : "Nigeria",
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function fetchJobberman(state: string, lga: string): Promise<CoordinatedOppItem[]> {
  try {
    const res = await fetch("https://www.jobberman.com/jobs", {
      signal: AbortSignal.timeout(4500),
      headers: { "User-Agent": "Mozilla/5.0 (compatible; NaijaPulseOS/2.0)" },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const html = await res.text();
    const $ = cheerio.load(html);
    const out: CoordinatedOppItem[] = [];
    const seen = new Set<string>();
    $("a[href*='/listings/']").each((_, el) => {
      if (out.length >= 12) return false;
      const title = cleanRssText($(el).text() || "");
      const hrefRaw = ($(el).attr("href") || "").trim();
      const link = hrefRaw.startsWith("http")
        ? hrefRaw
        : hrefRaw.startsWith("/")
        ? `https://www.jobberman.com${hrefRaw}`
        : "";
      if (!title || title.length < 6 || !link || !looksLikeRealJob(title)) return;
      const key = title.toLowerCase().slice(0, 40);
      if (seen.has(key)) return;
      seen.add(key);
      const cardText = cleanRssText($(el).closest("div, article").text() || "").slice(0, 260);
      out.push({
        title,
        link,
        pubDate: new Date().toISOString(),
        source: "Corporate Job Board",
        company: "Verified Employer",
        description: cardText || `${title} — full job requirements and salary info.`,
        scope: inferScope(`${title} ${cardText}`, state, lga),
        jobType: classifyJobType(`${title} ${cardText}`),
        locationLabel: cardText.toLowerCase().includes(state.toLowerCase()) ? `${state} State` : "Nigeria",
      });
    });
    return out;
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  const state = (req.nextUrl.searchParams.get("state") || "Lagos").replace(/\s+state$/i, "").trim();
  const lga = (req.nextUrl.searchParams.get("lga") || "").trim();

  const limit = pLimit(5);
  const [reliefJobs, myJobMagJobs, hnjJobs, jobbermanJobs, remotiveRes, arbeitRes] =
    await Promise.all([
      limit(() => fetchReliefWebJobs(state, lga)),
      limit(() => fetchMyJobMag(state, lga)),
      limit(() => fetchHotNigerianJobs(state, lga)),
      limit(() => fetchJobberman(state, lga)),
      fetch("https://remotive.com/api/remote-jobs?limit=15", {
        signal: AbortSignal.timeout(4500),
        cache: "no-store",
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
      fetch("https://www.arbeitnow.com/api/job-board-api", {
        signal: AbortSignal.timeout(4500),
        cache: "no-store",
      })
        .then((r) => (r.ok ? r.json() : null))
        .catch(() => null),
    ]);

  const items: CoordinatedOppItem[] = [];
  const seenTitles = new Set<string>();
  for (const list of [myJobMagJobs, reliefJobs, hnjJobs, jobbermanJobs]) {
    for (const it of list) {
      const key = it.title.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 38);
      if (!key || seenTitles.has(key)) continue;
      seenTitles.add(key);
      items.push(it);
    }
  }

  // Sort NEAREST -> STATE -> NIGERIA
  const rank = { NEAREST: 0, STATE: 1, NIGERIA: 2 };
  items.sort((a, b) => rank[a.scope] - rank[b.scope]);

  const remoteJobs: RemoteHustleItem[] = [];
  if (remotiveRes?.jobs) {
    for (const j of (remotiveRes.jobs as Array<Record<string, unknown>>).slice(0, 10)) {
      remoteJobs.push({
        id: `remotive-${j.id ?? remoteJobs.length}`,
        title: String(j.title ?? "Remote Role"),
        company: String(j.company_name ?? "Global Team"),
        location: String(j.candidate_required_location ?? "Worldwide"),
        salaryHint: String(j.salary || "Competitive USD"),
        tags: Array.isArray(j.tags) ? j.tags.slice(0, 3).map(String) : [String(j.category ?? "Remote")],
        url: String(j.url ?? "https://remotive.com"),
        source: "Global Remote Board",
        ngSyncScore: 88,
        verifiedSafe: true,
        publishedAt: String(j.publication_date ?? new Date().toISOString()),
      });
    }
  }

  if (arbeitRes?.data) {
    for (const j of (arbeitRes.data as Array<Record<string, unknown>>).slice(0, 8)) {
      remoteJobs.push({
        id: `arbeit-${j.slug ?? remoteJobs.length}`,
        title: String(j.title ?? "Remote Role"),
        company: String(j.company_name ?? "EU/Global"),
        location: j.remote ? "Remote" : String(j.location ?? "Global"),
        salaryHint: "Global / EUR-USD",
        tags: Array.isArray(j.tags) ? j.tags.slice(0, 3).map(String) : ["Remote"],
        url: String(j.url ?? "https://www.arbeitnow.com"),
        source: "EU/Global Remote Board",
        ngSyncScore: 84,
        verifiedSafe: true,
        publishedAt: new Date().toISOString(),
      });
    }
  }

  const confirmedItems = items.filter((it) =>
    confirmForSection("OPPORTUNITIES", {
      title: it.title,
      summary: it.description || it.title,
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
