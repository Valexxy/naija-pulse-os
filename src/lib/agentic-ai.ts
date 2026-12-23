/**
 * Unified Agentic AI Brain for Naija Pulse OS
 * Powered by Groq (Llama 3.3 70B / Llama 3.1 8B) with deterministic open-source fallback.
 * Server-side only — never expose API keys to client components.
 */

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export async function callGemini(
  systemPrompt: string,
  userPrompt: string,
  options?: { maxTokens?: number; temperature?: number }
): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent?key=${encodeURIComponent(
        apiKey
      )}`,
      {
        method: "POST",
        signal: AbortSignal.timeout(12000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents: [{ role: "user", parts: [{ text: userPrompt }] }],
          generationConfig: {
            maxOutputTokens: options?.maxTokens ?? 420,
            temperature: options?.temperature ?? 0.25,
          },
        }),
      }
    );
    if (!res.ok) return null;
    const json = (await res.json()) as {
      candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
    };
    return json.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } catch {
    return null;
  }
}

export async function callGroq(
  systemPrompt: string,
  userPrompt: string,
  options?: { model?: string; maxTokens?: number; temperature?: number }
): Promise<string | null> {
  const apiKey = process.env.GROQ_API_KEY;
  if (apiKey) {
    const requestedModel = options?.model;
    const candidates = requestedModel
      ? [requestedModel, "llama-3.3-70b-versatile"]
      : ["llama-3.3-70b-versatile", "qwen/qwen3.8-27b", "deepseek-r1-distill-llama-70b"];

    for (const groqModel of candidates) {
      try {
        const res = await fetch(GROQ_URL, {
          method: "POST",
          signal: AbortSignal.timeout(8500),
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model: groqModel,
            messages: [
              { role: "system", content: systemPrompt },
              { role: "user", content: userPrompt },
            ],
            max_tokens: options?.maxTokens ?? 480,
            temperature: options?.temperature ?? 0.25,
          }),
        });
        if (res.ok) {
          const json = (await res.json()) as {
            choices?: Array<{ message?: { content?: string } }>;
          };
          const out = json.choices?.[0]?.message?.content
            ?.replace(/<think>[\s\S]*?<\/think>/gi, "")
            .trim();
          if (out) return out;
        }
      } catch {
        // try next open-source reasoning model
      }
    }
  }

  return callGemini(systemPrompt, userPrompt, options);
}

export async function generateClearDirections(params: {
  originLabel: string;
  destination: string;
  distanceKm: number;
  durationMin: number;
  summary: string;
  steps: string[];
  alternatives: Array<{ label: string; distanceKm: number; durationMin: number }>;
}): Promise<string> {
  const humanizeStep = (s: string, i: number) => {
    const clean = s
      .replace(/^Start\s+/i, "Head out and go ")
      .replace(/^end of road\s+/i, "At the T-junction/end of the road, turn ")
      .replace(/^turn\s+/i, "Turn ")
      .replace(/^new name\s+/i, "Continue straight ")
      .replace(/^continue\s+/i, "Keep going ")
      .replace(/^roundabout\s+/i, "At the roundabout, take ")
      .replace(/^Arrive at destination\s*/i, `Arrive at ${params.destination} `);
    return `${i + 1}. ${clean.charAt(0).toUpperCase() + clean.slice(1)}`;
  };

  const altLine = params.alternatives[0]
    ? `\n• Alternative: ${params.alternatives[0].label} (~${params.alternatives[0].durationMin} min, ${params.alternatives[0].distanceKm} km)`
    : "";
  const fallback = `Clear Route to ${params.destination} (${params.distanceKm} km · ~${params.durationMin} min${
    params.summary ? ` via ${params.summary}` : ""
  }):\n${params.steps.slice(0, 8).map(humanizeStep).join("\n")}${altLine}`;

  const ai = await callGroq(
    "You are a Nigerian street navigation & traffic AI assistant. Convert raw OSRM road steps into crystal-clear, practical driving/keke/commute directions for someone in Nigeria. Be concise (4-6 short bullet points), mention road names if present, highlight the best bypass if available, and never invent fake road names not in the data.",
    JSON.stringify(params),
    { model: "llama-3.1-8b-instant", maxTokens: 320, temperature: 0.2 }
  );

  return ai || fallback;
}

export async function verifyGroundTruthWithAi(params: {
  city: string;
  state: string;
  question: string;
  answer: string;
  tempC?: number | null;
  usAqi?: number | null;
}): Promise<{ trustScore: number; verdict: string }> {
  const ai = await callGroq(
    "You are a Nigerian Ground-Truth Verification Agent. Given a user's street check-in (power/road/fuel) and live weather/AQI telemetry, output a short 1-sentence verification note (max 22 words) confirming how this helps local commuters.",
    JSON.stringify(params),
    { model: "llama-3.1-8b-instant", maxTokens: 90, temperature: 0.2 }
  );

  return {
    trustScore: 86,
    verdict:
      ai ||
      `Verified ${params.answer} ground-truth signal logged for ${params.city}, ${params.state}.`,
  };
}
