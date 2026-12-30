import bcrypt from "bcryptjs";
import { NextRequest, NextResponse } from "next/server";
import { getIntelDb } from "@/lib/intel-db";
import { checkRateLimit } from "@/lib/rate-limit";
import {
  findUserByUsernameAsync,
  sanitizeUser,
  SESSION_COOKIE,
  signSessionToken,
  StoredUser,
  upsertUserAsync,
  verifySessionToken,
} from "@/lib/auth-store";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (!token) {
    return NextResponse.json({ user: null });
  }
  const verified = await verifySessionToken(token);
  if (!verified) {
    return NextResponse.json({ user: null });
  }
  const user = await findUserByUsernameAsync(verified.username);
  if (user) {
    return NextResponse.json({ user: sanitizeUser(user) });
  }
  // Re-hydrate stateless session from verified 30-day JWT on serverless cold starts
  return NextResponse.json({
    user: {
      id: verified.sub || `usr-${Date.now()}`,
      username: verified.username,
      xp: 25,
      streak: 1,
      missionsDone: [],
      state: "Nigeria",
      town: "Nigeria",
    },
  });
}

export async function POST(req: NextRequest) {
  const rl = checkRateLimit(req, "auth", 18, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Try again in ${rl.retryAfterSec}s.` },
      { status: 429, headers: { "Retry-After": String(rl.retryAfterSec) } }
    );
  }
  try {
    const body = (await req.json()) as {
      action?: "login" | "register" | "continue" | "sync" | "logout";
      username?: string;
      email?: string;
      pin?: string;
      xp?: number;
      xpDelta?: number;
      streak?: number;
      missionsDone?: string[];
      state?: string;
      town?: string;
      lat?: number;
      lng?: number;
    };

    if (body.action === "logout") {
      const res = NextResponse.json({ ok: true, user: null });
      res.cookies.delete(SESSION_COOKIE);
      return res;
    }

    if (body.action === "sync") {
      const token = req.cookies.get(SESSION_COOKIE)?.value;
      const verified = token ? await verifySessionToken(token) : null;
      if (!verified) {
        return NextResponse.json({ error: "Not signed in" }, { status: 401 });
      }
      let existing = await findUserByUsernameAsync(verified.username);
      if (!existing) {
        existing = {
          id: verified.sub,
          username: verified.username,
          passwordHash: "",
          xp: 25,
          streak: 1,
          lastVisitDate: new Date().toISOString().slice(0, 10),
          missionsDone: [],
          state: body.state || "Nigeria",
          town: body.town || "Nigeria",
          updatedAt: Date.now(),
        };
      }
      const baseXp = Math.max(existing.xp, body.xp ?? 0);
      existing.xp = baseXp + Math.max(0, body.xpDelta ?? 0);
      existing.streak = Math.max(existing.streak, body.streak ?? 1);
      existing.missionsDone = Array.from(
        new Set([...existing.missionsDone, ...(body.missionsDone ?? [])])
      );
      if (body.state) existing.state = body.state;
      if (body.town) existing.town = body.town;
      if (typeof body.lat === "number") existing.lat = body.lat;
      if (typeof body.lng === "number") existing.lng = body.lng;
      existing.updatedAt = Date.now();
      await upsertUserAsync(existing);
      return NextResponse.json({ ok: true, user: sanitizeUser(existing) });
    }

    const rawUser = (body.username ?? "").trim();
    const rawPin = (body.pin ?? "").trim();
    const rawEmail = (body.email ?? "").trim();
    if (rawUser.length < 3 || rawPin.length < 4) {
      return NextResponse.json(
        { error: "Enter a username (3+ chars) and password/PIN (4+ chars)." },
        { status: 400 }
      );
    }

    const formattedUser = rawUser.startsWith("@") ? rawUser : `@${rawUser}`;
    let user = (await findUserByUsernameAsync(formattedUser)) || (await findUserByUsernameAsync(rawUser));

    if (body.action === "register") {
      if (user) {
        return NextResponse.json(
          { error: "Username already exists — switch to Sign In." },
          { status: 409 }
        );
      }
      const passwordHash = await bcrypt.hash(rawPin, 10);
      user = {
        id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        username: formattedUser,
        email: rawEmail,
        passwordHash,
        xp: Math.max(25, body.xp ?? 25),
        streak: Math.max(1, body.streak ?? 1),
        lastVisitDate: new Date().toISOString().slice(0, 10),
        missionsDone: body.missionsDone ?? [],
        state: body.state || "Nigeria",
        town: body.town || "Nigeria",
        lat: body.lat,
        lng: body.lng,
        updatedAt: Date.now(),
      };
    } else if (body.action === "login") {
      if (!user) {
        return NextResponse.json(
          { error: "Account not found — switch to Create Account." },
          { status: 404 }
        );
      }
      const ok = await bcrypt.compare(rawPin, user.passwordHash);
      if (!ok) {
        return NextResponse.json({ error: "Incorrect password/PIN." }, { status: 401 });
      }
    } else {
      // Unified continue fallback
      if (user) {
        const ok = await bcrypt.compare(rawPin, user.passwordHash);
        if (!ok) {
          return NextResponse.json({ error: "Incorrect password/PIN." }, { status: 401 });
        }
      } else {
        const passwordHash = await bcrypt.hash(rawPin, 10);
        user = {
          id: `usr-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          username: formattedUser,
          email: rawEmail,
          passwordHash,
          xp: Math.max(25, body.xp ?? 25),
          streak: Math.max(1, body.streak ?? 1),
          lastVisitDate: new Date().toISOString().slice(0, 10),
          missionsDone: body.missionsDone ?? [],
          state: body.state || "Nigeria",
          town: body.town || "Nigeria",
          lat: body.lat,
          lng: body.lng,
          updatedAt: Date.now(),
        };
      }
    }

    user.xp = Math.max(user.xp, body.xp ?? 0);
    user.streak = Math.max(user.streak, body.streak ?? 1);
    user.updatedAt = Date.now();
    await upsertUserAsync(user);

    const token = await signSessionToken({ sub: user.id, username: user.username });
    const res = NextResponse.json({ ok: true, user: sanitizeUser(user) });
    res.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 30,
    });
    return res;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Auth request failed";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

export async function DELETE(req: NextRequest) {
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  const verified = token ? await verifySessionToken(token) : null;
  if (!verified) {
    return NextResponse.json({ error: "Not signed in" }, { status: 401 });
  }
  try {
    const db = getIntelDb();
    db.prepare("DELETE FROM users WHERE lower(username) = lower(?)").run(verified.username);
  } catch {}
  const res = NextResponse.json({ ok: true, deleted: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
