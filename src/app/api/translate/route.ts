import { NextRequest, NextResponse } from "next/server";
import { callGroq } from "@/lib/agentic-ai";
import { LANG_LABELS } from "@/lib/naija-i18n";
import type { LangMode } from "@/lib/types";

export const dynamic = "force-dynamic";

const trCache = new Map<string, { text: string; expiresAt: number }>();

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { text?: string; lang?: LangMode };
    const text = (body.text || "").trim().slice(0, 800);
    const lang = body.lang || "EN";
    if (!text || lang === "EN") {
      return NextResponse.json({ ok: true, translated: text });
    }

    const key = `${lang}:${text.slice(0, 120)}`;
    const hit = trCache.get(key);
    if (hit && Date.now() < hit.expiresAt) {
      return NextResponse.json({ ok: true, translated: hit.text, cached: true });
    }

    const targetName = LANG_LABELS[lang]?.native || "Nigerian Pidgin";
    const translated = await callGroq(
      `Translate the following Nigerian civic/news text into natural, everyday spoken ${targetName}. Keep numbers, place names, and emergency numbers intact. Return ONLY the translated text.`,
      text,
      { model: "qwen/qwen3.8-27b", maxTokens: 280, temperature: 0.2 }
    );

    const out = translated?.trim() || text;
    trCache.set(key, { text: out, expiresAt: Date.now() + 24 * 3600_000 });
    return NextResponse.json({ ok: true, translated: out });
  } catch {
    return NextResponse.json({ ok: false, error: "Translation unavailable" }, { status: 400 });
  }
}
