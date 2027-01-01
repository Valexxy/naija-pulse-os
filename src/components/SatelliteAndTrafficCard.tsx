"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Car, ChevronDown, ChevronUp, Satellite } from "lucide-react";

interface SatelliteData {
  satellite: {
    provider: string;
    cloudCoverPct: number | null;
    directRadiationWm2: number | null;
    precipitationMm: number;
    regionalEvents: Array<{ title: string; category: string; distKm: number; date: string }>;
  };
  traffic: {
    level: string;
    color: string;
    summary: string;
    corridors: string[];
    signalCount: number;
  };
  troubledAlerts: Array<{ title: string; source: string; link: string; kind: "traffic" | "trouble"; pubDate?: string }>;
}

export function SatelliteAndTrafficCard({
  lat,
  lng,
  state,
  town,
}: {
  lat: number;
  lng: number;
  state: string;
  town: string;
}) {
  const [open, setOpen] = useState(false);
  const [alertsExpanded, setAlertsExpanded] = useState(false);
  const [data, setData] = useState<SatelliteData | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch(
      `/api/satellite-intel?lat=${lat}&lng=${lng}&state=${encodeURIComponent(state)}&town=${encodeURIComponent(town)}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!cancelled && d?.ok) setData(d);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [lat, lng, state, town]);

  if (!data) return null;

  return (
    <div className="ios-squircle border border-cyan-500/25 bg-slate-950/75 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Satellite className="h-4 w-4 text-cyan-300 shrink-0" />
          <div className="min-w-0">
            <div className="font-mono text-[10px] font-bold uppercase text-cyan-300">
              SATELLITE, TRAFFIC JAM &amp; TROUBLED AREAS
            </div>
            <div className="font-sans text-[11px] text-slate-300 truncate">
              Traffic: <strong className={data.traffic.color === "amber" ? "text-amber-300" : "text-emerald-300"}>{data.traffic.level}</strong>
              {data.satellite.cloudCoverPct != null ? ` · Cloud ${data.satellite.cloudCoverPct}%` : ""}
              {data.troubledAlerts.length > 0 ? ` · ${data.troubledAlerts.length} road/area alerts` : ""}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25 transition"
        >
          <span>{open ? "Hide" : "Live Feed"}</span>
          {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      </div>

      {open && (
        <div className="space-y-2.5 border-t border-white/10 pt-2.5">
          {/* Live Traffic Corridor */}
          <div className="rounded-xl border border-white/10 bg-white/[0.03] p-2.5 space-y-1">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-emerald-300">
              <Car className="h-3.5 w-3.5" />
              <span>TRAFFIC RADAR ({data.traffic.level})</span>
            </div>
            <p className="font-sans text-[11px] text-slate-200">{data.traffic.summary}</p>
            {data.traffic.corridors.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {data.traffic.corridors.map((road) => (
                  <span key={road} className="rounded-md border border-white/10 bg-black/40 px-2 py-0.5 font-mono text-[9px] text-slate-300">
                    {road}
                  </span>
                ))}
              </div>
            )}
          </div>

          {/* NASA EONET + Copernicus Satellite */}
          <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-2.5 space-y-1">
            <div className="font-mono text-[10px] font-bold text-cyan-300">
              🛰️ {data.satellite.provider}
            </div>
            <p className="font-mono text-[10px] text-slate-300">
              Cloud Cover: {data.satellite.cloudCoverPct ?? "--"}% · Direct Solar: {data.satellite.directRadiationWm2 ?? "--"} W/m² · Rain: {data.satellite.precipitationMm} mm
            </p>
            {data.satellite.regionalEvents.length > 0 ? (
              <ul className="space-y-1 pt-1 font-sans text-[11px] text-amber-200">
                {data.satellite.regionalEvents.map((ev, i) => (
                  <li key={i}>
                    • {ev.title} ({ev.category} · {ev.distKm} km away · {ev.date})
                  </li>
                ))}
              </ul>
            ) : (
              <p className="font-mono text-[10px] text-emerald-300">
                ✓ No active NASA EONET wildfire/flood anomalies detected near {town}.
              </p>
            )}
          </div>

          {/* Troubled Areas & Roadblock Alerts (1 shown by default, rest collapsible) */}
          {data.troubledAlerts.length > 0 && (
            <div className="rounded-xl border border-rose-500/25 bg-rose-500/10 p-2.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-rose-300">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  <span>ROADBLOCK, FLOOD &amp; TROUBLED-AREA ALERTS ({data.troubledAlerts.length})</span>
                </div>
                {data.troubledAlerts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => setAlertsExpanded((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/15 px-2 py-0.5 font-mono text-[9px] font-bold text-rose-200 hover:bg-rose-500/25 transition"
                  >
                    <span>
                      {alertsExpanded ? "Collapse" : `+${data.troubledAlerts.length - 1} more`}
                    </span>
                    {alertsExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                  </button>
                )}
              </div>
              <ul className="space-y-1">
                {(alertsExpanded ? data.troubledAlerts : data.troubledAlerts.slice(0, 1)).map((a, idx) => (
                  <li key={idx} className="font-sans text-[11px] text-slate-200">
                    <a href={a.link} target="_blank" rel="noopener noreferrer" className="hover:text-cyan-200 underline-offset-2 hover:underline">
                      {a.kind === "traffic" ? "🚦" : "⚠️"} {a.title}
                    </a>{" "}
                    <span className="font-mono text-[9px] text-slate-400">
                      ({a.source}{a.pubDate ? ` · ${a.pubDate}` : ""})
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
