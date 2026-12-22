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

interface EspnEvent {
  id: string;
  name: string;
  date: string;
  competitions?: Array<{
    venue?: { fullName?: string };
    competitors?: Array<{
      homeAway: "home" | "away";
      score?: string;
      form?: string;
      team?: {
        shortDisplayName?: string;
        abbreviation?: string;
        logo?: string;
      };
    }>;
    status?: {
      displayClock?: string;
      type?: {
        shortDetail?: string;
        state?: string;
      };
    };
  }>;
}

const LEAGUES = [
  { key: "NPFL", flag: "🇳🇬", sportPath: "soccer/nga.1" },
  { key: "EPL", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", sportPath: "soccer/eng.1" },
  { key: "LA LIGA", flag: "🇪🇸", sportPath: "soccer/esp.1" },
  { key: "UCL", flag: "🇪🇺", sportPath: "soccer/uefa.champions" },
  { key: "SERIE A", flag: "🇮🇹", sportPath: "soccer/ita.1" },
  { key: "BUNDESLIGA", flag: "🇩🇪", sportPath: "soccer/ger.1" },
  { key: "NBA", flag: "🏀", sportPath: "basketball/nba" },
  { key: "NFL", flag: "🏈", sportPath: "football/nfl" },
  { key: "TENNIS", flag: "🎾", sportPath: "tennis/atp" },
  { key: "UFC", flag: "🥊", sportPath: "mma/ufc" },
] as const;

function formatExactWatDate(isoDate?: string): string {
  if (!isoDate) return "TBA";
  try {
    return (
      new Date(isoDate).toLocaleString("en-NG", {
        timeZone: "Africa/Lagos",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }) + " WAT"
    );
  } catch {
    return "TBA";
  }
}

function getDateWindowParam(): string {
  const now = new Date();
  const past = new Date(now.getTime() - 7 * 86_400_000);
  const future = new Date(now.getTime() + 7 * 86_400_000);
  const fmt = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");
  return `${fmt(past)}-${fmt(future)}`;
}

function computeAiWinProb(homeForm: string, awayForm: string, isSoccer: boolean) {
  const scoreForm = (f: string) => {
    let s = 0;
    for (const ch of f.toUpperCase()) {
      if (ch === "W") s += 3;
      else if (ch === "D") s += 1;
    }
    return s;
  };
  const h = 10 + scoreForm(homeForm || "WDW");
  const a = 8 + scoreForm(awayForm || "DWL");
  if (!isSoccer) {
    const homeWinProb = Math.round((h / (h + a)) * 100);
    return {
      homeWinProb,
      drawProb: 0,
      awayWinProb: 100 - homeWinProb,
      xgHome: 0,
      xgAway: 0,
    };
  }
  const drawProb = 24;
  const rem = 100 - drawProb;
  const homeWinProb = Math.round((h / (h + a)) * rem);
  const awayWinProb = 100 - drawProb - homeWinProb;
  const xgHome = Number((1.05 + (homeWinProb / 100) * 1.4).toFixed(2));
  const xgAway = Number((0.85 + (awayWinProb / 100) * 1.3).toFixed(2));
  return { homeWinProb, drawProb, awayWinProb, xgHome, xgAway };
}

function mapEvents(
  events: EspnEvent[],
  leagueKey: string,
  flag: string,
  sportPath: string
) {
  const isSoccer = sportPath.startsWith("soccer");
  const mapped: Array<{
    id: string;
    league: string;
    flag: string;
    sportPath: string;
    name: string;
    date: string;
    exactWat: string;
    venue: string;
    statusText: string;
    state: string;
    home: { name: string; abbr: string; logo: string; score: string; form: string };
    away: { name: string; abbr: string; logo: string; score: string; form: string };
    ai: {
      homeWinProb: number;
      drawProb: number;
      awayWinProb: number;
      xgHome: number;
      xgAway: number;
    };
  }> = [];

  for (const ev of events.slice(0, 8)) {
    const comps = ev.competitions ?? [];
    // For UFC/Tennis events with multiple bouts/matches inside competitions, iterate up to 4 bouts
    const targetComps =
      !isSoccer && comps.length > 1 ? comps.slice(0, 4) : comps.slice(0, 1);

    for (let idx = 0; idx < targetComps.length; idx++) {
      const comp = targetComps[idx];
      const competitors = comp?.competitors ?? [];
      if (competitors.length < 2) continue;

      const home =
        competitors.find((c) => c.homeAway === "home") ?? competitors[0];
      const away =
        competitors.find((c) => c.homeAway === "away") ?? competitors[1];

      const homeName =
        home?.team?.shortDisplayName ||
        (home as unknown as { athlete?: { displayName?: string } })?.athlete
          ?.displayName ||
        "";
      const awayName =
        away?.team?.shortDisplayName ||
        (away as unknown as { athlete?: { displayName?: string } })?.athlete
          ?.displayName ||
        "";
      if (!homeName || !awayName) continue;

      const probs = computeAiWinProb(home?.form ?? "", away?.form ?? "", isSoccer);
      const state = comp?.status?.type?.state ?? "pre";
      const rawStatus = comp?.status?.type?.shortDetail ?? "";
      const exactWat = formatExactWatDate(ev.date);
      const statusText =
        state === "pre" || /scheduled/i.test(rawStatus)
          ? exactWat
          : state === "post"
            ? `FT · ${exactWat.split("·")[0]?.trim() ?? exactWat}`
            : rawStatus || "LIVE";

      mapped.push({
        id: targetComps.length > 1 ? `${ev.id}-${idx}` : ev.id,
        league: leagueKey,
        flag,
        sportPath,
        name: `${homeName} vs ${awayName}`,
        date: ev.date,
        exactWat,
        venue: comp?.venue?.fullName ?? "",
        statusText,
        state,
        home: {
          name: homeName,
          abbr: home?.team?.abbreviation ?? homeName.slice(0, 3).toUpperCase(),
          logo: home?.team?.logo ?? "",
          score: home?.score ?? "0",
          form: home?.form ?? "",
        },
        away: {
          name: awayName,
          abbr: away?.team?.abbreviation ?? awayName.slice(0, 3).toUpperCase(),
          logo: away?.team?.logo ?? "",
          score: away?.score ?? "0",
          form: away?.form ?? "",
        },
        ai: probs,
      });
    }
  }
  return mapped;
}

export async function GET() {
  const datesParam = getDateWindowParam();

  const [leagueResults, ngNewsRes] = await Promise.all([
    Promise.allSettled(
      LEAGUES.map(async (l) => {
        const r = await fetch(
          `https://site.api.espn.com/apis/site/v2/sports/${l.sportPath}/scoreboard?dates=${datesParam}`,
          { signal: AbortSignal.timeout(4500) }
        );
        let json = r.ok ? ((await r.json()) as { events?: EspnEvent[] }) : null;
        if (!json?.events || json.events.length === 0) {
          const r2 = await fetch(
            `https://site.api.espn.com/apis/site/v2/sports/${l.sportPath}/scoreboard`,
            { signal: AbortSignal.timeout(4000) }
          ).catch(() => null);
          if (r2 && r2.ok) {
            json = (await r2.json()) as { events?: EspnEvent[] };
          }
        }
        return { league: l, ok: Boolean(json?.events), json };
      })
    ),
    fetch(
      "https://news.google.com/rss/search?q=Super+Eagles+OR+Osimhen+OR+Lookman+OR+NPFL+OR+Premier+League+Nigeria+when:7d&hl=en-NG&gl=NG&ceid=NG:en",
      { signal: AbortSignal.timeout(4500) }
    ).catch(() => null),
  ]);

  let matches: ReturnType<typeof mapEvents> = [];
  for (const res of leagueResults) {
    if (res.status === "fulfilled" && res.value.ok && res.value.json?.events) {
      matches = matches.concat(
        mapEvents(
          res.value.json.events,
          res.value.league.key,
          res.value.league.flag,
          res.value.league.sportPath
        )
      );
    }
  }

  // Sort live first, then upcoming chronologically, then recent past newest-first
  matches.sort((a, b) => {
    const order: Record<string, number> = { in: 0, pre: 1, post: 2 };
    const diffOrder = (order[a.state] ?? 1) - (order[b.state] ?? 1);
    if (diffOrder !== 0) return diffOrder;
    const ta = new Date(a.date).getTime();
    const tb = new Date(b.date).getTime();
    return a.state === "post" ? tb - ta : ta - tb;
  });

  let headlines: Array<{ title: string; source: string; url: string }> = [];
  if (ngNewsRes && ngNewsRes.ok) {
    try {
      const xml = await ngNewsRes.text();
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
      headlines = arr.slice(0, 6).map((it) => ({
        title: stripHtml(it.title ?? ""),
        source:
          typeof it.source === "string"
            ? it.source
            : it.source?.["#text"] ?? "Sports NG",
        url: typeof it.link === "string" ? it.link : "https://news.google.com",
      }));
    } catch {}
  }

  return NextResponse.json({
    matches,
    headlines,
    fetchedAt: new Date().toISOString(),
  });
}
