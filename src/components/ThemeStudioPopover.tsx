"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  autoUpdate,
  flip,
  FloatingPortal,
  offset,
  shift,
  useFloating,
} from "@floating-ui/react";
import {
  CheckCircle,
  CloudLightning,
  Cpu,
  MoonStars,
  Sparkle,
  Sun,
  SunHorizon,
  X,
} from "@phosphor-icons/react";

export type DisplayModeId = "AUTO" | "DARK" | "LIGHT" | "SOLAR" | "STORM" | "CYBER";

export interface ThemeStudioProps {
  displayMode: DisplayModeId;
  resolvedTheme: "dark" | "light" | "solar" | "storm" | "cyber";
  autoReason: string;
  highContrast: boolean;
  onSelectMode: (mode: DisplayModeId) => void;
  onToggleContrast: () => void;
}

const THEME_OPTIONS: {
  id: DisplayModeId;
  label: string;
  desc: string;
  swatches: [string, string, string];
  icon: typeof Cpu;
}[] = [
  {
    id: "AUTO",
    label: "Auto Adaptive AI",
    desc: "Adapts to WAT time, weather, rain & AQI",
    swatches: ["#10b981", "#38bdf8", "#f59e0b"],
    icon: Cpu,
  },
  {
    id: "DARK",
    label: "Obsidian Spatial",
    desc: "Deep space glass with emerald aurora",
    swatches: ["#04060c", "#10b981", "#38bdf8"],
    icon: MoonStars,
  },
  {
    id: "LIGHT",
    label: "Daylight Frosted",
    desc: "Crisp daylight glass & high-contrast ink",
    swatches: ["#f4f7fb", "#0f172a", "#059669"],
    icon: Sun,
  },
  {
    id: "SOLAR",
    label: "Solar Harmattan",
    desc: "Warm amber sun & golden-hour contrast",
    swatches: ["#140b03", "#f59e0b", "#fb923c"],
    icon: SunHorizon,
  },
  {
    id: "STORM",
    label: "Monsoon Storm",
    desc: "Electric cobalt & rain-radar atmosphere",
    swatches: ["#030914", "#0ea5e9", "#6366f1"],
    icon: CloudLightning,
  },
  {
    id: "CYBER",
    label: "Afro-Cyber Neon",
    desc: "Lagos nightlife violet & neon emerald",
    swatches: ["#090314", "#d946ef", "#10b981"],
    icon: Sparkle,
  },
];

export function ThemeStudioPopover({
  displayMode,
  resolvedTheme,
  autoReason,
  highContrast,
  onSelectMode,
  onToggleContrast,
}: ThemeStudioProps) {
  const [open, setOpen] = useState(false);

  const { refs, floatingStyles } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "bottom-start",
    middleware: [offset(10), flip({ padding: 12 }), shift({ padding: 12 })],
    whileElementsMounted: autoUpdate,
  });

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      const target = e.target as Node;
      const refEl = refs.reference.current as HTMLElement | null;
      const floatEl = refs.floating.current;
      if (refEl?.contains(target) || floatEl?.contains(target)) return;
      setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [open, refs]);

  const activeMeta = THEME_OPTIONS.find((t) => t.id === displayMode) ?? THEME_OPTIONS[0];
  const ActiveIcon = activeMeta.icon;

  return (
    <>
      <button
        ref={refs.setReference}
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-2.5 py-1.5 font-sans text-xs font-medium text-amber-200 hover:bg-amber-500/20 transition"
        aria-expanded={open}
        aria-label="Open Theme Engine"
      >
        <ActiveIcon weight="duotone" className="h-3.5 w-3.5 text-amber-400" />
        <span>{displayMode === "AUTO" ? `Auto (${resolvedTheme})` : activeMeta.label.split(" ")[0]}</span>
      </button>

      <FloatingPortal>
        <AnimatePresence>
          {open && (
            <div
              ref={refs.setFloating}
              style={floatingStyles}
              className="z-[1500] w-[calc(100vw-24px)] max-w-[330px]"
            >
              <motion.div
                initial={{ opacity: 0, y: 6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 4, scale: 0.97 }}
                transition={{ duration: 0.16 }}
                className="rounded-2xl border border-white/15 bg-zinc-950/95 p-3.5 shadow-2xl backdrop-blur-2xl"
              >
                <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
                  <div>
                    <p className="font-sans text-xs font-semibold text-white">Adaptive Theme Engine</p>
                    <p className="font-mono text-[10px] text-emerald-400">{autoReason}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="rounded-lg p-1 text-zinc-400 hover:bg-white/10 hover:text-white transition"
                    aria-label="Close Theme Engine"
                  >
                    <X weight="bold" className="h-3.5 w-3.5" />
                  </button>
                </div>

                <div className="mt-2.5 grid grid-cols-1 gap-1.5">
                  {THEME_OPTIONS.map((t) => {
                    const Icon = t.icon;
                    const active = displayMode === t.id;
                    return (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => {
                          onSelectMode(t.id);
                        }}
                        className={`flex items-center justify-between gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                          active
                            ? "border-emerald-400/60 bg-emerald-500/15 text-white"
                            : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Icon
                            weight="duotone"
                            className={`h-4 w-4 shrink-0 ${active ? "text-emerald-400" : "text-zinc-400"}`}
                          />
                          <div className="min-w-0">
                            <p className="font-sans text-xs font-semibold truncate">{t.label}</p>
                            <p className="font-sans text-[10px] text-zinc-400 truncate">{t.desc}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="flex -space-x-1">
                            {t.swatches.map((hex) => (
                              <span
                                key={hex}
                                className="h-3 w-3 rounded-full border border-white/25"
                                style={{ backgroundColor: hex }}
                              />
                            ))}
                          </span>
                          {active && <CheckCircle weight="fill" className="h-4 w-4 text-emerald-400" />}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-white/10 pt-2.5">
                  <span className="font-sans text-[11px] text-zinc-300">High-Contrast Readability</span>
                  <button
                    type="button"
                    onClick={onToggleContrast}
                    className={`rounded-lg border px-2.5 py-1 font-mono text-[10px] font-bold transition ${
                      highContrast
                        ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                        : "border-white/10 bg-white/5 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {highContrast ? "ON" : "OFF"}
                  </button>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </FloatingPortal>
    </>
  );
}
