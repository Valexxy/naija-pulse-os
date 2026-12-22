import { NextRequest, NextResponse } from "next/server";
import { callGroq } from "@/lib/agentic-ai";

export const dynamic = "force-dynamic";

export interface MatchCommentaryTurn {
  agent: "COACH TACTICO" | "STREET BANTER";
  text: string;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      homeTeam?: string;
      awayTeam?: string;
      homeScore?: string | number;
      awayScore?: string | number;
      statusText?: string;
      league?: string;
      homeWinProb?: number;
      awayWinProb?: number;
      userQuestion?: string;
    };

    const home = body.homeTeam || "Home FC";
    const away = body.awayTeam || "Away FC";
    const score = `${body.homeScore ?? 0} - ${body.awayScore ?? 0}`;
    const status = body.statusText || "LIVE";
    const league = body.league || "Football";
    const userQ = (body.userQuestion || "").trim();

    const sys = `You are generating a live Nigerian Football Watch-Party with 2 AI commentators reacting to a match:
1. "COACH TACTICO": sharp tactical football analyst (pressing, xG, midfield control, substitutions).
2. "STREET BANTER": hilarious, high-energy Nigerian Gen Z Pidgin/English fan banter reacting to the score and tactical take.

Return ONLY a valid JSON array of 3 objects:
[{"agent":"COACH TACTICO","text":"..."},{"agent":"STREET BANTER","text":"..."},{"agent":"COACH TACTICO","text":"..."}]
Keep each turn 1-2 crisp sentences.`;

    const prompt = `League: ${league}. Match: ${home} vs ${away}. Score: ${score} (${status}). Win Prob: ${home} ${body.homeWinProb ?? 50}% vs ${away} ${body.awayWinProb ?? 50}%.${
      userQ ? ` Fan asks: ${userQ}` : ""
    }`;

    const raw = await callGroq(sys, prompt, {
      model: "qwen/qwen3.8-27b",
      maxTokens: 360,
      temperature: 0.45,
    });

    let turns: MatchCommentaryTurn[] = [];
    if (raw) {
      const m = raw.match(/\[[\s\S]*\]/);
      if (m) {
        try {
          const parsed = JSON.parse(m[0]) as Array<Partial<MatchCommentaryTurn>>;
          turns = parsed
            .filter((t) => t.agent && t.text)
            .slice(0, 3)
            .map((t) => ({
              agent: t.agent === "STREET BANTER" ? "STREET BANTER" : "COACH TACTICO",
              text: String(t.text).trim(),
            }));
        } catch {}
      }
    }

    if (turns.length === 0) {
      turns = [
        {
          agent: "COACH TACTICO",
          text: `${home} vs ${away} (${score}, ${status}): Watch the half-space transitions — ${
            (body.homeWinProb ?? 50) >= (body.awayWinProb ?? 50) ? home : away
          } holds the tactical edge on expected threat.`,
        },
        {
          agent: "STREET BANTER",
          text: userQ
            ? `Omo! For "${userQ}" — this ${league} clash no dey carry last at all, tension full ground for ${home} vs ${away}!`
            : `Chai! ${home} ${score} ${away} — fans for viewing center don already hold heart for hand, next goal go scatter everywhere!`,
        },
        {
          agent: "COACH TACTICO",
          text: `Key watch in the next 15 minutes: fresh legs off the bench and set-piece delivery will decide this ${league} tie.`,
        },
      ];
    }

    return NextResponse.json({
      ok: true,
      engine: raw ? "Dual-Engine AI (Groq + Gemini)" : "Watch-Party Tactical Engine",
      turns,
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Commentary failed" }, { status: 500 });
  }
}
