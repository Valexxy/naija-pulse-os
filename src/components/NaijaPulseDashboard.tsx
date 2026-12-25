"use client";

import {
  Activity,
  Bell,
  BellOff,
  Crosshair,
  Globe2,
  Languages,
  LogIn,
  MapPin,
  Radio,
  Sparkles,
  Wrench,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import "@/styles/emoji-animations.css";
import { useBinanceStream } from "@/hooks/useBinanceStream";
import { usePushNotification } from "@/hooks/usePushNotification";
import {
  CityTelemetry,
  FlightState,
  OpsLens,
  PulseSnapshot,
} from "@/lib/types";
import { AuthModal } from "./AuthModal";
import { AreaChampionsTicker } from "./AreaChampionsTicker";
import { GenZQuickDock } from "./GenZQuickDock";
import { PwaInstallBanner } from "./PwaInstallBanner";
import { CommodityPriceTracker } from "./CommodityPriceTracker";
import { ProverbRefresh } from "./ProverbRefresh";
import { EmergencyNumbersTopBar } from "./EmergencyNumbersTopBar";
import { ShareCardButton } from "./SocialShareCard";
import { Footer } from "./Footer";
import { CommandPalette } from "./CommandPalette";
import { AgenticPaGreetingAndPlanner } from "./AgenticPaGreetingAndPlanner";
import confetti from "canvas-confetti";
import { DailyFacts } from "./DailyFacts";
import { EmergencyAndMemoryHub } from "./EmergencyAndMemoryHub";
import { GroundTruthBoard } from "./GroundTruthBoard";
import { XpAndGamesArena } from "./XpAndGamesArena";
import { SectionRoadmap } from "./SectionRoadmap";
import { TownGistAndGlowHub } from "./TownGistAndGlowHub";
import { NearestServiceCentres } from "./NearestServiceCentres";
import { PresencePulse } from "./PresencePulse";
import { ProminentPlaces } from "./ProminentPlaces";
import { GlobeStage } from "./GlobeStage";
import { InAppReaderModal, ReaderTarget } from "./InAppReaderModal";
import { LocalFirstIntelCard } from "./LocalFirstIntelCard";
import { NodeInspectorDrawer } from "./NodeInspectorDrawer";
import { NotificationCenterModal } from "./NotificationCenterModal";
import { PhoneGpsBeamModal } from "./PhoneGpsBeamModal";
import { RemoteAndOpportunitiesHub } from "./RemoteAndOpportunitiesHub";
import { SmartToolsModal } from "./SmartToolsModal";
import { ViralIntelligenceHub } from "./ViralIntelligenceHub";
import { NewsWatchRadar } from "./NewsWatchRadar";
import { SwarmToastStack } from "./SwarmToastStack";
import { SwarmTopologyFlow } from "./SwarmTopologyFlow";
import { ActivityHeatmap, MomentumSparkChart, SwarmHealthRings } from "./TelemetryCharts";
import { GenZMusicSection } from "./GenZMusicSection";
import { GenZVideoSection } from "./GenZVideoSection";
import { GenZEntertainmentHub } from "./GenZEntertainmentHub";
import { GenZSportsSection } from "./GenZSportsSection";
import { DeviceIntelAndDailyHub } from "./DeviceIntelAndDailyHub";
import {
  useAuth,
  useGeo,
  useSwarm,
  useMedia,
  useNotifications,
  useUI,
} from "@/contexts";

export function NaijaPulseDashboard({
  initialSnapshot,
}: {
  initialSnapshot: PulseSnapshot;
}) {
  const { user: headerUser, setUser: setHeaderUser } = useAuth();
  const {
    geoLabel,
    geoLoading,
    locationIntel,
    intelLoading,
    intelSourceLabel,
    activeCityId,
    setActiveCityId,
    requestDeviceLocation,
    fetchLocationIntel,
  } = useGeo();
  const { mediaData } = useMedia();
  const {
    toasts,
    pushToast,
    dismissToast,
    notifItems,
    alertsEnabled,
    setAlertsEnabled,
    soundEnabled,
    setSoundEnabled,
    markAllRead,
    clearAll,
  } = useNotifications();
  const { isSubscribed, subscribe: subscribePush } = usePushNotification({
    userLat: locationIntel?.lat,
    userLng: locationIntel?.lng,
    radiusKm: 50,
  });

  const handleNotifyMe = async () => {
    setAlertsEnabled(true);
    let sub: unknown = null;
    try {
      sub = await Promise.race([
        subscribePush(),
        new Promise<null>((resolve) => setTimeout(() => resolve(null), 3000)),
      ]);
    } catch {
      sub = null;
    }

    // Fallback: standard browser Notification API for browsers without PushManager
    if (!sub && typeof window !== "undefined" && "Notification" in window) {
      try {
        if (Notification.permission === "default") {
          await Notification.requestPermission();
        }
        if (Notification.permission === "granted") {
          const title = "⚡ Naija Pulse OS Live";
          const body = `Alerts armed for ${locationIntel?.town || locationIntel?.city || "your area"}!`;
          if ("serviceWorker" in navigator) {
            const reg = await navigator.serviceWorker.ready.catch(() => null);
            if (reg?.showNotification) {
              await reg.showNotification(title, { body, icon: "/icon-192.png", badge: "/icon-192.png" });
            } else {
              new Notification(title, { body });
            }
          } else {
            new Notification(title, { body });
          }
        }
      } catch {
        // ignore in restricted webviews
      }
    }

    try {
      confetti({ particleCount: 40, spread: 65, origin: { y: 0.2 } });
    } catch {}
    pushToast(
      sub ? "⚡ LIVE WEB PUSH ARMED!" : "🔔 ALERTS ARMED",
      sub
        ? `Real-time push alerts active for ${locationIntel?.town || locationIntel?.city || "your area"}!`
        : `In-app & browser alerts active for ${locationIntel?.town || locationIntel?.city || "your area"}!`,
      "emerald"
    );
    if (sub && locationIntel?.lat != null && locationIntel?.lng != null) {
      void fetch("/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "⚡ Naija Pulse OS Live",
          body: `Alerts armed for ${locationIntel.town || locationIntel.city || "Nigeria"}!`,
          newsLat: locationIntel.lat,
          newsLng: locationIntel.lng,
          url: "/",
        }),
      }).catch(() => {});
    }
  };
  const {
    lang,
    setLang,
    dataSaver,
    deviceInfo,
    feedRotate,
  } = useUI();

  const {
    activeAgent,
    activeEdgeId,
    watchers,
    sseConnected,
    eventCount,
    lens,
    snapshot,
  } = useSwarm();

  const liveSnap = snapshot ?? initialSnapshot;

  const [selectedCity, setSelectedCity] = useState<CityTelemetry | null>(null);
  const [selectedFlight, setSelectedFlight] = useState<FlightState | null>(null);
  const [readerTarget, setReaderTarget] = useState<ReaderTarget | null>(null);
  const [beamOpen, setBeamOpen] = useState<boolean>(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [authOpen, setAuthOpen] = useState(false);
  const [lagosClock, setLagosClock] = useState("--:--:--");

  const { tickers, history, status: wssStatus } = useBinanceStream();

  const activeCity = useMemo(
    () =>
      liveSnap.cities.find((c) => c.id === activeCityId) ??
      liveSnap.cities[0],
    [liveSnap.cities, activeCityId]
  );

  const filteredNews = useMemo(() => {
    const base =
      lens === "ALL"
        ? liveSnap.news
        : liveSnap.news.filter((n) => n.category === lens);
    const list = base.length > 0 ? base : liveSnap.news;
    if (list.length <= 1) return list;
    const offset = feedRotate % list.length;
    return [...list.slice(offset), ...list.slice(0, offset)];
  }, [liveSnap.news, lens, feedRotate]);

  const rotatedSocial = useMemo(() => {
    const list = liveSnap.socialTrends;
    if (list.length <= 1) return list;
    const offset = feedRotate % list.length;
    return [...list.slice(offset), ...list.slice(0, offset)];
  }, [liveSnap.socialTrends, feedRotate]);

  useEffect(() => {
    const updateClock = () => {
      setLagosClock(
        new Date().toLocaleTimeString("en-NG", {
          timeZone: "Africa/Lagos",
          hour12: false,
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        })
      );
    };
    updateClock();
    const id = setInterval(updateClock, 1000);
    return () => clearInterval(id);
  }, []);

  const [gpsScanning, setGpsScanning] = useState(false);

  const atmosphere = useMemo(() => {
    const hour = parseInt(lagosClock.slice(0, 2) || "12", 10);
    const temp = locationIntel?.weather?.temperatureC ?? null;
    const aqi = locationIntel?.airQuality?.usAqi ?? null;
    const peakRain = Math.max(
      0,
      ...(locationIntel?.weather?.rainRadar ?? []).map((r) => r.prob ?? 0)
    );

    if (peakRain >= 55) {
      return {
        label: `STORM RADAR · ${peakRain}% RAIN`,
        bg: "bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.16),_transparent_60%),linear-gradient(to_bottom,_#020617,_#081326)]",
        pillCls: "border-sky-400/50 bg-sky-500/15 text-sky-200",
      };
    }
    if (aqi !== null && aqi > 150) {
      return {
        label: `HARMATTAN HAZE · AQI ${aqi}`,
        bg: "bg-[radial-gradient(ellipse_at_top,_rgba(245,158,11,0.14),_transparent_60%),linear-gradient(to_bottom,_#090705,_#0f0b08)]",
        pillCls: "border-amber-400/50 bg-amber-500/15 text-amber-200",
      };
    }
    if (hour >= 5 && hour < 12) {
      return {
        label: `DAWN / SOLAR RISE${temp !== null ? ` · ${temp}°C` : ""}`,
        bg: "bg-[radial-gradient(ellipse_at_top,_rgba(16,185,129,0.14),_transparent_60%),linear-gradient(to_bottom,_#020617,_#041318)]",
        pillCls: "border-emerald-400/50 bg-emerald-500/15 text-emerald-200",
      };
    }
    if (hour >= 12 && hour < 17) {
      return {
        label: temp !== null && temp >= 34 ? `HIGH HEAT OPS · ${temp}°C` : `DAYLIGHT OPS${temp !== null ? ` · ${temp}°C` : ""}`,
        bg: "bg-[radial-gradient(ellipse_at_top,_rgba(34,211,238,0.14),_transparent_60%),linear-gradient(to_bottom,_#020617,_#071420)]",
        pillCls: "border-cyan-400/50 bg-cyan-500/15 text-cyan-200",
      };
    }
    if (hour >= 17 && hour < 20) {
      return {
        label: `GOLDEN HOUR DUSK${temp !== null ? ` · ${temp}°C` : ""}`,
        bg: "bg-[radial-gradient(ellipse_at_top,_rgba(168,85,247,0.16),_transparent_60%),linear-gradient(to_bottom,_#070412,_#0b0718)]",
        pillCls: "border-fuchsia-400/50 bg-fuchsia-500/15 text-fuchsia-200",
      };
    }
    return {
      label: `NIGHT STEALTH OPS${temp !== null ? ` · ${temp}°C` : ""}`,
      bg: "bg-[radial-gradient(ellipse_at_top,_rgba(99,102,241,0.14),_transparent_60%),linear-gradient(to_bottom,_#02040a,_#050711)]",
      pillCls: "border-indigo-400/50 bg-indigo-500/15 text-indigo-200",
    };
  }, [lagosClock, locationIntel]);

  const handleDetectGps = () => {
    setGpsScanning(true);
    requestDeviceLocation(() => {
      setGpsScanning(false);
    }, true);
    setTimeout(() => setGpsScanning(false), 3500);
  };

  return (
    <div className={`min-h-screen w-full overflow-x-hidden px-3 py-3 sm:px-5 sm:py-4 transition-colors duration-700 ${atmosphere.bg}`}>
      {/* Header */}
      <header className="sticky top-0 z-30 mb-4 rounded-2xl border border-white/10 bg-slate-950/65 px-4 py-3 backdrop-blur-xl shadow-[0_8px_32px_rgba(0,0,0,0.45)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
              <Radio className="h-5 w-5 animate-pulse" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-mono text-sm font-extrabold tracking-wider text-white uppercase">
                  NAIJA PULSE OS
                </span>
                <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
                  {sseConnected ? "LIVE" : "SYNC"}
                </span>
                <span className={`hidden md:inline-flex rounded-full border px-2 py-0.5 font-mono text-[9px] font-bold ${atmosphere.pillCls}`}>
                  {atmosphere.label}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400">
                <span>WAT {lagosClock}</span>
                <span>·</span>
                <span>{watchers} online</span>
              </div>
            </div>
          </div>

          <nav
            aria-label="Primary Section Navigation"
            className="order-3 flex w-full items-center gap-2 overflow-x-auto border-t border-white/10 pt-2 font-mono text-[10px] font-bold uppercase text-slate-300 scrollbar-none xl:order-none xl:w-auto xl:border-0 xl:pt-0 xl:gap-3"
          >
            <a href="#sec-pa" className="shrink-0 rounded-lg bg-white/5 px-2 py-1 hover:text-cyan-300 transition">{lang === "PIDGIN" ? "AI PA" : "AI PA"}</a>
            <a href="#sec-globe" className="shrink-0 rounded-lg bg-white/5 px-2 py-1 hover:text-emerald-300 transition">{lang === "PIDGIN" ? "3D Map" : "3D Map"}</a>
            <a href="#sec-media" className="shrink-0 rounded-lg bg-white/5 px-2 py-1 hover:text-pink-300 transition">{lang === "PIDGIN" ? "Gbedu" : "Music/TV"}</a>
            <a href="#sec-gists" className="shrink-0 rounded-lg bg-pink-500/15 px-2 py-1 text-pink-200 hover:bg-pink-500/30 transition">Gists &amp; Glow</a>
            <a href="#sec-arena" className="shrink-0 rounded-lg bg-white/5 px-2 py-1 hover:text-amber-300 transition">Arcade</a>
            <a href="#sec-news" className="shrink-0 rounded-lg bg-white/5 px-2 py-1 hover:text-fuchsia-300 transition">{lang === "PIDGIN" ? "Scouts" : "Online & News"}</a>
            <a href="#sec-market-places" className="shrink-0 rounded-lg bg-white/5 px-2 py-1 hover:text-emerald-300 transition">Market</a>
            <a href="#sec-local" className="shrink-0 rounded-lg bg-white/5 px-2 py-1 hover:text-cyan-300 transition">{lang === "PIDGIN" ? "Area" : "Area Intel"}</a>
            <a href="#sec-sos" className="shrink-0 rounded-lg bg-rose-500/15 px-2 py-1 text-rose-200 hover:bg-rose-500/30 transition">24/7 SOS</a>
          </nav>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={handleDetectGps}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 font-mono text-[10px] font-bold transition ${
                gpsScanning || geoLoading
                  ? "border-cyan-400/70 bg-cyan-500/25 text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.45)] animate-pulse"
                  : "border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
              }`}
              title="Scan & Lock Live GPS Location"
            >
              <Crosshair className={`h-3.5 w-3.5 ${gpsScanning || geoLoading ? "animate-spin text-cyan-300" : "animate-pulse text-emerald-400"}`} />
              <span>{gpsScanning || geoLoading ? "SCANNING" : "GPS"}</span>
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === "EN" ? "PIDGIN" : "EN")}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[10px] font-bold text-slate-200 hover:border-amber-400/50 transition"
              title="Switch English / Naija Pidgin"
            >
              <Languages className="h-3.5 w-3.5 text-amber-400" />
              <span>{lang}</span>
            </button>

            <button
              type="button"
              onClick={() => void handleNotifyMe()}
              className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 font-mono text-[10px] font-bold transition ${
                isSubscribed
                  ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.35)]"
                  : "border-fuchsia-400/60 bg-gradient-to-r from-fuchsia-500/25 to-cyan-500/25 text-fuchsia-200 hover:scale-105 animate-pulse"
              }`}
              title="Enable real-time Web Push & pop-up alerts"
            >
              <Bell className="h-3.5 w-3.5" />
              <span>{isSubscribed ? "PUSH ON" : "ALERTS"}</span>
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[10px] font-bold text-slate-200 hover:border-cyan-400/50 transition"
              aria-label="Alert Inbox"
              title="View Alert Feed"
            >
              {alertsEnabled ? <Activity className="h-3.5 w-3.5 text-cyan-300" /> : <BellOff className="h-3.5 w-3.5" />}
              <span>FEED</span>
              {notifItems.length > 0 && (
                <span className="ml-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 text-[9px] font-bold text-white">
                  {notifItems.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setToolsOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[10px] font-bold text-slate-200 hover:border-emerald-400/50 transition"
              aria-label="Smart Tools"
              title="Open AI & Utility Tools"
            >
              <Wrench className="h-3.5 w-3.5 text-emerald-300" />
              <span>TOOLS</span>
            </button>

            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[10px] font-bold text-slate-200 hover:border-violet-400/50 transition"
            >
              <LogIn className="h-3.5 w-3.5 text-violet-300" />
              <span>{headerUser ? headerUser.username : "Sign In"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-7xl min-w-0 space-y-6">
        <PwaInstallBanner />
        <AreaChampionsTicker />

        {/* 1. AGENTIC AI PA DIGITAL TWIN + SMART DAY PLANNER */}
        <section id="sec-pa" className="min-w-0">
          <AgenticPaGreetingAndPlanner
            lagosClock={lagosClock}
            lang={lang}
            usdNgn={liveSnap.fx.usdNgn}
            flightsCount={liveSnap.flights.length}
            newsCount={filteredNews.length}
            cityFallback={{ ...activeCity, name: locationIntel?.town || "Detecting..." }}
          />
        </section>

        {/* 1B. INTERACTIVE SYSTEM ROADMAP */}
        <SectionRoadmap lang={lang} />

        {/* 2. REAL-TIME 3D MAP, TRAFFIC & OPEN-SOURCE SWARM MESH */}
        <section id="sec-globe" data-section="map" className="space-y-3.5 min-w-0">
          <GlobeStage
            cities={liveSnap.cities}
            flights={liveSnap.flights}
            arcs={liveSnap.arcs}
            airspaceSource={liveSnap.airspaceSource}
            lens={lens}
            lang={lang}
            activeCityId={activeCityId}
            touchedPoint={locationIntel ? { lat: locationIntel.lat, lng: locationIntel.lng } : null}
            onTouchLocation={(pLat, pLng) => void fetchLocationIntel({ lat: pLat, lng: pLng }, "GLOBE PINPOINT", true)}
            onSelectCity={(c) => {
              setActiveCityId(c.id);
              setSelectedCity(c);
            }}
            onSelectFlight={setSelectedFlight}
          />
          <div id="sec-swarm" className="space-y-4">
            <SwarmTopologyFlow
              activeAgent={activeAgent}
              activeEdgeId={activeEdgeId}
              eventCount={eventCount}
            />
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-3">
              <MomentumSparkChart history={history} wssStatus={wssStatus} />
              <SwarmHealthRings feedStatuses={liveSnap.feedStatuses} eventCount={eventCount} />
              <ActivityHeatmap heatmap={liveSnap.heatmap} />
            </div>
          </div>
        </section>

        {/* 3. CULTURE, MUSIC, LIVE TV, MOVIES & SPORTS (GEN-Z PRIORITY) */}
        <div className="flex items-center gap-2 pt-1">
          <span className="text-base leading-none">🎵</span>
          <h2 className="font-mono text-[11px] font-extrabold uppercase tracking-[0.25em] text-pink-300">
            {lang === "PIDGIN" ? "Gbedu & Vibe" : "Culture & Vibe"}
          </h2>
          <div className="h-px flex-1 bg-gradient-to-r from-pink-400/40 to-transparent" />
          <span className="text-[8px] text-slate-500">
            {lang === "PIDGIN" ? "radio · TV · film · ball" : "radio · TV · movies · sports"}
          </span>
        </div>
        <section id="sec-media" data-section="media-hub" className="space-y-4 min-w-0">
          <TownGistAndGlowHub onOpenReader={setReaderTarget} />
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-6">
              <GenZMusicSection
                radioStations={mediaData?.radioStations ?? []}
                topSongs={mediaData?.topSongs ?? []}
                activeState={locationIntel?.state || "Lagos"}
                activeTown={locationIntel?.town || locationIntel?.city || "Lagos"}
                onOpenReader={setReaderTarget}
              />
            </div>
            <div className="min-w-0 lg:col-span-6">
              <GenZVideoSection
                tvChannels={mediaData?.tvChannels ?? []}
                nollywoodFeed={mediaData?.everyday?.entertainment ?? []}
                activeState={locationIntel?.state || "Lagos"}
                activeTown={locationIntel?.town || locationIntel?.city || "Lagos"}
                onOpenReader={setReaderTarget}
              />
            </div>
          </div>
          <GenZEntertainmentHub onOpenReader={setReaderTarget} />
          <GenZSportsSection onOpenReader={setReaderTarget} />
        </section>

        {/* 4. UNIFIED XP ARENA, MISSIONS, GAMES & LEADERBOARD */}
        <section id="sec-arena" data-section="xp-arena" className="min-w-0">
          <XpAndGamesArena />
        </section>

        {/* 5. ONLINE SCOUTS, DEVICE FEEDS, NEWS & GROUND TRUTH */}
        <section id="sec-news" className="space-y-3.5 min-w-0">
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-6">
              <PresencePulse />
            </div>
            <div className="min-w-0 lg:col-span-6">
              <GroundTruthBoard />
            </div>
          </div>
          <NewsWatchRadar
            news={filteredNews}
            social={rotatedSocial}
            onOpenReader={setReaderTarget}
          />
        </section>

        {/* 6. MONEY, MARKET, PROMINENT PLACES & LOCAL AREA INTEL */}
        <div className="flex items-center gap-2 pt-1">
          <span className="text-base leading-none">💸</span>
          <h2 className="font-mono text-[11px] font-extrabold uppercase tracking-[0.25em] text-emerald-300">
            {lang === "PIDGIN" ? "Aza & Market" : "Money & Market"}
          </h2>
          <div className="h-px flex-1 bg-gradient-to-r from-emerald-400/40 to-transparent" />
          <span className="text-[8px] text-slate-500">
            {lang === "PIDGIN" ? "market price · legit business" : "prices · verified businesses"}
          </span>
        </div>
        <section id="sec-market-places" className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-5">
            <CommodityPriceTracker
              initialLocation={
                locationIntel?.lat != null && locationIntel?.lng != null
                  ? { lat: locationIntel.lat, lng: locationIntel.lng }
                  : undefined
              }
              initialState={locationIntel?.state}
              initialTown={locationIntel?.town || locationIntel?.city}
              locationLabel={
                locationIntel
                  ? `${locationIntel.town || locationIntel.city}, ${locationIntel.state}`
                  : undefined
              }
              onPriceSelected={() => {}}
            />
          </div>
          <div className="min-w-0 lg:col-span-7">
            <NearestServiceCentres radiusKm={50} />
          </div>
        </section>

        <section className="grid grid-cols-1 gap-3.5">
          <ProminentPlaces />
        </section>

        <section id="sec-local" className="min-w-0">
          <LocalFirstIntelCard
            intel={locationIntel}
            loading={intelLoading}
            sourceLabel={intelSourceLabel}
            lang={lang}
            onGpsDetect={handleDetectGps}
            onSearchPlace={(q) => void fetchLocationIntel({ q }, `SEARCH: ${q.toUpperCase()}`, true)}
            onSelectState={(st) => void fetchLocationIntel({ state: st }, `STATE: ${st.toUpperCase()}`, true)}
            onPinCoords={(pLat, pLng, label) => void fetchLocationIntel({ lat: pLat, lng: pLng }, label, true)}
            onOpenPhoneBeam={() => setBeamOpen(true)}
            onResetLocation={handleDetectGps}
            onOpenReader={setReaderTarget}
          />
        </section>

        {/* 7. WISDOM & GIST */}
        <div className="flex items-center gap-2 pt-1">
          <span className="text-base leading-none">🧠</span>
          <h2 className="font-mono text-[11px] font-extrabold uppercase tracking-[0.25em] text-violet-300">
            {lang === "PIDGIN" ? "Sense & Gist" : "Wisdom & Gist"}
          </h2>
          <div className="h-px flex-1 bg-gradient-to-r from-violet-400/40 to-transparent" />
          <span className="text-[8px] text-slate-500">
            {lang === "PIDGIN" ? "wise talk · area gist" : "proverbs · facts · daily pulse"}
          </span>
        </div>
        <section id="sec-wisdom" className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-6">
            <ProverbRefresh />
          </div>
          <div className="min-w-0 lg:col-span-6">
            <DailyFacts />
          </div>
        </section>

        {/* 8. 24/7 SOS EMERGENCY, DEVICE HUB & OPPORTUNITIES */}
        <section id="sec-sos" data-section="emergency" className="space-y-4 min-w-0">
          <EmergencyNumbersTopBar />
          <DeviceIntelAndDailyHub
            locationLabel={geoLabel}
            hasLocation={Boolean(locationIntel)}
            intel={locationIntel}
          />
        </section>

        <ViralIntelligenceHub onOpenReader={setReaderTarget} />

        <RemoteAndOpportunitiesHub
          hustles={liveSnap.hustles}
          activeState={locationIntel?.state || "Lagos"}
          activeCity={locationIntel?.town || locationIntel?.city || "Nigeria"}
          onOpenReader={setReaderTarget}
        />
      </main>

      <CommandPalette />
      <Footer />

      {/* Modals */}
      <SwarmToastStack toasts={toasts} onDismiss={dismissToast} />

      <InAppReaderModal
        target={readerTarget}
        onClose={() => setReaderTarget(null)}
      />

      <NodeInspectorDrawer
        selectedCity={selectedCity}
        selectedFlight={selectedFlight}
        lang={lang}
        onClose={() => {
          setSelectedCity(null);
          setSelectedFlight(null);
        }}
      />

      <NotificationCenterModal
        open={notifOpen}
        onClose={() => setNotifOpen(false)}
        items={notifItems}
        browserPermission="default"
        soundEnabled={soundEnabled}
        onRequestBrowserPush={() => {}}
        onToggleSound={() => setSoundEnabled(!soundEnabled)}
        onMarkAllRead={markAllRead}
        onClearAll={clearAll}
      />

      <PhoneGpsBeamModal
        open={beamOpen}
        onClose={() => setBeamOpen(false)}
        onReceiveFix={(pLat, pLng) => {
          void fetchLocationIntel({ lat: pLat, lng: pLng }, "PHONE GPS BEAM", true);
          setBeamOpen(false);
        }}
      />

      <SmartToolsModal
        open={toolsOpen}
        onClose={() => setToolsOpen(false)}
        solarWm2={activeCity.solarWm2 ?? null}
        cityLabel={activeCity.name}
      />

      <AuthModal
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        user={headerUser}
        onAuthSuccess={(u) => setHeaderUser(u)}
        onLogout={async () => {
          try {
            await fetch("/api/auth", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ action: "logout" }),
            });
            localStorage.removeItem("np_session_user");
          } catch {}
          setHeaderUser(null);
        }}
      />
      <GenZQuickDock />
    </div>
  );
}
