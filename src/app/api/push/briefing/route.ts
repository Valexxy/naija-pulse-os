import { NextRequest, NextResponse } from "next/server";
import { sendNotification, setVapidDetails } from "web-push";
import { getSubscriptions, getVapidKeys } from "../subscribe/route";

setVapidDetails("mailto:admin@naijapulse.os", getVapidKeys().publicKey, getVapidKeys().privateKey);

async function fetchLiveBreakingHeadline(): Promise<{ title: string; source: string } | null> {
  try {
    const res = await fetch(
      "https://news.google.com/rss/search?q=Nigeria+breaking+OR+economy+OR+infrastructure&hl=en-NG&gl=NG&ceid=NG:en",
      { signal: AbortSignal.timeout(3000), cache: "no-store" }
    );
    if (!res.ok) return null;
    const xml = await res.text();
    const m = xml.match(/<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>[\s\S]*?<source[^>]*>([\s\S]*?)<\/source>/i);
    if (!m?.[1]) return null;
    return {
      title: m[1].replace(/<[^>]+>/g, "").trim().slice(0, 95),
      source: m[2].replace(/<[^>]+>/g, "").trim() || "Nigeria Press",
    };
  } catch {
    return null;
  }
}

async function fetchLiveOrUpcomingMatch(): Promise<string | null> {
  try {
    const res = await fetch("https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard", {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const j = (await res.json()) as {
      events?: Array<{
        name?: string;
        status?: { type?: { state?: string; shortDetail?: string } };
      }>;
    };
    const live = (j.events ?? []).find((e) => e.status?.type?.state === "in") || j.events?.[0];
    if (!live?.name) return null;
    return `${live.name} (${live.status?.type?.shortDetail || "Live"})`;
  } catch {
    return null;
  }
}

async function buildCuriosityBriefing(hourWat: number, customTitle?: string, customBody?: string) {
  if (customTitle && customBody) {
    return { title: customTitle, body: customBody, url: "/#sec-local" };
  }

  const [headline, matchStr] = await Promise.all([
    fetchLiveBreakingHeadline(),
    fetchLiveOrUpcomingMatch(),
  ]);

  if (matchStr && (hourWat >= 14 && hourWat <= 22)) {
    return {
      title: `⚽ Live Match & Score Alert · ${matchStr}`,
      body: headline
        ? `Also trending in Nigeria: ${headline.title} (${headline.source}). Tap to watch or read.`
        : "Watch live commentary, score updates & fan banter inside Naija Pulse OS.",
      url: "/#sec-media",
    };
  }

  if (headline) {
    return {
      title: `📰 ${headline.source} · Breaking Nigeria Update`,
      body: `${headline.title} — Tap to read the clean summary & hear voice briefing.`,
      url: "/#sec-news",
    };
  }

  if (hourWat >= 5 && hourWat < 11) {
    return {
      title: "☀️ Good Morning · Your Street & Market Briefing",
      body: "Fresh weather advisory, today's market day, and 1 hidden gem in your state are ready — tap to hear in 15 seconds.",
      url: "/#sec-local",
    };
  }
  return {
    title: "⚡ Naija Pulse Live Briefing",
    body: "Check cheapest food prices nearby, solar peak window, and today's verified state updates.",
    url: "/#sec-local",
  };
}

async function dispatchBriefing(customTitle?: string, customBody?: string) {
  const watHour = new Date(Date.now() + 3_600_000).getUTCHours();
  const brief = await buildCuriosityBriefing(watHour, customTitle, customBody);
  const subscriptions = getSubscriptions();

  let sentCount = 0;
  let failedCount = 0;

  for (const [, data] of subscriptions.entries()) {
    try {
      const payload = JSON.stringify({
        title: brief.title,
        body: brief.body,
        icon: "/icon.svg",
        badge: "/icon.svg",
        tag: `briefing-${watHour}`,
        data: { url: brief.url, lat: data.lat, lng: data.lng },
        actions: [
          { action: "open", title: "Open Briefing" },
          { action: "dismiss", title: "Later" },
        ],
        vibrate: [180, 90, 180],
        timestamp: Date.now(),
      });
      await sendNotification(data.subscription, payload);
      sentCount++;
    } catch {
      failedCount++;
    }
  }

  return {
    ok: true,
    watHour,
    title: brief.title,
    subscribers: subscriptions.size,
    sentCount,
    failedCount,
  };
}

export async function GET() {
  const result = await dispatchBriefing();
  return NextResponse.json(result);
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { title?: string; body?: string };
    const result = await dispatchBriefing(body.title, body.body);
    return NextResponse.json(result);
  } catch {
    return NextResponse.json({ ok: false, error: "Push dispatch failed" }, { status: 500 });
  }
}
