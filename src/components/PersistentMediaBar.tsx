"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Disc3, Pause, Play, Radio, SkipBack, SkipForward, Tv, X } from "lucide-react";
import { MediaPlaybackState, pulseBus } from "@/lib/pulse-event-bus";

export function PersistentMediaBar() {
  const [media, setMedia] = useState<MediaPlaybackState | null>(null);

  useEffect(() => {
    const handler = (state: MediaPlaybackState) => {
      setMedia(state.active ? state : null);
    };
    pulseBus.on("media:playback-state", handler);
    return () => {
      pulseBus.off("media:playback-state", handler);
    };
  }, []);

  return (
    <AnimatePresence>
      {media && media.active && (
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: 20 }}
          transition={{ type: "spring", stiffness: 360, damping: 28 }}
          className="fixed bottom-16 left-3 right-3 z-[75] mx-auto max-w-md rounded-2xl border border-cyan-500/40 bg-[#070c18]/95 p-2.5 shadow-2xl shadow-black/80 backdrop-blur-xl sm:left-auto sm:right-4 sm:w-[370px]"
        >
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => {
                document.getElementById("sec-media")?.scrollIntoView({ behavior: "smooth" });
                pulseBus.emit("media:control", { kind: media.kind, action: "focus" });
              }}
              className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
              title="Jump to full media player"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-cyan-400/35 bg-cyan-500/15 text-cyan-300">
                {media.kind === "tv" ? (
                  <Tv className="h-4 w-4" />
                ) : media.kind === "radio" ? (
                  <Radio className={`h-4 w-4 ${!media.isPaused ? "animate-pulse text-emerald-300" : ""}`} />
                ) : (
                  <Disc3 className={`h-4 w-4 text-fuchsia-300 ${!media.isPaused ? "animate-spin" : ""}`} />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate font-sans text-xs font-bold text-white">{media.title}</span>
                  <span className="shrink-0 rounded bg-white/10 px-1 py-0.2 font-mono text-[8px] uppercase text-cyan-200">
                    {media.kind}
                  </span>
                </div>
                <p className="truncate font-mono text-[9px] text-slate-400">{media.subtitle}</p>
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-1">
              {media.kind !== "tv" && (
                <button
                  type="button"
                  onClick={() => pulseBus.emit("media:control", { kind: media.kind, action: "prev" })}
                  className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:text-white"
                  title="Previous"
                >
                  <SkipBack className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => pulseBus.emit("media:control", { kind: media.kind, action: "toggle" })}
                className="rounded-lg border border-cyan-400/60 bg-cyan-500/25 p-1.5 text-white hover:bg-cyan-500/40"
                title={media.isPaused ? "Play" : "Pause"}
              >
                {media.isPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => pulseBus.emit("media:control", { kind: media.kind, action: "next" })}
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:text-white"
                title="Next"
              >
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => pulseBus.emit("media:control", { kind: media.kind, action: "close" })}
                className="rounded-lg border border-rose-500/45 bg-rose-500/20 p-1.5 text-rose-200 hover:bg-rose-500/35"
                title="Stop & Close"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
