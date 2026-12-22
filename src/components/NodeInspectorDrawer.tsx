"use client";

import { AnimatePresence, motion } from "motion/react";
import { MapPin, Plane, Sun, Thermometer, Wind, X } from "lucide-react";
import { CityTelemetry, FlightState, LangMode } from "@/lib/types";

interface NodeInspectorDrawerProps {
  selectedCity: CityTelemetry | null;
  selectedFlight: FlightState | null;
  lang: LangMode;
  onClose: () => void;
}

export function NodeInspectorDrawer({
  selectedCity,
  selectedFlight,
  lang,
  onClose,
}: NodeInspectorDrawerProps) {
  const open = Boolean(selectedCity || selectedFlight);

  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs"
          />
          <motion.aside
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}
            className="fixed right-0 top-0 bottom-0 z-50 w-full max-w-md overflow-y-auto border-l border-cyan-500/35 bg-[#060b18]/90 p-5 shadow-[0_0_40px_rgba(6,182,212,0.25)] backdrop-blur-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <span className="font-mono text-xs font-semibold tracking-widest text-cyan-400 uppercase">
                NODE INSPECTOR // LIVE TELEMETRY
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {selectedCity && (
              <div className="mt-5 space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <div className="flex items-center gap-2">
                      <MapPin className="h-4 w-4 text-emerald-400" />
                      <h3 className="text-xl font-bold text-white">
                        {selectedCity.name}
                      </h3>
                    </div>
                    <span className="mt-1 inline-block rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                      {selectedCity.tag}
                    </span>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                      {selectedCity.pulseScore}
                    </div>
                    <div className="font-mono text-[9px] text-slate-400">
                      PULSE SCORE
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-3.5">
                  <div className="font-mono text-[10px] text-slate-400 uppercase">
                    {lang === "PIDGIN" ? "STREET & TECH VIBE" : "CITY INTELLIGENCE"}
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                    {lang === "PIDGIN"
                      ? selectedCity.vibePidgin
                      : selectedCity.vibeEn}
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2.5">
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                    <Thermometer className="h-4 w-4 text-amber-400" />
                    <div className="mt-2 font-mono text-lg font-bold text-white tabular-nums">
                      {selectedCity.temperatureC ?? "--"}°C
                    </div>
                    <div className="font-mono text-[9px] text-slate-400">
                      {selectedCity.weatherLabel ?? "TEMP"}
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                    <Sun className="h-4 w-4 text-yellow-400" />
                    <div className="mt-2 font-mono text-lg font-bold text-white tabular-nums">
                      {selectedCity.solarWm2 ?? "--"}
                    </div>
                    <div className="font-mono text-[9px] text-slate-400">
                      W/m² SOLAR
                    </div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950 p-3">
                    <Wind className="h-4 w-4 text-cyan-400" />
                    <div className="mt-2 font-mono text-lg font-bold text-white tabular-nums">
                      {selectedCity.windKmh ?? "--"}
                    </div>
                    <div className="font-mono text-[9px] text-slate-400">
                      KM/H WIND
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-3 font-mono text-[11px] text-cyan-200">
                  Coordinates: {selectedCity.lat.toFixed(4)}°N,{" "}
                  {selectedCity.lng.toFixed(4)}°E · Solar Grid:{" "}
                  <span className="font-bold text-emerald-300">
                    {selectedCity.solarGrade ?? "SYNCED"}
                  </span>{" "}
                  ({selectedCity.isLiveWeather ? "Open-Meteo Live" : "Cached"})
                </div>
              </div>
            )}

            {selectedFlight && (() => {
              const altFt = Math.round(selectedFlight.altitudeM * 3.28084);
              const flightLevel = `FL${Math.round(altFt / 100)}`;
              const kts = Math.round(selectedFlight.velocityKmh * 0.539957);
              const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
              const compass = dirs[Math.round((((selectedFlight.heading % 360) + 360) % 360) / 45) % 8];
              const airports = [
                { code: "LOS (Lagos)", lat: 6.5774, lng: 3.3212 },
                { code: "ABV (Abuja)", lat: 9.0068, lng: 7.2632 },
                { code: "PHC (Port Harcourt)", lat: 5.0155, lng: 6.9496 },
                { code: "ABB (Asaba/Onitsha)", lat: 6.2033, lng: 6.6589 },
                { code: "ENU (Enugu)", lat: 6.4743, lng: 7.5619 },
                { code: "QOW (Owerri)", lat: 5.4271, lng: 7.206 },
                { code: "KAN (Kano)", lat: 12.0476, lng: 8.5246 },
              ];
              const nearestAirport = airports.reduce((best, a) => {
                const d = Math.hypot(a.lat - selectedFlight.lat, a.lng - selectedFlight.lng);
                return d < best.d ? { code: a.code, d } : best;
              }, { code: "Nigeria FIR", d: Infinity });
              const approxKm = Math.round(nearestAirport.d * 111);

              return (
              <div className="mt-5 space-y-4">
                <div className="flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="rounded-xl border border-amber-400/50 bg-amber-400/15 p-2.5 shadow-[0_0_16px_rgba(251,191,36,0.3)]">
                      <Plane className="h-5 w-5 text-amber-300" />
                    </div>
                    <div>
                      <h3 className="font-mono text-xl font-bold text-white">
                        {selectedFlight.callsign}
                      </h3>
                      <p className="font-mono text-xs text-cyan-300">
                        {selectedFlight.originCountry} · ICAO {selectedFlight.icao24.toUpperCase()}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                    AIRBORNE · LIVE
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-cyan-500/25 bg-white/5 p-3 backdrop-blur-md">
                    <div className="font-mono text-[10px] text-slate-400">ALTITUDE</div>
                    <div className="mt-1 font-mono text-xl font-bold text-sky-300 tabular-nums">
                      {selectedFlight.altitudeM.toLocaleString()} m
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {altFt.toLocaleString()} ft · {flightLevel}
                    </div>
                  </div>
                  <div className="rounded-xl border border-emerald-500/25 bg-white/5 p-3 backdrop-blur-md">
                    <div className="font-mono text-[10px] text-slate-400">GROUND SPEED</div>
                    <div className="mt-1 font-mono text-xl font-bold text-emerald-300 tabular-nums">
                      {selectedFlight.velocityKmh} km/h
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {kts} kts · Cruise
                    </div>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-white/5 p-3 backdrop-blur-md">
                    <div className="font-mono text-[10px] text-slate-400">POSITION</div>
                    <div className="mt-1 font-mono text-xs font-bold text-slate-100 tabular-nums">
                      {selectedFlight.lat.toFixed(4)}°N, {selectedFlight.lng.toFixed(4)}°E
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-cyan-300">
                      ~{approxKm} km from {nearestAirport.code}
                    </div>
                  </div>
                  <div className="rounded-xl border border-amber-500/25 bg-white/5 p-3 backdrop-blur-md">
                    <div className="font-mono text-[10px] text-slate-400">HEADING</div>
                    <div className="mt-1 font-mono text-xl font-bold text-amber-300 tabular-nums">
                      {Math.round(selectedFlight.heading)}° {compass}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">
                      Track Bearing
                    </div>
                  </div>
                </div>

                <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 p-3 font-mono text-[11px] text-cyan-100">
                  <div className="font-bold text-cyan-300">AIRSPACE &amp; TELEMETRY BRIEF</div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-200">
                    Tracking {selectedFlight.callsign} ({selectedFlight.originCountry}) cruising at {flightLevel} ({altFt.toLocaleString()} ft) heading {Math.round(selectedFlight.heading)}° {compass} across {nearestAirport.code} sector.
                  </p>
                </div>

                <a
                  href={`https://www.flightradar24.com/${encodeURIComponent(selectedFlight.callsign)}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl border border-amber-400/50 bg-amber-400/15 py-2.5 font-mono text-xs font-bold text-amber-200 transition hover:bg-amber-400/25"
                >
                  TRACK {selectedFlight.callsign} ON FLIGHTRADAR24 ↗
                </a>
              </div>
              );
            })()}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
