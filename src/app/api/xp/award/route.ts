import { NextRequest, NextResponse } from "next/server";
import {
  findUserByUsernameAsync,
  SESSION_COOKIE,
  upsertUserAsync,
  verifySessionToken,
} from "@/lib/auth-store";
import { getIntelDb } from "@/lib/intel-db";
import { getRankInfo, getWatClock } from "@/lib/xp-engine";

export const dynamic = "force-dynamic";

function buildLeaderboard() {
  const db = getIntelDb();
  const rows = db
    .prepare("SELECT username, xp, streak, state, town FROM users ORDER BY xp DESC LIMIT 20")
    .all() as Array<{
    username?: string;
    xp?: number;
    streak?: number;
    state?: string;
    town?: string;
  }>;

  const realEntries = rows
    .filter((r) => Boolean(r.username))
    .map((r) => {
      const xp = Number(r.xp ?? 0);
      const rank = getRankInfo(xp);
      return {
        username: String(r.username),
        xp,
        streak: Number(r.streak ?? 1),
        city: String(r.town || r.state || "Nigeria"),
        state: String(r.state || "Nigeria"),
        level: rank.level,
        badge: rank.badge,
        title: rank.title,
      };
    });

  return realEntries.slice(0, 12);
}

export async function GET() {
  return NextResponse.json({
    ok: true,
    leaderboard: buildLeaderboard(),
    wat: getWatClock(),
  });
}

export async function POST(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json(
      { ok: false, requiresAuth: true, error: "Sign in required to earn XP." },
      { status: 401 }
    );
  }
  const session = await verifySessionToken(token);
  if (!session) {
    return NextResponse.json(
      { ok: false, requiresAuth: true, error: "Session expired. Please sign in again." },
      { status: 401 }
    );
  }

  const user = await findUserByUsernameAsync(session.username);
  if (!user) {
    return NextResponse.json(
      { ok: false, requiresAuth: true, error: "Account not found." },
      { status: 401 }
    );
  }

  try {
    const body = (await req.json()) as {
      actionKey?: string;
      amount?: number;
      state?: string;
      town?: string;
    };
    const rawKey = (body.actionKey || "").trim();
    if (!rawKey) {
      return NextResponse.json({ ok: false, error: "Missing actionKey" }, { status: 400 });
    }

    const wat = getWatClock();
    const scopedKey = rawKey.includes(wat.dateKey) ? rawKey : `${rawKey}:${wat.dateKey}`;
    const amount = Math.min(50, Math.max(5, Math.round(Number(body.amount ?? 20))));

    const prevRank = getRankInfo(user.xp);
    const alreadyClaimed = user.missionsDone.includes(scopedKey);
    let awarded = 0;

    if (!alreadyClaimed) {
      awarded = amount;
      user.xp += awarded;
      user.missionsDone = [...user.missionsDone.slice(-150), scopedKey];
    }

    if (user.lastVisitDate !== wat.dateKey) {
      user.streak = user.lastVisitDate ? user.streak + 1 : 1;
      user.lastVisitDate = wat.dateKey;
    }
    if (body.state) user.state = body.state;
    if (body.town) user.town = body.town;
    user.updatedAt = Date.now();

    await upsertUserAsync(user);
    const newRank = getRankInfo(user.xp);

    return NextResponse.json({
      ok: true,
      awarded,
      alreadyClaimed,
      leveledUp: newRank.level > prevRank.level,
      user: {
        id: user.id,
        username: user.username,
        xp: user.xp,
        streak: user.streak,
        missionsDone: user.missionsDone,
        state: user.state,
        town: user.town,
      },
      rank: newRank,
      leaderboard: buildLeaderboard(),
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid XP payload" }, { status: 400 });
  }
}
