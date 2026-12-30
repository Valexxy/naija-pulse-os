"use client";

import Link from "next/link";
import NumberFlow from "@number-flow/react";
import { Building2, Globe2, Satellite, ShieldCheck, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useGeo } from "@/contexts";
import type { ReaderTarget } from "./InAppReaderModal";

interface InstitutionalData {
  reliefReports: Array<{ title: string; url: string; source: string; date: string }>;
  ngoJobs: Array<{ title: string; url: string; org: string }>;
  worldBank: { gdpGrowthPct: number | null; gdpYear: string; inflationPct: number | null; inflationYear: string };
  nasaPower: { solarKwhM2Day: number | null; tempC: number | null; rainMmDay: number | null };
}

export function PartnerImpactStrip({
  onOpenReader,
}: {
  onOpenReader?: (target: ReaderTarget) => void;
}) {
  const { locationIntel } = useGeo();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<InstitutionalData | null>(null);

  useEffect(() => {
    const lat = locationIntel?.lat ?? 6.5244;
    const lng = locationIntel?.lng ?? 3.3792;
    const st = locationIntel?.state || "Nigeria";
    fetch(`/api/institutional-intel?lat=${lat}&lng=${lng}&state=${encodeURIComponent(st)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => {
        if (j) setData(j);
      })
      .catch(() => {});
  }, [locationIntel?.lat, locationIntel?.lng, locationIntel?.state]);

  return (
    <section className="bento-card rounded-2xl border border-emerald-500/25 bg-gradient-to-r from-slate-950/90 via-emerald-950/20 to-slate-950/90 px-4 py-3 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-4 font-mono text-xs">
          <div className="flex items-center gap-1.5 text-emerald-300 font-bold">
            <Globe2 className="h-4 w-4" />
            <span><NumberFlow value={37} /> States + FCT</span>
          </div>
          <div className="flex items-center gap-1.5 text-cyan-300 font-bold">
            <Building2 className="h-4 w-4" />
            <span><NumberFlow value={774} /> LGAs Indexed</span>
          </div>
          <div className="flex items-center gap-1.5 text-amber-300 font-bold">
            <Users className="h-4 w-4" />
            <span>5 Local Languages</span>
          </div>
          <div className="flex items-center gap-1.5 text-rose-300 font-bold">
            <ShieldCheck className="h-4 w-4" />
            <span>24/7 SOS 112/122</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 font-mono text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 transition"
          >
            <Satellite className="h-3.5 w-3.5" />
            <span>{open ? "Hide UN · World Bank · NASA ▲" : "UN · World Bank · NASA Live ▼"}</span>
          </button>
          <Link
            href="/partners"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 font-mono text-xs font-bold text-emerald-100 hover:bg-emerald-500/30 transition"
          >
            🏛️ Gov, NGO &amp; Sponsor Portal →
          </Link>
        </div>
      </div>

      {open && data && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-white/10">
          {/* World Bank + NASA POWER */}
          <div className="ios-squircle border border-white/10 bg-black/40 p-3 space-y-2">
            <div className="font-mono text-xs font-bold text-amber-300">
              🌍 World Bank (Nigeria) &amp; 🛰️ NASA POWER
            </div>
            <div className="grid grid-cols-2 gap-2 font-mono text-xs">
              <div className="rounded-lg bg-slate-900/80 p-2">
                <div className="text-[10px] text-slate-400">GDP GROWTH ({data.worldBank.gdpYear || "WB"})</div>
                <div className="font-bold text-emerald-300">{data.worldBank.gdpGrowthPct ?? "--"}%</div>
              </div>
              <div className="rounded-lg bg-slate-900/80 p-2">
                <div className="text-[10px] text-slate-400">INFLATION ({data.worldBank.inflationYear || "WB"})</div>
                <div className="font-bold text-amber-300">{data.worldBank.inflationPct ?? "--"}%</div>
              </div>
              <div className="rounded-lg bg-slate-900/80 p-2">
                <div className="text-[10px] text-slate-400">NASA SOLAR</div>
                <div className="font-bold text-cyan-300">{data.nasaPower.solarKwhM2Day ?? "--"} kWh/m²</div>
              </div>
              <div className="rounded-lg bg-slate-900/80 p-2">
                <div className="text-[10px] text-slate-400">NASA RAIN</div>
                <div className="font-bold text-sky-300">{data.nasaPower.rainMmDay ?? "--"} mm/d</div>
              </div>
            </div>
          </div>

          {/* ReliefWeb Nigeria Reports */}
          <div className="ios-squircle border border-white/10 bg-black/40 p-3 space-y-1.5">
            <div className="font-mono text-xs font-bold text-cyan-300">
              🇺🇳 UN ReliefWeb Nigeria Briefings
            </div>
            {data.reliefReports.slice(0, 3).map((r, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onOpenReader?.({ title: r.title, source: r.source, url: r.url })}
                className="block w-full text-left rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 font-sans text-xs text-slate-100 hover:border-cyan-400/40"
              >
                {r.title} <span className="text-cyan-300 font-mono">({r.source})</span>
              </button>
            ))}
          </div>

          {/* ReliefWeb Nigeria NGO Jobs */}
          <div className="ios-squircle border border-white/10 bg-black/40 p-3 space-y-1.5">
            <div className="font-mono text-xs font-bold text-emerald-300">
              💼 Live UN / NGO Jobs in Nigeria
            </div>
            {data.ngoJobs.slice(0, 3).map((j, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onOpenReader?.({ title: j.title, source: j.org, url: j.url })}
                className="block w-full text-left rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 font-sans text-xs text-slate-100 hover:border-emerald-400/40"
              >
                {j.title} <span className="text-emerald-300 font-mono">({j.org})</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
