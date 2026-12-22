import { NextRequest, NextResponse } from "next/server";
import { getIntelDb } from "@/lib/intel-db";

export const dynamic = "force-dynamic";

export interface PollQuestion {
  id: string;
  category: "POWER" | "TRAFFIC" | "FUEL" | "WEATHER" | "MARKET";
  question: string;
  options: Array<{ id: string; label: string; crowdKind: "TRAFFIC" | "FUEL" | "POWER_ON" | "POWER_OFF" | "CLEAR" | "FLOOD" }>;
}

const QUESTIONS: PollQuestion[] = [
  {
    id: "power_source",
    category: "POWER",
    question: "What is actually powering your side right now (NEPA vs Gen vs Solar)?",
    options: [
      { id: "nepa", label: "NEPA / Grid Power ⚡", crowdKind: "POWER_ON" },
      { id: "gen", label: "Generator (Fuel/Diesel) ⛽", crowdKind: "POWER_OFF" },
      { id: "solar", label: "Solar / Inverter ☀️", crowdKind: "POWER_OFF" },
      { id: "none", label: "No Power / Blackout 🕯️", crowdKind: "POWER_OFF" },
    ],
  },
  {
    id: "road",
    category: "TRAFFIC",
    question: "How road & hold-up be for your area right now?",
    options: [
      { id: "free", label: "Free & Moving 🟢", crowdKind: "CLEAR" },
      { id: "slow", label: "Small Slowdown 🟡", crowdKind: "TRAFFIC" },
      { id: "heavy", label: "Heavy Go-Slow 🔴", crowdKind: "TRAFFIC" },
    ],
  },
  {
    id: "fuel",
    category: "FUEL",
    question: "Fuel (PMS) price & queue for filling stations near you?",
    options: [
      { id: "normal", label: "No Queue (Normal) ⛽", crowdKind: "CLEAR" },
      { id: "queue", label: "Long Queue ⏳", crowdKind: "FUEL" },
      { id: "high", label: "Price High / Scarce 🔥", crowdKind: "FUEL" },
    ],
  },
  {
    id: "weather_now",
    category: "WEATHER",
    question: "What's the real sky & street condition outside right now?",
    options: [
      { id: "clear", label: "Sunny / Clear ☀️", crowdKind: "CLEAR" },
      { id: "dust", label: "Harmattan / Dusty 😷", crowdKind: "TRAFFIC" },
      { id: "rain", label: "Raining / Flood Risk 🌧️", crowdKind: "FLOOD" },
    ],
  },
  {
    id: "market",
    category: "MARKET",
    question: "How food & transport prices dey move today?",
    options: [
      { id: "stable", label: "Stable / Fair 👍", crowdKind: "CLEAR" },
      { id: "up", label: "Going Up 📈", crowdKind: "FUEL" },
      { id: "hot", label: "Too Costly 🔥", crowdKind: "FUEL" },
    ],
  },
];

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
  const idxParam = parseInt(searchParams.get("idx") ?? "", 10);
  const idx = Number.isNaN(idxParam)
    ? Math.floor(Date.now() / 60_000) % QUESTIONS.length
    : ((idxParam % QUESTIONS.length) + QUESTIONS.length) % QUESTIONS.length;
  const q = QUESTIONS[idx];
  return NextResponse.json({
    question: q,
    votes: getVotesForQuestion(q.id),
    totalQuestions: QUESTIONS.length,
    currentIdx: idx,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { questionId?: string; optionId?: string };
    if (!body.questionId || !body.optionId) {
      return NextResponse.json({ error: "Missing questionId or optionId" }, { status: 400 });
    }
    const db = getIntelDb();
    db.prepare(
      `INSERT INTO community_poll_votes (question_id, option_id, votes)
       VALUES (?, ?, 1)
       ON CONFLICT(question_id, option_id) DO UPDATE SET votes = votes + 1`
    ).run(body.questionId, body.optionId);

    return NextResponse.json({
      ok: true,
      votes: getVotesForQuestion(body.questionId),
    });
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }
}
