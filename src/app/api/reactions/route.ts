import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { findUserByUsername, SESSION_COOKIE, verifySessionToken } from "@/lib/auth-store";

export const dynamic = "force-dynamic";

// itemId -> emoji -> array of userIds
type ReactionsDb = Record<string, Record<string, string[]>>;

let cache: ReactionsDb | null = null;
let filePath: string | null = null;

function resolveFile(): string {
  if (filePath) return filePath;
  const localDir = path.join(process.cwd(), ".data");
  try {
    if (!fs.existsSync(localDir)) fs.mkdirSync(localDir, { recursive: true });
    filePath = path.join(localDir, "emoji_reactions.json");
    return filePath;
  } catch {
    const tmpDir = path.join(os.tmpdir(), "naija-pulse-os-data");
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    filePath = path.join(tmpDir, "emoji_reactions.json");
    return filePath;
  }
}

function loadDb(): ReactionsDb {
  if (cache) return cache;
  try {
    const f = resolveFile();
    if (fs.existsSync(f)) {
      const parsed = JSON.parse(fs.readFileSync(f, "utf8")) as ReactionsDb;
      if (parsed && typeof parsed === "object") {
        cache = parsed;
        return cache;
      }
    }
  } catch {}
  cache = {};
  return cache;
}

function saveDb(db: ReactionsDb) {
  cache = db;
  try {
    fs.writeFileSync(resolveFile(), JSON.stringify(db), "utf8");
  } catch {}
}

function serializeItem(itemMap: Record<string, string[]> | undefined, currentUserId: string) {
  const counts: Record<string, number> = {};
  const userReacted: Record<string, boolean> = {};
  const reactors: Record<string, string[]> = {};
  if (itemMap) {
    for (const [emoji, users] of Object.entries(itemMap)) {
      counts[emoji] = users.length;
      userReacted[emoji] = currentUserId ? users.includes(currentUserId) : false;
      reactors[emoji] = users.slice(-5);
    }
  }
  return { counts, userReacted, reactors };
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const itemIds = (url.searchParams.get("ids") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 30);
  const deviceId = (url.searchParams.get("deviceId") || "").trim();

  let userId = deviceId;
  const token = req.cookies.get(SESSION_COOKIE)?.value;
  if (token) {
    const session = await verifySessionToken(token);
    if (session) {
      const u = findUserByUsername(session.username);
      if (u) userId = `@${String(u.username)}`;
    }
  }

  const db = loadDb();
  const items: Record<string, ReturnType<typeof serializeItem>> = {};
  for (const id of itemIds) {
    items[id] = serializeItem(db[id], userId);
  }

  return NextResponse.json({ ok: true, userId, items });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      itemId?: string;
      emoji?: string;
      deviceId?: string;
    };
    const itemId = (body.itemId || "").trim().slice(0, 120);
    const emoji = (body.emoji || "").trim().slice(0, 12);
    if (!itemId || !emoji) {
      return NextResponse.json({ ok: false, error: "itemId and emoji required" }, { status: 400 });
    }

    const token = req.cookies.get(SESSION_COOKIE)?.value;
    const session = token ? await verifySessionToken(token) : null;
    if (!session?.username) {
      return NextResponse.json(
        { ok: false, error: "Account required to react." },
        { status: 401 }
      );
    }
    const u = findUserByUsername(session.username);
    const userId = `@${String(u?.username || session.username)}`;

    const db = loadDb();
    if (!db[itemId]) db[itemId] = {};
    if (!db[itemId][emoji]) db[itemId][emoji] = [];

    const existingIdx = db[itemId][emoji].indexOf(userId);
    if (existingIdx >= 0) {
      db[itemId][emoji].splice(existingIdx, 1);
    } else {
      db[itemId][emoji].push(userId);
    }
    saveDb(db);

    return NextResponse.json({
      ok: true,
      userId,
      itemId,
      ...serializeItem(db[itemId], userId),
    });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
}
