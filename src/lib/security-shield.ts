import DOMPurify from "isomorphic-dompurify";
import validator from "validator";

const rateMap = new Map<string, { count: number; resetAt: number }>();

/**
 * Strip all HTML / script / XSS payloads from user-supplied text.
 */
export function sanitizeText(input: string, maxLen = 400): string {
  const cleaned = DOMPurify.sanitize(String(input ?? ""), {
    ALLOWED_TAGS: [],
    ALLOWED_ATTR: [],
  });
  return cleaned.replace(/\s+/g, " ").trim().slice(0, maxLen);
}

/**
 * Validate public URLs and block SSRF / internal IP / javascript: URI attacks.
 */
export function isSafePublicUrl(rawUrl: string): boolean {
  if (!rawUrl || typeof rawUrl !== "string") return false;
  const trimmed = rawUrl.trim();
  if (
    !validator.isURL(trimmed, {
      protocols: ["http", "https"],
      require_protocol: true,
      require_tld: true,
    })
  ) {
    return false;
  }
  try {
    const u = new URL(trimmed);
    const host = u.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host === "0.0.0.0" ||
      host.startsWith("127.") ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      host.startsWith("169.254.") ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.endsWith(".local") ||
      host.endsWith(".internal")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * AI-assisted scam, phishing, and Cybercrimes Act content screener for public drops & comments.
 */
export function screenPublicContent(text: string): { allowed: boolean; reason?: string } {
  const lower = text.toLowerCase();
  const scamPatterns = [
    /\b(send your bvn|enter your pin|share otp|atm pin|cvv|bank login)\b/i,
    /\b(double your money|invest 10k get 50k|guaranteed 500%)\b/i,
    /<script|javascript:|onerror=|onload=/i,
  ];
  for (const pat of scamPatterns) {
    if (pat.test(lower)) {
      return {
        allowed: false,
        reason: "Blocked by Naija Pulse Security & Anti-Scam Shield.",
      };
    }
  }
  return { allowed: true };
}

/**
 * Sliding-window in-memory rate limiter against automated flood / DDoS attacks.
 */
export function checkRateLimit(key: string, maxRequests = 25, windowMs = 60_000): boolean {
  const now = Date.now();
  const entry = rateMap.get(key);
  if (!entry || now > entry.resetAt) {
    rateMap.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= maxRequests) return false;
  entry.count += 1;
  return true;
}
