import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const LEAGUE_MAP: Record<string, string> = {
  EPL: "eng.1",
  "LA LIGA": "esp.1",
  "SERIE A": "ita.1",
  UCL: "uefa.champions",
  NPFL: "nga.1",
};

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const league = (searchParams.get("league") ?? "EPL").toUpperCase();
  const code = LEAGUE_MAP[league] ?? "eng.1";

  try {
    const res = await fetch(
      `https://site.api.espn.com/apis/v2/sports/soccer/${code}/standings`,
      { signal: AbortSignal.timeout(5000) }
    );
    if (!res.ok) throw new Error(`Standings HTTP ${res.status}`);
    const data = (await res.json()) as {
      children?: Array<{
        standings?: {
          entries?: Array<{
            team?: {
              shortDisplayName?: string;
              abbreviation?: string;
              logos?: Array<{ href?: string }>;
            };
            stats?: Array<{ name?: string; displayValue?: string; value?: number }>;
          }>;
        };
      }>;
    };

    const entries = data.children?.[0]?.standings?.entries ?? [];
    const table = entries.slice(0, 12).map((ent, idx) => {
      const getStat = (name: string) =>
        ent.stats?.find((s) => s.name === name)?.displayValue ?? "0";
      return {
        rank: Number(getStat("rank")) || idx + 1,
        team: ent.team?.shortDisplayName ?? "Club",
        abbr: ent.team?.abbreviation ?? "CLB",
        logo: ent.team?.logos?.[0]?.href ?? "",
        played: getStat("gamesPlayed"),
        wins: getStat("wins"),
        draws: getStat("ties"),
        losses: getStat("losses"),
        gd: getStat("pointDifferential"),
        points: getStat("points"),
      };
    });

    return NextResponse.json({ league, table });
  } catch {
    return NextResponse.json({ league, table: [] });
  }
}
