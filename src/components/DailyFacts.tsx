"use client";

import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { useGeo } from "@/contexts";
import { EmojiReactionBar } from "./EmojiReactionBar";
import { CommentDrawer } from "./CommentDrawer";
import { ShareCardButton } from "./SocialShareCard";
import { ChevronLeft, ChevronRight, MapPin, Sparkles } from "lucide-react";

interface StateZone {
  zone: string;
  title: string;
  detail: string;
  imageUrl?: string;
}

interface DailyFact {
  id: string;
  title: string;
  description: string;
  location: string;
  state: string;
  zones?: StateZone[];
  category: "history" | "geography" | "culture" | "achievement";
  imageUrl: string;
  lastUpdated: string;
}

export function DailyFacts({ onRefresh }: { onRefresh?: () => void } = {}) {
  const { locationIntel } = useGeo();
  const [fact, setFact] = useState<DailyFact | null>(null);
  const [activeZoneIdx, setActiveZoneIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true }, [
    Autoplay({ delay: 5500, stopOnInteraction: true }),
  ]);

  const fetchFact = async () => {
    if (!locationIntel?.state) return;
    setLoading(true);
    try {
      const st = encodeURIComponent(locationIntel.state);
      const tw = encodeURIComponent(locationIntel.town || locationIntel.city || locationIntel.state);
      const res = await fetch(`/api/wisdom-gist?state=${st}&town=${tw}&mode=fact&slot=${Date.now()}`);
      if (res.ok) {
        const data = await res.json();
        if (data.fact) {
          setFact(data.fact);
          setActiveZoneIdx(0);
          onRefresh?.();
        }
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!locationIntel?.state) return;
    fetchFact();
    const refreshId = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void fetchFact();
    }, 300_000); // Auto-refresh every 5 min when tab visible
    return () => clearInterval(refreshId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationIntel?.state, locationIntel?.town, locationIntel?.city]);

  const zones = fact?.zones && fact.zones.length > 0
    ? fact.zones
    : fact
      ? [{ zone: fact.location, title: fact.title, detail: fact.description }]
      : [];

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setActiveZoneIdx(emblaApi.selectedScrollSnap());
    emblaApi.on("select", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi]);

  useEffect(() => {
    if (zones.length <= 1) return;
    const id = setInterval(() => {
      if (emblaApi) {
        emblaApi.scrollNext();
      } else {
        setActiveZoneIdx((i) => (i + 1) % zones.length);
      }
    }, 15000);
    return () => clearInterval(id);
  }, [zones.length, emblaApi]);

  if (loading && !fact) {
    return (
      <section className="bento-card rounded-2xl border-cyan-500/30 p-6 text-center">
        <MapPin className="mx-auto mb-2 h-7 w-7 animate-pulse text-cyan-400" />
        <p className="font-mono text-[10px] text-slate-400">Loading state spotlight...</p>
      </section>
    );
  }

  const activeZone = zones[activeZoneIdx % Math.max(1, zones.length)];

  return (
    <section className="bento-card overflow-hidden rounded-2xl border-cyan-500/40 shadow-[0_0_40px_-14px_rgba(34,211,238,0.45)]">
      {/* Header matching Prominent Places */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 animate-pulse text-cyan-400" />
          <h3 className="font-mono text-sm font-bold uppercase tracking-wider text-cyan-300">
            {fact?.state?.toUpperCase() || "STATE"} STATE SPOTLIGHT
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          {zones.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => emblaApi?.scrollPrev()}
                className="rounded-lg border border-cyan-500/30 bg-slate-900 p-1 text-cyan-200 hover:bg-cyan-500/20"
                aria-label="Previous Spotlight Zone"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => emblaApi?.scrollNext()}
                className="rounded-lg border border-cyan-500/30 bg-slate-900 p-1 text-cyan-200 hover:bg-cyan-500/20"
                aria-label="Next Spotlight Zone"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <span className="rounded-full bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
            {zones.length} zones
          </span>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="rounded-lg border border-cyan-500/30 bg-slate-900 px-2.5 py-1 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/20 transition"
          >
            {expanded ? "Collapse ▲" : "All Zones ▼"}
          </button>
        </div>
      </div>

      {/* Embla Auto-Changing 1-Item Spotlight (Always Visible) */}
      {fact && activeZone && (
        <div>
          <div ref={emblaRef} className="overflow-hidden border-b border-white/10">
            <div className="flex">
              {zones.map((z) => (
                <div
                  key={z.zone}
                  className="relative min-w-0 flex-[0_0_100%] h-48 sm:h-56 overflow-hidden bg-slate-950 bg-[radial-gradient(ellipse_at_top_right,_rgba(34,211,238,0.26),_transparent_55%),radial-gradient(ellipse_at_bottom_left,_rgba(168,85,247,0.22),_transparent_55%)] px-4 py-4 flex flex-col justify-end"
                >
                  {(z.imageUrl || fact.imageUrl) && (
                    <img
                      src={z.imageUrl || fact.imageUrl}
                      alt={`${z.zone}, ${fact.state}`}
                      className="absolute inset-0 h-full w-full object-cover opacity-75"
                      onError={(e) => {
                        (e.currentTarget as HTMLImageElement).style.display = "none";
                      }}
                    />
                  )}
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/55 to-transparent" />
                  <div className="relative z-10">
                    <div className="mb-1.5 flex items-center gap-2">
                      <span className="rounded bg-cyan-500/35 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-cyan-100 backdrop-blur-sm">
                        📍 {z.zone}
                      </span>
                      <span className="rounded bg-emerald-500/30 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-emerald-100 backdrop-blur-sm">
                        {fact.state}
                      </span>
                    </div>
                    <h4 className="font-mono text-base sm:text-lg font-extrabold text-white drop-shadow">
                      {z.title}
                    </h4>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeZone.zone}
              initial={{ opacity: 0.4, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0.4, y: -4 }}
              transition={{ duration: 0.2 }}
              className="space-y-3 p-4"
            >
              <div className="rounded-xl border border-cyan-500/25 bg-slate-950/75 p-3.5 shadow-inner">
                <div className="mb-1.5 font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                  ✦ WHY {activeZone.zone.toUpperCase()} MATTERS IN {fact.state.toUpperCase()}
                </div>
                <p className="text-sm leading-relaxed text-slate-100">
                  {activeZone.detail}
                </p>
                <div className="mt-2.5 border-t border-white/10 pt-2 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <EmojiReactionBar
                      itemId={`spotlight-${fact.state}-${activeZone.zone}`}
                      emojis={["🔥", "❤️", "💯", "⚡", "👏"]}
                    />
                    <ShareCardButton
                      payload={{
                        badge: `${fact.state.toUpperCase()} SPOTLIGHT`,
                        title: `${activeZone.zone}: ${activeZone.title}`,
                        body: activeZone.detail,
                        location: `${activeZone.zone}, ${fact.state}`,
                        imageUrl: fact.imageUrl,
                      }}
                    />
                  </div>
                  <CommentDrawer
                    itemId={`spotlight-${fact.state}-${activeZone.zone}`}
                    placeholder={`Talk about ${activeZone.zone}, ${fact.state}...`}
                  />
                </div>
              </div>

            {/* Interactive Zone Pills across the State */}
            {expanded && zones.length > 1 && (
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                {zones.map((z, idx) => (
                  <button
                    key={z.zone}
                    type="button"
                    onClick={() => {
                      setActiveZoneIdx(idx);
                      emblaApi?.scrollTo(idx);
                    }}
                    className={`rounded-lg border px-2.5 py-2 text-left transition ${
                      idx === activeZoneIdx
                        ? "border-cyan-400/60 bg-cyan-500/15 text-white"
                        : "border-slate-800 bg-slate-900/60 text-slate-400 hover:border-slate-600"
                    }`}
                  >
                    <div className="truncate font-mono text-[9px] font-bold text-cyan-300">
                      {z.zone}
                    </div>
                    <div className="truncate text-[8px] text-slate-400">
                      {z.title}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
        </div>
      )}
    </section>
  );
}
