"use client";

import { speakAloud, stopSpeaking } from "@/lib/tts";

import {
  Bell,
  BellRing,
  Brain,
  CalendarClock,
  Flame,
  Loader2,
  RefreshCw,
  Share2,
  Sparkles,
  Table2,
  Timer,
  Trophy,
  Users,
  Volume2,
  VolumeX,
} from "lucide-react";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import NumberFlow from "@number-flow/react";
import { ReaderTarget } from "./InAppReaderModal";
import { ReceiptShareButton } from "./ReceiptShareButton";
import { pulseBus } from "@/lib/pulse-event-bus";

interface MatchItem {
  id: string;
  league: string;
  flag: string;
  sportPath: string;
  name: string;
  date: string;
  venue: string;
  statusText: string;
  state: string;
  home: {
    name: string;
    abbr: string;
    logo: string;
    score: string;
    form: string;
  };
  away: {
    name: string;
    abbr: string;
    logo: string;
    score: string;
    form: string;
  };
  ai: {
    homeWinProb: number;
    drawProb: number;
    awayWinProb: number;
    xgHome: number;
    xgAway: number;
  };
}

interface MatchSummaryData {
  venue: string;
  attendance: number | null;
  stats: Array<{ label: string; home: string; away: string }>;
  keyEvents: Array<{ minute: string; text: string }>;
  lineups: Array<{
    team: string;
    players: Array<{ name: string; pos: string }>;
  }>;
}

interface StandingRow {
  rank: number;
  team: string;
  abbr: string;
  logo: string;
  played: string;
  wins: string;
  draws: string;
  losses: string;
  gd: string;
  points: string;
}

interface SportsPayload {
  matches: MatchItem[];
  headlines: Array<{ title: string; source: string; url: string }>;
}

const LEAGUE_TABS = [
  "ALL",
  "NPFL",
  "EPL",
  "LA LIGA",
  "UCL",
  "SERIE A",
  "BUNDESLIGA",
  "NBA",
  "NFL",
  "TENNIS",
  "UFC",
] as const;

function formatKickoffWat(isoDate?: string): string {
  if (!isoDate) return "TBA";
  try {
    const d = new Date(isoDate);
    return (
      d.toLocaleString("en-NG", {
        timeZone: "Africa/Lagos",
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      }) + " WAT"
    );
  } catch {
    return "TBA";
  }
}

function useKickoffCountdown(isoDate?: string) {
  const [label, setLabel] = useState("");
  useEffect(() => {
    if (!isoDate) return;
    const target = new Date(isoDate).getTime();
    const tick = () => {
      const diff = target - Date.now();
      if (diff <= 0) {
        setLabel("KICKOFF WINDOW");
        return;
      }
      const h = Math.floor(diff / 3_600_000);
      const m = Math.floor((diff % 3_600_000) / 60_000);
      const s = Math.floor((diff % 60_000) / 1000);
      setLabel(`${h}h ${m}m ${s}s`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [isoDate]);
  return label;
}

export function GenZSportsSection({
  onOpenReader,
  onNotify,
}: {
  onOpenReader: (target: ReaderTarget) => void;
  onNotify?: (title: string, body: string, accent: "amber" | "emerald") => void;
}) {
  const [data, setData] = useState<SportsPayload | null>(null);
  const [view, setView] = useState<"MATCHES" | "STANDINGS" | "EAGLES">("MATCHES");
  const [leagueFilter, setLeagueFilter] = useState<string>("ALL");
  const [timeWindow, setTimeWindow] = useState<"ALL" | "PAST" | "LIVE_NEXT">("ALL");
  const [standingsLeague, setStandingsLeague] = useState<string>("EPL");
  const [standings, setStandings] = useState<StandingRow[]>([]);
  const [standingsLoading, setStandingsLoading] = useState(false);

  const [votes, setVotes] = useState<Record<string, "H" | "D" | "A">>({});
  const [showAllMatches, setShowAllMatches] = useState(false);
  const [pinnedMatchId, setPinnedMatchId] = useState<string | null>(null);
  const [spotlightTab, setSpotlightTab] = useState<
    "OVERVIEW" | "STATS" | "EVENTS" | "LINEUPS" | "WATCH-PARTY"
  >("OVERVIEW");
  const [commentary, setCommentary] = useState<Array<{ agent: string; text: string }>>([]);
  const [commentaryLoading, setCommentaryLoading] = useState(false);
  const [watchQ, setWatchQ] = useState("");
  const [hypeReactions, setHypeReactions] = useState<{
    goal: number;
    madness: number;
    defense: number;
    drama: number;
    sub: number;
    cooking: number;
  }>({
    goal: 24,
    madness: 19,
    defense: 12,
    drama: 15,
    sub: 9,
    cooking: 21,
  });
  const [floatingEmojis, setFloatingEmojis] = useState<Array<{ id: number; emoji: string; x: number }>>([]);
  const [voiceBanter, setVoiceBanter] = useState(false);
  const [autoBanter, setAutoBanter] = useState(false);
  const [wpPollVote, setWpPollVote] = useState<"HOME" | "DRAW" | "AWAY" | null>(null);
  const [wpPollCounts, setWpPollCounts] = useState<{ HOME: number; DRAW: number; AWAY: number }>({
    HOME: 48,
    DRAW: 19,
    AWAY: 33,
  });

  const spawnHypeEmoji = (emoji: string, key: keyof typeof hypeReactions) => {
    setHypeReactions((r) => ({ ...r, [key]: r[key] + 1 }));
    const id = Date.now() + Math.floor(Math.random() * 1000);
    const x = 10 + Math.floor(Math.random() * 80);
    setFloatingEmojis((prev) => [...prev.slice(-10), { id, emoji, x }]);
    setTimeout(() => {
      setFloatingEmojis((prev) => prev.filter((item) => item.id !== id));
    }, 1500);
  };

  const speakCommentary = (turns: Array<{ agent: string; text: string }>) => {
    const combined = turns
      .map((turn) => `${turn.agent === "COACH TACTICO" ? "Coach Tactico says: " : "Street Banter: "}${turn.text}`)
      .join(". ");
    if (combined) speakAloud(combined, "EN");
  };

  const loadWatchParty = async (m: MatchItem, userQuestion?: string) => {
    setCommentaryLoading(true);
    try {
      const res = await fetch("/api/matchday-commentary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          homeTeam: m.home.name,
          awayTeam: m.away.name,
          homeScore: m.home.score,
          awayScore: m.away.score,
          statusText: m.statusText,
          league: m.league,
          homeWinProb: m.ai.homeWinProb,
          awayWinProb: m.ai.awayWinProb,
          userQuestion,
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as { turns?: Array<{ agent: string; text: string }> };
        if (Array.isArray(d.turns)) {
          setCommentary(d.turns);
          if (voiceBanter) speakCommentary(d.turns);
        }
      }
    } catch {} finally {
      setCommentaryLoading(false);
    }
  };
  const [summary, setSummary] = useState<MatchSummaryData | null>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  // Web Push watched matches
  const [watchedIds, setWatchedIds] = useState<string[]>([]);
  const [pushPerm, setPushPerm] = useState<NotificationPermission | "unsupported">("default");
  const prevMatchesRef = useRef<Record<string, MatchItem>>({});
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setPushPerm(Notification.permission);
    } else {
      setPushPerm("unsupported");
    }
    try {
      const saved = localStorage.getItem("naija_pulse_watched_matches");
      if (saved) setWatchedIds(JSON.parse(saved) as string[]);
    } catch {
      // ignore
    }
  }, []);

  const fireWebPush = (title: string, body: string, accent: "amber" | "emerald") => {
    onNotify?.(title, body, accent);
    if (
      typeof window !== "undefined" &&
      "Notification" in window &&
      Notification.permission === "granted"
    ) {
      try {
        new Notification(title, { body });
      } catch {
        // ignore
      }
    }
  };

  const loadSports = async () => {
    setRefreshing(true);
    try {
      const r = await fetch("/api/sports");
      if (r.ok) {
        const d = (await r.json()) as SportsPayload;

        // Check watched matches for kickoff or score changes
        for (const m of d.matches) {
          if (!watchedIds.includes(m.id)) continue;
          const prev = prevMatchesRef.current[m.id];
          if (!prev) continue;
          if (prev.state === "pre" && m.state === "in") {
            fireWebPush(
              "⚽ MATCH KICKOFF LIVE!",
              `${m.home.name} vs ${m.away.name} has kicked off!`,
              "emerald"
            );
          } else if (
            prev.home.score !== m.home.score ||
            prev.away.score !== m.away.score
          ) {
            fireWebPush(
              "🚨 GOAL ALERT!",
              `${m.home.name} ${m.home.score} – ${m.away.score} ${m.away.name} (${m.statusText})`,
              "amber"
            );
          } else if (prev.state === "in" && m.state === "post") {
            fireWebPush(
              "🏁 FULL TIME",
              `Final: ${m.home.name} ${m.home.score} – ${m.away.score} ${m.away.name}`,
              "emerald"
            );
          }
        }

        const nextMap: Record<string, MatchItem> = {};
        d.matches.forEach((m) => {
          nextMap[m.id] = m;
        });
        prevMatchesRef.current = nextMap;
        setData(d);
      }
    } catch {
      // Ignore transient network/abort errors during reload
    } finally {
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadSports();
    const id = setInterval(loadSports, 30_000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watchedIds]);

  const toggleWatchMatch = async (m: MatchItem) => {
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      try {
        const perm = await Notification.requestPermission();
        setPushPerm(perm);
      } catch {
        // ignore
      }
    }
    setWatchedIds((prev) => {
      const exists = prev.includes(m.id);
      const next = exists ? prev.filter((id) => id !== m.id) : [...prev, m.id];
      try {
        localStorage.setItem("naija_pulse_watched_matches", JSON.stringify(next));
      } catch {
        // ignore
      }
      if (!exists) {
        onNotify?.(
          "🔔 MATCH ALERT ARMED",
          `We'll notify you on kickoff & goals for ${m.home.abbr} vs ${m.away.abbr}`,
          "amber"
        );
      }
      return next;
    });
  };

  useEffect(() => {
    if (view !== "STANDINGS") return;
    setStandingsLoading(true);
    fetch(`/api/sports/standings?league=${encodeURIComponent(standingsLeague)}`)
      .then((r) => r.json())
      .then((d: { table?: StandingRow[] }) => setStandings(d.table ?? []))
      .catch(() => setStandings([]))
      .finally(() => setStandingsLoading(false));
  }, [view, standingsLeague]);

  const matches = useMemo(
    () =>
      (data?.matches ?? []).filter((m) => {
        const leagueOk = leagueFilter === "ALL" ? true : m.league === leagueFilter;
        const timeOk =
          timeWindow === "ALL"
            ? true
            : timeWindow === "PAST"
              ? m.state === "post"
              : m.state === "in" || m.state === "pre";
        return leagueOk && timeOk;
      }),
    [data?.matches, leagueFilter, timeWindow]
  );

  const spotlight =
    (pinnedMatchId ? data?.matches.find((m) => m.id === pinnedMatchId) : null) ??
    matches[0] ??
    null;

  // Automatically load ESPN summary for whichever match is pinned at the top
  useEffect(() => {
    if (!spotlight) return;
    setSummaryLoading(true);
    fetch(
      `/api/sports/summary?eventId=${encodeURIComponent(
        spotlight.id
      )}&sportPath=${encodeURIComponent(spotlight.sportPath)}`
    )
      .then((r) => r.json())
      .then((d: MatchSummaryData) => setSummary(d))
      .catch(() => setSummary(null))
      .finally(() => setSummaryLoading(false));
  }, [spotlight?.id, spotlight?.sportPath]);

  const spotlightCountdown = useKickoffCountdown(spotlight?.date);

  useEffect(() => {
    if (matches.length === 0) return;
    pulseBus.emit("sports:matches-updated", { matches });
  }, [matches]);

  useEffect(() => {
    if (!autoBanter || spotlightTab !== "WATCH-PARTY" || !spotlight) return;
    const timer = setInterval(() => {
      void loadWatchParty(spotlight);
    }, 30000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoBanter, spotlightTab, spotlight?.id]);

  const topPick = spotlight
    ? spotlight.ai.homeWinProb >= spotlight.ai.awayWinProb
      ? `${spotlight.home.abbr} WIN (${spotlight.ai.homeWinProb}%)`
      : `${spotlight.away.abbr} WIN (${spotlight.ai.awayWinProb}%)`
    : "";

  return (
    <div
      ref={cardRef}
      className="bento-card relative flex flex-col rounded-2xl p-4"
    >
      {/* Header */}
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-400" />
            <span className="font-sans text-sm font-semibold tracking-tight text-white">
              AuraScore Stadium Hub
            </span>
            <span className="rounded-full border border-amber-500/30 bg-amber-500/10 px-2 py-0.5 font-mono text-[10px] text-amber-200">
              {pushPerm === "granted" ? "Web Push Live" : "Live 30s"}
            </span>
          </div>
          <p className="text-[10px] text-slate-400">
            Click any match to pin it to the top Stadium Center · Tap 🔔 for live kickoff & goal push
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 font-mono text-[9px]">
            <button
              type="button"
              onClick={() => setView("MATCHES")}
              className={`rounded-md px-2.5 py-1 font-bold ${
                view === "MATCHES"
                  ? "bg-amber-500/25 text-amber-200"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              MATCHES
            </button>
            <button
              type="button"
              onClick={() => setView("STANDINGS")}
              className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-bold ${
                view === "STANDINGS"
                  ? "bg-cyan-500/25 text-cyan-200"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Table2 className="h-3 w-3" />
              TABLES
            </button>
            <button
              type="button"
              onClick={() => setView("EAGLES")}
              className={`rounded-md px-2.5 py-1 font-bold ${
                view === "EAGLES"
                  ? "bg-emerald-500/25 text-emerald-200"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              🇳🇬 EAGLES
            </button>
          </div>

          <button
            type="button"
            onClick={loadSports}
            className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
            title="Refresh live scores"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? "animate-spin text-amber-300" : ""}`} />
          </button>
          <ReceiptShareButton targetRef={cardRef} fileName="sports-stadium" />
        </div>
      </div>

      {/* MATCHES VIEW */}
      {view === "MATCHES" && (
        <div className="flex flex-1 flex-col min-h-0 space-y-2.5">
          {/* PINNED TOP STADIUM CENTER (Stays at top when you click any match!) */}
          {spotlight && (
            <div className="rounded-2xl border border-amber-400/40 bg-gradient-to-r from-[#0e1729]/95 via-[#131129]/90 to-[#0a1b1f]/95 p-3.5 shadow-xl">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9px]">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 font-bold text-amber-300">
                    <Flame className="h-3 w-3" />
                    PINNED MATCH · {spotlight.flag} {spotlight.league}
                  </span>
                  <span className="inline-flex items-center gap-1 text-slate-300">
                    <CalendarClock className="h-3 w-3 text-cyan-400" />
                    {formatKickoffWat(spotlight.date)}
                  </span>
                  {(summary?.venue || spotlight.venue) && (
                    <span className="text-slate-400">
                      · 🏟 {summary?.venue || spotlight.venue}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="inline-flex items-center gap-1 text-cyan-300">
                    <Timer className="h-3 w-3" />
                    {spotlight.state === "in"
                      ? `● LIVE ${spotlight.statusText}`
                      : spotlight.state === "pre"
                        ? `STARTS IN ${spotlightCountdown}`
                        : spotlight.statusText}
                  </span>
                  <button
                    type="button"
                    onClick={() => toggleWatchMatch(spotlight)}
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-bold transition ${
                      watchedIds.includes(spotlight.id)
                        ? "bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-400/50"
                        : "border border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400"
                    }`}
                  >
                    {watchedIds.includes(spotlight.id) ? (
                      <>
                        <BellRing className="h-3 w-3 animate-pulse" />
                        NOTIFYING
                      </>
                    ) : (
                      <>
                        <Bell className="h-3 w-3" />
                        NOTIFY ME
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Scoreboard */}
              <div className="mt-2.5 grid grid-cols-[1fr_auto_1fr] items-center gap-2 sm:gap-3">
                <div className="flex flex-col sm:flex-row items-center sm:items-center gap-1.5 sm:gap-2 min-w-0 text-center sm:text-left">
                  {spotlight.home.logo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={spotlight.home.logo} alt={spotlight.home.abbr} className="h-8 w-8 shrink-0" />
                  )}
                  <div className="min-w-0 w-full">
                    <div className="text-xs sm:text-sm font-bold text-white leading-tight break-words">
                      {spotlight.home.name}
                    </div>
                    <div className="font-mono text-[9px] text-slate-400 mt-0.5">
                      Win {spotlight.ai.homeWinProb}% · xG {spotlight.ai.xgHome || "--"}
                    </div>
                  </div>
                </div>

                <div className="text-center space-y-1 px-1 shrink-0">
                  <div className="font-mono text-lg sm:text-2xl font-extrabold text-emerald-300 tabular-nums flex items-center justify-center gap-1">
                    {spotlight.state === "pre" ? (
                      "VS"
                    ) : (
                      <>
                        <NumberFlow value={Number(spotlight.home.score) || 0} />
                        <span>—</span>
                        <NumberFlow value={Number(spotlight.away.score) || 0} />
                      </>
                    )}
                  </div>
                  <div className="h-1.5 w-20 sm:w-28 mx-auto flex overflow-hidden rounded-full bg-white/10">
                    <div className="bg-emerald-400 transition-all duration-500" style={{ width: `${spotlight.ai.homeWinProb}%` }} />
                    <div className="bg-zinc-400 transition-all duration-500" style={{ width: `${spotlight.ai.drawProb}%` }} />
                    <div className="bg-violet-400 transition-all duration-500" style={{ width: `${spotlight.ai.awayWinProb}%` }} />
                  </div>
                  <div className="font-mono text-[9px] font-bold text-cyan-300 whitespace-nowrap">
                    AI: {topPick}
                  </div>
                </div>

                <div className="flex flex-col-reverse sm:flex-row items-center sm:justify-end gap-1.5 sm:gap-2 min-w-0 text-center sm:text-right">
                  <div className="min-w-0 w-full">
                    <div className="text-xs sm:text-sm font-bold text-white leading-tight break-words">
                      {spotlight.away.name}
                    </div>
                    <div className="font-mono text-[9px] text-slate-400 mt-0.5">
                      Win {spotlight.ai.awayWinProb}% · xG {spotlight.ai.xgAway || "--"}
                    </div>
                  </div>
                  {spotlight.away.logo && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={spotlight.away.logo} alt={spotlight.away.abbr} className="h-8 w-8 shrink-0" />
                  )}
                </div>
              </div>

              {/* Inline Match Details Tabs */}
              <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2">
                <div className="flex flex-wrap gap-1 font-mono text-[9px]">
                  {(["OVERVIEW", "STATS", "EVENTS", "LINEUPS", "WATCH-PARTY"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setSpotlightTab(t);
                        if (t === "WATCH-PARTY" && commentary.length === 0) {
                          void loadWatchParty(spotlight);
                        }
                      }}
                      className={`rounded-md px-2 py-0.5 font-bold transition ${
                        spotlightTab === t
                          ? t === "WATCH-PARTY"
                            ? "bg-gradient-to-r from-amber-400/30 to-fuchsia-500/30 text-amber-200 ring-1 ring-amber-400/50"
                            : "bg-cyan-500/25 text-cyan-200"
                          : "text-slate-400 hover:text-white"
                      }`}
                    >
                      {t === "WATCH-PARTY" ? "🎙️ WATCH-PARTY" : t}
                    </button>
                  ))}
                </div>
                {summaryLoading && (
                  <span className="inline-flex items-center gap-1 font-mono text-[9px] text-amber-300">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    SYNCING LIVE SCORES...
                  </span>
                )}
              </div>

              {spotlightTab !== "OVERVIEW" && (
                <div className="mt-2 max-h-28 overflow-y-auto rounded-xl border border-slate-800/80 bg-slate-950/80 p-2 font-mono text-[10px]">
                  {spotlightTab === "STATS" &&
                    ((summary?.stats ?? []).length > 0 ? (
                      summary?.stats.map((st, idx) => (
                        <div key={idx} className="flex justify-between py-0.5">
                          <span className="text-emerald-300">{st.home}</span>
                          <span className="text-slate-400">{st.label}</span>
                          <span className="text-violet-300">{st.away}</span>
                        </div>
                      ))
                    ) : (
                      <p className="text-slate-400">
                        Live match stats unlock at kickoff ({formatKickoffWat(spotlight.date)}).
                      </p>
                    ))}

                  {spotlightTab === "EVENTS" &&
                    ((summary?.keyEvents ?? []).length > 0 ? (
                      summary?.keyEvents.map((ev, idx) => (
                        <div key={idx} className="py-0.5 text-slate-200">
                          <span className="mr-2 text-emerald-400">{ev.minute}</span>
                          {ev.text}
                        </div>
                      ))
                    ) : (
                      <p className="text-slate-400">
                        No live events yet — click 🔔 NOTIFY ME for instant alerts.
                      </p>
                    ))}

                  {spotlightTab === "LINEUPS" &&
                    ((summary?.lineups ?? []).length > 0 ? (
                      <div className="grid grid-cols-2 gap-2">
                        {summary?.lineups.map((tm, idx) => (
                          <div key={idx}>
                            <div className="font-bold text-cyan-300">{tm.team}</div>
                            {tm.players.map((p, pidx) => (
                              <div key={pidx} className="truncate text-slate-300">
                                {p.pos} {p.name}
                              </div>
                            ))}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="text-slate-400">
                        {spotlight.sportPath.startsWith("soccer")
                          ? "Lineups publish ~60 mins before kickoff."
                          : "Full roster telemetry available during live match."}
                      </p>
                    ))}

                  {spotlightTab === "WATCH-PARTY" && (
                    <div className="relative space-y-2.5 overflow-hidden rounded-xl border border-amber-500/25 bg-gradient-to-b from-slate-950/90 via-[#0a0f1d] to-slate-950/95 p-2.5">
                      {/* Floating Emoji Hype Rain */}
                      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
                        <AnimatePresence>
                          {floatingEmojis.map((item) => (
                            <motion.span
                              key={item.id}
                              initial={{ opacity: 0.95, y: 180, scale: 0.8 }}
                              animate={{ opacity: 0, y: -20, scale: 1.45 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 1.35, ease: "easeOut" }}
                              style={{ left: `${item.x}%` }}
                              className="absolute bottom-0 text-xl"
                            >
                              {item.emoji}
                            </motion.span>
                          ))}
                        </AnimatePresence>
                      </div>

                      {/* Viewing Center Header */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/20 px-2 py-0.5 font-mono text-[9px] font-bold text-rose-300">
                            <span className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-ping" />
                            VIEWING CENTER
                          </span>
                          <span className="inline-flex items-center gap-1 font-mono text-[9px] text-amber-300">
                            <Users className="h-3 w-3" />
                            {140 + hypeReactions.goal + hypeReactions.cooking} watching
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              const next = !voiceBanter;
                              setVoiceBanter(next);
                              if (!next) {
                                stopSpeaking();
                              } else if (next && commentary.length > 0) {
                                speakCommentary(commentary);
                              }
                            }}
                            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 text-[9px] font-bold transition ${
                              voiceBanter
                                ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                                : "border-white/10 bg-white/5 text-slate-300 hover:text-white"
                            }`}
                            title="Read Coach Tactico & Street Banter aloud"
                          >
                            {voiceBanter ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
                            VOICE
                          </button>
                          <button
                            type="button"
                            onClick={() => setAutoBanter((a) => !a)}
                            className={`rounded-lg border px-2 py-0.5 text-[9px] font-bold transition ${
                              autoBanter
                                ? "border-cyan-400 bg-cyan-500/20 text-cyan-200"
                                : "border-white/10 bg-white/5 text-slate-300 hover:text-white"
                            }`}
                            title="Auto-refresh live banter"
                          >
                            {autoBanter ? "AUTO ON" : "AUTO"}
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const topLine = commentary[0]?.text || "Live Naija Viewing Center!";
                              const txt = `⚽ ${spotlight.home.name} ${spotlight.home.score}-${spotlight.away.score} ${spotlight.away.name} (${spotlight.statusText})\n🎙️ ${topLine}\nJoin Watch Party on Naija Pulse OS`;
                              if (navigator.share) {
                                navigator.share({ title: "Naija Pulse Watch Party", text: txt, url: window.location.href }).catch(() => {});
                              } else {
                                navigator.clipboard?.writeText(txt).catch(() => {});
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-0.5 text-[9px] font-bold text-slate-200 hover:bg-white/10"
                            title="Share Watch Party"
                          >
                            <Share2 className="h-3 w-3" />
                          </button>
                          <button
                            type="button"
                            onClick={() => void loadWatchParty(spotlight)}
                            className="rounded-lg border border-amber-400/50 bg-amber-400/20 px-2 py-0.5 text-[9px] font-bold text-amber-200 hover:bg-amber-400/30"
                          >
                            {commentaryLoading ? "..." : "REFRESH"}
                          </button>
                        </div>
                      </div>

                      {/* 6-Button Gen-Z Hype Reaction Bar */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {([
                          { key: "goal", emoji: "⚽", label: "GOAL", cls: "bg-emerald-500/20 text-emerald-200 border-emerald-500/35" },
                          { key: "madness", emoji: "🔥", label: "MADNESS", cls: "bg-amber-500/20 text-amber-200 border-amber-500/35" },
                          { key: "defense", emoji: "🛡️", label: "WALL", cls: "bg-cyan-500/20 text-cyan-200 border-cyan-500/35" },
                          { key: "drama", emoji: "😭", label: "VAR?!", cls: "bg-fuchsia-500/20 text-fuchsia-200 border-fuchsia-500/35" },
                          { key: "sub", emoji: "⚡", label: "SUB", cls: "bg-indigo-500/20 text-indigo-200 border-indigo-500/35" },
                          { key: "cooking", emoji: "🏆", label: "COOKING", cls: "bg-rose-500/20 text-rose-200 border-rose-500/35" },
                        ] as const).map((btn) => (
                          <button
                            key={btn.key}
                            type="button"
                            onClick={() => spawnHypeEmoji(btn.emoji, btn.key)}
                            className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold transition active:scale-95 ${btn.cls}`}
                          >
                            <span>{btn.emoji}</span>
                            <span>{btn.label}</span>
                            <span className="opacity-80">{hypeReactions[btn.key]}</span>
                          </button>
                        ))}
                      </div>

                      {/* 1-Tap Watch Party Live Poll */}
                      <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2">
                        <div className="mb-1.5 flex items-center justify-between text-[9px] font-mono text-slate-300">
                          <span className="font-bold text-amber-300">📊 WATCH-PARTY CALL: WHO TAKES IT?</span>
                          <span>{wpPollCounts.HOME + wpPollCounts.DRAW + wpPollCounts.AWAY} votes</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {([
                            { id: "HOME", label: spotlight.home.abbr || spotlight.home.name.slice(0, 8) },
                            { id: "DRAW", label: "DRAW" },
                            { id: "AWAY", label: spotlight.away.abbr || spotlight.away.name.slice(0, 8) },
                          ] as const).map((opt) => {
                            const total = wpPollCounts.HOME + wpPollCounts.DRAW + wpPollCounts.AWAY;
                            const pct = Math.round((wpPollCounts[opt.id] / total) * 100);
                            const picked = wpPollVote === opt.id;
                            return (
                              <button
                                key={opt.id}
                                type="button"
                                onClick={() => {
                                  if (wpPollVote === opt.id) return;
                                  setWpPollCounts((prev) => ({
                                    ...prev,
                                    ...(wpPollVote ? { [wpPollVote]: Math.max(0, prev[wpPollVote] - 1) } : {}),
                                    [opt.id]: prev[opt.id] + 1,
                                  }));
                                  setWpPollVote(opt.id);
                                }}
                                className={`relative overflow-hidden rounded-lg border px-2 py-1 text-left font-mono text-[9px] transition ${
                                  picked
                                    ? "border-amber-400 bg-amber-500/20 text-white font-bold"
                                    : "border-white/10 bg-slate-900/80 text-slate-300 hover:border-white/25"
                                }`}
                              >
                                <div
                                  className="absolute inset-y-0 left-0 bg-amber-400/15 transition-all duration-500"
                                  style={{ width: `${pct}%` }}
                                />
                                <div className="relative z-10 flex items-center justify-between gap-1">
                                  <span className="truncate">{opt.label}</span>
                                  <span className="text-amber-300">{pct}%</span>
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {/* 2-Agent Banter Feed */}
                      {commentaryLoading && commentary.length === 0 ? (
                        <div className="flex items-center gap-2 rounded-lg border border-cyan-500/25 bg-cyan-500/10 p-2 text-[10px] text-cyan-200">
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          Spinning up Coach Tactico &amp; Street Banter...
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {commentary.map((c, idx) => (
                            <motion.div
                              key={`${idx}-${c.agent}`}
                              initial={{ opacity: 0, y: 6 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ delay: idx * 0.06 }}
                              className={`rounded-xl border p-2 ${
                                c.agent === "COACH TACTICO"
                                  ? "border-cyan-500/35 bg-cyan-500/10 text-cyan-50"
                                  : "border-amber-500/35 bg-amber-500/10 text-amber-50"
                              }`}
                            >
                              <div className="mb-0.5 flex items-center justify-between text-[9px] font-mono">
                                <span className={`font-bold ${c.agent === "COACH TACTICO" ? "text-cyan-300" : "text-amber-300"}`}>
                                  {c.agent === "COACH TACTICO" ? "🧢 COACH TACTICO" : "🔥 STREET BANTER"}
                                </span>
                                <span className="text-slate-400">LIVE · {spotlight.statusText}</span>
                              </div>
                              <p className="font-sans text-[11px] leading-relaxed">{c.text}</p>
                            </motion.div>
                          ))}
                        </div>
                      )}

                      {/* 1-Tap Gen-Z Quick Banter Chips */}
                      <div className="flex flex-wrap gap-1">
                        {[
                          "Roast the ref 🔥",
                          "Tactical fix needed 🧠",
                          "Who scores next? ⚽",
                          "Full-time prediction 🏆",
                          "Naija viewing center vibe 🇳🇬",
                        ].map((chip) => (
                          <button
                            key={chip}
                            type="button"
                            disabled={commentaryLoading}
                            onClick={() => void loadWatchParty(spotlight, chip)}
                            className="rounded-full border border-white/10 bg-white/5 px-2 py-0.5 font-mono text-[9px] text-slate-300 hover:border-amber-400/50 hover:text-amber-200 transition"
                          >
                            {chip}
                          </button>
                        ))}
                      </div>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          if (!watchQ.trim()) return;
                          const q = watchQ.trim();
                          setWatchQ("");
                          void loadWatchParty(spotlight, q);
                        }}
                        className="flex gap-1.5 pt-0.5"
                      >
                        <input
                          type="text"
                          value={watchQ}
                          onChange={(e) => setWatchQ(e.target.value)}
                          placeholder="Drop your take or ask Watch-Party AI..."
                          className="flex-1 rounded-xl border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-[10px] text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                        />
                        <button
                          type="submit"
                          disabled={commentaryLoading}
                          className="rounded-xl bg-amber-400 px-3 py-1.5 text-[9px] font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
                        >
                          SEND
                        </button>
                      </form>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Timeline + League Filter Pills (Single Compact Scroll Row) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
            <div className="flex flex-nowrap overflow-x-auto no-scrollbar gap-1 pb-0.5 font-sans text-[11px] font-medium">
              {LEAGUE_TABS.map((l) => (
                <button
                  key={l}
                  type="button"
                  onClick={() => setLeagueFilter(l)}
                  className={`shrink-0 rounded-lg px-2 py-1 font-bold transition ${
                    leagueFilter === l
                      ? "bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/50"
                      : "border border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
                  }`}
                >
                  {l === "NPFL" ? "🇳🇬 NPFL" : l === "NBA" ? "🏀 NBA" : l === "NFL" ? "🏈 NFL" : l === "TENNIS" ? "🎾 TENNIS" : l === "UFC" ? "🥊 UFC" : l}
                </button>
              ))}
            </div>
            <div className="flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 font-mono text-[9px]">
              {(
                [
                  { id: "ALL", label: "±7D ALL" },
                  { id: "PAST", label: "PAST 7D" },
                  { id: "LIVE_NEXT", label: "LIVE & UPCOMING" },
                ] as const
              ).map((tw) => (
                <button
                  key={tw.id}
                  type="button"
                  onClick={() => setTimeWindow(tw.id)}
                  className={`rounded-md px-2 py-0.5 font-bold ${
                    timeWindow === tw.id
                      ? "bg-emerald-500/25 text-emerald-200"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {tw.label}
                </button>
              ))}
            </div>
          </div>

          {/* Match Grid (2 compact tiles by default, expandable) */}
          <div
            className={`grid max-h-[260px] gap-2 overflow-y-auto pr-1 ${
              matches.length === 1 ? "grid-cols-1" : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
            }`}
          >
            {matches.length === 0 && (
              <div className="col-span-full rounded-xl border border-slate-800 bg-slate-950/75 p-4 text-center font-mono text-xs text-slate-400">
                No {leagueFilter} events in this ±7-day window — switch to{" "}
                <button
                  type="button"
                  onClick={() => {
                    setLeagueFilter("ALL");
                    setTimeWindow("ALL");
                  }}
                  className="text-amber-300 underline"
                >
                  ALL SPORTS
                </button>{" "}
                or check <span className="text-cyan-300">TABLES</span>.
              </div>
            )}
            {(showAllMatches ? matches : matches.slice(0, 2)).map((m) => {
              const isLive = m.state === "in";
              const isPinned = spotlight?.id === m.id;
              const isWatched = watchedIds.includes(m.id);
              const voted = votes[m.id];
              return (
                <div
                  key={m.id}
                  onClick={() => setPinnedMatchId(m.id)}
                  className={`cursor-pointer rounded-xl border p-2.5 transition ${
                    isPinned
                      ? "border-amber-400/80 bg-amber-500/10 shadow-[0_0_18px_-6px_rgba(245,158,11,0.55)]"
                      : isLive
                        ? "border-emerald-400/60 bg-emerald-500/10"
                        : "border-slate-800/80 bg-slate-950/75 hover:border-amber-400/50"
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[9px]">
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-cyan-300">
                      {m.flag} {m.league}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={
                          isLive
                            ? "animate-pulse font-bold text-emerald-400"
                            : "text-slate-400"
                        }
                      >
                        {isLive ? `● ${m.statusText}` : m.statusText}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleWatchMatch(m);
                        }}
                        title="Notify me on kickoff & goals"
                        className={`rounded p-0.5 ${
                          isWatched ? "text-emerald-400" : "text-slate-500 hover:text-amber-300"
                        }`}
                      >
                        {isWatched ? (
                          <BellRing className="h-3 w-3" />
                        ) : (
                          <Bell className="h-3 w-3" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="mt-1.5 space-y-1">
                    <div className="flex items-center justify-between text-xs font-semibold text-white">
                      <span className="flex items-center gap-1.5 truncate">
                        {m.home.logo && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={m.home.logo} alt={m.home.abbr} className="h-4 w-4" />
                        )}
                        {m.home.name}
                      </span>
                      <span className="font-mono text-emerald-300 tabular-nums">
                        {m.state === "pre" ? "-" : m.home.score}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs font-semibold text-white">
                      <span className="flex items-center gap-1.5 truncate">
                        {m.away.logo && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={m.away.logo} alt={m.away.abbr} className="h-4 w-4" />
                        )}
                        {m.away.name}
                      </span>
                      <span className="font-mono text-emerald-300 tabular-nums">
                        {m.state === "pre" ? "-" : m.away.score}
                      </span>
                    </div>
                  </div>

                  <div className="mt-2 border-t border-slate-800/80 pt-1.5">
                    <div className="flex items-center justify-between font-mono text-[8px] text-slate-400">
                      <span className="inline-flex items-center gap-1 text-cyan-300">
                        <Brain className="h-2.5 w-2.5" />
                        {m.ai.homeWinProb}% / {m.ai.drawProb > 0 ? `${m.ai.drawProb}% / ` : ""}
                        {m.ai.awayWinProb}%
                      </span>
                      {m.ai.xgHome > 0 && (
                        <span className="text-amber-300">
                          xG {m.ai.xgHome}–{m.ai.xgAway}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 flex h-1 w-full overflow-hidden rounded-full bg-slate-800">
                      <div className="bg-emerald-400" style={{ width: `${m.ai.homeWinProb}%` }} />
                      {m.ai.drawProb > 0 && (
                        <div className="bg-slate-400" style={{ width: `${m.ai.drawProb}%` }} />
                      )}
                      <div className="bg-violet-400" style={{ width: `${m.ai.awayWinProb}%` }} />
                    </div>
                    <div className="flex items-center justify-between font-mono text-[8px] pt-0.5">
                      <span className={isPinned ? "text-amber-300 font-bold" : "text-slate-500"}>
                        {isPinned ? "★ PINNED" : "TAP TO VIEW"}
                      </span>
                      <div className="flex gap-1" onClick={(e) => e.stopPropagation()}>
                        {(["H", "D", "A"] as const).map((opt) => (
                          <button
                            key={opt}
                            type="button"
                            onClick={() => setVotes((v) => ({ ...v, [m.id]: opt }))}
                            className={`rounded px-1.5 py-0.2 font-bold ${
                              voted === opt
                                ? "bg-emerald-500 text-slate-950"
                                : "bg-slate-900 text-slate-300 hover:bg-slate-800"
                            }`}
                          >
                            {opt}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          {matches.length > 2 && (
            <button
              type="button"
              onClick={() => setShowAllMatches((s) => !s)}
              className="w-full rounded-xl border border-slate-800 bg-slate-950/90 py-1 font-mono text-[10px] font-bold text-amber-300 transition hover:border-amber-400/50"
            >
              {showAllMatches
                ? "COLLAPSE TO TOP 2 ▲"
                : `SHOW ALL ${matches.length} MATCHES ▼`}
            </button>
          )}
        </div>
      )}

      {/* STANDINGS TABLE VIEW */}
      {view === "STANDINGS" && (
        <div className="flex flex-1 flex-col min-h-0 space-y-2">
          <div className="flex flex-wrap gap-1 font-sans text-[11px] font-medium">
            {(["EPL", "LA LIGA", "UCL", "SERIE A", "NPFL"] as const).map((lg) => (
              <button
                key={lg}
                type="button"
                onClick={() => setStandingsLeague(lg)}
                className={`rounded-lg px-2.5 py-1 font-bold ${
                  standingsLeague === lg
                    ? "bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/50"
                    : "border border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
                }`}
              >
                {lg}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto rounded-xl border border-slate-800/80 bg-slate-950/75 p-2">
            {standingsLoading ? (
              <div className="flex items-center gap-2 p-4 font-mono text-xs text-cyan-300">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading live {standingsLeague} standings...
              </div>
            ) : standings.length === 0 ? (
              <p className="p-4 font-mono text-xs text-slate-400">
                Standings unavailable for {standingsLeague} right now.
              </p>
            ) : (
              <table className="w-full text-left font-mono text-[11px]">
                <thead className="border-b border-slate-800 text-[9px] text-slate-400">
                  <tr>
                    <th className="py-1.5 pl-2">#</th>
                    <th className="py-1.5">CLUB</th>
                    <th className="py-1.5 text-center">P</th>
                    <th className="py-1.5 text-center">W</th>
                    <th className="py-1.5 text-center">D</th>
                    <th className="py-1.5 text-center">L</th>
                    <th className="py-1.5 text-center">GD</th>
                    <th className="py-1.5 pr-2 text-right">PTS</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-900">
                  {standings.map((row) => (
                    <tr key={row.abbr + row.rank} className="hover:bg-slate-900/60">
                      <td className="py-1.5 pl-2 text-slate-400 tabular-nums">{row.rank}</td>
                      <td className="flex items-center gap-2 py-1.5 font-sans text-xs font-semibold text-white">
                        {row.logo && (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={row.logo} alt={row.abbr} className="h-4 w-4" />
                        )}
                        {row.team}
                      </td>
                      <td className="py-1.5 text-center text-slate-300 tabular-nums">{row.played}</td>
                      <td className="py-1.5 text-center text-emerald-300 tabular-nums">{row.wins}</td>
                      <td className="py-1.5 text-center text-slate-400 tabular-nums">{row.draws}</td>
                      <td className="py-1.5 text-center text-rose-300 tabular-nums">{row.losses}</td>
                      <td className="py-1.5 text-center text-cyan-300 tabular-nums">{row.gd}</td>
                      <td className="py-1.5 pr-2 text-right font-bold text-amber-300 tabular-nums">
                        {row.points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* SUPER EAGLES PULSE VIEW */}
      {view === "EAGLES" && (
        <div className="flex-1 space-y-2 overflow-y-auto pr-1">
          {(data?.headlines ?? []).map((h, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() =>
                onOpenReader({
                  title: h.title,
                  source: h.source,
                  url: h.url,
                  subtitle: "Super Eagles & Nigerian Sports Intel",
                })
              }
              className="block w-full rounded-xl border border-slate-800/80 bg-slate-950/75 p-3 text-left text-xs text-slate-100 transition hover:border-emerald-400/50"
            >
              <span className="font-semibold">{h.title}</span>
              <span className="mt-1 block font-mono text-[9px] text-emerald-400">
                {h.source} · CLICK TO READ IN-APP
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
