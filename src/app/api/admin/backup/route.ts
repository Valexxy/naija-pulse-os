import { NextRequest, NextResponse } from "next/server";
import { findUserByUsernameAsync, SESSION_COOKIE, verifySessionToken } from "@/lib/auth-store";
import { getIntelDb } from "@/lib/intel-db";

export const dynamic = "force-dynamic";

const ADMIN_EMAIL = "azunnaukah@gmail.com";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const verified = token ? await verifySessionToken(token) : null;
  const sessionUser = verified ? await findUserByUsernameAsync(verified.username) : null;

  if (!sessionUser || (sessionUser.email || "").trim().toLowerCase() !== ADMIN_EMAIL) {
    return NextResponse.json({ ok: false, error: "Forbidden" }, { status: 403 });
  }

  const db = getIntelDb();
  const safeAll = (sql: string) => {
    try {
      return db.prepare(sql).all();
    } catch {
      return [];
    }
  };

  const backup = {
    exportedAt: new Date().toISOString(),
    tables: {
      users: safeAll("SELECT id, username, xp, streak, state, town, updated_at FROM users"),
      ground_truth_intel: safeAll("SELECT * FROM ground_truth_intel ORDER BY ts DESC LIMIT 500"),
      crowd_pulse: safeAll("SELECT * FROM crowd_pulse ORDER BY ts DESC LIMIT 500"),
      commodity_prices: safeAll("SELECT * FROM commodity_prices LIMIT 500"),
    },
  };

  return new NextResponse(JSON.stringify(backup, null, 2), {
    status: 200,
    headers: {
      "Content-Type": "application/json",
      "Content-Disposition": `attachment; filename="naija-pulse-backup-${new Date().toISOString().slice(0, 10)}.json"`,
      "Cache-Control": "no-store",
    },
  });
}
