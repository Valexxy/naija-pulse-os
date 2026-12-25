"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp, Compass, Map } from "lucide-react";

interface RoadmapItem {
  num: string;
  id: string;
  title: string;
  desc: string;
  accent: string;
}

const ROADMAP_ITEMS: RoadmapItem[] = [
  {
    num: "01",
    id: "#sec-pa",
    title: "AI Digital Twin & Planner",
    desc: "Talk or type in English/Pidgin, schedule reminders & auto-plan your day.",
    accent: "border-cyan-400/35 text-cyan-300 bg-cyan-500/10",
  },
  {
    num: "02",
    id: "#sec-globe",
    title: "3D Map, Traffic & Swarm",
    desc: "Live 3D buildings, moving cars, flights, ships, bypass routes & weather.",
    accent: "border-emerald-400/35 text-emerald-300 bg-emerald-500/10",
  },
  {
    num: "03",
    id: "#sec-media",
    title: "Music, Live TV & Sports",
    desc: "Afrobeats charts, 100+ FM stations, live TV, Nollywood & football.",
    accent: "border-pink-400/35 text-pink-300 bg-pink-500/10",
  },
  {
    num: "04",
    id: "#sec-arena",
    title: "XP Arcade & Leaderboard",
    desc: "Coordinate-aware Trivia, Gist Hunter, Street Missions & top scouts.",
    accent: "border-amber-400/35 text-amber-300 bg-amber-500/10",
  },
  {
    num: "05",
    id: "#sec-news",
    title: "Online Scouts & News",
    desc: "Logged-in members' funny device feeds, 1:1 DM, local news & ground truth.",
    accent: "border-fuchsia-400/35 text-fuchsia-300 bg-fuchsia-500/10",
  },
  {
    num: "06",
    id: "#sec-market-places",
    title: "Market, Places & Wisdom",
    desc: "Food/fuel prices, nearby hospitals/ATMs, prominent places & proverbs.",
    accent: "border-violet-400/35 text-violet-300 bg-violet-500/10",
  },
  {
    num: "07",
    id: "#sec-sos",
    title: "24/7 SOS & Device Hub",
    desc: "Verified 112/police lines, state emergency contacts & device telemetry.",
    accent: "border-rose-400/35 text-rose-300 bg-rose-500/10",
  },
];

export function SectionRoadmap({ lang }: { lang: "EN" | "PIDGIN" }) {
  const [open, setOpen] = useState(false);

  const jumpTo = (id: string) => {
    const el = document.querySelector(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section className="bento-card min-w-0 rounded-2xl p-3 sm:p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Map className="h-4 w-4 shrink-0 text-cyan-400" />
          <span className="font-mono text-[11px] font-extrabold uppercase tracking-wider text-cyan-300">
            {lang === "PIDGIN" ? "NAIJA PULSE ROADMAP — PICK WHERE YOU WAN GO" : "SYSTEM ROADMAP — WHAT EACH SECTION DOES"}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25 transition"
        >
          <Compass className="h-3 w-3" />
          {open ? "HIDE GUIDE" : "OPEN GUIDE"}
          {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
        </button>
      </div>

      {/* Always-visible 1-tap quick jump strip */}
      <div className="mt-2 flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {ROADMAP_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => jumpTo(item.id)}
            className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1 font-mono text-[10px] font-bold transition hover:scale-[1.02] ${item.accent}`}
          >
            <span className="opacity-70">{item.num}</span>
            <span>{item.title}</span>
          </button>
        ))}
      </div>

      {/* Expandable detailed roadmap cards */}
      {open && (
        <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {ROADMAP_ITEMS.map((item) => (
            <button
              key={`card-${item.id}`}
              type="button"
              onClick={() => jumpTo(item.id)}
              className="min-w-0 rounded-xl border border-white/10 bg-slate-950/75 p-2.5 text-left hover:border-cyan-400/45 transition"
            >
              <div className="flex items-center justify-between gap-2 font-mono text-[10px] font-extrabold text-white">
                <span className="truncate">{item.num} · {item.title}</span>
                <span className="shrink-0 text-cyan-300">→</span>
              </div>
              <p className="mt-1 text-[11px] leading-snug text-slate-400">{item.desc}</p>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
