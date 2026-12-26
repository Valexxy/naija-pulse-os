import { NextRequest, NextResponse } from "next/server";
import { findUserByUsernameAsync, SESSION_COOKIE, verifySessionToken } from "@/lib/auth-store";
import { getIntelDb } from "@/lib/intel-db";
import { getRankInfo } from "@/lib/xp-engine";

export const dynamic = "force-dynamic";

const ADMIN_EMAIL = "azunnaukah@gmail.com";

async function getSessionUser(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const verified = await verifySessionToken(token);
  if (!verified) return null;
  return await findUserByUsernameAsync(verified.username);
}

export async function GET(req: NextRequest) {
  const sessionUser = await getSessionUser(req);
  if (!sessionUser || (sessionUser.email || "").trim().toLowerCase() !== ADMIN_EMAIL) {
    return NextResponse.json(
      { ok: false, error: "Forbidden: Admin access restricted to authorized administrator." },
      { status: 403 }
    );
  }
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
    const sessionUser = await getSessionUser(req);
    if (!sessionUser) {
      return NextResponse.json({ ok: false, error: "Authentication required." }, { status: 401 });
    }
    const isAdminUser = (sessionUser.email || "").trim().toLowerCase() === ADMIN_EMAIL;

    const body = (await req.json()) as {
      action?: string;
      username?: string;
      bonusXp?: number;
      reportId?: string | number;
      state?: string;
      town?: string;
    };

    const db = getIntelDb();
    if (body.action === "update_location" && body.username) {
      if (!isAdminUser && sessionUser.username !== body.username) {
        return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
      }
      db.prepare("UPDATE users SET state = COALESCE(?, state), town = COALESCE(?, town) WHERE username = ?").run(
        body.state || null,
        body.town || null,
        body.username
      );
      return NextResponse.json({ ok: true, message: `Updated location for @${body.username}` });
    }

    if (!isAdminUser) {
      return NextResponse.json(
        { ok: false, error: "Forbidden: Admin privileges required." },
        { status: 403 }
      );
    }

    if (body.action === "grant_xp" && body.username) {
      const delta = Math.max(-500, Math.min(500, Number(body.bonusXp ?? 25)));
      db.prepare("UPDATE users SET xp = MAX(0, COALESCE(xp, 0) + ?) WHERE username = ?").run(
        delta,
        body.username
      );
      return NextResponse.json({
        ok: true,
        message: `${delta >= 0 ? "Granted +" : "Adjusted "}${delta} XP for @${body.username}`,
      });
    }

    if (body.action === "reset_streak" && body.username) {
      db.prepare("UPDATE users SET streak = 1 WHERE username = ?").run(body.username);
      return NextResponse.json({ ok: true, message: `Reset streak to 1 day for @${body.username}` });
    }

    if (body.action === "delete_report" && body.reportId !== undefined) {
      db.prepare("DELETE FROM crowd_pulse WHERE id = ?").run(body.reportId);
      return NextResponse.json({ ok: true, message: `Removed report #${body.reportId}` });
    }

    return NextResponse.json({ ok: false, error: "Unknown admin action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Admin action failed" },
      { status: 500 }
    );
  }
}
