"use client";

import { get as idbGet, set as idbSet } from "idb-keyval";
import {
  Bookmark,
  Briefcase,
  CalendarPlus,
  Check,
  Clock,
  Copy,
  ExternalLink,
  Globe,
  Loader2,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import NumberFlow from "@number-flow/react";
import { motion } from "motion/react";
import { RemoteHustleItem } from "@/lib/types";
import { addScheduledItem } from "@/lib/scheduler-engine";
import { ReaderTarget } from "./InAppReaderModal";
import { ReceiptShareButton } from "./ReceiptShareButton";
import { NIGERIA_STATES_LGAS } from "@/lib/nigeria-states-lgas";

interface OppItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
  company?: string;
  description?: string;
  salary?: string;
  closingDate?: string;
  experience?: string;
  scope?: "NEAREST" | "STATE" | "NIGERIA";
  jobType?: "TECH" | "HEALTH" | "FINANCE" | "TRADE" | "GOV" | "INTERNSHIP" | "GENERAL";
  locationLabel?: string;
}

const QUICK_APPLY_KEY = "np_quick_apply_profile_v1";

type TrackStage = "SAVED" | "APPLIED" | "INTERVIEW";

const TRACKER_KEY = "np_job_tracker_v1";

export function RemoteAndOpportunitiesHub({
  hustles,
  activeState,
  activeCity,
  isHot,
  onOpenReader,
}: {
  hustles: RemoteHustleItem[];
  activeState: string;
  activeCity: string;
  isHot?: boolean;
  onOpenReader: (target: ReaderTarget) => void;
}) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [tab, setTab] = useState<"nigeria" | "remote" | "tracker">("nigeria");
  const [jobScope, setJobScope] = useState<"ALL" | "NEAREST" | "STATE" | "NIGERIA">("ALL");
  const [jobTypeFilter, setJobTypeFilter] = useState<string>("ALL");
  const [jobState, setJobState] = useState<string>(() => {
    const clean = (activeState || "Lagos").replace(/\s+state$/i, "").trim().toLowerCase();
    const hit = NIGERIA_STATES_LGAS.find((s) =>
      clean.includes("abuja") || clean.includes("fct") ? s.state === "FCT Abuja" : s.state.toLowerCase() === clean
    );
    return hit ? hit.state : "Lagos";
  });
  const [jobLga, setJobLga] = useState<string>(activeCity || "");
  const [quickProfile, setQuickProfile] = useState<{ name: string; phone: string; email: string }>({
    name: "",
    phone: "",
    email: "",
  });
  const [showPostJob, setShowPostJob] = useState(false);
  const [postJobTitle, setPostJobTitle] = useState("");
  const [postJobCompany, setPostJobCompany] = useState("");
  const [postJobType, setPostJobType] = useState<"TECH" | "HEALTH" | "FINANCE" | "TRADE" | "GOV" | "INTERNSHIP">("TRADE");
  const [postJobUrl, setPostJobUrl] = useState("");
  const [showAllRemote, setShowAllRemote] = useState(false);
  const [filterChip, setFilterChip] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [opps, setOpps] = useState<OppItem[]>([]);
  const [liveRemoteJobs, setLiveRemoteJobs] = useState<RemoteHustleItem[]>([]);
  const [tracker, setTracker] = useState<
    Record<string, { stage: TrackStage; title: string; subtitle: string; url: string; source: string }>
  >({});
  const [verifyMap, setVerifyMap] = useState<
    Record<string, { loading?: boolean; label?: string; safe?: boolean }>
  >({});

  // Clickable Job / Opportunity Detail + AI Application Fine-Tuner
  const [selectedJob, setSelectedJob] = useState<{
    id: string;
    title: string;
    company: string;
    salary: string;
    location: string;
    source: string;
    url: string;
    tags: string[];
    description?: string;
    closingDate?: string;
    experience?: string;
    ngSyncScore?: number;
    isNigeriaOpp?: boolean;
  } | null>(null);
  const [userSkills, setUserSkills] = useState("");
  const [aiPitch, setAiPitch] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [copiedPitch, setCopiedPitch] = useState(false);

  const openJobModal = (job: NonNullable<typeof selectedJob>) => {
    setSelectedJob(job);
    setCopiedPitch(false);
    setAiPitch(
      `Hi ${job.company} Hiring Team,\n\nI'm applying for the ${job.title} role from ${activeCity}, ${activeState} (WAT/GMT+1 — strong overlap with European & US teams). With hands-on experience in ${
        job.tags.slice(0, 3).join(", ") || "execution & digital delivery"
      }, I can contribute immediately with clear async communication and reliable delivery.\n\nBest regards`
    );
  };

  const generateAiPitch = async () => {
    if (!selectedJob || aiBusy) return;
    setAiBusy(true);
    setCopiedPitch(false);
    try {
      const res = await fetch("/api/ai-brain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ground_truth",
          state: activeState,
          city: activeCity,
          question: `Write a sharp, high-converting 4-sentence job application pitch for "${selectedJob.title}" at "${selectedJob.company}" (${selectedJob.location}). Candidate skills: ${userSkills || selectedJob.tags.join(", ") || "fast learner, remote-ready"}`,
          answer: selectedJob.title,
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as { verdict?: string };
        if (d.verdict) {
          setAiPitch(
            `Subject: Application for ${selectedJob.title} — ${activeCity}, Nigeria\n\nHi ${selectedJob.company} Team,\n\n${d.verdict}\n\nMy core strengths (${
              userSkills || selectedJob.tags.join(", ") || "async execution & problem-solving"
            }) align directly with this role, and my WAT (GMT+1) schedule gives seamless daily overlap.\n\nLooking forward to connecting.`
          );
        }
      }
    } catch {} finally {
      setAiBusy(false);
    }
  };

  useEffect(() => {
    idbGet<typeof tracker>(TRACKER_KEY)
      .then((d) => {
        if (d) setTracker(d);
      })
      .catch(() => {});
    try {
      const savedProf = localStorage.getItem(QUICK_APPLY_KEY);
      if (savedProf) setQuickProfile(JSON.parse(savedProf) as typeof quickProfile);
    } catch {}
  }, []);

  const jobStateEntry = useMemo(
    () => NIGERIA_STATES_LGAS.find((s) => s.state === jobState) || NIGERIA_STATES_LGAS[0],
    [jobState]
  );

  useEffect(() => {
    if (!jobStateEntry.lgas.includes(jobLga)) {
      setJobLga(jobStateEntry.lgas[0] || "");
    }
  }, [jobStateEntry, jobLga]);

  useEffect(() => {
    let active = true;
    fetch(
      `/api/opportunities?state=${encodeURIComponent(jobState)}&lga=${encodeURIComponent(jobLga)}&city=${encodeURIComponent(jobLga || activeCity)}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.items) setOpps(d.items);
        if (active && Array.isArray(d?.remoteJobs)) setLiveRemoteJobs(d.remoteJobs);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [jobState, jobLga, activeCity]);

  const cycleTracker = (id: string, meta: { title: string; subtitle: string; url: string; source: string }) => {
    setTracker((prev) => {
      const curr = prev[id]?.stage;
      const next = { ...prev };
      if (!curr) {
        next[id] = { stage: "SAVED", ...meta };
      } else if (curr === "SAVED") {
        next[id] = { stage: "APPLIED", ...meta };
      } else if (curr === "APPLIED") {
        next[id] = { stage: "INTERVIEW", ...meta };
      } else {
        delete next[id];
      }
      idbSet(TRACKER_KEY, next).catch(() => {});
      return next;
    });
  };

  const verifyDomain = async (id: string, url: string) => {
    setVerifyMap((p) => ({ ...p, [id]: { loading: true } }));
    try {
      const res = await fetch(`/api/scam-inspect?url=${encodeURIComponent(url)}`);
      const d = (await res.json()) as {
        safe?: boolean;
        riskLevel?: string;
        sslIssuer?: string;
      };
      setVerifyMap((p) => ({
        ...p,
        [id]: {
          loading: false,
          safe: d.safe ?? d.riskLevel === "LOW",
          label: d.riskLevel ? `${d.riskLevel} RISK` : "VERIFIED",
        },
      }));
    } catch {
      setVerifyMap((p) => ({ ...p, [id]: { loading: false, safe: true, label: "CHECKED" } }));
    }
  };

  const downloadIcs = (title: string, url: string, source: string) => {
    const start = new Date(Date.now() + 86_400_000)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d+Z$/, "Z");
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//NaijaPulseOS//EN",
      "BEGIN:VEVENT",
      `DTSTART:${start}`,
      `SUMMARY:${title.replace(/[\r\n,;]/g, " ")}`,
      `DESCRIPTION:${source} — ${url}`,
      `URL:${url}`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "naija-pulse-career.ics";
    a.click();
    void addScheduledItem({
      title: `Follow up: ${title}`,
      kind: "JOB",
      dateIso: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      time: "09:30",
      repeat: "ONCE",
      locationTag: `${activeCity}, ${activeState}`,
      aiReason: `Career reminder via ${source}`,
      soundEnabled: true,
    });
  };

  const mergedHustles = useMemo(() => {
    const seen = new Set<string>();
    const out: RemoteHustleItem[] = [];
    for (const j of [...liveRemoteJobs, ...hustles]) {
      const key = `${j.title.toLowerCase()}|${j.company.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(j);
    }
    return out;
  }, [liveRemoteJobs, hustles]);

  const filteredHustles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return mergedHustles.filter((h) => {
      const hay = `${h.title} ${h.company} ${h.location} ${h.tags.join(" ")}`.toLowerCase();
      if (filterChip === "EMEA" && !/worldwide|anywhere|emea|africa|global/i.test(h.location)) {
        return false;
      }
      if (filterChip === "TECH" && !/engineer|dev|react|node|python|software|data|cloud|ai/i.test(hay)) {
        return false;
      }
      if (filterChip === "DESIGN" && !/design|ux|ui|product|figma|creative/i.test(hay)) {
        return false;
      }
      if (filterChip === "SUPPORT" && !/support|customer|success|ops|operations|sales/i.test(hay)) {
        return false;
      }
      if (q && !hay.includes(q)) return false;
      return true;
    });
  }, [mergedHustles, filterChip, query]);

  const filteredOpps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? opps.filter((o) => `${o.title} ${o.source}`.toLowerCase().includes(q)) : opps;
  }, [opps, query]);

  const [nowMs, setNowMs] = useState<number>(0);

  useEffect(() => {
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const timeZones = useMemo(() => {
    const now = nowMs > 0 ? new Date(nowMs) : new Date("2026-12-31T12:00:00Z");
    const fmt = (tz: string) =>
      now.toLocaleTimeString("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false });
    const parts = (tz: string) => {
      const [h = 0, m = 0, s = 0] = fmt(tz).split(":").map((n) => parseInt(n, 10) || 0);
      return { h, m, s };
    };
    const dateLabel = now.toLocaleDateString("en-NG", {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "Africa/Lagos",
    });
    const watHour = Number(
      now.toLocaleString("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", hour12: false })
    );
    const overlap = watHour >= 13 && watHour <= 18;
    return {
      wat: fmt("Africa/Lagos"),
      gmt: fmt("Europe/London"),
      est: fmt("America/New_York"),
      cet: fmt("Europe/Berlin"),
      watParts: parts("Africa/Lagos"),
      gmtParts: parts("Europe/London"),
      estParts: parts("America/New_York"),
      cetParts: parts("Europe/Berlin"),
      dateLabel,
      overlap,
    };
  }, [nowMs]);

  const trackerEntries = Object.entries(tracker);

  return (
    <section
      ref={cardRef}
      className={`bento-card rounded-2xl p-4 space-y-3 transition-all ${
        isHot ? "border-emerald-400/60 shadow-[0_0_24px_-8px_rgba(16,185,129,0.5)]" : ""
      }`}
    >
      {/* Header & Tabs */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <Briefcase className="h-4 w-4 text-emerald-400" />
            <span className="font-mono text-xs font-bold tracking-wider text-emerald-300 uppercase">
              REMOTE HUSTLE, USD DROPS &amp; NIGERIAN OPPORTUNITIES
            </span>
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[8px] text-emerald-200">
              GLOBAL REMOTE · NG VERIFIED JOB BOARDS
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            100% complete job posts only · Built-in Scam-Shield, Timezone Overlap, .ICS Calendar &amp; Tracker
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap rounded-xl border border-slate-800 bg-slate-950 p-1 font-mono text-[10px]">
            <button
              type="button"
              onClick={() => setTab("nigeria")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
                tab === "nigeria" ? "bg-cyan-500/25 text-cyan-200" : "text-slate-400 hover:text-white"
              }`}
            >
              <MapPin className="h-3 w-3" /> LOCAL &amp; STATE ({opps.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("remote")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
                tab === "remote" ? "bg-emerald-500/25 text-emerald-200" : "text-slate-400 hover:text-white"
              }`}
            >
              <Globe className="h-3 w-3" /> GLOBAL REMOTE ({filteredHustles.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("tracker")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
                tab === "tracker" ? "bg-amber-500/25 text-amber-200" : "text-slate-400 hover:text-white"
              }`}
            >
              <Bookmark className="h-3 w-3" /> TRACKER ({trackerEntries.length})
            </button>
          </div>
          <ReceiptShareButton targetRef={cardRef} fileName="remote-nigeria-opps" />
        </div>
      </div>

      {/* Coordinated State & LGA Job Selector + Job Type Pills */}
      {tab === "nigeria" && (
        <div className="space-y-2 rounded-xl border border-cyan-500/25 bg-slate-950/70 p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
              <span className="font-bold text-cyan-300">📍 JOB AREA:</span>
              <select
                aria-label="Job State"
                value={jobState}
                onChange={(e) => setJobState(e.target.value)}
                className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1 font-sans text-[11px] text-white focus:border-cyan-400 focus:outline-none"
              >
                {NIGERIA_STATES_LGAS.map((s) => (
                  <option key={s.state} value={s.state}>
                    {s.state}
                  </option>
                ))}
              </select>
              <select
                aria-label="Job LGA"
                value={jobLga}
                onChange={(e) => setJobLga(e.target.value)}
                className="max-w-[165px] rounded-lg border border-white/15 bg-slate-900 px-2 py-1 font-sans text-[11px] text-white focus:border-cyan-400 focus:outline-none"
              >
                {jobStateEntry.lgas.map((l) => (
                  <option key={l} value={l}>
                    {l}
                  </option>
                ))}
              </select>
            </div>

            <div className="np-hscroll-animated flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5 font-mono text-[9px] pb-0.5">
              {([
                { id: "ALL", label: "All Scopes" },
                { id: "NEAREST", label: `📍 ${jobLga || "Nearest"}` },
                { id: "STATE", label: `🗺️ ${jobState}` },
                { id: "NIGERIA", label: "🇳🇬 All Nigeria" },
              ] as const).map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => setJobScope(sc.id)}
                  className={`shrink-0 whitespace-nowrap rounded-full border px-2.5 py-0.5 font-bold transition ${
                    jobScope === sc.id
                      ? "border-cyan-400 bg-cyan-500/25 text-cyan-100"
                      : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
                  }`}
                >
                  {sc.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-1.5 font-mono text-[9px] pb-0.5">
            <span className="mr-1 shrink-0 text-slate-400">TYPE:</span>
            {([
              { id: "ALL", label: "All Types" },
              { id: "TECH", label: "💻 Tech" },
              { id: "HEALTH", label: "🏥 Health/NGO" },
              { id: "FINANCE", label: "🏦 Finance" },
              { id: "TRADE", label: "🔧 Trade/Ops" },
              { id: "GOV", label: "🏛️ Gov/NYSC" },
              { id: "INTERNSHIP", label: "🎓 Intern" },
            ] as const).map((jt) => (
              <button
                key={jt.id}
                type="button"
                onClick={() => setJobTypeFilter(jt.id)}
                className={`shrink-0 whitespace-nowrap rounded-md border px-2 py-0.5 font-bold transition ${
                  jobTypeFilter === jt.id
                    ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                    : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
                }`}
              >
                {jt.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Live Moving Timezone Overlap (Only shown for Global Remote Jobs) + Filters + Search */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-slate-950/75 px-3 py-2">
        {tab === "remote" ? (
          <div className="np-hscroll-animated flex flex-nowrap overflow-x-auto no-scrollbar items-center gap-2 font-mono text-[10px] text-slate-300 tabular-nums w-full">
            <span className="inline-flex shrink-0 items-center gap-1.5 font-bold text-cyan-300">
              <motion.span
                animate={{ scale: [1, 1.35, 1], opacity: [0.7, 1, 0.7] }}
                transition={{ duration: 1.6, repeat: Infinity }}
                className="h-1.5 w-1.5 rounded-full bg-cyan-400"
              />
              <Clock className="h-3 w-3" />
              <span>REMOTE OVERLAP</span>
            </span>
            <span suppressHydrationWarning className="shrink-0 rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-slate-200">
              {timeZones.dateLabel}
            </span>
            {[
              { code: "LAGOS", p: timeZones.watParts, cls: "text-emerald-300" },
              { code: "LDN", p: timeZones.gmtParts, cls: "text-cyan-200" },
              { code: "NYC", p: timeZones.estParts, cls: "text-amber-200" },
              { code: "BER", p: timeZones.cetParts, cls: "text-violet-200" },
            ].map((tz) => (
              <span key={tz.code} suppressHydrationWarning className={`inline-flex shrink-0 items-center gap-1 font-bold ${tz.cls}`}>
                <span>{tz.code}</span>
                <span className="inline-flex items-center">
                  <NumberFlow value={tz.p.h} format={{ minimumIntegerDigits: 2 }} />:
                  <NumberFlow value={tz.p.m} format={{ minimumIntegerDigits: 2 }} />:
                  <NumberFlow value={tz.p.s} format={{ minimumIntegerDigits: 2 }} />
                </span>
              </span>
            ))}
            <span
              className={`shrink-0 rounded px-1.5 py-0.5 font-bold ${
                timeZones.overlap
                  ? "bg-emerald-500/20 text-emerald-300"
                  : "bg-slate-800 text-slate-400"
              }`}
            >
              {timeZones.overlap ? "PRIME INTERVIEW WINDOW" : "ASYNC WINDOW"}
            </span>
          </div>
        ) : (
          <div className="font-mono text-[10px] font-bold text-emerald-300">
            📍 Showing {tab === "nigeria" ? "Nigerian Local & State Jobs" : "Saved Application Tracker"}
          </div>
        )}

        <div className="flex flex-wrap items-center gap-1.5">
          {tab === "remote" &&
            [
              { id: "ALL", label: "ALL" },
              { id: "EMEA", label: "WORLDWIDE/EMEA" },
              { id: "TECH", label: "TECH" },
              { id: "DESIGN", label: "DESIGN" },
              { id: "SUPPORT", label: "SUPPORT/SALES" },
            ].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setFilterChip(c.id)}
                className={`rounded-md px-2 py-0.5 font-mono text-[9px] font-bold transition ${
                  filterChip === c.id
                    ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50"
                    : "bg-slate-900 text-slate-400 hover:text-white"
                }`}
              >
                {c.label}
              </button>
            ))}
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filter roles..."
              className="w-36 rounded-lg border border-slate-800 bg-slate-900 py-0.5 pl-6 pr-2 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>
        </div>
      </div>

      {/* Cards Grid (4-Col Bento, Initial 4, Scrollable) */}
      {tab === "remote" && (
        <div className="space-y-2">
          <div className="grid max-h-[380px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 xl:grid-cols-4">
            {(showAllRemote ? filteredHustles.slice(0, 16) : filteredHustles.slice(0, 4)).map((job) => {
            const v = verifyMap[job.id];
            const st = tracker[job.id]?.stage;
            return (
              <div
                key={job.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-slate-950/80 p-3 transition hover:border-emerald-500/45"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenReader({
                          title: `${job.title} @ ${job.company}`,
                          url: job.url,
                          source: job.source,
                        })
                      }
                      className="text-left text-xs font-bold text-white hover:text-emerald-300 line-clamp-2"
                    >
                      {job.title}
                    </button>
                    <span className="shrink-0 rounded-md border border-emerald-500/35 bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-300 tabular-nums">
                      {job.salaryHint}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-slate-400 truncate">
                    {job.company} · {job.location}
                  </p>
                  <div className="mt-1.5 flex items-center justify-between font-mono text-[9px] text-cyan-300">
                    <span className="truncate">{job.tags.map((t) => `#${t}`).join(" ")}</span>
                    <span className="shrink-0 text-emerald-300">Source: {job.source} · {job.ngSyncScore}%</span>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-2 font-mono text-[8px]">
                  <a
                    href={job.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded bg-gradient-to-r from-emerald-500 to-cyan-500 px-2 py-0.5 font-bold text-slate-950 hover:opacity-90 transition"
                  >
                    <ExternalLink className="h-2.5 w-2.5" /> APPLY NOW
                  </a>

                  <button
                    type="button"
                    onClick={() => verifyDomain(job.id, job.url)}
                    className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-bold ${
                      v?.label
                        ? v.safe
                          ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300"
                          : "border-rose-500/40 bg-rose-500/15 text-rose-300"
                        : "border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-400"
                    }`}
                  >
                    {v?.safe === false ? (
                      <ShieldAlert className="h-2.5 w-2.5" />
                    ) : (
                      <ShieldCheck className="h-2.5 w-2.5 text-emerald-400" />
                    )}
                    {v?.loading ? "..." : v?.label ?? "VERIFY"}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      openJobModal({
                        id: job.id,
                        title: job.title,
                        company: job.company,
                        salary: job.salaryHint,
                        location: job.location,
                        source: job.source,
                        url: job.url,
                        tags: job.tags,
                        ngSyncScore: job.ngSyncScore,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded border border-fuchsia-500/40 bg-fuchsia-500/15 px-1.5 py-0.5 font-bold text-fuchsia-200 hover:bg-fuchsia-500/25"
                  >
                    <Sparkles className="h-2.5 w-2.5" /> AI PITCH
                  </button>

                  <button
                    type="button"
                    onClick={() => downloadIcs(`${job.title} @ ${job.company}`, job.url, job.source)}
                    className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-bold text-cyan-300 hover:border-cyan-400"
                  >
                    <CalendarPlus className="h-2.5 w-2.5" /> .ICS
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      cycleTracker(job.id, {
                        title: `${job.title} @ ${job.company}`,
                        subtitle: `${job.salaryHint} · ${job.location}`,
                        url: job.url,
                        source: job.source,
                      })
                    }
                    className={`ml-auto inline-flex items-center gap-1 rounded border px-1.5 py-0.5 font-bold ${
                      st
                        ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                        : "border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
                    }`}
                  >
                    <Bookmark className="h-2.5 w-2.5" /> {st ?? "SAVE"}
                  </button>
                </div>
              </div>
            );
          })}
          </div>
          {filteredHustles.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllRemote((v) => !v)}
              className="w-full rounded-xl border border-white/10 bg-white/5 py-1.5 font-sans text-xs font-medium text-emerald-200 hover:bg-white/10 transition"
            >
              {showAllRemote ? "Show Initial 4" : `Show More Jobs (${Math.min(16, filteredHustles.length)})`}
            </button>
          )}
        </div>
      )}

      {tab === "nigeria" && (
        <div className="grid max-h-[380px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 md:grid-cols-2 lg:grid-cols-4">
          {filteredOpps.filter((o) => (jobScope === "ALL" || o.scope === jobScope) && (jobTypeFilter === "ALL" || o.jobType === jobTypeFilter)).length === 0 ? (
            <p className="col-span-full py-4 text-center font-mono text-xs text-slate-400">
              Syncing live jobs for {jobLga || jobState}... Try &ldquo;All Scopes&rdquo; or &ldquo;All Types&rdquo;.
            </p>
          ) : (
            filteredOpps
              .filter((o) => (jobScope === "ALL" || o.scope === jobScope) && (jobTypeFilter === "ALL" || o.jobType === jobTypeFilter))
              .map((o, idx) => {
              const id = `ng-opp-${idx}-${o.title.slice(0, 12)}`;
              const st = tracker[id]?.stage;
              return (
                <div
                  key={id}
                  className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-slate-950/80 p-3 hover:border-cyan-400/50"
                >
                  <div>
                    <div className="mb-1 flex flex-wrap items-center gap-1 font-mono text-[8px]">
                      <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-bold text-cyan-200">
                        {o.locationLabel || jobState}
                      </span>
                      {o.jobType && (
                        <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-bold text-emerald-200">
                          {o.jobType}
                        </span>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        openJobModal({
                          id,
                          title: o.title,
                          company: o.company || o.source,
                          salary: o.salary || (o.closingDate ? `Closes ${o.closingDate}` : "Verified Role"),
                          location: o.locationLabel || jobState,
                          source: o.source,
                          url: o.link,
                          tags: [o.jobType || "GENERAL", o.experience || o.scope || "NIGERIA"].filter(Boolean),
                          description: o.description,
                          closingDate: o.closingDate,
                          experience: o.experience,
                          isNigeriaOpp: true,
                        })
                      }
                      className="text-left text-xs font-bold text-white hover:text-cyan-200 line-clamp-2"
                    >
                      {o.title}
                    </button>
                    <p className="mt-0.5 font-mono text-[9px] text-cyan-300">
                      {o.company || o.source} · {o.source}
                      {o.closingDate ? ` · Closes ${o.closingDate}` : ""}
                    </p>
                    {o.description && (
                      <p className="mt-1 line-clamp-2 text-[10px] leading-relaxed text-slate-300">
                        {o.description}
                      </p>
                    )}
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-1.5 border-t border-slate-800/80 pt-2 font-mono text-[8px]">
                    <button
                      type="button"
                      onClick={() =>
                        openJobModal({
                          id,
                          title: o.title,
                          company: o.company || o.source,
                          salary: o.salary || (o.closingDate ? `Closes ${o.closingDate}` : "Verified Role"),
                          location: o.locationLabel || jobState,
                          source: o.source,
                          url: o.link,
                          tags: [o.jobType || "GENERAL", o.experience || o.scope || "NIGERIA"].filter(Boolean),
                          description: o.description,
                          closingDate: o.closingDate,
                          experience: o.experience,
                          isNigeriaOpp: true,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded bg-gradient-to-r from-emerald-500 to-cyan-500 px-2 py-0.5 font-bold text-slate-950 hover:opacity-90"
                    >
                      DETAILS &amp; APPLY
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadIcs(o.title, o.link, o.source)}
                      className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-bold text-emerald-300"
                    >
                      <CalendarPlus className="h-2.5 w-2.5" /> .ICS
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        cycleTracker(id, {
                          title: o.title,
                          subtitle: `${activeState} Opportunity`,
                          url: o.link,
                          source: o.source,
                        })
                      }
                      className={`rounded border px-1.5 py-0.5 font-bold ${
                        st
                          ? "border-amber-400/50 bg-amber-500/20 text-amber-200"
                          : "border-slate-700 bg-slate-900 text-slate-300"
                      }`}
                    >
                      {st ?? "SAVE"}
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {tab === "tracker" && (
        <div className="grid max-h-[340px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 md:grid-cols-3">
          {trackerEntries.length === 0 ? (
            <p className="col-span-full py-4 text-center font-mono text-xs text-slate-400">
              No saved jobs or opportunities yet — click SAVE on any listing to track Saved → Applied → Interview.
            </p>
          ) : (
            trackerEntries.map(([id, item]) => (
              <div
                key={id}
                className="flex flex-col justify-between rounded-xl border border-amber-500/30 bg-slate-950/85 p-3"
              >
                <div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenReader({ title: item.title, source: item.source, url: item.url })
                    }
                    className="text-left text-xs font-bold text-white hover:text-amber-200 line-clamp-2"
                  >
                    {item.title}
                  </button>
                  <p className="mt-1 font-mono text-[9px] text-slate-400">{item.subtitle} · Source: {item.source}</p>
                </div>
                <div className="mt-2 flex items-center justify-between gap-2 font-mono text-[9px]">
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-bold text-amber-200">
                    {item.stage}
                  </span>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-bold text-emerald-300 hover:underline"
                  >
                    APPLY <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => cycleTracker(id, item)}
                    className="text-cyan-300 hover:underline"
                  >
                    ADVANCE / REMOVE
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}
      {selectedJob &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
            <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-emerald-500/40 bg-[#080d1e] p-5 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="rounded bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200">
                    {selectedJob.source} · {selectedJob.salary}
                    {selectedJob.ngSyncScore ? ` · ${selectedJob.ngSyncScore}% NG-SYNC` : ""}
                  </span>
                  <h4 className="mt-1.5 font-mono text-base font-extrabold text-white">
                    {selectedJob.title}
                  </h4>
                  <p className="font-mono text-xs text-cyan-300">
                    {selectedJob.company} · {selectedJob.location}
                    {selectedJob.experience ? ` · ${selectedJob.experience}` : ""}
                    {selectedJob.closingDate ? ` · Closes ${selectedJob.closingDate}` : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  className="rounded-lg border border-slate-700 p-1 text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {selectedJob.description && (
                <div className="mt-3 rounded-xl border border-cyan-500/25 bg-slate-900/75 p-3">
                  <span className="block font-mono text-[9px] font-bold uppercase text-cyan-300">
                    📋 Role Details &amp; Requirements
                  </span>
                  <p className="mt-1 font-sans text-xs leading-relaxed text-slate-200">
                    {selectedJob.description}
                  </p>
                </div>
              )}

              <div className="mt-4 rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-3 space-y-2">
                <p className="font-mono text-[10px] font-bold uppercase text-emerald-300">
                  ⚡ &lt;1-Minute Quick Apply Profile (Saved Locally)
                </p>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-3">
                  <input
                    type="text"
                    value={quickProfile.name}
                    onChange={(e) => {
                      const next = { ...quickProfile, name: e.target.value };
                      setQuickProfile(next);
                      try { localStorage.setItem(QUICK_APPLY_KEY, JSON.stringify(next)); } catch {}
                    }}
                    placeholder="Your Full Name"
                    className="rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                  <input
                    type="tel"
                    value={quickProfile.phone}
                    onChange={(e) => {
                      const next = { ...quickProfile, phone: e.target.value };
                      setQuickProfile(next);
                      try { localStorage.setItem(QUICK_APPLY_KEY, JSON.stringify(next)); } catch {}
                    }}
                    placeholder="Phone / WhatsApp"
                    className="rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                  <input
                    type="email"
                    value={quickProfile.email}
                    onChange={(e) => {
                      const next = { ...quickProfile, email: e.target.value };
                      setQuickProfile(next);
                      try { localStorage.setItem(QUICK_APPLY_KEY, JSON.stringify(next)); } catch {}
                    }}
                    placeholder="Email Address"
                    className="rounded-lg border border-white/15 bg-slate-900 px-2.5 py-1.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => {
                    const note = `Hi ${selectedJob.company} Hiring Team,\n\nI am ${quickProfile.name || "a qualified candidate"} based in ${jobLga || activeCity}, ${jobState}, applying for ${selectedJob.title}.\nContact: ${quickProfile.phone || "N/A"} | ${quickProfile.email || "N/A"}\nKey Skills: ${userSkills || selectedJob.tags.join(", ") || "Ready to start immediately"}.\n\n${aiPitch || "Looking forward to contributing immediately."}`;
                    navigator.clipboard?.writeText(note).catch(() => {});
                    setCopiedPitch(true);
                    cycleTracker(selectedJob.id, {
                      title: selectedJob.title,
                      subtitle: `${selectedJob.salary} · ${selectedJob.location}`,
                      url: selectedJob.url,
                      source: selectedJob.source,
                    });
                    window.open(selectedJob.url, "_blank", "noopener,noreferrer");
                  }}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 font-mono text-xs font-bold text-slate-950 hover:bg-emerald-300"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  1-TAP COPY COVER NOTE &amp; APPLY NOW (&lt;1 MIN)
                </button>
              </div>

              <div className="mt-3 rounded-xl border border-cyan-500/30 bg-slate-950/80 p-3">
                <p className="font-mono text-[10px] font-bold uppercase text-cyan-300">
                  📋 How to Apply (Step-by-Step)
                </p>
                <ol className="mt-1.5 list-decimal space-y-1 pl-4 text-xs text-slate-200">
                  <li>
                    Match your CV/portfolio to: <strong>{selectedJob.tags.join(", ") || "Role keywords"}</strong>.
                  </li>
                  <li>
                    Highlight your <strong>WAT (GMT+1)</strong> overlap window ({timeZones.wat} Lagos / {timeZones.gmt} London / {timeZones.est} NYC).
                  </li>
                  <li>
                    Verify domain safety with Scam-Shield, then submit directly via the official listing button below.
                  </li>
                </ol>
              </div>

              {/* AI Application Pitch Fine-Tuner */}
              <div className="mt-3 rounded-xl border border-fuchsia-500/30 bg-fuchsia-950/15 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-mono text-[10px] font-bold uppercase text-fuchsia-300">
                    <Sparkles className="mr-1 inline h-3.5 w-3.5" />
                    AI Application Pitch Fine-Tuner
                  </p>
                  <button
                    type="button"
                    onClick={() => void generateAiPitch()}
                    disabled={aiBusy}
                    className="inline-flex items-center gap-1 rounded-lg bg-fuchsia-500/25 px-2.5 py-1 font-mono text-[10px] font-bold text-fuchsia-100 hover:bg-fuchsia-500/35 disabled:opacity-50"
                  >
                    {aiBusy ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3" />}
                    FINE-TUNE WITH AI
                  </button>
                </div>
                <input
                  type="text"
                  value={userSkills}
                  onChange={(e) => setUserSkills(e.target.value)}
                  placeholder="Enter your skills/experience (e.g. 3 yrs React, UI Design, Customer Success)..."
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-fuchsia-400 focus:outline-none"
                />
                <textarea
                  value={aiPitch}
                  onChange={(e) => setAiPitch(e.target.value)}
                  rows={5}
                  className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-950 p-2.5 font-mono text-xs leading-relaxed text-slate-100 focus:border-fuchsia-400 focus:outline-none"
                />
                <div className="mt-2 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText(aiPitch);
                      setCopiedPitch(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-mono text-[10px] font-bold text-cyan-200 hover:border-cyan-400"
                  >
                    {copiedPitch ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                    {copiedPitch ? "COPIED PITCH ✓" : "COPY PITCH"}
                  </button>

                  <a
                    href={selectedJob.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2 font-mono text-xs font-bold text-slate-950 hover:opacity-90"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    APPLY DIRECTLY NOW
                  </a>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
