import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { NextRequest, NextResponse } from "next/server";
import { findUserByUsername, SESSION_COOKIE, verifySessionToken } from "@/lib/auth-store";
import { getIntelDb } from "@/lib/intel-db";
import { membersAllStates } from "@/lib/presence-store";
import { checkRateLimit, sanitizeText, screenPublicContent } from "@/lib/security-shield";

export const dynamic = "force-dynamic";

export type DropTag =
  | "NEPA_ON"
  | "NEPA_OFF"
  | "HOLD_UP"
  | "ROAD_CLEAR"
  | "FUEL"
  | "MARKET"
  | "SAFETY"
  | "VIBE";

export interface ExplorerDrop {
  id: string;
  handle: string;
  isRealUser: boolean;
  town: string;
  state: string;
  tag: DropTag;
  text: string;
  mediaType: "none" | "image" | "video";
  mediaUrl?: string;
  batteryPct?: number | null;
  power?: string;
  reactions: Record<string, number>;
  verifies: number;
  ts: number;
}

const TTL_24H = 24 * 60 * 60 * 1000;
let dropsCache: ExplorerDrop[] | null = null;
let dropsPath: string | null = null;

function resolveDropsFile(): string {
  if (dropsPath) return dropsPath;
  const localDir = path.join(process.cwd(), ".data");
  try {
    if (!fs.existsSync(localDir)) fs.mkdirSync(localDir, { recursive: true });
    dropsPath = path.join(localDir, "explorer_drops.json");
    return dropsPath;
  } catch {
    const tmpDir = path.join(os.tmpdir(), "naija-pulse-os-data");
    if (!fs.existsSync(tmpDir)) fs.mkdirSync(tmpDir, { recursive: true });
    dropsPath = path.join(tmpDir, "explorer_drops.json");
    return dropsPath;
  }
}

function loadDrops(): ExplorerDrop[] {
  const cutoff = Date.now() - TTL_24H;
  if (dropsCache) {
    dropsCache = dropsCache.filter((d) => d.ts >= cutoff);
    return dropsCache;
  }
  try {
    const file = resolveDropsFile();
    if (fs.existsSync(file)) {
      const parsed = JSON.parse(fs.readFileSync(file, "utf8")) as ExplorerDrop[];
      if (Array.isArray(parsed)) {
        dropsCache = parsed.filter((d) => d.ts >= cutoff);
        return dropsCache;
      }
    }
  } catch {}
  dropsCache = [];
  return dropsCache;
}

function saveDrops(list: ExplorerDrop[]) {
  dropsCache = list.slice(0, 120);
  try {
    fs.writeFileSync(resolveDropsFile(), JSON.stringify(dropsCache), "utf8");
  } catch {}
}

function mapTagToGroundTruthKind(tag: DropTag): string {
  switch (tag) {
    case "NEPA_ON":
    case "NEPA_OFF":
      return "NEPA";
    case "HOLD_UP":
      return "TRAFFIC";
    case "ROAD_CLEAR":
      return "CLEAR";
    case "FUEL":
      return "FUEL";
    case "MARKET":
      return "PRICE";
    case "SAFETY":
      return "SECURITY";
    default:
      return "VIBE";
  }
}

async function generateAiAreaPulse(params: {
  state: string;
  town: string;
  onlineCount: number;
  nepaOnPct: number | null;
  avgBattery: number | null;
  recentDrops: ExplorerDrop[];
}): Promise<string> {
  const { state, town, onlineCount, nepaOnPct, avgBattery, recentDrops } = params;
  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey && recentDrops.length > 0) {
    try {
      const summaryInput = recentDrops
        .slice(0, 5)
        .map((d) => `[${d.tag} @ ${d.town}] ${d.text}`)
        .join(" | ");
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`,
        },
        signal: AbortSignal.timeout(2200),
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          max_tokens: 90,
          temperature: 0.5,
          messages: [
            {
              role: "system",
              content:
                "You are Naija Pulse AI. Write a punchy 1-sentence Gen-Z Nigerian street & ground-truth pulse summary from real telemetry. No fake facts.",
            },
            {
              role: "user",
              content: `Area: ${town}, ${state}. Online explorers: ${onlineCount}. NEPA ON: ${nepaOnPct ?? "N/A"}%. Avg Battery: ${avgBattery ?? "N/A"}%. Live drops: ${summaryInput}`,
            },
          ],
        }),
      });
      if (res.ok) {
        const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const txt = j.choices?.[0]?.message?.content?.trim();
        if (txt) return txt;
      }
    } catch {}
  }

  if (recentDrops.length === 0) {
    return `${town}, ${state}: ${onlineCount} live explorer${onlineCount === 1 ? "" : "s"} connected${
      nepaOnPct !== null ? ` · ${nepaOnPct}% reporting NEPA ON` : ""
    }. Drop a status, photo, or Ground Truth check below to light up your zone!`;
  }

  const topTag = recentDrops[0].tag.replace("_", " ");
  return `${town}, ${state} Live Pulse: ${recentDrops.length} real drop${
    recentDrops.length === 1 ? "" : "s"
  } in 24h (latest: ${topTag} by ${recentDrops[0].handle})${
    nepaOnPct !== null ? ` · ${nepaOnPct}% NEPA ON` : ""
  }${avgBattery !== null ? ` · Avg Battery ${avgBattery}%` : ""}.`;
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const scope = (url.searchParams.get("scope") || "all").toLowerCase();
  const state = (url.searchParams.get("state") || "Anambra").replace(/\s+state$/i, "").trim();
  const town = (url.searchParams.get("town") || "Onitsha").trim();

  const allDrops = loadDrops();
  const filtered = allDrops.filter((d) => {
    if (scope === "state") {
      return d.state.toLowerCase().includes(state.toLowerCase());
    }
    if (scope === "local" || scope === "zone") {
      return (
        d.town.toLowerCase().includes(town.toLowerCase()) ||
        d.state.toLowerCase().includes(state.toLowerCase())
      );
    }
    return true;
  });

  const allOnline = membersAllStates(scope === "state" ? state : undefined);
  const withBattery = allOnline.filter((m) => typeof m.batteryPct === "number");
  const avgBattery =
    withBattery.length > 0
      ? Math.round(withBattery.reduce((s, m) => s + (m.batteryPct ?? 0), 0) / withBattery.length)
      : null;

  const withPower = allOnline.filter((m) => Boolean(m.power));
  const nepaOnCount = withPower.filter((m) => /nepa/i.test(m.power || "")).length;
  let nepaOnPct = withPower.length > 0 ? Math.round((nepaOnCount / withPower.length) * 100) : null;

  // Factor in latest explicit NEPA_ON / NEPA_OFF drop so "NEPA OFF" immediately updates the area pulse
  const latestPowerDrop = filtered.find((d) => d.tag === "NEPA_ON" || d.tag === "NEPA_OFF");
  if (latestPowerDrop) {
    nepaOnPct = latestPowerDrop.tag === "NEPA_OFF" ? 0 : 100;
  }

  const aiPulse = await generateAiAreaPulse({
    state,
    town,
    onlineCount: allOnline.length,
    nepaOnPct,
    avgBattery,
    recentDrops: filtered,
  });

  return NextResponse.json({
    ok: true,
    scope,
    state,
    town,
    drops: filtered.slice(0, 30),
    telemetry: {
      onlineCount: allOnline.length,
      nepaOnPct,
      avgBattery,
      drops24h: filtered.length,
    },
    aiPulse,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: "post" | "react" | "verify" | "ai_polish";
      dropId?: string;
      emoji?: string;
      handle?: string;
      town?: string;
      state?: string;
      lat?: number;
      lng?: number;
      tag?: DropTag;
      text?: string;
      mediaType?: "none" | "image" | "video";
      mediaUrl?: string;
      batteryPct?: number | null;
      power?: string;
    };

    const action = body.action || "post";

    if (action === "ai_polish") {
      const rawText = (body.text || "").trim();
      if (!rawText) {
        return NextResponse.json({ ok: false, error: "Type a quick note first" }, { status: 400 });
      }
      const town = body.town || "My Zone";
      const groqKey = process.env.GROQ_API_KEY;
      if (groqKey) {
        try {
          const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${groqKey}`,
            },
            signal: AbortSignal.timeout(2500),
            body: JSON.stringify({
              model: "llama-3.1-8b-instant",
              max_tokens: 90,
              temperature: 0.6,
              messages: [
                {
                  role: "system",
                  content:
                    "Rewrite this street update into a crisp, authentic 1-sentence Gen-Z Nigerian ground-truth status drop (max 180 chars). Keep all facts accurate.",
                },
                { role: "user", content: `Location: ${town}. Draft: ${rawText}` },
              ],
            }),
          });
          if (res.ok) {
            const j = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
            const polished = j.choices?.[0]?.message?.content?.trim();
            if (polished) {
              return NextResponse.json({ ok: true, polished });
            }
          }
        } catch {}
      }
      const clean = rawText.charAt(0).toUpperCase() + rawText.slice(1);
      return NextResponse.json({
        ok: true,
        polished: `📍 ${town} Ground Truth: ${clean}${/[.!?]$/.test(clean) ? "" : "."} #NaijaPulse`,
      });
    }

    const drops = loadDrops();

    if (action === "react" && body.dropId && body.emoji) {
      const target = drops.find((d) => d.id === body.dropId);
      if (!target) return NextResponse.json({ ok: false, error: "Drop not found" }, { status: 404 });
      target.reactions[body.emoji] = (target.reactions[body.emoji] || 0) + 1;
      saveDrops(drops);
      return NextResponse.json({ ok: true, drop: target });
    }

    if (action === "verify" && body.dropId) {
      const target = drops.find((d) => d.id === body.dropId);
      if (!target) return NextResponse.json({ ok: false, error: "Drop not found" }, { status: 404 });
      target.verifies = (target.verifies || 0) + 1;
      saveDrops(drops);
      return NextResponse.json({ ok: true, drop: target });
    }

    const text = sanitizeText(body.text || "", 280);
    const mediaType = body.mediaType === "image" || body.mediaType === "video" ? body.mediaType : "none";
    const mediaUrl =
      typeof body.mediaUrl === "string" && body.mediaUrl.startsWith("data:") && body.mediaUrl.length <= 3_500_000
        ? body.mediaUrl
        : undefined;

    if (!text && !mediaUrl) {
      return NextResponse.json({ ok: false, error: "Add a status message, picture, or video" }, { status: 400 });
    }
    if (!checkRateLimit(`drop:${body.handle || "anon"}`, 15, 60_000)) {
      return NextResponse.json({ ok: false, error: "Rate limit reached. Try again in a minute." }, { status: 429 });
    }
    if (text) {
      const screen = screenPublicContent(text);
      if (!screen.allowed) {
        return NextResponse.json({ ok: false, error: screen.reason }, { status: 403 });
      }
    }

    let handle = (body.handle || "explorer").slice(0, 28);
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

    const town = (body.town || "Onitsha").slice(0, 40);
    const state = (body.state || "Anambra").replace(/\s+state$/i, "").trim().slice(0, 30);
    const tag: DropTag = body.tag || "VIBE";

    const drop: ExplorerDrop = {
      id: `drp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      handle,
      isRealUser,
      town,
      state,
      tag,
      text: text || `Live ${mediaType} drop from ${town}`,
      mediaType: mediaUrl ? mediaType : "none",
      mediaUrl,
      batteryPct: typeof body.batteryPct === "number" ? body.batteryPct : null,
      power: body.power,
      reactions: { "🔥": 0, "💯": 0, "⚡": 0, "😂": 0 },
      verifies: 1,
      ts: Date.now(),
    };

    saveDrops([drop, ...drops]);

    // Wire directly into Ground Truth Intel DB so Explorers powers Ground Truth!
    try {
      const db = getIntelDb();
      const gtKind = mapTagToGroundTruthKind(tag);
      const lat = typeof body.lat === "number" && !Number.isNaN(body.lat) ? body.lat : 6.1489;
      const lng = typeof body.lng === "number" && !Number.isNaN(body.lng) ? body.lng : 6.7874;
      db.prepare(
        "INSERT INTO ground_truth_intel (id, kind, message, town, state, lat, lng, handle, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)"
      ).run(drop.id, gtKind, drop.text, town, state, lat, lng, handle, drop.ts);
    } catch {}

    return NextResponse.json({ ok: true, drop });
  } catch {
    return NextResponse.json({ ok: false, error: "Failed to post drop" }, { status: 400 });
  }
}
