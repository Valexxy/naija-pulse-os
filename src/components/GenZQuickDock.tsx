"use client";

import React from "react";
import Link from "next/link";
import { Compass, Gamepad2, LayoutDashboard, Music, ShieldAlert, Sparkles } from "lucide-react";

export function GenZQuickDock() {
  const scrollTo = (selector: string) => {
    const el = document.querySelector(selector);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  return (
    <nav
      aria-label="Quick Gen-Z Access Dock"
      className="fixed bottom-3 inset-x-2 mx-auto z-40 flex w-fit max-w-[calc(100vw-1rem)] items-center gap-1.5 rounded-full border border-white/15 bg-slate-950/85 px-2.5 py-1.5 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.65)] overflow-x-auto scrollbar-none"
    >
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-fuchsia-500/20 px-2.5 py-1 font-mono text-[10px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/35 transition"
      >
        <Sparkles className="h-3 w-3" /> AI PA
      </button>
      <button
        type="button"
        onClick={() => scrollTo('[data-section="map"], .maplibregl-map')}
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-cyan-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/30 transition"
      >
        <Compass className="h-3 w-3" /> 3D Map
      </button>
      <button
        type="button"
        onClick={() => scrollTo('[data-section="emergency"], #sos-emergency')}
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-rose-200 hover:bg-rose-500/30 transition"
      >
        <ShieldAlert className="h-3 w-3" /> 24/7 SOS
      </button>
      <button
        type="button"
        onClick={() => scrollTo('[data-section="xp-arena"]')}
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-amber-200 hover:bg-amber-500/30 transition"
      >
        <Gamepad2 className="h-3 w-3" /> Arcade
      </button>
      <button
        type="button"
        onClick={() => scrollTo('[data-section="media-hub"]')}
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/30 transition"
      >
        <Music className="h-3 w-3" /> Music/TV
      </button>
      <Link
        href="/dashboard"
        className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 font-mono text-[10px] font-bold text-white hover:bg-white/20 transition"
      >
        <LayoutDashboard className="h-3 w-3" /> Dashboard
      </Link>
    </nav>
  );
}
