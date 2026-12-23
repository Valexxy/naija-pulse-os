"use client";

import {
  Award,
  BatteryCharging,
  CheckCircle2,
  Cpu,
  Flame,
  Gamepad2,
  Gauge,
  KeyRound,
  LogIn,
  LogOut,
  MessageSquareHeart,
  MonitorSmartphone,
  RefreshCw,
  Share2,
  Sparkles,
  Trophy,
  Users,
  Wifi,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import confetti from "canvas-confetti";
import { LocationIntelData } from "./LocalFirstIntelCard";
import { ReceiptShareButton } from "./ReceiptShareButton";
import { useAuth } from "@/contexts";
import { awardServerXp, getRankInfo, getWatClock } from "@/lib/xp-engine";

interface HardwareSpecs {
  deviceType: string;
  cores: number | string;
  ramGb: string;
  gpu: string;
  screen: string;
  downlinkMbps: string;
  rttMs: string;
  netType: string;
  batteryPct: number | null;
  charging: boolean;
  online: boolean;
}

interface DailyState {
  syncKey: string;
  handle: string;
  streak: number;
  lastVisitDate: string;
  xp: number;
  quizAnsweredDate: string;
  quizCorrect: boolean;
  missionsDone: string[];
}

interface LeaderboardEntry {
  handle: string;
  xp: number;
  streak: number;
  town: string;
  state: string;
}

const DAILY_QUESTIONS = [
  {
    q: "Which Nigerian city hosts the famous Onitsha Main Market, one of West Africa's largest commercial hubs?",
    options: ["Awka", "Onitsha", "Nnewi", "Enugu"],
    answer: 1,
  },
  {
    q: "What is the standard time zone across all 36 Nigerian states and FCT Abuja?",
    options: ["GMT +0", "WAT (UTC +1)", "CAT (UTC +2)", "EAT (UTC +3)"],
    answer: 1,
  },
  {
    q: "Which Nigerian fintech unicorn became Africa's highest-valued startup?",
    options: ["Flutterwave", "Paystack", "Interswitch", "Kuda"],
    answer: 0,
  },
  {
    q: "How many Local Government Areas (LGAs) are in Nigeria in total?",
    options: ["540", "774", "360", "612"],
    answer: 1,
  },
  {
    q: "Which Nigerian music genre fused South African log drums with Afrobeats street bounce?",
    options: ["Fuji", "Afro-Amapiano", "Highlife", "Juju"],
    answer: 1,
  },
];

function getRank(xp: number): { title: string; color: string; nextXp: number } {
  if (xp >= 500) return { title: "NAIJA PULSE LEGEND", color: "text-amber-300", nextXp: 1000 };
  if (xp >= 250) return { title: "GOD'S EYE BOSS", color: "text-cyan-300", nextXp: 500 };
  if (xp >= 120) return { title: "AREA COMMANDER", color: "text-emerald-300", nextXp: 250 };
  if (xp >= 40) return { title: "STREET SCOUT", color: "text-violet-300", nextXp: 120 };
  return { title: "JJC ROOKIE", color: "text-slate-300", nextXp: 40 };
}

export function DeviceIntelAndDailyHub({
  locationLabel,
  hasLocation,
  intel,
}: {
  locationLabel: string;
  hasLocation: boolean;
  intel: LocationIntelData | null;
}) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [hw, setHw] = useState<HardwareSpecs>({
    deviceType: "Detecting...",
    cores: "--",
    ramGb: "--",
    gpu: "WebGL",
    screen: "--",
    downlinkMbps: "--",
    rttMs: "--",
    netType: "ONLINE",
    batteryPct: null,
    charging: false,
    online: true,
  });

  const todayKey = new Date().toISOString().slice(0, 10);
  const dailyQuiz = useMemo(() => {
    const dayNum = parseInt(todayKey.replace(/-/g, ""), 10) || 1;
    return DAILY_QUESTIONS[dayNum % DAILY_QUESTIONS.length];
  }, [todayKey]);

  const [daily, setDaily] = useState<DailyState>(() => ({
    syncKey: `NG-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`,
    handle: "@NaijaScout",
    streak: 1,
    lastVisitDate: todayKey,
    xp: 25,
    quizAnsweredDate: "",
    quizCorrect: false,
    missionsDone: [],
  }));
  const [syncInput, setSyncInput] = useState("");
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [syncStatus, setSyncStatus] = useState("");

  // Simple Open-Source Auth (jose JWT + bcryptjs)
  const [authUser, setAuthUser] = useState<{ username: string; xp: number; streak: number } | null>(null);
  const [loginUsername, setLoginUsername] = useState("");
  const [loginPin, setLoginPin] = useState("");
  const [authError, setAuthError] = useState("");
  const [authBusy, setAuthBusy] = useState(false);

  // Nigerian Community Pulse Check-In
  const [pollIdx, setPollIdx] = useState(0);
  const [pollQuestion, setPollQuestion] = useState<{
    id: string;
    category: string;
    question: string;
    options: Array<{ id: string; label: string; crowdKind: string }>;
  } | null>(null);
  const [pollVotes, setPollVotes] = useState<Record<string, number>>({});
  const [pollAnsweredId, setPollAnsweredId] = useState<string>("");

  const [watCountdown, setWatCountdown] = useState("--:--:--");

  // Read deep hardware & browser telemetry
  useEffect(() => {
    if (typeof window === "undefined") return;
    const ua = navigator.userAgent;
    const isMobile = /Android|iPhone|iPod/i.test(ua);
    const isTablet = /iPad|Tablet/i.test(ua) || (navigator.maxTouchPoints > 1 && window.innerWidth >= 768 && window.innerWidth <= 1180);
    const deviceType = isMobile ? "Mobile Phone" : isTablet ? "Tablet" : "Laptop / Desktop";

    const nav = navigator as unknown as {
      deviceMemory?: number;
      connection?: { downlink?: number; rtt?: number; effectiveType?: string };
      getBattery?: () => Promise<{ level: number; charging: boolean }>;
    };

    let gpuName = "Standard GPU";
    try {
      const c = document.createElement("canvas");
      const gl = c.getContext("webgl") || c.getContext("experimental-webgl");
      if (gl && "getExtension" in gl) {
        const wgl = gl as WebGLRenderingContext;
        const dbg = wgl.getExtension("WEBGL_debug_renderer_info");
        if (dbg) {
          const raw = wgl.getParameter(dbg.UNMASKED_RENDERER_WEBGL);
          if (typeof raw === "string") {
            gpuName = raw.replace(/ANGLE \(|, Direct3D.*\)|vs_.*|ps_.*/g, "").trim().slice(0, 28);
          }
        }
      }
    } catch {
      // ignore
    }

    setHw((prev) => ({
      ...prev,
      deviceType,
      cores: navigator.hardwareConcurrency || "--",
      ramGb: nav.deviceMemory ? `${nav.deviceMemory} GB` : "Protected",
      gpu: gpuName,
      screen: `${window.screen.width}×${window.screen.height} (${window.devicePixelRatio || 1}x)`,
      downlinkMbps: nav.connection?.downlink ? `${nav.connection.downlink} Mbps` : "Active",
      rttMs: nav.connection?.rtt !== undefined ? `${nav.connection.rtt} ms` : "--",
      netType: nav.connection?.effectiveType?.toUpperCase() || "WIFI/LAN",
      online: navigator.onLine,
    }));

    nav.getBattery?.().then((b) => {
      setHw((prev) => ({
        ...prev,
        batteryPct: Math.round(b.level * 100),
        charging: b.charging,
      }));
    }).catch(() => {});
  }, []);

  const syncToServer = async (stateToSync: DailyState) => {
    try {
      const res = await fetch("/api/identity-sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...stateToSync,
          state: intel?.state || "Nigeria",
          town: intel?.town || intel?.city || "Nigeria",
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as { leaderboard?: LeaderboardEntry[] };
        if (d.leaderboard) setLeaderboard(d.leaderboard);
      }
      if (authUser) {
        await fetch("/api/auth", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "sync",
            xp: stateToSync.xp,
            streak: stateToSync.streak,
            missionsDone: stateToSync.missionsDone,
            state: intel?.state,
            town: intel?.town || intel?.city,
            lat: intel?.lat,
            lng: intel?.lng,
          }),
        });
      }
    } catch {
      // ignore
    }
  };

  // Check signed-in JWT session + load Community Pulse question
  useEffect(() => {
    fetch("/api/auth")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { user?: { username: string; xp: number; streak: number; missionsDone?: string[] } | null } | null) => {
        if (d?.user) {
          setAuthUser(d.user);
          setDaily((prev) => ({
            ...prev,
            handle: d.user!.username,
            xp: Math.max(prev.xp, d.user!.xp),
            streak: Math.max(prev.streak, d.user!.streak),
            missionsDone: Array.from(new Set([...prev.missionsDone, ...(d.user!.missionsDone ?? [])])),
          }));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetch(`/api/community-poll?idx=${pollIdx}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { question?: typeof pollQuestion; votes?: Record<string, number> } | null) => {
        if (d?.question) {
          setPollQuestion(d.question);
          setPollVotes(d.votes ?? {});
          setPollAnsweredId("");
        }
      })
      .catch(() => {});
  }, [pollIdx]);

  const handleLoginContinue = async () => {
    if (!loginUsername.trim() || !loginPin.trim()) return;
    setAuthBusy(true);
    setAuthError("");
    try {
      const res = await fetch("/api/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "continue",
          username: loginUsername.trim(),
          pin: loginPin.trim(),
          xp: daily.xp,
          streak: daily.streak,
          missionsDone: daily.missionsDone,
          state: intel?.state || "Nigeria",
          town: intel?.town || intel?.city || "Nigeria",
          lat: intel?.lat,
          lng: intel?.lng,
        }),
      });
      const d = (await res.json()) as {
        user?: { username: string; xp: number; streak: number; missionsDone?: string[] };
        error?: string;
      };
      if (!res.ok || !d.user) {
        setAuthError(d.error || "Sign in failed");
        return;
      }
      setAuthUser(d.user);
      setLoginPin("");
      saveDaily({
        ...daily,
        handle: d.user.username,
        xp: Math.max(daily.xp, d.user.xp),
        streak: Math.max(daily.streak, d.user.streak),
        missionsDone: Array.from(new Set([...daily.missionsDone, ...(d.user.missionsDone ?? [])])),
      });
    } finally {
      setAuthBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/auth", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "logout" }),
    });
    setAuthUser(null);
  };

  const handleAnswerPoll = async (opt: { id: string; label: string; crowdKind: string }) => {
    if (!pollQuestion) return;
    setPollAnsweredId(opt.id);
    try {
      const res = await fetch("/api/community-poll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: pollQuestion.id, optionId: opt.id }),
      });
      if (res.ok) {
        const d = (await res.json()) as { votes?: Record<string, number> };
        if (d.votes) setPollVotes(d.votes);
      }
      // Also feed live Ground Truth into /api/crowd-pulse
      await fetch("/api/crowd-pulse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: opt.crowdKind,
          message: `${pollQuestion.category} Check-in: ${opt.label}`,
          town: intel?.town || intel?.city || "Lagos",
          lga: intel?.lga || "",
          state: intel?.state || "Lagos",
          lat: intel?.lat ?? 6.5244,
          lng: intel?.lng ?? 3.3792,
          deviceLat: intel?.lat,
          deviceLng: intel?.lng,
          reporterHandle: authUser?.username || daily.handle,
        }),
      });
      saveDaily({ ...daily, xp: daily.xp + 15 });
    } catch {}
  };

  // Load & update daily streak + XP + Sync Key
  useEffect(() => {
    const onXpUpdated = (ev: Event) => {
      const detail = (ev as CustomEvent<{ xpDelta?: number; totalXp?: number }>).detail;
      if (!detail) return;
      setDaily((prev) => {
        const nextXp =
          typeof detail.totalXp === "number"
            ? Math.max(prev.xp + (detail.xpDelta ?? 0), detail.totalXp)
            : prev.xp + (detail.xpDelta ?? 0);
        const updated = { ...prev, xp: nextXp };
        try {
          localStorage.setItem("naija_pulse_daily_v1", JSON.stringify(updated));
        } catch {}
        return updated;
      });
    };
    window.addEventListener("np-xp-updated", onXpUpdated);
    return () => window.removeEventListener("np-xp-updated", onXpUpdated);
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("naija_pulse_daily_v1");
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DailyState>;
        const key =
          parsed.syncKey ||
          `NG-${Math.random().toString(36).substring(2, 6).toUpperCase()}-${Math.floor(10 + Math.random() * 89)}`;
        const handle = parsed.handle || `@Scout_${key.slice(-2)}`;
        if (parsed.lastVisitDate !== todayKey) {
          const yesterday = new Date(Date.now() - 86_400_000).toISOString().slice(0, 10);
          const nextStreak = parsed.lastVisitDate === yesterday ? (parsed.streak ?? 1) + 1 : 1;
          const updated: DailyState = {
            syncKey: key,
            handle,
            streak: nextStreak,
            lastVisitDate: todayKey,
            xp: (parsed.xp ?? 25) + 15,
            quizAnsweredDate: parsed.quizAnsweredDate ?? "",
            quizCorrect: parsed.quizCorrect ?? false,
            missionsDone: [],
          };
          setDaily(updated);
          localStorage.setItem("naija_pulse_daily_v1", JSON.stringify(updated));
          syncToServer(updated);
        } else {
          const restored: DailyState = {
            syncKey: key,
            handle,
            streak: parsed.streak ?? 1,
            lastVisitDate: todayKey,
            xp: parsed.xp ?? 25,
            quizAnsweredDate: parsed.quizAnsweredDate ?? "",
            quizCorrect: parsed.quizCorrect ?? false,
            missionsDone: parsed.missionsDone ?? [],
          };
          setDaily(restored);
          syncToServer(restored);
        }
      } else {
        localStorage.setItem("naija_pulse_daily_v1", JSON.stringify(daily));
        syncToServer(daily);
      }
    } catch {
      // ignore
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [todayKey]);

  const saveDaily = (next: DailyState) => {
    setDaily(next);
    try {
      localStorage.setItem("naija_pulse_daily_v1", JSON.stringify(next));
    } catch {
      // ignore
    }
    syncToServer(next);
  };

  const handleLinkSyncKey = async () => {
    const key = syncInput.trim().toUpperCase();
    if (!key) return;
    setSyncStatus("Syncing...");
    try {
      const res = await fetch(`/api/identity-sync?key=${encodeURIComponent(key)}`);
      if (res.ok) {
        const d = (await res.json()) as {
          profile?: DailyState | null;
          leaderboard?: LeaderboardEntry[];
        };
        if (d.leaderboard) setLeaderboard(d.leaderboard);
        if (d.profile) {
          saveDaily({ ...d.profile, syncKey: key });
          setSyncStatus(`Synced ${d.profile.handle} (${d.profile.xp} XP)`);
          setSyncInput("");
          return;
        }
      }
      const next = { ...daily, syncKey: key };
      saveDaily(next);
      setSyncStatus(`Linked new device key ${key}`);
      setSyncInput("");
    } catch {
      setSyncStatus("Sync offline");
    }
  };

  // Real-Time Street Reality Index (0-100) from live AQI, Temp, Solar, and Rain
  const realityScore = useMemo(() => {
    if (!intel) return null;
    let score = 88;
    const aqi = intel.airQuality.usAqi ?? 45;
    if (aqi > 150) score -= 24;
    else if (aqi > 100) score -= 14;
    else if (aqi > 50) score -= 6;
    const temp = intel.weather.temperatureC ?? 29;
    if (temp > 36) score -= 10;
    else if (temp > 33) score -= 4;
    const maxRain = Math.max(0, ...(intel.weather.rainRadar?.map((r) => r.prob) ?? [0]));
    if (maxRain >= 70) score -= 12;
    else if (maxRain >= 40) score -= 5;
    return Math.max(35, Math.min(99, score));
  }, [intel]);

  // Auto-complete pinpoint mission when location is locked
  useEffect(() => {
    if (hasLocation && !daily.missionsDone.includes("pin")) {
      saveDaily({
        ...daily,
        xp: daily.xp + 20,
        missionsDone: [...daily.missionsDone, "pin"],
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasLocation]);

  // Countdown to 00:00 WAT
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const lagos = new Date(now.toLocaleString("en-US", { timeZone: "Africa/Lagos" }));
      const midnight = new Date(lagos);
      midnight.setHours(24, 0, 0, 0);
      const diff = Math.max(0, Math.floor((midnight.getTime() - lagos.getTime()) / 1000));
      const h = String(Math.floor(diff / 3600)).padStart(2, "0");
      const m = String(Math.floor((diff % 3600) / 60)).padStart(2, "0");
      const s = String(diff % 60).padStart(2, "0");
      setWatCountdown(`${h}:${m}:${s}`);
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  // Animated 24/7 Live Telemetry Spectrum Canvas (visibility-aware & throttled to ~12fps for battery life)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let t = 0;

    const draw = () => {
      if (typeof document !== "undefined" && document.hidden) return;
      t += 0.14;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const bars = 28;
      const barW = w / bars - 2;
      for (let i = 0; i < bars; i++) {
        const val = 0.25 + 0.7 * Math.abs(Math.sin(t + i * 0.35) * Math.cos(t * 0.4 + i * 0.15));
        const bh = Math.max(4, val * (h - 4));
        const grad = ctx.createLinearGradient(0, h - bh, 0, h);
        grad.addColorStop(0, "#22d3ee");
        grad.addColorStop(1, "#10b981");
        ctx.fillStyle = grad;
        ctx.fillRect(i * (barW + 2), h - bh, barW, bh);
      }
    };
    draw();
    const id = setInterval(draw, 90);
    return () => clearInterval(id);
  }, []);

  const { user: globalAuthUser, setUser: setGlobalAuthUser } = useAuth();
  const [missionAuthMsg, setMissionAuthMsg] = useState("");
  const watClock = useMemo(() => getWatClock(), []);
  const effectiveXp = globalAuthUser ? globalAuthUser.xp : 0;
  const rank = getRankInfo(effectiveXp);
  const answeredToday = daily.quizAnsweredDate === todayKey;

  const handleAnswerQuiz = (idx: number) => {
    if (answeredToday) return;
    const correct = idx === dailyQuiz.answer;
    saveDaily({
      ...daily,
      quizAnsweredDate: todayKey,
      quizCorrect: correct,
      xp: daily.xp + (correct ? 35 : 10),
    });
  };

  const [groundVotes, setGroundVotes] = useState<Record<string, string>>({});
  const [aiVerdict, setAiVerdict] = useState<string>("");
  const [tapScore, setTapScore] = useState(0);
  const [tapClaimedToday, setTapClaimedToday] = useState(false);

  const submitGroundVote = async (key: string, choice: string) => {
    if (groundVotes[key]) return;
    setGroundVotes((prev) => ({ ...prev, [key]: choice }));
    confetti({ particleCount: 40, spread: 55, origin: { y: 0.75 } });
    saveDaily({ ...daily, xp: daily.xp + 15 });
    try {
      const [, aiRes] = await Promise.all([
        fetch("/api/community-poll", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            state: intel?.state || "Nigeria",
            city: intel?.town || intel?.city || locationLabel,
            question: key,
            answer: choice,
          }),
        }),
        fetch("/api/ai-brain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "ground_truth",
            state: intel?.state || "Nigeria",
            city: intel?.town || intel?.city || locationLabel,
            question: key,
            answer: choice,
            tempC: intel?.weather?.temperatureC ?? null,
            usAqi: intel?.airQuality?.usAqi ?? null,
          }),
        }),
      ]);
      if (aiRes.ok) {
        const aj = (await aiRes.json()) as { verdict?: string };
        if (aj.verdict) setAiVerdict(aj.verdict);
      }
    } catch {}
  };

  const toggleMission = async (id: string) => {
    if (!globalAuthUser) {
      setMissionAuthMsg("Sign in at top to earn XP & save missions!");
      return;
    }
    const scopedId = `mission:${id}:${watClock.dateKey}`;
    if (globalAuthUser.missionsDone?.includes(scopedId)) return;
    setMissionAuthMsg("");
    const res = await awardServerXp(`mission:${id}`, 20, {
      state: intel?.state,
      town: intel?.town || intel?.city,
    });
    if (res.requiresAuth) {
      setMissionAuthMsg("Sign in at top to earn XP & save missions!");
      return;
    }
    if (res.user) {
      setGlobalAuthUser(res.user);
      saveDaily({
        ...daily,
        xp: res.user.xp,
        streak: res.user.streak,
        missionsDone: res.user.missionsDone,
      });
    }
    // Refresh persistent leaderboard
    try {
      const lbRes = await fetch("/api/xp/award");
      if (lbRes.ok) {
        const lbJson = (await lbRes.json()) as {
          leaderboard?: Array<{ username: string; xp: number; streak: number; city: string; state?: string; badge: string }>;
        };
        if (lbJson.leaderboard?.length) {
          setLeaderboard(
            lbJson.leaderboard.map((l) => ({
              handle: `@${l.username}`,
              town: l.city,
              state: l.state || l.city,
              xp: l.xp,
              streak: l.streak,
            }))
          );
        }
      }
    } catch {}
  };

  const handleShareStreak = async () => {
    const text = `My NAIJA PULSE OS Rank: ${rank.title} (${daily.xp} XP · ${daily.streak}-Day Streak) live from ${locationLabel}!`;
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({ title: "Naija Pulse OS Streak", text, url: window.location.href });
        return;
      } catch {
        // fallback
      }
    }
    navigator.clipboard?.writeText(text);
  };

  return (
    <section
      ref={cardRef}
      className="bento-card rounded-2xl border-emerald-500/30 p-4"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold text-emerald-300 uppercase">
            <MonitorSmartphone className="h-4 w-4 text-cyan-400" />
            DEVICE INTELLIGENCE + 24/7 DAILY PULSE STREAK
            <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] text-amber-300">
              🔥 {daily.streak}D STREAK
            </span>
            <span className={`rounded bg-slate-900 px-1.5 py-0.5 text-[9px] ${rank.colorClass}`}>
              {rank.title} · {daily.xp} XP
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Live hardware &amp; network telemetry from your device + daily Naija XP missions resetting in {watCountdown} WAT
          </p>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleShareStreak}
            className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25"
          >
            <Share2 className="h-3 w-3" />
            FLEX RANK
          </button>
          <ReceiptShareButton targetRef={cardRef} fileName="device-streak" />
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* 1. Deep Device Hardware & Network Telemetry */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 lg:col-span-4">
          <div className="mb-2 flex items-center justify-between font-mono text-[10px] font-bold text-cyan-300 uppercase">
            <span className="inline-flex items-center gap-1">
              <Cpu className="h-3.5 w-3.5" />
              YOUR DEVICE HARDWARE
            </span>
            <span className="text-emerald-400">{hw.deviceType}</span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 font-mono text-[10px]">
            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2">
              <span className="block text-[8px] text-slate-400">CPU / RAM</span>
              <span className="font-bold text-white">
                {hw.cores} Cores · {hw.ramGb}
              </span>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2">
              <span className="block text-[8px] text-slate-400">NET / PING</span>
              <span className="inline-flex items-center gap-1 font-bold text-cyan-300">
                <Wifi className="h-3 w-3" />
                {hw.netType} · {hw.downlinkMbps}
              </span>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2">
              <span className="block text-[8px] text-slate-400">GPU RENDERER</span>
              <span className="block truncate font-bold text-violet-300" title={hw.gpu}>
                {hw.gpu}
              </span>
            </div>
            <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2">
              <span className="block text-[8px] text-slate-400">POWER / DISPLAY</span>
              <span className="inline-flex items-center gap-1 font-bold text-emerald-300">
                <BatteryCharging className="h-3 w-3" />
                {hw.batteryPct !== null ? `${hw.batteryPct}%${hw.charging ? "⚡" : ""}` : hw.screen}
              </span>
            </div>
          </div>

          <div className="mt-2 rounded-lg border border-slate-800/80 bg-slate-900/50 p-2">
            <div className="mb-1 flex items-center justify-between font-mono text-[8px] text-slate-400">
              <span className="inline-flex items-center gap-1">
                <Gauge className="h-3 w-3 text-emerald-400" />
                24/7 LIVE SWARM HEARTBEAT
              </span>
              <span className="text-emerald-300">{hw.rttMs !== "--" ? `RTT ${hw.rttMs}` : "ACTIVE"}</span>
            </div>
            <canvas ref={canvasRef} width={280} height={28} className="h-7 w-full rounded" />
          </div>
        </div>

        {/* 2. Daily 24/7 Missions & XP Bar (Logged-in Users Only) */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 lg:col-span-4">
          <div className="mb-2 flex items-center justify-between font-mono text-[10px] font-bold text-amber-300 uppercase">
            <span className="inline-flex items-center gap-1">
              <Trophy className="h-3.5 w-3.5" />
              {watClock.period === "NIGHT" ? "NIGHT WATCH MISSIONS (+20 XP)" : "DAILY STREET MISSIONS (+20 XP)"}
            </span>
            <span>
              {globalAuthUser
                ? `${(globalAuthUser.missionsDone ?? []).filter((m) => m.startsWith("mission:") && m.endsWith(watClock.dateKey)).length}/4 DONE`
                : "SIGN IN FOR XP"}
            </span>
          </div>

          <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all"
              style={{ width: `${globalAuthUser ? rank.progressPct : 0}%` }}
            />
          </div>

          {missionAuthMsg && (
            <p className="mb-2 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 font-mono text-[9px] text-amber-200">
              {missionAuthMsg}
            </p>
          )}

          <div className="space-y-1.5 font-mono text-[10px]">
            {(watClock.period === "NIGHT"
              ? [
                  { id: "pin", label: `Lock ${intel?.town || "Your Area"} Night Pinpoint` },
                  { id: "nepa", label: "Report Live NEPA / Inverter Status" },
                  { id: "night_safety", label: "Verify Night Street Lighting & Traffic" },
                  { id: "vibe", label: "Tune into Local Night FM or Live TV" },
                ]
              : [
                  { id: "pin", label: `Lock ${intel?.town || "Your Area"} Exact Pinpoint` },
                  { id: "news", label: "Read or Listen to Local News First" },
                  { id: "crowd", label: "Check or Drop a Street Crowd Alert" },
                  { id: "vibe", label: "Play a Track or Live Nigerian Radio/TV" },
                ]
            ).map((m) => {
              const scopedId = `mission:${m.id}:${watClock.dateKey}`;
              const done = Boolean(globalAuthUser?.missionsDone?.includes(scopedId));
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void toggleMission(m.id)}
                  className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left transition ${
                    done
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                      : "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-amber-400/50"
                  }`}
                >
                  <span className="truncate">{m.label}</span>
                  {done ? (
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <span className="shrink-0 text-[8px] text-amber-300">
                      {globalAuthUser ? "+20 XP" : "LOCKED"}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>

      </div>

      {/* Unified Daily XP, Leaderboard & Ground-Truth Arena */}
      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div className="rounded-xl border border-amber-500/30 bg-slate-950/80 p-3 lg:col-span-12">
          <div className="mb-1.5 flex items-center justify-between font-mono text-[10px] font-bold text-amber-300 uppercase">
            <span className="inline-flex items-center gap-1">
              <Users className="h-3.5 w-3.5" />
              SCOUTS LEADERBOARD · REALITY {realityScore ?? "--"}/100
            </span>
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 text-[8px] text-emerald-300">
              {rank.title}
            </span>
          </div>
          <div className="mb-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-900">
            <div
              className="h-full rounded-full bg-gradient-to-r from-amber-400 via-emerald-400 to-cyan-400 transition-all"
              style={{ width: `${Math.min(100, realityScore ?? 50)}%` }}
            />
          </div>
          <div className="space-y-1 font-mono text-[10px]">
            {leaderboard.slice(0, 5).map((lb, idx) => {
              const tier = getRankInfo(lb.xp).badge;
              return (
                <div
                  key={`${lb.handle}-${idx}`}
                  className="flex items-center justify-between rounded-md bg-slate-900/70 px-2 py-1"
                >
                  <span className="truncate text-slate-200">
                    <strong className="text-amber-300">#{idx + 1}</strong> {lb.handle}{" "}
                    <span className="text-[9px] text-slate-400">({lb.town} · {lb.streak}D)</span>
                  </span>
                  <span className="shrink-0 flex items-center gap-1.5">
                    <span className="rounded bg-cyan-500/15 px-1 py-0.5 text-[8px] text-cyan-300">{tier}</span>
                    <strong className="text-emerald-300">{lb.xp} XP</strong>
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
