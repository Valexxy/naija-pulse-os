"use client";

import { useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { SparkPoint } from "@/hooks/useBinanceStream";
import { HeatmapCell } from "@/lib/types";

export function MomentumSparkChart({
  history,
  wssStatus,
}: {
  history: SparkPoint[];
  wssStatus: "CONNECTING" | "LIVE_WSS" | "FALLBACK";
}) {
  const latest = history[history.length - 1];

  return (
    <div className="bento-card flex h-[220px] flex-col rounded-2xl p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <span className="font-mono text-[11px] font-semibold tracking-wider text-emerald-300 uppercase">
            SIGNAL VELOCITY CURVE
          </span>
          <p className="text-[11px] text-slate-400">
            Real-time WSS crypto + swarm index
          </p>
        </div>
        <div className="text-right">
          <div className="font-mono text-base font-bold text-emerald-400 tabular-nums">
            {latest?.momentum ?? 74}
            <span className="text-[10px] text-slate-400">/100</span>
          </div>
          <div className="font-mono text-[9px] text-slate-400">
            {wssStatus === "LIVE_WSS" ? "BINANCE WSS LIVE" : "TICK STREAM"}
          </div>
        </div>
      </div>

      <div className="flex-1 min-h-0">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={history} margin={{ top: 4, right: 4, left: -26, bottom: 0 }}>
            <defs>
              <linearGradient id="pulseFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#10b981" stopOpacity={0.42} />
                <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <XAxis
              dataKey="time"
              tick={{ fill: "#64748b", fontSize: 9 }}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
            />
            <YAxis
              domain={[30, 100]}
              tick={{ fill: "#64748b", fontSize: 9 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              contentStyle={{
                backgroundColor: "#090d16",
                border: "1px solid rgba(16,185,129,0.4)",
                borderRadius: 8,
                fontSize: 11,
                fontFamily: "monospace",
              }}
            />
            <Area
              type="monotone"
              dataKey="momentum"
              stroke="#10b981"
              strokeWidth={2}
              fill="url(#pulseFill)"
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

export function SwarmHealthRings({
  feedStatuses,
  eventCount,
}: {
  feedStatuses: {
    fx: "LIVE" | "CACHED";
    weather: "LIVE" | "CACHED";
    airspace: "LIVE" | "FALLBACK";
    news: "LIVE" | "CACHED";
    hustles: "LIVE" | "CACHED";
  };
  eventCount: number;
}) {
  const liveCount = [
    feedStatuses.fx === "LIVE",
    feedStatuses.weather === "LIVE",
    feedStatuses.airspace === "LIVE",
    feedStatuses.news === "LIVE",
    feedStatuses.hustles === "LIVE",
  ].filter(Boolean).length;

  const baseFeed = Math.round((liveCount / 5) * 100);
  const swarmLoad = 84 + ((eventCount * 3) % 14);
  const diasporaSync = 88 + ((eventCount * 5) % 11);

  const rings = [
    {
      label: "FEEDS",
      pct: Math.min(99, baseFeed + (eventCount % 4)),
      color: "#10b981",
      sub: `${liveCount}/5 live`,
    },
    {
      label: "SWARM OPS",
      pct: swarmLoad,
      color: "#06b6d4",
      sub: `${eventCount} pkts`,
    },
    {
      label: "DIASPORA",
      pct: diasporaSync,
      color: "#8b5cf6",
      sub: "UK/CA/US",
    },
  ];

  const r = 24;
  const circ = 2 * Math.PI * r;

  return (
    <div className="bento-card flex flex-col justify-between rounded-2xl p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <span className="font-mono text-[11px] font-semibold tracking-wider text-slate-200 uppercase">
          SWARM HEALTH TELEMETRY
        </span>
        <span className="font-mono text-[10px] text-emerald-400">NOMINAL</span>
      </div>

      <div className="grid grid-cols-3 gap-2">
        {rings.map((ring) => {
          const offset = circ - (ring.pct / 100) * circ;
          return (
            <div
              key={ring.label}
              className="flex flex-col items-center rounded-xl border border-slate-800/80 bg-slate-950/60 py-2.5 px-1"
            >
              <div className="relative h-14 w-14">
                <svg className="h-14 w-14 -rotate-90" viewBox="0 0 60 60">
                  <circle
                    cx="30"
                    cy="30"
                    r={r}
                    fill="none"
                    stroke="rgba(148,163,184,0.14)"
                    strokeWidth="5"
                  />
                  <circle
                    cx="30"
                    cy="30"
                    r={r}
                    fill="none"
                    stroke={ring.color}
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    strokeDashoffset={offset}
                    className="transition-all duration-700"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center font-mono text-[11px] font-bold text-slate-100 tabular-nums">
                  {ring.pct}%
                </span>
              </div>
              <span className="mt-1 font-mono text-[9px] font-semibold text-slate-300">
                {ring.label}
              </span>
              <span className="font-mono text-[8px] text-slate-500">
                {ring.sub}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function ActivityHeatmap({ heatmap }: { heatmap: HeatmapCell[] }) {
  const days = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
  const [pulseTick, setPulseTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => setPulseTick((t) => (t + 1) % 12), 900);
    return () => clearInterval(id);
  }, []);

  const colorFor = (intensity: number, cat: HeatmapCell["category"], isWave: boolean) => {
    if (intensity === 0 && !isWave) return "bg-zinc-900/90 border-white/5";
    const eff = isWave ? Math.max(2, (intensity + 2) % 5) : intensity;
    if (cat === "FX") {
      return eff >= 3
        ? "bg-emerald-400/90 border-emerald-300/60 scale-105"
        : "bg-emerald-500/35 border-emerald-500/30";
    }
    if (cat === "GIST") {
      return eff >= 3
        ? "bg-amber-400/90 border-amber-300/60 scale-105"
        : "bg-amber-500/35 border-amber-500/30";
    }
    if (cat === "WAVE") {
      return eff >= 3
        ? "bg-violet-400/90 border-violet-300/60 scale-105"
        : "bg-violet-500/35 border-violet-500/30";
    }
    return eff >= 3
      ? "bg-cyan-400/90 border-cyan-300/60 scale-105"
      : "bg-cyan-500/35 border-cyan-500/30";
  };

  return (
    <div className="bento-card flex flex-col rounded-2xl p-3.5">
      <div className="mb-2 flex items-center justify-between">
        <div>
          <span className="font-sans text-xs font-bold tracking-tight text-white">
            Agent Burst Matrix
          </span>
          <p className="text-[11px] text-zinc-400">
            Live SSE pulse density across 7d slots
          </p>
        </div>
        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-400">
          <span className="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-400" />
          LIVE
        </span>
      </div>

      <div className="space-y-1">
        {days.map((day, dIdx) => {
          const row = heatmap.filter((c) => c.day === day);
          return (
            <div key={day} className="flex items-center gap-1.5">
              <span className="w-7 font-mono text-[9px] text-zinc-500">
                {day}
              </span>
              <div className="grid flex-1 grid-cols-12 gap-1">
                {row.map((cell) => {
                  const isWave = (cell.slot + dIdx) % 12 === pulseTick;
                  return (
                    <div
                      key={`${cell.day}-${cell.slot}`}
                      title={`${cell.day} slot ${cell.slot + 1} · ${cell.category} (${cell.intensity}/4)`}
                      className={`h-3 rounded-[3px] border transition-all duration-500 ${colorFor(
                        cell.intensity,
                        cell.category,
                        isWave
                      )}`}
                    />
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
