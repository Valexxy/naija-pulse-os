import { NextRequest, NextResponse } from "next/server";
import { cleanRssText, confirmForSection, decodeHtmlEntities } from "@/lib/content-pipeline";

export const dynamic = "force-dynamic";

export interface TownGistItem {
  id: string;
  title: string;
  summary: string;
  imageUrl?: string;
  source: string;
  url: string;
  tag: "EVENT" | "GIST" | "FASHION" | "CAMPUS";
  location: string;
  pubDate: string;
  ts: number;
}

export interface UpcomingSocialEvent {
  id: string;
  title: string;
  summary: string;
  imageUrl?: string;
  channel: "IG / TikTok" | "X / Twitter" | "Tix / Eventbrite" | "YouTube" | "Reddit NG" | "Culture Press";
  source: string;
  url: string;
  location: string;
  dateHint: string;
  ts: number;
}

const NG_CITY_PATTERNS: Array<{ pattern: RegExp; label: string }> = [
  { pattern: /\blagos|lekki|vi\b|victoria island|ikeja|ikoyi|yaba|surulere/i, label: "Lagos" },
  { pattern: /\babuja|fct|wuse|maitama|garki/i, label: "Abuja" },
  { pattern: /\bport harcourt|rivers\b/i, label: "Port Harcourt" },
  { pattern: /\banambra|onitsha|awka|nnewi|atani/i, label: "Anambra" },
  { pattern: /\benugu|nsukka/i, label: "Enugu" },
  { pattern: /\bibadan|oyo\b/i, label: "Ibadan" },
  { pattern: /\bkano\b/i, label: "Kano" },
  { pattern: /\bcalabar|cross river/i, label: "Calabar" },
  { pattern: /\bowerri|imo\b/i, label: "Owerri" },
  { pattern: /\buyo|akwa ibom/i, label: "Uyo" },
  { pattern: /\bbabe|benin|edo\b/i, label: "Benin" },
  { pattern: /\bkaduna\b/i, label: "Kaduna" },
];

function stripHtml(html: string): string {
  return cleanRssText(html);
}

function extractImageFromBlock(block: string): string | undefined {
  const mediaUrl =
    block.match(/<media:content[^>]+url=["']([^"']+)["']/i)?.[1] ||
    block.match(/<media:thumbnail[^>]+url=["']([^"']+)["']/i)?.[1] ||
    block.match(/<enclosure[^>]+type=["']image\/[^"']+["'][^>]+url=["']([^"']+)["']/i)?.[1] ||
    block.match(/<enclosure[^>]+url=["']([^"']+\.(?:jpg|jpeg|png|webp)[^"']*)["']/i)?.[1] ||
    block.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];
  if (!mediaUrl) return undefined;
  const clean = mediaUrl.replace(/&amp;/g, "&").trim();
  if (!/^https?:\/\//i.test(clean)) return undefined;
  if (/1x1|pixel|spacer|gravatar|emoji/i.test(clean)) return undefined;
  return clean;
}

function detectLocation(text: string, fallback: string): string {
  for (const c of NG_CITY_PATTERNS) {
    if (c.pattern.test(text)) return c.label;
  }
  return fallback;
}

function parseRssXml(xml: string, defaultSource: string, defaultLoc: string): TownGistItem[] {
  const out: TownGistItem[] = [];
  const matches = xml.match(/<item>[\s\S]*?<\/item>/g) || [];
  for (const [idx, block] of matches.slice(0, 12).entries()) {
    const rawTitle =
      block.match(/<title><!\[CDATA\[([\s\S]*?)\]\]><\/title>/)?.[1] ||
      block.match(/<title>([\s\S]*?)<\/title>/)?.[1] ||
      "";
    const link = (block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "").trim();
    const pubDate = (block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || "").trim();
    const rawSrc =
      block.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || defaultSource;
    const rawDesc =
      block.match(/<content:encoded>([\s\S]*?)<\/content:encoded>/)?.[1] ||
      block.match(/<description>([\s\S]*?)<\/description>/)?.[1] ||
      "";

    const title = decodeHtmlEntities(rawTitle).replace(/\s+-\s+[^-]+$/, "");
    const source = decodeHtmlEntities(rawSrc);
    if (!title || !link) continue;

    const summaryRaw = stripHtml(rawDesc);
    const summary =
      summaryRaw && summaryRaw.toLowerCase() !== title.toLowerCase()
        ? summaryRaw.slice(0, 320) + (summaryRaw.length > 320 ? "…" : "")
        : `${title} — live update via ${source}. Tap Open Event / Full Story for complete schedule, venue & tickets.`;

    const imageUrl = extractImageFromBlock(block);
    const hay = `${title} ${summary}`.toLowerCase();
    const tag: TownGistItem["tag"] =
      /concert|festival|event|show|party|pop-up|carnival|detty|rave|brunch|gala|exhibition|tickets/.test(hay)
        ? "EVENT"
        : /fashion|beauty|style|outfit|makeup|hair|glow|slay|skincare|aso-ebi|runway|couture/.test(hay)
          ? "FASHION"
          : /campus|unizik|unilag|uni|student|jamb|nysc/.test(hay)
            ? "CAMPUS"
            : "GIST";

    const ts = pubDate ? new Date(pubDate).getTime() || Date.now() : Date.now();
    out.push({
      id: `tg-${defaultSource.toLowerCase().replace(/\W+/g, "")}-${idx}-${ts}`,
      title,
      summary,
      imageUrl,
      source,
      url: link,
      tag,
      location: detectLocation(`${title} ${summary}`, defaultLoc),
      pubDate: pubDate ? new Date(ts).toLocaleDateString("en-NG", { month: "short", day: "numeric" }) : "Today",
      ts,
    });
  }
  return out;
}

export async function GET(req: NextRequest) {
  const town = (req.nextUrl.searchParams.get("town") || "Lagos").trim();
  const state = (req.nextUrl.searchParams.get("state") || "Lagos").trim();

  const area = town.toLowerCase() === state.toLowerCase() ? town : `${town} OR ${state}`;
  const localEventsQuery = `(${area} OR Nigeria) (concert OR festival OR pop-up OR party OR brunch OR carnival OR exhibition) when:7d`;
  const ngEventsQuery = `(Nigeria OR Lagos OR Abuja OR "Port Harcourt" OR Enugu OR Ibadan) (concert OR festival OR fashion OR beauty OR "pop-up" OR gala OR tickets) when:7d`;

  const feeds: Array<{ url: string; label: string; loc: string }> = [
    {
      url: `https://news.google.com/rss/search?q=${encodeURIComponent(localEventsQuery)}&hl=en-NG&gl=NG&ceid=NG:en`,
      label: `${town} Events`,
      loc: state,
    },
    {
      url: `https://news.google.com/rss/search?q=${encodeURIComponent(ngEventsQuery)}&hl=en-NG&gl=NG&ceid=NG:en`,
      label: "Nigeria Events",
      loc: "Nigeria",
    },
    { url: "https://www.bellanaija.com/feed/", label: "BellaNaija", loc: "Nigeria" },
    { url: "https://culturecustodian.com/feed/", label: "Culture Custodian", loc: "Lagos" },
    { url: "https://thenativemag.com/feed/", label: "The NATIVE", loc: "Nigeria" },
    { url: "https://www.pulse.ng/rss", label: "Pulse Nigeria", loc: "Nigeria" },
    { url: "https://notjustok.com/feed/", label: "NotJustOk", loc: "Nigeria" },
    { url: "https://www.lindaikejisblog.com/feed", label: "Linda Ikeji", loc: "Nigeria" },
  ];

  const results = await Promise.allSettled(
    feeds.map((f) =>
      fetch(f.url, {
        headers: { "User-Agent": "NaijaPulseOS/3.0" },
        signal: AbortSignal.timeout(4800),
        cache: "no-store",
      })
        .then((r) => (r.ok ? r.text() : ""))
        .then((xml) => (xml ? parseRssXml(xml, f.label, f.loc) : []))
    )
  );

  const seen = new Set<string>();
  const merged: TownGistItem[] = [];
  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    for (const item of r.value) {
      const check = confirmForSection("EVENTS", {
        title: item.title,
        summary: item.summary,
        url: item.url,
        source: item.source,
      });
      if (!check.ok) continue;
      const key = check.title.toLowerCase().slice(0, 50);
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push({ ...item, title: check.title, summary: check.summary });
    }
  }

  // Sort items with posters/images + recent timestamp first
  merged.sort((a, b) => {
    const imgDiff = (b.imageUrl ? 1 : 0) - (a.imageUrl ? 1 : 0);
    if (imgDiff !== 0 && Math.abs(b.ts - a.ts) < 3 * 24 * 60 * 60 * 1000) return imgDiff;
    return b.ts - a.ts;
  });

  // Multi-channel Social Upcoming Nigerian Entertainment Events
  const socialFeeds: Array<{ url: string; channel: UpcomingSocialEvent["channel"]; label: string }> = [
    {
      url: `https://news.google.com/rss/search?q=${encodeURIComponent(
        '(site:instagram.com OR site:tiktok.com) (Nigeria OR Lagos OR Abuja) (concert OR festival OR "upcoming" OR "pop-up" OR party OR rave)'
      )}&hl=en-NG&gl=NG&ceid=NG:en`,
      channel: "IG / TikTok",
      label: "IG & TikTok Buzz",
    },
    {
      url: `https://news.google.com/rss/search?q=${encodeURIComponent(
        '(site:x.com OR site:twitter.com) (Nigeria OR Lagos OR Abuja OR Enugu) (concert OR "save the date" OR "live in" OR festival OR show)'
      )}&hl=en-NG&gl=NG&ceid=NG:en`,
      channel: "X / Twitter",
      label: "X (Twitter)",
    },
    {
      url: `https://news.google.com/rss/search?q=${encodeURIComponent(
        '(site:tix.africa OR site:eventbrite.com OR site:ariiyatickets.com OR site:nairabox.com) (Nigeria OR Lagos OR Abuja OR "Port Harcourt")'
      )}&hl=en-NG&gl=NG&ceid=NG:en`,
      channel: "Tix / Eventbrite",
      label: "Ticketing Portals",
    },
    {
      url: `https://news.google.com/rss/search?q=${encodeURIComponent(
        'site:youtube.com (Nigeria OR Lagos OR Afrobeats) (concert OR festival OR "live show" OR tour)'
      )}&hl=en-NG&gl=NG&ceid=NG:en`,
      channel: "YouTube",
      label: "YouTube Live",
    },
    {
      url: "https://www.reddit.com/r/Nigeria/search.rss?q=concert+OR+festival+OR+event+OR+show&restrict_sr=1&sort=new",
      channel: "Reddit NG",
      label: "r/Nigeria",
    },
  ];

  const socialResults = await Promise.allSettled(
    socialFeeds.map((sf) =>
      fetch(sf.url, {
        headers: { "User-Agent": "NaijaPulseOS/3.0" },
        signal: AbortSignal.timeout(4500),
        cache: "no-store",
      })
        .then((r) => (r.ok ? r.text() : ""))
        .then((xml) => (xml ? parseRssXml(xml, sf.label, "Nigeria").map((it) => ({ ...it, channel: sf.channel })) : []))
    )
  );

  const upSeen = new Set<string>();
  const upcomingEvents: UpcomingSocialEvent[] = [];
  for (const r of socialResults) {
    if (r.status !== "fulfilled") continue;
    for (const item of r.value) {
      const check = confirmForSection("UPCOMING_EVENTS", {
        title: item.title,
        summary: item.summary,
        url: item.url,
        source: item.source,
      });
      if (!check.ok) continue;
      const k = check.title.toLowerCase().slice(0, 48);
      if (upSeen.has(k)) continue;
      upSeen.add(k);
      const dateMatch = `${check.title} ${check.summary}`.match(
        /\b(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\s+\d{1,2}(?:st|nd|rd|th)?|\b\d{1,2}\s+(?:jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/i
      );
      upcomingEvents.push({
        id: `up-${item.id}`,
        title: check.title,
        summary: check.summary,
        imageUrl: item.imageUrl,
        channel: item.channel,
        source: item.source,
        url: item.url,
        location: item.location,
        dateHint: dateMatch ? dateMatch[0] : item.pubDate || "Upcoming",
        ts: item.ts,
      });
    }
  }
  upcomingEvents.sort((a, b) => b.ts - a.ts);

  return NextResponse.json({
    ok: true,
    town,
    state,
    items: merged.slice(0, 32),
    upcomingEvents: upcomingEvents.slice(0, 24),
  });
}
