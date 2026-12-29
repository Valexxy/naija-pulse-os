"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Toaster } from "sonner";
import { motion, useScroll, useSpring } from "motion/react";
import NumberFlow from "@number-flow/react";
import { SmartTooltip } from "./ui/SmartTooltip";
import {
  BellRinging,
  BellSlash,
  Crosshair,
  MagnifyingGlass,
  Pulse,
  SpeakerHigh,
  SpeakerSlash,
  Translate,
  UserCircle,
  WifiHigh,
  WifiSlash,
  Wrench,
} from "@phosphor-icons/react";
import {
  ChevronDown,
  Globe2,
  MapPin,
  Radio,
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
import { StateLgaPickerModal } from "./StateLgaPickerModal";
import { CrossEngineIntelligence } from "./CrossEngineIntelligence";
import { PersistentMediaBar } from "./PersistentMediaBar";
import { FuturisticAtmosphere } from "./FuturisticAtmosphere";
import { pulseBus } from "@/lib/pulse-event-bus";
import { NIGERIA_STATES_LGAS } from "@/lib/nigeria-states-lgas";
import { AreaChampionsTicker } from "./AreaChampionsTicker";
import { GenZQuickDock } from "./GenZQuickDock";
import { PwaInstallBanner } from "./PwaInstallBanner";
import { CommodityPriceTracker } from "./CommodityPriceTracker";
import { ProverbRefresh } from "./ProverbRefresh";
import { EmergencyNumbersTopBar } from "./EmergencyNumbersTopBar";
import { ShareCardButton } from "./SocialShareCard";
import { Footer } from "./Footer";
import { CommandPalette } from "./CommandPalette";
import { ThemeStudioPopover, type DisplayModeId } from "./ThemeStudioPopover";
import { AgenticPaGreetingAndPlanner } from "./AgenticPaGreetingAndPlanner";
import confetti from "canvas-confetti";
import { DailyFacts } from "./DailyFacts";
import { EmergencyAndMemoryHub } from "./EmergencyAndMemoryHub";
import { GroundTruthBoard } from "./GroundTruthBoard";
const BentoSkeleton = () => (
  <div className="bento-card h-44 w-full animate-pulse rounded-2xl border border-white/10 bg-white/5" />
);

const GlobeStage = dynamic(() => import("./GlobeStage").then((m) => m.GlobeStage), { ssr: false, loading: BentoSkeleton });
const RemoteAndOpportunitiesHub = dynamic(() => import("./RemoteAndOpportunitiesHub").then((m) => m.RemoteAndOpportunitiesHub), { ssr: false, loading: BentoSkeleton });
const GenZSportsSection = dynamic(() => import("./GenZSportsSection").then((m) => m.GenZSportsSection), { ssr: false, loading: BentoSkeleton });
import {
  isUiSoundEnabled,
  playUiSwitch,
  playUiTap,
  setUiSoundEnabled,
} from "@/lib/ui-sounds";
import { NearestServiceCentres } from "./NearestServiceCentres";
import { ProminentPlaces } from "./ProminentPlaces";
import { InAppReaderModal, ReaderTarget } from "./InAppReaderModal";
import { LocalFirstIntelCard } from "./LocalFirstIntelCard";
import { SpeakButton } from "./SpeakButton";
import { tStrings } from "@/lib/naija-i18n";
import { NaijaViralCoordinateHub } from "./NaijaViralCoordinateHub";
import { CulturalHarmonyCard } from "./CulturalHarmonyCard";
import { HomeVillageBridgeCard } from "./HomeVillageBridgeCard";
import { NodeInspectorDrawer } from "./NodeInspectorDrawer";
import { NotificationCenterModal } from "./NotificationCenterModal";
import { PhoneGpsBeamModal } from "./PhoneGpsBeamModal";
import { SmartToolsModal } from "./SmartToolsModal";
import { NewsWatchRadar } from "./NewsWatchRadar";
import { SwarmToastStack } from "./SwarmToastStack";
import { GenZMusicSection } from "./GenZMusicSection";
import { GenZVideoSection } from "./GenZVideoSection";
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
  const [activeDeck, setActiveDeck] = useState<"ALL" | "PA" | "NEWS" | "MARKET" | "MAP" | "MEDIA" | "LOCAL" | "SOS">("ALL");
  const [isOnline, setIsOnline] = useState(true);
  const [sfxOn, setSfxOn] = useState(true);
  const { scrollYProgress } = useScroll();
  const smoothScroll = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });

  useEffect(() => {
    setSfxOn(isUiSoundEnabled());
    if (typeof window === "undefined") return;
    setIsOnline(navigator.onLine);
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);
  const [displayMode, setDisplayMode] = useState<DisplayModeId>("AUTO");
  const [highContrast, setHighContrast] = useState(false);

  useEffect(() => {
    try {
      const savedMode = localStorage.getItem("np_display_mode_v1") as DisplayModeId | null;
      if (savedMode && ["AUTO", "DARK", "LIGHT", "SOLAR", "STORM", "CYBER"].includes(savedMode)) {
        setDisplayMode(savedMode);
      }
      if (localStorage.getItem("np_glass_contrast_v1") === "high") {
        setHighContrast(true);
      }
    } catch {}
  }, []);
  const { user: headerUser, setUser: setHeaderUser } = useAuth();
  const [showLocationPicker, setShowLocationPicker] = useState(false);
  const [topState, setTopState] = useState<string>("");
  const [topLga, setTopLga] = useState<string>("");
  const [topLocLoading, setTopLocLoading] = useState(false);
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
    easyMode,
    setEasyMode,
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
    return base.length > 0 ? base : liveSnap.news;
  }, [liveSnap.news, lens]);

  const rotatedSocial = useMemo(() => {
    return liveSnap.socialTrends;
  }, [liveSnap.socialTrends]);

  useEffect(() => {
    const rawState = (locationIntel?.state || "").replace(/\s+state$/i, "").trim().toLowerCase();
    if (!rawState) return;
    const matched = NIGERIA_STATES_LGAS.find((s) =>
      rawState.includes("abuja") || rawState.includes("fct")
        ? s.state === "FCT Abuja"
        : s.state.toLowerCase() === rawState
    );
    if (matched) {
      setTopState(matched.state);
      const rawLga = (locationIntel?.lga || "").replace(/\s+lga$/i, "").trim().toLowerCase();
      const lgaMatch = matched.lgas.find((l) => l.toLowerCase() === rawLga);
      setTopLga(lgaMatch || matched.lgas[0] || "");
    }
  }, [locationIntel?.state, locationIntel?.lga]);

  const topStateEntry = useMemo(
    () => NIGERIA_STATES_LGAS.find((s) => s.state === topState) || NIGERIA_STATES_LGAS[0],
    [topState]
  );

  const applyTopStateLga = async (stateName: string, lgaName: string) => {
    setTopLocLoading(true);
    try {
      const stateQuery = stateName === "FCT Abuja" ? "Abuja" : `${stateName} State`;
      const cleanLga = lgaName.replace(/\s*\(AMAC\)/i, "");
      const entry = NIGERIA_STATES_LGAS.find((s) => s.state === stateName);
      const queries = [
        `${cleanLga}, ${stateQuery}, Nigeria`,
        entry ? `${entry.capital}, ${stateQuery}, Nigeria` : "",
        `${stateQuery}, Nigeria`,
      ].filter(Boolean);
      for (const q of queries) {
        const res = await fetch(
          `https://nominatim.openstreetmap.org/search?format=json&countrycodes=ng&q=${encodeURIComponent(q)}&limit=1`
        );
        if (!res.ok) continue;
        const arr = (await res.json()) as Array<{ lat: string; lon: string }>;
        if (arr?.[0]) {
          window.location.href = `/?lat=${arr[0].lat}&lng=${arr[0].lon}`;
          return;
        }
      }
    } catch {} finally {
      setTopLocLoading(false);
    }
  };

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

  const { resolvedTheme, autoReason } = useMemo(() => {
    const hr = parseInt(lagosClock.split(":")[0] || "12", 10);
    const rainProb = locationIntel?.weather?.rainRadar?.[0]?.prob ?? 0;
    const aqi = locationIntel?.airQuality?.usAqi ?? 0;
    const temp = locationIntel?.weather?.temperatureC;

    let autoPick: "dark" | "light" | "solar" | "storm" | "cyber" = "dark";
    let reason = `WAT ${lagosClock.slice(0, 5)} · Night Obsidian`;

    if (rainProb >= 45) {
      autoPick = "storm";
      reason = `Rain ${rainProb}% · Monsoon Storm`;
    } else if (aqi > 140) {
      autoPick = "solar";
      reason = `AQI ${aqi} Harmattan · Solar`;
    } else if (hr >= 7 && hr < 16) {
      autoPick = temp && temp >= 33 ? "solar" : "light";
      reason = temp && temp >= 33 ? `${temp}°C Heat · Solar` : `WAT ${lagosClock.slice(0, 5)} · Daylight`;
    } else if (hr >= 16 && hr <= 19) {
      autoPick = "solar";
      reason = `Golden Hour · Solar`;
    } else if (hr >= 20 || hr <= 4) {
      autoPick = "cyber";
      reason = `WAT ${lagosClock.slice(0, 5)} · Afro-Cyber Night`;
    }

    const resolved: "dark" | "light" | "solar" | "storm" | "cyber" =
      displayMode === "AUTO"
        ? autoPick
        : (displayMode.toLowerCase() as "dark" | "light" | "solar" | "storm" | "cyber");

    return { resolvedTheme: resolved, autoReason: reason };
  }, [displayMode, lagosClock, locationIntel]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.setAttribute("data-theme", resolvedTheme);
    document.documentElement.setAttribute("data-contrast", highContrast ? "high" : "standard");
    try {
      localStorage.setItem("np_display_mode_v1", displayMode);
      localStorage.setItem("np_glass_contrast_v1", highContrast ? "high" : "standard");
    } catch {}
  }, [resolvedTheme, displayMode, highContrast]);

  return (
    <div className="bg-telemetry-grid relative min-h-screen w-full overflow-x-hidden px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[calc(5rem+env(safe-area-inset-bottom))] sm:px-5 sm:py-4 transition-colors duration-700">
      <FuturisticAtmosphere resolvedTheme={resolvedTheme} />
      <motion.div
        style={{ scaleX: smoothScroll }}
        className="fixed top-0 left-0 right-0 z-50 h-[2.5px] origin-left bg-gradient-to-r from-emerald-400 via-cyan-400 to-fuchsia-400 pointer-events-none"
      />
      {/* Spatial OS Dynamic Header */}
      <header className="magic-border-beam sticky top-2 z-30 mx-auto mb-5 max-w-7xl rounded-2xl border border-white/10 bg-zinc-950/75 px-4 py-2.5 backdrop-blur-2xl shadow-[0_16px_48px_-12px_rgba(0,0,0,0.75)]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-500/15 border border-emerald-500/25 text-emerald-400">
              <Radio className="h-4 w-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-sans text-sm font-bold tracking-tight text-white">
                  Naija Pulse OS
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                  {sseConnected ? "Live" : "Sync"}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono text-[11px] text-zinc-400 tabular-nums">
                <span>WAT {lagosClock}</span>
                <span>·</span>
                <span><NumberFlow value={watchers} /> online</span>
              </div>
            </div>
          </div>

          {/* Spatial OS Core 7 Pillars + Labs Link */}
          <nav
            aria-label="Spatial OS Core Pillars"
            className="order-3 flex w-full flex-wrap items-center gap-1 border-t border-white/10 pt-2 font-sans text-xs font-medium xl:order-none xl:w-auto xl:border-0 xl:pt-0"
          >
            {([
              { id: "ALL", label: "All 7 Pillars" },
              { id: "PA", label: "1. AI Twin" },
              { id: "NEWS", label: "2. News" },
              { id: "MARKET", label: "3. Market" },
              { id: "MAP", label: "4. Map & Traffic" },
              { id: "MEDIA", label: "5. Media" },
              { id: "LOCAL", label: "6. Local" },
              { id: "SOS", label: "7. SOS" },
            ] as const).map((deck) => {
              const active = activeDeck === deck.id;
              return (
                <button
                  key={deck.id}
                  type="button"
                  onClick={() => {
                    playUiSwitch();
                    setActiveDeck(deck.id);
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`relative shrink-0 rounded-full px-2.5 py-1 transition-colors ${
                    active ? "text-zinc-950 font-semibold" : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="spatial-deck-pill"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-white shadow-sm"
                    />
                  )}
                  <span className="relative z-10">{deck.label}</span>
                </button>
              );
            })}
            <Link
              href="/partners"
              className="shrink-0 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/30 transition"
            >
              🏛️ Grants &amp; Partners
            </Link>
            <Link
              href="/labs"
              className="shrink-0 rounded-full border border-fuchsia-400/35 bg-fuchsia-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/30 transition"
            >
              ✨ Labs &amp; Studio
            </Link>
          </nav>

          <div className="flex flex-wrap items-center gap-1.5">
            <SmartTooltip content="Click to switch Nigerian State, LGA, or Town">
              <button
                type="button"
                onClick={() => setShowLocationPicker(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/12 px-2.5 py-1.5 font-sans text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 transition max-w-[215px]"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                <span className="truncate">
                  {locationIntel?.town || locationIntel?.lga || locationIntel?.city || "Lagos"}, {(locationIntel?.state || "NG").replace(/\s+state$/i, "")}
                </span>
                <ChevronDown className="h-3 w-3 shrink-0 text-cyan-300/80" />
              </button>
            </SmartTooltip>

            <SmartTooltip content="Scan & lock live GPS location">
              <button
                type="button"
                onClick={handleDetectGps}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-sans text-xs font-medium transition ${
                  gpsScanning || geoLoading
                    ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                    : "border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10"
                }`}
              >
                <Crosshair weight="duotone" className={`h-3.5 w-3.5 text-emerald-400 ${gpsScanning || geoLoading ? "animate-spin" : ""}`} />
                <span>{gpsScanning || geoLoading ? "Scanning" : "GPS"}</span>
              </button>
            </SmartTooltip>

            {/* Explicit State & Local Government (LGA) Dropdown Selector */}
            <div className="flex w-full sm:w-auto flex-wrap items-center gap-1.5 rounded-xl border border-cyan-500/25 bg-slate-900/75 px-2 py-1">
              <span className="font-mono text-[9px] font-bold uppercase tracking-wider text-cyan-300">
                Select Area:
              </span>
            <select
                aria-label="Select Nigerian State"
                value={topState}
                onChange={(e) => {
                  const nextState = e.target.value;
                  setTopState(nextState);
                  const entry = NIGERIA_STATES_LGAS.find((s) => s.state === nextState);
                  if (entry?.lgas[0]) setTopLga(entry.lgas[0]);
                }}
                className="rounded-lg border border-white/15 bg-slate-950 px-2 py-1 font-sans text-[11px] text-white focus:border-cyan-400 focus:outline-none"
              >
                {NIGERIA_STATES_LGAS.map((entry) => (
                  <option key={entry.state} value={entry.state}>
                    {entry.state}
                  </option>
                ))}
              </select>
            <select
                aria-label="Select Local Government Area"
                value={topLga}
                onChange={(e) => setTopLga(e.target.value)}
                className="max-w-[155px] rounded-lg border border-white/15 bg-slate-950 px-2 py-1 font-sans text-[11px] text-white focus:border-cyan-400 focus:outline-none"
              >
                {topStateEntry.lgas.map((lga) => (
                  <option key={lga} value={lga}>
                    {lga}
                  </option>
                ))}
              </select>
              <button
                type="button"
                disabled={topLocLoading}
                onClick={() => void applyTopStateLga(topState, topLga)}
                className="rounded-lg bg-cyan-400 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-60"
              >
                {topLocLoading ? "..." : "GO"}
              </button>
            </div>

            <ThemeStudioPopover
              displayMode={displayMode}
              resolvedTheme={resolvedTheme}
              autoReason={autoReason}
              highContrast={highContrast}
              onSelectMode={setDisplayMode}
              onToggleContrast={() => setHighContrast((c) => !c)}
            />

            <SmartTooltip content="Quick Jump & Recent Functions (⌘K)">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("np:open-command-palette"))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1.5 font-sans text-xs font-medium text-emerald-200 hover:bg-emerald-500/20 transition"
                aria-label="Open Command Palette"
              >
                <MagnifyingGlass weight="duotone" className="h-3.5 w-3.5 text-emerald-400" />
                <span>Search</span>
                <kbd className="rounded bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-emerald-300">⌘K</kbd>
              </button>
            </SmartTooltip>

            <SmartTooltip content={isOnline ? "PWA Offline Vault Ready (Emergency 112, Planner, DVR)" : "You are offline — open Offline Vault"}>
              <Link
                href="/offline"
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-sans text-xs font-medium transition ${
                  isOnline
                    ? "border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10"
                    : "border-amber-400/50 bg-amber-500/20 text-amber-200 animate-pulse"
                }`}
              >
                {isOnline ? (
                  <WifiHigh weight="duotone" className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <WifiSlash weight="duotone" className="h-3.5 w-3.5 text-amber-400" />
                )}
                <span className="hidden md:inline">{isOnline ? "PWA" : "Offline"}</span>
              </Link>
            </SmartTooltip>

            <SmartTooltip content={sfxOn ? "Mute UI sound effects" : "Enable tactile UI sounds"}>
              <button
                type="button"
                onClick={() => {
                  const next = !sfxOn;
                  setSfxOn(next);
                  setUiSoundEnabled(next);
                  if (next) playUiTap();
                }}
                className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 font-sans text-xs font-medium text-zinc-200 hover:bg-white/10 transition"
                aria-label="Toggle UI Sounds"
              >
                {sfxOn ? (
                  <SpeakerHigh weight="duotone" className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <SpeakerSlash weight="duotone" className="h-3.5 w-3.5 text-zinc-500" />
                )}
              </button>
            </SmartTooltip>

            <SmartTooltip content="Enable real-time Web Push alerts">
              <button
                type="button"
                onClick={() => void handleNotifyMe()}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 font-sans text-xs font-medium transition ${
                  isSubscribed
                    ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                    : "border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10"
                }`}
              >
                <BellRinging weight="duotone" className="h-3.5 w-3.5 text-emerald-400" />
                <span>{isSubscribed ? "Push On" : "Alerts"}</span>
              </button>
            </SmartTooltip>

            <SmartTooltip content="View live alert feed">
              <button
                type="button"
                onClick={() => setNotifOpen(true)}
                className="relative inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 font-sans text-xs font-medium text-zinc-200 hover:bg-white/10 transition"
                aria-label="Alert Inbox"
              >
                {alertsEnabled ? <Pulse weight="duotone" className="h-3.5 w-3.5 text-cyan-300" /> : <BellSlash weight="duotone" className="h-3.5 w-3.5 text-zinc-500" />}
                {notifItems.length > 0 && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[10px] font-bold text-white">
                    {notifItems.length}
                  </span>
                )}
              </button>
            </SmartTooltip>

            <button
              type="button"
              onClick={() => setEasyMode((v) => !v)}
              title="Large buttons & automatic voice read-aloud for easy reading"
              className={`rounded-xl border px-2.5 py-1.5 font-mono text-[10px] font-bold transition ${
                easyMode
                  ? "border-emerald-400 bg-emerald-500/25 text-emerald-100 shadow"
                  : "border-white/10 bg-white/5 text-slate-300 hover:text-white"
              }`}
            >
              {easyMode ? "🔊 EASY VOICE: ON" : "🔊 Easy Voice"}
            </button>

            <select
              aria-label="Select Language or Nigerian Dialect"
              value={lang}
              onChange={(e) => setLang(e.target.value as typeof lang)}
              className="rounded-xl border border-cyan-500/35 bg-slate-900/90 px-2 py-1.5 font-mono text-[10px] font-bold text-cyan-200 focus:border-cyan-400 focus:outline-none"
            >
              <option value="EN">🗣️ English</option>
              <option value="PIDGIN">🗣️ Naija Pidgin</option>
              <option value="HAUSA">🗣️ Hausa</option>
              <option value="YORUBA">🗣️ Yorùbá</option>
              <option value="IGBO">🗣️ Igbo</option>
            </select>

            <SmartTooltip content="Open AI & utility tools">
              <button
                type="button"
                onClick={() => setToolsOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 font-sans text-xs font-medium text-zinc-200 hover:bg-white/10 transition"
                aria-label="Smart Tools"
              >
                <Wrench weight="duotone" className="h-3.5 w-3.5 text-amber-300" />
                <span className="hidden sm:inline">Tools</span>
              </button>
            </SmartTooltip>

            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/10 px-3 py-1.5 font-sans text-xs font-semibold text-white hover:bg-white/15 transition"
            >
              <UserCircle weight="duotone" className="h-4 w-4 text-emerald-400" />
              <span>{headerUser ? `@${headerUser.username.replace(/^@+/, "")}` : "Sign In"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="relative z-10 mx-auto w-full max-w-7xl min-w-0 space-y-6 pb-24">
        <PwaInstallBanner />

        {/* BOLD TOP GREETING & VITAL ELEMENTS */}
        <section className="rounded-2xl border border-emerald-500/35 bg-gradient-to-r from-slate-950 via-[#071628] to-emerald-950/35 px-4 py-3.5 shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-mono text-base sm:text-lg font-extrabold tracking-tight text-white">
                  {(() => {
                    const hr = parseInt(lagosClock.split(":")[0] || "12", 10);
                    const s = tStrings(lang);
                    const g = hr < 12 ? s.greetingMorning : hr < 17 ? s.greetingAfternoon : s.greetingEvening;
                    return `${g}, ${headerUser ? `@${headerUser.username.replace(/^@+/, "")}` : "Nigeria"}!`;
                  })()}
                </h1>
                <span className="rounded-full border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[9px] font-bold text-cyan-200">
                  📍 {locationIntel?.town || locationIntel?.city || "Detecting..."}, {locationIntel?.state || "Nigeria"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 font-mono text-[10px] text-slate-300">
                <span className="text-emerald-300 font-bold">🕒 {lagosClock} WAT</span>
                <span>·</span>
                <span className="text-amber-300 font-bold">
                  🌡️ {locationIntel?.weather?.temperatureC ?? "--"}°C · AQI {locationIntel?.airQuality?.usAqi ?? "--"}
                </span>
                <span>·</span>
                <span className="text-cyan-300 font-bold">💵 $1 = ₦{liveSnap.fx.usdNgn}</span>
                <span>·</span>
                <a href="tel:112" className="text-rose-300 font-bold hover:underline">
                  🚑 SOS 112 / 122
                </a>
              </div>
            </div>
            <SpeakButton
              text={`${tStrings(lang).greetingMorning}. You are in ${locationIntel?.town || locationIntel?.city || "Nigeria"}, ${locationIntel?.state || "Nigeria"}. Temperature is ${locationIntel?.weather?.temperatureC ?? "--"} degrees. Dollar is ${liveSnap.fx.usdNgn} Naira. National emergency is 112.`}
            />
          </div>
        </section>

        {/* PILLAR 1 (LOCAL-FIRST): LOCAL & COORDINATE UPDATES AT THE VERY TOP */}
        {(activeDeck === "ALL" || activeDeck === "LOCAL") && (
        <section id="sec-local" className="space-y-3.5 min-w-0">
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
          <CulturalHarmonyCard />
          <NaijaViralCoordinateHub lang={lang} />
          <HomeVillageBridgeCard />
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-6">
              <ProminentPlaces />
            </div>
            <div className="min-w-0 lg:col-span-6">
              <GroundTruthBoard />
            </div>
          </div>
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-6">
              <ProverbRefresh />
            </div>
            <div className="min-w-0 lg:col-span-6">
              <DailyFacts />
            </div>
          </div>
        </section>
        )}

        {/* LIVE MAP & TRAFFIC (COORDINATE-FIRST) */}
        {(activeDeck === "ALL" || activeDeck === "MAP") && (
        <section id="sec-map" data-section="map" className="space-y-3.5 min-w-0">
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
        </section>
        )}

        {/* AI DIGITAL TWIN */}
        {(activeDeck === "ALL" || activeDeck === "PA") && (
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
        )}

        {/* PILLAR 2: NEWS WATCH RADAR */}
        {(activeDeck === "ALL" || activeDeck === "NEWS") && (
        <section id="sec-news" className="space-y-3.5 min-w-0">
          <NewsWatchRadar
            news={filteredNews}
            social={rotatedSocial}
            onOpenReader={setReaderTarget}
          />
        </section>
        )}

        {/* PILLAR 3: MONEY & MARKET */}
        {(activeDeck === "ALL" || activeDeck === "MARKET") && (
        <section id="sec-market" className="space-y-3.5 min-w-0">
          <div className="flex items-center gap-2 pt-1">
            <span className="text-base leading-none">💸</span>
            <h2 className="font-mono text-[11px] font-extrabold uppercase tracking-[0.25em] text-emerald-300">
              {lang === "PIDGIN" ? "Aza & Market" : "Money & Market"}
            </h2>
            <div className="h-px flex-1 bg-gradient-to-r from-emerald-400/40 to-transparent" />
            <span className="text-[9px] font-mono text-slate-400">
              live FX · local commodity prices · verified businesses
            </span>
          </div>
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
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
          </div>
          <RemoteAndOpportunitiesHub
            hustles={liveSnap.hustles}
            activeState={locationIntel?.state || ""}
            activeCity={locationIntel?.town || locationIntel?.city || "Nigeria"}
            onOpenReader={setReaderTarget}
          />
        </section>
        )}

        {/* PILLAR 5: MUSIC, TV & LIVE RADIO */}
        {(activeDeck === "ALL" || activeDeck === "MEDIA") && (
        <section id="sec-media" data-section="media-hub" className="space-y-4 min-w-0">
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
            <div className="min-w-0 lg:col-span-6">
              <GenZMusicSection
                radioStations={mediaData?.radioStations ?? []}
                topSongs={mediaData?.topSongs ?? []}
                activeState={locationIntel?.state || ""}
                activeTown={locationIntel?.town || locationIntel?.city || ""}
                onOpenReader={setReaderTarget}
              />
            </div>
            <div className="min-w-0 lg:col-span-6">
              <GenZVideoSection
                tvChannels={mediaData?.tvChannels ?? []}
                nollywoodFeed={mediaData?.everyday?.entertainment ?? []}
                activeState={locationIntel?.state || ""}
                activeTown={locationIntel?.town || locationIntel?.city || ""}
                onOpenReader={setReaderTarget}
              />
            </div>
          </div>
          <GenZSportsSection onOpenReader={setReaderTarget} />
        </section>
        )}

        {/* PILLAR 7: SOS & EMERGENCY SERVICES */}
        {(activeDeck === "ALL" || activeDeck === "SOS") && (
        <section id="sec-sos" data-section="emergency" className="space-y-4 min-w-0">
          <EmergencyNumbersTopBar />
          <EmergencyAndMemoryHub
            activeState={locationIntel?.state || ""}
            activeCity={locationIntel?.town || locationIntel?.city || ""}
            tempC={locationIntel?.weather?.temperatureC}
            aqi={locationIntel?.airQuality?.usAqi}
            usdNgn={liveSnap.fx.usdNgn}
            localNewsCount={locationIntel?.localNews?.length ?? 0}
            username={headerUser?.username}
            onSelectLocation={(st) => void fetchLocationIntel({ state: st }, `STATE: ${st.toUpperCase()}`, true)}
            onOpenReader={setReaderTarget}
          />
        </section>
        )}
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

      <StateLgaPickerModal
        open={showLocationPicker}
        onClose={() => setShowLocationPicker(false)}
        currentState={locationIntel?.state}
        currentLga={locationIntel?.lga}
        currentTown={locationIntel?.town || locationIntel?.city}
        onDetectGps={handleDetectGps}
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
      <PersistentMediaBar />
      <CrossEngineIntelligence usdNgn={liveSnap.fx.usdNgn} />
      {(() => {
        const breaking = filteredNews.find((n) => /breaking|urgent|alert/i.test(n.title));
        if (breaking && typeof window !== "undefined") {
          setTimeout(() => {
            pulseBus.emit("ai:intelligence-trigger", {
              ruleId: `news-${breaking.title.slice(0, 28)}`,
              title: "📰 Breaking Nigeria News",
              body: `${breaking.title} (${breaking.source})`,
              accent: "rose",
              actionLabel: "📰 Read Gist",
              actionSelector: "#sec-news",
            });
          }, 1500);
        }
        return null;
      })()}
      <Toaster position="top-right" richColors theme={resolvedTheme === "light" ? "light" : "dark"} />
    </div>
  );
}
