"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronDown, ChevronUp, Compass, MapPin, Sparkles, Utensils, Gem, Landmark } from "lucide-react";
import { lookupStateHeritage } from "@/lib/nigeria-heritage-guide";
import { getLocalCropsForState } from "@/lib/nigeria-crops";
import { pulseBus } from "@/lib/pulse-event-bus";
import { SpeakButton } from "./SpeakButton";

interface HeritagePhoto {
  title: string;
  imageUrl: string;
  description?: string;
  wikiUrl?: string;
}

const LAST_PLACE_KEY = "np_tour_last_place_v1";
const PHOTO_CACHE_PREFIX = "np_tour_photos_v1_";

export function LocationTourGuideBanner({
  currentState,
  currentTown,
}: {
  currentState: string;
  currentTown: string;
}) {
  const heritage = useMemo(() => lookupStateHeritage(currentState), [currentState]);
  const [previousPlace, setPreviousPlace] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [photos, setPhotos] = useState<HeritagePhoto[]>([]);
  const [cropPhotos, setCropPhotos] = useState<Record<string, string>>({});
  const [loadingPhotos, setLoadingPhotos] = useState(false);

  // Detect location transitions ("You were last in X -> Welcome to Y")
  useEffect(() => {
    if (!heritage) return;
    const currentPlaceLabel =
      currentTown && currentTown.toLowerCase() !== heritage.state.toLowerCase()
        ? `${currentTown}, ${heritage.state}`
        : `${heritage.state} State`;
    try {
      const stored = localStorage.getItem(LAST_PLACE_KEY);
      if (stored) {
        const parsed = JSON.parse(stored) as { stateId?: string; label?: string };
        if (parsed.stateId && parsed.stateId !== heritage.id && parsed.label) {
          setPreviousPlace(parsed.label);
          setExpanded(true); // Auto-peek tour guide briefly when entering a new state
        }
      }
      localStorage.setItem(
        LAST_PLACE_KEY,
        JSON.stringify({ stateId: heritage.id, label: currentPlaceLabel, at: Date.now() })
      );
    } catch {}
  }, [heritage, currentTown]);

  // Fetch real Wikipedia REST summary photos for produced food crops
  useEffect(() => {
    if (!expanded || !heritage) return;
    const crops = getLocalCropsForState(heritage.state);
    crops.forEach((c) => {
      if (cropPhotos[c.wikiTitle]) return;
      fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(c.wikiTitle)}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { thumbnail?: { source?: string } } | null) => {
          const src = d?.thumbnail?.source;
          if (src && !/\.svg$/i.test(src)) {
            setCropPhotos((prev) => ({ ...prev, [c.wikiTitle]: src }));
          }
        })
        .catch(() => {});
    });
  }, [expanded, heritage, cropPhotos]);

  // Fetch real Wikipedia REST summary photos for the active state's heritage landmarks
  useEffect(() => {
    if (!heritage) {
      setPhotos([]);
      return;
    }
    const cacheKey = `${PHOTO_CACHE_PREFIX}${heritage.id}`;
    try {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        const parsed = JSON.parse(cached) as HeritagePhoto[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setPhotos(parsed);
          return;
        }
      }
    } catch {}

    let active = true;
    setLoadingPhotos(true);
    Promise.allSettled<HeritagePhoto | null>(
      heritage.wikiPhotoTitles.map(async (title): Promise<HeritagePhoto | null> => {
        const res = await fetch(
          `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title)}`
        );
        if (!res.ok) return null;
        const j = (await res.json()) as {
          title?: string;
          thumbnail?: { source?: string };
          originalimage?: { source?: string };
          description?: string;
          content_urls?: { desktop?: { page?: string } };
        };
        const img = j.thumbnail?.source || j.originalimage?.source;
        if (!img || /\.(svg|pdf)$/i.test(img)) return null;
        return {
          title: j.title || title.replace(/_/g, " "),
          imageUrl: img,
          description: j.description,
          wikiUrl: j.content_urls?.desktop?.page,
        };
      })
    )
      .then((results) => {
        if (!active) return;
        const valid: HeritagePhoto[] = [];
        for (const r of results) {
          if (r.status === "fulfilled" && r.value) {
            valid.push(r.value);
          }
        }
        setPhotos(valid);
        try {
          if (valid.length > 0) localStorage.setItem(cacheKey, JSON.stringify(valid));
        } catch {}
      })
      .finally(() => {
        if (active) setLoadingPhotos(false);
      });

    return () => {
      active = false;
    };
  }, [heritage]);

  if (!heritage) return null;

  return (
    <motion.div
      key={heritage.id}
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="ios-squircle border border-amber-400/35 bg-gradient-to-r from-amber-950/35 via-slate-950/85 to-emerald-950/35 p-3.5 space-y-3"
    >
      {/* Tier 1: Compact Location Transition & Tour Guide Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="space-y-1 min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase text-amber-200">
              <Compass className="h-3 w-3 text-amber-300" />
              {previousPlace
                ? `You were last in ${previousPlace} → Welcome to ${heritage.state} State Intel`
                : `Welcome to ${heritage.state} State Intel`}
            </span>
            <span className="font-mono text-[10px] font-semibold text-emerald-300">
              {heritage.tagline} · {heritage.zone}
            </span>
          </div>
          <p className="font-sans text-[11px] text-slate-300">
            Quick {heritage.state} cultural snapshot — tap any highlight for full history, photos &amp; visitor tips:
          </p>
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
            <button
              type="button"
              onClick={() => pulseBus.emit("explain:open", { title: heritage.richIn.crafts[0], category: "Famous Craft", state: heritage.state })}
              className="rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-amber-200 hover:bg-amber-500/20 transition cursor-pointer"
            >
              ⚒️ Craft: {heritage.richIn.crafts[0]}
            </button>
            <button
              type="button"
              onClick={() => pulseBus.emit("explain:open", { title: heritage.richIn.commerceAndAgro[0], category: "Major Trade Hub", state: heritage.state })}
              className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 text-emerald-200 hover:bg-emerald-500/20 transition cursor-pointer"
            >
              🛍️ Trade: {heritage.richIn.commerceAndAgro[0]}
            </button>
            <button
              type="button"
              onClick={() => pulseBus.emit("explain:open", { title: heritage.heritageLandmarks[0], category: "Iconic Heritage Site", state: heritage.state })}
              className="rounded-lg border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 text-cyan-200 hover:bg-cyan-500/20 transition cursor-pointer"
            >
              🏛️ Heritage: {heritage.heritageLandmarks[0]}
            </button>
            <button
              type="button"
              onClick={() => pulseBus.emit("explain:open", { title: heritage.signatureDishes[0], category: "Signature Local Dish", state: heritage.state })}
              className="rounded-lg border border-fuchsia-400/30 bg-fuchsia-500/10 px-2 py-0.5 text-fuchsia-200 hover:bg-fuchsia-500/20 transition cursor-pointer"
            >
              🍲 Dish: {heritage.signatureDishes[0]}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto shrink-0">
          <SpeakButton text={heritage.audioNarrationScript} compact />
          <button
            type="button"
            onClick={() => setExpanded((e) => !e)}
            className="inline-flex max-w-full items-center justify-center gap-1.5 rounded-xl border border-amber-400/45 bg-amber-500/20 px-2.5 sm:px-3 py-1.5 font-mono text-[10px] sm:text-[11px] font-bold text-amber-100 hover:bg-amber-500/35 transition"
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span className="truncate">{expanded ? "Hide Tour Guide" : "Explore Heritage & Photos"}</span>
            {expanded ? <ChevronUp className="h-3.5 w-3.5 shrink-0" /> : <ChevronDown className="h-3.5 w-3.5 shrink-0" />}
          </button>
        </div>
      </div>

      {/* Tier 2: Animated Heritage Photo Strip + 4 Scannable Tour Guide Cards */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.25 }}
            className="space-y-3 overflow-hidden pt-2 border-t border-white/10"
          >
            {/* Real Wikipedia City View & Heritage Photo Strip (Fills Full Width) */}
            {(photos.length > 0 || loadingPhotos) && (
              <div
                className={`grid gap-2.5 ${
                  photos.length === 1
                    ? "grid-cols-1"
                    : photos.length === 2
                      ? "grid-cols-1 sm:grid-cols-2"
                      : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                }`}
              >
                {loadingPhotos && photos.length === 0 ? (
                  <div className="col-span-full rounded-xl border border-white/10 bg-black/40 p-4 text-center font-mono text-xs text-slate-400">
                    Loading verified {heritage.state} city &amp; heritage photos...
                  </div>
                ) : (
                  photos.map((ph) => (
                    <a
                      key={ph.title}
                      href={ph.wikiUrl || "#"}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group relative overflow-hidden rounded-xl border border-white/15 bg-black/50 h-48 sm:h-56 w-full"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={ph.imageUrl}
                        alt={ph.title}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/25 to-transparent" />
                      <div className="absolute bottom-2 left-2.5 right-2.5">
                        <div className="font-sans text-xs font-bold text-white truncate">
                          {ph.title}
                        </div>
                        {ph.description && (
                          <div className="font-mono text-[10px] text-amber-200/90 truncate">
                            {ph.description}
                          </div>
                        )}
                      </div>
                    </a>
                  ))
                )}
              </div>
            )}

            {/* 4 Scannable Bento Heritage Cards (All Interactive Pop-Up Explanations) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              <div className="rounded-xl border border-amber-500/25 bg-black/40 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-amber-300">
                  <Gem className="h-3.5 w-3.5" /> Rich In (Crafts &amp; Resources)
                </div>
                <div className="flex flex-wrap gap-1">
                  {[...heritage.richIn.crafts, ...heritage.richIn.commerceAndAgro, ...heritage.richIn.minerals]
                    .slice(0, 6)
                    .map((item) => (
                      <button
                        key={item}
                        type="button"
                        onClick={() =>
                          pulseBus.emit("explain:open", {
                            title: item,
                            category: "Craft & Resource",
                            state: heritage.state,
                          })
                        }
                        title={`Tap for full explanation of ${item}`}
                        className="rounded-md border border-white/15 bg-white/5 px-2 py-0.5 font-sans text-[11px] text-slate-200 hover:border-amber-400/50 hover:bg-amber-500/15 hover:text-amber-100 transition cursor-pointer"
                      >
                        {item} ✨
                      </button>
                    ))}
                </div>
              </div>

              <div className="rounded-xl border border-cyan-500/25 bg-black/40 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-cyan-300">
                  <Landmark className="h-3.5 w-3.5" /> Iconic Heritage Sites
                </div>
                <ul className="space-y-1 font-sans text-xs text-slate-200">
                  {heritage.heritageLandmarks.map((lm) => (
                    <li key={lm}>
                      <button
                        type="button"
                        onClick={() =>
                          pulseBus.emit("explain:open", {
                            title: lm,
                            category: "Iconic Heritage Site",
                            state: heritage.state,
                          })
                        }
                        title={`Tap for full explanation & photo of ${lm}`}
                        className="flex w-full items-center gap-1.5 rounded-lg px-1.5 py-0.5 text-left hover:bg-cyan-500/15 hover:text-cyan-200 transition cursor-pointer"
                      >
                        <MapPin className="h-3 w-3 shrink-0 text-cyan-400" />
                        <span className="flex-1">{lm}</span>
                        <span className="font-mono text-[10px] text-cyan-300/80">↗</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-emerald-500/25 bg-black/40 p-3 space-y-1.5">
                <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-emerald-300">
                  <Utensils className="h-3.5 w-3.5" /> Signature Local Dishes
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {heritage.signatureDishes.map((dish) => (
                    <button
                      key={dish}
                      type="button"
                      onClick={() =>
                        pulseBus.emit("explain:open", {
                          title: dish,
                          category: "Signature Local Dish",
                          state: heritage.state,
                        })
                      }
                      title={`Tap for full explanation of ${dish}`}
                      className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1 font-sans text-xs font-semibold text-emerald-100 hover:border-emerald-300/60 hover:bg-emerald-500/25 transition cursor-pointer"
                    >
                      {dish} ✨
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-fuchsia-500/25 bg-black/40 p-3 space-y-1.5">
                <div className="font-mono text-[10px] font-bold uppercase text-fuchsia-300">
                  🧭 Visitor &amp; Cultural Tip
                </div>
                <p className="font-sans text-xs leading-relaxed text-slate-200">
                  {heritage.visitorTip}
                </p>
              </div>
            </div>

            {/* Produced Food Crops With Pictures */}
            <div className="space-y-2 pt-1">
              <div className="font-mono text-[10px] font-bold uppercase text-emerald-300">
                🌾 Produced Food Crops in {heritage.state} (Tap Photo to View / Explain)
              </div>
              <div className="np-hscroll-animated flex gap-2.5 overflow-x-auto pb-1">
                {getLocalCropsForState(heritage.state).map((crop) => {
                  const resolvedImg = cropPhotos[crop.wikiTitle] || crop.imageUrl;
                  return (
                  <div
                    key={crop.name}
                    className="w-52 shrink-0 overflow-hidden rounded-2xl border border-emerald-500/25 bg-black/45 hover:border-emerald-400/55 transition"
                  >
                    <img
                      src={resolvedImg}
                      alt={`${crop.name} produced in ${heritage.state}`}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const img = e.currentTarget;
                        if (img.src !== crop.imageUrl) img.src = crop.imageUrl;
                      }}
                      className="h-28 w-full object-cover cursor-zoom-in"
                    />
                    <div className="p-2.5 space-y-1">
                      <div className="space-y-0.5">
                        <div className="font-sans text-xs font-extrabold text-white leading-snug">{crop.name}</div>
                        {crop.localName && (
                          <div className="font-mono text-[10px] text-emerald-300 leading-snug">{crop.localName}</div>
                        )}
                      </div>
                      <p className="font-sans text-[10px] text-slate-300 line-clamp-2">{crop.note}</p>
                      <button
                        type="button"
                        onClick={() =>
                          pulseBus.emit("explain:open", {
                            title: `${crop.name} (${heritage.state})`,
                            category: "Local Produced Crop",
                            state: heritage.state,
                            summary: crop.note,
                            image: resolvedImg,
                          })
                        }
                        className="font-mono text-[9px] font-bold text-cyan-300 hover:underline"
                      >
                        Full Details ✨
                      </button>
                    </div>
                  </div>
                  );
                })}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
