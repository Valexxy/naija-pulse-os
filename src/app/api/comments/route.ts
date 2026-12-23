import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { findUserByUsername, SESSION_COOKIE, verifySessionToken } from "@/lib/auth-store";
import { checkRateLimit, sanitizeText, screenPublicContent } from "@/lib/security-shield";

export const dynamic = "force-dynamic";

export interface SectionComment {
  id: string;
  itemId: string;
  handle: string;
  isRealUser: boolean;
  text: string;
  likes: string[];
  ts: number;
}

type CommentsDb = Record<string, SectionComment[]>;

let cache: CommentsDb | null = null;
let filePath: string | null = null;

function resolveFile(): string {
  if (filePath) return filePath;
  const localDir = path.join(process.cwd(), ".data");
  try {
    if (!fs.existsSync(localDir)) fs.mkdirSync(localDir, { recursive: true });
    filePath = path.join(localDir, "section_comments.json");
    return filePath;
  } catch {
    const tmpDir = path.join(os.tmpdir(), "naija-pulse-os-data");
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    filePath = path.join(tmpDir, "section_comments.json");
    return filePath;
  }
}

function loadDb(): CommentsDb {
  if (cache) return cache;
  try {
    const f = resolveFile();
    if (fs.existsSync(f)) {
      const parsed = JSON.parse(fs.readFileSync(f, "utf8")) as CommentsDb;
      if (parsed && typeof parsed === "object") {
        cache = parsed;
        return cache;
      }
    }
  } catch {}
  cache = {};
  return cache;
}

function saveDb(db: CommentsDb) {
  cache = db;
  try {
    fs.writeFileSync(resolveFile(), JSON.stringify(db), "utf8");
  } catch {}
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const itemId = (url.searchParams.get("itemId") || "").trim();
  if (!itemId) return NextResponse.json({ ok: false, error: "itemId required" }, { status: 400 });
  const db = loadDb();
  const list = db[itemId] || [];
  return NextResponse.json({ ok: true, itemId, count: list.length, comments: list.slice(0, 50) });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: "add" | "like";
      itemId?: string;
      commentId?: string;
      text?: string;
      deviceId?: string;
    };
    const itemId = (body.itemId || "").trim().slice(0, 120);
    if (!itemId) return NextResponse.json({ ok: false, error: "itemId required" }, { status: 400 });

    let handle = (body.deviceId || "scout").trim().slice(0, 32);
    let isRealUser = false;
    const token = req.cookies.get(SESSION_COOKIE)?.value;
    if (token) {
      const session = await verifySessionToken(token);
      if (session) {
        const u = findUserByUsername(session.username);
        if (u) {
          handle = `@${String(u.username)}`;
          isRealUser = true;
        }
      }
    }

    const db = loadDb();
    if (!db[itemId]) db[itemId] = [];

    if (body.action === "like" && body.commentId) {
      const target = db[itemId].find((c) => c.id === body.commentId);
      if (!target) return NextResponse.json({ ok: false, error: "Comment not found" }, { status: 404 });
      const idx = target.likes.indexOf(handle);
      if (idx >= 0) target.likes.splice(idx, 1);
      else target.likes.push(handle);
      saveDb(db);
      return NextResponse.json({ ok: true, comments: db[itemId].slice(0, 50), count: db[itemId].length });
    }

    const text = sanitizeText(body.text || "", 280);
    if (!text) return NextResponse.json({ ok: false, error: "Comment cannot be empty" }, { status: 400 });

    if (!checkRateLimit(`cmt:${handle}`, 20, 60_000)) {
      return NextResponse.json({ ok: false, error: "Too many comments. Please slow down." }, { status: 429 });
    }
    const screen = screenPublicContent(text);
    if (!screen.allowed) {
      return NextResponse.json({ ok: false, error: screen.reason }, { status: 403 });
    }

    const comment: SectionComment = {
      id: `cmt-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      itemId,
      handle,
      isRealUser,
      text,
      likes: [],
      ts: Date.now(),
    };
    db[itemId] = [comment, ...db[itemId]].slice(0, 80);
    saveDb(db);

    return NextResponse.json({ ok: true, comment, comments: db[itemId].slice(0, 50), count: db[itemId].length });
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request" }, { status: 400 });
  }
}
