import { XMLParser } from "fast-xml-parser";
import { NextResponse } from "next/server";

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

async function fetchRssTopic(q: string) {
  try {
    const res = await fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(
        q
      )}+when:7d&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(4500) }
    );
    if (!res.ok) return [];
    const xml = await res.text();
    const parsed = xmlParser.parse(xml) as {
      rss?: {
        channel?: {
          item?: Array<{
            title?: string;
            link?: string;
            source?: string | { "#text"?: string };
          }>;
        };
      };
    };
    const items = parsed?.rss?.channel?.item ?? [];
    const arr = Array.isArray(items) ? items : [items];
    return arr.slice(0, 6).map((it) => ({
      title: stripHtml(it.title ?? ""),
      source:
        typeof it.source === "string"
          ? it.source
          : it.source?.["#text"] ?? "Nigeria Live",
      url: typeof it.link === "string" ? it.link : "https://news.google.com",
    }));
  } catch {
    return [];
  }
}

export async function GET() {
  const year = new Date().getFullYear();

  const [street, campus, market, holidaysRes, arbeitnowRes, jobicyRes] =
    await Promise.allSettled([
      fetchRssTopic("Lagos OR Abuja traffic OR transport OR fuel Nigeria"),
      fetchRssTopic("JAMB OR WAEC OR NYSC OR ASUU OR UNILAG OR UNIZIK Nigeria"),
      fetchRssTopic("Nigeria market food prices OR inflation OR fuel price OR Naira"),
      fetch(`https://date.nager.at/api/v3/PublicHolidays/${year}/NG`, {
        signal: AbortSignal.timeout(4500),
      }),
      fetch("https://www.arbeitnow.com/api/job-board-api", {
        signal: AbortSignal.timeout(4500),
      }),
      fetch("https://jobicy.com/api/jobs?count=8", {
        signal: AbortSignal.timeout(4500),
      }),
    ]);

  let holidays: Array<{ date: string; name: string; localName: string }> = [];
  if (holidaysRes.status === "fulfilled" && holidaysRes.value.ok) {
    try {
      const raw = (await holidaysRes.value.json()) as Array<{
        date: string;
        name: string;
        localName: string;
      }>;
      const todayIso = new Date().toISOString().slice(0, 10);
      holidays = raw
        .filter((h) => h.date >= todayIso)
        .slice(0, 6);
      if (holidays.length === 0) holidays = raw.slice(-4);
    } catch {
      // ignore
    }
  }

  const workJobs: Array<{
    title: string;
    company: string;
    location: string;
    url: string;
    source: string;
  }> = [];

  if (arbeitnowRes.status === "fulfilled" && arbeitnowRes.value.ok) {
    try {
      const aJson = (await arbeitnowRes.value.json()) as {
        data?: Array<{
          title?: string;
          company_name?: string;
          location?: string;
          remote?: boolean;
          url?: string;
        }>;
      };
      (aJson.data ?? [])
        .filter((j) => j.remote)
        .slice(0, 5)
        .forEach((j) => {
          workJobs.push({
            title: j.title ?? "Remote Role",
            company: j.company_name ?? "Global Team",
            location: j.location || "Remote",
            url: j.url ?? "https://www.arbeitnow.com",
            source: "Arbeitnow",
          });
        });
    } catch {
      // ignore
    }
  }

  if (jobicyRes.status === "fulfilled" && jobicyRes.value.ok) {
    try {
      const jJson = (await jobicyRes.value.json()) as {
        jobs?: Array<{
          jobTitle?: string;
          companyName?: string;
          jobGeo?: string;
          url?: string;
        }>;
      };
      (jJson.jobs ?? []).slice(0, 5).forEach((j) => {
        workJobs.push({
          title: j.jobTitle ?? "Remote Role",
          company: j.companyName ?? "Global Team",
          location: j.jobGeo || "Worldwide",
          url: j.url ?? "https://jobicy.com",
          source: "Jobicy",
        });
      });
    } catch {
      // ignore
    }
  }

  const month = new Date().getMonth() + 1;
  const currentSeason =
    month === 12 || month <= 2
      ? {
          name: month === 12 ? "HARMATTAN + DETTY DECEMBER" : "PEAK HARMATTAN",
          desc: "Dry dusty NE trade winds, cool mornings, hot afternoons & peak festival/event season.",
        }
      : month >= 3 && month <= 5
        ? {
            name: "EARLY RAINY / HEAT TRANSITION",
            desc: "High humidity, early thunderstorms & strong solar irradiance windows.",
          }
        : month >= 6 && month <= 9
          ? {
              name: "PEAK RAINY SEASON",
              desc: "Heavy coastal & inland rainfall—watch flood/traffic alerts on major expressways.",
            }
          : {
              name: "LATE RAIN / HARMATTAN ONSET",
              desc: "Clearing skies, cooler nights & Q4 hustle sprint.",
            };

  return NextResponse.json({
    street: street.status === "fulfilled" ? street.value : [],
    campus: campus.status === "fulfilled" ? campus.value : [],
    market: market.status === "fulfilled" ? market.value : [],
    holidays,
    currentSeason,
    workJobs,
    fetchedAt: new Date().toISOString(),
  });
}
