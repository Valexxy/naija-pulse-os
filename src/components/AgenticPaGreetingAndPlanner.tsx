"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { LangMode } from "@/lib/types";
import { tStrings } from "@/lib/naija-i18n";
import { speakAloud } from "@/lib/tts";
import { motion, AnimatePresence } from "motion/react";
import confetti from "canvas-confetti";
import NumberFlow from "@number-flow/react";
import { toast } from "sonner";
import { DndContext, closestCenter, PointerSensor, useSensor, useSensors, type DragEndEvent } from "@dnd-kit/core";
import { SortableContext, verticalListSortingStrategy, useSortable, arrayMove } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlarmClock,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  GripVertical,
  Mic,
  MicOff,
  Plus,
  Send,
  Sparkles,
  Trash2,
  Volume2,
  Wand2,
  X,
} from "lucide-react";
import { useAuth, useGeo, useNotifications, useUI } from "@/contexts";
import { awardServerXp } from "@/lib/xp-engine";
import { triggerBackgroundNotification } from "@/lib/media-session-lock";
import { ShareCardButton } from "./SocialShareCard";
import { SmartSchedulerModal } from "./SmartSchedulerModal";
import { TwoNeuralOrb } from "./ui/TwoNeuralOrb";
import { SmartTooltip } from "./ui/SmartTooltip";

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

function SortablePlannerItem({
  task,
  isLate,
  onToggle,
  onSpeak,
  onDelete,
}: {
  task: PlannerTask;
  isLate: boolean;
  onToggle: () => void;
  onSpeak: () => void;
  onDelete: () => void;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: task.id });
  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 font-mono text-[10px] ${
        task.done
          ? "border-emerald-500/30 bg-emerald-500/10 text-slate-400 line-through"
          : isLate
            ? "border-rose-500/60 bg-rose-500/15 text-rose-100"
            : "border-slate-800 bg-slate-900/80 text-white"
      }`}
    >
      <button
        type="button"
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing text-slate-500 hover:text-amber-300 shrink-0 touch-none"
        title="Drag to reorder"
      >
        <GripVertical className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onToggle}
        className="flex items-center gap-2 min-w-0 text-left flex-1"
      >
        <CheckCircle2
          className={`h-4 w-4 shrink-0 ${
            task.done ? "text-emerald-400" : isLate ? "text-rose-400 animate-pulse" : "text-slate-500"
          }`}
        />
        <div className="min-w-0">
          <div className="truncate font-bold">{task.title}</div>
          <div className="flex flex-wrap items-center gap-1.5 text-[8px] text-slate-400">
            <span className="inline-flex items-center gap-0.5 text-cyan-300">
              <Clock className="h-2.5 w-2.5" /> {task.time} WAT
            </span>
            <span>· {task.category}</span>
            <span className="inline-flex items-center gap-0.5 text-amber-300">
              <BellRing className="h-2.5 w-2.5" /> -{task.notifyBeforeMin}m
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
        onClick={onSpeak}
        className="rounded p-1 text-cyan-300 hover:bg-cyan-500/20"
        title="Hear task aloud"
      >
        <Volume2 className="h-3.5 w-3.5" />
      </button>
      <button
        type="button"
        onClick={onDelete}
        className="rounded p-1 text-slate-500 hover:bg-rose-500/20 hover:text-rose-300"
        title="Delete task"
      >
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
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
  lang: LangMode;
  usdNgn: number;
  flightsCount: number;
  newsCount: number;
  cityFallback: { name: string; temperatureC?: number | null };
}) {
  const { user, setUser } = useAuth();
  const { locationIntel } = useGeo();
  const { pushToast } = useNotifications();
  const { easyMode } = useUI();

  const town = locationIntel?.town || locationIntel?.city || cityFallback.name;
  const state = (locationIntel?.state || "Nigeria").replace(/\s+state$/i, "").trim();
  const cleanHandle = user?.username ? user.username.replace(/^@+/, "") : "";
  const bossName = cleanHandle ? `@${cleanHandle}` : "Boss";

  // Agentic PA Command Bar + Persistent Memory & History
  const [paInput, setPaInput] = useState("");
  const [paReply, setPaReply] = useState<string | null>(null);
  const [paThought, setPaThought] = useState<string | null>(null);
  const [paBusy, setPaBusy] = useState(false);
  const [memories, setMemories] = useState<string[]>([]);
  const [paHistory, setPaHistory] = useState<Array<{ role: "user" | "pa"; text: string }>>([]);
  const [memoryOpen, setMemoryOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [copiedIdx, setCopiedIdx] = useState<number | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const chatEndRef = useRef<HTMLDivElement | null>(null);
  const dndSensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));

  const handleTaskDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = tasks.findIndex((t) => t.id === active.id);
    const newIndex = tasks.findIndex((t) => t.id === over.id);
    if (oldIndex < 0 || newIndex < 0) return;
    const reordered = arrayMove(tasks, oldIndex, newIndex);
    setTasks(reordered);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(reordered));
    } catch {}
    toast.success("Task order updated");
  };

  // Day Planner
  const [plannerOpen, setPlannerOpen] = useState(false);
  const [showAllTasks, setShowAllTasks] = useState(false);
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [newTitle, setNewTitle] = useState("");
  const [newTime, setNewTime] = useState("10:00");
  const [newCat, setNewCat] = useState<PlannerTask["category"]>("Hustle");
  const [newNotifyMin, setNewNotifyMin] = useState<0 | 5 | 15>(5);
  const [aiPlanning, setAiPlanning] = useState(false);
  const [nextHoliday, setNextHoliday] = useState<{ name: string; date: string; daysLeft: number } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/genz-feeds")
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (active && data?.ok && data.nextHoliday) {
          setNextHoliday(data.nextHoliday);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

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

  const greetingHeadline = `AI DIGITAL TWIN & DAY PLANNER`;

  const speakBriefing = () => {
    const pending = tasks.filter((t) => !t.done);
    const nextTask = pending[0];
    const s = tStrings(lang);
    const script = `${s.greetingMorning}, ${user ? user.username : "friend"}. ${town}, ${state}. ${
      locationIntel?.weather?.temperatureC ?? cityFallback.temperatureC ?? 30
    } degrees. Dollar is ${usdNgn} Naira. ${pending.length} tasks today${
      nextTask ? `, first: ${nextTask.title} at ${nextTask.time}` : ""
    }. ${s.emergencyVoicePrefix}`;
    speakAloud(script, lang);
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

  const speakText = (text: string) => {
    speakAloud(text, lang);
  };

  const copyText = (text: string, idx: number) => {
    try {
      navigator.clipboard?.writeText(text);
      setCopiedIdx(idx);
      setTimeout(() => setCopiedIdx(null), 1500);
    } catch {}
  };

  const startVoiceInput = () => {
    if (typeof window === "undefined") return;
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
    if (!SpeechRec) {
      pushToast("🎙️ Voice Input", "Voice recognition is not supported in this browser.", "amber");
      return;
    }
    try {
      const rec = new SpeechRec();
      rec.lang = "en-NG";
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setListening(true);
      rec.onresult = (ev: any) => {
        const transcript = String(ev?.results?.[0]?.[0]?.transcript ?? "").trim();
        setListening(false);
        if (transcript) {
          void runPaCommand(undefined, transcript);
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const runPaCommand = async (e?: React.FormEvent, quickPrompt?: string) => {
    e?.preventDefault();
    const q = (quickPrompt ?? paInput).trim();
    if (!q || paBusy) return;
    setPaBusy(true);
    setChatOpen(true);
    if (!quickPrompt) setPaInput("");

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

    try {
      const streamRes = await fetch("/api/pa-stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: q,
          bossName,
          city: town,
          state,
          lagosClock,
          lang,
          easyMode,
          tempC: locationIntel?.weather?.temperatureC ?? cityFallback.temperatureC ?? 30,
          usAqi: locationIntel?.airQuality?.usAqi ?? null,
          usdNgn,
          memories,
          tasks: tasks.map((t) => ({ title: t.title, time: t.time, category: t.category, done: t.done })),
          history: paHistory,
        }),
      });

      if (streamRes.ok && streamRes.body) {
        const reader = streamRes.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let streamedText = "";
        const streamedActions: Array<Record<string, unknown>> = [];
        setPaThought(`Agentic Twin streaming live for ${town}, ${state}...`);

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";
          for (const line of lines) {
            const trimmed = line.trim();
            if (!trimmed) continue;
            try {
              const obj = JSON.parse(trimmed) as { t?: string; a?: Record<string, unknown> };
              if (typeof obj.t === "string") {
                streamedText += obj.t;
                setPaReply(streamedText.replace(/\*\*/g, ""));
              }
              if (obj.a && typeof obj.a.type === "string") {
                streamedActions.push(obj.a);
              }
            } catch {
              streamedText += trimmed;
              setPaReply(streamedText.replace(/\*\*/g, ""));
            }
          }
        }

        if (streamedActions.length > 0) {
          let nextTasks = [...tasks];
          let nextMems = [...memories];
          let tasksChanged = false;
          let memsChanged = false;

          for (const act of streamedActions) {
            if (act.type === "schedule_task" && typeof act.title === "string") {
              const tTime = typeof act.time === "string" ? act.time : "12:00";
              const tCat = (typeof act.category === "string" ? act.category : "Hustle") as PlannerTask["category"];
              const tNotify = (act.notifyBeforeMin === 0 || act.notifyBeforeMin === 15 ? act.notifyBeforeMin : 5) as 0 | 5 | 15;
              nextTasks.push({
                id: `pa-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                title: act.title,
                time: tTime,
                category: tCat,
                notifyBeforeMin: tNotify,
                done: false,
              });
              tasksChanged = true;
              pushToast("📅 PA Scheduled", `${act.title} at ${tTime} WAT`, "emerald");
            } else if (act.type === "complete_task" && typeof act.titleMatch === "string") {
              const needle = act.titleMatch.toLowerCase();
              nextTasks = nextTasks.map((t) =>
                t.title.toLowerCase().includes(needle) ? { ...t, done: true } : t
              );
              tasksChanged = true;
              pushToast("✅ PA Completed Task", `Marked "${act.titleMatch}" done`, "emerald");
            } else if (act.type === "remember_fact" && typeof act.fact === "string") {
              nextMems.push(act.fact);
              memsChanged = true;
              pushToast("🧠 PA Remembered", act.fact, "cyan");
            } else if (act.type === "navigate_section" && typeof act.sectionId === "string") {
              const el = document.querySelector(act.sectionId);
              if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
              pushToast("🧭 Jumping to Section", String(act.label || act.sectionId), "cyan");
            } else if (act.type === "auto_plan_day") {
              await aiAutoPlanDay();
            }
          }
          if (tasksChanged) persistTasks(nextTasks);
          if (memsChanged) persistMemories(nextMems);
        }

        const cleanReply = streamedText.replace(/\*\*/g, "").trim();
        if (cleanReply || streamedActions.length > 0) {
          const finalMsg = cleanReply || "Done! Executed your request.";
          persistHistory([...paHistory, { role: "user", text: q }, { role: "pa", text: finalMsg }]);
          if (easyMode) speakAloud(finalMsg, lang);
          setPaReply(null);
          setPaBusy(false);
          return;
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
          lang,
          easyMode,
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
  const progressPct = tasks.length > 0 ? Math.round((doneCount / tasks.length) * 100) : 0;

  return (
    <section className="bento-card relative overflow-hidden rounded-3xl p-4 sm:p-6 space-y-4">
      {/* Executive Digital Twin Top Row */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-start gap-3.5 min-w-0">
          <TwoNeuralOrb busy={paBusy} size={42} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-sans text-sm sm:text-base font-bold tracking-tight text-white">
                {greetingHeadline}
              </h2>
              <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-sans text-[11px] font-medium text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                Digital Twin
              </span>
            </div>
            <p className="mt-0.5 font-sans text-xs text-zinc-400">
              {locationIntel
                ? `${locationIntel.pinpoint ? `${locationIntel.pinpoint} · ` : ""}${town}, ${
                    locationIntel.lga ? `${locationIntel.lga}, ` : ""
                  }${state} · `
                : `${town} · `}
              <span className="font-mono tabular-nums text-zinc-300">
                {locationIntel
                  ? `${locationIntel.weather?.temperatureC ?? "--"}°C · AQI ${locationIntel.airQuality?.usAqi ?? "--"}`
                  : `${cityFallback.temperatureC ?? 30}°C`}
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-sans text-xs">
          <SmartTooltip content="Hear your live morning/day briefing aloud">
            <button
              type="button"
              onClick={speakBriefing}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/20 px-3.5 py-2 font-bold text-emerald-100 hover:bg-emerald-500/30 transition"
            >
              <Volume2 className="h-4 w-4 text-emerald-300" /> {tStrings(lang).listenLabel}
            </button>
          </SmartTooltip>
          <SmartTooltip content={nextHoliday ? `Next Nigerian Holiday: ${nextHoliday.name} (${nextHoliday.date})` : "Nigerian Holiday Countdown"}>
            <button
              type="button"
              onClick={() => {
                try {
                  confetti({ particleCount: 45, spread: 70, origin: { y: 0.35 } });
                } catch {}
              }}
              className="rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 font-medium text-zinc-200 hover:bg-white/10 transition"
            >
              {nextHoliday
                ? `${nextHoliday.name}: ${nextHoliday.daysLeft === 0 ? "Today" : `${nextHoliday.daysLeft}d`}`
                : "Detty Dec"}
            </button>
          </SmartTooltip>
          <ShareCardButton
            compact
            payload={{
              badge: "NAIJA PULSE OS",
              title: `Live Pulse in ${town}, ${state}`,
              subtitle: `USD/NGN ₦${usdNgn.toLocaleString()} · ${flightsCount} Flights`,
              body: `Checking live roads, NEPA, market prices & AI PA Day Planner on Naija Pulse OS.`,
              location: `${town}, ${state}`,
            }}
          />
          <div className="inline-flex items-center gap-2.5 rounded-xl border border-white/10 bg-zinc-900/80 px-3 py-1.5 font-mono text-[11px] text-zinc-300 tabular-nums">
            <span className="text-emerald-300 font-semibold">₦<NumberFlow value={usdNgn} /></span>
            <span className="text-zinc-600">·</span>
            <span><NumberFlow value={flightsCount} /> air</span>
            <span className="text-zinc-600">·</span>
            <span><NumberFlow value={newsCount} /> news</span>
          </div>
        </div>
      </div>

      {/* Command Bar + Voice Mic */}
      <div className="space-y-2.5">
        <form onSubmit={(e) => void runPaCommand(e)} className="flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1 min-w-0">
            <Sparkles className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-emerald-400" />
            <input
              type="text"
              value={paInput}
              onChange={(e) => setPaInput(e.target.value)}
              placeholder="Ask your Digital Twin anything in English or Pidgin..."
              className="w-full rounded-2xl border border-white/10 bg-zinc-950/85 py-2.5 pl-10 pr-11 font-sans text-sm text-white shadow-inner placeholder:text-zinc-500 focus:border-emerald-400/60 focus:outline-none"
            />
            <SmartTooltip content={listening ? "Listening..." : "Speak to your AI PA"}>
              <button
                type="button"
                onClick={startVoiceInput}
                className={`absolute right-2 top-1/2 -translate-y-1/2 rounded-xl p-1.5 transition ${
                  listening
                    ? "bg-rose-500/25 text-rose-300"
                    : "text-zinc-400 hover:bg-white/10 hover:text-white"
                }`}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </button>
            </SmartTooltip>
          </div>
          <div className="flex flex-wrap gap-1.5 shrink-0 font-sans text-xs">
            <button
              type="submit"
              disabled={paBusy || !paInput.trim()}
              className="inline-flex items-center gap-1.5 rounded-2xl bg-white px-4 py-2.5 font-semibold text-zinc-950 hover:bg-zinc-200 disabled:opacity-45 transition"
            >
              <Send className="h-3.5 w-3.5" /> {paBusy ? "Thinking..." : "Ask"}
            </button>
            <SmartTooltip content="View PA long-term memory">
              <button
                type="button"
                onClick={() => setMemoryOpen((o) => !o)}
                className="inline-flex items-center gap-1.5 rounded-2xl border border-white/10 bg-white/5 px-3 py-2.5 font-medium text-zinc-200 hover:bg-white/10 transition"
              >
                Memory ({memories.length})
              </button>
            </SmartTooltip>
            <button
              type="button"
              onClick={() => {
                setChatOpen((o) => {
                  const next = !o;
                  if (next) setPlannerOpen(false);
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 rounded-2xl border px-3 py-2.5 font-medium transition ${
                chatOpen
                  ? "border-cyan-400/50 bg-cyan-500/15 text-cyan-200"
                  : "border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10"
              }`}
            >
              History ({paHistory.length})
            </button>
            <button
              type="button"
              onClick={() => {
                setPlannerOpen((o) => {
                  const next = !o;
                  if (next) setChatOpen(false);
                  return next;
                });
              }}
              className={`inline-flex items-center gap-1.5 rounded-2xl border px-3 py-2.5 font-medium transition ${
                plannerOpen
                  ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-200"
                  : "border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10"
              }`}
            >
              <CalendarClock className="h-3.5 w-3.5 text-emerald-400" />
              Planner ({tasks.length})
            </button>
          </div>
        </form>

        {/* One-Tap Smart Action Chips */}
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          {[
            { label: "⚡ Brief Me", prompt: `Give me a sharp live briefing for ${town}, ${state} right now covering weather, hustle & safety.` },
            { label: "🛣️ Road Check", prompt: `What is the traffic and best clear road around ${town}, ${state} right now?` },
            { label: "💸 Hustle Pitch", prompt: `Write me a crisp, high-converting WhatsApp/client pitch I can send today to close a deal.` },
            { label: "🏥 Health & Safety", prompt: `I need quick, safe wellness advice and nearby clinic guidance in ${town}, ${state}.` },
          ].map((chip) => (
            <button
              key={chip.label}
              type="button"
              disabled={paBusy}
              onClick={() => void runPaCommand(undefined, chip.prompt)}
              className="rounded-full border border-white/10 bg-white/5 px-3 py-1 text-slate-200 hover:border-cyan-400/45 hover:bg-cyan-500/15 hover:text-cyan-200 disabled:opacity-50 transition"
            >
              {chip.label}
            </button>
          ))}
        </div>
      </div>

      {paBusy && (
        <div className="relative overflow-hidden rounded-2xl border border-fuchsia-400/50 bg-gradient-to-r from-slate-950 via-fuchsia-950/35 to-cyan-950/35 px-4 py-3 shadow-[0_0_28px_rgba(217,70,239,0.28)] space-y-2">
          <div className="flex items-center justify-between font-mono text-xs">
            <span className="flex items-center gap-2 font-extrabold text-transparent bg-clip-text bg-gradient-to-r from-cyan-300 via-fuchsia-300 to-emerald-300 animate-pulse">
              <Sparkles className="h-4 w-4 text-fuchsia-400 animate-spin" />
              ✨ DIGITAL TWIN REASONING LIVE...
            </span>
            <span className="rounded-full bg-fuchsia-500/20 border border-fuchsia-400/40 px-2 py-0.5 text-[10px] font-bold text-fuchsia-200 animate-pulse">
              STREAMING
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-900/90">
            <div className="h-full w-full animate-pulse rounded-full bg-gradient-to-r from-cyan-400 via-fuchsia-500 to-emerald-400" />
          </div>
        </div>
      )}

      {memoryOpen && (
        <div className="rounded-2xl border border-fuchsia-400/35 bg-slate-950/90 px-3.5 py-3 font-mono text-[10px] text-fuchsia-100 space-y-2">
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

      {/* Multi-Turn Digital Twin Chat Thread */}
      {chatOpen && (paHistory.length > 0 || paReply) && (
        <div className="rounded-2xl border border-white/10 bg-zinc-950/75 p-3.5 space-y-2.5 backdrop-blur-xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2 font-sans text-xs">
            <span className="flex items-center gap-1.5 font-semibold text-cyan-300">
              <Sparkles className="h-3.5 w-3.5 text-fuchsia-400" />
              Digital Twin Conversation ({paHistory.length})
            </span>
            <div className="flex items-center gap-2">
              {paHistory.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    persistHistory([]);
                    setPaReply(null);
                    setPaThought(null);
                  }}
                  className="text-[11px] text-rose-300 hover:text-rose-200"
                >
                  Clear
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setChatOpen(false);
                  setPaReply(null);
                }}
                className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
            {paHistory.slice(-6).map((msg, idx) => (
              <div
                key={`${msg.role}-${idx}`}
                className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
              >
                <div
                  className={`max-w-[92%] sm:max-w-[85%] rounded-2xl px-3.5 py-2.5 font-sans text-xs leading-relaxed ${
                    msg.role === "user"
                      ? "bg-cyan-500/15 border border-cyan-400/30 text-cyan-50"
                      : "bg-white/5 border border-white/10 text-zinc-100"
                  }`}
                >
                  <div className="whitespace-pre-line">{msg.text.replace(/\*\*/g, "")}</div>
                  {msg.role === "pa" && (
                    <>
                    {/* Generative UI Action Card based on PA context */}
                    {/(price|rice|garri|market|dollar|naira|fx)/i.test(msg.text) && (
                      <button
                        type="button"
                        onClick={() => document.querySelector("#sec-market")?.scrollIntoView({ behavior: "smooth" })}
                        className="mt-2 w-full flex items-center justify-between rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-2 text-left font-mono text-[10px] text-amber-100 hover:bg-amber-500/25 transition"
                      >
                        <span>🌾 Live Market Arbitrage &amp; FX Rates</span>
                        <span className="font-bold text-amber-300">Open →</span>
                      </button>
                    )}
                    {/(governor|state|project|heritage|spot|tourism|capital)/i.test(msg.text) && (
                      <button
                        type="button"
                        onClick={() => document.querySelector("#sec-local")?.scrollIntoView({ behavior: "smooth" })}
                        className="mt-2 w-full flex items-center justify-between rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-2 text-left font-mono text-[10px] text-emerald-100 hover:bg-emerald-500/25 transition"
                      >
                        <span>🏛️ View State Leadership &amp; Hidden Truths</span>
                        <span className="font-bold text-emerald-300">Explore →</span>
                      </button>
                    )}
                    <div className="mt-1.5 flex items-center gap-3 border-t border-white/10 pt-1.5 text-[11px] text-zinc-400">
                      <button
                        type="button"
                        onClick={() => speakText(msg.text)}
                        className="inline-flex items-center gap-1 hover:text-cyan-300 transition"
                      >
                        <Volume2 className="h-3 w-3" /> Speak
                      </button>
                      <button
                        type="button"
                        onClick={() => copyText(msg.text, idx)}
                        className="inline-flex items-center gap-1 hover:text-emerald-300 transition"
                      >
                        {copiedIdx === idx ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        {copiedIdx === idx ? "Copied" : "Copy"}
                      </button>
                    </div>
                    </>
                  )}
                </div>
              </div>
            ))}
            {paBusy && paReply && (
              <div className="flex justify-start">
                <div className="max-w-[92%] sm:max-w-[85%] rounded-2xl border border-fuchsia-400/35 bg-fuchsia-500/10 px-3.5 py-2.5 font-sans text-xs text-fuchsia-100">
                  {paThought && <div className="mb-1 text-[11px] text-cyan-300/80 italic">{paThought}</div>}
                  <div className="whitespace-pre-line">{paReply}</div>
                </div>
              </div>
            )}
            <div ref={chatEndRef} />
          </div>
        </div>
      )}

      {/* Calm, Uncluttered Smart Day Planner (Initial 4 Tasks, 4-Col Bento, Scrollable) */}
      {plannerOpen && (
        <div className="rounded-2xl border border-white/10 bg-zinc-950/75 p-3.5 space-y-3 backdrop-blur-xl">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 font-sans text-xs font-semibold text-white">
              <AlarmClock className="h-4 w-4 text-amber-400" />
              <span>Smart Day Planner · {doneCount}/{tasks.length}</span>
              <span className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300">
                Auto Alerts
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  const pending = tasks.filter((t) => !t.done);
                  const msg =
                    pending.length === 0
                      ? "You have no pending tasks right now."
                      : `You have ${pending.length} tasks: ` +
                        pending.slice(0, 4).map((t) => `${t.title} at ${t.time}`).join(". ");
                  speakAloud(msg, lang);
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 font-sans text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25 transition"
              >
                <Volume2 className="h-3.5 w-3.5" /> Hear Tasks
              </button>
              {tasks.length > 4 && (
                <button
                  type="button"
                  onClick={() => setShowAllTasks((s) => !s)}
                  className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 font-sans text-[11px] font-medium text-zinc-300 hover:text-white transition"
                >
                  {showAllTasks ? "Show 4" : `All (${tasks.length})`}
                </button>
              )}
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("np:open-scheduler"))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-1 font-sans text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 transition"
              >
                <AlarmClock className="h-3.5 w-3.5" /> Calendar &amp; Alarms
              </button>
              <button
                type="button"
                disabled={aiPlanning}
                onClick={() => void aiAutoPlanDay()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-400/35 bg-fuchsia-500/15 px-3 py-1 font-sans text-[11px] font-semibold text-fuchsia-200 hover:bg-fuchsia-500/25 transition"
              >
                <Wand2 className="h-3.5 w-3.5" /> {aiPlanning ? "Planning..." : "AI Plan Day"}
              </button>
            </div>
          </div>

          {tasks.length > 0 && (
            <div className="h-1 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-cyan-400 transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}

          {/* 1-Tap Visual Icon Reminders (Zero Typing Needed) */}
          <div className="flex flex-wrap items-center gap-1.5 font-sans text-xs">
            <span className="font-mono text-[9px] font-bold uppercase text-slate-400">
              1-TAP REMINDER:
            </span>
            {(
              [
                { label: "💊 Medicine", title: "💊 Take Medicine", cat: "Self-Care" as const },
                { label: "🛒 Market", title: "🛒 Go to Market", cat: "Errand" as const },
                { label: "📞 Call Family", title: "📞 Call Family", cat: "Call" as const },
                { label: "🕌/⛪ Worship", title: "🕌/⛪ Prayer & Worship", cat: "Self-Care" as const },
                { label: "🌾 Farm / Work", title: "🌾 Work & Hustle", cat: "Hustle" as const },
              ] as const
            ).map((tile) => (
              <button
                key={tile.label}
                type="button"
                onClick={() => {
                  const d = new Date(Date.now() + 3600_000);
                  const hh = String(d.getHours()).padStart(2, "0");
                  const mm = String(d.getMinutes()).padStart(2, "0");
                  const nextTask: PlannerTask = {
                    id: `tap-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
                    title: tile.title,
                    time: `${hh}:${mm}`,
                    category: tile.cat,
                    notifyBeforeMin: 5,
                    done: false,
                  };
                  persistTasks([nextTask, ...tasks]);
                  speakAloud(`Saved ${tile.title} for ${hh}:${mm}`, lang);
                }}
                className="min-h-[38px] rounded-xl border border-white/15 bg-white/5 px-2.5 py-1 font-semibold text-white hover:border-emerald-400/50 hover:bg-emerald-500/15 transition"
              >
                {tile.label}
              </button>
            ))}
          </div>

          {/* Sleek Single-Bar Add Task */}
          <form onSubmit={addTask} className="flex flex-wrap items-center gap-1.5 font-sans text-xs">
            <input
              type="text"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="Add task (e.g. Deliver order, Call client)..."
              className="min-w-[180px] flex-1 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 text-white placeholder:text-zinc-500 focus:border-emerald-400/60 focus:outline-none"
            />
            <input
              type="time"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-cyan-200"
            />
            <select
              value={newCat}
              onChange={(e) => setNewCat(e.target.value as PlannerTask["category"])}
              className="rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-amber-200"
            >
              <option value="Hustle">Hustle</option>
              <option value="Transit">Transit</option>
              <option value="Call">Call</option>
              <option value="Errand">Errand</option>
              <option value="Self-Care">Chill</option>
            </select>
            <select
              value={newNotifyMin}
              onChange={(e) => setNewNotifyMin(parseInt(e.target.value, 10) as 0 | 5 | 15)}
              className="rounded-xl border border-white/10 bg-white/5 px-2 py-1.5 text-emerald-200"
              title="Notify me before"
            >
              <option value={0}>Exact</option>
              <option value={5}>-5m</option>
              <option value={15}>-15m</option>
            </select>
            <button
              type="button"
              onClick={() => {
                if (typeof window === "undefined") return;
                const SpeechRec =
                  (window as unknown as { SpeechRecognition?: new () => any; webkitSpeechRecognition?: new () => any }).SpeechRecognition ||
                  (window as unknown as { webkitSpeechRecognition?: new () => any }).webkitSpeechRecognition;
                if (!SpeechRec) return;
                try {
                  const rec = new SpeechRec();
                  rec.lang = "en-NG";
                  rec.interimResults = false;
                  rec.onresult = (ev: any) => {
                    const spoken = String(ev?.results?.[0]?.[0]?.transcript ?? "").trim();
                    if (!spoken) return;
                    const nextTask: PlannerTask = {
                      id: `mic-${Date.now()}`,
                      title: spoken,
                      time: newTime || "12:00",
                      category: newCat,
                      notifyBeforeMin: newNotifyMin,
                      done: false,
                    };
                    persistTasks([nextTask, ...tasks]);
                    speakAloud(`Saved reminder: ${spoken}`, lang);
                  };
                  rec.start();
                } catch {}
              }}
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-cyan-400/40 bg-cyan-500/20 px-3 py-1.5 font-semibold text-cyan-100 hover:bg-cyan-500/30 transition"
              title="Speak your reminder aloud"
            >
              <Mic className="h-3.5 w-3.5" /> Speak
            </button>
            <button
              type="submit"
              className="inline-flex min-h-[36px] items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/20 px-3 py-1.5 font-semibold text-emerald-200 hover:bg-emerald-500/30 transition"
              title="Add to Day Planner"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </form>

          {/* Drag-and-Drop Sortable 4-Col Bento Task Grid (Scrollable, Initial 4) */}
          {tasks.length === 0 ? (
            <p className="py-2 text-center font-sans text-xs text-zinc-500">
              No tasks yet — add one above or click <strong className="text-fuchsia-300">AI Plan Day</strong>.
            </p>
          ) : (
            <DndContext sensors={dndSensors} collisionDetection={closestCenter} onDragEnd={handleTaskDragEnd}>
              <SortableContext items={(showAllTasks ? tasks : tasks.slice(0, 4)).map((t) => t.id)} strategy={verticalListSortingStrategy}>
                <div className="max-h-64 overflow-y-auto pr-1 grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-4">
                  {(showAllTasks ? tasks : tasks.slice(0, 4)).map((t) => {
                    const isLate = !t.done && parseTimeToMinutes(t.time) < nowMins - 1;
                    return (
                      <SortablePlannerItem
                        key={t.id}
                        task={t}
                        isLate={isLate}
                        onToggle={() => void toggleDone(t.id)}
                        onSpeak={() => speakAloud(`${t.title} at ${t.time}`, lang)}
                        onDelete={() => deleteTask(t.id)}
                      />
                    );
                  })}
                </div>
              </SortableContext>
            </DndContext>
          )}
        </div>
      )}
      <SmartSchedulerModal />
    </section>
  );
}
