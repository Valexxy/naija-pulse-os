"use client";

import { useLayoutEffect, useState } from "react";
import type { LangMode } from "@/lib/types";

const LOADER_COPY: Record<
  LangMode,
  { title: string; states: string; stream: string; local: string; ai: string; vibe: string }
> = {
  EN: {
    title: "Locking Live Street & State Vibe...",
    states: "⚡ 37 States · 774 LGAs",
    stream: "Streaming Live",
    local: "📍 Local",
    ai: "🧠 Ask AI",
    vibe: "🎵 Vibe",
  },
  PIDGIN: {
    title: "Dey Lock Your Street & State Vibe...",
    states: "⚡ 37 States · 774 LGAs",
    stream: "Dey Stream Live",
    local: "📍 Area",
    ai: "🧠 Ask AI",
    vibe: "🎵 Vibe",
  },
  HAUSA: {
    title: "Ana Haɗa Bayanan Tituna da Jiha...",
    states: "⚡ Jihohi 37 · Ƙananan Hukumomi 774",
    stream: "Ana Watsawa Kai Tsaye",
    local: "📍 Wuri",
    ai: "🧠 Tambayi AI",
    vibe: "🎵 Kiɗa",
  },
  YORUBA: {
    title: "Ń So Ìròyìn Agbègbè àti Ìpínlẹ̀...",
    states: "⚡ Ìpínlẹ̀ 37 · Ìjọba Ìbílẹ̀ 774",
    stream: "Ń Ṣàn Lọ́wọ́lọ́wọ́",
    local: "📍 Agbègbè",
    ai: "🧠 Béèrè AI",
    vibe: "🎵 Orin",
  },
  IGBO: {
    title: "Na-ejikọ Ozi Okporo Ụzọ na Steeti...",
    states: "⚡ Steeti 37 · LGA 774",
    stream: "Na-aga Ndụ Ugbu A",
    local: "📍 Mpaghara",
    ai: "🧠 Jụọ AI",
    vibe: "🎵 Egwu",
  },
};

export default function GlobalLoading() {
  const [lang, setLang] = useState<LangMode>("EN");

  useLayoutEffect(() => {
    try {
      const cookieMatch = document.cookie.match(/(?:^|;\s*)np_lang_v1=([^;]+)/);
      const fromCookie = cookieMatch ? decodeURIComponent(cookieMatch[1]) : null;
      const saved = (localStorage.getItem("np_lang_v1") || fromCookie) as LangMode | null;
      if (saved && saved in LOADER_COPY) setLang(saved);
    } catch {}
  }, []);

  const copy = LOADER_COPY[lang] || LOADER_COPY.EN;

  return (
    <div className="np-loader-shell relative min-h-screen flex items-center justify-center overflow-hidden px-4">
      <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl animate-pulse" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-cyan-500/20 blur-3xl animate-pulse" />

      <div className="bento-card np-loader-card relative z-10 w-full max-w-md rounded-3xl border border-white/15 bg-slate-950/85 p-6 backdrop-blur-2xl shadow-2xl space-y-5">
        <div className="flex items-center gap-4">
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
            <span className="absolute inset-0 rounded-2xl bg-emerald-400/20 blur-md animate-pulse" />
            <img src="/icon.svg" alt="Naija Pulse OS" className="relative h-14 w-14 rounded-2xl shadow-lg" />
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                NAIJA PULSE OS
              </span>

              <div className="flex items-end gap-0.5 h-4">
                <span className="np-wave-bar w-1 rounded-full bg-gradient-to-t from-emerald-400 to-cyan-400" style={{ animationDelay: "0ms" }} />
                <span className="np-wave-bar w-1 rounded-full bg-gradient-to-t from-emerald-400 to-cyan-400" style={{ animationDelay: "150ms" }} />
                <span className="np-wave-bar w-1 rounded-full bg-gradient-to-t from-emerald-400 to-cyan-400" style={{ animationDelay: "300ms" }} />
                <span className="np-wave-bar w-1 rounded-full bg-gradient-to-t from-emerald-400 to-cyan-400" style={{ animationDelay: "450ms" }} />
              </div>
            </div>

            <h2 suppressHydrationWarning className="font-sans text-sm sm:text-base font-extrabold tracking-tight text-white">
              {copy.title}
            </h2>
          </div>
        </div>

        <div className="space-y-2">
          <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-white/10 p-0.5">
            <div className="np-beam-slide h-full w-1/2 rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-fuchsia-500 shadow-[0_0_14px_rgba(34,211,238,0.75)]" />
          </div>
          <div className="flex items-center justify-between font-mono text-[10px] font-semibold text-slate-400">
            <span suppressHydrationWarning>{copy.states}</span>
            <span suppressHydrationWarning className="text-cyan-300">{copy.stream}</span>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 pt-1">
          <div suppressHydrationWarning className="np-float-pill ios-squircle flex h-11 items-center justify-center border border-white/10 bg-white/5 font-mono text-[10px] font-bold text-slate-200">
            {copy.local}
          </div>
          <div
            suppressHydrationWarning
            className="np-float-pill ios-squircle flex h-11 items-center justify-center border border-white/10 bg-white/5 font-mono text-[10px] font-bold text-slate-200"
            style={{ animationDelay: "180ms" }}
          >
            {copy.ai}
          </div>
          <div
            suppressHydrationWarning
            className="np-float-pill ios-squircle flex h-11 items-center justify-center border border-white/10 bg-white/5 font-mono text-[10px] font-bold text-slate-200"
            style={{ animationDelay: "360ms" }}
          >
            {copy.vibe}
          </div>
        </div>
      </div>
    </div>
  );
}
