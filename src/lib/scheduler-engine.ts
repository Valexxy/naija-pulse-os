"use client";

import { get as idbGet, set as idbSet } from "idb-keyval";

export interface ScheduledItem {
  id: string;
  title: string;
  kind: "ALARM" | "REMINDER" | "EVENT" | "JOB";
  dateIso: string; // YYYY-MM-DD
  time: string; // HH:mm (24h WAT)
  repeat: "ONCE" | "DAILY" | "WEEKDAYS";
  locationTag: string;
  aiReason?: string;
  soundEnabled: boolean;
  firedAt?: string;
  done: boolean;
}

const SCHEDULER_IDB_KEY = "np_smart_scheduler_v1";

export async function loadScheduledItems(): Promise<ScheduledItem[]> {
  try {
    const items = await idbGet<ScheduledItem[]>(SCHEDULER_IDB_KEY);
    return Array.isArray(items) ? items : [];
  } catch {
    return [];
  }
}

export async function saveScheduledItems(items: ScheduledItem[]): Promise<void> {
  try {
    await idbSet(SCHEDULER_IDB_KEY, items);
    window.dispatchEvent(new Event("np:scheduler-updated"));
  } catch {}
}

export async function addScheduledItem(
  item: Omit<ScheduledItem, "id" | "done">
): Promise<ScheduledItem[]> {
  const existing = await loadScheduledItems();
  const next: ScheduledItem[] = [
    {
      ...item,
      id: `sch-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      done: false,
    },
    ...existing,
  ];
  await saveScheduledItems(next);
  return next;
}

export function playAlarmRingtone(): void {
  if (typeof window === "undefined") return;
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const notes = [659.25, 783.99, 987.77, 1318.51];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = ctx.currentTime + idx * 0.14;
      osc.type = "triangle";
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.12, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.26);
    });
  } catch {}
}

export function exportScheduleIcs(item: {
  title: string;
  dateIso: string;
  time: string;
  locationTag: string;
  aiReason?: string;
}): void {
  const [y, m, d] = item.dateIso.split("-").map(Number);
  const [hh, mm] = item.time.split(":").map(Number);
  const start = new Date(y || 2026, (m || 1) - 1, d || 1, hh || 9, mm || 0, 0);
  const end = new Date(start.getTime() + 60 * 60 * 1000);
  const fmt = (dt: Date) => dt.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");

  const ics = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//NaijaPulseOS//SmartScheduler//EN",
    "BEGIN:VEVENT",
    `UID:np-${Date.now()}@naijapulse.local`,
    `DTSTAMP:${fmt(new Date())}`,
    `DTSTART:${fmt(start)}`,
    `DTEND:${fmt(end)}`,
    `SUMMARY:${item.title.replace(/[\r\n]/g, " ")}`,
    `LOCATION:${item.locationTag.replace(/[\r\n]/g, " ")}`,
    `DESCRIPTION:${(item.aiReason || "Scheduled via Naija Pulse OS").replace(/[\r\n]/g, " ")}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");

  const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `naija-pulse-${item.dateIso}-${item.time.replace(":", "")}.ics`;
  a.click();
  URL.revokeObjectURL(url);
}

export function buildLocationSmartSuggestions(opts: {
  town: string;
  state: string;
  tempC?: number | null;
  usAqi?: number | null;
  rainProb?: number | null;
}): Array<Omit<ScheduledItem, "id" | "done">> {
  const todayIso = new Date().toISOString().slice(0, 10);
  const loc = `${opts.town}, ${opts.state}`;
  const out: Array<Omit<ScheduledItem, "id" | "done">> = [
    {
      title: `Beat ${opts.town} evening transit rush`,
      kind: "ALARM",
      dateIso: todayIso,
      time: "16:15",
      repeat: "WEEKDAYS",
      locationTag: loc,
      aiReason: `Location-aware transit window for ${opts.town} before peak hold-up.`,
      soundEnabled: true,
    },
    {
      title: `Morning Nigeria & ${opts.state} News + FX Check`,
      kind: "REMINDER",
      dateIso: todayIso,
      time: "08:00",
      repeat: "DAILY",
      locationTag: loc,
      aiReason: "Daily WAT morning briefing & Naira rate lock.",
      soundEnabled: true,
    },
  ];

  if (typeof opts.usAqi === "number" && opts.usAqi > 120) {
    out.push({
      title: `Harmattan AQI ${opts.usAqi} Mask & Hydration Alert`,
      kind: "REMINDER",
      dateIso: todayIso,
      time: "13:00",
      repeat: "DAILY",
      locationTag: loc,
      aiReason: `Live AQI in ${opts.town} is ${opts.usAqi} — protect lungs & skin.`,
      soundEnabled: true,
    });
  } else if (typeof opts.tempC === "number" && opts.tempC >= 31) {
    out.push({
      title: `SPF & Cool Water Break (${opts.tempC}°C in ${opts.town})`,
      kind: "REMINDER",
      dateIso: todayIso,
      time: "14:00",
      repeat: "DAILY",
      locationTag: loc,
      aiReason: `Live temperature in ${opts.town} is ${opts.tempC}°C.`,
      soundEnabled: true,
    });
  }

  if (typeof opts.rainProb === "number" && opts.rainProb >= 40) {
    out.push({
      title: `Umbrella & Flood-Route Check (${opts.rainProb}% rain)`,
      kind: "ALARM",
      dateIso: todayIso,
      time: "15:00",
      repeat: "ONCE",
      locationTag: loc,
      aiReason: `Rain radar shows ${opts.rainProb}% precipitation risk in ${opts.town}.`,
      soundEnabled: true,
    });
  }

  return out;
}
