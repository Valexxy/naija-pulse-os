"use client";

import {
  AlarmClock,
  Brain,
  CalendarClock,
  CheckCircle2,
  CornerDownRight,
  ExternalLink,
  History,
  Image as ImageIcon,
  Loader2,
  Lock,
  MapPin,
  Mic,
  MicOff,
  Play,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useAuth, useGeo, useUI } from "@/contexts";
import { tStrings } from "@/lib/naija-i18n";
import { recordInteraction } from "@/lib/intelligence-bank";
import { pulseBus } from "@/lib/pulse-event-bus";
import { speakAloud } from "@/lib/tts";
import { SpeakButton } from "./SpeakButton";
import type { ReaderTarget } from "./InAppReaderModal";
import { TwoNeuralOrb } from "./ui/TwoNeuralOrb";

interface SourceRef {
  title: string;
  url: string;
  publisher: string;
  date?: string;
}

interface MediaPhoto {
  url: string;
  caption: string;
}

interface MediaVideo {
  videoId: string;
  title: string;
  thumb: string;
}

interface PlaceRef {
  name: string;
  address: string;
  lat: number;
  lng: number;
  category?: string;
  mapUrl: string;
}

interface TwinEntry {
  id: string;
  question: string;
  answer: string;
  needsClarification?: boolean;
  clarificationOptions?: string[];
  highlights: string[];
  sources: SourceRef[];
  places?: PlaceRef[];
  agentSteps?: string[];
  photos: MediaPhoto[];
  videos: MediaVideo[];
  createdAt: string;
}

interface PlannerTask {
  id: string;
  title: string;
  time: string;
  category: "Hustle" | "Transit" | "Call" | "Errand" | "Self-Care";
  notifyBeforeMin: 0 | 5 | 15;
  done: boolean;
}

const HISTORY_KEY = "np_pa_history_v2";
const MEMORY_KEY = "np_pa_memory_v1";
const PLANNER_KEY = "np_pa_day_planner_v1";

export function StateAskEngine({
  onOpenReader,
}: {
  onOpenReader?: (target: ReaderTarget) => void;
}) {
  const { user } = useAuth();
  const { locationIntel } = useGeo();
  const { lang } = useUI();
  const strings = tStrings(lang);
  const stateName = (locationIntel?.state || "Nigeria").replace(/\s+state$/i, "").trim();
  const townName = locationIntel?.town || locationIntel?.city || stateName;

  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [guestAsks, setGuestAsks] = useState(0);
  const [askNotice, setAskNotice] = useState<string | null>(null);
  const [ideasExpanded, setIdeasExpanded] = useState(false);
  const [replyExpanded, setReplyExpanded] = useState(false);
  const [listening, setListening] = useState(false);
  const [entries, setEntries] = useState<TwinEntry[]>([]);
  const [memories, setMemories] = useState<string[]>([]);
  const [tasks, setTasks] = useState<PlannerTask[]>([]);
  const [activeTab, setActiveTab] = useState<"NONE" | "HISTORY" | "MEMORY" | "PLANNER">("NONE");
  const [newMemory, setNewMemory] = useState("");
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskTime, setNewTaskTime] = useState("10:00");
  const [trendingChips, setTrendingChips] = useState<string[]>([]);
  const [chipOffset, setChipOffset] = useState(0);

  useEffect(() => {
    let active = true;
    fetch(`/api/news?state=${encodeURIComponent(stateName)}&limit=10`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { articles?: Array<{ title?: string }>; news?: Array<{ title?: string }> } | null) => {
        if (!active || !data) return;
        const list = data.articles ?? data.news ?? [];
        const dynamic = list
          .map((item) => (item.title || "").replace(/\s+-\s+[^-]+$/, "").trim())
          .filter((t) => t.length > 16)
          .slice(0, 8)
          .map((t) => `Explain today's headline: ${t}`);
        setTrendingChips(dynamic);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [stateName]);

  useEffect(() => {
    const timer = setInterval(() => {
      setChipOffset((o) => o + 1);
    }, 25_000);
    return () => clearInterval(timer);
  }, []);
  const [activeVideo, setActiveVideo] = useState<MediaVideo | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      const hRaw = localStorage.getItem(HISTORY_KEY);
      if (hRaw) setEntries(JSON.parse(hRaw) as TwinEntry[]);
      const mRaw = localStorage.getItem(MEMORY_KEY);
      if (mRaw) setMemories(JSON.parse(mRaw) as string[]);
      const pRaw = localStorage.getItem(PLANNER_KEY);
      if (pRaw) setTasks(JSON.parse(pRaw) as PlannerTask[]);
    } catch {}
  }, []);

  const persistEntries = (next: TwinEntry[]) => {
    setEntries(next);
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(next.slice(0, 25)));
    } catch {}
  };

  const persistMemories = (next: string[]) => {
    setMemories(next);
    try {
      localStorage.setItem(MEMORY_KEY, JSON.stringify(next.slice(0, 40)));
    } catch {}
  };

  const persistTasks = (next: PlannerTask[]) => {
    setTasks(next);
    try {
      localStorage.setItem(PLANNER_KEY, JSON.stringify(next.slice(0, 40)));
    } catch {}
  };

  const startVoice = () => {
    if (typeof window === "undefined") return;
    const SR = (window as unknown as { SpeechRecognition?: unknown; webkitSpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition;
    if (!SR) return;
    const rec = new (SR as new () => {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    })();
    rec.lang = "en-NG";
    rec.interimResults = false;
    setListening(true);
    rec.onresult = (e) => {
      const txt = e.results?.[0]?.[0]?.transcript || "";
      if (txt) {
        setQuestion(txt);
        void runVoiceActionOrAsk(txt);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    rec.start();
  };

  /**
   * Hands-free Voice-to-Action for non-literate or busy users:
   * executes section jumps, alarm creation, or speaks AI answers aloud automatically.
   */
  const runVoiceActionOrAsk = async (spoken: string) => {
    const low = spoken.toLowerCase();
    // 1. Direct Alarm / Reminder voice command
    const alarmMatch = low.match(/(?:set alarm|remind me|wake me)\s+(?:for|at)?\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i);
    if (alarmMatch) {
      let hr = parseInt(alarmMatch[1], 10);
      const min = alarmMatch[2] || "00";
      const mer = (alarmMatch[3] || "").toLowerCase();
      if (mer === "pm" && hr < 12) hr += 12;
      if (mer === "am" && hr === 12) hr = 0;
      const timeStr = `${String(hr).padStart(2, "0")}:${min}`;
      const newTask: PlannerTask = {
        id: `voice-${Date.now()}`,
        title: spoken.slice(0, 60),
        time: timeStr,
        category: "Hustle",
        notifyBeforeMin: 5,
        done: false,
      };
      persistTasks([newTask, ...tasks]);
      setActiveTab("PLANNER");
      speakAloud(`Alarm set for ${timeStr} West Africa Time.`, lang);
      return;
    }

    // 2. Direct hands-free navigation commands
    if (/\b(emergency|police|ambulance|112|122|sos|hospital)\b/i.test(low) && !/\bwhere|how far\b/i.test(low)) {
      document.querySelector("#sec-sos")?.scrollIntoView({ behavior: "smooth" });
      speakAloud(`Opening emergency SOS hub for ${townName}, ${stateName}. Dial 112 for free emergency dispatch.`, lang);
      return;
    }
    if (/\b(open news|show news|read news|headlines)\b/i.test(low)) {
      document.querySelector("#sec-news")?.scrollIntoView({ behavior: "smooth" });
      speakAloud(`Opening live verified news for ${stateName}.`, lang);
      return;
    }
    if (/\b(market price|food price|rice price|fuel price|dollar rate)\b/i.test(low) && low.length < 30) {
      document.querySelector("#sec-market")?.scrollIntoView({ behavior: "smooth" });
      speakAloud(`Opening live market prices and exchange rates for ${townName}.`, lang);
      return;
    }

    // 3. Otherwise run full AI Research and speak the answer aloud automatically
    await runAsk(spoken, true);
  };

  const runAsk = async (qText: string, autoSpeak = false) => {
    const clean = qText.trim();
    if (clean.length < 3) {
      setAskNotice("Type at least 3 characters to ask your AI Twin.");
      return;
    }
    setAskNotice(null);
    if (!user) {
      setAskNotice("🔒 Ask AI is an exclusive feature for logged-in members. Sign in free in 10s to ask questions & save your research.");
      pulseBus.emit("auth:open", {});
      return;
    }
    setQuestion(clean);
    setLoading(true);
    setActiveVideo(null);
    try {
      const res = await fetch("/api/state-ask", {
        method: "POST",
        signal: AbortSignal.timeout(25000),
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: clean,
          state: stateName,
          town: townName,
          lat: locationIntel?.lat,
          lng: locationIntel?.lng,
          lang,
          memories: memories.slice(0, 6),
          recentHistory: entries.slice(0, 3).map((e) => ({
            question: e.question,
            answer: e.answer,
          })),
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as {
          answer: string;
          needsClarification?: boolean;
          clarificationOptions?: string[];
          highlights?: string[];
          sources: SourceRef[];
          places?: PlaceRef[];
          agentSteps?: string[];
          photos?: MediaPhoto[];
          videos?: MediaVideo[];
        };
        const item: TwinEntry = {
          id: `twin-${Date.now()}`,
          question: clean,
          answer: d.answer,
          needsClarification: d.needsClarification,
          clarificationOptions: d.clarificationOptions ?? [],
          highlights: d.highlights ?? [],
          sources: d.sources ?? [],
          places: d.places ?? [],
          agentSteps: d.agentSteps ?? [],
          photos: d.photos ?? [],
          videos: d.videos ?? [],
          createdAt: new Date().toLocaleTimeString("en-NG", {
            timeZone: "Africa/Lagos",
            hour: "2-digit",
            minute: "2-digit",
          }),
        };
        persistEntries([item, ...entries]);
        recordInteraction({
          kind: "AI_ASK",
          label: clean.length > 52 ? `${clean.slice(0, 49)}...` : clean,
          selector: "#sec-pa",
        });
        if (autoSpeak && d.answer) {
          speakAloud(d.answer, lang);
        }
      } else {
        const errPayload = (await res.json().catch(() => ({}))) as { error?: string };
        setAskNotice(errPayload.error || `Ask AI returned status ${res.status}. Please try again.`);
      }
    } catch {
      const errItem: TwinEntry = {
        id: `twin-${Date.now()}`,
        question: clean,
        answer: "Network drop — check your connection and try again.",
        highlights: [],
        sources: [],
        photos: [],
        videos: [],
        createdAt: "Now",
      };
      persistEntries([errItem, ...entries]);
    } finally {
      setLoading(false);
    }
  };

  const deleteEntry = (id: string) => {
    persistEntries(entries.filter((e) => e.id !== id));
  };

  const continueFromEntry = (entry: TwinEntry) => {
    setQuestion(`Follow up on "${entry.question}": `);
    inputRef.current?.focus();
  };

  const latest = entries[0] ?? null;

  return (
    <section id="sec-pa" className="bento-card rounded-3xl border border-cyan-500/30 bg-slate-950/85 p-4 sm:p-5 space-y-3.5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <TwoNeuralOrb size={32} busy={loading || listening} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-sans text-sm sm:text-base font-extrabold text-white">
                {strings.askAiTitle} · {stateName.toUpperCase()}
              </h2>
              {!user && (
                <button
                  type="button"
                  onClick={() => pulseBus.emit("auth:open", {})}
                  className="rounded-full border border-amber-400/45 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-amber-200 hover:bg-amber-500/25 transition"
                >
                  🔒 Members Exclusive · Sign In Free
                </button>
              )}
            </div>
            <p className="font-mono text-[11px] text-cyan-300">
              {strings.askAiSubtitle} ({townName}, {stateName})
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <button
            type="button"
            onClick={() => setActiveTab((t) => (t === "HISTORY" ? "NONE" : "HISTORY"))}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 font-bold transition ${
              activeTab === "HISTORY"
                ? "border-cyan-400 bg-cyan-500/20 text-cyan-100"
                : "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
            }`}
          >
            <History className="h-3.5 w-3.5" /> History ({entries.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab((t) => (t === "MEMORY" ? "NONE" : "MEMORY"))}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 font-bold transition ${
              activeTab === "MEMORY"
                ? "border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-100"
                : "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
            }`}
          >
            <Brain className="h-3.5 w-3.5" /> Memory ({memories.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab((t) => (t === "PLANNER" ? "NONE" : "PLANNER"))}
            className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 font-bold transition ${
              activeTab === "PLANNER"
                ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                : "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
            }`}
          >
            <CalendarClock className="h-3.5 w-3.5" /> Planner ({tasks.length})
          </button>
        </div>
      </div>

      {/* Unified Command & Search Form with Voice Mic */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runAsk(question);
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-400" />
          <input
            ref={inputRef}
            type="text"
            enterKeyHint="search"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder={`Ask your AI Twin about ${townName}, ${stateName}, governor projects, markets, or past 1-year news...`}
            className="w-full rounded-2xl border border-white/15 bg-black/50 py-2.5 pl-10 pr-11 font-sans text-sm text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none"
          />
          <button
            type="button"
            onClick={startVoice}
            title="Speak your question"
            className={`absolute right-2 top-1/2 -translate-y-1/2 rounded-xl p-1.5 transition ${
              listening ? "bg-rose-500/30 text-rose-300" : "text-slate-400 hover:bg-white/10 hover:text-white"
            }`}
          >
            {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
          </button>
        </div>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-1.5 rounded-2xl bg-cyan-400 px-5 py-2.5 font-sans text-xs font-extrabold text-slate-950 hover:bg-cyan-300 transition disabled:opacity-50"
        >
          {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
          <span>{loading ? "Researching..." : "Ask & Verify"}</span>
        </button>
      </form>

      {askNotice && (
        <div className="rounded-xl border border-amber-400/45 bg-amber-500/15 px-3 py-2 text-xs text-amber-100 flex items-center justify-between gap-2">
          <span>{askNotice}</span>
          {!user && (
            <button
              type="button"
              onClick={() => pulseBus.emit("auth:open", {})}
              className="shrink-0 rounded-lg bg-amber-400 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-950 hover:bg-amber-300 transition"
            >
              Sign In Free
            </button>
          )}
        </div>
      )}

      {/* 1-Tap Quick Action Chips (Collapsed to 1 by default, scrollable when expanded) */}
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[9px] text-slate-400">
          <span>SUGGESTED FOR {townName.toUpperCase()}, {stateName.toUpperCase()}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIdeasExpanded((v) => !v)}
              className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-emerald-300 hover:border-emerald-400/50 hover:text-white transition"
            >
              {ideasExpanded ? "Show 1 ▲" : "All Ideas ▼"}
            </button>
            <button
              type="button"
              onClick={() => setChipOffset((o) => o + 1)}
              className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-cyan-300 hover:border-cyan-400/50 hover:text-white transition"
            >
              ↻ Rotate
            </button>
          </div>
        </div>
        <div className={`flex flex-wrap gap-1.5 font-mono text-[11px] ${ideasExpanded ? "max-h-40 overflow-y-auto pr-1" : ""}`}>
          {(() => {
            const hour = new Date().getHours();
            const timePrompt =
              hour < 12
                ? `Morning briefing: weather, traffic & hustle plan in ${townName}`
                : hour < 17
                ? `Afternoon check: solar window, market prices & FX in ${townName}`
                : `Evening wrap-up: top ${stateName} updates & tomorrow's plan`;
            const aqi = locationIntel?.airQuality?.usAqi;
            const localHeadlines = (locationIntel?.localNews ?? [])
              .slice(0, 3)
              .map((n) => `Local update in ${stateName}: ${n.title.replace(/\s+-\s+[^-]+$/, "").trim()}`);

            const pool = Array.from(
              new Set([
                ...trendingChips,
                ...localHeadlines,
                timePrompt,
                ...(aqi && aqi > 100
                  ? [`Air quality (AQI ${aqi}) & health advisory in ${townName}`]
                  : []),
                `Who is the governor of ${stateName} and recent projects?`,
                `Best markets, food and heritage in ${townName}`,
                `Latest youth & business grants in ${stateName}`,
              ])
            );
            const count = ideasExpanded ? Math.min(6, pool.length) : 1;
            const rotated: string[] = [];
            for (let i = 0; i < count; i++) {
              rotated.push(pool[(chipOffset + i) % pool.length]);
            }
            return rotated.map((chip) => (
              <button
                key={chip}
                type="button"
                onClick={() => void runAsk(chip)}
                className="w-full sm:w-auto rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-left text-slate-200 hover:border-cyan-400/50 hover:bg-cyan-500/15 transition"
              >
                {chip}
              </button>
            ));
          })()}
        </div>
      </div>

      {/* MEMORY TAB */}
      {activeTab === "MEMORY" && (
        <div className="ios-squircle border border-fuchsia-500/30 bg-black/45 p-3.5 space-y-2.5">
          <div className="font-mono text-xs font-bold text-fuchsia-300">
            🧠 Personal AI Memory (Tailors Answers &amp; Recommendations)
          </div>
          {!user ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-fuchsia-500/25 bg-fuchsia-950/20 px-3 py-2.5">
              <span className="font-sans text-xs text-slate-200 inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-fuchsia-300" /> Sign in to save personal AI memory &amp; tailor answers across devices.
              </span>
              <button
                type="button"
                onClick={() => pulseBus.emit("auth:open", {})}
                className="rounded-xl bg-fuchsia-400 px-3 py-1.5 font-mono text-xs font-bold text-slate-950 hover:bg-fuchsia-300 transition"
              >
                Sign In to Unlock
              </button>
            </div>
          ) : (
            <>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newMemory}
                  onChange={(e) => setNewMemory(e.target.value)}
                  placeholder="e.g. I trade rice in Onitsha, prefer Pidgin, wake up at 6 AM..."
                  className="flex-1 rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 font-sans text-xs text-white focus:border-fuchsia-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newMemory.trim()) return;
                    persistMemories([newMemory.trim(), ...memories]);
                    setNewMemory("");
                  }}
                  className="inline-flex items-center gap-1 rounded-xl bg-fuchsia-400 px-3 py-1.5 font-mono text-xs font-bold text-slate-950"
                >
                  <Plus className="h-3.5 w-3.5" /> Save
                </button>
              </div>
              {memories.length === 0 ? (
                <p className="font-sans text-xs text-slate-400">No memories saved yet — add your work, town, or preferences above.</p>
              ) : (
                <div className="flex flex-wrap gap-1.5">
                  {memories.map((m, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1.5 rounded-lg border border-fuchsia-400/30 bg-fuchsia-500/10 px-2.5 py-1 font-sans text-xs text-fuchsia-100">
                      {m}
                      <button type="button" onClick={() => persistMemories(memories.filter((_, i) => i !== idx))} className="text-fuchsia-300 hover:text-white">
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* PLANNER TAB */}
      {activeTab === "PLANNER" && (
        <div className="ios-squircle border border-emerald-500/30 bg-black/45 p-3.5 space-y-2.5">
          <div className="font-mono text-xs font-bold text-emerald-300">
            ⏰ Smart Day Planner &amp; Reminders
          </div>
          {!user ? (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/25 bg-emerald-950/20 px-3 py-2.5">
              <span className="font-sans text-xs text-slate-200 inline-flex items-center gap-1.5">
                <Lock className="h-3.5 w-3.5 text-emerald-300" /> Sign in to unlock your Smart Day Planner &amp; scheduled reminders.
              </span>
              <button
                type="button"
                onClick={() => pulseBus.emit("auth:open", {})}
                className="rounded-xl bg-emerald-400 px-3 py-1.5 font-mono text-xs font-bold text-slate-950 hover:bg-emerald-300 transition"
              >
                Sign In to Unlock
              </button>
            </div>
          ) : (
            <>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="Add task or reminder..."
              className="flex-1 min-w-[180px] rounded-xl border border-white/15 bg-slate-950 px-3 py-1.5 font-sans text-xs text-white"
            />
            <input
              type="time"
              value={newTaskTime}
              onChange={(e) => setNewTaskTime(e.target.value)}
              className="rounded-xl border border-white/15 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white"
            />
            <button
              type="button"
              onClick={() => {
                if (!newTaskTitle.trim()) return;
                persistTasks([
                  { id: `t-${Date.now()}`, title: newTaskTitle.trim(), time: newTaskTime, category: "Hustle", notifyBeforeMin: 5, done: false },
                  ...tasks,
                ]);
                setNewTaskTitle("");
              }}
              className="inline-flex items-center gap-1 rounded-xl bg-emerald-400 px-3 py-1.5 font-mono text-xs font-bold text-slate-950"
            >
              <Plus className="h-3.5 w-3.5" /> Add
            </button>
          </div>
          <div className="space-y-1.5 max-h-52 overflow-y-auto">
            {tasks.length === 0 ? (
              <p className="font-sans text-xs text-slate-400">No tasks scheduled yet.</p>
            ) : (
              tasks.map((t) => (
                <div key={t.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2">
                  <button
                    type="button"
                    onClick={() => persistTasks(tasks.map((x) => (x.id === t.id ? { ...x, done: !x.done } : x)))}
                    className="flex items-center gap-2 text-left min-w-0 flex-1"
                  >
                    <CheckCircle2 className={`h-4 w-4 shrink-0 ${t.done ? "text-emerald-400" : "text-slate-500"}`} />
                    <span className={`font-sans text-xs ${t.done ? "line-through text-slate-400" : "text-white"}`}>{t.title}</span>
                    <span className="font-mono text-[10px] text-amber-300 shrink-0"><AlarmClock className="inline h-3 w-3 mr-0.5" />{t.time}</span>
                  </button>
                  <button type="button" onClick={() => persistTasks(tasks.filter((x) => x.id !== t.id))} className="text-rose-400 hover:text-rose-300">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>
            </>
          )}
        </div>
      )}

      {/* HISTORY TAB (Review, Continue or Delete Any Past Reply) */}
      {activeTab === "HISTORY" && (
        <div className="ios-squircle border border-cyan-500/30 bg-black/45 p-3.5 space-y-2 max-h-64 overflow-y-auto">
          <div className="flex items-center justify-between">
            <span className="font-mono text-xs font-bold text-cyan-300">💬 Saved Conversation History ({entries.length})</span>
            {entries.length > 0 && (
              <button type="button" onClick={() => persistEntries([])} className="font-mono text-[10px] text-rose-300 hover:underline">
                Clear All
              </button>
            )}
          </div>
          {entries.length === 0 ? (
            <p className="font-sans text-xs text-slate-400">No history yet — ask a question above.</p>
          ) : (
            entries.map((e) => (
              <div key={e.id} className="rounded-xl border border-white/10 bg-white/5 p-2.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-xs font-bold text-cyan-200">{e.question}</span>
                  <span className="font-mono text-[10px] text-slate-400">{e.createdAt}</span>
                </div>
                <p className="font-sans text-xs text-slate-300">{e.answer}</p>
                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => continueFromEntry(e)}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200"
                  >
                    <CornerDownRight className="h-3 w-3" /> Continue
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteEntry(e.id)}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-200"
                  >
                    <Trash2 className="h-3 w-3" /> Delete
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* LATEST STRUCTURED REPLY (WITH PHOTOS, VIDEOS, SOURCES + SCROLLABLE / COLLAPSIBLE VIEW) */}
      {latest && (
        <div className="ios-squircle border border-cyan-500/25 bg-black/45 p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          <div className={`lg:col-span-7 space-y-3 ${replyExpanded ? "" : "max-h-56 overflow-y-auto pr-1"}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
              <span className="font-mono text-xs font-bold text-cyan-300">
                Q: {latest.question}
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <SpeakButton text={latest.answer} compact />
                <button
                  type="button"
                  onClick={() => setReplyExpanded((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2 py-1 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25"
                >
                  {replyExpanded ? "Compact ▲" : "Expand ▼"}
                </button>
                <button
                  type="button"
                  onClick={() => continueFromEntry(latest)}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2 py-1 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                >
                  <CornerDownRight className="h-3 w-3" /> Continue
                </button>
                <button
                  type="button"
                  onClick={() => deleteEntry(latest.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-400/35 bg-rose-500/15 px-2 py-1 font-mono text-[10px] font-bold text-rose-200 hover:bg-rose-500/25"
                >
                  <Trash2 className="h-3 w-3" /> Delete
                </button>
              </div>
            </div>

            {latest.agentSteps && latest.agentSteps.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-mono text-[10px] font-bold uppercase text-cyan-400">
                  ⚡ Agent Pipeline:
                </span>
                {latest.agentSteps.map((step, i) => (
                  <span
                    key={i}
                    className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-200"
                  >
                    {step}
                  </span>
                ))}
              </div>
            )}

            <p className="font-sans text-sm sm:text-[15px] font-medium leading-relaxed text-white">{latest.answer}</p>

            {latest.needsClarification && latest.clarificationOptions && latest.clarificationOptions.length > 0 && (
              <div className="rounded-xl border border-amber-400/40 bg-amber-950/25 p-3 space-y-2">
                <div className="font-mono text-[10px] font-bold uppercase text-amber-300">
                  ❓ Tap an option to clarify (for 100% accuracy):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {latest.clarificationOptions.map((opt) => (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => void runAsk(`${latest.question} — specifically: ${opt}`)}
                      className="rounded-xl border border-amber-400/45 bg-amber-500/20 px-3 py-1.5 font-mono text-xs font-bold text-amber-100 hover:bg-amber-500/35 transition"
                    >
                      {opt} →
                    </button>
                  ))}
                </div>
              </div>
            )}

            {latest.places && latest.places.length > 0 && (
              <div className="space-y-1.5">
                {latest.places.map((pl, idx) => (
                  <div
                    key={`${pl.lat}-${pl.lng}-${idx}`}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-950/25 px-3 py-2"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 font-sans text-xs font-bold text-emerald-200">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span className="truncate">{pl.name}</span>
                      </div>
                      <p className="font-sans text-[11px] text-slate-300">{pl.address}</p>
                      <p className="font-mono text-[10px] text-emerald-300/80">
                        GPS: {pl.lat.toFixed(5)}, {pl.lng.toFixed(5)}
                      </p>
                    </div>
                    <a
                      href={pl.mapUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-100 hover:bg-emerald-500/35"
                    >
                      Open Map <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                ))}
              </div>
            )}

            {latest.highlights.length > 0 && (
              <ul className="space-y-1.5 border-l-2 border-cyan-400/50 pl-3">
                {latest.highlights.map((h, i) => (
                  <li key={i} className="font-sans text-xs leading-relaxed text-slate-300">
                    {h}
                  </li>
                ))}
              </ul>
            )}

            {latest.sources.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-2 border-t border-white/10">
                {latest.sources.map((s, i) => (
                  <button
                    key={`${s.url}-${i}`}
                    type="button"
                    onClick={() => onOpenReader?.({ title: s.title, source: s.publisher, url: s.url })}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20"
                  >
                    <span>[{i + 1}] {s.publisher}</span>
                    <ExternalLink className="h-3 w-3" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 space-y-3">
            {activeVideo && (
              <div className="rounded-2xl border border-rose-400/40 bg-black overflow-hidden">
                <div className="flex items-center justify-between px-3 py-1.5 bg-slate-900/90 font-mono text-[10px] text-white">
                  <span>{activeVideo.title}</span>
                  <button type="button" onClick={() => setActiveVideo(null)} className="text-slate-300 hover:text-white">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="aspect-video w-full">
                  <iframe
                    src={`https://www.youtube.com/embed/${activeVideo.videoId}?autoplay=1`}
                    title={activeVideo.title}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full"
                  />
                </div>
              </div>
            )}

            {latest.photos.length > 0 && (
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-cyan-300">
                  <ImageIcon className="h-3 w-3" /> Verified Photos
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {latest.photos.slice(0, 4).map((p, idx) => (
                    <button
                      key={`${p.url}-${idx}`}
                      type="button"
                      onClick={() => onOpenReader?.({ title: p.caption, source: "Wikimedia Verified", url: p.url, fullContent: `${p.caption} (${stateName}, Nigeria)` })}
                      className="group relative overflow-hidden rounded-xl border border-white/10 bg-slate-900 aspect-[16/10] text-left"
                    >
                      <img
                        src={p.url}
                        alt={p.caption}
                        onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                      <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/40 to-transparent px-2 py-1 font-sans text-[10px] font-medium text-white">
                        {p.caption}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {latest.videos.length > 0 && (
              <div className="space-y-1.5">
                <div className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-rose-300">
                  <Video className="h-3 w-3" /> Related Videos (Tap to Play)
                </div>
                <div className="space-y-1.5">
                  {latest.videos.map((v) => (
                    <button
                      key={v.videoId}
                      type="button"
                      onClick={() => setActiveVideo(v)}
                      className="w-full flex items-center gap-2.5 rounded-xl border border-white/10 bg-white/5 p-1.5 text-left hover:border-rose-400/50 hover:bg-rose-500/10 transition"
                    >
                      <div className="relative h-12 w-20 shrink-0 overflow-hidden rounded-lg bg-black">
                        <img src={v.thumb} alt={v.title} className="h-full w-full object-cover" />
                        <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                          <Play className="h-4 w-4 fill-white text-white" />
                        </span>
                      </div>
                      <span className="font-sans text-xs font-medium text-slate-100">{v.title}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
