"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import confetti from "canvas-confetti";
import {
  AlarmClock,
  BellRing,
  Bot,
  CalendarClock,
  CheckCircle2,
  Clock,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
} from "lucide-react";
import { useAuth, useGeo, useNotifications } from "@/contexts";
import { awardServerXp } from "@/lib/xp-engine";
import { triggerBackgroundNotification } from "@/lib/media-session-lock";
import { ShareCardButton } from "./SocialShareCard";

export interface PlannerTask {
  id: string;
  title: string;
  time: string; // "HH:MM" 24h
  category: "Hustle" | "Transit" | "Call" | "Errand" | "Self-Care";
  notifyBeforeMin: 0 | 5 | 15;
  done: boolean;
  notifiedUpcoming?: boolean;
  notifiedLate?: boolean;
}

const STORAGE_KEY = "np_pa_day_planner_v1";
const PA_MEMORY_KEY = "np_pa_memory_v1";
const PA_HISTORY_KEY = "np_pa_history_v1";

type PaAction =
  | { type: "schedule_task"; title: string; time?: string; category?: PlannerTask["category"]; notifyBeforeMin?: 0 | 5 | 15 }
  | { type: "complete_task"; titleMatch: string }
  | { type: "delete_task"; titleMatch: string }
  | { type: "remember_fact"; fact: string }
  | { type: "forget_fact"; factMatch: string }
  | { type: "auto_plan_day" };

function parseTimeToMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(":").map((n) => parseInt(n, 10));
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

function getWatNowMinutes(clock: string): number {
  const parts = clock.split(":");
  const h = parseInt(parts[0] || "12", 10);
  const m = parseInt(parts[1] || "0", 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return 12 * 60;
  return h * 60 + m;
}

export function AgenticPaGreetingAndPlanner({
  lagosClock,
  lang,
  usdNgn,
  flightsCount,
  newsCount,
  cityFallback,
}: {
  lagosClock: string;
  lang: "EN" | "PIDGIN";
  usdNgn: number;
  flightsCount: number;
  newsCount: number;
  cityFallback: { name: string; temperatureC?: number | null };
}) {
  const { user, setUser } = useAuth();
  const { locationIntel } = useGeo();
  const { pushToast } = useNotifications();

  const town = locationIntel?.town || locationIntel?.city || cityFallback.name;
  const state = (locationIntel?.state || "Nigeria").replace(/\s+state$/i, "").trim();
  const bossName = user ? `@${user.username}` : "Boss";

  // Agentic PA Command Bar + Persistent Memory & History
  const [paInput, setPaInput] = useState("");
  const [paReply, setPaReply] = useState<string | null>(null);
  const [paThought, setPaThought] = useState<string | null>(null);
  const [paBusy, setPaBusy] = useState(false);
  const [memories, setMemories] = useState<string[]>([]);
  const [paHistory, setPaHistory] = useState<Array<{ role: "user" | "pa"; text: string }>>([]);
  const [memoryOpen, setMemoryOpen] = useState(false);

  // Day Planner
  const [plannerOpen, setPlannerOpen] = useState(true);
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newTime, setNewTime] = useState("10:00");
  const [newCat, setNewCat] = useState<PlannerTask["category"]>("Hustle");
  const [newNotifyMin, setNewNotifyMin] = useState<0 | 5 | 15>(5);
  const [aiPlanning, setAiPlanning] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PlannerTask[];
        if (Array.isArray(parsed)) setTasks(parsed);
      }
      const rawMem = localStorage.getItem(PA_MEMORY_KEY);
      if (rawMem) {
        const parsedMem = JSON.parse(rawMem) as string[];
        if (Array.isArray(parsedMem)) setMemories(parsedMem);
      }
      const rawHist = localStorage.getItem(PA_HISTORY_KEY);
      if (rawHist) {
        const parsedHist = JSON.parse(rawHist) as Array<{ role: "user" | "pa"; text: string }>;
        if (Array.isArray(parsedHist)) setPaHistory(parsedHist.slice(-12));
      }
    } catch {}
  }, []);

  const persistMemories = (next: string[]) => {
    const deduped = Array.from(new Set(next.map((m) => m.trim()).filter(Boolean))).slice(0, 30);
    setMemories(deduped);
    try {
      localStorage.setItem(PA_MEMORY_KEY, JSON.stringify(deduped));
    } catch {}
  };

  const persistHistory = (next: Array<{ role: "user" | "pa"; text: string }>) => {
    const trimmed = next.slice(-12);
    setPaHistory(trimmed);
    try {
      localStorage.setItem(PA_HISTORY_KEY, JSON.stringify(trimmed));
    } catch {}
  };

  const persistTasks = (next: PlannerTask[]) => {
    const sorted = [...next].sort((a, b) => parseTimeToMinutes(a.time) - parseTimeToMinutes(b.time));
    setTasks(sorted);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(sorted));
    } catch {}
  };

  // Real-time Scheduler: fires Upcoming & Overdue ("Not on time") notifications via Sonner + Background SW
  useEffect(() => {
    if (tasks.length === 0) return;
    const checkSchedule = () => {
      const nowMins = getWatNowMinutes(lagosClock);
      let changed = false;
      const updated = tasks.map((t) => {
        if (t.done) return t;
        const targetMins = parseTimeToMinutes(t.time);
        const diff = targetMins - nowMins; // positive = upcoming, negative = late

        if (diff <= t.notifyBeforeMin && diff >= 0 && !t.notifiedUpcoming) {
          changed = true;
          const title = `⏰ Upcoming Task (${t.time} WAT)`;
          const body = `${t.title} · ${t.category} in ${town}`;
          pushToast(title, body, "amber");
          void triggerBackgroundNotification(title, body, `upcoming-${t.id}`);
          return { ...t, notifiedUpcoming: true };
        }
        if (diff <= -2 && !t.notifiedLate) {
          changed = true;
          const title = `🚨 Running Late (${Math.abs(diff)}m overdue)`;
          const body = `You are not on time for: "${t.title}" (scheduled ${t.time} WAT)`;
          pushToast(title, body, "violet");
          void triggerBackgroundNotification(title, body, `late-${t.id}`);
          return { ...t, notifiedLate: true };
        }
        return t;
      });
      if (changed) persistTasks(updated);
    };

    const timer = setInterval(checkSchedule, 15_000);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasks, lagosClock, town]);

  const greetingHeadline = useMemo(() => {
    const hr = parseInt(lagosClock.split(":")[0] || "12", 10);
    if (lang === "PIDGIN") {
      if (hr < 12) return `GOOD MORNING, ${bossName.toUpperCase()}! YOUR PA DEY ACTIVE!`;
      if (hr < 17) return `GOOD AFTERNOON, ${bossName.toUpperCase()}! HUSTLE DEY PAY!`;
      if (hr < 21) return `GOOD EVENING, ${bossName.toUpperCase()}! AREA DEY UNDER WATCH!`;
      return `NIGHT SHIFT OPS, ${bossName.toUpperCase()}! STAY SHARP!`;
    }
    if (hr < 12) return `GOOD MORNING, ${bossName.toUpperCase()} — YOUR AI PA IS ONLINE`;
    if (hr < 17) return `GOOD AFTERNOON, ${bossName.toUpperCase()} — REAL-TIME PA BRIEF`;
    if (hr < 21) return `GOOD EVENING, ${bossName.toUpperCase()} — NIGHTFALL PA OPS`;
    return `LATE NIGHT PA OPS, ${bossName.toUpperCase()} — 24/7 MONITORING`;
  }, [lagosClock, lang, bossName]);

  const speakBriefing = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const pending = tasks.filter((t) => !t.done);
    const nextTask = pending[0];
    const script = `Good day ${user ? user.username : "Boss"}. You are in ${town}, ${state}. Weather is ${
      locationIntel?.weather?.temperatureC ?? cityFallback.temperatureC ?? 30
    } degrees Celsius. Dollar is ${usdNgn} Naira. You have ${pending.length} pending tasks today${
      nextTask ? `, starting with ${nextTask.title} at ${nextTask.time}` : ""
    }.`;
    const utter = new SpeechSynthesisUtterance(script);
    utter.rate = 1.02;
    window.speechSynthesis.speak(utter);
  };

  const addTask = (e?: React.FormEvent) => {
    e?.preventDefault();
    const clean = newTitle.trim();
    if (!clean) return;
    const task: PlannerTask = {
      id: `tsk-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      title: clean,
      time: newTime || "12:00",
      category: newCat,
      notifyBeforeMin: newNotifyMin,
      done: false,
    };
    persistTasks([...tasks, task]);
    setNewTitle("");
    pushToast("📅 Task Scheduled", `${task.title} at ${task.time} WAT (alerts armed)`, "emerald");
  };

  const toggleDone = async (id: string) => {
    const target = tasks.find((t) => t.id === id);
    const nextDone = target ? !target.done : true;
    persistTasks(tasks.map((t) => (t.id === id ? { ...t, done: nextDone } : t)));
    if (nextDone) {
      try {
        confetti({ particleCount: 28, spread: 50, origin: { y: 0.35 } });
      } catch {}
      if (user) {
        const res = await awardServerXp(`planner:${id}`, 15, { state, town });
        if (res.user) setUser(res.user);
      }
    }
  };

  const deleteTask = (id: string) => {
    persistTasks(tasks.filter((t) => t.id !== id));
  };

  const aiAutoPlanDay = async () => {
    setAiPlanning(true);
    try {
      const hr = parseInt(lagosClock.split(":")[0] || "8", 10);
      const baseHr = Math.min(20, Math.max(7, hr));
      const pad = (n: number) => `${String(n % 24).padStart(2, "0")}:00`;
      const generated: PlannerTask[] = [
        {
          id: `ai-1-${Date.now()}`,
          title: `Check ${town} morning traffic & fuel prices before moving`,
          time: pad(baseHr),
          category: "Transit",
          notifyBeforeMin: 5,
          done: false,
        },
        {
          id: `ai-2-${Date.now()}`,
          title: `Deep focus hustle block & client follow-ups (${state})`,
          time: pad(baseHr + 2),
          category: "Hustle",
          notifyBeforeMin: 15,
          done: false,
        },
        {
          id: `ai-3-${Date.now()}`,
          title: "Midday Ground Truth check (NEPA, market & street drops)",
          time: pad(baseHr + 4),
          category: "Errand",
          notifyBeforeMin: 5,
          done: false,
        },
        {
          id: `ai-4-${Date.now()}`,
          title: "Evening wrap-up, XP missions & Detty Dec chill",
          time: pad(Math.min(22, baseHr + 7)),
          category: "Self-Care",
          notifyBeforeMin: 15,
          done: false,
        },
      ];
      persistTasks([...tasks, ...generated]);
      try {
        confetti({ particleCount: 35, spread: 60, origin: { y: 0.35 } });
      } catch {}
      pushToast("🤖 AI Day Plan Ready", `Added 4 smart time-blocked tasks for ${town}!`, "cyan");
    } finally {
      setAiPlanning(false);
    }
  };

  const runPaCommand = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = paInput.trim();
    if (!q || paBusy) return;
    setPaBusy(true);
    setPaInput("");

    // Natural-language task/reminder parser: "remind me at 14:30 to ..."
    const remindMatch = q.match(/(?:remind|schedule|plan|add)\b.*?\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b(?:.*?\bto\b)?\s*(.+)/i);
    if (remindMatch) {
      let hh = parseInt(remindMatch[1], 10);
      const mm = remindMatch[2] || "00";
      const ampm = (remindMatch[3] || "").toLowerCase();
      if (ampm === "pm" && hh < 12) hh += 12;
      if (ampm === "am" && hh === 12) hh = 0;
      const timeStr = `${String(hh % 24).padStart(2, "0")}:${mm}`;
      const taskTitle = remindMatch[4]?.trim() || q;
      persistTasks([
        ...tasks,
        {
          id: `pa-${Date.now()}`,
          title: taskTitle,
          time: timeStr,
          category: "Hustle",
          notifyBeforeMin: 5,
          done: false,
        },
      ]);
      setPaReply(`✅ Scheduled "${taskTitle}" for ${timeStr} WAT. I'll alert you 5m before & if you're running late!`);
      setPaBusy(false);
      return;
    }

    if (/plan my day/i.test(q)) {
      await aiAutoPlanDay();
      setPaReply(`🤖 Generated your smart ${town} Day Plan with automatic reminders below!`);
      setPaBusy(false);
      return;
    }

    const needsTools = /\b(remind|schedule|remember|add task|route|directions|bypass|weather alert)\b/i.test(q);

    try {
      if (!needsTools) {
        const streamRes = await fetch("/api/pa-stream", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            input: q,
            bossName,
            city: town,
            state,
            lagosClock,
            tempC: locationIntel?.weather?.temperatureC ?? cityFallback.temperatureC ?? 30,
            usAqi: locationIntel?.airQuality?.usAqi ?? null,
            usdNgn,
            memories,
            history: paHistory,
          }),
        });
        if (streamRes.ok && streamRes.body) {
          const reader = streamRes.body.getReader();
          const decoder = new TextDecoder();
          let streamed = "";
          setPaThought(`Digital Twin streaming live for ${town}, ${state}...`);
          while (true) {
            const { value, done } = await reader.read();
            if (done) break;
            streamed += decoder.decode(value, { stream: true });
            setPaReply(streamed);
          }
          if (streamed.trim()) {
            persistHistory([...paHistory, { role: "user", text: q }, { role: "pa", text: streamed.trim() }]);
            setPaBusy(false);
            return;
          }
        }
      }

      const res = await fetch("/api/ai-brain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "pa",
          input: q,
          bossName,
          city: town,
          state,
          lagosClock,
          tempC: locationIntel?.weather?.temperatureC ?? cityFallback.temperatureC ?? 30,
          usAqi: null,
          usdNgn,
          flightsCount,
          newsCount,
          memories,
          tasks: tasks.map((t) => ({ id: t.id, title: t.title, time: t.time, category: t.category, done: t.done })),
          history: paHistory,
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as {
          reply?: string;
          thought?: string | null;
          actions?: PaAction[];
        };
        const replyText = d.reply || `Noted, ${bossName}. Monitoring ${town} live for you!`;
        setPaReply(replyText);
        setPaThought(d.thought || null);
        persistHistory([...paHistory, { role: "user", text: q }, { role: "pa", text: replyText }]);

        // Execute agentic tool actions returned by the PA brain
        if (Array.isArray(d.actions) && d.actions.length > 0) {
          let nextTasks = [...tasks];
          let nextMems = [...memories];
          let tasksChanged = false;
          let memsChanged = false;

          for (const act of d.actions) {
            if (act.type === "schedule_task" && act.title) {
              nextTasks.push({
                id: `pa-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                title: act.title,
                time: act.time || "12:00",
                category: act.category || "Hustle",
                notifyBeforeMin: act.notifyBeforeMin ?? 5,
                done: false,
              });
              tasksChanged = true;
              pushToast("📅 PA Scheduled", `${act.title} at ${act.time || "12:00"} WAT`, "emerald");
            } else if (act.type === "complete_task" && act.titleMatch) {
              const needle = act.titleMatch.toLowerCase();
              nextTasks = nextTasks.map((t) =>
                t.title.toLowerCase().includes(needle) ? { ...t, done: true } : t
              );
              tasksChanged = true;
              pushToast("✅ PA Completed Task", `Marked "${act.titleMatch}" done`, "emerald");
            } else if (act.type === "delete_task" && act.titleMatch) {
              const needle = act.titleMatch.toLowerCase();
              nextTasks = nextTasks.filter((t) => !t.title.toLowerCase().includes(needle));
              tasksChanged = true;
            } else if (act.type === "remember_fact" && act.fact) {
              nextMems.push(act.fact);
              memsChanged = true;
              pushToast("🧠 PA Remembered", act.fact, "cyan");
            } else if (act.type === "forget_fact" && act.factMatch) {
              const needle = act.factMatch.toLowerCase();
              nextMems = nextMems.filter((m) => !m.toLowerCase().includes(needle));
              memsChanged = true;
            } else if (act.type === "auto_plan_day") {
              await aiAutoPlanDay();
            }
          }

          if (tasksChanged) persistTasks(nextTasks);
          if (memsChanged) persistMemories(nextMems);
        }
      } else {
        setPaReply(`Noted, ${bossName} — live telemetry in ${town}, ${state} is synced.`);
      }
    } catch {
      setPaReply(`PA ready in ${town}, ${state} — ask me to schedule a task or check live street pulse!`);
    } finally {
      setPaBusy(false);
    }
  };

  const nowMins = getWatNowMinutes(lagosClock);
  const doneCount = tasks.filter((t) => t.done).length;

  return (
    <section className="rounded-2xl border border-emerald-500/35 bg-gradient-to-br from-slate-950 via-emerald-950/20 to-cyan-950/25 p-4 shadow-2xl space-y-3">
      {/* Executive PA Greeting Top Row */}
      <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider text-emerald-300">
            <Bot className="h-4 w-4 text-cyan-400 animate-pulse" />
            <span>{greetingHeadline}</span>
          </div>
          <p className="mt-1 font-mono text-[11px] text-slate-300">
            {locationIntel
              ? `📍 ${locationIntel.pinpoint ? `${locationIntel.pinpoint} · ` : ""}${town}, ${
                  locationIntel.lga ? `${locationIntel.lga}, ` : ""
                }${state} (${locationIntel.lat.toFixed(5)}, ${locationIntel.lng.toFixed(5)}) · ${
                  locationIntel.weather?.temperatureC ?? "--"
                }°C · AQI ${locationIntel.airQuality?.usAqi ?? "--"}`
              : `📍 ${town} · ${cityFallback.temperatureC ?? 30}°C · Detecting exact street & building...`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <button
            type="button"
            onClick={speakBriefing}
            className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/50 bg-cyan-500/15 px-2.5 py-1 font-bold text-cyan-200 hover:bg-cyan-500/25"
            title="Hear your PA morning/day briefing aloud"
          >
            <Volume2 className="h-3.5 w-3.5" /> SPEAK BRIEF
          </button>
          <button
            type="button"
            onClick={() => {
              try {
                confetti({ particleCount: 55, spread: 80, origin: { y: 0.35 } });
              } catch {}
            }}
            className="rounded-lg border border-fuchsia-400/50 bg-gradient-to-r from-fuchsia-500/25 via-amber-500/20 to-emerald-500/25 px-2.5 py-1 font-extrabold text-amber-200 hover:scale-105 transition"
          >
            🎄 DETTY DEC 2026 🎉
          </button>
          <ShareCardButton
            compact
            payload={{
              badge: "NAIJA PULSE OS · DEC 2026",
              title: `Live Pulse in ${town}, ${state}`,
              subtitle: `USD/NGN ₦${usdNgn.toLocaleString()} · ${flightsCount} Flights`,
              body: `Checking live roads, NEPA, market prices & AI PA Day Planner on Naija Pulse OS.`,
              location: `${town}, ${state}`,
            }}
          />
          <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-emerald-200">
            💵 ₦{usdNgn.toLocaleString()}
          </span>
          <span className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-cyan-200">
            ✈ {flightsCount}
          </span>
          <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-amber-200">
            📰 {newsCount}
          </span>
        </div>
      </div>

      {/* Agentic AI PA Command Bar */}
      <form onSubmit={(e) => void runPaCommand(e)} className="flex flex-col gap-2 sm:flex-row">
        <div className="relative flex-1">
          <Sparkles className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-fuchsia-400" />
          <input
            type="text"
            value={paInput}
            onChange={(e) => setPaInput(e.target.value)}
            placeholder={`Ask your PA anything or say "Remind me at 4pm to check Head Bridge"...`}
            className="w-full rounded-xl border border-cyan-500/35 bg-slate-950/90 py-2 pl-9 pr-3 font-mono text-[11px] text-white placeholder:text-slate-500 focus:border-fuchsia-400 focus:outline-none"
          />
        </div>
        <div className="flex gap-1.5">
          <button
            type="submit"
            disabled={paBusy || !paInput.trim()}
            className="inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 px-3 py-2 font-mono text-[10px] font-bold text-slate-950 disabled:opacity-45"
          >
            <Send className="h-3.5 w-3.5" /> {paBusy ? "..." : "ASK PA"}
          </button>
          <button
            type="button"
            onClick={() => setMemoryOpen((o) => !o)}
            className="inline-flex items-center gap-1 rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/15 px-2.5 py-2 font-mono text-[10px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/25"
            title="View PA Long-Term Memory"
          >
            🧠 MEM ({memories.length})
          </button>
          <button
            type="button"
            onClick={() => setPlannerOpen((o) => !o)}
            className="inline-flex items-center gap-1 rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-2 font-mono text-[10px] font-bold text-amber-200 hover:bg-amber-500/25"
          >
            <CalendarClock className="h-3.5 w-3.5" />
            DAY PLANNER ({tasks.length})
          </button>
        </div>
      </form>

      {paBusy && (
        <div className="relative overflow-hidden rounded-2xl border border-fuchsia-400/60 bg-gradient-to-r from-slate-950 via-fuchsia-950/40 to-cyan-950/40 px-4 py-3 shadow-[0_0_28px_rgba(217,70,239,0.35)] space-y-2">
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="flex items-center gap-2 font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-fuchsia-300 to-emerald-300 animate-pulse">
              <Sparkles className="h-4 w-4 text-fuchsia-400 animate-spin" />
              ✨ NAIJA AI SWARM REASONING...
            </span>
            <span className="rounded-full bg-fuchsia-500/20 border border-fuchsia-400/40 px-2 py-0.5 text-[10px] font-bold text-fuchsia-200 animate-pulse">
              LIVE
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900/90 p-0.5">
            <div className="h-full w-full animate-pulse rounded-full bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-emerald-400" />
          </div>
        </div>
      )}

      {memoryOpen && (
        <div className="rounded-xl border border-fuchsia-400/35 bg-slate-950/90 px-3 py-2.5 font-mono text-[10px] text-fuchsia-100 space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="font-bold text-fuchsia-300">🧠 PA LONG-TERM MEMORY ({memories.length})</span>
            {memories.length > 0 && (
              <button
                type="button"
                onClick={() => persistMemories([])}
                className="text-[9px] text-rose-300 hover:text-rose-200"
              >
                Clear All
              </button>
            )}
          </div>
          {memories.length === 0 ? (
            <div className="text-slate-400 text-[10px]">
              No saved memories yet. Tell your PA things like &quot;Remember I prefer morning workouts&quot; or &quot;I work in Lagos&quot;.
            </div>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {memories.map((m, idx) => (
                <span
                  key={`${m}-${idx}`}
                  className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-400/30 bg-fuchsia-500/10 px-2 py-0.5 text-[10px]"
                >
                  {m}
                  <button
                    type="button"
                    onClick={() => persistMemories(memories.filter((_, i) => i !== idx))}
                    className="text-slate-400 hover:text-rose-300 ml-1"
                  >
                    ✕
                  </button>
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {paReply && (
        <div className="rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/10 px-3 py-2 font-mono text-[11px] text-fuchsia-100 space-y-1">
          {paThought && (
            <div className="text-[9px] text-cyan-300/80 italic">
              ⚡ Reasoning: {paThought}
            </div>
          )}
          <div className="flex items-start justify-between gap-2">
            <span className="whitespace-pre-line">🤖 {paReply}</span>
            <button type="button" onClick={() => setPaReply(null)} className="text-slate-400 hover:text-white text-xs shrink-0">
              ✕
            </button>
          </div>
        </div>
      )}

      {/* Premium Day Planner with Off-Site & Late ("Not on Time") Alerts */}
      {plannerOpen && (
        <div className="rounded-2xl border border-amber-500/30 bg-slate-950/85 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase text-amber-300">
              <AlarmClock className="h-4 w-4 text-amber-400" />
              <span>SMART DAY PLANNER · {doneCount}/{tasks.length} COMPLETED</span>
              <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[8px] text-emerald-300">
                🔔 NOTIFIES WHEN LATE OR OFF-SITE
              </span>
            </div>
            <button
              type="button"
              disabled={aiPlanning}
              onClick={() => void aiAutoPlanDay()}
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-fuchsia-500/25 to-cyan-500/25 border border-fuchsia-400/40 px-2.5 py-1 font-mono text-[9px] font-bold text-fuchsia-200 hover:opacity-90"
            >
              <Wand2 className="h-3 w-3" /> {aiPlanning ? "PLANNING..." : "AI AUTO-PLAN MY DAY"}
            </button>
          </div>

          {/* Add Task Row */}
          <form onSubmit={addTask} className="grid grid-cols-1 gap-1.5 sm:grid-cols-12 font-mono text-[10px]">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Add task (e.g. Deliver order, Call supplier, Beat traffic)..."
              className="sm:col-span-5 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
            <input
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-cyan-200"
            />
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as PlannerTask["category"])}
              className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-amber-200"
            >
              <option value="Hustle">💼 Hustle</option>
              <option value="Transit">🚗 Transit</option>
              <option value="Call">📞 Call</option>
              <option value="Errand">🛒 Errand</option>
              <option value="Self-Care">🌙 Chill</option>
            </select>
            <select
              value={newNotifyMin}
              onChange={(e) => setNewNotifyMin(parseInt(e.target.value, 10) as 0 | 5 | 15)}
              className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-emerald-200"
              title="Notify me before"
            >
              <option value={0}>🔔 Exact time</option>
              <option value={5}>🔔 5m before</option>
              <option value={15}>🔔 15m before</option>
            </select>
            <button
              type="submit"
              className="sm:col-span-1 inline-flex items-center justify-center rounded-lg bg-amber-400 px-2 py-1.5 font-bold text-slate-950 hover:bg-amber-300"
              title="Add to Day Planner"
            >
              <Plus className="h-4 w-4" />
            </button>
          </form>

      {paBusy && (
        <div className="relative overflow-hidden rounded-2xl border border-fuchsia-400/60 bg-gradient-to-r from-slate-950 via-fuchsia-950/40 to-cyan-950/40 px-4 py-3 shadow-[0_0_28px_rgba(217,70,239,0.35)] space-y-2">
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="flex items-center gap-2 font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-fuchsia-300 to-emerald-300 animate-pulse">
              <Sparkles className="h-4 w-4 text-fuchsia-400 animate-spin" />
              ✨ NAIJA AI SWARM REASONING...
            </span>
            <span className="rounded-full bg-fuchsia-500/20 border border-fuchsia-400/40 px-2 py-0.5 text-[10px] font-bold text-fuchsia-200 animate-pulse">
              LIVE
            </span>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900/90 p-0.5">
            <div className="h-full w-full animate-pulse rounded-full bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-emerald-400" />
          </div>
        </div>
      )}

          {/* Task List */}
          {tasks.length === 0 ? (
            <p className="py-2 text-center font-mono text-[10px] text-slate-500">
              No tasks yet — add one above or click <strong className="text-fuchsia-300">AI AUTO-PLAN MY DAY</strong>!
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
              <AnimatePresence>
                {tasks.map((t) => {
                  const isLate = !t.done && parseTimeToMinutes(t.time) < nowMins - 1;
                  return (
                    <motion.div
                      key={t.id}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0 }}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 font-mono text-[10px] ${
                        t.done
                          ? "border-emerald-500/30 bg-emerald-500/10 text-slate-400 line-through"
                          : isLate
                            ? "border-rose-500/60 bg-rose-500/15 text-rose-100"
                            : "border-slate-800 bg-slate-900/80 text-white"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => void toggleDone(t.id)}
                        className="flex items-center gap-2 min-w-0 text-left flex-1"
                      >
                        <CheckCircle2
                          className={`h-4 w-4 shrink-0 ${
                            t.done ? "text-emerald-400" : isLate ? "text-rose-400 animate-pulse" : "text-slate-500"
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="truncate font-bold">{t.title}</div>
                          <div className="flex flex-wrap items-center gap-1.5 text-[8px] text-slate-400">
                            <span className="inline-flex items-center gap-0.5 text-cyan-300">
                              <Clock className="h-2.5 w-2.5" /> {t.time} WAT
                            </span>
                            <span>· {t.category}</span>
                            <span className="inline-flex items-center gap-0.5 text-amber-300">
                              <BellRing className="h-2.5 w-2.5" /> -{t.notifyBeforeMin}m
                            </span>
                            {isLate && (
                              <span className="rounded bg-rose-500/30 px-1 text-rose-200 font-bold">
                                LATE / NOT ON TIME
                              </span>
                            )}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteTask(t.id)}
                        className="rounded p-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300"
                        title="Delete task"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
