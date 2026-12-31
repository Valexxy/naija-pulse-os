"use client";

import { JSX, useEffect, useState, useCallback } from "react";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import * as Collapsible from "@radix-ui/react-collapsible";
import { useGeo } from "@/contexts";
import { EmojiReactionBar } from "./EmojiReactionBar";
import { CommentDrawer } from "./CommentDrawer";
import { ShareCardButton } from "./SocialShareCard";
import { pulseBus } from "@/lib/pulse-event-bus";
import {
  MapPinLine,
  Clock,
  Bank,
  Sparkle,
  Buildings,
  Heart,
  Info,
  FilmStrip,
  Church,
  Tree,
  ForkKnife,
  CaretLeft,
  CaretRight,
  CaretDown,
} from "@phosphor-icons/react";

interface ProminentPlace {
  id: string;
  name: string;
  town: string;
  state: string;
  coordinates: { lat: number; lng: number };
  category: "market" | "heritage" | "landmark" | "cultural" | "government" | "nature" | "religious" | "entertainment" | "hospitality";
  tagline: string;
  whyItMatters: string;
  communityMemory: string;
  seasonalNote?: string;
  history: string;
  imageSeed: string;
  sponsored?: {
    tier: "standard" | "premium" | "sponsor" | "government";
    brand?: string;
    cta?: string;
  };
  emergency?: boolean;
  open247?: boolean;
}

const CATEGORY_ICON: Record<ProminentPlace["category"], JSX.Element> = {
  market: <ForkKnife weight="duotone" className="h-4 w-4" />,
  heritage: <Bank weight="duotone" className="h-4 w-4" />,
  landmark: <MapPinLine weight="duotone" className="h-4 w-4" />,
  cultural: <Sparkle weight="duotone" className="h-4 w-4" />,
  government: <Buildings weight="duotone" className="h-4 w-4" />,
  nature: <Tree weight="duotone" className="h-4 w-4" />,
  religious: <Church weight="duotone" className="h-4 w-4" />,
  entertainment: <FilmStrip weight="duotone" className="h-4 w-4" />,
  hospitality: <Heart weight="duotone" className="h-4 w-4" />,
};

const TIER_BADGE: Record<string, { label: string; cls: string }> = {
  standard: { label: "Listed", cls: "text-slate-400 border-slate-600" },
  premium: { label: "★ Featured", cls: "text-amber-300 border-amber-500/40" },
  sponsor: { label: "📢 Sponsored", cls: "text-violet-300 border-violet-500/40" },
  government: { label: "🏛️ Government", cls: "text-cyan-300 border-cyan-500/40" },
};

function makePlacePosterSvg(name: string, state: string, category: string): string {
  const palette: Record<string, [string, string]> = {
    market: ["#064e3b", "#f59e0b"],
    landmark: ["#0f172a", "#06b6d4"],
    government: ["#1e1b4b", "#38bdf8"],
    cultural: ["#4c1d95", "#f472b6"],
    heritage: ["#451a03", "#fbbf24"],
    nature: ["#052e16", "#34d399"],
    religious: ["#172554", "#60a5fa"],
    entertainment: ["#3b0764", "#e879f9"],
    hospitality: ["#31102f", "#fb7185"],
  };
  const [bg, accent] = palette[category] || palette.landmark;
  const safeName = name.replace(/[<>&"']/g, "").slice(0, 34);
  const safeState = state.replace(/[<>&"']/g, "").slice(0, 24);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="${bg}"/><stop offset="100%" stop-color="#020617"/></linearGradient></defs><rect width="800" height="450" fill="url(#g)"/><circle cx="660" cy="95" r="140" fill="${accent}" fill-opacity="0.18"/><circle cx="140" cy="360" r="120" fill="${accent}" fill-opacity="0.12"/><path d="M0 340 Q220 260 440 330 T800 295 L800 450 L0 450 Z" fill="${accent}" fill-opacity="0.22"/><text x="48" y="195" fill="#ffffff" font-family="sans-serif" font-size="34" font-weight="bold">${safeName}</text><text x="48" y="240" fill="${accent}" font-family="monospace" font-size="20">${safeState.toUpperCase()} · ${category.toUpperCase()}</text></svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function ProminentPlaces({ onNavigate }: { onNavigate?: (place: ProminentPlace) => void }) {
  const { locationIntel } = useGeo();
  const [places, setPlaces] = useState<ProminentPlace[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [loading, setLoading] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true }, [
    Autoplay({ delay: 5000, stopOnInteraction: true }),
  ]);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => setActiveIdx(emblaApi.selectedScrollSnap());
    emblaApi.on("select", onSelect);
    return () => {
      emblaApi.off("select", onSelect);
    };
  }, [emblaApi]);

  const town = locationIntel?.town || locationIntel?.city || "Nigeria";
  const stateName = locationIntel?.state || "Nigeria";
  const lat = locationIntel?.lat ?? 6.1489;
  const lng = locationIntel?.lng ?? 6.7874;

  const fetchPlaces = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/prominent-places?town=${encodeURIComponent(town)}&state=${encodeURIComponent(stateName)}&lat=${lat}&lng=${lng}&limit=5`
      );
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      setPlaces(data.places || []);
    } catch {
      setPlaces([]);
    } finally {
      setLoading(false);
    }
  }, [town, stateName, lat, lng]);

  useEffect(() => {
    fetchPlaces();
    const interval = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void fetchPlaces();
    }, 300_000); // 5 min server refresh (15s UI rotation is 100% client-side)
    return () => clearInterval(interval);
  }, [fetchPlaces]);

  // Auto-rotate active place every 15s
  useEffect(() => {
    if (places.length <= 1) return;
    const id = setInterval(() => {
      setActiveIdx((i) => (i + 1) % places.length);
    }, 15000);
    return () => clearInterval(id);
  }, [places.length]);

  if (loading && places.length === 0) {
    return (
      <div className="p-6 text-center">
        <MapPinLine weight="duotone" className="h-8 w-8 mx-auto text-amber-400 mb-2 animate-pulse" />
        <p className="font-sans text-xs text-zinc-400">Loading prominent places near you…</p>
      </div>
    );
  }

  const active = places[activeIdx] || places[0];

  return (
    <section className="bento-card rounded-2xl border-amber-500/30 overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-4 pb-2">
        <div className="flex items-center gap-2">
          <span className="text-amber-400">📍</span>
          <h3 className="font-sans text-xs font-bold text-white">
            Prominent Places · {town}
          </h3>
        </div>
        <div className="flex items-center gap-1.5">
          {expanded && places.length > 1 && (
            <>
              <button
                type="button"
                onClick={() => emblaApi?.scrollPrev()}
                className="rounded-lg border border-white/10 bg-white/5 p-1 text-zinc-300 hover:text-white"
                aria-label="Previous place"
              >
                <CaretLeft className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => emblaApi?.scrollNext()}
                className="rounded-lg border border-white/10 bg-white/5 p-1 text-zinc-300 hover:text-white"
                aria-label="Next place"
              >
                <CaretRight className="h-3.5 w-3.5" />
              </button>
            </>
          )}
          <span className="font-mono text-[10px] text-zinc-400">{places.length} places</span>
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] font-bold text-amber-200 hover:bg-white/10 transition"
          >
            {expanded ? "Collapse ▲" : `Expand All (${places.length}) ▼`}
          </button>
        </div>
      </div>

      {/* Embla Auto-Changing 1-Place Hero (Always Visible) */}
      {active && (
        <div className="relative">
          <div ref={emblaRef} className="overflow-hidden">
            <div className="flex">
              {places.map((p) => (
                <div key={p.id} className="relative min-w-0 flex-[0_0_100%] h-48 overflow-hidden">
                  <img
                    src={(p as { realImageUrl?: string }).realImageUrl || makePlacePosterSvg(p.name, p.state, p.category)}
                    alt={p.name}
                    onError={(e) => {
                      const img = e.currentTarget;
                      if (!img.dataset.fallbackApplied) {
                        img.dataset.fallbackApplied = "1";
                        img.src = makePlacePosterSvg(p.name, p.state, p.category);
                      }
                    }}
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-zinc-950/45 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-emerald-400">{CATEGORY_ICON[p.category]}</span>
                      <h4 className="font-sans text-base font-bold text-white">{p.name}</h4>
                      {p.sponsored && (
                        <span className={`ml-auto rounded px-1.5 py-0.5 text-[9px] font-semibold border bg-zinc-900/80 ${TIER_BADGE[p.sponsored.tier]?.cls}`}>
                          {TIER_BADGE[p.sponsored.tier]?.label}
                        </span>
                      )}
                    </div>
                    <p className="font-sans text-xs text-zinc-200 italic">&ldquo;{p.tagline}&rdquo;</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Content + Radix Collapsible History */}
          <div className="px-4 py-3 space-y-3">
            <div>
              <p className="font-sans text-[11px] font-semibold text-emerald-400 mb-0.5">Why It Matters</p>
              <p className="font-sans text-xs text-zinc-300 leading-relaxed">{active.whyItMatters}</p>
            </div>

            <Collapsible.Root open={historyOpen} onOpenChange={setHistoryOpen} className="rounded-xl border border-white/10 bg-white/5 px-3 py-2">
              <Collapsible.Trigger className="flex w-full items-center justify-between font-sans text-xs font-medium text-zinc-200 hover:text-white">
                <span className="inline-flex items-center gap-1.5">
                  <Info weight="duotone" className="h-3.5 w-3.5 text-emerald-400" />
                  Local Memory &amp; History
                </span>
                <CaretDown className={`h-3.5 w-3.5 transition-transform ${historyOpen ? "rotate-180" : ""}`} />
              </Collapsible.Trigger>
              <Collapsible.Content className="mt-2 space-y-1.5 font-sans text-xs text-zinc-400">
                <p className="italic">&ldquo;{active.communityMemory}&rdquo;</p>
                <p>{active.history}</p>
                {active.seasonalNote && <p className="text-emerald-300/80">{active.seasonalNote}</p>}
              </Collapsible.Content>
            </Collapsible.Root>

            <div className="border-t border-white/10 pt-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <EmojiReactionBar itemId={`place-${active.id}`} emojis={["🔥", "❤️", "😍", "🤯", "👏"]} />
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      pulseBus.emit("explain:open", {
                        title: active.name,
                        category: "Remarkable Place",
                        state: active.state,
                        summary: `${active.whyItMatters} ${active.history || ""}`.trim(),
                        image: (active as { realImageUrl?: string }).realImageUrl,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25 transition"
                  >
                    <span>Full Explanation ✨</span>
                  </button>
                  <ShareCardButton
                    payload={{
                      badge: `PROMINENT PLACE · ${active.state.toUpperCase()}`,
                      title: active.name,
                      subtitle: active.tagline,
                      body: active.whyItMatters,
                      location: `${active.town}, ${active.state}`,
                      imageUrl: (active as { realImageUrl?: string }).realImageUrl,
                    }}
                  />
                </div>
              </div>
              <CommentDrawer itemId={`place-${active.id}`} placeholder={`Comment on ${active.name}...`} />
            </div>
          </div>

          {/* Place Selector Dots */}
          {expanded && places.length > 1 && (
            <div className="flex items-center justify-center gap-1.5 pb-2">
              {places.map((p, i) => (
                <button
                  key={p.id}
                  aria-label={p.name}
                  onClick={() => setActiveIdx(i)}
                  className={`h-1.5 rounded-full transition-all ${
                    i === activeIdx ? "w-5 bg-amber-400" : "w-1.5 bg-slate-600 hover:bg-slate-500"
                  }`}
                />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Place Thumbnails Row */}
      {expanded && places.length > 1 && (
        <div className="border-t border-slate-800/60 px-3 py-2 flex gap-2 overflow-x-auto">
          {places.map((p, i) => (
            <button
              key={p.id}
              onClick={() => setActiveIdx(i)}
              className={`flex-1 min-w-[80px] rounded-lg p-1.5 text-left transition ${
                i === activeIdx
                  ? "border border-amber-400/50 bg-amber-500/10"
                  : "border border-slate-800 bg-slate-900/50 hover:border-slate-600"
              }`}
            >
              <img
                src={(p as { realImageUrl?: string }).realImageUrl || makePlacePosterSvg(p.name, p.state, p.category)}
                alt={p.name}
                onError={(e) => {
                  const img = e.currentTarget;
                  if (!img.dataset.fallbackApplied) {
                    img.dataset.fallbackApplied = "1";
                    img.src = makePlacePosterSvg(p.name, p.state, p.category);
                  }
                }}
                className="h-12 w-full rounded object-cover"
              />
              <p className="mt-1 text-[10px] font-mono text-slate-300 truncate">{p.name}</p>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
