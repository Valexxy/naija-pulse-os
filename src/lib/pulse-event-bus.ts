import mitt from "mitt";
import { Engine } from "json-rules-engine";
import Fuse from "fuse.js";

export interface BusMatchSummary {
  id: string;
  league: string;
  name: string;
  date: string;
  statusText: string;
  state: string; // "in" | "pre" | "post"
  home: { name: string; abbr: string; score: string };
  away: { name: string; abbr: string; score: string };
}

export interface BusTvChannel {
  name: string;
  group: string;
  url: string;
  scope?: string;
  country?: string;
}

export interface MediaPlaybackState {
  active: boolean;
  kind: "tv" | "radio" | "music";
  title: string;
  subtitle: string;
  isPaused: boolean;
  artwork?: string;
}

export type PulseBusEvents = {
  "sports:matches-updated": { matches: BusMatchSummary[] };
  "ground-truth:updated": Record<string, never>;
  "auth:open": Record<string, never>;
  "tv:tune-channel": { channelName?: string; matchName?: string; league?: string };
  "tv:open-football-guide": { league?: string; matchName?: string };
  "media:playback-state": MediaPlaybackState;
  "media:control": { kind: "tv" | "radio" | "music"; action: "toggle" | "next" | "prev" | "close" | "focus" };
  "section:focus": { selector: string };
  "deck:switch": { deck: string; selector?: string };
  "state:select": { state: string; lat?: number; lng?: number };
  "explain:open": { title: string; category: string; state?: string; summary?: string; image?: string; url?: string };
  "ai:intelligence-trigger": {
    ruleId: string;
    title: string;
    body: string;
    accent: "cyan" | "amber" | "emerald" | "rose";
    urgent?: boolean;
    actionLabel?: string;
    actionChannel?: string;
    actionSelector?: string;
    onAction?: () => void;
  };
};

export const pulseBus = mitt<PulseBusEvents>();

/**
 * Honestly maps a match/league to either a verified free-to-air channel showing that competition
 * OR the official licensed broadcaster guide (never falsely tuning an unrelated HLS stream).
 */
export function findBestTvChannelForMatch(
  league: string,
  tvChannels: BusTvChannel[]
): { isDirectStream: boolean; channelName: string; platformNote: string } {
  const l = (league || "").toLowerCase();

  // Paid / rights-restricted major leagues: never name pay-TV brands or falsely tune unrelated HLS streams
  if (/epl|premier\s*league|champions\s*league|ucl|la\s*liga|serie\s*a|bundesliga|europa/i.test(l)) {
    return {
      isDirectStream: false,
      channelName: "",
      platformNote: "Live Matchday · Join Watch-Party & Official Licensed Broadcasters",
    };
  }

  const sportsChannels = tvChannels.filter(
    (c) =>
      /sport|football|soccer|fifa|caf|espn|bein|red bull|afrosport/i.test(`${c.name} ${c.group}`) &&
      !/\.html($|\?)/i.test(c.url || "")
  );

  if (sportsChannels.length > 0) {
    const fuse = new Fuse(sportsChannels, {
      keys: ["name", "group"],
      threshold: 0.45,
    });
    const query = /npfl|caf|afcon|nigeria|eagles/i.test(l) ? "AfroSport CAF" : "FIFA Football";
    const best = fuse.search(query)[0]?.item;
    if (best) {
      return {
        isDirectStream: true,
        channelName: best.name,
        platformNote: `Free-to-Air Stream: ${best.name}`,
      };
    }
  }

  return {
    isDirectStream: false,
    channelName: "",
    platformNote: "Free-to-Air & Official Licensed Sports Streams",
  };
}

export interface CrossSectionFacts {
  liveMatchName: string;
  liveMatchLeague: string;
  liveMatchScore: string;
  liveMatchMinutesToKickoff: number;
  recommendedTvChannel: string;
  recommendedTvNote: string;
  usAqi: number;
  rainProb: number;
  usdNgn: number;
  town: string;
  state: string;
}

let cachedEngine: Engine | null = null;

function getIntelligenceEngine(): Engine {
  if (cachedEngine) return cachedEngine;
  const engine = new Engine();

  engine.addRule({
    name: "MATCH_TV_TRIGGER",
    conditions: {
      all: [
        { fact: "liveMatchMinutesToKickoff", operator: "greaterThanInclusive", value: 0 },
        { fact: "liveMatchMinutesToKickoff", operator: "lessThanInclusive", value: 45 },
      ],
    },
    event: { type: "MATCH_TV_TRIGGER" },
  });

  engine.addRule({
    name: "AQI_HARMATTAN_ALERT",
    conditions: {
      all: [{ fact: "usAqi", operator: "greaterThanInclusive", value: 150 }],
    },
    event: { type: "AQI_HARMATTAN_ALERT" },
  });

  engine.addRule({
    name: "STORM_ROUTE_ALERT",
    conditions: {
      all: [{ fact: "rainProb", operator: "greaterThanInclusive", value: 70 }],
    },
    event: { type: "STORM_ROUTE_ALERT" },
  });

  engine.addRule({
    name: "FX_MARKET_ALERT",
    conditions: {
      all: [{ fact: "usdNgn", operator: "greaterThan", value: 0 }],
    },
    event: { type: "FX_MARKET_ALERT" },
  });

  cachedEngine = engine;
  return engine;
}

export async function evaluateCrossSectionRules(facts: CrossSectionFacts): Promise<string[]> {
  const engine = getIntelligenceEngine();
  const { events } = await engine.run(facts as unknown as Record<string, unknown>);
  return events.map((e) => e.type);
}
