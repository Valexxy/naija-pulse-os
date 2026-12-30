"use client";

import { useEffect, useState, useCallback } from "react";
import { motion } from "motion/react";
import { Check, Compass, Copy, Flashlight, MapPin, PhoneCall, RefreshCw, ShieldAlert, Sparkles, UserCheck } from "lucide-react";
import { headingToCompass, setMobileTorch, shareCheckInWithTrustedContact } from "@/lib/mobile-device-engine";
import { useGeo, useUI } from "@/contexts";
import { tStrings } from "@/lib/naija-i18n";
import { SpeakButton } from "./SpeakButton";

interface EmergencyItem {
  id: string;
  agency: string;
  category: string;
  phone: string;
  note: string;
  emoji: string;
  recentlyUpdated?: boolean;
}

const NIGERIA_STATES = [
  "Anambra",
  "Lagos",
  "Abuja",
  "Rivers",
  "Enugu",
  "Kano",
  "Oyo",
  "Abia",
  "Delta",
  "Edo",
  "Imo",
  "Kaduna",
  "Ogun",
  "Akwa Ibom",
  "Cross River",
  "Plateau",
  "Borno",
  "Kwara",
];

export function EmergencyNumbersTopBar() {
  const { locationIntel } = useGeo();
  const { lang } = useUI();
  const strings = tStrings(lang);
  const detectedState = (locationIntel?.state || "Nigeria").replace(/\s+state$/i, "").trim();
  const detectedCity = locationIntel?.town || locationIntel?.city || detectedState;

  const [selectedState, setSelectedState] = useState<string>("");
  const [numbers, setNumbers] = useState<EmergencyItem[]>([]);
  const [aiNote, setAiNote] = useState<string>("Syncing live emergency numbers...");
  const [aiEngine, setAiEngine] = useState<string>("AI Emergency Radar");
  const [loading, setLoading] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [torchOn, setTorchOn] = useState(false);
  const [compassDeg, setCompassDeg] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const onOrient = (e: DeviceOrientationEvent) => {
      const webkitHeading = (e as unknown as { webkitCompassHeading?: number }).webkitCompassHeading;
      const deg = typeof webkitHeading === "number" ? webkitHeading : typeof e.alpha === "number" ? 360 - e.alpha : null;
      if (deg !== null && Number.isFinite(deg)) setCompassDeg(Math.round(deg));
    };
    window.addEventListener("deviceorientation", onOrient);
    return () => {
      window.removeEventListener("deviceorientation", onOrient);
      void setMobileTorch(false);
    };
  }, []);

  const activeState = selectedState || detectedState;

  const loadNumbers = useCallback(
    async (force = false) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({
          state: activeState,
          city: selectedState ? activeState : detectedCity,
        });
        if (locationIntel?.lat != null && locationIntel?.lng != null && !selectedState) {
          qs.set("lat", String(locationIntel.lat));
          qs.set("lng", String(locationIntel.lng));
        }
        if (force) qs.set("refresh", "1");
        const res = await fetch(`/api/emergency-numbers?${qs.toString()}`);
        if (res.ok) {
          const d = (await res.json()) as {
            numbers?: EmergencyItem[];
            aiUpdateNote?: string;
            aiEngine?: string;
          };
          setNumbers(d.numbers ?? []);
          if (d.aiUpdateNote) setAiNote(d.aiUpdateNote);
          if (d.aiEngine) setAiEngine(d.aiEngine);
        }
      } catch {} finally {
        setLoading(false);
      }
    },
    [activeState, selectedState, detectedCity, locationIntel?.lat, locationIntel?.lng]
  );

  useEffect(() => {
    void loadNumbers(false);
  }, [loadNumbers]);

  return (
    <motion.section
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-2xl border border-rose-500/40 bg-gradient-to-r from-rose-950/45 via-slate-950/95 to-amber-950/35 p-3 shadow-xl"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <SpeakButton
            text={`${strings.emergencyVoicePrefix} ${activeState} numbers: ${numbers.slice(0, 3).map((n) => `${n.agency}: ${n.phone}`).join(". ")}`}
          />
          <span className="pulse-ring flex h-8 w-8 items-center justify-center rounded-xl bg-rose-500/20 border border-rose-400/50 text-rose-300">
            <ShieldAlert className="h-4 w-4 animate-pulse" />
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs font-extrabold uppercase tracking-wider text-rose-200">
              <span>🚨 SOS &amp; EMERGENCY LINES · {activeState.toUpperCase()}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-cyan-500/15 border border-cyan-400/40 px-2 py-0.5 text-[10px] text-cyan-200">
                <Sparkles className="h-3 w-3" /> {aiEngine}
              </span>
            </div>
            <p className="text-xs text-slate-300">{aiNote}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={selectedState}
            onChange={(e) => setSelectedState(e.target.value)}
            aria-label="Select place for emergency numbers"
            className="rounded-lg border border-rose-400/40 bg-slate-900 px-2.5 py-1 font-mono text-[10px] font-bold text-white focus:border-cyan-400 focus:outline-none"
          >
            <option value="">📍 My GPS ({detectedCity}, {detectedState})</option>
            {NIGERIA_STATES.map((st) => (
              <option key={st} value={st}>
                {st} State
              </option>
            ))}
          </select>
          {selectedState && (
            <button
              type="button"
              onClick={() => setSelectedState("")}
              className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-1 font-mono text-[9px] font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              <MapPin className="h-3 w-3" /> MY GPS
            </button>
          )}
          <button
            type="button"
            onClick={() => void shareCheckInWithTrustedContact({ town: detectedCity, state: activeState, lat: locationIntel?.lat, lng: locationIntel?.lng })}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-1 font-mono text-[9px] font-bold text-emerald-200 hover:bg-emerald-500/25"
            title="Pick trusted phone contact & send live location check-in"
          >
            <UserCheck className="h-3 w-3" /> CHECK-IN
          </button>
          <button
            type="button"
            onClick={async () => {
              const next = await setMobileTorch(!torchOn);
              setTorchOn(next);
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[9px] font-bold transition ${
              torchOn
                ? "border-amber-400 bg-amber-500/25 text-amber-100"
                : "border-white/15 bg-slate-900 text-slate-200 hover:border-amber-400/50"
            }`}
            title="Toggle mobile camera flashlight"
          >
            <Flashlight className="h-3 w-3" /> {torchOn ? "TORCH ON" : "TORCH"}
          </button>
          {compassDeg !== null && (
            <span className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 font-mono text-[9px] font-bold text-cyan-200">
              <Compass className="h-3 w-3" /> {headingToCompass(compassDeg)} ({compassDeg}°)
            </span>
          )}
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadNumbers(true)}
            className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2 py-1 font-mono text-[9px] font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> AI VERIFY
          </button>
        </div>
      </div>

      <div className="mt-2.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-5">
        {numbers.map((item) => (
          <div
            key={item.id}
            className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-slate-900/85 px-2.5 py-2 hover:border-rose-400/50 transition"
          >
            <div className="min-w-0">
              <div className="flex items-center gap-1 truncate font-mono text-[9px] font-bold text-white">
                <span>{item.emoji}</span>
                <span className="truncate">{item.agency}</span>
                {item.recentlyUpdated && (
                  <span className="rounded bg-amber-500/25 px-1 text-[7px] text-amber-200">NEW</span>
                )}
              </div>
              <div className="truncate text-[8px] text-slate-400" title={item.note}>
                {item.note}
              </div>
              <div className="font-mono text-[11px] font-extrabold text-emerald-300 mt-0.5">
                {item.phone}
              </div>
            </div>
            <div className="flex shrink-0 flex-col gap-1">
              <a
                href={`tel:${item.phone}`}
                className="inline-flex items-center justify-center rounded-lg bg-emerald-500/20 border border-emerald-400/40 p-1.5 text-emerald-200 hover:bg-emerald-500/35"
                title={`Call ${item.agency}`}
              >
                <PhoneCall className="h-3 w-3" />
              </a>
              <button
                type="button"
                onClick={() => {
                  if (typeof navigator !== "undefined" && navigator.clipboard) {
                    void navigator.clipboard.writeText(item.phone);
                    setCopiedId(item.id);
                    setTimeout(() => setCopiedId(null), 1600);
                  }
                }}
                className="inline-flex items-center justify-center rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:bg-slate-700"
                title="Copy number"
              >
                {copiedId === item.id ? <Check className="h-3 w-3 text-emerald-300" /> : <Copy className="h-3 w-3" />}
              </button>
            </div>
          </div>
        ))}
      </div>
    </motion.section>
  );
}
