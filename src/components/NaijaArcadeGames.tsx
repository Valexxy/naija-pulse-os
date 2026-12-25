"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Flame, Shield, Trophy, Zap, RotateCcw, Crown } from "lucide-react";
import { useGeo } from "@/contexts";

interface NaijaArcadeGamesProps {
  town?: string;
  stateName?: string;
  onAwardXp: (actionKey: string, amount: number, label: string) => Promise<void>;
}

interface GistClaim {
  id: string;
  text: string;
  isTrue: boolean;
  tag: string;
  explanation: string;
}

const GIST_POOL: GistClaim[] = [
  { id: "g1", text: "112 is Nigeria's free toll-free emergency number on all networks.", isTrue: true, tag: "SAFETY", explanation: "112 works nationwide across MTN, Airtel, Glo, and 9mobile." },
  { id: "g2", text: "CBN announced Naira notes will expire every 30 days in 2026.", isTrue: false, tag: "CAP", explanation: "Pure cap! Naira notes remain legal tender." },
  { id: "g3", text: "Third Mainland Bridge connects Lagos Island to the Mainland.", isTrue: true, tag: "LAGOS", explanation: "It's one of the longest bridges in Africa linking Island & Mainland." },
  { id: "g4", text: "You need a paid VPN to open OpenStreetMap in Nigeria.", isTrue: false, tag: "TECH", explanation: "OpenStreetMap is 100% free and open-source everywhere." },
  { id: "g5", text: "Onitsha Main Market is one of the largest markets in West Africa.", isTrue: true, tag: "ANAMBRA", explanation: "Major commercial hub in Anambra State." },
  { id: "g6", text: "Harmattan dust increases AQI (PM2.5) levels across Nigerian cities.", isTrue: true, tag: "WEATHER", explanation: "Dry dusty winds spike PM2.5 and AQI." },
  { id: "g7", text: "NEPA/DisCo prepaid meters charge double if you use LED bulbs.", isTrue: false, tag: "CAP", explanation: "LED bulbs actually save power and reduce your unit burn!" },
  { id: "g8", text: "Abuja is located in the Federal Capital Territory (FCT).", isTrue: true, tag: "GEO", explanation: "Abuja has been Nigeria's capital since 1991." },
  { id: "g9", text: "WhatsApp charges ₦50 per status view starting next Monday.", isTrue: false, tag: "CAP", explanation: "Classic WhatsApp broadcast hoax." },
  { id: "g10", text: "Ogbaru LGA is in Anambra State near Onitsha & Atani.", isTrue: true, tag: "ANAMBRA", explanation: "Ogbaru sits along the Niger River in Anambra." },
];

type Owner = "YOU" | "RIVAL" | "NEUTRAL";
interface ZoneNode {
  id: number;
  name: string;
  owner: Owner;
  power: number;
  isChokepoint?: boolean;
}

const INITIAL_ZONES = (town: string, stateName: string): ZoneNode[] => [
  { id: 0, name: town || "Home Base", owner: "YOU", power: 4, isChokepoint: true },
  { id: 1, name: `${town} North`, owner: "NEUTRAL", power: 2 },
  { id: 2, name: `${stateName} Express`, owner: "RIVAL", power: 4, isChokepoint: true },
  { id: 3, name: "Tech Hub", owner: "NEUTRAL", power: 3 },
  { id: 4, name: "Main Market", owner: "RIVAL", power: 5, isChokepoint: true },
  { id: 5, name: "Transit Gate", owner: "NEUTRAL", power: 3 },
  { id: 6, name: `${town} South`, owner: "YOU", power: 3 },
  { id: 7, name: "Civic Center", owner: "NEUTRAL", power: 2 },
  { id: 8, name: `${stateName} Plaza`, owner: "RIVAL", power: 3 },
];

const SEEN_GIST_KEY = "np_seen_gist_ids_v1";

export function NaijaArcadeGames({ town = "Atani", stateName = "Anambra", onAwardXp }: NaijaArcadeGamesProps) {
  const { locationIntel } = useGeo();
  const [activeGame, setActiveGame] = useState<"GIST" | "COMMANDER">("GIST");
  const [gistPool, setGistPool] = useState<GistClaim[]>(GIST_POOL);

  // --- GIST HUNTER STATE ---
  const [gistPlaying, setGistPlaying] = useState(false);
  const [gistTime, setGistTime] = useState(30);
  const [gistIdx, setGistIdx] = useState(0);
  const [gistScore, setGistScore] = useState(0);
  const [gistStreak, setGistStreak] = useState(0);
  const [gistFeedback, setGistFeedback] = useState<string | null>(null);
  const [gistDone, setGistDone] = useState(false);

  const loadFreshGist = useCallback(async () => {
    try {
      const seen: string[] = JSON.parse(localStorage.getItem(SEEN_GIST_KEY) || "[]");
      const lat = locationIntel?.lat ?? 6.1241;
      const lng = locationIntel?.lng ?? 6.7748;
      const t = locationIntel?.town || locationIntel?.city || town;
      const st = (locationIntel?.state || stateName).replace(/\s+state$/i, "").trim();
      const qs = new URLSearchParams({
        lat: String(lat),
        lng: String(lng),
        town: t,
        state: st,
        excludeIds: seen.slice(-40).join(","),
      });
      const res = await fetch(`/api/arcade-questions?${qs.toString()}`);
      if (!res.ok) return;
      const data = (await res.json()) as {
        ok?: boolean;
        gist?: Array<{ id: string; claim: string; isTrue: boolean; region: string; explain: string }>;
      };
      if (data.ok && Array.isArray(data.gist) && data.gist.length > 0) {
        setGistPool(
          data.gist.map((g) => ({
            id: g.id,
            text: g.claim,
            isTrue: g.isTrue,
            tag: g.region,
            explanation: g.explain,
          }))
        );
        setGistIdx(0);
      }
    } catch {}
  }, [locationIntel?.lat, locationIntel?.lng, locationIntel?.town, locationIntel?.city, locationIntel?.state, town, stateName]);

  useEffect(() => {
    void loadFreshGist();
  }, [loadFreshGist]);

  const finishGist = useCallback(async (finalScore: number) => {
    setGistPlaying(false);
    setGistDone(true);
    if (finalScore > 0) {
      const xp = Math.min(120, Math.max(15, Math.round(finalScore / 2)));
      await onAwardXp("gist_hunter_win", xp, `Gist Hunter (+${xp} XP)`);
    }
  }, [onAwardXp]);

  useEffect(() => {
    if (!gistPlaying) return;
    if (gistTime <= 0) {
      void finishGist(gistScore);
      return;
    }
    const t = setTimeout(() => setGistTime((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [gistPlaying, gistTime, gistScore, finishGist]);

  const startGist = () => {
    setGistScore(0);
    setGistStreak(0);
    setGistTime(30);
    setGistIdx(0);
    setGistFeedback(null);
    setGistDone(false);
    setGistPlaying(true);
    void loadFreshGist();
  };

  const answerGist = (choice: boolean) => {
    if (!gistPlaying) return;
    const pool = gistPool.length > 0 ? gistPool : GIST_POOL;
    const current = pool[gistIdx % pool.length];
    try {
      const seen: string[] = JSON.parse(localStorage.getItem(SEEN_GIST_KEY) || "[]");
      if (!seen.includes(current.id)) {
        localStorage.setItem(SEEN_GIST_KEY, JSON.stringify([...seen, current.id].slice(-60)));
      }
    } catch {}
    if (choice === current.isTrue) {
      const nextStreak = gistStreak + 1;
      const mult = nextStreak >= 5 ? 3 : nextStreak >= 3 ? 2 : 1;
      setGistScore((s) => s + 10 * mult);
      setGistStreak(nextStreak);
      setGistFeedback(`✅ Correct! ${mult}x combo — ${current.explanation}`);
    } else {
      setGistStreak(0);
      setGistFeedback(`❌ Cap! ${current.explanation}`);
    }
    const nextIdx = gistIdx + 1;
    if (nextIdx >= pool.length) {
      void loadFreshGist();
      setGistIdx(0);
    } else {
      setGistIdx(nextIdx);
    }
  };

  // --- AREA COMMANDER STATE ---
  const [zones, setZones] = useState<ZoneNode[]>(() => INITIAL_ZONES(town, stateName));
  const [turnsLeft, setTurnsLeft] = useState(8);
  const [cmdLog, setCmdLog] = useState<string>(`Command ${town} & capture 5+ zones to become Chairman of LGA!`);
  const [cmdFinished, setCmdFinished] = useState(false);

  const resetCommander = () => {
    setZones(INITIAL_ZONES(town, stateName));
    setTurnsLeft(8);
    setCmdFinished(false);
    setCmdLog(`New battle in ${stateName}! Capture 5+ zones in 8 turns.`);
  };

  const actOnZone = async (id: number) => {
    if (cmdFinished || turnsLeft <= 0) return;
    const next = zones.map((z) => ({ ...z }));
    const target = next[id];

    if (target.owner === "YOU") {
      target.power += 2;
      setCmdLog(`🛡️ Fortified ${target.name} (+2 power).`);
    } else {
      const attackPower = 3 + Math.floor(Math.random() * 3);
      if (attackPower >= target.power) {
        target.owner = "YOU";
        target.power = Math.max(2, attackPower - 1);
        setCmdLog(`🔥 Captured ${target.name}${target.isChokepoint ? " (CHOKEPOINT!)" : ""}!`);
      } else {
        target.power = Math.max(1, target.power - 2);
        setCmdLog(`⚔️ Raided ${target.name} — weakened defense to ${target.power}.`);
      }
    }

    // Rival counter-move on a random non-YOU or weak YOU zone
    const rivalTargets = next.filter((z) => z.owner !== "RIVAL");
    if (rivalTargets.length > 0 && Math.random() > 0.35) {
      const pick = rivalTargets[Math.floor(Math.random() * rivalTargets.length)];
      if (pick.power <= 2) {
        pick.owner = "RIVAL";
        pick.power = 2;
      } else {
        pick.power -= 1;
      }
    }

    const newTurns = turnsLeft - 1;
    setZones(next);
    setTurnsLeft(newTurns);

    const ownedCount = next.filter((z) => z.owner === "YOU").length;
    if (ownedCount >= 6 || newTurns === 0) {
      setCmdFinished(true);
      const won = ownedCount >= 5;
      const xp = won ? 65 : 20;
      setCmdLog(
        won
          ? `👑 VICTORY! You control ${ownedCount}/9 zones — Chairman of ${town} LGA (+${xp} XP)!`
          : `⏱️ Battle ended (${ownedCount}/9 zones). +${xp} XP for defending ${town}!`
      );
      await onAwardXp("area_commander_win", xp, `Area Commander (+${xp} XP)`);
    }
  };

  const ownedZones = zones.filter((z) => z.owner === "YOU").length;
  const activePool = gistPool.length > 0 ? gistPool : GIST_POOL;
  const currentClaim = activePool[gistIdx % activePool.length];

  return (
    <div className="rounded-xl border border-emerald-500/25 bg-slate-950/85 p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Trophy className="h-4 w-4 text-amber-400" />
          <span className="text-xs font-extrabold tracking-wider text-emerald-300 uppercase">
            NAIJA ARCADE // LIVE XP GAMES
          </span>
        </div>
        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setActiveGame("GIST")}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
              activeGame === "GIST"
                ? "bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/50"
                : "bg-slate-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            🔥 Gist Hunter
          </button>
          <button
            type="button"
            onClick={() => setActiveGame("COMMANDER")}
            className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition ${
              activeGame === "COMMANDER"
                ? "bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/50"
                : "bg-slate-900 text-slate-400 hover:text-slate-200"
            }`}
          >
            👑 Area Commander
          </button>
        </div>
      </div>

      {activeGame === "GIST" ? (
        <div className="space-y-2.5 rounded-lg border border-amber-500/20 bg-slate-900/70 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-amber-300 flex items-center gap-1">
              <Flame className="h-3.5 w-3.5" /> Score: {gistScore} · Streak: {gistStreak}x
            </span>
            <span className="font-mono text-slate-300">⏱️ {gistTime}s</span>
          </div>

          {!gistPlaying && !gistDone ? (
            <div className="text-center py-3 space-y-2">
              <p className="text-xs text-slate-300">
                Spot real Nigerian gist vs fake WhatsApp cap in 30 seconds. Combos multiply your XP!
              </p>
              <button
                type="button"
                onClick={startGist}
                className="px-4 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-extrabold hover:bg-amber-400 transition"
              >
                START GIST BLITZ
              </button>
            </div>
          ) : gistDone ? (
            <div className="text-center py-2 space-y-2">
              <p className="text-sm font-extrabold text-emerald-300">
                Time Up! Final Score: {gistScore} pts
              </p>
              <button
                type="button"
                onClick={startGist}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-xs font-extrabold hover:bg-amber-400"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Play Again
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="rounded-md bg-slate-950/90 border border-slate-800 p-2.5">
                <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                  {currentClaim.tag}
                </span>
                <p className="text-xs font-semibold text-slate-100 mt-1.5">{currentClaim.text}</p>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => answerGist(true)}
                  className="py-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-xs font-bold hover:bg-emerald-500/30"
                >
                  ✅ TRUE GIST
                </button>
                <button
                  type="button"
                  onClick={() => answerGist(false)}
                  className="py-1.5 rounded-lg bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold hover:bg-rose-500/30"
                >
                  🧢 CAP / FAKE
                </button>
              </div>
              {gistFeedback && <p className="text-[11px] text-slate-300">{gistFeedback}</p>}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5 rounded-lg border border-cyan-500/20 bg-slate-900/70 p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-cyan-300 flex items-center gap-1">
              <Crown className="h-3.5 w-3.5" /> Zones: {ownedZones}/9
            </span>
            <span className="font-mono text-slate-300">Turns left: {turnsLeft}</span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {zones.map((z) => (
              <button
                key={z.id}
                type="button"
                onClick={() => void actOnZone(z.id)}
                disabled={cmdFinished}
                className={`p-2 rounded-lg border text-left transition ${
                  z.owner === "YOU"
                    ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-100"
                    : z.owner === "RIVAL"
                      ? "bg-rose-500/20 border-rose-400/50 text-rose-100"
                      : "bg-slate-950/80 border-slate-700 text-slate-300 hover:border-cyan-400/50"
                }`}
              >
                <div className="flex items-center justify-between text-[10px] font-bold">
                  <span className="truncate">{z.name}</span>
                  {z.isChokepoint && <Zap className="h-2.5 w-2.5 text-amber-400 shrink-0" />}
                </div>
                <div className="mt-1 flex items-center justify-between text-[10px] opacity-80">
                  <span>{z.owner}</span>
                  <span className="font-mono flex items-center gap-0.5">
                    <Shield className="h-2.5 w-2.5" /> {z.power}
                  </span>
                </div>
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <p className="text-[11px] text-slate-300">{cmdLog}</p>
            <button
              type="button"
              onClick={resetCommander}
              className="shrink-0 px-2.5 py-1 rounded bg-slate-800 text-slate-200 text-[10px] font-bold hover:bg-slate-700"
            >
              Reset
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
