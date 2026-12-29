"use client";

import { useEffect, useMemo, useState } from "react";
import confetti from "canvas-confetti";
import NumberFlow from "@number-flow/react";
import { toast } from "sonner";
import { motion } from "motion/react";
import { CheckCircle2, Flame, Gamepad2, Sparkles, Trophy, Users, Zap, ArrowUpDown } from "lucide-react";
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from "@tanstack/react-table";
import { useAuth, useGeo } from "@/contexts";
import { awardServerXp, getRankInfo, getWatClock } from "@/lib/xp-engine";
import { GroundTruthGameModal } from "./GroundTruthGameModal";
import { NaijaArcadeGames } from "./NaijaArcadeGames";
import { ShareCardButton } from "./SocialShareCard";

interface LeaderboardEntry {
  handle: string;
  xp: number;
  streak: number;
  town: string;
  state: string;
}

interface DynamicTrivia {
  id: string;
  q: string;
  options: string[];
  answer: number;
  fact?: string;
  tag?: string;
}

const FALLBACK_TRIVIA: DynamicTrivia[] = [
  {
    id: "tr-fallback-1",
    q: "Which Nigerian city hosts the famous Onitsha Main Market, one of West Africa's largest commercial hubs?",
    options: ["Awka", "Onitsha", "Nnewi", "Enugu"],
    answer: 1,
    fact: "Onitsha Main Market is one of West Africa's largest commercial hubs.",
    tag: "ANAMBRA · COMMERCE",
  },
  {
    id: "tr-fallback-2",
    q: "What is the standard time zone across all 36 Nigerian states and FCT Abuja?",
    options: ["GMT +0", "WAT (UTC +1)", "CAT (UTC +2)", "EAT (UTC +3)"],
    answer: 1,
    fact: "Nigeria operates on West Africa Time (WAT, UTC+1).",
    tag: "NIGERIA · TIME",
  },
];

const SEEN_TRIVIA_KEY = "np_seen_trivia_ids_v1";

export function XpAndGamesArena() {
  const { locationIntel } = useGeo();
  const { user, setUser } = useAuth();
  const watClock = useMemo(() => getWatClock(), []);
  const rank = getRankInfo(user?.xp ?? 0);

  const town = locationIntel?.town || locationIntel?.city || "Nigeria";
  const state = (locationIntel?.state || "Nigeria").replace(/\s+state$/i, "").trim();

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [authNotice, setAuthNotice] = useState<string>("");
  const [triviaList, setTriviaList] = useState<DynamicTrivia[]>(FALLBACK_TRIVIA);
  const [triviaIdx, setTriviaIdx] = useState(0);
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [loadingTrivia, setLoadingTrivia] = useState(false);
  const [lbSorting, setLbSorting] = useState<SortingState>([{ id: "xp", desc: true }]);

  const lbColumnHelper = useMemo(() => createColumnHelper<LeaderboardEntry>(), []);
  const lbColumns = useMemo(
    () => [
      lbColumnHelper.accessor("handle", {
        header: "Scout",
        cell: (info) => (
          <span className="font-sans text-xs font-semibold text-white">
            <span className="font-mono text-amber-300 mr-1">#{info.row.index + 1}</span>
            {info.getValue()}
          </span>
        ),
      }),
      lbColumnHelper.accessor("town", {
        header: "Area",
        cell: (info) => <span className="text-[11px] text-zinc-400">{info.getValue()}</span>,
      }),
      lbColumnHelper.accessor("xp", {
        header: "XP",
        cell: (info) => (
          <span className="font-mono text-[11px] font-bold text-emerald-300 tabular-nums">
            {info.getValue().toLocaleString()} XP
          </span>
        ),
      }),
    ],
    [lbColumnHelper]
  );

  const lbTable = useReactTable({
    data: leaderboard,
    columns: lbColumns,
    state: { sorting: lbSorting },
    onSortingChange: setLbSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const trivia = triviaList[triviaIdx % triviaList.length] || FALLBACK_TRIVIA[0];

  const fetchDynamicTrivia = async () => {
    setLoadingTrivia(true);
    try {
      const seen: string[] = JSON.parse(localStorage.getItem(SEEN_TRIVIA_KEY) || "[]");
      const lat = locationIntel?.lat ?? 6.1241;
      const lng = locationIntel?.lng ?? 6.7748;
      const qs = new URLSearchParams({
        lat: String(lat),
        lng: String(lng),
        town,
        state,
        excludeIds: seen.slice(-40).join(","),
      });
      const res = await fetch(`/api/arcade-questions?${qs.toString()}`);
      if (res.ok) {
        const d = (await res.json()) as {
          ok?: boolean;
          trivia?: Array<{ id: string; q: string; options: string[]; answerIdx: number; fact?: string; tag?: string }>;
        };
        if (d.ok && Array.isArray(d.trivia) && d.trivia.length > 0) {
          setTriviaList(
            d.trivia.map((t) => ({
              id: t.id,
              q: t.q,
              options: t.options,
              answer: t.answerIdx,
              fact: t.fact,
              tag: t.tag,
            }))
          );
          setTriviaIdx(0);
          setQuizChoice(null);
        }
      }
    } catch {}
    setLoadingTrivia(false);
  };

  useEffect(() => {
    void fetchDynamicTrivia();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [town, state, locationIntel?.lat, locationIntel?.lng]);

  const loadLeaderboard = async () => {
    try {
      const res = await fetch("/api/xp/award");
      if (res.ok) {
        const j = (await res.json()) as {
          leaderboard?: Array<{ username: string; xp: number; streak: number; city: string; state?: string }>;
        };
        if (Array.isArray(j.leaderboard)) {
          setLeaderboard(
            j.leaderboard.map((u) => ({
              handle: `@${u.username}`,
              xp: u.xp,
              streak: u.streak,
              town: u.city,
              state: u.state || u.city,
            }))
          );
        }
      }
    } catch {}
  };

  useEffect(() => {
    void loadLeaderboard();
  }, [user?.xp]);

  const toggleMission = async (id: string) => {
    if (!user) {
      setAuthNotice("Sign in at the top to unlock & save +20 XP missions!");
      return;
    }
    const scopedId = `mission:${id}:${watClock.dateKey}`;
    if (user.missionsDone?.includes(scopedId)) return;
    setAuthNotice("");
    const res = await awardServerXp(`mission:${id}`, 20, { state, town });
    if (res.requiresAuth) {
      setAuthNotice("Sign in at the top to earn XP & climb the leaderboard!");
      return;
    }
    if (res.user) {
      setUser(res.user);
      try {
        confetti({ particleCount: 35, spread: 60, origin: { y: 0.72 } });
      } catch {}
      void loadLeaderboard();
    }
  };

  const handleTriviaPick = async (idx: number) => {
    if (quizChoice !== null) return;
    setQuizChoice(idx);
    try {
      const seen: string[] = JSON.parse(localStorage.getItem(SEEN_TRIVIA_KEY) || "[]");
      if (!seen.includes(trivia.id)) {
        localStorage.setItem(SEEN_TRIVIA_KEY, JSON.stringify([...seen, trivia.id].slice(-60)));
      }
    } catch {}
    const correct = idx === trivia.answer;
    if (correct) {
      try {
        confetti({ particleCount: 45, spread: 70, origin: { y: 0.72 } });
      } catch {}
    }
    if (user) {
      const res = await awardServerXp(`trivia:${trivia.id}`, correct ? 35 : 10, { state, town });
      if (res.user) {
        setUser(res.user);
        toast.success(correct ? "+35 XP banked!" : "+10 XP participation banked!");
        void loadLeaderboard();
      }
    } else if (!user) {
      setAuthNotice("Sign in at top to bank your +35 XP trivia reward!");
    }
  };

  const nextTrivia = () => {
    setQuizChoice(null);
    if (triviaIdx + 1 >= triviaList.length) {
      void fetchDynamicTrivia();
    } else {
      setTriviaIdx((i) => i + 1);
    }
  };

  const missions =
    watClock.period === "NIGHT"
      ? [
          { id: "pin", label: `Lock ${town} Night Pinpoint` },
          { id: "nepa", label: "Drop Live NEPA / Inverter Status" },
          { id: "night_safety", label: "Verify Night Road & Safety" },
          { id: "vibe", label: "Tune into Night FM or Live TV" },
        ]
      : [
          { id: "pin", label: `Lock ${town} Exact Pinpoint` },
          { id: "news", label: "Read Local News First" },
          { id: "crowd", label: "Drop a Street Ground Truth Update" },
          { id: "vibe", label: "Play a Track or Live Radio/TV" },
        ];

  const completedCount = (user?.missionsDone ?? []).filter(
    (m) => m.startsWith("mission:") && m.endsWith(watClock.dateKey)
  ).length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="bento-card rounded-3xl p-4 space-y-3.5"
    >
      {/* Top XP + Rank + Game Launcher Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2.5">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold uppercase text-amber-300">
            <Gamepad2 className="h-4 w-4 text-fuchsia-400" />
            <span>24/7 NAIJA XP ARENA, GAMES &amp; LEADERBOARD</span>
            <span className="rounded-full bg-amber-500/20 border border-amber-400/40 px-2 py-0.5 text-[9px] text-amber-200">
              <Flame className="inline h-3 w-3 mr-0.5" /> {user?.streak ?? 1}D STREAK
            </span>
            <span className={`rounded-full bg-slate-900 border border-white/10 px-2 py-0.5 text-[9px] tabular-nums ${rank.colorClass}`}>
              {rank.badge} {rank.title} · <NumberFlow value={user?.xp ?? 0} /> XP
            </span>
          </div>
          <p className="text-[10px] text-slate-400 mt-0.5">
            Play Ground Truth Games, complete {watClock.period === "NIGHT" ? "Night Watch" : "Daily Street"} missions &amp; flex your rank across {state} &amp; Nigeria
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <GroundTruthGameModal
            intel={locationIntel}
            username={user?.username}
            onComplete={(xpEarned) => {
              if (xpEarned > 0) {
                setAuthNotice(`+${xpEarned} XP banked to your account!`);
                void loadLeaderboard();
              }
            }}
          />
          <ShareCardButton
            compact
            payload={{
              badge: `${rank.badge} ${rank.title}`,
              title: `${user ? `@${user.username}` : "Scout"} · ${user?.xp ?? 0} XP on Naija Pulse OS`,
              subtitle: `🔥 ${user?.streak ?? 1} Day Streak · ${completedCount}/4 Daily Missions`,
              body: `Competing live in ${town}, ${state} on Naija Pulse 24/7 XP Arena!`,
              location: `${town}, ${state}`,
            }}
          />
        </div>
      </div>

      {/* Naija Arcade: Gist Hunter & Area Commander */}
      <NaijaArcadeGames
        town={town}
        stateName={state}
        onAwardXp={async (actionKey, amount, label) => {
          const res = await awardServerXp(actionKey, amount);
          if (res.ok && res.user) {
            setUser(res.user);
            confetti({ particleCount: 45, spread: 60, origin: { y: 0.7 } });
            setAuthNotice(`${label} banked to your account!`);
            void loadLeaderboard();
          } else {
            setAuthNotice(res.requiresAuth ? "Sign in to bank your XP!" : "Could not bank XP.");
          }
        }}
      />

      {/* XP Progress Bar */}
      <div className="space-y-1">
        <div className="flex items-center justify-between font-mono text-[9px] text-slate-300">
          <span>LEVEL PROGRESS ({rank.title})</span>
          <span className="text-emerald-300 font-bold">{rank.progressPct}% to next tier</span>
        </div>
        <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900 border border-white/5">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-400 via-fuchsia-500 to-cyan-400 transition-all duration-500"
            style={{ width: `${user ? Math.max(6, rank.progressPct) : 6}%` }}
          />
        </div>
      </div>

      {authNotice && (
        <div className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1.5 font-mono text-[10px] text-amber-200">
          ⚡ {authNotice}
        </div>
      )}

      {/* 3-Column Interactive Grid: Daily Missions | 1-Tap Naija Trivia (+35 XP) | Live Scouts Leaderboard */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* 1. Daily Street Missions */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/85 p-3 lg:col-span-4 space-y-2">
          <div className="flex items-center justify-between font-mono text-[10px] font-bold text-amber-300 uppercase">
            <span className="inline-flex items-center gap-1">
              <Trophy className="h-3.5 w-3.5" />
              {watClock.period === "NIGHT" ? "NIGHT WATCH (+20 XP)" : "STREET MISSIONS (+20 XP)"}
            </span>
            <span className="text-emerald-300">{completedCount}/4 DONE</span>
          </div>
          <div className="space-y-1.5 font-mono text-[10px]">
            {missions.map((m) => {
              const scopedId = `mission:${m.id}:${watClock.dateKey}`;
              const done = Boolean(user?.missionsDone?.includes(scopedId));
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void toggleMission(m.id)}
                  className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition ${
                    done
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                      : "border-slate-800 bg-slate-900/70 text-slate-200 hover:border-amber-400/50"
                  }`}
                >
                  <span className="truncate">{m.label}</span>
                  {done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[8px] font-bold text-amber-300">
                      +20 XP
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* 2. Coordinate-Aware Naija Pulse Trivia Game (+35 XP) */}
        <div className="min-w-0 rounded-xl border border-fuchsia-500/30 bg-slate-950/85 p-3 lg:col-span-4 space-y-2">
          <div className="flex items-center justify-between gap-1 font-mono text-[10px] font-bold text-fuchsia-300 uppercase">
            <span className="inline-flex items-center gap-1 truncate">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              {trivia.tag || "NAIJA TRIVIA"}
            </span>
            <span className="shrink-0 rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-[8px] text-fuchsia-200">+35 XP</span>
          </div>
          <p className="text-[11px] font-semibold text-white leading-snug">{trivia.q}</p>
          <div className="grid grid-cols-2 gap-1.5 font-mono text-[9px]">
            {trivia.options.map((opt, idx) => {
              const picked = quizChoice === idx;
              const isCorrect = idx === trivia.answer;
              let cls = "border-slate-800 bg-slate-900/80 text-slate-200 hover:border-fuchsia-400/60";
              if (quizChoice !== null) {
                if (isCorrect) cls = "border-emerald-400 bg-emerald-500/25 text-emerald-200";
                else if (picked) cls = "border-rose-400 bg-rose-500/25 text-rose-200";
              }
              return (
                <button
                  key={`${trivia.id}-${opt}-${idx}`}
                  type="button"
                  disabled={quizChoice !== null}
                  onClick={() => void handleTriviaPick(idx)}
                  className={`rounded-lg border px-2 py-1.5 text-left font-bold transition ${cls}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {quizChoice !== null && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <p className="font-mono text-[9px] text-cyan-300 flex-1">
                {quizChoice === trivia.answer
                  ? `🔥 Sharp! ${trivia.fact || "Correct (+35 XP)!"}`
                  : `💡 ${trivia.options[trivia.answer]} — ${trivia.fact || "+10 XP"}`}
              </p>
              <button
                type="button"
                disabled={loadingTrivia}
                onClick={nextTrivia}
                className="shrink-0 rounded-lg bg-fuchsia-500/25 border border-fuchsia-400/40 px-2.5 py-1 font-mono text-[9px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/40"
              >
                {loadingTrivia ? "LOADING..." : "NEXT →"}
              </button>
            </div>
          )}
        </div>

        {/* 3. Live Scouts Leaderboard (TanStack Table) */}
        <div className="min-w-0 rounded-2xl border border-white/10 bg-zinc-950/75 p-3 lg:col-span-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-white">
            <span className="inline-flex items-center gap-1.5">
              <Users className="h-3.5 w-3.5 text-emerald-400" />
              Scouts Leaderboard
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-300">
              <Zap className="h-2.5 w-2.5" /> LIVE
            </span>
          </div>
          {leaderboard.length === 0 ? (
            <p className="text-center text-xs text-zinc-500 py-4">
              Sign in &amp; complete a mission or game to claim #1!
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  {lbTable.getHeaderGroups().map((hg) => (
                    <tr key={hg.id} className="border-b border-white/10 text-[10px] font-medium text-zinc-400">
                      {hg.headers.map((header) => (
                        <th key={header.id} className="py-1.5 pr-2">
                          <button
                            type="button"
                            onClick={header.column.getToggleSortingHandler()}
                            className="inline-flex items-center gap-1 hover:text-white transition"
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            <ArrowUpDown className="h-2.5 w-2.5 opacity-60" />
                          </button>
                        </th>
                      ))}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-white/5">
                  {lbTable.getRowModel().rows.slice(0, 6).map((row) => (
                    <tr key={row.id} className="hover:bg-white/5 transition">
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="py-1.5 pr-2">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </motion.div>
  );
}
