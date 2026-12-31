"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ExternalLink, Loader2, MapPin, Sparkles, X } from "lucide-react";
import { pulseBus } from "@/lib/pulse-event-bus";
import { SpeakButton } from "@/components/SpeakButton";

interface ExplainState {
  title: string;
  category: string;
  state: string;
  summary: string;
  culturalNote?: string;
  visitorTip?: string;
  image?: string;
  sourceUrl?: string;
  loading: boolean;
}

export function GlobalExplainModal() {
  const [item, setItem] = useState<ExplainState | null>(null);

  useEffect(() => {
    const handler = (payload: {
      title: string;
      category: string;
      state?: string;
      summary?: string;
      image?: string;
      url?: string;
    }) => {
      const stateName = payload.state || "Nigeria";
      setItem({
        title: payload.title,
        category: payload.category,
        state: stateName,
        summary: payload.summary || "Loading full verified explanation...",
        image: payload.image,
        sourceUrl: payload.url,
        loading: true,
      });

      fetch(
        `/api/explain?title=${encodeURIComponent(payload.title)}&category=${encodeURIComponent(
          payload.category
        )}&state=${encodeURIComponent(stateName)}`
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (!data?.ok) {
            setItem((prev) => (prev ? { ...prev, loading: false } : null));
            return;
          }
          setItem((prev) =>
            prev && prev.title === payload.title
              ? {
                  ...prev,
                  summary: data.summary || prev.summary,
                  culturalNote: data.culturalNote,
                  visitorTip: data.visitorTip,
                  image: data.image || prev.image,
                  sourceUrl: data.sourceUrl || prev.sourceUrl,
                  loading: false,
                }
              : prev
          );
        })
        .catch(() => {
          setItem((prev) => (prev ? { ...prev, loading: false } : null));
        });
    };

    pulseBus.on("explain:open", handler);
    return () => pulseBus.off("explain:open", handler);
  }, []);

  return (
    <AnimatePresence>
      {item && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[90] flex items-end sm:items-center justify-center bg-black/75 p-3 sm:p-4 backdrop-blur-md"
          onClick={() => setItem(null)}
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="bento-card relative w-full max-w-lg overflow-hidden rounded-3xl border border-cyan-400/35 bg-slate-950/95 p-5 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-300">
                  <Sparkles className="h-3 w-3" />
                  {item.category} · {item.state}
                </span>
                <h3 className="font-display text-lg sm:text-xl font-extrabold text-white">
                  {item.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setItem(null)}
                aria-label="Close explanation"
                className="rounded-xl border border-white/15 bg-white/5 p-1.5 text-slate-300 hover:bg-white/15 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {item.image && (
              <div className="overflow-hidden rounded-2xl border border-white/10 bg-black/40">
                <img
                  src={item.image}
                  alt={item.title}
                  className="h-44 w-full object-cover"
                />
              </div>
            )}

            <div className="space-y-3 font-sans text-xs sm:text-sm leading-relaxed text-slate-200">
              {item.loading ? (
                <div className="flex items-center gap-2 font-mono text-xs text-cyan-300 py-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Fetching full verified explanation...</span>
                </div>
              ) : null}
              <p>{item.summary}</p>
              {item.culturalNote && (
                <div className="rounded-2xl border border-cyan-500/25 bg-cyan-500/10 p-3 text-xs text-cyan-100">
                  <strong className="font-mono text-[10px] uppercase text-cyan-300 block mb-1">
                    Cultural &amp; Local Context
                  </strong>
                  {item.culturalNote}
                </div>
              )}
              {item.visitorTip && (
                <div className="rounded-2xl border border-amber-500/25 bg-amber-500/10 p-3 text-xs text-amber-100">
                  <strong className="font-mono text-[10px] uppercase text-amber-300 block mb-1">
                    Visitor Tip
                  </strong>
                  {item.visitorTip}
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
              <div className="flex items-center gap-2">
                <SpeakButton
                  text={`${item.title} in ${item.state}. ${item.summary} ${item.visitorTip || ""}`}
                  compact
                />
                {item.sourceUrl && (
                  <a
                    href={item.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-[11px] font-bold text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200 transition"
                  >
                    <span>Source</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
              <button
                type="button"
                onClick={() => {
                  setItem(null);
                  pulseBus.emit("deck:switch", { deck: "PA", selector: "#sec-pa" });
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 font-mono text-[11px] font-bold text-emerald-200 hover:bg-emerald-500/25 transition"
              >
                <MapPin className="h-3 w-3" />
                <span>Ask AI Twin</span>
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
