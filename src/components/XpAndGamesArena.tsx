"use client";

import { useEffect, useMemo, useState } from "react";
import confetti from "canvas-confetti";
import { motion } from "motion/react";
import { CheckCircle2, Flame, Gamepad2, Sparkles, Trophy, Users, Zap } from "lucide-react";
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

const DAILY_TRIVIA = [
  {
    q: "Which Nigerian city hosts the famous Onitsha Main Market, one of West Africa's largest commercial hubs?",
    options: ["Awka", "Onitsha", "Nnewi", "Enugu"],
    answer: 1,
  },
  {
    q: "What is the standard time zone across all 36 Nigerian states and FCT Abuja?",
    options: ["GMT +0", "WAT (UTC +1)", "CAT (UTC +2)", "EAT (UTC +3)"],
    answer: 1,
  },
  {
    q: "How many Local Government Areas (LGAs) are in Nigeria in total?",
    options: ["540", "774", "360", "612"],
    answer: 1,
  },
  {
    q: "Which Nigerian toll-free emergency number works on every SIM nationwide?",
    options: ["911", "112", "999", "119"],
    answer: 1,
  },
];

export function XpAndGamesArena() {
  const { locationIntel } = useGeo();
  const { user, setUser } = useAuth();
  const watClock = useMemo(() => getWatClock(), []);
  const rank = getRankInfo(user?.xp ?? 0);

  const town = locationIntel?.town || locationIntel?.city || "Onitsha";
  const state = (locationIntel?.state || "Anambra").replace(/\s+state$/i, "").trim();

  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [authNotice, setAuthNotice] = useState<string>("");
  const [quizChoice, setQuizChoice] = useState<number | null>(null);
  const [quizAwarded, setQuizAwarded] = useState(false);

  const dayIdx = new Date().getUTCDate() % DAILY_TRIVIA.length;
  const trivia = DAILY_TRIVIA[dayIdx];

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
    const correct = idx === trivia.answer;
    if (correct) {
      try {
        confetti({ particleCount: 45, spread: 70, origin: { y: 0.72 } });
      } catch {}
    }
    if (user && !quizAwarded) {
      const res = await awardServerXp(`trivia:${watClock.dateKey}`, correct ? 35 : 10, { state, town });
      if (res.user) {
        setUser(res.user);
        setQuizAwarded(true);
        void loadLeaderboard();
      }
    } else if (!user) {
      setAuthNotice("Sign in at top to bank your +35 XP trivia reward!");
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
      className="rounded-2xl border border-amber-500/40 bg-gradient-to-br from-slate-950 via-amber-950/15 to-fuchsia-950/20 p-3.5 space-y-3 shadow-xl"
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
            <span className={`rounded-full bg-slate-900 border border-white/10 px-2 py-0.5 text-[9px] ${rank.colorClass}`}>
              {rank.badge} {rank.title} · {user?.xp ?? 0} XP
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

        {/* 2. Daily Naija Pulse Trivia Game (+35 XP) */}
        <div className="rounded-xl border border-fuchsia-500/30 bg-slate-950/85 p-3 lg:col-span-4 space-y-2">
          <div className="flex items-center justify-between font-mono text-[10px] font-bold text-fuchsia-300 uppercase">
            <span className="inline-flex items-center gap-1">
              <Sparkles className="h-3.5 w-3.5" />
              DAILY NAIJA TRIVIA
            </span>
            <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-[8px] text-fuchsia-200">+35 XP</span>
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
                  key={opt}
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
            <p className="font-mono text-[9px] text-cyan-300">
              {quizChoice === trivia.answer
                ? "🔥 Sharp! Correct answer (+35 XP)!"
                : `💡 Answer: ${trivia.options[trivia.answer]} (+10 XP participation)`}
            </p>
          )}
        </div>

        {/* 3. Live Scouts Leaderboard */}
        <div className="rounded-xl border border-cyan-500/30 bg-slate-950/85 p-3 lg:col-span-4 space-y-2">
          <div className="flex items-center justify-between font-mono text-[10px] font-bold text-cyan-300 uppercase">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              SCOUTS LEADERBOARD
            </span>
            <span className="inline-flex items-center gap-0.5 text-[8px] text-emerald-300">
              <Zap className="h-2.5 w-2.5" /> LIVE
            </span>
          </div>
          <div className="space-y-1 font-mono text-[10px]">
            {leaderboard.length === 0 ? (
              <p className="text-center text-[9px] text-slate-500 py-4">
                Sign in &amp; complete a mission or game to claim #1!
              </p>
            ) : (
              leaderboard.slice(0, 5).map((lb, idx) => {
                const tier = getRankInfo(lb.xp).badge;
                return (
                  <div
                    key={`${lb.handle}-${idx}`}
                    className="flex items-center justify-between rounded-md bg-slate-900/80 px-2 py-1"
                  >
                    <span className="truncate text-slate-200">
                      <strong className="text-amber-300">#{idx + 1}</strong> {lb.handle}{" "}
                      <span className="text-[8px] text-slate-400">({lb.town})</span>
                    </span>
                    <span className="shrink-0 flex items-center gap-1">
                      <span className="rounded bg-cyan-500/15 px-1 py-0.5 text-[8px] text-cyan-300">{tier}</span>
                      <strong className="text-emerald-300">{lb.xp} XP</strong>
                    </span>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
