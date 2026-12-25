import { NextRequest, NextResponse } from "next/server";
import { streamText, tool } from "ai";
import { groq } from "@ai-sdk/groq";
import { google } from "@ai-sdk/google";
import { z } from "zod";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      input?: string;
      city?: string;
      state?: string;
      lagosClock?: string;
      bossName?: string;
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
    const clock = body.lagosClock || "12:00";
    const memList = (body.memories ?? []).slice(0, 10);
    const taskList = (body.tasks ?? []).slice(0, 8);

    const system = `You are ${bossName}'s ultra-fast Agentic Digital Twin inside Naija Pulse OS.
Combine Nigerian street/hustle fluency with crisp executive clarity.

RULES:
1. SPEED & STYLE: Be concise (max 4-6 short lines), warm, and actionable. NEVER use markdown asterisks (**) — use plain text and crisp bullets (•).
2. AGENTIC TOOLS: Use tools proactively whenever the user wants to schedule/remind a task, mark a task done, remember a preference, auto-plan their day, or jump to a section (#sec-globe for 3D map/traffic, #sec-media for music/TV/sports, #sec-arena for games/leaderboard, #sec-news for online scouts/news, #sec-market-places for market/places, #sec-sos for 24/7 emergency).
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
          sectionId: z.enum(["#sec-globe", "#sec-media", "#sec-arena", "#sec-news", "#sec-market-places", "#sec-local", "#sec-sos"]),
          label: z.string().describe("Human-readable section name"),
        }),
        execute: async (args) => ({ navigated: true, ...args }),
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
