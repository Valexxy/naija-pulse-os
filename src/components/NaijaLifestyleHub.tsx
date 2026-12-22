"use client";

import {
  Briefcase,
  CalendarDays,
  GraduationCap,
  ShoppingBag,
  Sparkles,
  SunSnow,
  Truck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { ReaderTarget } from "./InAppReaderModal";

interface NewsRow {
  title: string;
  source: string;
  url: string;
}

interface LifestylePayload {
  street: NewsRow[];
  campus: NewsRow[];
  market: NewsRow[];
  holidays: Array<{ date: string; name: string; localName: string }>;
  currentSeason: { name: string; desc: string };
  workJobs: Array<{
    title: string;
    company: string;
    location: string;
    url: string;
    source: string;
  }>;
}

export function NaijaLifestyleHub({
  onOpenReader,
}: {
  onOpenReader: (target: ReaderTarget) => void;
}) {
  const [data, setData] = useState<LifestylePayload | null>(null);
  const [tab, setTab] = useState<
    "STREET" | "CAMPUS" | "MARKET" | "SEASONS" | "WORK"
  >("STREET");
  const [showAllLife, setShowAllLife] = useState(false);

  useEffect(() => {
    fetch("/api/lifestyle")
      .then((r) => r.json())
      .then((d: LifestylePayload) => setData(d))
      .catch(() => {});
  }, []);

  const nextHoliday = data?.holidays?.[0];
  const daysToHoliday = nextHoliday
    ? Math.max(
        0,
        Math.ceil(
          (new Date(nextHoliday.date).getTime() - Date.now()) / 86_400_000
        )
      )
    : null;

  return (
    <section className="bento-card rounded-2xl p-4">
      <div className="mb-3 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            <span className="font-mono text-xs font-bold tracking-wider text-emerald-300 uppercase">
              NAIJA DAILY LIFE OS: STREET · CAMPUS · MARKET · SEASONS · WORK
            </span>
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[8px] text-emerald-200">
              ENGINE: NAGER.DATE + ARBEITNOW + JOBICY + NG RSS
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Live Nigerian street transport, campus updates, market prices, public holidays & global remote work
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1 font-mono text-[9px]">
          {(
            [
              { id: "STREET", label: "STREET", icon: Truck },
              { id: "CAMPUS", label: "CAMPUS", icon: GraduationCap },
              { id: "MARKET", label: "MARKET", icon: ShoppingBag },
              { id: "SEASONS", label: "SEASONS", icon: SunSnow },
              { id: "WORK", label: "WORK", icon: Briefcase },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition ${
                  tab === t.id
                    ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Icon className="h-3 w-3" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* STREET / CAMPUS / MARKET LISTS (4 tiles by default) */}
      {(tab === "STREET" || tab === "CAMPUS" || tab === "MARKET") && (() => {
        const list =
          tab === "STREET"
            ? data?.street ?? []
            : tab === "CAMPUS"
              ? data?.campus ?? []
              : data?.market ?? [];
        const visible = showAllLife ? list : list.slice(0, 4);
        return (
          <div className="space-y-2">
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {visible.map((item, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() =>
                    onOpenReader({
                      title: item.title,
                      source: `${item.source} (${tab})`,
                      url: item.url,
                    })
                  }
                  className="flex flex-col justify-between rounded-xl border border-slate-800/80 bg-slate-950/75 p-3 text-left transition hover:border-emerald-400/50"
                >
                  <p className="text-xs font-medium leading-snug text-slate-100">
                    {item.title}
                  </p>
                  <span className="mt-2 font-mono text-[9px] text-emerald-400">
                    {item.source} · READ IN-APP
                  </span>
                </button>
              ))}
            </div>
            {list.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAllLife((s) => !s)}
                className="w-full rounded-xl border border-slate-800 bg-slate-950/90 py-1.5 font-mono text-[10px] font-bold text-emerald-300 transition hover:border-emerald-400/50"
              >
                {showAllLife
                  ? "COLLAPSE TO TOP 4 ▲"
                  : `SHOW ALL ${list.length} ${tab} UPDATES ▼`}
              </button>
            )}
          </div>
        );
      })()}

      {/* SEASONS & HOLIDAYS */}
      {tab === "SEASONS" && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="rounded-xl border border-amber-500/35 bg-gradient-to-br from-amber-500/10 to-slate-950 p-3.5 lg:col-span-5">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-amber-300">
              <SunSnow className="h-4 w-4" />
              CURRENT NIGERIAN SEASON
            </div>
            <h3 className="mt-1.5 font-mono text-base font-bold text-white">
              {data?.currentSeason.name ?? "HARMATTAN + DETTY DECEMBER"}
            </h3>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              {data?.currentSeason.desc}
            </p>
            {nextHoliday && (
              <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 font-mono text-[11px]">
                <span className="text-emerald-300">
                  🎉 NEXT HOLIDAY: {nextHoliday.localName}
                </span>{" "}
                <span className="text-white font-bold">
                  ({daysToHoliday === 0 ? "TODAY!" : `IN ${daysToHoliday} DAYS`})
                </span>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:col-span-7">
            {(data?.holidays ?? []).map((h) => (
              <div
                key={h.date + h.name}
                className="flex items-center justify-between rounded-xl border border-slate-800/80 bg-slate-950/75 px-3 py-2.5"
              >
                <div>
                  <div className="text-xs font-semibold text-white">
                    {h.localName}
                  </div>
                  <div className="font-mono text-[9px] text-slate-400">
                    {h.name}
                  </div>
                </div>
                <span className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2 py-1 font-mono text-[10px] text-cyan-300 tabular-nums">
                  <CalendarDays className="h-3 w-3" />
                  {h.date}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* WORK (ARBEITNOW + JOBICY) */}
      {tab === "WORK" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {(showAllLife ? data?.workJobs ?? [] : (data?.workJobs ?? []).slice(0, 4)).map((job, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() =>
                onOpenReader({
                  title: `${job.title} @ ${job.company}`,
                  source: job.source,
                  url: job.url,
                  subtitle: `Remote Location: ${job.location}`,
                })
              }
              className="flex flex-col justify-between rounded-xl border border-slate-800/80 bg-slate-950/75 p-3 text-left transition hover:border-cyan-400/50"
            >
              <div>
                <div className="flex items-center justify-between gap-2 font-mono text-[9px]">
                  <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-bold text-cyan-300">
                    {job.source}
                  </span>
                  <span className="text-slate-400">{job.location}</span>
                </div>
                <h4 className="mt-1.5 text-xs font-bold text-white">
                  {job.title}
                </h4>
                <p className="font-mono text-[10px] text-slate-400">
                  {job.company}
                </p>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
