"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Drawer } from "vaul";
import { motion } from "motion/react";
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
  Microphone,
} from "@phosphor-icons/react";
import { useUI } from "@/contexts";
import { tStrings } from "@/lib/naija-i18n";

const DOCK_SECTIONS: Array<{
  id: string;
  deck?: "ALL" | "PA" | "NEWS" | "MARKET" | "MEDIA" | "LOCAL" | "SOS";
  href?: string;
  label: string;
  sub: string;
  Icon: typeof Sparkle;
  color: string;
}> = [
  { id: "all-pillars", deck: "ALL", label: "All Pillars", sub: "Show every live section together", Icon: SquaresFour, color: "text-white" },
  { id: "#sec-pa", deck: "PA", label: "Ask AI", sub: "Ask anything · Memory & Planner", Icon: Sparkle, color: "text-emerald-400" },
  { id: "#sec-local", deck: "LOCAL", label: "Sentinel Radar & Area", sub: "Town, LGA & weather radar", Icon: MapPinLine, color: "text-violet-400" },
  { id: "#sec-news", deck: "NEWS", label: "News Watch Radar", sub: "Verified local & national news", Icon: Newspaper, color: "text-cyan-400" },
  { id: "#sec-market", deck: "MARKET", label: "Market & Places", sub: "Live prices, FX & nearby hubs", Icon: TrendUp, color: "text-emerald-300" },
  { id: "#sec-media", deck: "MEDIA", label: "Music, TV & Sports", sub: "FM, Live TV, Sports & DVR", Icon: MusicNotes, color: "text-pink-400" },
  { id: "#sec-sos", deck: "SOS", label: "24/7 SOS", sub: "Verified emergency lines", Icon: ShieldWarning, color: "text-rose-400" },
  { id: "labs-globe", href: "/labs", label: "3D World & Routes", sub: "Live traffic, flights & bypasses", Icon: Compass, color: "text-sky-400" },
  { id: "labs-arena", href: "/labs", label: "XP Arena & Labs", sub: "Coordinate trivia & studio tools", Icon: GameController, color: "text-amber-400" },
];

export function GenZQuickDock() {
  const { lang } = useUI();
  const strings = tStrings(lang);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [dockHidden, setDockHidden] = useState(false);
  const lastScrollY = useRef(0);

  useEffect(() => {
    if (typeof window === "undefined") return;
    let idleTimer: ReturnType<typeof setTimeout> | null = null;
    const onScroll = () => {
      const cur = window.scrollY;
      if (cur > lastScrollY.current + 28 && cur > 220) {
        setDockHidden(true);
      } else if (cur < lastScrollY.current - 12 || cur <= 120) {
        setDockHidden(false);
      }
      lastScrollY.current = cur;
      if (idleTimer) clearTimeout(idleTimer);
      idleTimer = setTimeout(() => setDockHidden(false), 900);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (idleTimer) clearTimeout(idleTimer);
    };
  }, []);

  const runVoiceCommand = () => {
    if (typeof window === "undefined") return;
    const SR =
      (window as unknown as { SpeechRecognition?: new () => { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void; start: () => void } }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => { lang: string; interimResults: boolean; onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void; onend: () => void; onerror: () => void; start: () => void } }).webkitSpeechRecognition;
    if (!SR) return;
    try {
      const rec = new SR();
      rec.lang = "en-NG";
      rec.interimResults = false;
      setListening(true);
      rec.onresult = (e) => {
        const cmd = (e.results?.[0]?.[0]?.transcript || "").toLowerCase();
        if (/sos|emergency|police|hospital/.test(cmd)) scrollTo("#sec-sos", "SOS");
        else if (/market|price|fuel|dollar|fx/.test(cmd)) scrollTo("#sec-market", "MARKET");
        else if (/news|headline/.test(cmd)) scrollTo("#sec-news", "NEWS");
        else if (/music|radio|tv|sport|vibe/.test(cmd)) scrollTo("#sec-media", "MEDIA");
        else if (/local|weather|radar|place/.test(cmd)) scrollTo("#sec-local", "LOCAL");
        else if (/ai|twin|planner|ask/.test(cmd)) scrollTo("#sec-pa", "PA");
        else if (/all/.test(cmd)) scrollTo("all-pillars", "ALL");
      };
      rec.onend = () => setListening(false);
      rec.onerror = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  };

  const scrollTo = (selector: string, deck?: "ALL" | "PA" | "NEWS" | "MARKET" | "MEDIA" | "LOCAL" | "SOS") => {
    setDrawerOpen(false);
    if (deck) {
      window.dispatchEvent(
        new CustomEvent("np:switch-pillar", { detail: { deck, selector } })
      );
    }
    setTimeout(() => {
      if (selector === "all-pillars") {
        window.scrollTo({ top: 0, behavior: "smooth" });
        return;
      }
      const el = document.querySelector(selector);
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 90);
  };

  return (
    <>
      <motion.nav
        aria-label="Quick Gen-Z Access Dock"
        animate={{ y: dockHidden && !drawerOpen ? 84 : 0, opacity: dockHidden && !drawerOpen ? 0.25 : 1 }}
        transition={{ type: "spring", stiffness: 320, damping: 28 }}
        className="np-floating-dock np-hscroll-animated fixed bottom-[max(0.65rem,env(safe-area-inset-bottom))] inset-x-1.5 sm:inset-x-2 mx-auto z-40 flex w-fit max-w-[calc(100vw-0.75rem)] flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible justify-start sm:justify-center items-center gap-1 rounded-full border border-white/20 bg-zinc-950/90 px-1.5 sm:px-2 py-1.5 backdrop-blur-2xl shadow-[0_14px_44px_rgba(0,0,0,0.78)] font-sans text-[10px] sm:text-xs font-medium"
      >
        <motion.button
          type="button"
          whileHover={{ y: -2, scale: 1.04 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => scrollTo("#sec-pa", "PA")}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-zinc-100 hover:bg-emerald-500/15 transition"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-400/35">
            <Sparkle weight="duotone" className="h-3 w-3 text-emerald-300" />
          </span>
          <span>{strings.askAiLabel.replace(/^\d+\.\s*/, "")}</span>
        </motion.button>
        <motion.button
          type="button"
          whileHover={{ y: -2, scale: 1.04 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => scrollTo("#sec-local", "LOCAL")}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-zinc-100 hover:bg-sky-500/15 transition"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-sky-500/20 border border-sky-400/35">
            <Compass weight="duotone" className="h-3 w-3 text-sky-300" />
          </span>
          <span>{strings.localLabel.replace(/^\d+\.\s*/, "")}</span>
        </motion.button>
        <motion.button
          type="button"
          whileHover={{ y: -2, scale: 1.04 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => scrollTo("#sec-media", "MEDIA")}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-zinc-100 hover:bg-pink-500/15 transition"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-pink-500/20 border border-pink-400/35">
            <MusicNotes weight="duotone" className="h-3 w-3 text-pink-300" />
          </span>
          <span>{strings.mediaLabel.replace(/^\d+\.\s*/, "")}</span>
        </motion.button>
        <motion.button
          type="button"
          whileHover={{ y: -2, scale: 1.04 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => scrollTo("#sec-market", "MARKET")}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-zinc-100 hover:bg-emerald-500/15 transition"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-emerald-500/20 border border-emerald-400/35">
            <TrendUp weight="duotone" className="h-3 w-3 text-emerald-300" />
          </span>
          <span>{strings.marketLabel.replace(/^\d+\.\s*/, "")}</span>
        </motion.button>
        <motion.button
          type="button"
          whileHover={{ y: -2, scale: 1.04 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => scrollTo("#sec-sos", "SOS")}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-rose-100 hover:bg-rose-500/20 transition"
        >
          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-rose-500/20 border border-rose-400/40">
            <ShieldWarning weight="duotone" className="h-3 w-3 text-rose-300" />
          </span>
          <span>{strings.sosLabel.replace(/^\d+\.\s*/, "")}</span>
        </motion.button>
        <motion.button
          type="button"
          whileHover={{ y: -2, scale: 1.04 }}
          whileTap={{ scale: 0.94 }}
          onClick={runVoiceCommand}
          title="Voice Command (en-NG): Say News, Market, Local, Vibe, AI, or SOS"
          className={`inline-flex shrink-0 items-center justify-center h-7 w-7 rounded-full border transition ${
            listening
              ? "border-rose-400 bg-rose-500/30 text-rose-200 animate-pulse"
              : "border-cyan-400/35 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
          }`}
        >
          <Microphone weight="duotone" className="h-3.5 w-3.5" />
        </motion.button>
        <motion.button
          type="button"
          whileHover={{ y: -2, scale: 1.04 }}
          whileTap={{ scale: 0.94 }}
          onClick={() => setDrawerOpen(true)}
          className="np-dock-menu-btn inline-flex shrink-0 items-center gap-1.5 rounded-full bg-gradient-to-r from-white via-emerald-50 to-cyan-50 text-zinc-950 px-3 py-1 font-bold shadow-[0_0_16px_rgba(52,211,153,0.35)] hover:brightness-95 transition"
        >
          <img src="/icon.svg" alt="" className="h-4 w-4 rounded-md" />
          <span>Menu</span>
        </motion.button>
      </motion.nav>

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
                if (item.href) {
                  return (
                    <Link
                      key={item.id}
                      href={item.href}
                      onClick={() => setDrawerOpen(false)}
                      className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3 text-left hover:border-white/25 hover:bg-white/10 transition"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-zinc-900 border border-white/10">
                        <Icon weight="duotone" className={`h-5 w-5 ${item.color}`} />
                      </div>
                      <div className="min-w-0">
                        <div className="truncate font-sans text-xs font-semibold text-white">{item.label}</div>
                        <div className="truncate font-sans text-[11px] text-zinc-400">{item.sub}</div>
                      </div>
                    </Link>
                  );
                }
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollTo(item.id, item.deck)}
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
