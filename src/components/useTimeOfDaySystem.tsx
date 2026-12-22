"use client";

import { useEffect, useState } from "react";
import { LangMode } from "@/lib/types";

export type TimeOfDay = "dawn" | "morning" | "noon" | "evening" | "night" | "late_night";

export interface TimeOfDayConfig {
  period: TimeOfDay;
  displayTheme: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    cardBg: string;
  };
  sounds: {
    notification: string;
    ambient: string;
    greeting: string;
  };
  greeting: {
    pidgin: string;
    english: string;
  };
  specialEvents: string[];
  colorPalette: string[];
}

// Time-aware configurations for Nigerian Gen Z
const TIMELINE_CONFIGS: Record<TimeOfDay, TimeOfDayConfig> = {
  dawn: {
    period: "dawn",
    displayTheme: {
      primary: "bg-slate-900",
      secondary: "bg-slate-800",
      accent: "#7c3aed",
      background: "from-slate-950 to-slate-900",
      cardBg: "bg-slate-850/50",
    },
    sounds: {
      notification: "/sounds/dawn-chime.mp3",
      ambient: "/sounds/morning-rain.mp3",
      greeting: "/sounds/greeting-dawn.mp3",
    },
    greeting: {
      pidgin: "Early bird dey wake up! Time for morning gist",
      english: "Good early morning! Welcome to a new day of discovery",
    },
    specialEvents: ["Festival of Lights", "New Moon"],
    colorPalette: ["#7c3aed", "#a855f7", "#c084fc", "#e9d5ff"],
  },

  morning: {
    period: "morning",
    displayTheme: {
      primary: "bg-amber-50/10",
      secondary: "bg-amber-100/20",
      accent: "#eab308",
      background: "from-amber-50/10 to-yellow-50/10",
      cardBg: "bg-amber-50/5",
    },
    sounds: {
      notification: "/sounds/morning-bell.mp3",
      ambient: "/sounds/oil-drill-ambience.mp3",
      greeting: "/sounds/morning-motivation.mp3",
    },
    greeting: {
      pidgin: "Morning oh! Today dey get better vibes, go chase am!",
      english: "Good morning! Today is full of opportunities waiting for you",
    },
    specialEvents: ["Market Day", "Tech Breakfast", "News Roundup"],
    colorPalette: ["#eab308", "#facc15", "#fef08a", "#fde68a"],
  },

  noon: {
    period: "noon",
    displayTheme: {
      primary: "bg-emerald-50/15",
      secondary: "bg-emerald-100/25",
      accent: "#10b981",
      background: "from-emerald-50/10 to-teal-50/10",
      cardBg: "bg-emerald-50/10",
    },
    sounds: {
      notification: "/sounds/cash-register.mp3",
      ambient: "/sounds/traffic-horn-ambience.mp3",
      greeting: "/sounds/noon-cheer.mp3",
    },
    greeting: {
      pidgin: "EHey! Lunch time vibes - what's hot in the streets?",
      english: "Good midday! The city is buzzing with activity",
    },
    specialEvents: ["Lunch Rush", "Peak Trading", "Live Radio Shows"],
    colorPalette: ["#10b981", "#34d399", "#6ee7b7", "#a7f3d0"],
  },

  evening: {
    period: "evening",
    displayTheme: {
      primary: "bg-sky-50/15",
      secondary: "bg-sky-100/20",
      accent: "#0ea5e9",
      background: "from-slate-950 to-slate-900",
      cardBg: "bg-slate-800/60",
    },
    sounds: {
      notification: "/sounds/ding-dong.mp3",
      ambient: "/sounds/evening-market.mp3",
      greeting: "/sounds/evening-vibes.mp3",
    },
    greeting: {
      pidgin: "Evening dey come! Time for entertainment and chill vibes",
      english: "Good evening! Time to unwind and enjoy the latest content",
    },
    specialEvents: ["Music Flow", "Comedy Hour", "Live Debates", "Sunset Chat"],
    colorPalette: ["#0ea5e9", "#38bdf8", "#7dd3fc", "#bafcff"],
  },

  night: {
    period: "night",
    displayTheme: {
      primary: "bg-fuchsia-50/15",
      secondary: "bg-fuchsia-100/20",
      accent: "#ec4899",
      background: "from-slate-950 via-slate-900 to-fuchsia-950/20",
      cardBg: "bg-fuchsia-900/10",
    },
    sounds: {
      notification: "/sounds/ping.mp3",
      ambient: "/sounds/lofi-afrobeats.mp3",
      greeting: "/sounds/night-capitalize.mp3",
    },
    greeting: {
      pidgin: "Night owl dey! Late night gist and chill session active",
      english: "Good night! Deep thoughts and late-night insights await you",
    },
    specialEvents: ["Midnight Mix", "Deep Dives", "Late Night Research", "Stargazing"],
    colorPalette: ["#ec4899", "#f472b6", "#fbcfe8", "#fda4af"],
  },

  late_night: {
    period: "late_night",
    displayTheme: {
      primary: "bg-slate-900",
      secondary: "bg-slate-850",
      accent: "#8b5cf6",
      background: "from-slate-950 to-slate-900",
      cardBg: "bg-slate-850/60",
    },
    sounds: {
      notification: "/sounds/subtle-ping.mp3",
      ambient: "/sounds/late-night-radar.mp3",
      greeting: "/sounds/late-night-deep.mp3",
    },
    greeting: {
      pidgin: "Oya late pass! Time for deep dive analysis and insights",
      english: "Good late night! The system stays active with deep intelligence",
    },
    specialEvents: ["Night Shift Mode", "Deep Research", "Data Crunching", "Agent Rest Cycle"],
    colorPalette: ["#8b5cf6", "#a78bfa", "#c4b5fd", "#ddd6fe"],
  },
};

// Peak hours with unique experiences
const PEAK_TIMES = {
  MORNING_COMMUTE: { start: 7, end: 9, duration: "7-9 AM" },
  LUNCH_HOUR: { start: 12, end: 14, duration: "12-2 PM" },
  EVENING_CHILL: { start: 18, end: 21, duration: "6-9 PM" },
  LATE_NIGHT_FLOW: { start: 21, end: 23, duration: "9-11 PM" },
};

export function getTimeOfDay(): TimeOfDay {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 12) return "morning";
  if (hour >= 12 && hour < 17) return "noon";
  if (hour >= 17 && hour < 21) return "evening";
  if (hour >= 21 && hour < 23) return "night";
  return "late_night";
}

export function getCurrentTimeConfig(): TimeOfDayConfig {
  return TIMELINE_CONFIGS[getTimeOfDay()];
}

export function isPeakTime(type: keyof typeof PEAK_TIMES): boolean {
  const hour = new Date().getHours();
  const peak = PEAK_TIMES[type];
  return hour >= peak.start && hour < peak.end;
}

export function playAmbientSound(sound: string): void {
  if (typeof window === "undefined") return;
  const audio = new Audio(sound);
  audio.volume = 0.3;
  audio.loop = true;
  audio.play().catch(() => {});
}

export function playNotificationSound(sound: string): void {
  if (typeof window === "undefined") return;
  const audio = new Audio(sound || "/sounds/notification.mp3");
  audio.volume = 0.5;
  audio.play().catch(() => {});
}

// Custom hook for time-aware UI
export function useTimeOfDaySystem() {
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>("evening");

  useEffect(() => {
    const updateTime = () => {
      setTimeOfDay(getTimeOfDay());
    };

    updateTime();
    const interval = setInterval(updateTime, 60000);

    return () => clearInterval(interval);
  }, []);

  const config = TIMELINE_CONFIGS[timeOfDay];
  const hour = new Date().getHours();

  return {
    timeOfDay,
    config,
    isPeak: {
      morningCommute: isPeakTime("MORNING_COMMUTE"),
      lunchHour: isPeakTime("LUNCH_HOUR"),
      eveningChill: isPeakTime("EVENING_CHILL"),
      lateNightFlow: isPeakTime("LATE_NIGHT_FLOW"),
    },
    currentHour: hour,
    specialEvents: config.specialEvents,
  };
}

// Generate time-aware greeting
export function getTimeGreeting(lang: LangMode = "EN"): string {
  const config = getCurrentTimeConfig();
  return lang === "PIDGIN" ? config.greeting.pidgin : config.greeting.english;
}

// Get time-specific animation variants
export function getTimeAnimation(duration: number = 2000): object {
  const timeOfDay = getTimeOfDay();
  
  const variants = {
    dawn: { opacity: 0, y: 20, rotate: 5 },
    morning: { opacity: 0, y: -10 },
    noon: { opacity: 1, scale: 1, rotate: 0 },
    evening: { opacity: 0, y: 10 },
    night: { opacity: 0, y: -5, rotate: -5 },
    late_night: { opacity: 0, y: 5 },
  };

  return {
    initial: variants[timeOfDay],
    animate: { opacity: 1, y: 0, rotate: 0, scale: 1 },
    transition: { duration: duration / 1000, ease: "easeOut" },
  };
}

// Custom hook for ambient background sounds
export function useAmbientSound(enabled: boolean = true) {
  const [audio, setAudio] = useState<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);

  useEffect(() => {
    if (!enabled || typeof window === "undefined") return;

    const audioElement = new Audio("/sounds/time-aware-ambience.mp3");
    audioElement.volume = 0.15;
    audioElement.loop = true;
    setAudio(audioElement);

    const handleUserInteraction = () => {
      if (!isPlaying) {
        audioElement.play().then(() => setIsPlaying(true)).catch(() => {});
      }
      document.removeEventListener("click", handleUserInteraction);
    };

    document.addEventListener("click", handleUserInteraction);

    return () => {
      audioElement.pause();
      audioElement.currentTime = 0;
      document.removeEventListener("click", handleUserInteraction);
    };
  }, [enabled]);

  return { isPlaying, play: () => audio?.play(), pause: () => { audio?.pause(); setIsPlaying(false); } };
}

// Hook for time-aware notifications
export function useTimeAwareNotifications() {
  const { timeOfDay, config } = useTimeOfDaySystem();

  const notifyWithTimeContext = (title: string, body: string) => {
    const timeGreeting = getTimeGreeting();
    const fullBody = `${timeGreeting}\n\n${body}`;
    
    if (typeof window !== "undefined" && "Notification" in window) {
      if (Notification.permission === "granted") {
        new Notification(title, { body: fullBody });
      }
    }
    
    console.log(`[${timeOfDay.toUpperCase()}] ${title}: ${body}`);
  };

  return { notifyWithTimeContext, timeOfDay, config };
}