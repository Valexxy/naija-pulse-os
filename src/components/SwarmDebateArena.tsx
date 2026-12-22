"use client";

import { Bot, MessageSquare, Pause, Play, RefreshCw, Send, Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { LangMode } from "@/lib/types";

interface DebateTurn {
  agent: "INGEST-CORE" | "FX-ORACLE" | "GIST-HUNTER" | "GEO-RADAR" | "SCAM-SHIELD";
  replyTo: string;
  text: string;
}

const AGENT_META: Record<
  DebateTurn["agent"],
  { color: string; bg: string; border: string; role: string }
> = {
  "INGEST-CORE": {
    color: "text-emerald-300",
    bg: "bg-emerald-500/15",
    border: "border-emerald-400/50",
    role: "Grid & Data",
  },
  "FX-ORACLE": {
    color: "text-amber-300",
    bg: "bg-amber-500/15",
    border: "border-amber-400/50",
    role: "Naira / Yuan",
  },
  "GIST-HUNTER": {
    color: "text-fuchsia-300",
    bg: "bg-fuchsia-500/15",
    border: "border-fuchsia-400/50",
    role: "Trends & Gist",
  },
  "GEO-RADAR": {
    color: "text-cyan-300",
    bg: "bg-cyan-500/15",
    border: "border-cyan-400/50",
    role: "Street & Sky",
  },
  "SCAM-SHIELD": {
    color: "text-sky-300",
    bg: "bg-sky-500/15",
    border: "border-sky-400/50",
    role: "Fact Verifier",
  },
};

export function SwarmDebateArena({
  city,
  state,
  usdNgn,
  cnyNgn,
  tempC,
  usAqi,
  headlines,
  lang,
}: {
  city: string;
  state: string;
  usdNgn: number | null;
  cnyNgn: number | null;
  tempC: number | null;
  usAqi: number | null;
  headlines: string[];
  lang: LangMode;
}) {
  const [topic, setTopic] = useState("Live Nigerian Pulse");
  const [engine, setEngine] = useState("Dual-Engine AI");
  const [turns, setTurns] = useState<DebateTurn[]>([]);
  const [visibleCount, setVisibleCount] = useState(0);
  const [liveAuto, setLiveAuto] = useState(true);
  const [loading, setLoading] = useState(false);
  const [customTopic, setCustomTopic] = useState("");

  const runDebateRound = async (userTopic?: string) => {
    setLoading(true);
    try {
      const res = await fetch("/api/swarm-debate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: userTopic,
          city,
          state,
          usdNgn,
          cnyNgn,
          tempC,
          usAqi,
          headlines,
          lang,
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as {
          topic?: string;
          engine?: string;
          turns?: DebateTurn[];
        };
        if (d.topic) setTopic(d.topic);
        if (d.engine) setEngine(d.engine);
        if (Array.isArray(d.turns) && d.turns.length > 0) {
          setTurns(d.turns);
          setVisibleCount(1);
        }
      }
    } catch {} finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void runDebateRound();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [city, lang]);

  // Reveal turns one by one like a real-time multi-agent conversation
  useEffect(() => {
    if (!liveAuto || turns.length === 0) return;
    if (visibleCount < turns.length) {
      const t = setTimeout(() => setVisibleCount((c) => c + 1), 2800);
      return () => clearTimeout(t);
    }
    const nextRound = setTimeout(() => {
      void runDebateRound();
    }, 16000);
    return () => clearTimeout(nextRound);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [liveAuto, visibleCount, turns.length]);

  const activeTurn = turns[Math.max(0, visibleCount - 1)];

  return (
    <section className="bento-card rounded-2xl border-cyan-500/35 p-4 space-y-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold text-cyan-300 uppercase">
            <MessageSquare className="h-4 w-4 text-amber-400" />
            LIVE AI AGENT SWARM DEBATE // AUTONOMOUS ROUNDTABLE
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 px-2 py-0.5 text-[9px] text-emerald-300">
              <Sparkles className="h-2.5 w-2.5" /> {engine}
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Watch 5 specialized AI agents talk to each other live about trending issues in {city}, {state}
          </p>
        </div>

        <div className="flex items-center gap-1.5 font-mono text-[10px]">
          <button
            type="button"
            onClick={() => setLiveAuto((a) => !a)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold ${
              liveAuto
                ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                : "border-slate-700 bg-slate-900 text-slate-300"
            }`}
          >
            {liveAuto ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            {liveAuto ? "LIVE WATCH" : "PAUSED"}
          </button>
          <button
            type="button"
            onClick={() => void runDebateRound()}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            NEW TOPIC
          </button>
        </div>
      </div>

      {/* Live 5-Agent Speaking Roster */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
        {(Object.keys(AGENT_META) as Array<DebateTurn["agent"]>).map((ag) => {
          const meta = AGENT_META[ag];
          const isSpeaking = activeTurn?.agent === ag;
          return (
            <div
              key={ag}
              className={`rounded-xl border px-2.5 py-2 font-mono transition ${
                isSpeaking
                  ? `${meta.border} ${meta.bg} shadow-[0_0_18px_rgba(34,211,238,0.28)]`
                  : "border-slate-800 bg-slate-950/70 opacity-75"
              }`}
            >
              <div className="flex items-center justify-between text-[9px] font-bold">
                <span className={meta.color}>{ag}</span>
                {isSpeaking && (
                  <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
                )}
              </div>
              <div className="mt-0.5 text-[8px] text-slate-400">
                {isSpeaking ? `Replying -> @${activeTurn.replyTo}` : meta.role}
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Topic Banner */}
      <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-1.5 font-mono text-[10px] text-amber-200">
        <span className="font-bold text-amber-300">TRENDING TOPIC:</span> {topic}
      </div>

      {/* Live Conversation Feed */}
      <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
        {turns.slice(0, visibleCount).map((t, i) => {
          const meta = AGENT_META[t.agent] ?? AGENT_META["INGEST-CORE"];
          return (
            <div
              key={`${t.agent}-${i}`}
              className={`rounded-xl border ${meta.border} bg-slate-950/85 p-2.5 backdrop-blur-md`}
            >
              <div className="flex items-center justify-between font-mono text-[9px]">
                <span className={`inline-flex items-center gap-1 font-bold ${meta.color}`}>
                  <Bot className="h-3 w-3" /> {t.agent}
                </span>
                <span className="rounded bg-white/5 px-1.5 py-0.5 text-[8px] text-slate-400">
                  @{t.replyTo}
                </span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-slate-100">{t.text}</p>
            </div>
          );
        })}
      </div>

      {/* User Topic Injector */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!customTopic.trim()) return;
          const q = customTopic.trim();
          setCustomTopic("");
          void runDebateRound(q);
        }}
        className="flex gap-2"
      >
        <input
          type="text"
          value={customTopic}
          onChange={(e) => setCustomTopic(e.target.value)}
          placeholder="Drop any trending Nigerian issue for the 5 agents to debate..."
          className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-3 py-1.5 font-mono text-[10px] font-bold text-slate-950 hover:brightness-110 disabled:opacity-50"
        >
          <Send className="h-3 w-3" /> DEBATE
        </button>
      </form>
    </section>
  );
}
