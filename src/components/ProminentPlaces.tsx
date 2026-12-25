"use client";

import { JSX, useEffect, useState, useCallback } from "react";
import { useGeo } from "@/contexts";
import { EmojiReactionBar } from "./EmojiReactionBar";
import { CommentDrawer } from "./CommentDrawer";
import { ShareCardButton } from "./SocialShareCard";
import {
  MapPin,
  Clock,
  Landmark,
  Sparkles,
  Building2,
  Heart,
  Info,
  Film,
  Church,
  Trees,
  Utensils,
} from "lucide-react";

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
  market: <Utensils className="h-4 w-4" />,
  heritage: <Landmark className="h-4 w-4" />,
  landmark: <MapPin className="h-4 w-4" />,
  cultural: <Sparkles className="h-4 w-4" />,
  government: <Building2 className="h-4 w-4" />,
  nature: <Trees className="h-4 w-4" />,
  religious: <Church className="h-4 w-4" />,
  entertainment: <Film className="h-4 w-4" />,
  hospitality: <Heart className="h-4 w-4" />,
};

const TIER_BADGE: Record<string, { label: string; cls: string }> = {
  standard: { label: "Listed", cls: "text-slate-400 border-slate-600" },
  premium: { label: "★ Featured", cls: "text-amber-300 border-amber-500/40" },
  sponsor: { label: "📢 Sponsored", cls: "text-violet-300 border-violet-500/40" },
  government: { label: "🏛️ Government", cls: "text-cyan-300 border-cyan-500/40" },
};

export function ProminentPlaces({ onNavigate }: { onNavigate?: (place: ProminentPlace) => void }) {
  const { locationIntel } = useGeo();
  const [places, setPlaces] = useState<ProminentPlace[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [loading, setLoading] = useState(true);

  const town = locationIntel?.town || locationIntel?.city || "Onitsha";
  const stateName = locationIntel?.state || "Anambra";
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
        <MapPin className="h-8 w-8 mx-auto text-amber-400 mb-2 animate-pulse" />
        <p className="text-[10px] text-slate-500">Loading prominent places near you…</p>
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
          <h3 className="font-mono text-xs font-bold text-amber-300 uppercase tracking-wider">
            PROMINENT PLACES — {town.toUpperCase()}
          </h3>
        </div>
        <span className="text-[8px] text-slate-500 font-mono">{places.length} places · 45s rotate</span>
      </div>

      {/* Active Place Card */}
      {active && (
        <div className="relative">
          {/* Image */}
          <div className="relative h-44 overflow-hidden">
            <img
              src={(active as { realImageUrl?: string }).realImageUrl || "/icon.svg"}
              alt={active.name}
              className="h-full w-full object-cover transition-all duration-700"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/40 to-transparent" />

            {/* Place Name + Tagline */}
            <div className="absolute bottom-3 left-4 right-4">
              <div className="flex items-center gap-2 mb-1">
                <span className="text-amber-400">{CATEGORY_ICON[active.category]}</span>
                <h4 className="font-mono text-base font-bold text-white">{active.name}</h4>
                {active.sponsored && (
                  <span className={`ml-auto rounded px-1.5 py-0.5 text-[7px] font-bold border bg-slate-900/80 ${TIER_BADGE[active.sponsored.tier]?.cls}`}>
                    {TIER_BADGE[active.sponsored.tier]?.label}
                  </span>
                )}
                {active.emergency && (
                  <span className="rounded px-1.5 py-0.5 text-[7px] font-bold text-red-300 border border-red-500/40 bg-red-500/20">
                    ⚡ EMERGENCY
                  </span>
                )}
              </div>
              <p className="text-[11px] text-amber-200/90 font-medium italic">"{active.tagline}"</p>
            </div>

            {/* Sponsored CTA */}
            {active.sponsored && active.sponsored.cta && (
              <button
                onClick={() => onNavigate?.(active)}
                className="absolute top-3 right-3 rounded-lg border border-violet-400/40 bg-violet-500/20 px-2 py-1 text-[8px] font-bold text-violet-200 hover:bg-violet-500/30 transition"
              >
                {active.sponsored.cta}
              </button>
            )}
          </div>

          {/* Emotional Content */}
          <div className="px-4 py-3 space-y-3">
            <div>
              <p className="text-[8px] font-bold text-emerald-400 uppercase tracking-widest mb-1">✦ Why It Matters</p>
              <p className="text-[10px] text-slate-300 leading-relaxed">{active.whyItMatters}</p>
            </div>

            <div>
              <p className="text-[8px] font-bold text-amber-400 uppercase tracking-widest mb-1">✦ What Locals Say</p>
              <p className="text-[10px] text-slate-400 italic leading-relaxed">"{active.communityMemory}"</p>
            </div>

            {active.seasonalNote && (
              <div>
                <p className="text-[8px] font-bold text-cyan-400 uppercase tracking-widest mb-1">✦ Seasonal Note</p>
                <p className="text-[9px] text-cyan-200/70">{active.seasonalNote}</p>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-2 text-[8px] text-slate-500">
              <span className="flex items-center gap-1">
                <Info className="h-3 w-3" />
                {active.history}
              </span>
              {active.open247 && (
                <span className="flex items-center gap-1 text-emerald-400">
                  <Clock className="h-3 w-3" /> 24/7
                </span>
              )}
            </div>

            <div className="border-t border-slate-800/70 pt-2.5 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <EmojiReactionBar itemId={`place-${active.id}`} emojis={["🔥", "❤️", "😍", "🤯", "👏"]} />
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
              <CommentDrawer itemId={`place-${active.id}`} placeholder={`Comment on ${active.name}...`} />
            </div>
          </div>

          {/* Place Selector Dots */}
          {places.length > 1 && (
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
      {places.length > 1 && (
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
                src={(p as { realImageUrl?: string }).realImageUrl || "/icon.svg"}
                alt={p.name}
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
