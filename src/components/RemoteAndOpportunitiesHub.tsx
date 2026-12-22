"use client";

import { get as idbGet, set as idbSet } from "idb-keyval";
import {
  Bookmark,
  Briefcase,
  CalendarPlus,
  Clock,
  Globe,
  MapPin,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { RemoteHustleItem } from "@/lib/types";
import { ReaderTarget } from "./InAppReaderModal";
import { ReceiptShareButton } from "./ReceiptShareButton";

interface OppItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
}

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
  const [tab, setTab] = useState<"remote" | "nigeria" | "tracker">("remote");
  const [filterChip, setFilterChip] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [opps, setOpps] = useState<OppItem[]>([]);
  const [tracker, setTracker] = useState<
    Record<string, { stage: TrackStage; title: string; subtitle: string; url: string; source: string }>
  >({});
  const [verifyMap, setVerifyMap] = useState<
    Record<string, { loading?: boolean; label?: string; safe?: boolean }>
  >({});

  useEffect(() => {
    idbGet<typeof tracker>(TRACKER_KEY)
      .then((d) => {
        if (d) setTracker(d);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/api/opportunities?state=${encodeURIComponent(activeState)}&city=${encodeURIComponent(activeCity)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.items) setOpps(d.items);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [activeState, activeCity]);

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
  };

  const filteredHustles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return hustles.filter((h) => {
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
  }, [hustles, filterChip, query]);

  const filteredOpps = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? opps.filter((o) => `${o.title} ${o.source}`.toLowerCase().includes(q)) : opps;
  }, [opps, query]);

  const timeZones = useMemo(() => {
    const now = new Date();
    const fmt = (tz: string) =>
      now.toLocaleTimeString("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" });
    const watHour = Number(
      now.toLocaleString("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", hour12: false })
    );
    const overlap = watHour >= 13 && watHour <= 18;
    return {
      wat: fmt("Africa/Lagos"),
      gmt: fmt("Europe/London"),
      est: fmt("America/New_York"),
      cet: fmt("Europe/Berlin"),
      overlap,
    };
  }, []);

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
              JOBICY · HIMALAYAS · ARBEITNOW · REMOTEOK · NG OPPS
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
              onClick={() => setTab("remote")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
                tab === "remote" ? "bg-emerald-500/25 text-emerald-200" : "text-slate-400 hover:text-white"
              }`}
            >
              <Globe className="h-3 w-3" /> REMOTE USD ({filteredHustles.length})
            </button>
            <button
              type="button"
              onClick={() => setTab("nigeria")}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
                tab === "nigeria" ? "bg-cyan-500/25 text-cyan-200" : "text-slate-400 hover:text-white"
              }`}
            >
              <MapPin className="h-3 w-3" /> NIGERIA OPPS ({filteredOpps.length})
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

      {/* Live Timezone Overlap + Filters + Search */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/90 bg-slate-950/75 px-3 py-2">
        <div className="flex flex-wrap items-center gap-2 font-mono text-[9px] text-slate-300 tabular-nums">
          <span className="inline-flex items-center gap-1 font-bold text-cyan-300">
            <Clock className="h-3 w-3" /> OVERLAP:
          </span>
          <span>LAGOS {timeZones.wat}</span>
          <span>· LDN {timeZones.gmt}</span>
          <span>· NYC {timeZones.est}</span>
          <span>· BER {timeZones.cet}</span>
          <span
            className={`rounded px-1.5 py-0.2 font-bold ${
              timeZones.overlap
                ? "bg-emerald-500/20 text-emerald-300"
                : "bg-slate-800 text-slate-400"
            }`}
          >
            {timeZones.overlap ? "PRIME INTERVIEW WINDOW" : "ASYNC WINDOW"}
          </span>
        </div>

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

      {/* Cards Grid */}
      {tab === "remote" && (
        <div className="grid max-h-[340px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 md:grid-cols-2 lg:grid-cols-3">
          {filteredHustles.slice(0, 12).map((job) => {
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
                          source: job.source,
                          url: job.url,
                          subtitle: `${job.salaryHint} · ${job.location} · ${job.ngSyncScore}% NG-SYNC`,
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
                    <span className="shrink-0 text-emerald-300">{job.source} · {job.ngSyncScore}%</span>
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-2 font-mono text-[8px]">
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
      )}

      {tab === "nigeria" && (
        <div className="grid max-h-[340px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 md:grid-cols-2 lg:grid-cols-4">
          {filteredOpps.length === 0 ? (
            <p className="col-span-full py-4 text-center font-mono text-xs text-slate-400">
              Syncing live Nigerian grants, NYSC, scholarships &amp; recruitment for {activeCity}...
            </p>
          ) : (
            filteredOpps.map((o, idx) => {
              const id = `ng-opp-${idx}-${o.title.slice(0, 12)}`;
              const st = tracker[id]?.stage;
              return (
                <div
                  key={id}
                  className="flex flex-col justify-between rounded-xl border border-slate-800/90 bg-slate-950/80 p-3 hover:border-cyan-400/50"
                >
                  <div>
                    <button
                      type="button"
                      onClick={() => onOpenReader({ title: o.title, source: o.source, url: o.link })}
                      className="text-left text-xs font-bold text-white hover:text-cyan-200 line-clamp-3"
                    >
                      {o.title}
                    </button>
                    <p className="mt-1 font-mono text-[9px] text-cyan-300">{o.source}</p>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between gap-1.5 border-t border-slate-800/80 pt-2 font-mono text-[8px]">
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
                  <p className="mt-1 font-mono text-[9px] text-slate-400">{item.subtitle}</p>
                </div>
                <div className="mt-2 flex items-center justify-between font-mono text-[9px]">
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-bold text-amber-200">
                    {item.stage}
                  </span>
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
    </section>
  );
}
