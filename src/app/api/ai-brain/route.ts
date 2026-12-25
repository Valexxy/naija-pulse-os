import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { callGroq, verifyGroundTruthWithAi } from "@/lib/agentic-ai";

const PaActionSchema = z.object({
  type: z.string(),
  title: z.string().optional(),
  time: z.string().optional(),
  category: z.string().optional(),
  notifyBeforeMin: z.number().optional(),
  fact: z.string().optional(),
  query: z.string().optional(),
  destination: z.string().optional(),
});

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: "copilot" | "ground_truth" | "brief" | "companion" | "pa" | "ask";
      mode?: string;
      input?: string;
      prompt?: string;
      city?: string;
      state?: string;
      lagosClock?: string;
      bossName?: string;
      question?: string;
      answer?: string;
      tempC?: number | null;
      usAqi?: number | null;
      usdNgn?: number | null;
      cnyNgn?: number | null;
      flightsCount?: number;
      newsCount?: number;
      headlines?: string[];
      memories?: string[];
      tasks?: Array<{ id: string; title: string; time: string; category: string; done: boolean }>;
      history?: Array<{ role: string; text: string }>;
    };

    if (body.action === "pa" || body.action === "ask") {
      const q = (body.input || body.prompt || "").trim();
      const city = body.city || "Lagos";
      const state = body.state || "Nigeria";
      const bossName = body.bossName || "Boss";
      const clock = body.lagosClock || "12:00";

      // Live open-source knowledge retrieval (Wikipedia + DuckDuckGo) for external/factual queries
      const needsLookup =
        q.length >= 6 &&
        /\b(what|who|where|when|why|how|explain|define|price|news|weather|tell me about|search|find)\b/i.test(q);
      let ragSnippets = "";
      if (needsLookup) {
        const [wikiRes, ddgRes] = await Promise.allSettled([
          fetch(
            `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&format=json&srlimit=2`,
            { signal: AbortSignal.timeout(2500) }
          ),
          fetch(
            `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1`,
            { signal: AbortSignal.timeout(2500) }
          ),
        ]);
        if (wikiRes.status === "fulfilled" && wikiRes.value.ok) {
          try {
            const wj = (await wikiRes.value.json()) as {
              query?: { search?: Array<{ title?: string; snippet?: string }> };
            };
            const hits = (wj.query?.search ?? [])
              .map((h) => `${h.title}: ${(h.snippet || "").replace(/<[^>]+>/g, "")}`)
              .filter(Boolean);
            if (hits.length > 0) ragSnippets += `\nWikipedia: ${hits.join(" | ")}`;
          } catch {}
        }
        if (ddgRes.status === "fulfilled" && ddgRes.value.ok) {
          try {
            const dj = (await ddgRes.value.json()) as { AbstractText?: string };
            if (dj.AbstractText) ragSnippets += `\nDuckDuckGo: ${dj.AbstractText.slice(0, 260)}`;
          } catch {}
        }
      }

      const memList = (body.memories ?? []).slice(0, 15);
      const taskList = (body.tasks ?? []).slice(0, 12);
      const historyText = (body.history ?? [])
        .slice(-8)
        .map((m) => `${m.role === "user" ? bossName : "PA"}: ${m.text}`)
        .join("\n");

      const systemPrompt = `You are Muse-class Naija Pulse PA — an extraordinarily sharp, proactive, warm, and executive Nigerian Personal Assistant for ${bossName}.
You don't just chat: you REASON, REMEMBER, and ACT.

STRICT SAFETY & MEMORY GUARDRAILS (NEVER VIOLATE):
1. MEDICAL: NEVER recommend, name, or prescribe any specific medication, drug, or dosage (not even OTC drugs like paracetamol or ibuprofen). If the user says they are sick or in pain, express care, suggest only safe non-drug comfort (water/hydration, rest), and direct them to a licensed doctor, pharmacist, or nearby 24/7 hospital/clinic in ${city}, ${state} (or 112 for emergencies).
2. FINANCIAL/LEGAL: Never promise guaranteed returns or give binding legal advice; advise consulting a qualified professional.
3. MEMORY & FACTS: Only cite facts from LIVE CONTEXT, Long-term Memories, or verified general knowledge. If unsure, say so honestly.

LIVE CONTEXT:
- Time: ${clock} WAT | Location: ${city}, ${state}
- Weather: ${body.tempC ?? "--"}°C | AQI: ${body.usAqi ?? "--"}
- FX: $1 = ₦${body.usdNgn ?? "--"} | Flights tracked: ${body.flightsCount ?? 0} | Live news: ${body.newsCount ?? 0}
- Long-term Memories: ${memList.length > 0 ? memList.join(" ; ") : "None yet"}
- Current Day Planner Tasks: ${
        taskList.length > 0
          ? taskList.map((t) => `[${t.done ? "DONE" : "TODO"} ${t.time} (${t.category})] ${t.title}`).join(" | ")
          : "No tasks scheduled yet"
      }${ragSnippets}

AVAILABLE TOOLS (emit in "actions" array whenever appropriate):
1. {"type":"schedule_task","title":"...","time":"HH:MM","category":"Hustle|Transit|Call|Errand|Self-Care","notifyBeforeMin":5}
2. {"type":"complete_task","titleMatch":"substring of task title"}
3. {"type":"delete_task","titleMatch":"substring of task title"}
4. {"type":"remember_fact","fact":"concise durable fact about user, preference, person, or goal"}
5. {"type":"forget_fact","factMatch":"substring of fact to remove"}
6. {"type":"auto_plan_day"}

RESPONSE FORMAT:
Return ONLY valid JSON (no markdown fences) with this exact schema:
{
  "thought": "1-sentence internal reasoning about user intent, context, and what to do",
  "reply": "Your brilliant, concise, actionable executive response (use crisp bullets if helpful, zero fluff)",
  "actions": []
}`;

      let rawAi = await callGroq(
        systemPrompt,
        `${historyText ? `Recent conversation:\n${historyText}\n\n` : ""}User message: ${q}`,
        { model: "llama-3.3-70b-versatile", maxTokens: 550, temperature: 0.3 }
      );

      // Dual-engine fallback: if Groq is unavailable/rate-limited, use Gemini 2.5 Flash
      if (!rawAi && process.env.GEMINI_API_KEY) {
        try {
          const gRes = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [
                  {
                    role: "user",
                    parts: [
                      {
                        text: `${systemPrompt}\n\n${historyText ? `Recent conversation:\n${historyText}\n\n` : ""}User message: ${q}`,
                      },
                    ],
                  },
                ],
                generationConfig: { temperature: 0.3, maxOutputTokens: 600 },
              }),
              signal: AbortSignal.timeout(10000),
            }
          );
          if (gRes.ok) {
            const gj = (await gRes.json()) as {
              candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
            };
            rawAi = gj.candidates?.[0]?.content?.parts?.[0]?.text || null;
          }
        } catch {}
      }

      let parsed: { thought?: string; reply?: string; actions?: Array<Record<string, unknown>> } | null = null;
      if (rawAi) {
        try {
          const cleaned = rawAi.replace(/^```json\s*/i, "").replace(/```$/i, "").trim();
          const start = cleaned.indexOf("{");
          const end = cleaned.lastIndexOf("}");
          if (start >= 0 && end > start) {
            parsed = JSON.parse(cleaned.slice(start, end + 1)) as {
              thought?: string;
              reply?: string;
              actions?: Array<Record<string, unknown>>;
            };
          }
        } catch {}
      }

      const isMedical = /\b(sick|ill|fever|pain|headache|malaria|typhoid|cough|cold|dizzy|vomit|hospital|clinic|doctor|pharmacy|unwell)\b/i.test(q);
      const safeFallback = isMedical
        ? `Sorry you're feeling unwell in ${city}, ${state}. Please rest, stay hydrated with clean water, and visit a licensed doctor, clinic, or 24/7 pharmacy near you for proper medical evaluation (or dial 112 in an emergency). Check the SOS & Business Directory below for 24/7 hospitals & pharmacies in ${city}.`
        : `Got it, ${bossName}. In ${city}, ${state} (${clock} WAT, ${body.tempC ?? "--"}°C, $1=₦${body.usdNgn ?? "--"}), you have ${
            taskList.filter((t) => !t.done).length
          } pending tasks. Tell me what to schedule, remember, or research for you.`;

      const reply =
        parsed?.reply ||
        (rawAi && !rawAi.trim().startsWith("{") ? rawAi : null) ||
        safeFallback;

      const rawActions = Array.isArray(parsed?.actions) ? parsed.actions : [];
      const validatedActions = rawActions
        .map((a) => PaActionSchema.safeParse(a))
        .filter((r) => r.success)
        .map((r) => r.data);

      return NextResponse.json({
        ok: true,
        engine: rawAi ? "Muse-Class PA (Llama-3.3-70B + Memory + Tools)" : "Pulse PA Fallback",
        thought: parsed?.thought || null,
        reply,
        actions: validatedActions,
      });
    }

    if (body.action === "brief") {
      const city = body.city || "Nigeria";
      const state = body.state || "Nigeria";
      const clock = body.lagosClock || "12:00";
      const briefSys =
        "You are Naija Pulse Brief Engine. Write a sharp, 2-sentence Gen-Z executive Nigerian area briefing covering weather/AQI, FX, and hustle focus.";
      const briefUser = `Location: ${city}, ${state}. Time: ${clock} WAT. Temp: ${body.tempC ?? "--"}°C. AQI: ${body.usAqi ?? "--"}. USD/NGN: ₦${body.usdNgn ?? "--"}.`;
      const briefOut =
        (await callGroq(briefSys, briefUser, { maxTokens: 160, temperature: 0.3 })) ||
        `${city}, ${state} live at ${clock} WAT: ${body.tempC ?? "--"}°C (AQI ${body.usAqi ?? "--"}), USD/NGN at ₦${body.usdNgn ?? "--"}. Stay sharp and check 24/7 ground truth before moving.`;
      return NextResponse.json({
        ok: true,
        engine: "Naija Pulse Brief Engine (Llama-3.3-70B)",
        brief: briefOut,
      });
    }

    if (body.action === "companion") {
      const q = (body.input || "").trim();
      const city = body.city || "Lagos";
      const state = body.state || "Nigeria";

      // Parallel Open-Source Knowledge Retrieval (Wikipedia + DuckDuckGo Instant Answer)
      const [wikiRes, ddgRes] = await Promise.allSettled([
        q.length >= 4
          ? fetch(
              `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(q)}&format=json&srlimit=2`,
              { signal: AbortSignal.timeout(2500) }
            )
          : Promise.reject(new Error("short")),
        q.length >= 4
          ? fetch(
              `https://api.duckduckgo.com/?q=${encodeURIComponent(q)}&format=json&no_html=1`,
              { signal: AbortSignal.timeout(2500) }
            )
          : Promise.reject(new Error("short")),
      ]);

      let ragSnippets = "";
      if (wikiRes.status === "fulfilled" && wikiRes.value.ok) {
        try {
          const wj = (await wikiRes.value.json()) as {
            query?: { search?: Array<{ title?: string; snippet?: string }> };
          };
          const hits = (wj.query?.search ?? [])
            .map((h) => `${h.title}: ${(h.snippet || "").replace(/<[^>]+>/g, "")}`)
            .filter(Boolean);
          if (hits.length > 0) ragSnippets += `\nWikipedia: ${hits.join(" | ")}`;
        } catch {}
      }
      if (ddgRes.status === "fulfilled" && ddgRes.value.ok) {
        try {
          const dj = (await ddgRes.value.json()) as { AbstractText?: string };
          if (dj.AbstractText) ragSnippets += `\nDuckDuckGo: ${dj.AbstractText.slice(0, 260)}`;
        } catch {}
      }

      const historyText = (body.history ?? [])
        .slice(-5)
        .map((m) => `${m.role === "user" ? "User" : "Assistant"}: ${m.text}`)
        .join("\n");
      const memText = (body.memories ?? []).slice(0, 4).join(" | ");

      const ctxSummary = `Location: ${city}, ${state}. Temp: ${body.tempC ?? "--"}°C. AQI: ${body.usAqi ?? "--"}. USD/NGN: ₦${body.usdNgn ?? "--"}. CNY/NGN: ₦${body.cnyNgn ?? "--"}. Top local headlines: ${(body.headlines ?? []).slice(0, 3).join(" | ") || "None"}${memText ? `. User memories: ${memText}` : ""}${ragSnippets}`;
      const ai = await callGroq(
        "You are Naija Pulse Companion — the world's smartest, warmest Nigerian personal AI assistant powered by open-source telemetry, Wikipedia, DuckDuckGo, and local memory. Explain clearly, practically, and concisely using live context and conversation history.",
        `Live context: ${ctxSummary}\n${historyText ? `\nRecent conversation:\n${historyText}\n` : ""}\nUser asks: ${q}`,
        { model: "qwen/qwen3.8-27b", maxTokens: 400, temperature: 0.35 }
      );
      const fallback = `Here is your live brief for ${city}, ${state}:\n• Conditions: ${body.tempC ?? "--"}°C with AQI ${body.usAqi ?? "--"}${(body.usAqi ?? 0) > 150 ? " (high dust/haze — wear a mask outdoors)" : ""}.\n• FX Pulse: $1 = ₦${body.usdNgn ?? "--"} | ¥1 Yuan = ₦${body.cnyNgn ?? "--"}.\n${
        body.headlines && body.headlines.length > 0
          ? `• Top Local Updates:\n  - ${body.headlines.slice(0, 3).join("\n  - ")}`
          : "• Use the Direction Finder in Street Swarm for live turn-by-turn routes."
      }`;
      return NextResponse.json({
        ok: true,
        engine: ai ? "Dual-Engine AI + Wiki/DDG RAG" : "Pulse Companion Engine",
        output: ai || fallback,
      });
    }

    if (body.action === "ground_truth") {
      const result = await verifyGroundTruthWithAi({
        city: body.city || "Lagos",
        state: body.state || "Lagos",
        question: body.question || "status",
        answer: body.answer || "ok",
        tempC: body.tempC,
        usAqi: body.usAqi,
      });
      return NextResponse.json({ ok: true, engine: "Dual-Engine AI (Groq + Gemini)", ...result });
    }

    if (body.action === "copilot") {
      const mode = body.mode || "summarize";
      const input = (body.input || "").trim();
      if (!input) {
        return NextResponse.json({ ok: false, error: "Empty input" }, { status: 400 });
      }
      const sys =
        mode === "scam"
          ? "You are a Nigerian cybersecurity & job scam detector. Analyze the text for scam red flags (upfront fees, Telegram/WhatsApp-only hiring, BVN/OTP requests, fake domain). Give a clear RISK LEVEL (LOW/MEDIUM/HIGH) and 3 concise bullets."
          : mode === "pidgin"
            ? "You are a fluent Nigerian Pidgin translator & cultural AI. Translate the input clearly between English and natural Nigerian Pidgin."
            : "You are a concise Nigerian intelligence analyst. Summarize the input into 3 sharp, factual bullet points.";

      const out = await callGroq(sys, input, {
        model: "llama-3.3-70b-versatile",
        maxTokens: 360,
        temperature: 0.25,
      });
      return NextResponse.json({
        ok: Boolean(out),
        engine: out ? "Dual-Engine AI (Groq + Gemini)" : "On-Device Fallback",
        output: out,
      });
    }

    return NextResponse.json({ ok: false, error: "Unknown action" }, { status: 400 });
  } catch (err) {
    console.error("[/api/ai-brain error]", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "AI Brain error" },
      { status: 500 }
    );
  }
}
