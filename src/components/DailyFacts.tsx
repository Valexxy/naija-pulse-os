"use client";

import { useEffect, useState } from "react";
import { useGeo } from "@/contexts";
import { MapPin, Sparkles } from "lucide-react";

interface StateZone {
  zone: string;
  title: string;
  detail: string;
}

interface DailyFact {
  id: string;
  title: string;
  description: string;
  location: string;
  state: string;
  zones?: StateZone[];
  category: "history" | "geography" | "culture" | "achievement";
  imageUrl: string;
  lastUpdated: string;
}

export function DailyFacts({ onRefresh }: { onRefresh?: () => void } = {}) {
  const { locationIntel } = useGeo();
  const [fact, setFact] = useState<DailyFact | null>(null);
  const [activeZoneIdx, setActiveZoneIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  const fetchFact = async () => {
    if (!locationIntel?.state) return;
    setLoading(true);
    try {
      const st = encodeURIComponent(locationIntel.state);
      const tw = encodeURIComponent(locationIntel.town || locationIntel.city || locationIntel.state);
      const res = await fetch(`/api/wisdom-gist?state=${st}&town=${tw}&mode=fact&slot=${Date.now()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.fact) {
          setFact(data.fact);
          setActiveZoneIdx(0);
          onRefresh?.();
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!locationIntel?.state) return;
    fetchFact();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationIntel?.state, locationIntel?.town, locationIntel?.city]);

  const zones = fact?.zones && fact.zones.length > 0
    ? fact.zones
    : fact
      ? [{ zone: fact.location, title: fact.title, detail: fact.description }]
      : [];

  useEffect(() => {
    if (zones.length <= 1) return;
    const id = setInterval(() => {
      setActiveZoneIdx((i) => (i + 1) % zones.length);
    }, 15000);
    return () => clearInterval(id);
  }, [zones.length]);

  if (loading && !fact) {
    return (
      <section className="bento-card rounded-2xl border-cyan-500/30 p-6 text-center">
        <MapPin className="mx-auto mb-2 h-7 w-7 animate-pulse text-cyan-400" />
        <p className="font-mono text-[10px] text-slate-400">Loading state spotlight...</p>
      </section>
    );
  }

  const activeZone = zones[activeZoneIdx % Math.max(1, zones.length)];

  return (
    <section className="bento-card overflow-hidden rounded-2xl border-cyan-500/30">
      {/* Header matching Prominent Places */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-cyan-400" />
          <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-cyan-300">
            {fact?.state?.toUpperCase() || "STATE"} STATE SPOTLIGHT
          </h3>
        </div>
        <span className="font-mono text-[9px] text-slate-400">
          {zones.length} zones · 15s rotate
        </span>
      </div>

      {/* Hero Banner matching Prominent Places */}
      {fact && activeZone && (
        <div>
          <div className="relative h-44 overflow-hidden bg-slate-900">
            <img
              src={fact.imageUrl || "/icon.svg"}
              onError={(e) => {
                (e.currentTarget as HTMLImageElement).src = "/icon.svg";
              }}
              alt={`${fact.state} - ${activeZone.zone}`}
              className="h-full w-full object-cover transition-all duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/45 to-transparent" />
            <div className="absolute bottom-3 left-4 right-4">
              <div className="mb-1 flex items-center gap-2">
                <span className="rounded bg-cyan-500/25 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-cyan-200">
                  📍 {activeZone.zone}
                </span>
                <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[9px] font-bold uppercase text-emerald-200">
                  {fact.state}
                </span>
              </div>
              <h4 className="font-mono text-base font-extrabold text-white">
                {activeZone.title}
              </h4>
            </div>
          </div>

          <div className="space-y-3 p-4">
            <div className="rounded-xl border border-cyan-500/20 bg-slate-950/70 p-3">
              <div className="mb-1 font-mono text-[9px] font-bold uppercase text-cyan-300">
                ✦ WHY {activeZone.zone.toUpperCase()} MATTERS IN {fact.state.toUpperCase()}
              </div>
              <p className="text-xs leading-relaxed text-slate-200">
                {activeZone.detail}
              </p>
            </div>

            {/* Interactive Zone Pills across the State */}
            {zones.length > 1 && (
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {zones.map((z, idx) => (
                  <button
                    key={z.zone}
                    type="button"
                    onClick={() => setActiveZoneIdx(idx)}
                    className={`rounded-lg border px-2.5 py-2 text-left transition ${
                      idx === activeZoneIdx
                        ? "border-cyan-400/60 bg-cyan-500/15 text-white"
                        : "border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-600"
                    }`}
                  >
                    <div className="truncate font-mono text-[9px] font-bold text-cyan-300">
                      {z.zone}
                    </div>
                    <div className="truncate text-[8px] text-slate-400">
                      {z.title}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
