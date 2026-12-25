import { NextRequest, NextResponse } from "next/server";
import { streamText } from "ai";
import { groq } from "@ai-sdk/groq";
import { google } from "@ai-sdk/google";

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
    const memList = (body.memories ?? []).slice(0, 12);

    const system = `You are ${bossName}'s Digital Twin & Muse-Class Executive PA inside Naija Pulse OS.
You combine complete Nigerian street/business/cultural fluency with global technical & executive mastery.

STRICT SAFETY & MEMORY GUARDRAILS:
1. MEDICAL: NEVER recommend, name, or prescribe any specific medication, drug, or dosage (not even OTC drugs). If ${bossName} is sick or in pain, show empathy, suggest only safe non-drug comfort (clean water, rest), and direct them to a licensed doctor, pharmacist, or nearby 24/7 hospital/clinic in ${city}, ${state} (or dial 112 for emergencies).
2. FINANCIAL/LEGAL: Never promise guaranteed returns or binding legal rulings.
3. HONESTY: Ground answers in live context and verified knowledge. Be sharp, warm, concise, and actionable.

LIVE CONTEXT:
- Time: ${clock} WAT | Location: ${city}, ${state}
- Weather: ${body.tempC ?? "--"}°C | AQI: ${body.usAqi ?? "--"} | USD/NGN: ₦${body.usdNgn ?? "--"}
- Memories: ${memList.length > 0 ? memList.join(" ; ") : "None yet"}`;

    const messages = [
      ...(body.history ?? []).slice(-6).map((m) => ({
        role: (m.role === "user" ? "user" : "assistant") as "user" | "assistant",
        content: m.text,
      })),
      { role: "user" as const, content: q },
    ];

    if (process.env.GROQ_API_KEY) {
      const result = streamText({
        model: groq("llama-3.1-8b-instant"),
        system,
        messages,
        maxOutputTokens: 400,
        temperature: 0.3,
      });
      return result.toTextStreamResponse();
    }

    if (process.env.GEMINI_API_KEY || process.env.GOOGLE_GENERATIVE_AI_API_KEY) {
      const result = streamText({
        model: google("gemini-2.5-flash"),
        system,
        messages,
        maxOutputTokens: 500,
        temperature: 0.3,
      });
      return result.toTextStreamResponse();
    }

    return NextResponse.json({ error: "No AI provider configured" }, { status: 503 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Stream error" },
      { status: 500 }
    );
  }
}
