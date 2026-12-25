"use client";

import React, { useEffect, useState } from "react";
import { Briefcase, Calendar, Play, Radio, Sparkles, Square } from "lucide-react";

interface GenZFeedsData {
  radioStations: Array<{
    id: string;
    name: string;
    url: string;
    tags: string;
    state: string;
    clicks: number;
  }>;
  nextHoliday: { name: string; date: string; daysLeft: number } | null;
  upcomingHolidays: Array<{ name: string; date: string; daysLeft: number }>;
  devtoArticles: Array<{ id: number; title: string; url: string; user: string; tags: string[] }>;
  remoteGigs: Array<{ id: string; position: string; company: string; url: string; tags: string[] }>;
}

export function GenZOpenApisHub() {
  const [data, setData] = useState<GenZFeedsData | null>(null);
  const [playingUrl, setPlayingUrl] = useState<string | null>(null);
  const [playingName, setPlayingName] = useState<string>("");

  useEffect(() => {
    fetch("/api/genz-feeds")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: GenZFeedsData | null) => {
        if (d) setData(d);
      })
      .catch(() => {});
  }, []);

  if (!data) return null;

  return (
    <section className="bento-card rounded-2xl border-cyan-500/30 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-cyan-400" />
          <h3 className="font-mono text-xs font-extrabold uppercase tracking-wider text-cyan-300">
            GEN-Z LIVE PULSE // RADIO BROWSER + HOLIDAYS + REMOTE GIGS
          </h3>
        </div>
        {data.nextHoliday && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-400/40 bg-amber-500/15 px-3 py-1 font-mono text-[10px] font-bold text-amber-200">
            <Calendar className="h-3 w-3" />
            {data.nextHoliday.name}: {data.nextHoliday.daysLeft === 0 ? "TODAY!" : `${data.nextHoliday.daysLeft}d left`} ({data.nextHoliday.date})
          </span>
        )}
      </div>

      {playingUrl && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-mono font-bold text-emerald-300">📻 Playing: {playingName}</span>
            <button
              type="button"
              onClick={() => setPlayingUrl(null)}
              className="inline-flex items-center gap-1 rounded bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200"
            >
              <Square className="h-2.5 w-2.5" /> Stop
            </button>
          </div>
          <audio controls autoPlay src={playingUrl} className="w-full h-8" />
        </div>
      )}

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-3">
        {/* 1. Radio Browser NG */}
        <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3 space-y-2">
          <div className="flex items-center justify-between font-mono text-[11px] font-bold text-emerald-300">
            <span className="flex items-center gap-1.5">
              <Radio className="h-3.5 w-3.5" /> NIGERIAN FM STREAMS ({data.radioStations.length})
            </span>
            <span className="text-[9px] text-slate-400">Radio Browser</span>
          </div>
          <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
            {data.radioStations.map((st) => (
              <div
                key={st.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-white/5 bg-slate-900/70 px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <p className="truncate text-xs font-bold text-white">{st.name}</p>
                  <p className="truncate text-[10px] text-slate-400">
                    {st.state || "NG"} · {st.clicks.toLocaleString()} plays
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setPlayingUrl(st.url);
                    setPlayingName(st.name);
                  }}
                  className="shrink-0 inline-flex items-center gap-1 rounded-md bg-emerald-500/20 border border-emerald-400/40 px-2 py-1 text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                >
                  <Play className="h-2.5 w-2.5" /> Play
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* 2. RemoteOK Tech Gigs */}
        <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3 space-y-2">
          <div className="flex items-center justify-between font-mono text-[11px] font-bold text-fuchsia-300">
            <span className="flex items-center gap-1.5">
              <Briefcase className="h-3.5 w-3.5" /> LIVE REMOTE GIGS
            </span>
            <span className="text-[9px] text-slate-400">RemoteOK</span>
          </div>
          <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
            {data.remoteGigs.map((g) => (
              <a
                key={g.id}
                href={g.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-lg border border-white/5 bg-slate-900/70 px-2.5 py-1.5 hover:border-fuchsia-400/40 transition"
              >
                <p className="truncate text-xs font-bold text-white">{g.position}</p>
                <p className="truncate text-[10px] text-slate-400">
                  {g.company} {g.tags.length > 0 ? `· ${g.tags.join(", ")}` : ""}
                </p>
              </a>
            ))}
          </div>
        </div>

        {/* 3. Dev.to Trending AI & Tech */}
        <div className="rounded-xl border border-white/10 bg-slate-950/70 p-3 space-y-2">
          <div className="flex items-center justify-between font-mono text-[11px] font-bold text-cyan-300">
            <span className="flex items-center gap-1.5">
              <Sparkles className="h-3.5 w-3.5" /> TRENDING DEV &amp; AI
            </span>
            <span className="text-[9px] text-slate-400">Dev.to</span>
          </div>
          <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
            {data.devtoArticles.map((a) => (
              <a
                key={a.id}
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
                className="block rounded-lg border border-white/5 bg-slate-900/70 px-2.5 py-1.5 hover:border-cyan-400/40 transition"
              >
                <p className="line-clamp-2 text-xs font-bold text-white">{a.title}</p>
                <p className="truncate text-[10px] text-slate-400 mt-0.5">
                  by {a.user} {a.tags.length > 0 ? `· #${a.tags.slice(0, 2).join(" #")}` : ""}
                </p>
              </a>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
