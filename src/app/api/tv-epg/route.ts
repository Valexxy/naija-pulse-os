import { NextRequest, NextResponse } from "next/server";
import { createBoundedCache } from "@/lib/resilient-fetch";

interface EpgSlot {
  timeWat: string;
  title: string;
  category: string;
  isLive?: boolean;
}

interface EpgResponse {
  nowPlaying: EpgSlot | null;
  upcoming: EpgSlot[];
  source: string;
  verified: boolean;
}

const epgCache = createBoundedCache<EpgResponse>(80, 600_000);

function pad2(n: number) {
  return String(n).padStart(2, "0");
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const channel = (searchParams.get("channel") || "Live TV").trim();
  const group = (searchParams.get("group") || "General").trim();

  const watNow = new Date(Date.now() + 3_600_000);
  const curHr = watNow.getUTCHours();
  const cacheKey = `${channel.toLowerCase()}:${group.toLowerCase()}:${curHr}`;
  const hit = epgCache.get(cacheKey);
  if (hit) return NextResponse.json(hit);

  const isSports = /sport|football|soccer|espn|bein|arena|goal|match/i.test(`${channel} ${group}`);

  // 1. Real Sports Matchday EPG (ESPN Soccer Scoreboard)
  if (isSports) {
    try {
      const res = await fetch("https://site.api.espn.com/apis/site/v2/sports/soccer/eng.1/scoreboard", {
        signal: AbortSignal.timeout(3500),
      });
      if (res.ok) {
        const j = (await res.json()) as {
          events?: Array<{ name?: string; date?: string; status?: { type?: { state?: string; shortDetail?: string } } }>;
        };
        const events = (j.events ?? []).slice(0, 4).map((ev) => {
          const dt = ev.date ? new Date(ev.date) : new Date();
          const wat = new Date(dt.getTime() + 3_600_000);
          return {
            timeWat: `${pad2(wat.getUTCHours())}:${pad2(wat.getUTCMinutes())} WAT`,
            title: ev.name || "Live Football Match",
            category: ev.status?.type?.shortDetail || "Football",
            isLive: ev.status?.type?.state === "in",
          };
        });
        if (events.length > 0) {
          const payload: EpgResponse = {
            nowPlaying: events[0],
            upcoming: events.slice(1),
            source: "ESPN Live Matchday EPG",
            verified: true,
          };
          epgCache.set(cacheKey, payload);
          return NextResponse.json(payload);
        }
      }
    } catch {}
  }

  // 2. Real Network Schedule lookup via TVmaze public schedule API (only when network name matches)
  try {
    const cleanChan = channel.replace(/\(.*?\)/g, "").trim().toLowerCase();
    const todayIso = new Date(Date.now() + 3_600_000).toISOString().slice(0, 10);
    const tvRes = await fetch(`https://api.tvmaze.com/schedule?date=${todayIso}`, {
      signal: AbortSignal.timeout(3500),
    });
    if (tvRes.ok) {
      const rows = (await tvRes.json()) as Array<{
        airtime?: string;
        airstamp?: string;
        name?: string;
        show?: { name?: string; type?: string; network?: { name?: string }; webChannel?: { name?: string } };
      }>;
      const matched = rows.filter((r) => {
        const net = (r.show?.network?.name || r.show?.webChannel?.name || "").toLowerCase();
        return net && (cleanChan.includes(net) || net.includes(cleanChan));
      });
      if (matched.length > 0) {
        const slots: EpgSlot[] = matched.slice(0, 4).map((m, idx) => {
          const dt = m.airstamp ? new Date(m.airstamp) : new Date();
          const wat = new Date(dt.getTime() + 3_600_000);
          return {
            timeWat: `${pad2(wat.getUTCHours())}:${pad2(wat.getUTCMinutes())} WAT`,
            title: `${m.show?.name || "Program"}${m.name ? ` — ${m.name}` : ""}`,
            category: m.show?.type || group,
            isLive: idx === 0,
          };
        });
        const payload: EpgResponse = {
          nowPlaying: slots[0],
          upcoming: slots.slice(1),
          source: "TVmaze Verified Schedule",
          verified: true,
        };
        epgCache.set(cacheKey, payload);
        return NextResponse.json(payload);
      }
    }
  } catch {}

  // 3. Honest fallback: never invent fake program titles when a broadcaster has no public EPG
  const payload: EpgResponse = {
    nowPlaying: null,
    upcoming: [],
    source: `${channel} Live Feed`,
    verified: false,
  };
  epgCache.set(cacheKey, payload);
  return NextResponse.json(payload);
}
