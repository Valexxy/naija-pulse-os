"use client";

import * as Dialog from "@radix-ui/react-dialog";
import { CloudRain, Compass, Sparkles, Sun, Sunrise, Sunset, Thermometer, Wind, X } from "lucide-react";
import type { LocationIntelData } from "./LocalFirstIntelCard";
import { SpeakButton } from "./SpeakButton";

interface WeatherIntelModalProps {
  open: boolean;
  onClose: () => void;
  intel: LocationIntelData | null;
  townName: string;
  stateName: string;
  slogan: string;
  prideLine: string;
  lang: "EN" | "PIDGIN" | "HAUSA" | "YORUBA" | "IGBO";
}

export function WeatherIntelModal({
  open,
  onClose,
  intel,
  townName,
  stateName,
  slogan,
  prideLine,
  lang,
}: WeatherIntelModalProps) {
  const temp = intel?.weather?.temperatureC;
  const solar = intel?.weather?.solarWm2;
  const wind = intel?.weather?.windKmh;
  const aqi = intel?.airQuality?.usAqi;
  const pm25 = intel?.airQuality?.pm25;
  const radar = intel?.weather?.rainRadar ?? [];
  const peakRain = radar.reduce((m, r) => Math.max(m, r.prob), 0);
  const advisoryText =
    lang === "PIDGIN"
      ? intel?.weatherAdvisory?.pidginSummary || intel?.weatherAdvisory?.summary
      : intel?.weatherAdvisory?.summary;

  const speakSummary = `${townName}, ${stateName}. Current temperature is ${temp ?? "--"} degrees Celsius, wind ${wind ?? "--"} kilometers per hour, air quality index ${aqi ?? "--"}. Expected rain chance over the next 6 hours peaks at ${peakRain} percent. ${intel?.weatherAdvisory?.headline || ""} ${advisoryText || ""} Remarkable highlight: ${prideLine}`;

  return (
    <Dialog.Root open={open} onOpenChange={(v) => !v && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[94vw] max-w-xl -translate-x-1/2 -translate-y-1/2 rounded-3xl border border-cyan-500/35 bg-slate-950 p-5 shadow-2xl space-y-4 max-h-[88vh] overflow-y-auto">
          <div className="flex items-start justify-between gap-3">
            <div>
              <Dialog.Title className="font-sans text-lg font-extrabold text-white">
                🌤️ {townName}, {stateName} — Weather &amp; Local Intel
              </Dialog.Title>
              <Dialog.Description className="font-mono text-xs text-cyan-300 mt-0.5">
                {slogan} · Live Open-Meteo &amp; Coordinate Telemetry
              </Dialog.Description>
            </div>
            <div className="flex items-center gap-2">
              <SpeakButton text={speakSummary} compact />
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-white/15 bg-white/5 p-1.5 text-slate-300 hover:bg-white/15 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Current Conditions */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="ios-squircle border border-white/10 bg-white/5 p-3">
              <Thermometer className="h-4 w-4 text-amber-400" />
              <div className="mt-1 font-mono text-lg font-extrabold text-white tabular-nums">{temp ?? "--"}°C</div>
              <div className="font-mono text-[10px] text-slate-400">CURRENT TEMP</div>
            </div>
            <div className="ios-squircle border border-white/10 bg-white/5 p-3">
              <Wind className="h-4 w-4 text-cyan-400" />
              <div className="mt-1 font-mono text-lg font-extrabold text-white tabular-nums">{wind ?? "--"} km/h</div>
              <div className="font-mono text-[10px] text-slate-400">WIND SPEED</div>
            </div>
            <div className="ios-squircle border border-white/10 bg-white/5 p-3">
              <Sun className="h-4 w-4 text-yellow-400" />
              <div className="mt-1 font-mono text-lg font-extrabold text-white tabular-nums">{solar ?? "--"} W/m²</div>
              <div className="font-mono text-[10px] text-slate-400">SOLAR YIELD</div>
            </div>
            <div className="ios-squircle border border-white/10 bg-white/5 p-3">
              <Sparkles className="h-4 w-4 text-rose-400" />
              <div className="mt-1 font-mono text-lg font-extrabold text-white tabular-nums">{aqi ?? "--"}</div>
              <div className="font-mono text-[10px] text-slate-400">AQI · PM2.5 {pm25 ?? "--"}</div>
            </div>
          </div>

          {/* Expected Weather (6H Rain Radar) */}
          <div className="ios-squircle border border-cyan-500/25 bg-cyan-950/20 p-3.5 space-y-2">
            <div className="flex items-center justify-between font-mono text-xs font-bold text-cyan-300">
              <span className="inline-flex items-center gap-1.5">
                <CloudRain className="h-4 w-4" />
                EXPECTED WEATHER (NEXT 6 HOURS)
              </span>
              <span>Peak Rain: {peakRain}%</span>
            </div>
            {radar.length > 0 ? (
              <div className="grid grid-cols-6 gap-1.5 font-mono text-xs tabular-nums">
                {radar.map((r) => (
                  <div key={r.time} className="rounded-xl border border-white/10 bg-black/40 p-2 text-center">
                    <div className="text-[10px] text-slate-400">{r.time}</div>
                    <div className={r.prob >= 50 ? "font-extrabold text-cyan-300" : "font-bold text-white"}>{r.prob}%</div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-sans text-xs text-slate-300">Low precipitation risk expected over the next few hours.</p>
            )}
            {(intel?.weather?.sunrise || intel?.weather?.sunset) && (
              <div className="flex items-center justify-between pt-1 font-mono text-xs text-slate-300">
                <span className="inline-flex items-center gap-1 text-amber-300"><Sunrise className="h-3.5 w-3.5" /> {intel.weather.sunrise}</span>
                <span className="inline-flex items-center gap-1 text-violet-300"><Sunset className="h-3.5 w-3.5" /> {intel.weather.sunset}</span>
              </div>
            )}
          </div>

          {/* Weather Advisory */}
          <div className="ios-squircle border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-1">
            <div className="font-mono text-xs font-bold uppercase text-amber-300">
              ⚠️ {intel?.weatherAdvisory?.headline || `Live Weather & Street Advisory for ${townName}`}
            </div>
            <p className="font-sans text-sm leading-relaxed text-amber-50">
              {advisoryText || "Check local air quality and carry water if moving outdoors during peak afternoon heat."}
            </p>
          </div>

          {/* Remarkable Location Highlight */}
          <div className="ios-squircle border border-emerald-500/30 bg-emerald-950/25 p-3.5 space-y-1.5">
            <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase text-emerald-300">
              <Compass className="h-4 w-4" />
              <span>Something Remarkable About {townName}, {stateName}</span>
            </div>
            <p className="font-sans text-sm leading-relaxed text-slate-100">{prideLine}</p>
            {intel?.lat != null && intel?.lng != null && (
              <div className="font-mono text-[11px] text-emerald-300/90">
                📍 Exact Pin: {intel.lat.toFixed(5)}° N, {intel.lng.toFixed(5)}° E · LGA: {intel.lga || townName}
              </div>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
