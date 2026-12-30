export interface RankInfo {
  level: number;
  title: string;
  badge: string;
  nextXp: number;
  progressPct: number;
  colorClass: string;
}

export interface WatClock {
  hour: number;
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
  dateKey: string;   // YYYY-MM-DD in Africa/Lagos
  period: "MORNING" | "AFTERNOON" | "EVENING" | "NIGHT";
  isMarketHours: boolean;
  label: string;
}

export function getWatClock(now = new Date()): WatClock {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Lagos",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hour12: false,
    weekday: "short",
  }).formatToParts(now);

  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const year = get("year") || String(now.getFullYear());
  const month = get("month") || "01";
  const day = get("day") || "01";
  const rawHour = parseInt(get("hour") || String(now.getHours()), 10);
  const hour = rawHour === 24 ? 0 : rawHour;
  const wd = get("weekday").toLowerCase();
  const wdMap: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
  const dayOfWeek = wdMap[wd.slice(0, 3)] ?? now.getDay();

  const period: WatClock["period"] =
    hour >= 5 && hour < 12
      ? "MORNING"
      : hour >= 12 && hour < 17
      ? "AFTERNOON"
      : hour >= 17 && hour < 20
      ? "EVENING"
      : "NIGHT";

  const isMarketHours = hour >= 7 && hour < 19 && dayOfWeek !== 0;

  return {
    hour,
    dayOfWeek,
    dateKey: `${year}-${month}-${day}`,
    period,
    isMarketHours,
    label:
      period === "MORNING"
        ? "Morning Rush"
        : period === "AFTERNOON"
        ? "Midday Hustle"
        : period === "EVENING"
        ? "Evening Watch"
        : "Night Watch",
  };
}

export function getRankInfo(xp: number): RankInfo {
  const safeXp = Math.max(0, Math.floor(xp));
  const level = Math.floor(safeXp / 50) + 1;
  if (safeXp >= 500) {
    return {
      level,
      title: "NAIJA PULSE LEGEND",
      badge: "LEGEND",
      nextXp: 1000,
      progressPct: Math.min(100, Math.round(((safeXp - 500) / 500) * 100)),
      colorClass: "text-fuchsia-300",
    };
  }
  if (safeXp >= 250) {
    return {
      level,
      title: "SENTINEL RADAR BOSS",
      badge: "COMMANDER",
      nextXp: 500,
      progressPct: Math.round(((safeXp - 250) / 250) * 100),
      colorClass: "text-amber-300",
    };
  }
  if (safeXp >= 120) {
    return {
      level,
      title: "AREA COMMANDER",
      badge: "VERIFIER",
      nextXp: 250,
      progressPct: Math.round(((safeXp - 120) / 130) * 100),
      colorClass: "text-cyan-300",
    };
  }
  if (safeXp >= 40) {
    return {
      level,
      title: "STREET SCOUT",
      badge: "SCOUT",
      nextXp: 120,
      progressPct: Math.round(((safeXp - 40) / 80) * 100),
      colorClass: "text-emerald-300",
    };
  }
  return {
    level,
    title: "JJC ROOKIE",
    badge: "ROOKIE",
    nextXp: 40,
    progressPct: Math.round((safeXp / 40) * 100),
    colorClass: "text-slate-300",
  };
}

export async function celebrateXp(levelUp = false) {
  if (typeof window === "undefined") return;
  try {
    const confetti = (await import("canvas-confetti")).default;
    confetti({
      particleCount: levelUp ? 85 : 35,
      spread: levelUp ? 80 : 55,
      origin: { y: 0.72 },
      colors: ["#10b981", "#22d3ee", "#f59e0b", "#d946ef"],
    });
  } catch {}
}

export async function awardServerXp(
  actionKey: string,
  amount: number,
  meta?: { state?: string; town?: string }
): Promise<{
  ok: boolean;
  requiresAuth?: boolean;
  awarded?: number;
  alreadyClaimed?: boolean;
  user?: {
    id: string;
    username: string;
    xp: number;
    streak: number;
    missionsDone: string[];
    state: string;
    town: string;
  };
  rank?: RankInfo;
}> {
  try {
    const res = await fetch("/api/xp/award", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ actionKey, amount, ...meta }),
    });
    const data = await res.json();
    if (res.status === 401) {
      return { ok: false, requiresAuth: true };
    }
    if (res.ok && data.ok) {
      if ((data.awarded ?? 0) > 0) {
        void celebrateXp(Boolean(data.leveledUp));
      }
      return data;
    }
    return { ok: false };
  } catch {
    return { ok: false };
  }
}
