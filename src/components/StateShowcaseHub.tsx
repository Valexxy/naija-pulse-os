"use client";

import * as Tabs from "@radix-ui/react-tabs";
import useEmblaCarousel from "embla-carousel-react";
import Autoplay from "embla-carousel-autoplay";
import { useInView } from "react-intersection-observer";
import NumberFlow from "@number-flow/react";
import { motion } from "motion/react";
import {
  BadgeCheck,
  Building2,
  Compass,
  ExternalLink,
  FileText,
  Flame,
  Landmark,
  MapPin,
  Play,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  Video,
  X,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useGeo } from "@/contexts";
import { lookupStateHeritage } from "@/lib/nigeria-heritage-guide";
import { ShareCardButton } from "./SocialShareCard";
import { SpeakButton } from "./SpeakButton";
import { SmartTooltip } from "./ui/SmartTooltip";
import { MotionScrollRail } from "./ui/GenZMotionPrimitives";
import type { ReaderTarget } from "./InAppReaderModal";

interface ShowcasePayload {
  state: string;
  town: string;
  lga: {
    name: string;
    summary: string;
    imageUrl: string | null;
    url: string;
  };
  facts: {
    capital: string;
    governor: string;
    region: string;
    officialUrl: string;
    population: number | null;
    summary: string;
    imageUrl: string | null;
    wikipediaUrl: string;
  };
  leadershipUpdates: Array<{ title: string; link: string; pubDate: string; source: string }>;
  hiddenTruths: Array<{ title: string; distMeters: number; summary: string; imageUrl?: string; url: string }>;
  hottestSpots: Array<{ name: string; category: string; address: string; lat: number; lng: number; mapUrl: string }>;
  trendingOpenings: Array<{ title: string; link: string; pubDate: string; source: string }>;
  videos: Array<{ videoId: string; title: string; thumb: string }>;
  updatedAt: string;
}

interface FestivalPayload {
  festivals: Array<{ name: string; location: string; season: string; kind: string; summary: string }>;
  liveUpdates: Array<{ title: string; link: string; source: string; pubDate: string }>;
  ruralCivicChannels: Array<{ title: string; note: string }>;
}

interface EncyclopediaPayload {
  state: string;
  capital: string;
  region: string;
  officialUrl: string;
  govUnits: Array<{
    id: string;
    name: string;
    role: string;
    head: string;
    office: string;
    summary: string;
    portalUrl: string;
    photoUrl?: string;
    verified: boolean;
    claimable: boolean;
  }>;
  companies: Array<{
    id: string;
    name: string;
    sector: string;
    hq: string;
    description: string;
    website?: string;
    verified: boolean;
    claimable: boolean;
  }>;
}

export function StateShowcaseHub({
  onOpenReader,
}: {
  onOpenReader?: (target: ReaderTarget) => void;
}) {
  const { locationIntel } = useGeo();
  const stateName = (locationIntel?.state || "").replace(/\s+state$/i, "").trim();
  const townName = locationIntel?.town || locationIntel?.city || stateName;
  const lgaName = locationIntel?.lga || townName;
  const lat = locationIntel?.lat ?? 0;
  const lng = locationIntel?.lng ?? 0;

  const [data, setData] = useState<ShowcasePayload | null>(null);
  const [festData, setFestData] = useState<FestivalPayload | null>(null);
  const [encyclopedia, setEncyclopedia] = useState<EncyclopediaPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [showcaseExpanded, setShowcaseExpanded] = useState(false);
  const [activeVideo, setActiveVideo] = useState<{ videoId: string; title: string } | null>(null);
  const { ref: inViewRef, inView } = useInView({ triggerOnce: true, threshold: 0.08 });

  const [emblaRef] = useEmblaCarousel({ loop: true, align: "start" }, [
    Autoplay({ delay: 4200, stopOnInteraction: true }),
  ]);

  const openInApp = (title: string, source: string, url: string, fallbackContent?: string) => {
    if (onOpenReader) {
      onOpenReader({ title, source, url, fullContent: fallbackContent });
    }
  };

  const loadShowcase = useCallback(async () => {
    if (!stateName) return;
    setLoading(true);
    try {
      const [res, festRes, encRes] = await Promise.all([
        fetch(
          `/api/state-showcase?state=${encodeURIComponent(stateName)}&town=${encodeURIComponent(townName)}&lga=${encodeURIComponent(lgaName)}&lat=${lat}&lng=${lng}`
        ),
        fetch(
          `/api/festivals?state=${encodeURIComponent(stateName)}&lga=${encodeURIComponent(lgaName)}`
        ),
        fetch(
          `/api/state-encyclopedia?state=${encodeURIComponent(stateName)}&lat=${lat}&lng=${lng}`
        ),
      ]);
      if (res.ok) {
        const json = (await res.json()) as ShowcasePayload;
        setData(json);
      }
      if (festRes.ok) {
        const fJson = (await festRes.json()) as FestivalPayload;
        setFestData(fJson);
      }
      if (encRes.ok) {
        const eJson = (await encRes.json()) as EncyclopediaPayload;
        setEncyclopedia(eJson);
      }
    } catch {
      // Keep last known showcase on transient drop
    } finally {
      setLoading(false);
    }
  }, [stateName, townName, lgaName, lat, lng]);

  useEffect(() => {
    void loadShowcase();
  }, [loadShowcase]);

  return (
    <motion.section
      ref={inViewRef}
      initial={{ opacity: 0, y: 12 }}
      animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
      transition={{ duration: 0.35 }}
      className="bento-card liquid-shimmer min-w-0 overflow-hidden rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-slate-950/90 via-[#071a26]/90 to-emerald-950/25 p-3.5 sm:p-5 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-3 min-w-0">
        <div className="min-w-0 w-full lg:flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
            <h2 className="font-sans text-sm sm:text-lg font-extrabold tracking-tight text-white">
              {(stateName || "DETECTING LOCATION").toUpperCase()} CITY ENCYCLOPEDIA &amp; {lgaName.toUpperCase()}
            </h2>
            <span className="rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] sm:text-xs font-bold text-emerald-200">
              GOV · COMPANIES · HERITAGE
            </span>
          </div>
          <p className="mt-1 font-sans text-sm text-slate-200">
            Complete state &amp; local government facts, official {stateName} portal updates, hidden gems, photos, and videos — all readable in-app.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data?.facts?.summary && (
            <SpeakButton
              text={`${stateName} State. Capital: ${data.facts.capital}. Governor: ${data.facts.governor}. ${data.facts.summary}`}
              compact
            />
          )}
          <ShareCardButton
            compact
            payload={{
              badge: `${stateName.toUpperCase()} PRIDE`,
              title: `Discover ${stateName} State — Capital: ${data?.facts.capital || stateName}`,
              subtitle: `Governor: ${data?.facts.governor || "Live"} · ${data?.hottestSpots.length ?? 0} Hottest Spots`,
              body: data?.facts.summary.slice(0, 140) || `Explore ${stateName} State live on Naija Pulse OS.`,
              location: `${townName}, ${stateName}`,
            }}
          />
          <button
            type="button"
            onClick={() => void loadShowcase()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-xs font-bold text-slate-100 hover:bg-white/10 transition disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
          <SmartTooltip content="Contains: Capital, Governor, Commissioners, Companies, Hidden Gems, Spots & Festivals">
            <button
              type="button"
              onClick={() => setShowcaseExpanded((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 font-mono text-xs font-bold text-emerald-100 hover:bg-emerald-500/30 transition"
            >
              <span>{showcaseExpanded ? "Collapse ▲" : "Explore Full State & LGA ▼"}</span>
            </button>
          </SmartTooltip>
        </div>
      </div>

      {/* Compact Always-Visible Summary Strip (Capital · Governor · Population) */}
      <div className="grid grid-cols-1 xs:grid-cols-3 sm:grid-cols-3 gap-2">
        <div className="ios-squircle min-w-0 overflow-hidden border border-white/10 bg-black/35 px-2.5 sm:px-3 py-2">
          <div className="font-mono text-[10px] uppercase text-slate-400 truncate">Capital</div>
          <div className="font-sans text-xs sm:text-sm font-extrabold text-emerald-300 truncate">
            {data?.facts.capital || (loading ? "..." : stateName)}
          </div>
        </div>
        <div className="ios-squircle min-w-0 overflow-hidden border border-white/10 bg-black/35 px-2.5 sm:px-3 py-2">
          <div className="font-mono text-[10px] uppercase text-slate-400 truncate">Governor</div>
          <div className="font-sans text-xs sm:text-sm font-extrabold text-cyan-300 truncate">
            {data?.facts.governor || (loading ? "..." : "—")}
          </div>
        </div>
        <div className="ios-squircle min-w-0 overflow-hidden border border-white/10 bg-black/35 px-2.5 sm:px-3 py-2">
          <div className="font-mono text-[10px] uppercase text-slate-400 truncate">Population</div>
          <div className="flex items-center gap-1 font-mono text-xs sm:text-sm font-extrabold text-amber-300 tabular-nums truncate">
            <Users className="h-3.5 w-3.5 shrink-0" />
            {data?.facts.population ? <NumberFlow value={data.facts.population} /> : <span>{loading ? "..." : "6M+"}</span>}
          </div>
        </div>
      </div>

      {/* Radix Tabs (Collapsible) */}
      {showcaseExpanded && (
      <Tabs.Root defaultValue="facts" className="space-y-3.5 pt-1">
        <Tabs.List className="np-hscroll-animated flex flex-nowrap overflow-x-auto no-scrollbar sm:flex-wrap sm:overflow-visible gap-1.5 border-b border-white/10 pb-2.5 font-mono text-xs">
          <Tabs.Trigger
            value="facts"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 font-bold text-slate-200 data-[state=active]:border-emerald-400/50 data-[state=active]:bg-emerald-500/20 data-[state=active]:text-emerald-200 transition"
          >
            <Landmark className="h-3.5 w-3.5" />
            <span>State &amp; LGA Facts</span>
          </Tabs.Trigger>
          <Tabs.Trigger
            value="leadership"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 font-bold text-slate-200 data-[state=active]:border-cyan-400/50 data-[state=active]:bg-cyan-500/20 data-[state=active]:text-cyan-200 transition"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Leadership ({data?.leadershipUpdates.length ?? 0})</span>
          </Tabs.Trigger>
          <Tabs.Trigger
            value="truths"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 font-bold text-slate-200 data-[state=active]:border-amber-400/50 data-[state=active]:bg-amber-500/20 data-[state=active]:text-amber-200 transition"
          >
            <Compass className="h-3.5 w-3.5" />
            <span>Hidden Truths ({data?.hiddenTruths.length ?? 0})</span>
          </Tabs.Trigger>
          <Tabs.Trigger
            value="hotspots"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 font-bold text-slate-200 data-[state=active]:border-fuchsia-400/50 data-[state=active]:bg-fuchsia-500/20 data-[state=active]:text-fuchsia-200 transition"
          >
            <Flame className="h-3.5 w-3.5" />
            <span>Videos ({data?.videos.length ?? 0})</span>
          </Tabs.Trigger>
          <Tabs.Trigger
            value="festivals"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 font-bold text-slate-200 data-[state=active]:border-rose-400/50 data-[state=active]:bg-rose-500/20 data-[state=active]:text-rose-200 transition"
          >
            <span>🎭 Festivals &amp; Gatherings ({festData?.festivals.length ?? 0})</span>
          </Tabs.Trigger>
          <Tabs.Trigger
            value="govUnits"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 font-bold text-slate-200 data-[state=active]:border-emerald-400/50 data-[state=active]:bg-emerald-500/20 data-[state=active]:text-emerald-200 transition"
          >
            <Landmark className="h-3.5 w-3.5" />
            <span>Gov &amp; Commissioners ({encyclopedia?.govUnits.length ?? 0})</span>
          </Tabs.Trigger>
          <Tabs.Trigger
            value="companies"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 font-bold text-slate-200 data-[state=active]:border-amber-400/50 data-[state=active]:bg-amber-500/20 data-[state=active]:text-amber-200 transition"
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>Companies &amp; Industry ({encyclopedia?.companies.length ?? 0})</span>
          </Tabs.Trigger>
        </Tabs.List>

        {/* TAB 1: Complete State + LGA Facts & Official Portal */}
        <Tabs.Content value="facts" className="space-y-3 focus:outline-none">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
            {/* State Overview + Official .gov.ng Link */}
            <div className="ios-squircle border border-white/10 bg-black/30 p-3.5 flex flex-col sm:flex-row gap-3 items-start">
              {data?.facts.imageUrl && (
                <img
                  src={data.facts.imageUrl}
                  alt={stateName}
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                  className="h-28 w-full sm:w-36 shrink-0 rounded-2xl object-cover border border-white/10"
                />
              )}
              <div className="space-y-2.5 min-w-0">
                <div className="font-mono text-xs font-bold uppercase text-emerald-300">
                  {stateName} State ({data?.facts.region || "Nigeria"})
                </div>
                <p className="font-sans text-sm leading-relaxed text-slate-100">
                  {data?.facts.summary || "Fetching live state profile and verified overview..."}
                </p>
                <div className="flex flex-wrap gap-2">
                  {data?.facts.wikipediaUrl && (
                    <button
                      type="button"
                      onClick={() => openInApp(`${stateName} State Profile`, "Verified State Encyclopedia", data.facts.wikipediaUrl, data.facts.summary)}
                      className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 font-mono text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
                    >
                      <FileText className="h-3.5 w-3.5" /> Read Full State Profile
                    </button>
                  )}
                  {data?.facts.officialUrl && (
                    <button
                      type="button"
                      onClick={() => openInApp(`${stateName} State Official Portal`, `${stateName} Gov`, data.facts.officialUrl)}
                      className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 font-mono text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      🏛️ Official State Website
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* LGA Overview */}
            <div className="ios-squircle border border-cyan-500/20 bg-black/30 p-3.5 flex flex-col sm:flex-row gap-3 items-start">
              {data?.lga.imageUrl && (
                <img
                  src={data.lga.imageUrl}
                  alt={lgaName}
                  onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                  className="h-28 w-full sm:w-36 shrink-0 rounded-2xl object-cover border border-white/10"
                />
              )}
              <div className="space-y-2.5 min-w-0">
                <div className="font-mono text-xs font-bold uppercase text-cyan-300">
                  📍 {data?.lga.name || lgaName} Local Government Area
                </div>
                <p className="font-sans text-sm leading-relaxed text-slate-100">
                  {data?.lga.summary || `Loading verified Local Government profile for ${lgaName}...`}
                </p>
                {data?.lga.url && (
                  <button
                    type="button"
                    onClick={() => openInApp(`${lgaName} LGA Profile`, "Verified LGA Encyclopedia", data.lga.url, data.lga.summary)}
                    className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3 py-1.5 font-mono text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
                  >
                    <FileText className="h-3.5 w-3.5" /> Read Full LGA Guide
                  </button>
                )}
              </div>
            </div>
          </div>
        </Tabs.Content>

        {/* TAB 2: Leadership & Official State Development (Portraits Carousel + Scrollable Updates) */}
        <Tabs.Content value="leadership" className="space-y-3 focus:outline-none">
          <div className="rounded-xl border border-cyan-500/25 bg-cyan-950/20 px-3.5 py-2.5 font-mono text-xs text-cyan-100 flex flex-wrap items-center justify-between gap-2">
            <span>
              Governor: <span className="font-bold text-white">{data?.facts.governor || stateName}</span> · Executive Council &amp; Portal
            </span>
            {data?.facts.officialUrl && (
              <button
                type="button"
                onClick={() => openInApp(`${stateName} State Official Portal`, `${stateName} Gov`, data.facts.officialUrl)}
                className="font-bold text-cyan-300 underline hover:text-cyan-200"
              >
                Open {stateName} Portal In-App
              </button>
            )}
          </div>

          {(encyclopedia?.govUnits?.length ?? 0) > 0 && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between font-mono text-[10px] text-emerald-300 font-bold uppercase">
                <span>👤 State Leadership &amp; Cabinet Portraits</span>
                <span className="np-swipe-cue text-cyan-300">Swipe ›</span>
              </div>
              <MotionScrollRail className="gap-2.5 pb-1">
                {(encyclopedia?.govUnits ?? []).map((u) => (
                  <motion.div
                    key={`portrait-${u.id}`}
                    whileHover={{ y: -3, scale: 1.02 }}
                    whileTap={{ scale: 0.97 }}
                    className="w-40 shrink-0 rounded-2xl border border-white/15 bg-black/45 p-2.5 space-y-2 hover:border-cyan-400/45 transition"
                  >
                    <div className="flex items-center gap-2">
                      {u.photoUrl && (
                        <img
                          src={u.photoUrl}
                          alt={u.head}
                          referrerPolicy="no-referrer"
                          className="h-11 w-11 shrink-0 rounded-xl object-cover border border-emerald-400/40 bg-slate-900 cursor-zoom-in"
                        />
                      )}
                      <div className="min-w-0">
                        <div className="font-mono text-[9px] font-bold uppercase text-emerald-300 truncate">
                          {u.role}
                        </div>
                        <div className="font-sans text-xs font-extrabold text-white leading-tight line-clamp-2">
                          {u.head}
                        </div>
                      </div>
                    </div>
                    <div className="font-sans text-[10px] text-slate-300 line-clamp-2">
                      {u.name}
                    </div>
                  </motion.div>
                ))}
              </MotionScrollRail>
            </div>
          )}

          <div className="max-h-72 overflow-y-auto pr-1 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(data?.leadershipUpdates ?? []).map((item, i) => (
              <button
                key={`${item.title}-${i}`}
                type="button"
                onClick={() => openInApp(item.title, item.source, item.link)}
                className="ios-squircle border border-white/10 bg-black/35 p-3.5 hover:border-cyan-400/40 transition text-left space-y-1.5"
              >
                <div className="font-sans text-sm font-semibold leading-snug text-white">{item.title}</div>
                <div className="flex items-center justify-between font-mono text-xs text-cyan-300">
                  <span>{item.source}</span>
                  <span>Read In-App →</span>
                </div>
              </button>
            ))}
          </div>
        </Tabs.Content>

        {/* TAB 3: Hidden Truths & Untold Heritage (Guaranteed Safe Images + In-App Reader) */}
        <Tabs.Content value="truths" className="space-y-2.5 focus:outline-none">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {(data?.hiddenTruths ?? []).map((gem) => (
              <button
                key={gem.title}
                type="button"
                onClick={() => openInApp(gem.title, "Verified Heritage Archive", gem.url, gem.summary)}
                className="ios-squircle border border-amber-500/20 bg-black/35 p-3.5 hover:border-amber-400/50 transition flex gap-3 items-start text-left"
              >
                {gem.imageUrl ? (
                  <img
                    src={gem.imageUrl}
                    alt={gem.title}
                    onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
                    className="h-16 w-16 shrink-0 rounded-xl object-cover border border-white/10 bg-slate-900"
                  />
                ) : (
                  <div className="h-16 w-16 shrink-0 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-center justify-center text-2xl">
                    💎
                  </div>
                )}
                <div className="min-w-0 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-sm font-bold leading-snug text-amber-200">{gem.title}</span>
                    <span className="shrink-0 font-mono text-xs text-slate-400">{(gem.distMeters / 1000).toFixed(1)}km</span>
                  </div>
                  <p className="font-sans text-xs sm:text-sm leading-relaxed text-slate-200">{gem.summary}</p>
                </div>
              </button>
            ))}
          </div>
        </Tabs.Content>

        {/* TAB 4: Hottest Spots + Playable State/LGA Videos */}
        <Tabs.Content value="hotspots" className="space-y-3 focus:outline-none">
          {activeVideo && (
            <div className="rounded-2xl border border-rose-400/40 bg-black overflow-hidden">
              <div className="flex items-center justify-between px-3.5 py-2 bg-slate-900/90 font-mono text-xs text-white">
                <span className="truncate">{activeVideo.title}</span>
                <button type="button" onClick={() => setActiveVideo(null)} className="text-slate-300 hover:text-white">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="aspect-video w-full">
                <iframe
                  src={`https://www.youtube.com/embed/${activeVideo.videoId}?autoplay=1`}
                  title={activeVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="h-full w-full"
                />
              </div>
            </div>
          )}

          {(data?.videos?.length ?? 0) > 0 && (
            <div className="space-y-2">
              <div className="inline-flex items-center gap-1.5 font-mono text-xs font-bold uppercase text-rose-300">
                <Video className="h-3.5 w-3.5" /> {stateName} &amp; {lgaName} Videos (Tap to Play)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {data!.videos.map((v) => (
                  <button
                    key={v.videoId}
                    type="button"
                    onClick={() => setActiveVideo(v)}
                    className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-2 text-left hover:border-rose-400/50 hover:bg-rose-500/10 transition"
                  >
                    <div className="relative h-14 w-24 shrink-0 overflow-hidden rounded-lg bg-black">
                      <img src={v.thumb} alt={v.title} className="h-full w-full object-cover" />
                      <span className="absolute inset-0 flex items-center justify-center bg-black/35">
                        <Play className="h-4 w-4 fill-white text-white" />
                      </span>
                    </div>
                    <span className="font-sans text-xs sm:text-sm font-medium text-slate-100 line-clamp-2">{v.title}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

        </Tabs.Content>

        {/* TAB 5: Festivals, Palaces & Rural Gatherings */}
        <Tabs.Content value="festivals" className="space-y-3 focus:outline-none">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {(festData?.festivals ?? []).map((f, idx) => (
              <div key={`${f.name}-${idx}`} className="ios-squircle border border-rose-500/25 bg-black/40 p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="rounded-md bg-rose-500/15 px-2 py-0.5 font-mono text-[10px] font-bold uppercase text-rose-300">
                    {f.kind}
                  </span>
                  <span className="font-mono text-xs text-amber-300 font-semibold">{f.season}</span>
                </div>
                <div className="font-sans text-sm font-extrabold text-white">{f.name}</div>
                <div className="font-mono text-xs text-cyan-300">📍 {f.location}</div>
                <p className="font-sans text-xs sm:text-sm leading-relaxed text-slate-200">{f.summary}</p>
              </div>
            ))}
          </div>

          {(festData?.ruralCivicChannels?.length ?? 0) > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {festData!.ruralCivicChannels.map((c, i) => (
                <div key={i} className="rounded-xl border border-amber-500/20 bg-amber-950/15 p-3 space-y-0.5">
                  <div className="font-mono text-xs font-bold text-amber-300">🏛️ {c.title}</div>
                  <div className="font-sans text-xs text-slate-200">{c.note}</div>
                </div>
              ))}
            </div>
          )}

          {(festData?.liveUpdates?.length ?? 0) > 0 && (
            <div className="space-y-1.5">
              <div className="font-mono text-xs font-bold uppercase text-rose-300">
                Live {stateName} Festival &amp; Community Bulletins
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {festData!.liveUpdates.map((u, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => openInApp(u.title, u.source, u.link)}
                    className="rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-left font-sans text-xs sm:text-sm text-slate-100 hover:border-rose-400/40"
                  >
                    🎭 {u.title} <span className="font-mono text-[10px] text-rose-300">({u.source})</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </Tabs.Content>

        {/* TAB 6: State Government Units, Ministries & Commissioners */}
        <Tabs.Content value="govUnits" className="space-y-3 focus:outline-none">
          <div className="max-h-[420px] overflow-y-auto pr-1 grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {(encyclopedia?.govUnits ?? []).map((u) => (
              <div
                key={u.id}
                className="ios-squircle border border-emerald-500/25 bg-black/35 p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold uppercase text-emerald-300">
                        {u.role}
                      </span>
                      {u.verified && (
                        <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      )}
                    </div>
                    <h4 className="font-sans text-sm font-extrabold text-white mt-0.5">
                      {u.name}
                    </h4>
                  </div>
                  <a
                    href={u.portalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 font-mono text-[10px] text-cyan-200 hover:bg-white/10"
                  >
                    Portal <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>
                <div className="flex items-center gap-2.5 rounded-lg border border-white/10 bg-slate-900/70 px-2.5 py-1.5 text-xs">
                  {u.photoUrl && (
                    <img
                      src={u.photoUrl}
                      alt={u.head}
                      className="h-10 w-10 shrink-0 rounded-lg object-cover border border-emerald-400/35 bg-slate-950"
                    />
                  )}
                  <div className="min-w-0">
                    <span className="font-mono text-[10px] text-slate-400">HEAD / COMMISSIONER: </span>
                    <span className="font-bold text-cyan-200">{u.head}</span>
                    <div className="font-mono text-[10px] text-slate-400 mt-0.5 truncate">📍 {u.office}</div>
                  </div>
                </div>
                <p className="font-sans text-xs leading-relaxed text-slate-300">{u.summary}</p>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-emerald-400/30 bg-emerald-950/25 p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="font-mono text-[11px] font-bold text-emerald-300">
                🏛️ Official Ministry or Agency Desk?
              </div>
              <p className="font-sans text-xs text-slate-300">
                Claim &amp; verify your {stateName} government unit profile to publish official contacts, tenders &amp; citizen updates.
              </p>
            </div>
            <a
              href={`https://wa.me/2347061114753?text=${encodeURIComponent(`Hello Naija Pulse OS, we want to claim/update an official Government Unit profile in ${stateName} State.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 rounded-xl bg-emerald-400 px-3 py-1.5 font-mono text-[10px] font-bold text-slate-950 hover:bg-emerald-300 transition"
            >
              Claim / Update Profile ↗
            </a>
          </div>
        </Tabs.Content>

        {/* TAB 7: Major Companies & Employers in the State */}
        <Tabs.Content value="companies" className="space-y-3 focus:outline-none">
          <div className="max-h-[420px] overflow-y-auto pr-1 grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {(encyclopedia?.companies ?? []).map((c) => (
              <div
                key={c.id}
                className="ios-squircle border border-amber-500/25 bg-black/35 p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[10px] font-bold uppercase text-amber-300">
                        {c.sector}
                      </span>
                      {c.verified && (
                        <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                      )}
                    </div>
                    <h4 className="font-sans text-sm font-extrabold text-white mt-0.5">
                      {c.name}
                    </h4>
                  </div>
                  {c.website && (
                    <a
                      href={c.website}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 font-mono text-[10px] text-amber-200 hover:bg-white/10"
                    >
                      Site <ExternalLink className="h-2.5 w-2.5" />
                    </a>
                  )}
                </div>
                <div className="font-mono text-[10px] text-slate-400">📍 {c.hq}</div>
                <p className="font-sans text-xs leading-relaxed text-slate-300">{c.description}</p>
              </div>
            ))}
          </div>
          <div className="rounded-2xl border border-amber-400/35 bg-amber-950/20 p-3 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0 flex-1">
              <div className="font-mono text-[11px] font-bold text-amber-300">
                🏢 Own or Manage a Company in {stateName}?
              </div>
              <p className="font-sans text-xs text-slate-300">
                Upgrade your City Encyclopedia listing with verified photos, branches, hiring links &amp; featured placement.
              </p>
            </div>
            <a
              href={`https://wa.me/2347061114753?text=${encodeURIComponent(`Hello Naija Pulse OS, I want to claim and upgrade our Company Encyclopedia profile in ${stateName} State.`)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="shrink-0 rounded-xl bg-amber-400 px-3 py-1.5 font-mono text-[10px] font-bold text-slate-950 hover:bg-amber-300 transition"
            >
              Upgrade Company Profile ↗
            </a>
          </div>
        </Tabs.Content>
      </Tabs.Root>
      )}

      {/* Daily AI "State Pride & Hidden Gem" Viral WhatsApp Digest */}
      {data && (() => {
        const heritage = lookupStateHeritage(stateName);
        const hiddenGem =
          data.hiddenTruths[0]?.title ||
          heritage?.heritageLandmarks[0] ||
          data.facts.capital;
        const hotSpot =
          data.hottestSpots[0]?.name ||
          heritage?.heritageLandmarks[1] ||
          heritage?.signatureDishes[0] ||
          townName;
        const digestText = [
          `*${stateName.toUpperCase()} STATE TODAY (${new Date().toLocaleDateString("en-NG")})*`,
          `Capital: ${data.facts.capital} | Governor: ${data.facts.governor}`,
          `Area / LGA: ${lgaName}`,
          `Featured Gem: ${hiddenGem}`,
          `Top Spot: ${hotSpot}`,
          heritage ? `Famous For: ${heritage.richIn.crafts[0]} & ${heritage.signatureDishes[0]}` : "",
          `Live updates on Naija Pulse OS`,
        ]
          .filter(Boolean)
          .join("\n");
        return (
          <div className="ios-squircle border border-emerald-500/25 bg-emerald-950/20 px-3.5 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="font-mono text-xs font-bold uppercase text-emerald-300">
                📲 Today&apos;s {stateName} Viral Status Digest
              </div>
              <p className="font-sans text-xs sm:text-sm leading-snug text-slate-100 break-words">
                Gov. {data.facts.governor} · {hiddenGem} · {hotSpot}
              </p>
            </div>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(digestText)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full sm:w-auto text-center shrink-0 rounded-xl border border-emerald-400/45 bg-emerald-500/20 px-3.5 py-2 font-mono text-xs font-bold text-emerald-100 hover:bg-emerald-500/30 transition"
            >
              Share WhatsApp Digest ↗
            </a>
          </div>
        );
      })()}
    </motion.section>
  );
}
