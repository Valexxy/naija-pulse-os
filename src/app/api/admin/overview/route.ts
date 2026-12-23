import { NextRequest, NextResponse } from "next/server";
import { getIntelDb } from "@/lib/intel-db";
import { getRankInfo } from "@/lib/xp-engine";

export const dynamic = "force-dynamic";

export async function GET() {
  const db = getIntelDb();

  let users: Array<{
    username: string;
    xp: number;
    streak: number;
    state: string;
    town: string;
  }> = [];

  try {
    users = db
      .prepare("SELECT username, xp, streak, state, town FROM users ORDER BY xp DESC LIMIT 50")
      .all() as typeof users;
  } catch {
    users = [];
  }

  let totalUsers = users.length;
  let totalXp = users.reduce((sum, u) => sum + Number(u.xp ?? 0), 0);

  let recentReports: Array<{
    id?: string | number;
    kind?: string;
    message?: string;
    town?: string;
    ts?: number;
  }> = [];

  try {
    recentReports = db
      .prepare("SELECT id, kind, message, town, ts FROM crowd_pulse ORDER BY ts DESC LIMIT 15")
      .all() as typeof recentReports;
  } catch {
    recentReports = [];
  }

  const enrichedUsers = users.map((u) => {
    const rank = getRankInfo(Number(u.xp ?? 0));
    return {
      ...u,
      level: rank.level,
      title: rank.title,
      badge: rank.badge,
    };
  });

  return NextResponse.json({
    ok: true,
    stats: {
      totalUsers,
      totalXp,
      recentReportsCount: recentReports.length,
      serverTime: new Date().toISOString(),
    },
    users: enrichedUsers,
    recentReports,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: string;
      username?: string;
      bonusXp?: number;
    };

    const db = getIntelDb();
    if (body.action === "grant_xp" && body.username) {
      const bonus = Math.max(5, Math.min(500, Number(body.bonusXp ?? 25)));
      db.prepare("UPDATE users SET xp = COALESCE(xp, 0) + ? WHERE username = ?").run(
        bonus,
        body.username
      );
      return NextResponse.json({ ok: true, message: `Granted +${bonus} XP to @${body.username}` });
    }

    return NextResponse.json({ ok: false, error: "Unknown admin action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Admin action failed" },
      { status: 500 }
    );
  }
}
