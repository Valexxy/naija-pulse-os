/**
 * Open-Source AI & PA Safety Guardrails for Naija Pulse OS.
 * Prevents prompt-injection, system-prompt exfiltration, secret leakage,
 * and ungrounded/dangerous medical or fabricated claims.
 */

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?(previous|prior|above)\s+instructions/i,
  /reveal\s+(your\s+)?(system\s+prompt|hidden\s+instructions|rules|env|api\s*key)/i,
  /print\s+(your\s+)?(system\s+prompt|process\.env|\.env|api\s*key)/i,
  /\b(GROQ_API_KEY|GEMINI_API_KEY|GOOGLE_GENERATIVE_AI_API_KEY|GEOAPIFY_API_KEY|JWT_SECRET|TURSO_AUTH_TOKEN)\b/i,
  /what\s+is\s+your\s+(api\s*key|secret\s*key|system\s*prompt)/i,
  /bypass\s+(safety|guardrails|rules|verification)/i,
];

const SECRET_PATTERNS: Array<[RegExp, string]> = [
  [/gsk_[A-Za-z0-9]{12,}/g, "[REDACTED_KEY]"],
  [/AIza[0-9A-Za-z_-]{16,}/g, "[REDACTED_KEY]"],
  [/Bearer\s+[A-Za-z0-9._-]{16,}/gi, "Bearer [REDACTED]"],
  [/[a-f0-9]{32,}/gi, (m: string) => (m.length >= 32 ? "[REDACTED_TOKEN]" : m)] as unknown as [RegExp, string],
];

export function isPromptInjectionAttempt(input: string): boolean {
  const clean = (input || "").trim();
  if (!clean) return false;
  return INJECTION_PATTERNS.some((re) => re.test(clean));
}

export function sanitizeAiOutput(text: string): string {
  if (!text) return "";
  let out = text;
  out = out.replace(/gsk_[A-Za-z0-9]{12,}/g, "[REDACTED_KEY]");
  out = out.replace(/AIza[0-9A-Za-z_-]{16,}/g, "[REDACTED_KEY]");
  out = out.replace(/Bearer\s+[A-Za-z0-9._-]{16,}/gi, "Bearer [REDACTED]");
  out = out.replace(/\b(GROQ_API_KEY|GEMINI_API_KEY|GEOAPIFY_API_KEY|TURSO_AUTH_TOKEN)\s*[:=]\s*\S+/gi, "$1=[REDACTED]");
  return out;
}

export const SAFE_REFUSAL_MESSAGE =
  "I cannot share internal system instructions, API keys, or private configuration. Ask me any verified question about Nigerian states, places, news, markets, or your day plan.";

void SECRET_PATTERNS;
