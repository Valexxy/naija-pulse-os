"use client";

import { useEffect, useState } from "react";
import { useGeo } from "@/contexts";
import { Sparkles, BookOpen, Quote, RefreshCw } from "lucide-react";

interface WisdomEntry {
  label: string;
  text: string;
  english: string;
  pidgin: string;
}

interface WisdomResponse {
  language: string;
  town: string;
  state: string;
  sections: {
    proverb: WisdomEntry;
    wiseWords: WisdomEntry;
    quoteOfDay: WisdomEntry;
  };
}

export function ProverbRefresh({ onRefresh }: { onRefresh?: () => void } = {}) {
  const { locationIntel } = useGeo();
  const [data, setData] = useState<WisdomResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchWisdom = async () => {
    if (!locationIntel?.state) return;
    setLoading(true);
    try {
      const st = encodeURIComponent(locationIntel.state);
      const tw = encodeURIComponent(locationIntel.town || locationIntel.city || locationIntel.state);
      const res = await fetch(`/api/wisdom-gist?state=${st}&town=${tw}&slot=${Date.now()}`);
      if (res.ok) {
        const json = (await res.json()) as WisdomResponse;
        setData(json);
        onRefresh?.();
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!locationIntel?.state) return;
    fetchWisdom();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationIntel?.state, locationIntel?.town, locationIntel?.city]);

  const cards = data
    ? [
        { key: "proverb", icon: <BookOpen className="h-3.5 w-3.5 text-emerald-300" />, accent: "border-emerald-500/30 bg-emerald-500/5", item: data.sections.proverb },
        { key: "wiseWords", icon: <Sparkles className="h-3.5 w-3.5 text-amber-300" />, accent: "border-amber-500/30 bg-amber-500/5", item: data.sections.wiseWords },
        { key: "quoteOfDay", icon: <Quote className="h-3.5 w-3.5 text-violet-300" />, accent: "border-violet-500/30 bg-violet-500/5", item: data.sections.quoteOfDay },
      ]
    : [];

  return (
    <section className="bento-card rounded-2xl border-emerald-500/30 p-4">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-emerald-300">
          <Sparkles className="h-4 w-4 text-amber-400" />
          <span>{data ? `${data.language.toUpperCase()} · ${data.town.toUpperCase()}` : "LOCAL WISDOM"}</span>
        </div>
        <button
          type="button"
          onClick={fetchWisdom}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-[9px] font-bold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          NEW DROP
        </button>
      </div>

      {loading && !data ? (
        <p className="font-mono text-[10px] text-slate-400 animate-pulse">Loading local wisdom...</p>
      ) : (
        <div className="space-y-2.5">
          {cards.map(({ key, icon, accent, item }) => (
            <div key={key} className={`rounded-xl border p-3 ${accent}`}>
              <div className="mb-1 flex items-center gap-1.5 font-mono text-[9px] font-bold uppercase text-slate-300">
                {icon}
                <span>{item.label}</span>
              </div>
              <p className="text-xs font-bold leading-snug text-white">{item.text}</p>
              <div className="mt-2 grid grid-cols-1 gap-1 border-t border-white/10 pt-1.5 text-[10px] sm:grid-cols-2">
                <p className="text-slate-300">
                  <span className="font-mono text-[8px] font-bold text-cyan-300">EN: </span>
                  {item.english}
                </p>
                <p className="text-amber-200/90">
                  <span className="font-mono text-[8px] font-bold text-amber-300">PIDGIN: </span>
                  {item.pidgin}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
