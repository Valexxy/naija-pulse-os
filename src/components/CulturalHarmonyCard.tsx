"use client";

import { useEffect, useState } from "react";
import { Compass, ExternalLink } from "lucide-react";
import { useGeo, useUI } from "@/contexts";
import { getRegionalDialects, tStrings } from "@/lib/naija-i18n";
import { SpeakButton } from "./SpeakButton";
import type { CityCulturalContext, CommunityLens } from "@/lib/cultural-harmony-engine";

interface WorshipPlace {
  name: string;
  religion: "muslim" | "christian" | "other";
  denomination?: string;
  distKm: number;
  lat: number;
  lng: number;
}

interface HarmonyResponse {
  ok: boolean;
  cityContext: CityCulturalContext;
  hijriDate: string | null;
  prayerTimings: {
    Fajr: string;
    Dhuhr: string;
    Asr: string;
    Maghrib: string;
    Isha: string;
  } | null;
  upcomingHolidays: Array<{ date: string; name: string; tradition: "CIVIC" | "CHRISTIAN" | "MUSLIM" }>;
  nearbyWorship: {
    mosques: WorshipPlace[];
    churches: WorshipPlace[];
    other: WorshipPlace[];
  };
}

const LENS_STORAGE_KEY = "np_community_lens_v1";

export function CulturalHarmonyCard() {
  const { locationIntel } = useGeo();
  const { lang } = useUI();
  const strings = tStrings(lang);
  const [lens, setLens] = useState<CommunityLens>("ALL_HARMONY");
  const [data, setData] = useState<HarmonyResponse | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LENS_STORAGE_KEY) as CommunityLens | null;
      if (saved === "ALL_HARMONY" || saved === "MUSLIM" || saved === "CHRISTIAN" || saved === "TRADITIONAL") {
        setLens(saved);
      }
    } catch {}
  }, []);

  const chooseLens = (next: CommunityLens) => {
    setLens(next);
    try {
      localStorage.setItem(LENS_STORAGE_KEY, next);
    } catch {}
  };

  useEffect(() => {
    if (!locationIntel?.lat || !locationIntel?.lng) return;
    const ctrl = new AbortController();
    const qs = new URLSearchParams({
      lat: String(locationIntel.lat),
      lng: String(locationIntel.lng),
      state: locationIntel.state || "Nigeria",
      town: locationIntel.town || locationIntel.city || "",
    });
    fetch(`/api/harmony?${qs.toString()}`, { signal: ctrl.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((d: HarmonyResponse | null) => {
        if (d?.ok) setData(d);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [locationIntel?.lat, locationIntel?.lng, locationIntel?.state, locationIntel?.town, locationIntel?.city]);

  if (!data) return null;

  const { cityContext, hijriDate, prayerTimings, upcomingHolidays, nearbyWorship } = data;
  const dialects = getRegionalDialects(cityContext.state);
  const showMuslim = lens === "ALL_HARMONY" || lens === "MUSLIM";
  const showChristian = lens === "ALL_HARMONY" || lens === "CHRISTIAN";
  const showTraditional = lens === "ALL_HARMONY" || lens === "TRADITIONAL";

  return (
    <section
      className={`bento-card rounded-2xl bg-gradient-to-br ${cityContext.accentClass} p-4 space-y-3`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold uppercase text-white">
            <Compass className="h-3.5 w-3.5 text-amber-300" />
            <span>{cityContext.localGreeting}</span>
            <span className="rounded bg-white/10 px-1.5 py-0.5 text-[8px] text-amber-200">
              {cityContext.zoneLabel}
            </span>
            <SpeakButton
              text={`${cityContext.localGreeting}. ${cityContext.heritageNote} ${hijriDate ? `Date: ${hijriDate}.` : ""} ${upcomingHolidays[0] ? `Next holiday: ${upcomingHolidays[0].name}.` : ""}`}
            />
          </div>
          <p className="mt-0.5 text-[11px] text-slate-300">
            {cityContext.heritageNote}
          </p>
          <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-[9px] text-cyan-200">
            <span>🗣️ Dialects: {dialects.join(" · ")}</span>
            {hijriDate && <span>🌙 {hijriDate}</span>}
            {cityContext.marketDay && <span>🧺 {cityContext.marketDay}</span>}
            {upcomingHolidays[0] && (
              <span>📅 Next: {upcomingHolidays[0].name} ({upcomingHolidays[0].date})</span>
            )}
          </div>
        </div>

        {/* 1-Tap Personal Community Lens (Never Forced by City) */}
        <div className="flex flex-wrap items-center gap-1 font-mono text-[9px]">
          {(
            [
              { id: "ALL_HARMONY", label: "🤝 All Harmony" },
              { id: "MUSLIM", label: "☪️ Muslim" },
              { id: "CHRISTIAN", label: "✝️ Christian" },
              { id: "TRADITIONAL", label: "🪘 Heritage" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => chooseLens(item.id)}
              className={`rounded-lg border px-2 py-1 font-bold transition ${
                lens === item.id
                  ? "border-amber-400 bg-amber-500/25 text-amber-100"
                  : "border-white/10 bg-white/5 text-slate-300 hover:text-white"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* Live Local Salah / Prayer Timings (Shown for Muslim or All Harmony) */}
      {showMuslim && prayerTimings && (
        <div className="rounded-xl border border-emerald-500/25 bg-slate-950/70 px-3 py-2">
          <div className="mb-1 flex items-center justify-between font-mono text-[9px] text-emerald-300">
            <span className="font-bold uppercase">🕌 {strings.prayerTimesTitle} · {cityContext.town}</span>
            {hijriDate && <span className="text-slate-400">{hijriDate}</span>}
          </div>
          <div className="grid grid-cols-5 gap-1.5 text-center font-mono text-[10px]">
            {(
              [
                ["Fajr", prayerTimings.Fajr],
                ["Dhuhr", prayerTimings.Dhuhr],
                ["Asr", prayerTimings.Asr],
                ["Maghrib", prayerTimings.Maghrib],
                ["Isha", prayerTimings.Isha],
              ] as const
            ).map(([name, time]) => (
              <div key={name} className="rounded-lg bg-slate-900/90 px-1.5 py-1">
                <div className="text-[8px] text-slate-400">{name}</div>
                <div className="font-bold text-white tabular-nums">{time}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Nearby Places of Worship — Solves Christian in Kano / Muslim in Lagos */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
        {showMuslim && (
          <div className="rounded-xl border border-white/10 bg-slate-950/70 p-2.5 space-y-1.5">
            <div className="font-mono text-[9px] font-bold uppercase text-emerald-300">
              🕌 {strings.mosquesTitle} ({nearbyWorship.mosques.length})
            </div>
            {nearbyWorship.mosques.length === 0 ? (
              <p className="font-mono text-[9px] text-slate-400">
                No mosque nodes mapped within 6km yet.
              </p>
            ) : (
              nearbyWorship.mosques.slice(0, 3).map((m, idx) => (
                <a
                  key={`${m.name}-${idx}`}
                  href={`https://www.openstreetmap.org/?mlat=${m.lat}&mlon=${m.lng}#map=16/${m.lat}/${m.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-lg bg-slate-900/80 px-2 py-1 font-mono text-[9px] text-slate-200 hover:text-emerald-200"
                >
                  <span className="truncate">{m.name}</span>
                  <span className="ml-2 inline-flex shrink-0 items-center gap-1 text-emerald-300">
                    {m.distKm}km <ExternalLink className="h-2.5 w-2.5" />
                  </span>
                </a>
              ))
            )}
          </div>
        )}

        {showChristian && (
          <div className="rounded-xl border border-white/10 bg-slate-950/70 p-2.5 space-y-1.5">
            <div className="font-mono text-[9px] font-bold uppercase text-cyan-300">
              ⛪ {strings.churchesTitle} ({nearbyWorship.churches.length})
            </div>
            {nearbyWorship.churches.length === 0 ? (
              <p className="font-mono text-[9px] text-slate-400">
                No church nodes mapped within 6km yet.
              </p>
            ) : (
              nearbyWorship.churches.slice(0, 3).map((c, idx) => (
                <a
                  key={`${c.name}-${idx}`}
                  href={`https://www.openstreetmap.org/?mlat=${c.lat}&mlon=${c.lng}#map=16/${c.lat}/${c.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between rounded-lg bg-slate-900/80 px-2 py-1 font-mono text-[9px] text-slate-200 hover:text-cyan-200"
                >
                  <span className="truncate">{c.name}</span>
                  <span className="ml-2 inline-flex shrink-0 items-center gap-1 text-cyan-300">
                    {c.distKm}km <ExternalLink className="h-2.5 w-2.5" />
                  </span>
                </a>
              ))
            )}
          </div>
        )}
      </div>

      {showTraditional && upcomingHolidays.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[8px]">
          <span className="text-slate-400">SHARED CALENDAR:</span>
          {upcomingHolidays.map((h) => (
            <span
              key={`${h.date}-${h.name}`}
              className="rounded border border-white/10 bg-white/5 px-2 py-0.5 text-slate-200"
            >
              {h.name} · {h.date}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
