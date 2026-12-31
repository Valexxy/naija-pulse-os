"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

const SPLASH_SUBTITLE: Record<string, string> = {
  EN: "37 States · Live Coordinate Intel",
  PIDGIN: "37 States · Live Area Intel",
  HAUSA: "Jihohi 37 · Bayanan Wuri Kai Tsaye",
  YORUBA: "Ìpínlẹ̀ 37 · Ìròyìn Agbègbè Lọ́wọ́lọ́wọ́",
  IGBO: "Steeti 37 · Ozi Mpaghara Ndụ",
};

export function PwaAnimatedSplash() {
  const [visible, setVisible] = useState(false);
  const [subtitle, setSubtitle] = useState(SPLASH_SUBTITLE.EN);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("np_lang_v1");
      if (saved && SPLASH_SUBTITLE[saved]) setSubtitle(SPLASH_SUBTITLE[saved]);
    } catch {}
    const isStandalone =
      window.matchMedia?.("(display-mode: standalone)")?.matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    const isMobile = window.innerWidth <= 768;

    if (!isStandalone && !isMobile) return;
    if (sessionStorage.getItem("np_splash_shown") === "1") return;
    sessionStorage.setItem("np_splash_shown", "1");

    setVisible(true);
    const hideTimer = setTimeout(() => setVisible(false), 1250);
    return () => clearTimeout(hideTimer);
  }, []);

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          aria-hidden="true"
          initial={{ opacity: 1 }}
          exit={{ opacity: 0, scale: 1.05, filter: "blur(6px)" }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex flex-col items-center justify-center overflow-hidden bg-[#020617]"
        >
          {/* Ambient radial glow */}
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: [0.9, 1.15, 1], opacity: [0.25, 0.55, 0.4] }}
            transition={{ duration: 1.2, ease: "easeOut" }}
            className="pointer-events-none absolute h-72 w-72 rounded-full bg-gradient-to-tr from-emerald-500/30 via-cyan-400/25 to-fuchsia-500/25 blur-3xl"
          />

          {/* Spring-popped animated icon + orbital halo */}
          <motion.div
            initial={{ scale: 0.65, opacity: 0, y: 18 }}
            animate={{ scale: 1, opacity: 1, y: 0 }}
            transition={{ type: "spring", stiffness: 280, damping: 20 }}
            className="relative flex h-32 w-32 items-center justify-center"
          >
            <motion.span
              animate={{ rotate: 360 }}
              transition={{ duration: 4.5, repeat: Infinity, ease: "linear" }}
              className="absolute inset-0 rounded-[2rem] border border-emerald-400/40 border-t-cyan-300"
            />
            <motion.span
              animate={{ rotate: -360 }}
              transition={{ duration: 3.2, repeat: Infinity, ease: "linear" }}
              className="absolute inset-2 rounded-[1.6rem] border border-fuchsia-400/30 border-b-emerald-300"
            />
            <motion.img
              src="/icon.svg"
              alt="Naija Pulse OS"
              animate={{ scale: [1, 1.04, 1] }}
              transition={{ duration: 1.6, repeat: Infinity, ease: "easeInOut" }}
              className="relative h-24 w-24 rounded-3xl shadow-[0_0_40px_rgba(16,185,129,0.5)]"
            />
          </motion.div>

          {/* Staggered wordmark & kinetic progress beam */}
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.14, duration: 0.4, ease: "easeOut" }}
            className="mt-5 flex flex-col items-center gap-2"
          >
            <span className="font-mono text-xs font-extrabold tracking-[0.32em] text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 via-cyan-200 to-fuchsia-300 uppercase">
              Naija Pulse OS
            </span>
            <span className="font-mono text-[10px] tracking-widest text-slate-400 uppercase">
              {subtitle}
            </span>
            <div className="mt-1 h-1 w-36 overflow-hidden rounded-full bg-white/10">
              <motion.div
                initial={{ x: "-100%" }}
                animate={{ x: "100%" }}
                transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
                className="h-full w-2/3 rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-fuchsia-400"
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
