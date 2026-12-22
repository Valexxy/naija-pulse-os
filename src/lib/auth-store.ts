import { SignJWT, jwtVerify } from "jose";
import { getIntelDb } from "./intel-db";

export interface StoredUser {
  id: string;
  username: string;
  email?: string;
  passwordHash: string;
  xp: number;
  streak: number;
  lastVisitDate: string;
  missionsDone: string[];
  state: string;
  town: string;
  lat?: number;
  lng?: number;
  updatedAt: number;
}

const JWT_SECRET = new TextEncoder().encode(
  process.env.NAIJA_PULSE_JWT_SECRET || "naija-pulse-os-open-source-jwt-key-2026"
);

export const SESSION_COOKIE = "naija_pulse_session";

interface DbUserRow {
  id: string;
  username: string;
  email: string;
  password_hash: string;
  xp: number;
  streak: number;
  last_visit_date: string;
  missions_json: string;
  state: string;
  town: string;
  lat: number | null;
  lng: number | null;
  updated_at: number;
}

export function findUserByUsername(usernameKey: string): StoredUser | null {
  const db = getIntelDb();
  const row = db
    .prepare("SELECT * FROM users WHERE lower(username) = ? OR lower(email) = ? LIMIT 1")
    .get(usernameKey.toLowerCase(), usernameKey.toLowerCase()) as DbUserRow | undefined;
  if (!row) return null;
  return {
    id: row.id,
    username: row.username,
    email: row.email || undefined,
    passwordHash: row.password_hash,
    xp: row.xp,
    streak: row.streak,
    lastVisitDate: row.last_visit_date,
    missionsDone: JSON.parse(row.missions_json || "[]") as string[],
    state: row.state,
    town: row.town,
    lat: row.lat ?? undefined,
    lng: row.lng ?? undefined,
    updatedAt: row.updated_at,
  };
}

export function upsertUser(u: StoredUser) {
  const db = getIntelDb();
  db.prepare(
    `INSERT INTO users (id, username, email, password_hash, xp, streak, last_visit_date, missions_json, state, town, lat, lng, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(username) DO UPDATE SET
       email = excluded.email,
       password_hash = excluded.password_hash,
       xp = excluded.xp,
       streak = excluded.streak,
       last_visit_date = excluded.last_visit_date,
       missions_json = excluded.missions_json,
       state = excluded.state,
       town = excluded.town,
       lat = excluded.lat,
       lng = excluded.lng,
       updated_at = excluded.updated_at`
  ).run(
    u.id,
    u.username,
    u.email ?? "",
    u.passwordHash,
    u.xp,
    u.streak,
    u.lastVisitDate,
    JSON.stringify(u.missionsDone),
    u.state,
    u.town,
    u.lat ?? null,
    u.lng ?? null,
    u.updatedAt
  );
}

export async function signSessionToken(payload: { sub: string; username: string }): Promise<string> {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("30d")
    .sign(JWT_SECRET);
}

export async function verifySessionToken(
  token: string
): Promise<{ sub: string; username: string } | null> {
  try {
    const { payload } = await jwtVerify(token, JWT_SECRET);
    if (typeof payload.sub === "string" && typeof payload.username === "string") {
      return { sub: payload.sub, username: payload.username };
    }
    return null;
  } catch {
    return null;
  }
}

export function sanitizeUser(u: StoredUser) {
  return {
    id: u.id,
    username: u.username,
    email: u.email,
    xp: u.xp,
    streak: u.streak,
    lastVisitDate: u.lastVisitDate,
    missionsDone: u.missionsDone,
    state: u.state,
    town: u.town,
    lat: u.lat,
    lng: u.lng,
    updatedAt: u.updatedAt,
  };
}
