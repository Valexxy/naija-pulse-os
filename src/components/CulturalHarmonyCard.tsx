"use client";

import { useEffect, useState } from "react";
import { BellRing, Compass, ExternalLink, Sparkles } from "lucide-react";
import { useGeo, useUI } from "@/contexts";
import { getRegionalDialects, tStrings } from "@/lib/naija-i18n";
import { SpeakButton } from "./SpeakButton";
import { ShareCardButton } from "./SocialShareCard";
import { speakAloud } from "@/lib/tts";
import { getActiveReligiousAndCulturalSeason } from "@/lib/religious-seasons";
import type { CityCulturalContext, CommunityLens } from "@/lib/cultural-harmony-engine";

type ReflectionPath = CommunityLens | "FREETHINKER";

function makeReflectionArtwork(lens: ReflectionPath, title: string): string {
  const palettes: Record<ReflectionPath, [string, string, string]> = {
    CHRISTIAN: ["#1e1b4b", "#38bdf8", "✝️"],
    MUSLIM: ["#064e3b", "#34d399", "☪️"],
    TRADITIONAL: ["#451a03", "#fbbf24", "🪘"],
    FREETHINKER: ["#0f172a", "#a78bfa", "🧠"],
    ALL_HARMONY: ["#042f2e", "#2dd4bf", "🤝"],
  };
  const [bg, accent, icon] = palettes[lens] || palettes.ALL_HARMONY;
  const safeTitle = title.replace(/[<>&"']/g, "").slice(0, 32);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="220" viewBox="0 0 800 220"><defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg}"/><stop offset="100%" stop-color="#020617"/></linearGradient></defs><rect width="800" height="220" fill="url(#rg)"/><circle cx="690" cy="45" r="110" fill="${accent}" fill-opacity="0.20"/><circle cx="110" cy="185" r="95" fill="${accent}" fill-opacity="0.14"/><path d="M0 165 Q240 115 480 155 T800 130 L800 220 L0 220 Z" fill="${accent}" fill-opacity="0.22"/><text x="36" y="105" font-size="42">${icon}</text><text x="98" y="102" fill="#ffffff" font-family="sans-serif" font-size="24" font-weight="bold">${safeTitle}</text><text x="98" y="132" fill="${accent}" font-family="monospace" font-size="14">DAILY REFLECTION · NAIJA PULSE OS</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

const DAILY_REFLECTIONS: Record<ReflectionPath, Array<{ title: string; quote: string; ref: string }>> = {
  CHRISTIAN: [
    { title: "Morning & Daily Grace", quote: "Whatever your hand finds to do, do it with all your might — light and diligence open every door.", ref: "Ecclesiastes 9:10" },
    { title: "Peace & Strength", quote: "Be strong and courageous; do not be afraid or discouraged, for wisdom and grace walk with you today.", ref: "Joshua 1:9" },
  ],
  MUSLIM: [
    { title: "Daily Ayah & Reflection", quote: "Indeed, with hardship comes ease. So when you have finished your duties, stand up for devotion and hope.", ref: "Quran 94:6-7" },
    { title: "Gratitude & Blessing", quote: "If you are grateful, I will surely increase you in favor — start every hustle with gratitude and honesty.", ref: "Quran 14:7" },
  ],
  TRADITIONAL: [
    { title: "Ancestral Heritage & Wisdom", quote: "A single hand cannot tie a bundle; when one person builds honestly, the whole community rises.", ref: "Nigerian Proverb" },
    { title: "Earth & Community Harmony", quote: "Respect the river that quenches your thirst and the elders whose footsteps cleared the road.", ref: "West African Wisdom" },
  ],
  FREETHINKER: [
    { title: "Free Thinker & Civic Ethics", quote: "Waste no more time arguing what a good citizen should be — be one through truth, curiosity, and kindness.", ref: "Marcus Aurelius · Humanist Note" },
    { title: "Reason & Focus", quote: "Evidence, empathy, and steady daily action solve more problems than noise — protect your clarity today.", ref: "Secular Reflection" },
  ],
  ALL_HARMONY: [
    { title: "Shared Nigerian Harmony", quote: "Whether in mosque, church, shrine, or quiet reflection — truth, neighbourliness, and peace unite every street.", ref: "Naija Harmony" },
  ],
};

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
const HOURLY_ALARM_KEY = "np_hourly_pulse_alarm_v1";

export function CulturalHarmonyCard() {
  const { locationIntel } = useGeo();
  const { lang } = useUI();
  const strings = tStrings(lang);
  const [harmonyOpen, setHarmonyOpen] = useState(false);
  const [lens, setLens] = useState<ReflectionPath>("ALL_HARMONY");
  const [hourlyAlarm, setHourlyAlarm] = useState(false);
  const [lastAlarmHour, setLastAlarmHour] = useState<number | null>(null);
  const [pushStatus, setPushStatus] = useState<string | null>(null);
  const [data, setData] = useState<HarmonyResponse | null>(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LENS_STORAGE_KEY) as ReflectionPath | null;
      if (saved === "ALL_HARMONY" || saved === "MUSLIM" || saved === "CHRISTIAN" || saved === "TRADITIONAL" || saved === "FREETHINKER") {
        setLens(saved);
      }
      if (localStorage.getItem(HOURLY_ALARM_KEY) === "1") setHourlyAlarm(true);
    } catch {}
  }, []);

  const chooseLens = (next: ReflectionPath) => {
    setLens(next);
    try {
      localStorage.setItem(LENS_STORAGE_KEY, next);
    } catch {}
  };

  const toggleHourlyAlarm = () => {
    setHourlyAlarm((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(HOURLY_ALARM_KEY, next ? "1" : "0");
      } catch {}
      return next;
    });
  };

  // Intelligent Hourly Pulse Chime (respects Quiet Hours 22:00 - 06:00 WAT)
  useEffect(() => {
    if (!hourlyAlarm) return;
    const tick = () => {
      const watDate = new Date(Date.now() + 3_600_000);
      const hr = watDate.getUTCHours();
      const min = watDate.getUTCMinutes();
      if (hr >= 22 || hr < 6) return; // Quiet Hours
      if (min <= 1 && lastAlarmHour !== hr) {
        setLastAlarmHour(hr);
        const town = locationIntel?.town || locationIntel?.city || "your area";
        const solar = locationIntel?.weather?.solarWm2;
        const msg =
          hr >= 12 && hr <= 15 && solar
            ? `${hr}:00 WAT in ${town}. Peak solar ${solar} watts — good hour to charge devices.`
            : `${hr}:00 WAT hourly pulse in ${town}. Stay focused, hydrated, and safe.`;
        speakAloud(msg, lang);
      }
    };
    tick();
    const id = setInterval(tick, 30_000);
    return () => clearInterval(id);
  }, [hourlyAlarm, lastAlarmHour, locationIntel?.town, locationIntel?.city, locationIntel?.weather?.solarWm2, lang]);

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
    const showTraditional = lens === "ALL_HARMONY" || lens === "TRADITIONAL";

  return () => ctrl.abort();
  }, [locationIntel?.lat, locationIntel?.lng, locationIntel?.state, locationIntel?.town, locationIntel?.city]);

  if (!data) return null;

  const { cityContext, hijriDate, prayerTimings, upcomingHolidays, nearbyWorship } = data;
  const dialects = getRegionalDialects(cityContext.state);
  const showMuslim = lens === "ALL_HARMONY" || lens === "MUSLIM";
  const showChristian = lens === "ALL_HARMONY" || lens === "CHRISTIAN";
  const dayIdx = Math.floor((Date.now() + 3_600_000) / 86_400_000);
  const refPool = DAILY_REFLECTIONS[lens] || DAILY_REFLECTIONS.ALL_HARMONY;
  const dailyReflection = refPool[dayIdx % refPool.length];
  const activeSeason = getActiveReligiousAndCulturalSeason();

  const triggerTestWebPush = async () => {
    setPushStatus("Sending...");
    try {
      const res = await fetch("/api/push/briefing", { method: "POST" });
      const j = (await res.json()) as { sentCount?: number; subscribers?: number };
      setPushStatus(
        j.subscribers ? `Sent to ${j.sentCount ?? 0}/${j.subscribers} devices ✓` : "Tap 'Alerts' at top first to allow Push"
      );
    } catch {
      setPushStatus("Push failed");
    }
  };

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

        {/* 1-Tap Personal Community Lens (Inclusive of All Faiths & Free Thinkers) */}
        <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
          <button
            type="button"
            onClick={() => setHarmonyOpen((o) => !o)}
            className="rounded-lg border border-amber-400/45 bg-amber-500/20 px-2.5 py-1 font-bold text-amber-100 hover:bg-amber-500/30 transition mr-1"
          >
            {harmonyOpen ? "Collapse ▲" : "Faith, Worship & Alarms ▼"}
          </button>
          {(
            [
              { id: "ALL_HARMONY", label: "🤝 All Harmony" },
              { id: "MUSLIM", label: "☪️ Muslim" },
              { id: "CHRISTIAN", label: "✝️ Christian" },
              { id: "TRADITIONAL", label: "🪘 Heritage" },
              { id: "FREETHINKER", label: "🧠 Free Thinker" },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                chooseLens(item.id);
                setHarmonyOpen(true);
              }}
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

      {harmonyOpen && (
      <div className="space-y-3">

      {/* Active Religious & Cultural Season Banner (date-holidays + Hijri) + Qibla & Nearby Worship */}
      <div className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-3 py-2 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="font-mono text-xs font-bold text-amber-200">
              {activeSeason.badge} · {activeSeason.title}
            </div>
            <p className="font-sans text-xs text-slate-200">{activeSeason.message}</p>
          </div>
          {activeSeason.upcoming.length > 0 && (
            <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
              {activeSeason.upcoming.slice(0, 2).map((u) => (
                <span key={`${u.name}-${u.date}`} className="rounded-lg border border-white/15 bg-black/30 px-2 py-0.5 text-amber-100">
                  {u.name} · {u.date} ({u.daysLeft === 0 ? "Today" : `${u.daysLeft}d`})
                </span>
              ))}
            </div>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-amber-400/20 pt-1.5 font-mono text-[10px]">
          <span className="text-emerald-200">
            🧭 Qibla Bearing: {Math.round(((Math.atan2(Math.sin(((39.8262 - (locationIntel?.lng || 3.3792)) * Math.PI) / 180), Math.cos(((locationIntel?.lat || 6.5244) * Math.PI) / 180) * Math.tan((21.4225 * Math.PI) / 180) - Math.sin(((locationIntel?.lat || 6.5244) * Math.PI) / 180) * Math.cos(((39.8262 - (locationIntel?.lng || 3.3792)) * Math.PI) / 180)) * 180) / Math.PI + 360) % 360)}° NE (Makkah)
          </span>
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
              `${lens === "MUSLIM" ? "mosque" : lens === "CHRISTIAN" ? "church" : "church OR mosque"} near ${locationIntel?.town || locationIntel?.city || "Nigeria"}, ${locationIntel?.state || "Nigeria"}`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-200 hover:bg-emerald-500/25 transition"
          >
            <span>Find Nearest {lens === "MUSLIM" ? "Mosque" : lens === "CHRISTIAN" ? "Church" : "Worship"} ↗</span>
          </a>
        </div>
      </div>

      {/* Daily Inclusive Reflection + Resonant Artwork + Branded WhatsApp Card + Intelligent Hourly Pulse Alarm */}
      <div className="ios-squircle overflow-hidden border border-white/15 bg-black/35 space-y-2.5">
        <img
          src={makeReflectionArtwork(lens, dailyReflection.title)}
          alt={dailyReflection.title}
          className="h-24 w-full object-cover border-b border-white/10"
        />
        <div className="px-3 pb-3 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-amber-300">
            <Sparkles className="h-3.5 w-3.5" />
            <span>{dailyReflection.title}</span>
            <span className="text-[10px] font-normal text-slate-400">· {dailyReflection.ref}</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <SpeakButton text={`${dailyReflection.title}. ${dailyReflection.quote}`} compact />
            <ShareCardButton
              compact
              payload={{
                badge: dailyReflection.title.toUpperCase(),
                title: dailyReflection.quote,
                subtitle: `${dailyReflection.ref} · ${cityContext.town}, ${cityContext.state}`,
                body: `Daily reflection & harmony on Naija Pulse OS.`,
                location: `${cityContext.town}, ${cityContext.state}`,
              }}
            />
          </div>
        </div>
        <p className="font-sans text-xs sm:text-sm leading-relaxed text-slate-100">
          &ldquo;{dailyReflection.quote}&rdquo;
        </p>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10 font-mono text-[10px]">
          <button
            type="button"
            onClick={toggleHourlyAlarm}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-bold transition ${
              hourlyAlarm
                ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                : "border-white/15 bg-white/5 text-slate-300 hover:text-white"
            }`}
          >
            <BellRing className="h-3 w-3" />
            <span>{hourlyAlarm ? "Hourly Voice Alarm: ON (Quiet 22–06)" : "Enable Hourly Voice Alarm"}</span>
          </button>
          <span className="text-slate-400">Manage Push topics in top Alerts 🔔</span>
        </div>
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
      </div>
      )}
    </section>
  );
}
