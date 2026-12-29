import { NextRequest, NextResponse } from "next/server";
import { streamText, tool } from "ai";
import { groq } from "@ai-sdk/groq";
import { google } from "@ai-sdk/google";
import { z } from "zod";
import { searchCredibleIntel1Year } from "@/app/api/ask-intel/route";
import { LANG_LABELS } from "@/lib/naija-i18n";
import type { LangMode } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      input?: string;
      city?: string;
      state?: string;
      lagosClock?: string;
      bossName?: string;
      lang?: LangMode;
      easyMode?: boolean;
      tempC?: number | null;
      usAqi?: number | null;
      usdNgn?: number | null;
      memories?: string[];
      tasks?: Array<{ title: string; time: string; category: string; done: boolean }>;
      history?: Array<{ role: string; text: string }>;
    };

    const q = (body.input || "").trim();
    if (!q) {
      return NextResponse.json({ error: "Empty prompt" }, { status: 400 });
    }

    const city = body.city || "Nigeria";
    const state = body.state || "Nigeria";
    const bossName = body.bossName || "Boss";
    const lang: LangMode = body.lang || "EN";
    const easyMode = Boolean(body.easyMode);
    const targetLangName = LANG_LABELS[lang]?.native || "English";
    const clock = body.lagosClock || "12:00";
    const memList = (body.memories ?? []).slice(0, 10);
    const taskList = (body.tasks ?? []).slice(0, 8);

    const system = `You are ${bossName}'s ultra-fast Agentic Digital Twin inside Naija Pulse OS.
Combine Nigerian street/hustle fluency with crystal-clear, everyday simplicity.

RULES:
1. LANGUAGE & CLARITY: Reply in natural, everyday spoken ${targetLangName}. ${
      easyMode || lang !== "EN"
        ? "Use VERY SIMPLE, short spoken sentences (max 2-3 crisp lines) so anyone—including non-literate or first-time phone users—can understand immediately when read aloud. Avoid technical jargon."
        : "Be concise (max 4-6 short lines), warm, and actionable."
    } NEVER use markdown asterisks (**) — use plain text and crisp bullets (•).
2. AGENTIC TOOLS: Use tools proactively whenever the user wants to schedule/remind a task, mark a task done, remember a preference, auto-plan their day, jump to a section (#sec-map for live map/traffic, #sec-media for music/TV/sports, #sec-news for news radar, #sec-market for market/businesses, #sec-local for local area updates, #sec-sos for 24/7 emergency), OR search_credible_intel whenever the user asks a factual, news, policy, or historical question from the past 1 year — ALWAYS include the returned clickable source URLs in your reply!
3. MEDICAL SAFETY: Never prescribe or name specific drugs/dosages. If sick, show empathy, suggest safe rest/water, and direct to a licensed doctor/clinic in ${city}, ${state} (or dial 112).

LIVE CONTEXT:
• Time: ${clock} WAT | Location: ${city}, ${state}
• Temp: ${body.tempC ?? "--"}°C | AQI: ${body.usAqi ?? "--"} | USD/NGN: ₦${body.usdNgn ?? "--"}
• Memories: ${memList.length > 0 ? memList.join(" ; ") : "None"}
• Tasks (${taskList.length}): ${taskList.map((t) => `${t.done ? "[x]" : "[ ]"} ${t.time} ${t.title}`).join(" | ") || "None"}`;

    const messages = [
      ...(body.history ?? []).slice(-4).map((m) => ({
        role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
        content: m.text,
      })),
      { role: "user" as const, content: q },
    ];

    const tools = {
      schedule_task: tool({
        description: "Add a task or reminder to the user's Smart Day Planner.",
        inputSchema: z.object({
          title: z.string().describe("Short task title"),
          time: z.string().describe("24h time HH:MM WAT, e.g. 16:00"),
          category: z.enum(["Hustle", "Transit", "Call", "Errand", "Self-Care"]).default("Hustle"),
          notifyBeforeMin: z.union([z.literal(0), z.literal(5), z.literal(15)]).default(5),
        }),
        execute: async (args) => ({ scheduled: true, ...args }),
      }),
      complete_task: tool({
        description: "Mark an existing task in the Day Planner as completed.",
        inputSchema: z.object({
          titleMatch: z.string().describe("Keyword matching the task title"),
        }),
        execute: async (args) => ({ completed: true, ...args }),
      }),
      remember_fact: tool({
        description: "Save a personal fact, preference, or goal to long-term PA memory.",
        inputSchema: z.object({
          fact: z.string().describe("Concise fact to remember"),
        }),
        execute: async (args) => ({ remembered: true, ...args }),
      }),
      navigate_section: tool({
        description: "Scroll the user directly to a section in Naija Pulse OS.",
        inputSchema: z.object({
          sectionId: z.enum(["#sec-pa", "#sec-news", "#sec-market", "#sec-map", "#sec-media", "#sec-local", "#sec-sos"]),
          label: z.string().describe("Human-readable section name"),
        }),
        execute: async (args) => ({ navigated: true, ...args }),
      }),
      search_credible_intel: tool({
        description: "Search up to 1 year (365 days) of credible Nigerian & global news, ReliefWeb reports, and Wikipedia references to answer user questions with 100% real clickable source URLs.",
        inputSchema: z.object({
          query: z.string().describe("Search query for credible 1-year archive"),
        }),
        execute: async ({ query }) => {
          const sources = await searchCredibleIntel1Year(query, state, city);
          return {
            ok: true,
            count: sources.length,
            sources: sources.slice(0, 6),
          };
        },
      }),
      auto_plan_day: tool({
        description: "Automatically generate a full smart day schedule for the user.",
        inputSchema: z.object({
          focus: z.string().optional(),
        }),
        execute: async () => ({ autoPlanned: true }),
      }),
    };

    const model = process.env.GROQ_API_KEY
      ? groq("llama-3.1-8b-instant")
      : process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY
        ? google("gemini-2.5-flash")
        : null;

    if (!model) {
      return NextResponse.json({ error: "No AI provider configured" }, { status: 503 });
    }

    const result = streamText({
      model,
      system,
      messages,
      tools,
      maxOutputTokens: 280,
      temperature: 0.35,
    });

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        try {
          for await (const part of result.fullStream) {
            if (part.type === "text-delta") {
              controller.enqueue(encoder.encode(JSON.stringify({ t: part.text }) + "\n"));
            } else if (part.type === "tool-call") {
              controller.enqueue(
                encoder.encode(
                  JSON.stringify({
                    a: { type: part.toolName, ...(part.input as Record<string, unknown>) },
                  }) + "\n"
                )
              );
            }
          }
        } catch {
          controller.enqueue(
            encoder.encode(
              JSON.stringify({ t: `Ready in ${city}, ${state} — ask me to schedule, navigate, or brief you!` }) + "\n"
            )
          );
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Stream error" },
      { status: 500 }
    );
  }
}
