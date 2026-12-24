"use client";

import React, { useEffect, useState } from "react";
import { Crown, Trophy } from "lucide-react";

interface LeaderEntry {
  username: string;
  xp: number;
  city: string;
  badge: string;
  title: string;
}

export function AreaChampionsTicker() {
  const [leaders, setLeaders] = useState<LeaderEntry[]>([]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch("/api/xp/award");
        if (!res.ok) return;
        const data = (await res.json()) as { leaderboard?: LeaderEntry[] };
        if (active && Array.isArray(data.leaderboard)) {
          setLeaders(data.leaderboard.slice(0, 5));
        }
      } catch {
        // ignore
      }
    };
    void load();
    const id = setInterval(() => void load(), 120000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  if (leaders.length === 0) return null;

  return (
    <div className="flex items-center gap-2 overflow-x-auto rounded-xl border border-amber-500/25 bg-slate-950/80 px-3 py-1.5 text-[11px] scrollbar-none">
      <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] font-extrabold uppercase text-amber-300">
        <Crown className="h-3.5 w-3.5 text-amber-400" /> Area Champions:
      </span>
      <div className="flex items-center gap-2.5">
        {leaders.map((l, idx) => (
          <span
            key={l.username}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-white/10 bg-slate-900/90 px-2.5 py-0.5 font-mono text-[10px] text-slate-200"
          >
            <Trophy className={`h-2.5 w-2.5 ${idx === 0 ? "text-amber-400" : "text-slate-400"}`} />
            <span className="font-bold text-white">@{l.username}</span>
            <span className="text-emerald-300">{l.xp} XP</span>
            <span className="text-slate-500">· {l.city}</span>
          </span>
        ))}
      </div>
    </div>
  );
}
