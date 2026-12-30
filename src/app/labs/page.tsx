"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft, Cpu, Gamepad2, Radio, Sparkles, Users } from "lucide-react";
import { useGeo, useSwarm } from "@/contexts";
import { ProvidersWrapper } from "@/contexts/ProvidersWrapper";
import { useBinanceStream } from "@/hooks/useBinanceStream";
import { TownGistAndGlowHub } from "@/components/TownGistAndGlowHub";
import { PresencePulse } from "@/components/PresencePulse";
import { DeviceIntelAndDailyHub } from "@/components/DeviceIntelAndDailyHub";
import { useState } from "react";
import { InAppReaderModal, ReaderTarget } from "@/components/InAppReaderModal";

const Skeleton = () => (
  <div className="bento-card h-44 w-full animate-pulse rounded-2xl border border-white/10 bg-white/5" />
);

const XpAndGamesArena = dynamic(
  () => import("@/components/XpAndGamesArena").then((m) => m.XpAndGamesArena),
  { ssr: false, loading: Skeleton }
);
const SwarmTopologyFlow = dynamic(
  () => import("@/components/SwarmTopologyFlow").then((m) => m.SwarmTopologyFlow),
  { ssr: false, loading: Skeleton }
);
const ActivityHeatmap = dynamic(
  () => import("@/components/TelemetryCharts").then((m) => m.ActivityHeatmap),
  { ssr: false, loading: Skeleton }
);
const MomentumSparkChart = dynamic(
  () => import("@/components/TelemetryCharts").then((m) => m.MomentumSparkChart),
  { ssr: false, loading: Skeleton }
);
const SwarmHealthRings = dynamic(
  () => import("@/components/TelemetryCharts").then((m) => m.SwarmHealthRings),
  { ssr: false, loading: Skeleton }
);
const ViralIntelligenceHub = dynamic(
  () => import("@/components/ViralIntelligenceHub").then((m) => m.ViralIntelligenceHub),
  { ssr: false, loading: Skeleton }
);
const DeepResearchSwarm = dynamic(
  () => import("@/components/DeepResearchSwarm").then((m) => m.DeepResearchSwarm),
  { ssr: false, loading: Skeleton }
);

export default function LabsStudioPage() {
  return (
    <ProvidersWrapper>
      <LabsStudioInner />
    </ProvidersWrapper>
  );
}

function LabsStudioInner() {
  const { geoLabel, locationIntel } = useGeo();
  const { snapshot, activeAgent, activeEdgeId, eventCount, heatmap } = useSwarm();
  const { history, status: wssStatus } = useBinanceStream();
  const [readerTarget, setReaderTarget] = useState<ReaderTarget | null>(null);

  return (
    <div className="bg-telemetry-grid min-h-screen px-3 py-4 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-slate-950/85 p-4 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/15 px-3 py-1.5 font-mono text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Core 7 OS
            </Link>
            <div>
              <h1 className="flex items-center gap-2 font-sans text-base font-bold text-white">
                <Sparkles className="h-4 w-4 text-fuchsia-400" />
                Naija Pulse · Labs &amp; Extra Studio
              </h1>
              <p className="font-mono text-[10px] text-slate-400">
                XP Arcade · Leaderboards · Swarm Telemetry · Device Intel · Fit Check &amp; Clip Studio · Online Scouts
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/partners"
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 font-mono text-xs font-bold text-emerald-200 hover:bg-emerald-500/30 transition"
            >
              🏛️ Grants &amp; Partners Portal
            </Link>
            <span className="rounded-full border border-fuchsia-400/35 bg-fuchsia-500/15 px-3 py-1 font-mono text-[10px] font-bold text-fuchsia-200">
              SECONDARY LABS MODULE
            </span>
          </div>
        </header>

        {/* 1. XP Arcade & Leaderboards */}
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-amber-300">
            <Gamepad2 className="h-4 w-4" /> XP Arcade, Motion Games &amp; Leaderboards
          </h2>
          <XpAndGamesArena />
        </section>

        {/* 2. Fit Check, Glow Studio & Social Clip Downloader */}
        <section className="space-y-2">
          <h2 className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-pink-300">
            <Radio className="h-4 w-4" /> Fit Check, Glow Studio &amp; Social Clip Tools
          </h2>
          <TownGistAndGlowHub onOpenReader={setReaderTarget} />
          <ViralIntelligenceHub onOpenReader={setReaderTarget} />
        </section>

        {/* 3. Online Scouts & Device Intelligence */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-6">
            <h2 className="mb-2 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-cyan-300">
              <Users className="h-4 w-4" /> Online Scouts &amp; Device Feeds
            </h2>
            <PresencePulse />
          </div>
          <div className="min-w-0 lg:col-span-6">
            <h2 className="mb-2 flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-emerald-300">
              <Cpu className="h-4 w-4" /> Device Intelligence &amp; Deep Research
            </h2>
            <div className="space-y-4">
              <DeviceIntelAndDailyHub
                locationLabel={geoLabel}
                hasLocation={Boolean(locationIntel)}
                intel={locationIntel}
              />
              <DeepResearchSwarm
                lang="EN"
                defaultCity={locationIntel?.town || locationIntel?.city || "Lagos"}
                onOpenReader={setReaderTarget}
              />
            </div>
          </div>
        </section>

        {/* 4. Swarm Telemetry & Agent Mesh */}
        <section className="space-y-4">
          <h2 className="flex items-center gap-2 font-mono text-xs font-bold uppercase tracking-wider text-violet-300">
            <Cpu className="h-4 w-4" /> Swarm Topology &amp; Agent Mesh Telemetry
          </h2>
          <SwarmTopologyFlow
            activeAgent={activeAgent}
            activeEdgeId={activeEdgeId}
            eventCount={eventCount}
          />
          <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
            <MomentumSparkChart history={history} wssStatus={wssStatus} />
            <SwarmHealthRings
              feedStatuses={
                snapshot?.feedStatuses ?? {
                  fx: "LIVE",
                  weather: "LIVE",
                  airspace: "LIVE",
                  news: "LIVE",
                  hustles: "LIVE",
                }
              }
              eventCount={eventCount}
            />
            <ActivityHeatmap heatmap={heatmap} />
          </div>
        </section>
      </div>

      <InAppReaderModal target={readerTarget} onClose={() => setReaderTarget(null)} />
    </div>
  );
}
