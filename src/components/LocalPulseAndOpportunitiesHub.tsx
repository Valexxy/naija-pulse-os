"use client";

import { useEffect, useState } from "react";
import { ReaderTarget } from "./InAppReaderModal";

interface OppItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
}

export function LocalPulseAndOpportunitiesHub({
  state,
  city,
  onOpenReader,
}: {
  state: string;
  city: string;
  onOpenReader: (target: ReaderTarget) => void;
}) {
  const [opps, setOpps] = useState<OppItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [xpEarned, setXpEarned] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/opportunities?state=${encodeURIComponent(state)}&city=${encodeURIComponent(city)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.items) setOpps(d.items);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [state, city]);

  const handleVote = (key: string, val: string) => {
    setVotes((prev) => ({ ...prev, [key]: val }));
    setXpEarned((x) => x + 15);
  };

  return (
    <section id="sec-opportunities" className="bento-card rounded-2xl border-cyan-500/30 p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-extrabold tracking-widest text-cyan-300 uppercase">
            💼 OPPORTUNITY PULSE &amp; 1-TAP GROUND TRUTH · {city.toUpperCase()}
          </h2>
          <p className="text-[11px] text-slate-400">
            Verify NEPA/Light, Road &amp; Fuel around {city} (+15 XP) + live Nigerian jobs, NYSC &amp; grants
          </p>
        </div>
        {xpEarned > 0 && (
          <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold text-emerald-300">
            +{xpEarned} XP VERIFIED
          </span>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
        {[
          { key: "nepa", label: "⚡ NEPA / Light On?", yes: "LIGHT ON", no: "NO LIGHT" },
          { key: "road", label: "🛣️ Roads Clear?", yes: "CLEAR", no: "TRAFFIC" },
          { key: "fuel", label: "⛽ Fuel Available?", yes: "AVAILABLE", no: "SCARCE" },
        ].map((q) => (
          <div key={q.key} className="rounded-xl border border-slate-700/60 bg-slate-900/70 p-3 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-white">{q.label}</span>
            <div className="flex gap-1">
              {[q.yes, q.no].map((opt) => (
                <button
                  key={opt}
                  onClick={() => handleVote(q.key, opt)}
                  className={`px-2 py-1 rounded text-[9px] font-bold transition ${
                    votes[q.key] === opt
                      ? "bg-cyan-500/30 text-cyan-200 border border-cyan-400/60"
                      : "bg-slate-800 text-slate-300 hover:bg-slate-700"
                  }`}
                >
                  {opt}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      {loading ? (
        <div className="text-xs text-slate-400 py-2 text-center">Loading opportunities for {city}...</div>
      ) : opps.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {opps.slice(0, 4).map((o, i) => (
            <button
              key={i}
              type="button"
              onClick={() => onOpenReader({ title: o.title, source: o.source, url: o.link })}
              className="rounded-xl border border-slate-700/60 bg-slate-900/70 p-3 text-left hover:border-cyan-400/50 transition flex flex-col justify-between gap-1.5"
            >
              <div className="text-xs font-bold text-white line-clamp-2">{o.title}</div>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span className="text-cyan-300 font-semibold">{o.source}</span>
                <span className="text-cyan-300 font-mono">READ IN-APP</span>
              </div>
            </button>
          ))}
        </div>
      ) : null}
    </section>
  );
}
