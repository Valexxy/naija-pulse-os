"use client";

import { useEffect, useState } from "react";
import { get as idbGet } from "idb-keyval";
import Link from "next/link";
import {
  ArrowLeft,
  BookmarkSimple,
  Briefcase,
  CalendarCheck,
  FilmStrip,
  PhoneCall,
  ShieldWarning,
  WifiSlash,
} from "@phosphor-icons/react";

interface OfflineTask {
  id: string;
  title: string;
  time: string;
  category: string;
  done: boolean;
}

interface OfflineClip {
  id: string;
  name: string;
  durationSec: number;
  recordedAt: string;
  blob: Blob;
}

interface SavedJob {
  stage: string;
  title: string;
  subtitle: string;
  url: string;
  source: string;
}

export default function OfflineVaultPage() {
  const [tasks, setTasks] = useState<OfflineTask[]>([]);
  const [clips, setClips] = useState<Array<OfflineClip & { url: string }>>([]);
  const [activeClipUrl, setActiveClipUrl] = useState<string | null>(null);
  const [savedJobs, setSavedJobs] = useState<Array<[string, SavedJob]>>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("np_pa_tasks_v1");
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setTasks(parsed);
      }
    } catch {}

    idbGet<OfflineClip[]>("np_offline_tv_dvr_v1")
      .then((res) => {
        if (Array.isArray(res)) {
          setClips(res.map((c) => ({ ...c, url: URL.createObjectURL(c.blob) })));
        }
      })
      .catch(() => {});

    idbGet<Record<string, SavedJob>>("np_job_tracker_v1")
      .then((res) => {
        if (res && typeof res === "object") setSavedJobs(Object.entries(res));
      })
      .catch(() => {});
  }, []);

  return (
    <main className="bg-telemetry-grid min-h-screen px-4 py-6 text-slate-100">
      <div className="mx-auto max-w-4xl space-y-5">
        <header className="bento-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/15 text-amber-300">
              <WifiSlash weight="duotone" className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-sans text-base font-bold text-white">
                Naija Pulse OS · Offline Vault
              </h1>
              <p className="font-sans text-xs text-zinc-400">
                Emergency 112/122, Smart Day Planner, Offline DVR &amp; Saved Jobs — zero network required
              </p>
            </div>
          </div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/15 px-3 py-1.5 font-sans text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
          >
            <ArrowLeft weight="bold" className="h-3.5 w-3.5" /> Back to Live App
          </Link>
        </header>

        {/* 24/7 Emergency Hotlines */}
        <section className="bento-card rounded-2xl border-rose-500/30 p-4 space-y-3">
          <div className="flex items-center gap-2 font-sans text-sm font-semibold text-rose-300">
            <ShieldWarning weight="duotone" className="h-4 w-4" />
            <span>24/7 Nigeria Emergency Hotlines (Always Available)</span>
          </div>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {[
              { label: "NCC National Emergency", num: "112", note: "Police · Fire · Medical (Toll-Free)" },
              { label: "FRSC Road Rescue", num: "122", note: "Highway Accident & Breakdown" },
              { label: "NEMA Disaster Line", num: "0800-2255-6362", note: "Flood · Rescue · Relief" },
            ].map((em) => (
              <a
                key={em.label}
                href={`tel:${em.num.replace(/[^0-9+]/g, "")}`}
                className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/25 bg-rose-500/10 p-3 hover:bg-rose-500/20 transition"
              >
                <div>
                  <p className="font-sans text-xs font-semibold text-white">{em.label}</p>
                  <p className="font-sans text-[11px] text-zinc-300">{em.note}</p>
                </div>
                <span className="inline-flex items-center gap-1 rounded-lg bg-rose-500 px-2.5 py-1 font-mono text-xs font-bold text-white">
                  <PhoneCall weight="bold" className="h-3.5 w-3.5" /> {em.num}
                </span>
              </a>
            ))}
          </div>
        </section>

        {/* Smart Day Planner Offline */}
        <section className="bento-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 font-sans text-sm font-semibold text-amber-300">
            <CalendarCheck weight="duotone" className="h-4 w-4" />
            <span>Smart Day Planner ({tasks.length})</span>
          </div>
          {tasks.length === 0 ? (
            <p className="font-sans text-xs text-zinc-400">No offline tasks saved yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {tasks.map((t) => (
                <div
                  key={t.id}
                  className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 font-sans text-xs"
                >
                  <p className={`font-semibold ${t.done ? "line-through text-zinc-500" : "text-white"}`}>
                    {t.title}
                  </p>
                  <p className="font-mono text-[10px] text-cyan-300">
                    {t.time} WAT · {t.category}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Offline DVR TV Recordings */}
        <section className="bento-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 font-sans text-sm font-semibold text-cyan-300">
            <FilmStrip weight="duotone" className="h-4 w-4" />
            <span>Offline DVR TV Vault ({clips.length})</span>
          </div>
          {activeClipUrl && (
            <video src={activeClipUrl} controls autoPlay playsInline className="w-full max-h-64 rounded-xl bg-black" />
          )}
          {clips.length === 0 ? (
            <p className="font-sans text-xs text-zinc-400">
              No DVR clips recorded yet — tap RECORD OFFLINE on any live TV channel while online.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {clips.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setActiveClipUrl(c.url)}
                  className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 p-3 text-left hover:bg-cyan-500/20 transition"
                >
                  <p className="font-sans text-xs font-semibold text-white">▶ {c.name}</p>
                  <p className="font-mono text-[10px] text-cyan-200">
                    {c.durationSec}s · {c.recordedAt}
                  </p>
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Saved Jobs Tracker */}
        <section className="bento-card rounded-2xl p-4 space-y-3">
          <div className="flex items-center gap-2 font-sans text-sm font-semibold text-emerald-300">
            <Briefcase weight="duotone" className="h-4 w-4" />
            <span>Saved Jobs Tracker ({savedJobs.length})</span>
          </div>
          {savedJobs.length === 0 ? (
            <p className="font-sans text-xs text-zinc-400">No saved jobs yet.</p>
          ) : (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {savedJobs.map(([id, job]) => (
                <div key={id} className="rounded-xl border border-white/10 bg-white/5 p-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-xs font-semibold text-white">{job.title}</span>
                    <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] text-amber-200">
                      <BookmarkSimple weight="fill" className="h-3 w-3" /> {job.stage}
                    </span>
                  </div>
                  <p className="mt-1 font-mono text-[10px] text-zinc-400">
                    {job.subtitle} · Source: {job.source}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
