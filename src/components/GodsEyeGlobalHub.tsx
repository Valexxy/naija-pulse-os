"use client";

import { Activity, Anchor, Globe2, Orbit, Radar, ShieldAlert } from "lucide-react";
import { useEffect, useState } from "react";
import { ReaderTarget } from "./InAppReaderModal";

interface GodsEyePayload {
  earthEvents: Array<{
    id: string;
    title: string;
    category: string;
    date: string;
    url: string;
  }>;
  quakes: Array<{
    id: string;
    place: string;
    mag: number;
    time: string;
    url: string;
  }>;
  wikiEdits: Array<{
    title: string;
    user: string;
    timestamp: string;
    url: string;
  }>;
  maritimePorts: Array<{
    port: string;
    status: string;
    vessels: number;
    region: string;
  }>;
}

export function GodsEyeGlobalHub({
  onOpenReader,
}: {
  onOpenReader: (target: ReaderTarget) => void;
}) {
  const [data, setData] = useState<GodsEyePayload | null>(null);
  const [tab, setTab] = useState<"EARTH" | "QUAKES" | "WIKI" | "PORTS">("EARTH");

  useEffect(() => {
    fetch("/api/gods-eye")
      .then((r) => r.json())
      .then((d: GodsEyePayload) => setData(d))
      .catch(() => {});
  }, []);

  return (
    <section className="bento-card rounded-2xl border-cyan-500/30 p-4">
      <div className="mb-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Orbit className="h-4 w-4 animate-spin text-cyan-400" style={{ animationDuration: "9s" }} />
            <span className="font-mono text-xs font-bold tracking-wider text-cyan-300 uppercase">
              SENTINEL RADAR // GLOBAL PLANETARY &amp; INFRASTRUCTURE INTEL
            </span>
            <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[8px] text-cyan-200">
              ENGINE: GLOBAL CLIMATE + SEISMIC + LIVE KNOWLEDGE + MARITIME
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Live global wildfires/storms, seismic quakes, real-time knowledge edits & NG/Global port corridors
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1 font-mono text-[9px]">
          {(
            [
              { id: "EARTH", label: "CLIMATE RADAR", icon: Globe2 },
              { id: "QUAKES", label: "SEISMIC", icon: Activity },
              { id: "WIKI", label: "LIVE KNOWLEDGE", icon: Radar },
              { id: "PORTS", label: "MARITIME", icon: Anchor },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition ${
                  tab === t.id
                    ? "bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/50"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Icon className="h-3 w-3" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {tab === "EARTH" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {(data?.earthEvents ?? []).slice(0, 4).map((ev) => (
            <button
              key={ev.id}
              type="button"
              onClick={() =>
                onOpenReader({
                  title: ev.title,
                  source: `Global Climate (${ev.category})`,
                  url: ev.url,
                  subtitle: new Date(ev.date).toUTCString(),
                })
              }
              className="flex flex-col justify-between rounded-xl border border-slate-800/80 bg-slate-950/75 p-3 text-left transition hover:border-cyan-400/50"
            >
              <div>
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-amber-300">
                  {ev.category}
                </span>
                <p className="mt-1.5 text-xs font-semibold text-white">
                  {ev.title}
                </p>
              </div>
              <span className="mt-2 font-mono text-[9px] text-cyan-300">
                {new Date(ev.date).toLocaleDateString()} · LIVE RADAR
              </span>
            </button>
          ))}
        </div>
      )}

      {tab === "QUAKES" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {(data?.quakes ?? []).slice(0, 4).map((q) => (
            <button
              key={q.id}
              type="button"
              onClick={() =>
                onOpenReader({
                  title: `M${q.mag} Earthquake — ${q.place}`,
                  source: "Global Seismic Desk",
                  url: q.url,
                  subtitle: new Date(q.time).toUTCString(),
                })
              }
              className="flex flex-col justify-between rounded-xl border border-slate-800/80 bg-slate-950/75 p-3 text-left transition hover:border-rose-400/50"
            >
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="inline-flex items-center gap-1 font-bold text-rose-300">
                  <ShieldAlert className="h-3.5 w-3.5" />
                  M{q.mag}
                </span>
                <span className="text-slate-400">
                  {new Date(q.time).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                </span>
              </div>
              <p className="mt-1.5 text-xs font-semibold text-white">{q.place}</p>
            </button>
          ))}
        </div>
      )}

      {tab === "WIKI" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {(data?.wikiEdits ?? []).slice(0, 4).map((w, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() =>
                onOpenReader({
                  title: w.title,
                  source: `Knowledge Edit by ${w.user}`,
                  url: w.url,
                })
              }
              className="flex flex-col justify-between rounded-xl border border-slate-800/80 bg-slate-950/75 p-3 text-left transition hover:border-emerald-400/50"
            >
              <div>
                <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] text-emerald-300">
                  LIVE EDIT
                </span>
                <p className="mt-1.5 truncate text-xs font-bold text-white">
                  {w.title}
                </p>
              </div>
              <span className="mt-2 truncate font-mono text-[9px] text-slate-400">
                Editor: {w.user}
              </span>
            </button>
          ))}
        </div>
      )}

      {tab === "PORTS" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {(data?.maritimePorts ?? []).map((p) => (
            <div
              key={p.port}
              className="rounded-xl border border-slate-800/80 bg-slate-950/75 p-3"
            >
              <div className="flex items-center justify-between font-mono text-[9px]">
                <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-cyan-300">
                  {p.region}
                </span>
                <span className="text-emerald-400">{p.status}</span>
              </div>
              <div className="mt-1.5 text-xs font-bold text-white">{p.port}</div>
              <div className="mt-1 font-mono text-[10px] text-slate-400 tabular-nums">
                {p.vessels} tracked vessels
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
