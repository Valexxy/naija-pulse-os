"use client";

import { Flame, Headphones, Music, Sun, Utensils, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import {
  getCurrentTimeConfig,
  getTimeOfDay,
  isPeakTime,
  TimeOfDay,
} from "./useTimeOfDaySystem";

export function TimeOfDayDisplay() {
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("evening");

  useEffect(() => {
    const update = () => setTimeOfDay(getTimeOfDay());
    update();
    const interval = setInterval(update, 60000);
    return () => clearInterval(interval);
  }, []);

  const config = getCurrentTimeConfig();
  const hour = new Date().getHours();
  const minute = new Date().getMinutes();
  const timeStr = `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;

  const isMorningCommute = isPeakTime("MORNING_COMMUTE");
  const isLunchHour = isPeakTime("LUNCH_HOUR");
  const isEveningChill = isPeakTime("EVENING_CHILL");
  const isLateNightFlow = isPeakTime("LATE_NIGHT_FLOW");

  return (
    <div
      className={`rounded-xl border p-3 text-xs font-mono transition-all duration-500 ${
        isMorningCommute
          ? "border-amber-400 bg-amber-50/15 shadow-lg shadow-amber-400/20"
          : isLunchHour
            ? "border-emerald-400 bg-emerald-50/15 shadow-lg shadow-emerald-400/20"
            : isEveningChill
              ? "border-sky-400 bg-sky-50/15 shadow-lg shadow-sky-400/20"
              : isLateNightFlow
                ? "border-fuchsia-400 bg-fuchsia-50/15 shadow-lg shadow-fuchsia-400/20"
                : "border-slate-700 bg-slate-800/50"
      }`}
    >
      <div className="flex items-center justify-between mb-2">
        <span className="font-bold text-white">{timeStr}</span>
        <span
          className={`rounded-full px-2 py-0.5 text-[9px] font-bold ${
            timeOfDay === "dawn"
              ? "bg-violet-500/25 text-violet-200"
              : timeOfDay === "morning"
                ? "bg-amber-500/25 text-amber-200"
                : timeOfDay === "noon"
                  ? "bg-emerald-500/25 text-emerald-200"
                  : timeOfDay === "evening"
                    ? "bg-sky-500/25 text-sky-200"
                    : timeOfDay === "night"
                      ? "bg-fuchsia-500/25 text-fuchsia-200"
                      : "bg-slate-500/25 text-slate-200"
          }`}
        >
          {timeOfDay.toUpperCase()}
        </span>
      </div>

      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <Sun className="h-3 w-3 text-amber-400" />
          <span className="text-slate-300">Current Theme</span>
        </div>
        <div className="grid grid-cols-3 gap-1 text-[8px]">
          <div className="rounded bg-white/10 p-1">
            <span className="text-slate-400">Primary</span>
            <div className="font-mono text-white text-[9px]">
              {config.displayTheme.primary.split(" ").slice(-1)[0] || config.displayTheme.primary}
            </div>
          </div>
          <div className="rounded bg-white/10 p-1">
            <span className="text-slate-400">Accent</span>
            <div
              className="font-mono text-[9px] font-bold"
              style={{ color: config.displayTheme.accent }}
            >
              {config.displayTheme.accent}
            </div>
          </div>
          <div className="rounded bg-white/10 p-1">
            <span className="text-slate-400">Events</span>
            <div className="font-mono text-[9px]">{config.specialEvents.length}</div>
          </div>
        </div>
      </div>

      {/* Peak Time Indicators */}
      <div className="mt-2 pt-2 border-t border-slate-700/50">
        <div className="flex gap-1">
          {isMorningCommute && (
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[8px] text-amber-300">
              <Zap className="h-2 w-2 inline mr-0.5" />
              MORNING COMMUTE
            </span>
          )}
          {isLunchHour && (
            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[8px] text-emerald-300">
              <Utensils className="h-2 w-2 inline mr-0.5" />
              LUNCH HOUR
            </span>
          )}
          {isEveningChill && (
            <span className="rounded bg-sky-500/20 px-1.5 py-0.5 text-[8px] text-sky-300">
              <Music className="h-2 w-2 inline mr-0.5" />
              EVENING CHILL
            </span>
          )}
          {isLateNightFlow && (
            <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-[8px] text-fuchsia-300">
              <Headphones className="h-2 w-2 inline mr-0.5" />
              NIGHT FLOW
            </span>
          )}
        </div>
      </div>

      {/* Greeting */}
      <div className="mt-2 pt-2 border-t border-slate-700/50">
        <div className="text-[9px] text-slate-400">Greeting</div>
        <div className="mt-0.5 text-sm font-mono text-cyan-200">
          {config.greeting.english}
        </div>
      </div>
    </div>
  );
}