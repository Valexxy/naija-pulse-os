"use client";

import { useState } from "react";
import { CaretDown, CaretUp, Compass, MapTrifold } from "@phosphor-icons/react";

interface RoadmapItem {
  num: string;
  id: string;
  title: string;
  desc: string;
}

const ROADMAP_ITEMS: RoadmapItem[] = [
  {
    num: "01",
    id: "#sec-pa",
    title: "AI Digital Twin & Planner",
    desc: "Talk or type in English/Pidgin, schedule reminders & auto-plan your day.",
  },
  {
    num: "02",
    id: "#sec-globe",
    title: "3D Map, Traffic & Swarm",
    desc: "Live 3D buildings, moving cars, flights, ships, bypass routes & weather.",
  },
  {
    num: "03",
    id: "#sec-media",
    title: "Music, Live TV & Sports",
    desc: "Afrobeats charts, 100+ FM stations, live TV, Nollywood & football.",
  },
  {
    num: "04",
    id: "#sec-arena",
    title: "XP Arcade & Leaderboard",
    desc: "Coordinate-aware Trivia, Gist Hunter, Street Missions & top scouts.",
  },
  {
    num: "05",
    id: "#sec-news",
    title: "Online Scouts & News",
    desc: "Logged-in members' funny device feeds, 1:1 DM, local news & ground truth.",
  },
  {
    num: "06",
    id: "#sec-market-places",
    title: "Market, Places & Wisdom",
    desc: "Food/fuel prices, nearby hospitals/ATMs, prominent places & proverbs.",
  },
  {
    num: "07",
    id: "#sec-sos",
    title: "24/7 SOS & Device Hub",
    desc: "Verified 112/police lines, state emergency contacts & device telemetry.",
  },
];

export function SectionRoadmap({ lang }: { lang: "EN" | "PIDGIN" }) {
  const [open, setOpen] = useState(false);

  const jumpTo = (id: string) => {
    const el = document.querySelector(id);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <section className="bento-card min-w-0 rounded-2xl p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MapTrifold weight="duotone" className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="font-sans text-xs font-semibold text-white">
            {lang === "PIDGIN" ? "Naija Pulse Roadmap — Pick where you wan go" : "Workspace Guide"}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 font-sans text-xs font-medium text-zinc-200 hover:bg-white/10 transition"
        >
          <Compass weight="duotone" className="h-3.5 w-3.5 text-emerald-400" />
          {open ? "Hide Guide" : "Open Guide"}
          {open ? <CaretUp className="h-3 w-3" /> : <CaretDown className="h-3 w-3" />}
        </button>
      </div>

      {/* Always-visible 1-tap quick jump strip */}
      <div className="mt-2.5 flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
        {ROADMAP_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => jumpTo(item.id)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 font-sans text-xs font-medium text-zinc-200 hover:border-white/25 hover:bg-white/10 transition"
          >
            <span className="font-mono text-[10px] text-emerald-400">{item.num}</span>
            <span>{item.title}</span>
          </button>
        ))}
      </div>

      {/* Expandable detailed roadmap cards */}
      {open && (
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {ROADMAP_ITEMS.map((item) => (
            <button
              key={`card-${item.id}`}
              type="button"
              onClick={() => jumpTo(item.id)}
              className="min-w-0 rounded-xl border border-white/10 bg-zinc-950/75 p-3 text-left hover:border-white/25 transition"
            >
              <div className="flex items-center justify-between gap-2 font-sans text-xs font-semibold text-white">
                <span className="truncate">{item.num} · {item.title}</span>
                <span className="shrink-0 text-emerald-400">→</span>
              </div>
              <p className="mt-1 font-sans text-[11px] leading-snug text-zinc-400">{item.desc}</p>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
