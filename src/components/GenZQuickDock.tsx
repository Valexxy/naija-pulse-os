"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Drawer } from "vaul";
import {
  Compass,
  GameController,
  SquaresFour,
  List,
  MusicNotes,
  ShieldWarning,
  Sparkle,
  TrendUp,
  Newspaper,
  MapPinLine,
} from "@phosphor-icons/react";

const DOCK_SECTIONS = [
  { id: "#sec-pa", label: "AI Digital Twin", sub: "Voice PA & Smart Planner", Icon: Sparkle, color: "text-emerald-400" },
  { id: "#sec-globe", label: "3D World & Routes", sub: "Live traffic, flights & bypasses", Icon: Compass, color: "text-sky-400" },
  { id: "#sec-media", label: "Culture & Glow", sub: "Music, FM, TV, Gists & Cobalt", Icon: MusicNotes, color: "text-pink-400" },
  { id: "#sec-arena", label: "XP Arena & Arcade", sub: "Coordinate trivia & leaderboard", Icon: GameController, color: "text-amber-400" },
  { id: "#sec-news", label: "Online & News", sub: "Member device feeds & radar", Icon: Newspaper, color: "text-cyan-400" },
  { id: "#sec-market-places", label: "Market & Places", sub: "Live prices & nearby hubs", Icon: TrendUp, color: "text-emerald-300" },
  { id: "#sec-local", label: "Area Intel", sub: "Town, LGA & weather radar", Icon: MapPinLine, color: "text-violet-400" },
  { id: "#sec-sos", label: "24/7 SOS", sub: "Verified emergency lines", Icon: ShieldWarning, color: "text-rose-400" },
];

export function GenZQuickDock() {
  const [drawerOpen, setDrawerOpen] = useState(false);

  const scrollTo = (selector: string) => {
    setDrawerOpen(false);
    setTimeout(() => {
      const el = document.querySelector(selector);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  };

  return (
    <>
      <nav
        aria-label="Quick Gen-Z Access Dock"
        className="np-floating-dock fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] inset-x-2 mx-auto z-40 flex w-fit max-w-[calc(100vw-1rem)] flex-wrap justify-center items-center gap-1 rounded-2xl sm:rounded-full border border-white/15 bg-zinc-950/85 px-2 py-1.5 backdrop-blur-2xl shadow-[0_12px_40px_rgba(0,0,0,0.75)] font-sans text-[11px] sm:text-xs font-medium"
      >
        <button
          type="button"
          onClick={() => scrollTo("#sec-pa")}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-zinc-200 hover:bg-white/10 transition"
        >
          <Sparkle weight="duotone" className="h-3.5 w-3.5 text-emerald-400" />
          <span>AI PA</span>
        </button>
        <button
          type="button"
          onClick={() => scrollTo("#sec-local")}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-zinc-200 hover:bg-white/10 transition"
        >
          <Compass weight="duotone" className="h-3.5 w-3.5 text-sky-400" />
          <span>Local</span>
        </button>
        <button
          type="button"
          onClick={() => scrollTo("#sec-media")}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-zinc-200 hover:bg-white/10 transition"
        >
          <MusicNotes weight="duotone" className="h-3.5 w-3.5 text-pink-400" />
          <span>Vibe</span>
        </button>
        <button
          type="button"
          onClick={() => scrollTo("#sec-arena")}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-zinc-200 hover:bg-white/10 transition"
        >
          <GameController weight="duotone" className="h-3.5 w-3.5 text-amber-400" />
          <span>Arena</span>
        </button>
        <button
          type="button"
          onClick={() => scrollTo("#sec-sos")}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-rose-200 hover:bg-rose-500/20 transition"
        >
          <ShieldWarning weight="duotone" className="h-3.5 w-3.5 text-rose-400" />
          <span>SOS</span>
        </button>
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="np-dock-menu-btn inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white text-zinc-950 px-3 py-1 font-semibold hover:bg-zinc-200 transition"
        >
          <List weight="bold" className="h-3.5 w-3.5" />
          <span>Menu</span>
        </button>
      </nav>

      {/* Vaul Swipeable Bottom Sheet Menu */}
      <Drawer.Root open={drawerOpen} onOpenChange={setDrawerOpen}>
        <Drawer.Portal>
          <Drawer.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
          <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-2xl rounded-t-3xl border border-white/15 bg-zinc-950/95 p-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl backdrop-blur-2xl outline-none">
            <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-white/20" />
            <div className="flex items-center justify-between mb-4">
              <div>
                <Drawer.Title className="font-sans text-base font-bold text-white">
                  Naija Pulse OS Menu
                </Drawer.Title>
                <Drawer.Description className="font-sans text-xs text-zinc-400">
                  Jump directly to any live workspace or utility
                </Drawer.Description>
              </div>
              <div className="flex items-center gap-2">
                <Link
                  href="/offline"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/15 px-3 py-1.5 font-sans text-xs font-semibold text-amber-200 hover:bg-amber-500/25"
                >
                  <ShieldWarning weight="duotone" className="h-4 w-4 text-amber-400" />
                  Offline Vault
                </Link>
                <Link
                  href="/dashboard"
                  onClick={() => setDrawerOpen(false)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 font-sans text-xs font-semibold text-white hover:bg-white/20"
                >
                  <SquaresFour weight="duotone" className="h-4 w-4 text-emerald-400" />
                  Full Dashboard
                </Link>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {DOCK_SECTIONS.map((item) => {
                const Icon = item.Icon;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollTo(item.id)}
                    className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-left hover:border-white/25 hover:bg-white/10 transition"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-900 border border-white/10">
                      <Icon weight="duotone" className={`h-5 w-5 ${item.color}`} />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate font-sans text-xs font-semibold text-white">{item.label}</div>
                      <div className="truncate font-sans text-[11px] text-zinc-400">{item.sub}</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </Drawer.Content>
        </Drawer.Portal>
      </Drawer.Root>
    </>
  );
}
