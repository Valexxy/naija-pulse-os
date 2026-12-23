import { createClient, type Client } from "@libsql/client";

let client: Client | null = null;
let schemaInitialized = false;

export function getTursoClient(): Client {
  if (!client) {
    const url = process.env.TURSO_DATABASE_URL || "file:.data/naija-pulse.db";
    const authToken = process.env.TURSO_AUTH_TOKEN;
    client = createClient({
      url,
      ...(authToken ? { authToken } : {}),
    });
  }
  return client;
}

export async function ensureTursoSchema(): Promise<Client> {
  const db = getTursoClient();
  if (schemaInitialized) return db;

  await db.batch(
    [
      `CREATE TABLE IF NOT EXISTS users (
        id TEXT PRIMARY KEY,
        username TEXT UNIQUE NOT NULL,
        display_name TEXT,
        state TEXT,
        xp INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS drops (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL,
        username TEXT NOT NULL,
        title TEXT NOT NULL,
        category TEXT DEFAULT 'general',
        lat REAL NOT NULL,
        lng REAL NOT NULL,
        h3_index TEXT,
        state TEXT,
        created_at INTEGER NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_drops_coords ON drops(lat, lng)`,
      `CREATE TABLE IF NOT EXISTS businesses (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        category TEXT NOT NULL,
        description TEXT,
        state TEXT NOT NULL,
        lga TEXT,
        lat REAL,
        lng REAL,
        phone TEXT,
        verified INTEGER DEFAULT 0,
        created_at INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS comments (
        id TEXT PRIMARY KEY,
        target_id TEXT NOT NULL,
        user_id TEXT NOT NULL,
        username TEXT NOT NULL,
        body TEXT NOT NULL,
        created_at INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS reactions (
        id TEXT PRIMARY KEY,
        target_id TEXT NOT NULL,
        emoji TEXT NOT NULL,
        count INTEGER DEFAULT 1
      )`,
    ],
    "write"
  );

  schemaInitialized = true;
  return db;
}

export async function queryNearbyDrops(lat: number, lng: number, radiusDeg = 0.25) {
  const db = await ensureTursoSchema();
  const res = await db.execute({
    sql: `SELECT * FROM drops
          WHERE lat BETWEEN ? AND ?
            AND lng BETWEEN ? AND ?
          ORDER BY created_at DESC
          LIMIT 50`,
    args: [lat - radiusDeg, lat + radiusDeg, lng - radiusDeg, lng + radiusDeg],
  });
  return res.rows;
}
