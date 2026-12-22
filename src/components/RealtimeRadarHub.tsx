"use client";

import { useEffect, useState } from "react";
import { ReaderTarget } from "./InAppReaderModal";

interface RadarData {
  city: string;
  state: string;
  floodDischarge: number | null;
  floodStatus: string;
  quakes: Array<{ id: string; title: string; mag: number; url: string }>;
  wikiLocal: Array<{ title: string; distKm: number; url: string }>;
  aircraft: Array<{ callsign: string; country: string; altM: number | null; speedKmh: number | null }>;
  isolineReady: boolean;
  openWeather: { tempC: number; humidity: number; desc: string } | null;
}

interface OppItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
}

export function RealtimeRadarHub({
  lat,
  lng,
  city,
  state,
  onOpenReader,
}: {
  lat: number;
  lng: number;
  city: string;
  state: string;
  onOpenReader: (target: ReaderTarget) => void;
}) {
  const [data, setData] = useState<RadarData | null>(null);
  const [opps, setOpps] = useState<OppItem[]>([]);
  const [tab, setTab] = useState<"wiki" | "sky" | "earth" | "opps">("earth");
  const [votes, setVotes] = useState<Record<string, string>>({});
  const [xpEarned, setXpEarned] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(
      `/api/realtime-radar?lat=${lat}&lng=${lng}&city=${encodeURIComponent(city)}&state=${encodeURIComponent(state)}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setData(d);
      })
      .catch(() => {});

    fetch(`/api/opportunities?state=${encodeURIComponent(state)}&city=${encodeURIComponent(city)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.items) setOpps(d.items);
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [lat, lng, city, state]);

  const handleVote = (key: string, val: string) => {
    setVotes((prev) => ({ ...prev, [key]: val }));
    setXpEarned((x) => x + 15);
  };

  return (
    <section id="sec-radar" className="bento-card rounded-2xl border-sky-500/30 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-extrabold tracking-widest text-sky-300 uppercase">
            🛰️ LOCAL RADAR, GROUND TRUTH &amp; OPPORTUNITIES · {city.toUpperCase()}, {state.toUpperCase()}
          </h2>
          <p className="text-[11px] text-slate-400">
            1-Tap Ground Truth, {city} Sky Radar, River Flood &amp; Seismic, Local Wiki &amp; Opportunities
            {data?.openWeather ? ` · 🌡️ ${data.openWeather.tempC}°C (${data.openWeather.desc})` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {xpEarned > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-[10px] font-bold text-emerald-300">
              +{xpEarned} XP
            </span>
          )}
          {[
            { id: "wiki", label: `📍 ${city.toUpperCase()} WIKI (${data?.wikiLocal.length ?? 0})` },
            { id: "sky", label: `✈️ SKY OVER ${city.toUpperCase()} (${data?.aircraft.length ?? 0})` },
            { id: "earth", label: "🌊 FLOOD & QUAKE" },
            { id: "opps", label: `💼 OPPORTUNITIES (${opps.length})` },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition ${
                tab === t.id
                  ? "bg-sky-500/25 text-sky-200 border border-sky-400/50"
                  : "bg-slate-900/70 text-slate-400 border border-slate-700/60"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {!data ? (
        <div className="text-xs text-slate-400 py-3 text-center">Syncing local radar for {city}...</div>
      ) : tab === "wiki" ? (
        data.wikiLocal.length === 0 ? (
          <div className="text-xs text-slate-400 py-3 text-center">
            No local Wikipedia landmarks indexed within 15 km of {city}.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
            {data.wikiLocal.map((w) => (
              <button
                key={w.title}
                type="button"
                onClick={() => onOpenReader({ title: w.title, source: `${city} Local Wiki`, url: w.url })}
                className="rounded-xl border border-slate-700/60 bg-slate-900/70 p-2.5 text-left hover:border-sky-400/50 transition"
              >
                <div className="text-xs font-bold text-white truncate">{w.title}</div>
                <div className="text-[10px] font-mono text-sky-300 mt-0.5">
                  {w.distKm} km away · READ IN-APP
                </div>
              </button>
            ))}
          </div>
        )
      ) : tab === "sky" ? (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center">
          <div className="md:col-span-5 flex flex-col items-center justify-center rounded-xl border border-cyan-500/30 bg-slate-950/80 p-3">
            <svg viewBox="0 0 200 200" className="w-40 h-40">
              <circle cx="100" cy="100" r="88" fill="none" stroke="rgba(56,189,248,0.25)" strokeWidth="1" />
              <circle cx="100" cy="100" r="58" fill="none" stroke="rgba(56,189,248,0.2)" strokeWidth="1" />
              <circle cx="100" cy="100" r="28" fill="none" stroke="rgba(56,189,248,0.2)" strokeWidth="1" />
              <line x1="10" y1="100" x2="190" y2="100" stroke="rgba(56,189,248,0.15)" strokeWidth="1" />
              <line x1="100" y1="10" x2="100" y2="190" stroke="rgba(56,189,248,0.15)" strokeWidth="1" />
              <circle cx="100" cy="100" r="4" fill="#10b981" />
              <text x="100" y="114" textAnchor="middle" fill="#6ee7b7" fontSize="8" fontFamily="monospace">
                {city.toUpperCase()}
              </text>
              {data.aircraft.map((a, i) => {
                const angle = i * 1.45 + 0.5;
                const dist = 30 + ((i * 17) % 52);
                const x = 100 + Math.cos(angle) * dist;
                const y = 100 + Math.sin(angle) * dist;
                return (
                  <g key={i}>
                    <circle cx={x} cy={y} r="4" fill="#38bdf8" />
                    <text x={x} y={y - 7} textAnchor="middle" fill="#e0f2fe" fontSize="7" fontFamily="monospace">
                      {a.callsign}
                    </text>
                  </g>
                );
              })}
            </svg>
            <div className="text-[10px] font-mono text-cyan-300 mt-1">
              SKY OVER {city.toUpperCase()} · {data.aircraft.length} TRACKED
            </div>
          </div>
          <div className="md:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-2">
            {data.aircraft.length === 0 ? (
              <div className="col-span-2 text-xs text-slate-400 py-4 text-center">
                No active transponders in the {city} sector right now.
              </div>
            ) : (
              data.aircraft.map((a, i) => (
                <div key={i} className="rounded-xl border border-slate-700/60 bg-slate-900/70 p-2.5">
                  <div className="text-xs font-bold text-white">✈️ {a.callsign || "AIRCRAFT"}</div>
                  <div className="text-[10px] font-mono text-cyan-300">
                    {a.country} {a.altM ? `· ${a.altM}m` : ""} {a.speedKmh ? `· ${a.speedKmh} km/h` : ""}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      ) : tab === "earth" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          <div className="rounded-xl border border-emerald-500/30 bg-slate-900/70 p-3">
            <div className="text-[10px] font-bold text-emerald-300">
              🌊 FLOOD RISK FOR {city.toUpperCase()} ({state.toUpperCase()})
            </div>
            <div className="text-sm font-mono font-bold text-white mt-1">{data.floodStatus}</div>
            <div className="text-[10px] text-slate-400 mt-0.5">
              River Discharge: {data.floodDischarge !== null ? `${data.floodDischarge} m³/s` : "--"} · 15-Min Drive:{" "}
              {data.isolineReady ? "ACTIVE" : "Standard"}
            </div>
          </div>
          {data.quakes.length === 0 ? (
            <div className="rounded-xl border border-slate-700/60 bg-slate-900/70 p-3 sm:col-span-2">
              <div className="text-[10px] font-bold text-emerald-300">🌍 SEISMIC STATUS ({city.toUpperCase()})</div>
              <div className="text-xs font-bold text-white mt-1">
                No earthquakes (M2.5+) detected within 1,500 km of {city} in the last 24h.
              </div>
            </div>
          ) : (
            data.quakes.slice(0, 2).map((q) => (
              <button
                key={q.id}
                type="button"
                onClick={() => q.url && onOpenReader({ title: q.title, source: "USGS Seismic", url: q.url })}
                className="rounded-xl border border-slate-700/60 bg-slate-900/70 p-3 text-left hover:border-amber-400/50"
              >
                <div className="text-[10px] font-bold text-amber-300">🌍 SEISMIC WITHIN 1,500KM · M{q.mag}</div>
                <div className="text-xs font-bold text-white line-clamp-1 mt-0.5">{q.title}</div>
              </button>
            ))
          )}
        </div>
      ) : opps.length === 0 ? (
        <div className="text-xs text-slate-400 py-3 text-center">No live opportunities found for {city} right now.</div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2">
          {opps.slice(0, 4).map((o, i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-700/60 bg-slate-900/70 p-3 text-left hover:border-cyan-400/50 transition flex flex-col justify-between gap-2"
            >
              <button
                type="button"
                onClick={() => onOpenReader({ title: o.title, source: o.source, url: o.link })}
                className="text-left text-xs font-bold text-white line-clamp-2 hover:text-cyan-200"
              >
                {o.title}
              </button>
              <div className="flex items-center justify-between text-[10px] text-slate-400">
                <span className="text-cyan-300 font-semibold truncate">{o.source}</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const start = new Date(Date.now() + 86_400_000)
                        .toISOString()
                        .replace(/[-:]/g, "")
                        .replace(/\.\d+Z$/, "Z");
                      const ics = [
                        "BEGIN:VCALENDAR",
                        "VERSION:2.0",
                        "PRODID:-//NaijaPulseOS//EN",
                        "BEGIN:VEVENT",
                        `DTSTART:${start}`,
                        `SUMMARY:${o.title.replace(/[\r\n,;]/g, " ")}`,
                        `DESCRIPTION:${o.source} — ${o.link}`,
                        `URL:${o.link}`,
                        "END:VEVENT",
                        "END:VCALENDAR",
                      ].join("\r\n");
                      const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
                      const a = document.createElement("a");
                      a.href = URL.createObjectURL(blob);
                      a.download = "naija-pulse-opportunity.ics";
                      a.click();
                    }}
                    className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[8px] font-bold text-emerald-300 hover:bg-emerald-500/30"
                    title="Save reminder to Calendar (.ics)"
                  >
                    📅 SAVE
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenReader({ title: o.title, source: o.source, url: o.link })}
                    className="text-cyan-300 font-mono text-[9px] hover:underline"
                  >
                    READ
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
