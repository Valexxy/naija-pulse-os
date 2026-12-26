export type PipelineSection = "NEWS" | "EVENTS" | "UPCOMING_EVENTS" | "JOBS" | "OPPORTUNITIES";

const JUNK_PATTERNS =
  /just a moment|access denied|403 forbidden|404 not found|page not found|\[removed\]|captcha|enable javascript|cloudflare|subscribe to read/i;

const SCAM_JOB_PATTERNS =
  /pay registration|processing fee|send your bvn|send otp|atm pin|whatsapp for fee|pay before interview/i;

export function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&apos;|&#039;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#8217;/g, "’")
    .replace(/&#8216;/g, "‘")
    .replace(/&#8220;|&#8221;/g, '"')
    .replace(/&#8211;|&#8212;/g, "—")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Decodes entities FIRST so escaped `<a href="...">` tags from Google News RSS
 * are stripped cleanly instead of leaking raw HTML into UI cards.
 */
export function cleanRssText(raw: string): string {
  if (!raw) return "";
  const unwrapped = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  const decodedOnce = decodeHtmlEntities(unwrapped);
  const stripped = decodedOnce
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ");
  return decodeHtmlEntities(stripped);
}

export function isValidHttpUrl(url?: string): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  if (/javascript:|data:text\/html/i.test(trimmed)) return false;
  return true;
}

export function confirmForSection(
  section: PipelineSection,
  item: { title?: string; summary?: string; url?: string; source?: string }
): { ok: boolean; title: string; summary: string; reason?: string } {
  const title = cleanRssText(item.title || "");
  const summary = cleanRssText(item.summary || "");
  const url = (item.url || "").trim();
  const source = cleanRssText(item.source || "");

  if (title.length < 6 || !isValidHttpUrl(url)) {
    return { ok: false, title, summary, reason: "missing_title_or_url" };
  }
  if (JUNK_PATTERNS.test(title) || JUNK_PATTERNS.test(summary)) {
    return { ok: false, title, summary, reason: "blocked_or_error_page" };
  }
  if (!source) {
    return { ok: false, title, summary, reason: "missing_source" };
  }

  const hay = `${title} ${summary}`.toLowerCase();

  if (section === "JOBS") {
    if (SCAM_JOB_PATTERNS.test(hay)) {
      return { ok: false, title, summary, reason: "scam_pattern_blocked" };
    }
  }

  if (section === "EVENTS" || section === "UPCOMING_EVENTS") {
    // Reject obvious off-topic crime/accident/obituary items that slip into broad RSS searches
    if (/\b(killed|murdered|kidnapped|robbery|bandits|bomb blast|fatal crash|obituary)\b/i.test(hay)) {
      return { ok: false, title, summary, reason: "off_topic_for_events" };
    }
    if (
      section === "UPCOMING_EVENTS" &&
      !/concert|festival|event|show|party|pop-up|rave|gala|carnival|tour|live|tickets|exhibition|brunch|comedy|detty|nigeria|lagos|abuja/i.test(
        hay
      )
    ) {
      return { ok: false, title, summary, reason: "not_entertainment_event" };
    }
  }

  return { ok: true, title, summary };
}
