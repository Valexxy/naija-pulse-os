import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const eventId = (searchParams.get("eventId") ?? "").trim();
  const sportPath = (searchParams.get("sportPath") ?? "soccer/eng.1").trim();

  if (!eventId) {
    return NextResponse.json({ error: "Missing eventId" }, { status: 400 });
  }

  try {
    const res = await fetch(
      `https://site.api.espn.com/apis/site/v2/sports/${sportPath}/summary?event=${encodeURIComponent(
        eventId
      )}`,
      { signal: AbortSignal.timeout(5500) }
    );
    if (!res.ok) throw new Error(`ESPN Summary ${res.status}`);
    const data = (await res.json()) as {
      gameInfo?: {
        venue?: { fullName?: string };
        attendance?: number;
      };
      boxscore?: {
        teams?: Array<{
          team?: { shortDisplayName?: string };
          statistics?: Array<{ label?: string; displayValue?: string }>;
        }>;
      };
      keyEvents?: Array<{
        clock?: { displayValue?: string };
        text?: string;
        type?: { text?: string };
      }>;
      rosters?: Array<{
        team?: { shortDisplayName?: string };
        roster?: Array<{
          athlete?: { displayName?: string };
          position?: { abbreviation?: string };
          starter?: boolean;
        }>;
      }>;
    };

    const teamA = data.boxscore?.teams?.[0];
    const teamB = data.boxscore?.teams?.[1];
    const stats = (teamA?.statistics ?? []).slice(0, 7).map((st, idx) => ({
      label: st.label ?? "Stat",
      home: st.displayValue ?? "-",
      away: teamB?.statistics?.[idx]?.displayValue ?? "-",
    }));

    const keyEvents = (data.keyEvents ?? []).slice(0, 12).map((ev) => ({
      minute: ev.clock?.displayValue ?? "",
      text: ev.text ?? ev.type?.text ?? "",
    }));

    const lineups = (data.rosters ?? []).map((r) => ({
      team: r.team?.shortDisplayName ?? "Team",
      players: (r.roster ?? [])
        .filter((p) => p.starter)
        .slice(0, 11)
        .map((p) => ({
          name: p.athlete?.displayName ?? "Player",
          pos: p.position?.abbreviation ?? "",
        })),
    }));

    return NextResponse.json({
      venue: data.gameInfo?.venue?.fullName ?? "",
      attendance: data.gameInfo?.attendance ?? null,
      stats,
      keyEvents,
      lineups,
    });
  } catch {
    return NextResponse.json({
      venue: "",
      attendance: null,
      stats: [],
      keyEvents: [],
      lineups: [],
    });
  }
}
