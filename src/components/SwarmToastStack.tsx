"use client";

import { AnimatePresence, motion } from "motion/react";
import { Bell, X } from "lucide-react";

export interface SwarmToast {
  id: string;
  title: string;
  body: string;
  accent: "emerald" | "cyan" | "amber" | "violet";
}

export function SwarmToastStack({
  toasts,
  onDismiss,
}: {
  toasts: SwarmToast[];
  onDismiss: (id: string) => void;
}) {
  const accentMap = {
    emerald: "border-emerald-400/50 text-emerald-300",
    cyan: "border-cyan-400/50 text-cyan-300",
    amber: "border-amber-400/50 text-amber-300",
    violet: "border-violet-400/50 text-violet-300",
  };

  return (
    <div className="pointer-events-none fixed right-3 top-16 z-40 flex w-80 max-w-[calc(100vw-1.5rem)] flex-col gap-2">
      <AnimatePresence>
        {toasts.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, x: 40, scale: 0.95 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 40, scale: 0.95 }}
            className={`pointer-events-auto rounded-2xl border bg-[#070c18]/90 p-3 shadow-2xl backdrop-blur-xl ${accentMap[t.accent]}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase">
                <Bell className="h-3.5 w-3.5 animate-pulse" />
                {t.title}
              </div>
              <button
                type="button"
                onClick={() => onDismiss(t.id)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1 text-xs leading-snug text-slate-200">{t.body}</p>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
