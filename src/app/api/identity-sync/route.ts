import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export interface IdentityProfile {
  syncKey: string;
  handle: string;
  xp: number;
  streak: number;
  lastVisitDate: string;
  quizAnsweredDate: string;
  quizCorrect: boolean;
  missionsDone: string[];
  state: string;
  town: string;
  updatedAt: number;
}

const identityStore = new Map<string, IdentityProfile>([
  [
    "NG-LAG-001",
    {
      syncKey: "NG-LAG-001",
      handle: "@IkejaCommander",
      xp: 310,
      streak: 9,
      lastVisitDate: new Date().toISOString().slice(0, 10),
      quizAnsweredDate: "",
      quizCorrect: false,
      missionsDone: ["pin", "news", "crowd"],
      state: "Lagos",
      town: "Ikeja",
      updatedAt: Date.now() - 120_000,
    },
  ],
  [
    "NG-ANA-002",
    {
      syncKey: "NG-ANA-002",
      handle: "@OnitshaGodsEye",
      xp: 265,
      streak: 7,
      lastVisitDate: new Date().toISOString().slice(0, 10),
      quizAnsweredDate: "",
      quizCorrect: false,
      missionsDone: ["pin", "vibe"],
      state: "Anambra",
      town: "Onitsha",
      updatedAt: Date.now() - 240_000,
    },
  ],
  [
    "NG-ABJ-003",
    {
      syncKey: "NG-ABJ-003",
      handle: "@WuseScout",
      xp: 195,
      streak: 5,
      lastVisitDate: new Date().toISOString().slice(0, 10),
      quizAnsweredDate: "",
      quizCorrect: false,
      missionsDone: ["pin"],
      state: "FCT Abuja",
      town: "Wuse II",
      updatedAt: Date.now() - 360_000,
    },
  ],
]);

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const key = (searchParams.get("key") ?? "").trim().toUpperCase();

  const leaderboard = Array.from(identityStore.values())
    .sort((a, b) => b.xp - a.xp)
    .slice(0, 8)
    .map((p) => ({
      handle: p.handle,
      xp: p.xp,
      streak: p.streak,
      town: p.town,
      state: p.state,
    }));

  if (key) {
    const profile = identityStore.get(key) ?? null;
    return NextResponse.json({ profile, leaderboard });
  }

  return NextResponse.json({ leaderboard });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<IdentityProfile>;
    const syncKey = (body.syncKey ?? "").trim().toUpperCase();
    if (!syncKey || syncKey.length < 4) {
      return NextResponse.json({ error: "Invalid syncKey" }, { status: 400 });
    }
    const existing = identityStore.get(syncKey);
    const merged: IdentityProfile = {
      syncKey,
      handle: (body.handle || existing?.handle || `@Scout_${syncKey.slice(-4)}`).slice(0, 24),
      xp: Math.max(body.xp ?? 0, existing?.xp ?? 0),
      streak: Math.max(body.streak ?? 1, existing?.streak ?? 1),
      lastVisitDate: body.lastVisitDate || existing?.lastVisitDate || new Date().toISOString().slice(0, 10),
      quizAnsweredDate: body.quizAnsweredDate || existing?.quizAnsweredDate || "",
      quizCorrect: body.quizCorrect ?? existing?.quizCorrect ?? false,
      missionsDone: Array.from(
        new Set([...(existing?.missionsDone ?? []), ...(body.missionsDone ?? [])])
      ),
      state: body.state || existing?.state || "Nigeria",
      town: body.town || existing?.town || "Nigeria",
      updatedAt: Date.now(),
    };
    identityStore.set(syncKey, merged);

    const leaderboard = Array.from(identityStore.values())
      .sort((a, b) => b.xp - a.xp)
      .slice(0, 8)
      .map((p) => ({
        handle: p.handle,
        xp: p.xp,
        streak: p.streak,
        town: p.town,
        state: p.state,
      }));

    return NextResponse.json({ ok: true, profile: merged, leaderboard });
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }
}
