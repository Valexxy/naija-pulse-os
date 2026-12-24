import { SignJWT, jwtVerify } from "jose";
import { getIntelDb } from "./intel-db";
import { getTursoClient } from "./turso-db";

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

let tursoAuthReady = false;
async function ensureTursoAuthTable() {
  if (tursoAuthReady || !process.env.TURSO_DATABASE_URL) return;
  const db = getTursoClient();
  await db.execute(
    `CREATE TABLE IF NOT EXISTS auth_users (
      id TEXT PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      email TEXT DEFAULT '',
      password_hash TEXT NOT NULL,
      xp INTEGER DEFAULT 0,
      streak INTEGER DEFAULT 1,
      last_visit_date TEXT DEFAULT '',
      missions_json TEXT DEFAULT '[]',
      state TEXT DEFAULT 'Nigeria',
      town TEXT DEFAULT 'Nigeria',
      lat REAL,
      lng REAL,
      updated_at INTEGER NOT NULL
    )`
  );
  tursoAuthReady = true;
}

export async function findUserByUsernameAsync(usernameKey: string): Promise<StoredUser | null> {
  if (process.env.TURSO_DATABASE_URL) {
    try {
      await ensureTursoAuthTable();
      const db = getTursoClient();
      const res = await db.execute({
        sql: "SELECT * FROM auth_users WHERE lower(username) = ? OR lower(email) = ? LIMIT 1",
        args: [usernameKey.toLowerCase(), usernameKey.toLowerCase()],
      });
      const row = res.rows[0] as unknown as DbUserRow | undefined;
      if (row) {
        return {
          id: String(row.id),
          username: String(row.username),
          email: row.email ? String(row.email) : undefined,
          passwordHash: String(row.password_hash),
          xp: Number(row.xp ?? 0),
          streak: Number(row.streak ?? 1),
          lastVisitDate: String(row.last_visit_date || ""),
          missionsDone: JSON.parse(String(row.missions_json || "[]")) as string[],
          state: String(row.state || "Nigeria"),
          town: String(row.town || "Nigeria"),
          lat: row.lat != null ? Number(row.lat) : undefined,
          lng: row.lng != null ? Number(row.lng) : undefined,
          updatedAt: Number(row.updated_at ?? Date.now()),
        };
      }
    } catch {
      // fall back to local SQLite
    }
  }
  return findUserByUsername(usernameKey);
}

export async function upsertUserAsync(u: StoredUser): Promise<void> {
  try {
    upsertUser(u);
  } catch {
    // ignore local sqlite errors on read-only serverless fs
  }
  if (process.env.TURSO_DATABASE_URL) {
    try {
      await ensureTursoAuthTable();
      const db = getTursoClient();
      await db.execute({
        sql: `INSERT INTO auth_users (id, username, email, password_hash, xp, streak, last_visit_date, missions_json, state, town, lat, lng, updated_at)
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
                updated_at = excluded.updated_at`,
        args: [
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
          u.updatedAt,
        ],
      });
    } catch {
      // ignore if Turso temporarily unavailable
    }
  }
}
