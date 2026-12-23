import { NextRequest, NextResponse } from "next/server";
import { getIntelDb } from "@/lib/intel-db";
import { getWatClock } from "@/lib/xp-engine";

export const dynamic = "force-dynamic";

export interface PollQuestion {
  id: string;
  category: "POWER" | "TRAFFIC" | "FUEL" | "WEATHER" | "MARKET" | "SECURITY";
  question: string;
  options: Array<{ id: string; label: string; crowdKind: "TRAFFIC" | "FUEL" | "POWER_ON" | "POWER_OFF" | "CLEAR" | "FLOOD" }>;
}

function buildTimeAwareQuestions(town: string, state: string): PollQuestion[] {
  const wat = getWatClock();
  const area = town && state && town.toLowerCase() !== state.toLowerCase() ? `${town}, ${state}` : town || state || "your area";

  const shared: PollQuestion[] = [
    {
      id: `power_source_${wat.period.toLowerCase()}`,
      category: "POWER",
      question: `Right now (${wat.label}) in ${area}: what is powering your side?`,
      options: [
        { id: "nepa", label: "NEPA / Grid Power ⚡", crowdKind: "POWER_ON" },
        { id: "gen", label: "Generator (Fuel/Diesel) ⛽", crowdKind: "POWER_OFF" },
        { id: "solar", label: "Solar / Inverter ☀️", crowdKind: "POWER_OFF" },
        { id: "none", label: "No Power / Blackout 🕯️", crowdKind: "POWER_OFF" },
      ],
    },
    {
      id: `road_${wat.period.toLowerCase()}`,
      category: "TRAFFIC",
      question:
        wat.period === "NIGHT"
          ? `Night movement check in ${area}: how are the major roads & junctions right now?`
          : `How road & hold-up be for ${area} right now?`,
      options: [
        { id: "free", label: "Free & Moving 🟢", crowdKind: "CLEAR" },
        { id: "slow", label: "Small Slowdown 🟡", crowdKind: "TRAFFIC" },
        { id: "heavy", label: "Heavy Go-Slow / Blocked 🔴", crowdKind: "TRAFFIC" },
      ],
    },
    {
      id: `weather_${wat.period.toLowerCase()}`,
      category: "WEATHER",
      question:
        wat.period === "NIGHT"
          ? `Night weather check in ${area}: how is the sky & breeze right now?`
          : `What's the real sky & street condition in ${area} right now?`,
      options: [
        { id: "clear", label: wat.period === "NIGHT" ? "Clear Night Sky 🌙" : "Sunny / Clear ☀️", crowdKind: "CLEAR" },
        { id: "dust", label: "Harmattan / Dusty / Chilly 😷", crowdKind: "TRAFFIC" },
        { id: "rain", label: "Raining / Flood Risk 🌧️", crowdKind: "FLOOD" },
      ],
    },
  ];

  if (wat.period === "NIGHT") {
    return [
      ...shared,
      {
        id: "night_security",
        category: "SECURITY",
        question: `Night Watch (${wat.hour}:00 WAT) in ${area}: how is street lighting & night patrol?`,
        options: [
          { id: "calm", label: "Calm & Well-Lit 🛡️", crowdKind: "CLEAR" },
          { id: "dark", label: "Dark / No Streetlight 🔦", crowdKind: "POWER_OFF" },
          { id: "alert", label: "Checkpoint / Stay Alert 🚨", crowdKind: "TRAFFIC" },
        ],
      },
      {
        id: "night_fuel_24h",
        category: "FUEL",
        question: `Late-night essentials in ${area}: are 24/7 filling stations or pharmacies open near you?`,
        options: [
          { id: "open", label: "Open & Serving ⛽", crowdKind: "CLEAR" },
          { id: "limited", label: "Black Market / Limited 🔥", crowdKind: "FUEL" },
          { id: "closed", label: "All Closed for Night 🔒", crowdKind: "FUEL" },
        ],
      },
    ];
  }

  return [
    ...shared,
    {
      id: "fuel_day",
      category: "FUEL",
      question: `Fuel (PMS) price & queue for filling stations in ${area} right now?`,
      options: [
        { id: "normal", label: "No Queue (Normal) ⛽", crowdKind: "CLEAR" },
        { id: "queue", label: "Long Queue ⏳", crowdKind: "FUEL" },
        { id: "high", label: "Price High / Scarce 🔥", crowdKind: "FUEL" },
      ],
    },
    {
      id: "market_day",
      category: "MARKET",
      question: `How food & transport prices dey move in ${area} today?`,
      options: [
        { id: "stable", label: "Stable / Fair 👍", crowdKind: "CLEAR" },
        { id: "up", label: "Going Up 📈", crowdKind: "FUEL" },
        { id: "hot", label: "Too Costly 🔥", crowdKind: "FUEL" },
      ],
    },
  ];
}

function getVotesForQuestion(questionId: string): Record<string, number> {
  try {
    const db = getIntelDb();
    const rows = db
      .prepare("SELECT option_id, votes FROM community_poll_votes WHERE question_id = ?")
      .all(questionId) as Array<{ option_id: string; votes: number }>;
    const map: Record<string, number> = {};
    for (const r of rows) map[r.option_id] = r.votes;
    return map;
  } catch {
    return {};
  }
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const town = (searchParams.get("town") || "").trim();
  const state = (searchParams.get("state") || "").trim();
  const questions = buildTimeAwareQuestions(town, state);
  const idxParam = parseInt(searchParams.get("idx") ?? "", 10);
  const idx = Number.isNaN(idxParam)
    ? Math.floor(Date.now() / 60_000) % questions.length
    : ((idxParam % questions.length) + questions.length) % questions.length;
  const q = questions[idx];
  return NextResponse.json({
    question: q,
    votes: getVotesForQuestion(q.id),
    totalQuestions: questions.length,
    wat: getWatClock(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const { questionId, optionId } = (await req.json()) as {
      questionId?: string;
      optionId?: string;
    };
    if (!questionId || !optionId) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }
    const db = getIntelDb();
    db.prepare(
      `INSERT INTO community_poll_votes (question_id, option_id, votes)
       VALUES (?, ?, 1)
       ON CONFLICT(question_id, option_id) DO UPDATE SET votes = votes + 1`
    ).run(questionId, optionId);

    return NextResponse.json({
      ok: true,
      votes: getVotesForQuestion(questionId),
    });
  } catch {
    return NextResponse.json({ error: "Vote failed" }, { status: 500 });
  }
}
