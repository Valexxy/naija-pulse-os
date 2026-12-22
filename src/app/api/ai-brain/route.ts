import { NextRequest, NextResponse } from "next/server";
import { callGroq, verifyGroundTruthWithAi } from "@/lib/agentic-ai";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      action?: "copilot" | "ground_truth" | "brief" | "companion";
      mode?: string;
      input?: string;
      city?: string;
      state?: string;
      question?: string;
      answer?: string;
      tempC?: number | null;
      usAqi?: number | null;
      usdNgn?: number | null;
      cnyNgn?: number | null;
      headlines?: string[];
      memories?: string[];
      history?: Array<{ role: string; text: string }>;
    };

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
  } catch {
    return NextResponse.json({ ok: false, error: "AI Brain error" }, { status: 500 });
  }
}
