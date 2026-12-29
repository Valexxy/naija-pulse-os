"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { DayPicker } from "react-day-picker";
import { format } from "date-fns";
import "react-day-picker/style.css";
import { toast } from "sonner";
import {
  Alarm,
  BellRinging,
  CalendarBlank,
  CalendarPlus,
  CheckCircle,
  MagicWand,
  Plus,
  Trash,
  X,
} from "@phosphor-icons/react";
import { useGeo } from "@/contexts";
import {
  addScheduledItem,
  buildLocationSmartSuggestions,
  exportScheduleIcs,
  loadScheduledItems,
  playAlarmRingtone,
  saveScheduledItems,
  type ScheduledItem,
} from "@/lib/scheduler-engine";

export function SmartSchedulerModal() {
  const { locationIntel } = useGeo();
  const town = locationIntel?.town || locationIntel?.city || "Nigeria";
  const state = (locationIntel?.state || "Nigeria").replace(/\s+state$/i, "").trim();

  const [open, setOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [items, setItems] = useState<ScheduledItem[]>([]);
  const [title, setTitle] = useState("");
  const [time, setTime] = useState("09:00");
  const [kind, setKind] = useState<ScheduledItem["kind"]>("ALARM");
  const [repeat, setRepeat] = useState<ScheduledItem["repeat"]>("ONCE");
  const [soundEnabled, setSoundEnabled] = useState(true);

  const refresh = () => {
    void loadScheduledItems().then(setItems);
  };

  useEffect(() => {
    refresh();
    const onOpen = () => {
      refresh();
      setOpen(true);
    };
    const onSync = () => refresh();
    window.addEventListener("np:open-scheduler", onOpen);
    window.addEventListener("np:scheduler-updated", onSync);
    return () => {
      window.removeEventListener("np:open-scheduler", onOpen);
      window.removeEventListener("np:scheduler-updated", onSync);
    };
  }, []);

  // Background WAT Alarm & Reminder Checker (every 15 seconds)
  useEffect(() => {
    const checkAlarms = async () => {
      const all = await loadScheduledItems();
      if (all.length === 0) return;
      const now = new Date();
      const todayIso = now.toISOString().slice(0, 10);
      const watTime = new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Lagos",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false,
      }).format(now);
      const watDay = new Intl.DateTimeFormat("en-US", {
        timeZone: "Africa/Lagos",
        weekday: "short",
      }).format(now);
      const isWeekday = !["Sat", "Sun"].includes(watDay);

      let changed = false;
      const updated = all.map((it) => {
        if (it.done) return it;
        const dueDate =
          it.repeat === "DAILY" ||
          (it.repeat === "WEEKDAYS" && isWeekday) ||
          it.dateIso === todayIso;
        if (!dueDate || it.time !== watTime) return it;
        const fireStamp = `${todayIso} ${watTime}`;
        if (it.firedAt === fireStamp) return it;

        changed = true;
        if (it.soundEnabled) playAlarmRingtone();
        toast(
          `${it.kind === "ALARM" ? "⏰ ALARM" : "🔔 REMINDER"}: ${it.title}`,
          {
            description: `${it.locationTag} · ${it.time} WAT`,
            duration: 12000,
          }
        );
        if (typeof Notification !== "undefined" && Notification.permission === "granted") {
          try {
            new Notification(`Naija Pulse ${it.kind}`, {
              body: `${it.title} (${it.locationTag})`,
              icon: "/icon.svg",
            });
          } catch {}
        }
        return { ...it, firedAt: fireStamp };
      });
      if (changed) await saveScheduledItems(updated);
    };

    const id = setInterval(() => void checkAlarms(), 15000);
    return () => clearInterval(id);
  }, []);

  if (!open || typeof document === "undefined") return null;

  const dateIso = format(selectedDate, "yyyy-MM-dd");
  const dayItems = items.filter(
    (it) => it.dateIso === dateIso || it.repeat === "DAILY" || it.repeat === "WEEKDAYS"
  );

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    const next = await addScheduledItem({
      title: title.trim(),
      kind,
      dateIso,
      time,
      repeat,
      locationTag: `${town}, ${state}`,
      soundEnabled,
    });
    setItems(next);
    setTitle("");
    toast.success(`Scheduled ${kind.toLowerCase()} for ${dateIso} at ${time} WAT`);
  };

  const handleAiSuggestions = async () => {
    const suggestions = buildLocationSmartSuggestions({
      town,
      state,
      tempC: locationIntel?.weather?.temperatureC,
      usAqi: locationIntel?.airQuality?.usAqi,
      rainProb: locationIntel?.weather?.rainRadar?.[0]?.prob,
    });
    const existingTitles = new Set(items.map((x) => x.title.toLowerCase()));
    let next = [...items];
    for (const s of suggestions) {
      if (!existingTitles.has(s.title.toLowerCase())) {
        next = [
          { ...s, id: `sch-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, done: false },
          ...next,
        ];
      }
    }
    await saveScheduledItems(next);
    setItems(next);
    toast.success(`Added AI location-aware alarms & reminders for ${town}!`);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[1300] flex items-center justify-center bg-black/80 p-3 sm:p-4 backdrop-blur-md"
      onClick={() => setOpen(false)}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bento-card magic-border-beam max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl p-5 shadow-2xl space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-500/35 bg-amber-500/15 text-amber-400">
              <Alarm weight="duotone" className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-sans text-sm font-bold text-white">
                AI Calendar, Alarms &amp; Smart Scheduler
              </h2>
              <p className="font-sans text-[11px] text-zinc-400">
                Location-aware for {town}, {state} · WAT Alarms + .ICS Export
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleAiSuggestions()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/15 px-3 py-1.5 font-sans text-xs font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25 transition"
            >
              <MagicWand weight="duotone" className="h-4 w-4" /> AI Suggest ({town})
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
            >
              <X weight="bold" className="h-4 w-4" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
          {/* Interactive React DayPicker Calendar */}
          <div className="md:col-span-5 rounded-2xl border border-white/10 bg-white/5 p-3 flex justify-center">
            <DayPicker
              mode="single"
              selected={selectedDate}
              onSelect={(d) => d && setSelectedDate(d)}
              className="text-xs text-white"
            />
          </div>

          {/* Add Alarm / Reminder Form & Day Schedule */}
          <div className="md:col-span-7 space-y-3">
            <form onSubmit={(e) => void handleAdd(e)} className="rounded-2xl border border-white/10 bg-white/5 p-3 space-y-2.5 font-sans text-xs">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-semibold text-cyan-300">
                  <CalendarBlank weight="duotone" className="h-4 w-4" />
                  Schedule for {format(selectedDate, "EEE, MMM d, yyyy")}
                </span>
                <label className="inline-flex items-center gap-1 text-[11px] text-zinc-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={soundEnabled}
                    onChange={(e) => setSoundEnabled(e.target.checked)}
                    className="accent-emerald-400"
                  />
                  Ringtone
                </label>
              </div>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Alarm or reminder title..."
                className="w-full rounded-xl border border-white/10 bg-zinc-950/70 px-3 py-2 text-white placeholder:text-zinc-500 focus:border-emerald-400 focus:outline-none"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="time"
                  value={time}
                  onChange={(e) => setTime(e.target.value)}
                  className="rounded-xl border border-white/10 bg-zinc-950/70 px-2.5 py-1.5 text-cyan-200"
                />
                <select
                  value={kind}
                  onChange={(e) => setKind(e.target.value as ScheduledItem["kind"])}
                  className="rounded-xl border border-white/10 bg-zinc-950/70 px-2 py-1.5 text-amber-200"
                >
                  <option value="ALARM">⏰ Alarm</option>
                  <option value="REMINDER">🔔 Reminder</option>
                  <option value="EVENT">🎉 Event</option>
                  <option value="JOB">💼 Interview</option>
                </select>
                <select
                  value={repeat}
                  onChange={(e) => setRepeat(e.target.value as ScheduledItem["repeat"])}
                  className="rounded-xl border border-white/10 bg-zinc-950/70 px-2 py-1.5 text-emerald-200"
                >
                  <option value="ONCE">Once</option>
                  <option value="DAILY">Daily</option>
                  <option value="WEEKDAYS">Weekdays</option>
                </select>
              </div>
              <button
                type="submit"
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 py-2 font-bold text-zinc-950 hover:opacity-95 transition"
              >
                <Plus weight="bold" className="h-4 w-4" /> Set {kind} ({time} WAT)
              </button>
            </form>

            {/* Scheduled Items for Selected Day */}
            <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
              {dayItems.length === 0 ? (
                <p className="py-4 text-center font-sans text-xs text-zinc-500">
                  No alarms or reminders for {dateIso} — add one above or tap AI Suggest.
                </p>
              ) : (
                dayItems.map((it) => (
                  <div
                    key={it.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 font-sans text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        const next = items.map((x) => (x.id === it.id ? { ...x, done: !x.done } : x));
                        setItems(next);
                        void saveScheduledItems(next);
                      }}
                      className="flex items-center gap-2 min-w-0 text-left flex-1"
                    >
                      <CheckCircle
                        weight={it.done ? "fill" : "duotone"}
                        className={`h-4 w-4 shrink-0 ${it.done ? "text-emerald-400" : "text-amber-400"}`}
                      />
                      <div className="min-w-0">
                        <p className={`truncate font-semibold ${it.done ? "line-through text-zinc-500" : "text-white"}`}>
                          {it.title}
                        </p>
                        <p className="font-mono text-[10px] text-cyan-300">
                          {it.time} WAT · {it.kind} · {it.repeat} · {it.locationTag}
                        </p>
                      </div>
                    </button>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => exportScheduleIcs(it)}
                        className="rounded-lg border border-cyan-400/35 bg-cyan-500/10 p-1.5 text-cyan-200 hover:bg-cyan-500/20"
                        title="Export .ICS"
                      >
                        <CalendarPlus weight="duotone" className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          playAlarmRingtone();
                          toast.info(`Previewing ringtone for ${it.title}`);
                        }}
                        className="rounded-lg border border-amber-400/35 bg-amber-500/10 p-1.5 text-amber-200 hover:bg-amber-500/20"
                        title="Test Ringtone"
                      >
                        <BellRinging weight="duotone" className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const next = items.filter((x) => x.id !== it.id);
                          setItems(next);
                          void saveScheduledItems(next);
                        }}
                        className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-400"
                        title="Delete"
                      >
                        <Trash weight="duotone" className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
