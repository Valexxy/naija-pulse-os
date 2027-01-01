"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { Toaster, toast } from "sonner";
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from "motion/react";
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
  Banknote,
  ChevronDown,
  CloudRain,
  CloudSun,
  Globe2,
  MapPin,
  PhoneCall,
  Radio,
  SlidersHorizontal,
  Sun,
  Thermometer,
  Wind,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GlobalButtonTooltip } from "./ui/GlobalButtonTooltip";
import { GlobalEmojiMotion } from "./ui/GlobalEmojiMotion";
import { GlobalEffectsEngine } from "./ui/GlobalEffectsEngine";
import { GlobalExplainModal } from "./GlobalExplainModal";
import { GlobalImageLightbox } from "./GlobalImageLightbox";
import { HeroWeatherScene } from "./HeroWeatherScene";
import { DEFAULT_PILLAR_ORDER, UserCustomizeBar, type PillarId } from "./UserCustomizeBar";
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
import {
  flushOfflineOutbox,
  getMobileNetworkProfile,
  subscribeBatterySaver,
  syncAppBadge,
} from "@/lib/mobile-device-engine";
import { PwaInstallBanner } from "./PwaInstallBanner";
import { CommodityPriceTracker } from "./CommodityPriceTracker";
import { ProverbRefresh } from "./ProverbRefresh";
import { EmergencyNumbersTopBar } from "./EmergencyNumbersTopBar";
import { ShareCardButton } from "./SocialShareCard";
import { Footer } from "./Footer";
import { CommandPalette } from "./CommandPalette";
import { ThemeStudioPopover, type DisplayModeId } from "./ThemeStudioPopover";
import { AutoDomTranslator } from "./AutoDomTranslator";
import { AgenticPaGreetingAndPlanner } from "./AgenticPaGreetingAndPlanner";
import confetti from "canvas-confetti";
import { GroundTruthBoard } from "./GroundTruthBoard";
const BentoSkeleton = () => (
  <div className="bento-card h-44 w-full animate-pulse rounded-2xl border border-white/10 bg-white/5" />
);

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
import { buildDailyVibeCard } from "@/lib/viral-nigeria-greetings";
import { getActiveReligiousAndCulturalSeason } from "@/lib/religious-seasons";
import { LocationTourGuideBanner } from "./LocationTourGuideBanner";
import { NodeInspectorDrawer } from "./NodeInspectorDrawer";
import { StateShowcaseHub } from "./StateShowcaseHub";
import { StateAskEngine } from "./StateAskEngine";
import { WeatherIntelModal } from "./WeatherIntelModal";
import { FlyInCard, JumpTile, RotatingIcon } from "./ui/GenZMotionPrimitives";
import { getTailoredWelcomeAndMotivation, loadIntelligenceBank, recordBankActivity, recordInteraction, toggleAlertTopic, type AlertTopicKey } from "@/lib/intelligence-bank";
import { evaluateNigerianDailyIntelligence, type DailyLifeInsight } from "@/lib/daily-life-intelligence";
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
  const [activeDeck, setActiveDeck] = useState<"ALL" | "PA" | "NEWS" | "MARKET" | "MEDIA" | "LOCAL" | "SOS">("ALL");
  const [pillarOrder, setPillarOrder] = useState<PillarId[]>(DEFAULT_PILLAR_ORDER);
  const [hiddenPillars, setHiddenPillars] = useState<PillarId[]>([]);
  useEffect(() => {
    try {
      const savedOrder = JSON.parse(localStorage.getItem("np_section_order_v2") || "null");
      if (Array.isArray(savedOrder) && savedOrder.length === DEFAULT_PILLAR_ORDER.length) {
        setPillarOrder(savedOrder);
      }
      const savedHidden = JSON.parse(localStorage.getItem("np_hidden_sections_v1") || "null");
      if (Array.isArray(savedHidden)) setHiddenPillars(savedHidden);
    } catch {}
  }, []);
  const updatePillarOrder = (next: PillarId[]) => {
    setPillarOrder(next);
    try {
      localStorage.setItem("np_section_order_v2", JSON.stringify(next));
    } catch {}
  };
  const toggleHiddenPillar = (id: PillarId) => {
    setHiddenPillars((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem("np_hidden_sections_v1", JSON.stringify(next));
      } catch {}
      return next;
    });
  };
  const resetPillarCustomization = () => {
    updatePillarOrder(DEFAULT_PILLAR_ORDER);
    setHiddenPillars([]);
    try {
      localStorage.removeItem("np_hidden_sections_v1");
    } catch {}
  };
  const touchStartRef = useRef<{ x: number; y: number; scrollY: number } | null>(null);
  const {
    lang,
    setLang,
    easyMode,
    setEasyMode,
    hoverTips,
    setHoverTips,
    dataSaver,
    setDataSaver,
    deviceInfo,
    feedRotate,
  } = useUI();

  useEffect(() => {
    const onSwitchPillar = (e: Event) => {
      const detail = (e as CustomEvent<{ deck?: "ALL" | "PA" | "NEWS" | "MARKET" | "MEDIA" | "LOCAL" | "SOS"; selector?: string }>).detail;
      if (!detail?.deck) return;
      setActiveDeck(detail.deck);
      if (detail.selector && detail.selector !== "all-pillars") {
        setTimeout(() => {
          document.querySelector(detail.selector!)?.scrollIntoView({ behavior: "smooth", block: "start" });
        }, 70);
      }
    };
    window.addEventListener("np:switch-pillar", onSwitchPillar);
    return () => window.removeEventListener("np:switch-pillar", onSwitchPillar);
  }, []);
  const [isOnline, setIsOnline] = useState(true);
  const [sfxOn, setSfxOn] = useState(true);
  const { scrollYProgress } = useScroll();
  const smoothScroll = useSpring(scrollYProgress, { stiffness: 180, damping: 28, restDelta: 0.001 });
  const [scrollPct, setScrollPct] = useState(0);

  useMotionValueEvent(scrollYProgress, "change", (latest) => {
    const pct = Math.min(100, Math.max(0, Math.round(latest * 100)));
    setScrollPct((prev) => (prev === pct ? prev : pct));
  });

  useEffect(() => {
    setSfxOn(isUiSoundEnabled());
    if (typeof window === "undefined") return;
    setIsOnline(navigator.onLine);
    const on = () => setIsOnline(true);
    const off = () => setIsOnline(false);
    const flashTarget = (selector: string) => {
      const el = document.querySelector(selector);
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.classList.remove("np-anchor-flash");
      void (el as HTMLElement).offsetWidth;
      el.classList.add("np-anchor-flash");
      setTimeout(() => el.classList.remove("np-anchor-flash"), 1150);
    };
    const onDeckSwitch = (payload: { deck: string; selector?: string }) => {
      const valid = ["ALL", "PA", "NEWS", "MARKET", "MEDIA", "LOCAL", "SOS"];
      if (valid.includes(payload.deck)) {
        setActiveDeck(payload.deck as typeof activeDeck);
      }
      if (payload.selector) {
        setTimeout(() => flashTarget(payload.selector!), 120);
      }
    };
    const onStateSelect = (payload: { state: string }) => {
      if (payload.state) {
        void fetchLocationIntel({ state: payload.state }, `STATE: ${payload.state.toUpperCase()}`, true);
      }
    };
    pulseBus.on("deck:switch", onDeckSwitch);
    pulseBus.on("state:select", onStateSelect);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      pulseBus.off("deck:switch", onDeckSwitch);
      pulseBus.off("state:select", onStateSelect);
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const [displayMode, setDisplayMode] = useState<DisplayModeId>("AUTO");
  const [highContrast, setHighContrast] = useState(false);
  const [headerControlsOpen, setHeaderControlsOpen] = useState(false);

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
  const [weatherModalOpen, setWeatherModalOpen] = useState(false);
  const [alertsModalOpen, setAlertsModalOpen] = useState(false);
  const [dailyIntelModalOpen, setDailyIntelModalOpen] = useState(false);
  const [welcomeIntel, setWelcomeIntel] = useState<ReturnType<typeof getTailoredWelcomeAndMotivation> | null>(null);
  const [dailyInsights, setDailyInsights] = useState<DailyLifeInsight[]>([]);
  const [alertPriorities, setAlertPriorities] = useState<Record<AlertTopicKey, boolean>>({
    news: true,
    sports: true,
    weather: true,
    market: true,
    civic: true,
    faith: true,
  });
  const [topState, setTopState] = useState<string>("");
  const [topLga, setTopLga] = useState<string>("");
  const [topLocLoading, setTopLocLoading] = useState(false);

  useEffect(() => {
    const onOpenAuth = () => setAuthOpen(true);
    pulseBus.on("auth:open", onOpenAuth);
    return () => {
      pulseBus.off("auth:open", onOpenAuth);
    };
  }, []);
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

  useEffect(() => {
    const bank = loadIntelligenceBank();
    setWelcomeIntel(getTailoredWelcomeAndMotivation(bank));
    setAlertPriorities(bank.alertTopics);
    recordBankActivity({
      town: locationIntel?.town || locationIntel?.city,
      state: locationIntel?.state,
    });
  }, [locationIntel?.town, locationIntel?.city, locationIntel?.state]);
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
  useEffect(() => {
    if (typeof document !== "undefined") {
      document.documentElement.dataset.lite = dataSaver ? "true" : "false";
    }
  }, [dataSaver]);

  // Mobile Device-First Integrations: Data-Saver, Battery Ultra-Saver, App Badge & Offline Outbox Sync
  useEffect(() => {
    const net = getMobileNetworkProfile();
    if (net.shouldConserveData) {
      setDataSaver(true);
    }
    const unsubBattery = subscribeBatterySaver(({ lowBattery }) => {
      if (lowBattery) {
        setDisplayMode("DARK");
        setDataSaver(true);
        toast.info("Battery <= 20%: OLED Ultra-Saver active");
      }
    });
    const onOnlineSync = async () => {
      const count = await flushOfflineOutbox();
      if (count > 0) {
        toast.success(`Synced ${count} offline action${count > 1 ? "s" : ""} back to Naija Pulse OS`);
      }
    };
    window.addEventListener("online", onOnlineSync);
    void onOnlineSync();
    return () => {
      unsubBattery();
      window.removeEventListener("online", onOnlineSync);
    };
  }, [setDataSaver]);

  const unreadBadgeCount = notifItems.filter((n) => !n.read).length;
  useEffect(() => {
    syncAppBadge(unreadBadgeCount);
  }, [unreadBadgeCount]);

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

  useEffect(() => {
    if (!locationIntel?.state && !locationIntel?.town && !locationIntel?.city) {
      setDailyInsights([]);
      return;
    }
    const watHour = Number(
      new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Lagos",
        hour: "2-digit",
        hour12: false,
      }).format(new Date())
    );
    evaluateNigerianDailyIntelligence({
      lat: locationIntel?.lat ?? 6.5244,
      lng: locationIntel?.lng ?? 3.3792,
      state: (locationIntel?.state || "").replace(/\s+state$/i, "").trim(),
      town: locationIntel?.town || locationIntel?.city || "",
      tempC: locationIntel?.weather?.temperatureC ?? null,
      aqi: locationIntel?.airQuality?.usAqi ?? null,
      usdNgn: liveSnap.fx?.usdNgn ?? null,
      hourWat: Number.isFinite(watHour) ? watHour : 12,
      bankGovLabel: locationIntel?.nationwideIntel?.civicSchedule?.bankGovLabel,
      flightRisk: locationIntel?.nationwideIntel?.nearestAirport?.flightRisk,
      nearestAirportCode: locationIntel?.nationwideIntel?.nearestAirport?.code,
    })
      .then(setDailyInsights)
      .catch(() => {});
  }, [locationIntel?.lat, locationIntel?.lng, locationIntel?.town, locationIntel?.city, locationIntel?.state, locationIntel?.weather?.temperatureC, locationIntel?.airQuality?.usAqi, locationIntel?.nationwideIntel, liveSnap.fx?.usdNgn]);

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
    () => NIGERIA_STATES_LGAS.find((s) => s.state === topState) ?? null,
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
          await fetchLocationIntel(
            { lat: Number(arr[0].lat), lng: Number(arr[0].lon) },
            `${cleanLga.toUpperCase()}, ${stateName.toUpperCase()}`,
            true
          );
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
      <FuturisticAtmosphere
        resolvedTheme={resolvedTheme}
        watHour={new Date(Date.now() + 3_600_000).getUTCHours()}
        rainProb={(locationIntel?.weather?.rainRadar ?? []).reduce((m, r) => Math.max(m, r.prob), 0)}
        aqi={locationIntel?.airQuality?.usAqi ?? 60}
        temperatureC={locationIntel?.weather?.temperatureC}
      />
      <GlobalButtonTooltip />
      <GlobalEmojiMotion />
      <GlobalEffectsEngine />
      <GlobalExplainModal />
      <GlobalImageLightbox />
      <AutoDomTranslator triggerKey={`${activeDeck}:${locationIntel?.state || ""}:${filteredNews.length}`} />
      <motion.div
        style={{ scaleX: smoothScroll }}
        className="fixed top-0 left-0 right-0 z-50 h-1 origin-left bg-gradient-to-r from-emerald-400 via-cyan-400 to-fuchsia-400 shadow-[0_0_14px_rgba(52,211,153,0.85)] pointer-events-none"
      />
      {/* Right-edge animated Neon Scroll Rail (visible on mobile & desktop) */}
      <div
        aria-hidden="true"
        className="fixed right-0.5 top-20 bottom-24 z-40 w-1 rounded-full bg-white/5 pointer-events-none overflow-hidden"
      >
        <motion.div
          style={{ scaleY: smoothScroll }}
          className="h-full w-full origin-top rounded-full bg-gradient-to-b from-emerald-400 via-cyan-400 to-fuchsia-500 shadow-[0_0_12px_rgba(34,211,238,0.85)]"
        />
      </div>
      <AnimatePresence>
        {scrollPct > 2 && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: -14, scale: 0.85 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -14, scale: 0.85 }}
            whileHover={{ scale: 1.06, y: -1 }}
            whileTap={{ scale: 0.94 }}
            transition={{ type: "spring", stiffness: 360, damping: 24 }}
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            title="Live Dynamic-Island Scroll HUD — tap to glide back to top"
            className="fixed top-2 right-2 sm:top-2.5 sm:right-3 z-50 inline-flex items-center gap-2 rounded-full border border-emerald-400/60 bg-zinc-950/92 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-100 backdrop-blur-2xl shadow-[0_0_24px_rgba(34,211,238,0.38),0_8px_28px_rgba(16,185,129,0.28)] hover:border-cyan-300 transition"
          >
            {/* Open-source SVG Radial Progress Ring */}
            <span className="relative inline-flex h-4 w-4 items-center justify-center shrink-0">
              <svg className="h-4 w-4 -rotate-90" viewBox="0 0 20 20">
                <circle cx="10" cy="10" r="8" fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="2.2" />
                <circle
                  cx="10"
                  cy="10"
                  r="8"
                  fill="none"
                  stroke="url(#npHudGrad)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeDasharray={50.26}
                  strokeDashoffset={50.26 - (50.26 * Math.min(100, scrollPct)) / 100}
                  style={{ transition: "stroke-dashoffset 0.16s ease-out" }}
                />
                <defs>
                  <linearGradient id="npHudGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#34d399" />
                    <stop offset="50%" stopColor="#22d3ee" />
                    <stop offset="100%" stopColor="#e879f9" />
                  </linearGradient>
                </defs>
              </svg>
              <span className="absolute h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
            </span>

            <span className="max-w-[84px] truncate bg-gradient-to-r from-emerald-200 via-cyan-200 to-fuchsia-200 bg-clip-text text-transparent">
              {headerUser ? `@${headerUser.username.replace(/^@+/, "")}` : "Your Feed"}
            </span>

            <span className="inline-flex items-center text-cyan-300 tabular-nums">
              <NumberFlow value={scrollPct} />
              <span>%</span>
            </span>

            <motion.span
              animate={{ y: [0, -2, 0] }}
              transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
              className="text-emerald-300"
            >
              {scrollPct >= 98 ? "✓" : "↑"}
            </motion.span>
          </motion.button>
        )}
      </AnimatePresence>
      {/* Spatial OS 2026 3-Tier Command Header */}
      <motion.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 24 }}
        className="magic-border-beam relative sm:sticky sm:top-2 z-30 mx-auto mb-5 max-w-7xl rounded-2xl border border-white/12 bg-zinc-950/85 px-3 py-2.5 sm:px-4 backdrop-blur-2xl shadow-[0_16px_48px_-12px_rgba(0,0,0,0.78)] space-y-2"
      >
        {/* Row 1: Brand + Live Clock (Left) & User + Alerts + Controls Toggle (Right) */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <motion.img
              src="/icon.svg"
              alt="Naija Pulse OS"
              animate={{ scale: [1, 1.05, 1] }}
              transition={{ duration: 2.8, repeat: Infinity, ease: "easeInOut" }}
              whileHover={{ rotate: 12, scale: 1.08 }}
              className="h-9 w-9 shrink-0 rounded-xl shadow-[0_0_16px_rgba(16,185,129,0.45)]"
            />
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="font-display text-sm font-extrabold tracking-tight text-white whitespace-nowrap">
                  Naija Pulse OS
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
                  <motion.span
                    animate={{ scale: [1, 1.45, 1], opacity: [0.7, 1, 0.7] }}
                    transition={{ duration: 1.8, repeat: Infinity }}
                    className="h-1.5 w-1.5 rounded-full bg-emerald-400"
                  />
                  {sseConnected ? "Live" : "Sync"}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono text-[10px] sm:text-[11px] text-zinc-300 tabular-nums">
                {(() => {
                  const [hh = 0, mm = 0, ss = 0] = lagosClock.split(":").map((n) => parseInt(n, 10) || 0);
                  const dateLabel = new Date().toLocaleDateString("en-NG", {
                    weekday: "short",
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                    timeZone: "Africa/Lagos",
                  });
                  return (
                    <>
                      <span className="inline-flex flex-nowrap items-center whitespace-nowrap font-bold text-emerald-300">
                        <NumberFlow value={hh} format={{ minimumIntegerDigits: 2 }} />
                        <span>:</span>
                        <NumberFlow value={mm} format={{ minimumIntegerDigits: 2 }} />
                        <span>:</span>
                        <NumberFlow value={ss} format={{ minimumIntegerDigits: 2 }} />
                        <span className="ml-1 text-emerald-400/80 font-semibold">WAT</span>
                      </span>
                      <span className="text-zinc-500">·</span>
                      <span className="whitespace-nowrap text-zinc-300">{dateLabel}</span>
                    </>
                  );
                })()}
                <span className="text-zinc-500">·</span>
                <span className="inline-flex items-center gap-1 whitespace-nowrap text-cyan-300 font-semibold">
                  <NumberFlow value={watchers} />
                  <span>online</span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-end gap-1 sm:gap-1.5 min-w-0 max-w-full">
            <SmartTooltip
              content={(() => {
                const unread = notifItems.filter((n) => !n.read);
                if (notifItems.length === 0) {
                  return "Alerts: All caught up — tap to open Alert Center & Web Push";
                }
                const latestSummary = notifItems
                  .slice(0, 2)
                  .map((n) => `${n.title}${n.body ? `: ${n.body.slice(0, 55)}` : ""}`)
                  .join(" • ");
                return `${unread.length > 0 ? `${unread.length} Unread` : `${notifItems.length} Recent`} — ${latestSummary}`;
              })()}
            >
              <motion.button
                type="button"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.92 }}
                onClick={() => setNotifOpen(true)}
                className="relative inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 font-sans text-[11px] sm:text-xs font-medium text-emerald-200 hover:bg-emerald-500/20 transition"
                aria-label="Central Alert Center"
              >
                <BellRinging weight="duotone" className="h-3.5 w-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Alerts</span>
                {notifItems.filter((n) => !n.read).length > 0 && (
                  <span className="flex h-4 min-w-4 items-center justify-center rounded-full bg-rose-500 px-1 font-mono text-[10px] font-bold text-white">
                    {notifItems.filter((n) => !n.read).length}
                  </span>
                )}
              </motion.button>
            </SmartTooltip>

            <motion.button
              type="button"
              whileHover={{ scale: 1.05 }}
              whileTap={{ scale: 0.92 }}
              onClick={() => setAuthOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-2 py-1 font-sans text-[11px] sm:text-xs font-semibold text-white hover:bg-emerald-500/20 transition max-w-[115px] truncate"
            >
              <UserCircle weight="duotone" className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
              <span className="truncate">{headerUser ? `@${headerUser.username.replace(/^@+/, "")}` : "Sign In"}</span>
            </motion.button>

            <SmartTooltip content="Area selector, Theme Studio, Offline Vault, 3G Lite & Easy Voice">
              <motion.button
                type="button"
                whileHover={{ scale: 1.05 }}
                whileTap={{ scale: 0.92 }}
                onClick={() => setHeaderControlsOpen((v) => !v)}
                className={`inline-flex items-center gap-1 rounded-xl border px-2 py-1 font-mono text-[10px] font-bold transition ${
                  headerControlsOpen
                    ? "border-cyan-400/50 bg-cyan-500/20 text-cyan-100"
                    : "border-white/15 bg-white/5 text-slate-200 hover:bg-white/10"
                }`}
                aria-expanded={headerControlsOpen}
              >
                <SlidersHorizontal className="h-3 w-3 text-cyan-300" />
                <span>{headerControlsOpen ? "Hide" : "Controls"}</span>
                <ChevronDown className={`h-3 w-3 transition-transform duration-200 ${headerControlsOpen ? "rotate-180" : ""}`} />
              </motion.button>
            </SmartTooltip>
          </div>
        </div>

        {/* Row 2: Spatial OS Core Pillars (Smooth Scroll Rail on Mobile + Hover Previews + Swipe Cue) */}
        <div className="relative flex items-center gap-1">
          <nav
            aria-label="Spatial OS Core Pillars"
            className="np-hscroll-animated flex-1 flex flex-nowrap overflow-x-auto no-scrollbar md:flex-wrap md:overflow-visible items-center gap-1 rounded-xl border border-white/10 bg-white/[0.03] p-1 font-sans text-xs font-medium"
          >
          {([
            { id: "ALL", label: tStrings(lang).allPillars, selector: "", tip: "Full dashboard: Local Intel, Ask AI, News, Market, Media & SOS" },
            { id: "PA", label: tStrings(lang).askAiLabel, selector: "#sec-pa", tip: "Members-only zero-hallucination AI research, portraits & planner" },
            { id: "NEWS", label: tStrings(lang).newsLabel, selector: "#sec-news", tip: "Verified Nigerian & global news, sector feeds & 1Y archive" },
            { id: "MARKET", label: tStrings(lang).marketLabel, selector: "#sec-market", tip: "Live FX, local commodity prices, service centres & remote jobs" },
            { id: "MEDIA", label: tStrings(lang).mediaLabel, selector: "#sec-media", tip: "2,350+ live radio stations, 6,000+ TV channels, music & sports" },
            { id: "LOCAL", label: tStrings(lang).localLabel, selector: "#sec-local", tip: "Sentinel radar, City Encyclopedia, Prominent Places & Ground Truth" },
            { id: "SOS", label: tStrings(lang).sosLabel, selector: "#sec-sos", tip: "24/7 verified state emergency numbers & rapid response" },
          ] as const).map((deck) => {
            const active = activeDeck === deck.id;
            return (
              <SmartTooltip key={deck.id} content={deck.tip}>
                <motion.button
                  type="button"
                  whileHover={{ y: -1 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={() => {
                    playUiSwitch();
                    setActiveDeck(deck.id);
                    recordBankActivity({ deck: deck.id, topic: deck.label });
                    if (!deck.selector) {
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    } else {
                      setTimeout(() => {
                        document
                          .querySelector(deck.selector)
                          ?.scrollIntoView({ behavior: "smooth", block: "start" });
                      }, 60);
                    }
                  }}
                  className={`relative shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 transition-colors ${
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
                </motion.button>
              </SmartTooltip>
            );
          })}
          <SmartTooltip content="Experimental AI tools, Labs & Studio workspaces">
            <Link
              href="/labs"
              className="shrink-0 whitespace-nowrap rounded-full border border-fuchsia-400/35 bg-fuchsia-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/30 transition"
            >
              ✨ Labs &amp; Studio
            </Link>
          </SmartTooltip>
          </nav>
          <span
            aria-hidden="true"
            className="np-swipe-cue md:hidden shrink-0 inline-flex items-center justify-center rounded-full border border-cyan-400/35 bg-cyan-500/15 px-1.5 py-1 font-mono text-[10px] font-bold text-cyan-200"
          >
            ›
          </span>
        </div>

        {/* Row 3: Slim Location + Search + Language Bar */}
        <div className="flex flex-wrap items-center justify-between gap-1.5 border-t border-white/10 pt-2">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <SmartTooltip content="Click to switch Nigerian State, LGA, or Town">
              <button
                type="button"
                onClick={() => setShowLocationPicker(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/12 px-2.5 py-1 font-sans text-xs font-medium text-cyan-200 hover:bg-cyan-500/25 transition max-w-[195px]"
              >
                <MapPin className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                <span className="truncate">
                  {locationIntel
                    ? `${[locationIntel.town, locationIntel.lga, locationIntel.city].find((v) => v && v.trim().toLowerCase() !== "nigeria") || (locationIntel.state || "").replace(/\s+state$/i, "")}${(locationIntel.state || "").replace(/\s+state$/i, "") ? `, ${(locationIntel.state || "").replace(/\s+state$/i, "")}` : ""}`
                    : "Detecting..."}
                </span>
                <ChevronDown className="h-3 w-3 shrink-0 text-cyan-300/80" />
              </button>
            </SmartTooltip>

            <SmartTooltip content="Scan & lock live GPS location">
              <button
                type="button"
                onClick={handleDetectGps}
                className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1 font-sans text-xs font-medium transition ${
                  gpsScanning || geoLoading
                    ? "border-emerald-400/50 bg-emerald-500/20 text-emerald-200"
                    : "border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10"
                }`}
              >
                <Crosshair weight="duotone" className={`h-3.5 w-3.5 text-emerald-400 ${gpsScanning || geoLoading ? "animate-spin" : ""}`} />
                <span>{gpsScanning || geoLoading ? "Scan" : "GPS"}</span>
              </button>
            </SmartTooltip>

            <SmartTooltip content="Quick Jump & Recent Functions (⌘K)">
              <button
                type="button"
                onClick={() => window.dispatchEvent(new Event("np:open-command-palette"))}
                className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 font-sans text-xs font-medium text-emerald-200 hover:bg-emerald-500/20 transition"
                aria-label="Open Command Palette"
              >
                <MagnifyingGlass weight="duotone" className="h-3.5 w-3.5 text-emerald-400" />
                <span className="hidden sm:inline">Search</span>
                <kbd className="rounded bg-black/40 px-1 py-0.5 font-mono text-[9px] text-emerald-300">⌘K</kbd>
              </button>
            </SmartTooltip>
          </div>

          <div className="flex items-center gap-1.5">
            <select
              data-no-translate="true"
              aria-label="Select Language or Nigerian Dialect"
              value={lang}
              onChange={(e) => setLang(e.target.value as typeof lang)}
              className="rounded-xl border border-cyan-500/35 bg-slate-900/90 px-2 py-1 font-mono text-[10px] font-bold text-cyan-200 focus:border-cyan-400 focus:outline-none"
            >
              <option value="EN">🗣️ English</option>
              <option value="PIDGIN">🗣️ Pidgin</option>
              <option value="HAUSA">🗣️ Hausa</option>
              <option value="YORUBA">🗣️ Yorùbá</option>
              <option value="IGBO">🗣️ Igbo</option>
            </select>
          </div>
        </div>

        {/* Collapsible Animated Controls & Area Drawer */}
        <AnimatePresence initial={false}>
          {headerControlsOpen && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              className="overflow-hidden border-t border-white/10 pt-2 space-y-2"
            >
              {/* Explicit State & Local Government (LGA) Dropdown Selector */}
              <div className="flex w-full flex-wrap items-center gap-1.5 rounded-xl border border-cyan-500/25 bg-slate-900/75 px-2 py-1.5">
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
                  {!topState && <option value="">Select State...</option>}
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
                  {!topStateEntry && <option value="">Select LGA...</option>}
                  {(topStateEntry?.lgas ?? []).map((lga) => (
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

              <div className="flex flex-wrap items-center gap-1.5">
                <ThemeStudioPopover
                  displayMode={displayMode}
                  resolvedTheme={resolvedTheme}
                  autoReason={autoReason}
                  highContrast={highContrast}
                  onSelectMode={setDisplayMode}
                  onToggleContrast={() => setHighContrast((c) => !c)}
                />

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
                  <span>{isOnline ? "PWA Vault" : "Offline"}</span>
                </Link>

                <button
                  type="button"
                  onClick={async () => {
                    try {
                      if (typeof caches !== "undefined") {
                        const cache = await caches.open("naija-pulse-offline-v1");
                        const urls = [
                          "/offline",
                          "/api/pulse",
                          "/api/commodity-prices",
                          `/api/news?state=${encodeURIComponent(locationIntel?.state || "Nigeria")}&limit=6`,
                          ...(locationIntel?.lat != null && locationIntel?.lng != null
                            ? [`/api/location-intel?lat=${locationIntel.lat}&lng=${locationIntel.lng}`]
                            : []),
                        ];
                        await Promise.allSettled(urls.map((u) => cache.add(u)));
                      }
                      toast.success("Saved for Offline Access", {
                        description: "Local intel, market prices & emergency numbers cached.",
                      });
                    } catch {
                      toast.error("Offline cache unavailable in this browser");
                    }
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/20 transition"
                >
                  <span>Save Offline</span>
                </button>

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
                  <span>{sfxOn ? "SFX On" : "Muted"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setDataSaver(!dataSaver)}
                  className={`inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 font-mono text-[10px] font-bold transition ${
                    dataSaver
                      ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
                      : "border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
                  }`}
                  title="Toggle 3G Lite Data-Saver mode for slow connections"
                >
                  <span>{dataSaver ? "⚡ 3G Lite: ON" : "⚡ 3G Lite"}</span>
                </button>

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

                <button
                  type="button"
                  onClick={() => setHoverTips((v) => !v)}
                  title="Toggle quick-tip hover previews across all buttons"
                  className={`rounded-xl border px-2.5 py-1.5 font-mono text-[10px] font-bold transition ${
                    hoverTips
                      ? "border-cyan-400 bg-cyan-500/20 text-cyan-100 shadow"
                      : "border-white/10 bg-white/5 text-slate-300 hover:text-white"
                  }`}
                >
                  {hoverTips ? "💡 Hover Tips: ON" : "💡 Hover Tips: OFF"}
                </button>

                <button
                  type="button"
                  onClick={() => setToolsOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 font-sans text-xs font-medium text-zinc-200 hover:bg-white/10 transition"
                  aria-label="Smart Tools"
                >
                  <Wrench weight="duotone" className="h-3.5 w-3.5 text-amber-300" />
                  <span>Tools</span>
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      <main
        onTouchStart={(e) => {
          const t = e.touches[0];
          if (t) touchStartRef.current = { x: t.clientX, y: t.clientY, scrollY: window.scrollY };
        }}
        onTouchEnd={(e) => {
          const start = touchStartRef.current;
          const t = e.changedTouches[0];
          touchStartRef.current = null;
          if (!start || !t) return;
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          // Pull-to-refresh when at top of page
          if (start.scrollY <= 5 && dy > 110 && Math.abs(dx) < 60) {
            if (navigator.vibrate) navigator.vibrate(15);
            toast.info("Refreshing local coordinate telemetry...");
            void handleDetectGps();
          }
        }}
        className="relative z-10 mx-auto w-full max-w-7xl min-w-0 space-y-6 pb-4"
      >
        <PwaInstallBanner />

        {/* BOLD TOP GREETING, BRIEF EXPLANATION & iOS QUICK GUIDE */}
        {(() => {
          const nonNigeria = (v?: string | null) =>
            v && v.trim().toLowerCase() !== "nigeria" ? v.trim() : "";
          const activeStateName = nonNigeria(locationIntel?.state) || nonNigeria(topState);
          const activeTownName =
            nonNigeria(locationIntel?.town) ||
            nonNigeria(locationIntel?.lga) ||
            nonNigeria(locationIntel?.city) ||
            nonNigeria(topLga) ||
            activeStateName;
          const hasLocation = Boolean(activeStateName || activeTownName);
          const wxSummary =
            locationIntel?.weather?.temperatureC != null
              ? `${locationIntel.weather.temperatureC}°C · AQI ${locationIntel.airQuality?.usAqi ?? "--"}`
              : undefined;
          const peakRain = (locationIntel?.weather?.rainRadar ?? []).reduce((m, r) => Math.max(m, r.prob), 0);
          const advisoryLine =
            lang === "PIDGIN"
              ? locationIntel?.weatherAdvisory?.pidginSummary || locationIntel?.weatherAdvisory?.summary
              : locationIntel?.weatherAdvisory?.summary;
          const vibe = buildDailyVibeCard({
            state: activeStateName,
            town: activeTownName,
            weatherSummary: wxSummary,
          });
          return (
        <FlyInCard>
        <section className="bento-card liquid-shimmer relative overflow-hidden border-emerald-500/35 bg-gradient-to-br from-slate-950/90 via-[#08192d]/90 to-emerald-950/35 p-3 sm:p-4 space-y-2.5">
          <HeroWeatherScene
            watHour={new Date(Date.now() + 3_600_000).getUTCHours()}
            rainProb={peakRain}
            aqi={locationIntel?.airQuality?.usAqi ?? 60}
            solarWm2={locationIntel?.weather?.solarWm2 ?? 350}
            temperatureC={locationIntel?.weather?.temperatureC ?? null}
          />
          {/* Tier 1: Greetings & Primary Actions First (Before All Pillars) */}
          <div className="relative z-10 flex flex-col md:flex-row md:items-start md:justify-between gap-2.5">
            <div className="space-y-1.5 w-full md:min-w-[240px] md:flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-sans text-xl sm:text-3xl font-extrabold tracking-tight text-white text-balance">
                  {(() => {
                    if (lang === "HAUSA") return "Sannu · Barka da rana!";
                    if (lang === "YORUBA") return "Pẹ̀lẹ́ o · Ẹ káàsán!";
                    if (lang === "IGBO") return "Ndewo · Ehihie ọma!";
                    if (lang === "PIDGIN") return "How far · Good afternoon!";
                    return vibe.localGreeting;
                  })()}
                  {(headerUser || activeTownName) && (
                    <>
                      {" "}
                      <span className="text-emerald-300">
                        {headerUser ? `@${headerUser.username.replace(/^@+/, "")}` : activeTownName}!
                      </span>
                    </>
                  )}
                </h1>
                {hasLocation && (
                  <div className="flex flex-wrap items-center gap-1.5 max-w-full">
                    <span className="ios-squircle inline-flex flex-wrap items-center gap-1 max-w-full whitespace-normal break-words leading-snug border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 font-mono text-[11px] sm:text-xs font-bold text-cyan-200">
                      📍 {(() => {
                        const coordKey = locationIntel ? `np_pinned_street_${locationIntel.lat.toFixed(3)}_${locationIntel.lng.toFixed(3)}` : "";
                        const pinned = typeof window !== "undefined" && coordKey ? localStorage.getItem(coordKey) : "";
                        const exact = pinned || locationIntel?.pinpoint || activeTownName;
                        return exact.toLowerCase().includes(activeTownName.toLowerCase())
                          ? `${exact}, ${vibe.state}`
                          : `${exact} · ${activeTownName}, ${vibe.state}`;
                      })()} · {vibe.slogan}
                    </span>
                    {locationIntel && (
                      <button
                        type="button"
                        onClick={() => {
                          const coordKey = `np_pinned_street_${locationIntel.lat.toFixed(3)}_${locationIntel.lng.toFixed(3)}`;
                          const cur = localStorage.getItem(coordKey) || "";
                          const next = window.prompt("Pin your exact street / close (e.g. No. 1 Pina Close, Owerri Road):", cur);
                          if (next !== null) {
                            if (next.trim()) localStorage.setItem(coordKey, next.trim());
                            else localStorage.removeItem(coordKey);
                            window.location.reload();
                          }
                        }}
                        className="rounded-full border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[10px] text-slate-300 hover:border-cyan-400/45 hover:text-white transition"
                        title="Pin your exact residential street or close if unmapped on OpenStreetMap"
                      >
                        📌 Pin Street
                      </button>
                    )}
                  </div>
                )}
              </div>
              {hasLocation && (locationIntel?.adjoiningLocations?.length ?? 0) > 0 && (
                <div className="flex flex-wrap items-center gap-1 font-mono text-[10px] text-slate-300">
                  <span className="text-emerald-300 font-bold">Adjoining:</span>
                  {locationIntel!.adjoiningLocations!.slice(0, 7).map((adj) => (
                    <span
                      key={adj}
                      className="rounded-md border border-white/10 bg-white/[0.04] px-1.5 py-0.5 text-slate-200 break-words max-w-full"
                    >
                      {adj}
                    </span>
                  ))}
                </div>
              )}
              {hasLocation && (
                <p className="font-sans text-xs font-medium text-amber-200/90">
                  {locationIntel?.weatherAdvisory?.headline || "Daily Advisory"} —{" "}
                  <span className="text-slate-300">{vibe.cityPrideLine}</span>
                </p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 min-w-0 max-w-full">
              <SpeakButton
                text={(() => {
                  const nw = locationIntel?.nationwideIntel;
                  const topHeadline = filteredNews[0]?.title ? `Top headline: ${filteredNews[0].title}.` : "";
                  const discoLine = nw?.disco ? `Power provider is ${nw.disco.name}.` : "";
                  const bankLine = nw?.civicSchedule ? `Banks and government offices are ${nw.civicSchedule.bankGovLabel}.` : "";
                  const airLine = nw?.nearestAirport ? `Nearest airport ${nw.nearestAirport.name} visibility is ${nw.nearestAirport.flightRisk}.` : "";
                  return `${vibe.localGreeting} ${vibe.englishPidginGreeting} Daily 30-second briefing for ${activeTownName}, ${vibe.state}. Temperature is ${locationIntel?.weather?.temperatureC ?? "--"} degrees Celsius, Air Quality Index ${locationIntel?.airQuality?.usAqi ?? "--"}. ${advisoryLine || ""} ${discoLine} ${bankLine} ${airLine} Dollar rate is ${liveSnap.fx.usdNgn} Naira. ${topHeadline}`;
                })()}
              />
              <button
                type="button"
                onClick={() => setAlertsModalOpen(true)}
                className="ios-squircle inline-flex items-center gap-1.5 border border-amber-400/45 bg-amber-500/20 px-2.5 sm:px-3 py-1.5 font-mono text-[11px] sm:text-xs font-bold text-amber-100 hover:bg-amber-500/30 transition whitespace-nowrap"
              >
                🔔 {tStrings(lang).topAlertsLabel} ({Object.values(alertPriorities).filter(Boolean).length}/6)
              </button>
              <a
                href={`https://wa.me/?text=${encodeURIComponent(vibe.whatsappShareText)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="ios-squircle inline-flex items-center gap-1.5 border border-emerald-400/45 bg-emerald-500/20 px-2.5 sm:px-3 py-1.5 font-mono text-[11px] sm:text-xs font-bold text-emerald-100 hover:bg-emerald-500/30 whitespace-nowrap"
              >
                ✨ {tStrings(lang).shareVibeLabel}
              </a>
            </div>
          </div>

          {/* Tier 2: Plain-Language Animated Motion Icon Strip (Easy for Everyone) */}
          {hasLocation && (() => {
            const temp = locationIntel?.weather?.temperatureC;
            const aqi = locationIntel?.airQuality?.usAqi;
            const solar = locationIntel?.weather?.solarWm2;
            const heatLabel = temp == null ? "Weather" : temp >= 32 ? "Hot Sun" : temp >= 24 ? "Warm" : "Cool";
            const airLabel = aqi == null ? "Air Check" : aqi > 150 ? "Dusty · Mask" : aqi > 100 ? "Fair Air" : "Clean Air";
            const rainLabel = peakRain >= 40 ? "Rain Likely" : "No Rain";
            const solarLabel = solar == null ? "Solar" : solar >= 450 ? "Good Solar" : "Low Sun";
            const fxRounded = Math.round(Number(liveSnap.fx.usdNgn) || 0).toLocaleString();
            return (
              <div className="relative z-10 flex flex-wrap items-center gap-1.5 font-sans text-[11px] font-bold">
                <span className="inline-flex items-center gap-1 rounded-full border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-0.5 text-cyan-100">
                  <motion.span animate={{ scale: [1, 1.2, 1] }} transition={{ duration: 2.2, repeat: Infinity }}>
                    <Thermometer className="h-3.5 w-3.5 text-cyan-300" />
                  </motion.span>
                  <span>{heatLabel}</span>
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 ${
                    (aqi ?? 0) > 150
                      ? "border-rose-400/45 bg-rose-500/15 text-rose-100"
                      : "border-emerald-400/35 bg-emerald-500/15 text-emerald-100"
                  }`}
                >
                  <motion.span animate={{ x: [0, 2, -2, 0] }} transition={{ duration: 2.4, repeat: Infinity }}>
                    <Wind className={`h-3.5 w-3.5 ${(aqi ?? 0) > 150 ? "text-rose-300" : "text-emerald-300"}`} />
                  </motion.span>
                  <span>{airLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/35 bg-sky-500/15 px-2.5 py-0.5 text-sky-100">
                  <motion.span animate={{ y: [0, -1.5, 0] }} transition={{ duration: 2, repeat: Infinity }}>
                    {peakRain >= 40 ? <CloudRain className="h-3.5 w-3.5 text-sky-300" /> : <CloudSun className="h-3.5 w-3.5 text-sky-300" />}
                  </motion.span>
                  <span>{rainLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/35 bg-amber-500/15 px-2.5 py-0.5 text-amber-100">
                  <motion.span animate={{ rotate: 360 }} transition={{ duration: 10, repeat: Infinity, ease: "linear" }}>
                    <Sun className="h-3.5 w-3.5 text-amber-300" />
                  </motion.span>
                  <span>{solarLabel}</span>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-emerald-100">
                  <Banknote className="h-3.5 w-3.5 text-emerald-300" />
                  <span>$1=₦{fxRounded}</span>
                </span>
                <a
                  href="tel:112"
                  className="inline-flex items-center gap-1 rounded-full border border-rose-400/40 bg-rose-500/15 px-2.5 py-0.5 text-rose-100 hover:bg-rose-500/25 transition"
                >
                  <motion.span animate={{ scale: [1, 1.18, 1] }} transition={{ duration: 1.4, repeat: Infinity }}>
                    <PhoneCall className="h-3 w-3 text-rose-300" />
                  </motion.span>
                  <span>SOS 112</span>
                </a>
                <button
                  type="button"
                  onClick={() => setWeatherModalOpen(true)}
                  className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-slate-200 hover:border-cyan-400/45 hover:text-white transition"
                >
                  More ↗
                </button>
              </div>
            );
          })()}

          {/* Tier 3: Welcome Back Continuity + Sign Up + Tour Guide */}
          <div className="relative z-10 space-y-2.5">
            {welcomeIntel && (
              <div className="ios-squircle border border-cyan-500/25 bg-cyan-950/20 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                <div className="space-y-0.5 min-w-[220px] flex-1">
                  <div className="font-mono text-[10px] font-bold uppercase text-cyan-300">
                    ✨ {welcomeIntel.hasHistory ? tStrings(lang).welcomeBackLabel : `${tStrings(lang).dailyIntelLabel} · ${welcomeIntel.topInterest}`}
                  </div>
                  <p className="font-sans text-xs sm:text-sm text-slate-100 leading-snug">
                    {welcomeIntel.motivation}
                  </p>
                  {welcomeIntel.hasHistory && (
                    <p className="font-mono text-[11px] text-emerald-300 pt-0.5">
                      Last: <span className="font-bold text-white">{welcomeIntel.resumeLabel}</span>
                    </p>
                  )}
                </div>
                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  {welcomeIntel.hasHistory && (
                    <button
                      type="button"
                      onClick={() => document.querySelector(welcomeIntel.resumeSelector)?.scrollIntoView({ behavior: "smooth" })}
                      className="rounded-xl border border-cyan-400/50 bg-cyan-400/20 px-3 py-1.5 font-mono text-[11px] font-bold text-cyan-100 hover:bg-cyan-400/35 transition"
                    >
                      {tStrings(lang).continueLabel} →
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setDailyIntelModalOpen(true)}
                    className="rounded-xl border border-emerald-400/45 bg-emerald-500/15 px-3 py-1.5 font-mono text-[11px] font-bold text-emerald-100 hover:bg-emerald-500/30 transition"
                  >
                    ⚡ {tStrings(lang).dailyIntelLabel} ({dailyInsights.length || 3})
                  </button>
                </div>
              </div>
            )}
            {!headerUser && (
              <div className="ios-squircle border border-emerald-400/35 bg-emerald-500/12 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
                <p className="min-w-[220px] flex-1 font-sans text-xs sm:text-sm leading-snug text-emerald-50">
                  👋 {tStrings(lang).signUpCta}
                </p>
                <button
                  type="button"
                  onClick={() => setAuthOpen(true)}
                  className="shrink-0 rounded-xl bg-emerald-400 px-3.5 py-1.5 font-sans text-xs font-extrabold text-slate-950 hover:bg-emerald-300 transition shadow"
                >
                  ✨ {tStrings(lang).signUpFreeBtn}
                </button>
              </div>
            )}
            {hasLocation && (
              <LocationTourGuideBanner
                currentState={activeStateName}
                currentTown={activeTownName}
              />
            )}
            <WeatherIntelModal
              open={weatherModalOpen}
              onClose={() => setWeatherModalOpen(false)}
              intel={locationIntel}
              townName={activeTownName}
              stateName={vibe.state}
              slogan={vibe.slogan}
              prideLine={vibe.cityPrideLine}
              lang={lang}
            />
            {alertsModalOpen && typeof document !== "undefined" &&
              createPortal(
                <div
                  className="fixed inset-0 z-[999] flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
                  onClick={() => setAlertsModalOpen(false)}
                >
                  <div
                    className="w-full max-w-md max-h-[88vh] overflow-y-auto rounded-3xl border border-amber-400/35 bg-slate-950 p-5 shadow-2xl space-y-4"
                    onClick={(e) => e.stopPropagation()}
                  >
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <h3 className="font-sans text-sm font-extrabold text-white">🔔 My Top Alert Priorities</h3>
                      <p className="font-mono text-[10px] text-amber-300">
                        Choose which live Nigerian alerts pop up for you
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAlertsModalOpen(false)}
                      className="rounded-xl border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-xs text-slate-300 hover:text-white"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                    {(
                      [
                        ["news", "📰 Viral News"],
                        ["weather", "🌦️ Weather Shift"],
                        ["sports", "⚽ Live Scores"],
                        ["market", "💱 FX & Prices"],
                        ["civic", "🏛️ State & LGA"],
                        ["faith", "🙏 Faith & Hourly"],
                      ] as Array<[AlertTopicKey, string]>
                    ).map(([k, label]) => (
                      <button
                        key={k}
                        type="button"
                        onClick={() => setAlertPriorities(toggleAlertTopic(k).alertTopics)}
                        className={`rounded-xl border px-3 py-2.5 text-left font-bold transition ${
                          alertPriorities[k]
                            ? "border-emerald-400/55 bg-emerald-500/20 text-emerald-100"
                            : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
                        }`}
                      >
                        {alertPriorities[k] ? "✓ " : ""}
                        {label}
                      </button>
                    ))}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setAlertsModalOpen(false);
                          setNotifOpen(true);
                        }}
                        className="rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-2 font-mono text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
                      >
                        Open Alert Inbox →
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          const headline = filteredNews[0]?.title || "Live Nigerian Weather, FX & Local Updates";
                          const title = `🚨 Naija Pulse Briefing · ${activeTownName || "Nigeria"}`;
                          const body = `${headline}${locationIntel?.weather?.temperatureC != null ? ` · ${locationIntel.weather.temperatureC}°C` : ""}`;
                          try {
                            await fetch("/api/push/briefing", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ title, body }),
                            }).catch(() => null);
                            if ("Notification" in window) {
                              let perm = Notification.permission;
                              if (perm === "default") perm = await Notification.requestPermission();
                              if (perm === "granted") {
                                const swReg = await navigator.serviceWorker?.getRegistration().catch(() => null);
                                if (swReg?.showNotification) {
                                  await swReg.showNotification(title, { body, icon: "/icon.svg" });
                                } else {
                                  new Notification(title, { body, icon: "/icon.svg" });
                                }
                              }
                            }
                            pushToast(title, body, "emerald");
                          } catch {}
                        }}
                        className="rounded-xl border border-emerald-400/45 bg-emerald-500/20 px-3 py-2 font-mono text-xs font-bold text-emerald-100 hover:bg-emerald-500/30"
                      >
                        🔔 Test Push Briefing
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAlertsModalOpen(false)}
                      className="rounded-xl bg-amber-400 px-4 py-2 font-mono text-xs font-bold text-slate-950 hover:bg-amber-300"
                    >
                      Done
                    </button>
                  </div>
                </div>
              </div>,
              document.body
            )}
            {dailyIntelModalOpen && welcomeIntel && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
                onClick={() => setDailyIntelModalOpen(false)}
              >
                <div
                  className="w-full max-w-2xl rounded-3xl border border-emerald-400/35 bg-slate-950 p-5 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-between border-b border-white/10 pb-3">
                    <div>
                      <h3 className="font-sans text-sm font-extrabold text-white">⚡ Quick Jump &amp; Daily Life Intelligence</h3>
                      <p className="font-mono text-[10px] text-emerald-300">
                        {welcomeIntel.hasHistory
                          ? `Last interaction: ${welcomeIntel.resumeLabel}`
                          : "Jump directly to any section or check today's proactive advisories"}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDailyIntelModalOpen(false)}
                      className="rounded-xl border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-xs text-slate-300 hover:text-white"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="space-y-2">
                    <div className="font-mono text-[10px] font-bold uppercase text-cyan-300">Go directly to:</div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {welcomeIntel.directSections.map((sec) => (
                        <button
                          key={sec.key}
                          type="button"
                          onClick={() => {
                            recordInteraction({ kind: "SECTION", label: sec.label, selector: sec.selector });
                            setDailyIntelModalOpen(false);
                            document.querySelector(sec.selector)?.scrollIntoView({ behavior: "smooth" });
                          }}
                          className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 font-mono text-xs font-semibold text-slate-100 hover:border-cyan-400/50 hover:bg-cyan-500/15 transition"
                        >
                          <span>{sec.icon}</span>
                          <span>{sec.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                  {dailyInsights.length > 0 && (
                    <div className="space-y-2 pt-2 border-t border-white/10">
                      <div className="font-mono text-[10px] font-bold uppercase text-emerald-300">
                        Today&apos;s Proactive Nigerian Daily Life Advisories
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                        {dailyInsights.map((ins) => (
                          <button
                            key={ins.id}
                            type="button"
                            onClick={() => {
                              recordInteraction({ kind: "SECTION", label: ins.title, selector: ins.selector });
                              setDailyIntelModalOpen(false);
                              document.querySelector(ins.selector)?.scrollIntoView({ behavior: "smooth" });
                            }}
                            className="text-left rounded-xl border border-white/10 bg-slate-900/75 p-3 hover:border-emerald-400/45 hover:bg-slate-900 transition space-y-1.5"
                          >
                            <div className="font-mono text-[11px] font-bold text-emerald-300">
                              {ins.icon} {ins.title}
                            </div>
                            <p className="font-sans text-xs text-slate-300 leading-snug">{ins.summary}</p>
                            <span className="inline-block font-mono text-[10px] font-bold text-cyan-300">
                              {ins.actionLabel} →
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* iOS-Style Squircle 4-Step Quick Guide with Gen-Z Spring Jump & Rotate */}
          <div className="relative z-10 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 pt-1">
            {[
              {
                icon: "📍",
                title: "1. My Area & Farm",
                sub: "Weather, Flood & Worship",
                bg: "from-cyan-500/25 to-blue-600/20 border-cyan-400/35",
                action: () => document.querySelector("#sec-local")?.scrollIntoView({ behavior: "smooth" }),
              },
              {
                icon: "🔊",
                title: easyMode ? "2. Voice Guide: ON" : "2. Tap to Listen",
                sub: "Easy Voice for Everyone",
                bg: "from-emerald-500/25 to-teal-600/20 border-emerald-400/35",
                action: () => setEasyMode((v) => !v),
              },
              {
                icon: "🌾",
                title: "3. Market & Jobs",
                sub: "Verified Prices & Quick Apply",
                bg: "from-amber-500/25 to-orange-600/20 border-amber-400/35",
                action: () => document.querySelector("#sec-market")?.scrollIntoView({ behavior: "smooth" }),
              },
              {
                icon: "🚑",
                title: "4. 112 / 122 SOS",
                sub: "24/7 Rapid Response",
                bg: "from-rose-500/25 to-pink-600/20 border-rose-400/35",
                action: () => document.querySelector("#sec-sos")?.scrollIntoView({ behavior: "smooth" }),
              },
            ].map((item, idx) => (
              <JumpTile
                key={item.title}
                delay={idx * 0.06}
                onClick={item.action}
                className={`ios-squircle flex items-center gap-3 border bg-gradient-to-br ${item.bg} p-3 text-left`}
              >
                <RotatingIcon className="h-10 w-10 shrink-0 rounded-xl bg-white/10 text-xl shadow-inner">
                  {item.icon}
                </RotatingIcon>
                <div className="min-w-0">
                  <div className="font-sans text-sm font-bold leading-snug text-white">{item.title}</div>
                  <div className="font-mono text-xs leading-snug text-slate-200">{item.sub}</div>
                </div>
              </JumpTile>
            ))}
          </div>
        </section>
        </FlyInCard>
          );
        })()}

        <UserCustomizeBar
          activeDeck={activeDeck}
          onSelectDeck={setActiveDeck}
          order={pillarOrder}
          hidden={hiddenPillars}
          onChangeOrder={updatePillarOrder}
          onToggleHidden={toggleHiddenPillar}
          onReset={resetPillarCustomization}
        />

        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={activeDeck}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
            className="space-y-6 min-w-0"
          >
        {pillarOrder.map((pid) => {
          if (activeDeck !== "ALL" && activeDeck !== pid) return null;
          if (activeDeck === "ALL" && hiddenPillars.includes(pid)) return null;
          if (pid === "PA") {
            return (
              <motion.section
                key="PA"
                id="sec-state"
                initial={{ opacity: 0.94, y: 6 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.01 }}
                transition={{ duration: 0.14, ease: "easeOut" }}
                className="scroll-mt-6 space-y-3.5 min-w-0"
              >
                <div className="ios-squircle border border-cyan-500/25 bg-cyan-950/20 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="font-mono text-xs font-extrabold uppercase text-cyan-300">
                      🏛️ 3. YOUR STATE ({locationIntel?.state || topState || "NIGERIA"})
                    </div>
                    <p className="font-sans text-xs text-slate-200">
                      Your Governor, State Capital, Commissioners, Big Companies &amp; Ask AI anything.
                    </p>
                  </div>
                </div>
                <StateShowcaseHub onOpenReader={setReaderTarget} />
                <StateAskEngine onOpenReader={setReaderTarget} />
              </motion.section>
            );
          }
          if (pid === "LOCAL") {
            return (
        <section key="LOCAL" id="sec-local" className="scroll-mt-6 space-y-3.5 min-w-0">
          <div className="ios-squircle border border-emerald-500/25 bg-emerald-950/20 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="font-mono text-xs font-extrabold uppercase text-emerald-300">
                📍 1. RIGHT HERE WHERE YOU ARE ({locationIntel?.town || locationIntel?.city || topLga || "YOUR SPOT"})
              </div>
              <p className="font-sans text-xs text-slate-200">
                Sun, rain, roadblocks, nearby hospitals/markets &amp; what people around you see right now.
              </p>
            </div>
          </div>
          <motion.div
            initial={{ opacity: 0.94, y: 6 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.01 }}
            transition={{ duration: 0.14, ease: "easeOut" }}
          >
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
          </motion.div>
          <motion.div
            initial={{ opacity: 0.94, y: 6 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.01 }}
            transition={{ duration: 0.14, ease: "easeOut" }}
          >
            <GroundTruthBoard />
          </motion.div>
          <motion.div
            initial={{ opacity: 0.94, y: 6 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.01 }}
            transition={{ duration: 0.14, ease: "easeOut" }}
          >
            <ProminentPlaces />
          </motion.div>
          <motion.div
            initial={{ opacity: 0.94, y: 6 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.01 }}
            transition={{ duration: 0.14, ease: "easeOut" }}
          >
            <ProverbRefresh />
          </motion.div>
        </section>
            );
          }
          if (pid === "NEWS") {
            return (
        <motion.section
          key="NEWS"
          id="sec-news"
          initial={{ opacity: 0.94, y: 6 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.01 }}
          transition={{ duration: 0.14, ease: "easeOut" }}
          className="scroll-mt-6 space-y-3.5 min-w-0"
        >
          <div className="ios-squircle border border-amber-500/25 bg-amber-950/20 px-3.5 py-2.5">
            <div className="font-mono text-xs font-extrabold uppercase text-amber-300">
              🇳🇬 4. NIGERIA &amp; WORLD NEWS (COUNTRY)
            </div>
            <p className="font-sans text-xs text-slate-200">
              What is happening across Nigeria and the world today — tap any story to read or listen.
            </p>
          </div>
          <NewsWatchRadar
            news={filteredNews}
            social={rotatedSocial}
            onOpenReader={setReaderTarget}
          />
        </motion.section>
            );
          }
          if (pid === "MARKET") {
            return (
        <motion.section
          key="MARKET"
          id="sec-market"
          initial={{ opacity: 0.94, y: 6 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.01 }}
          transition={{ duration: 0.14, ease: "easeOut" }}
          className="scroll-mt-6 space-y-3.5 min-w-0"
        >
          <div className="ios-squircle border border-emerald-500/25 bg-emerald-950/20 px-3.5 py-2.5">
            <div className="font-mono text-xs font-extrabold uppercase text-emerald-300">
              🏘️ 2. YOUR LOCAL GOVERNMENT ({locationIntel?.lga || locationIntel?.town || topLga || "LGA"})
            </div>
            <p className="font-sans text-xs text-slate-200">
              Market food &amp; fuel prices, nearby shops, pharmacies, hospitals &amp; jobs around your Local Government.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 sm:gap-3 pt-1">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-base leading-none shrink-0">💸</span>
              <h2 className="font-mono text-xs font-extrabold uppercase tracking-[0.2em] text-emerald-300 whitespace-nowrap">
                {tStrings(lang).moneyMarketTitle}
              </h2>
              <div className="hidden sm:block h-px flex-1 bg-gradient-to-r from-emerald-400/40 to-transparent" />
            </div>
            <span className="text-[10px] font-mono text-slate-400">
              Live FX · Local Commodity Prices · Verified Businesses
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
                fxRates={liveSnap.fx}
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
        </motion.section>
            );
          }
          if (pid === "MEDIA") {
            return (
        <motion.section
          key="MEDIA"
          id="sec-media"
          data-section="media-hub"
          initial={{ opacity: 0.94, y: 6 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.01 }}
          transition={{ duration: 0.14, ease: "easeOut" }}
          className="scroll-mt-6 space-y-4 min-w-0"
        >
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
        </motion.section>
            );
          }
          return (
        <motion.section
          key="SOS"
          id="sec-sos"
          data-section="emergency"
          initial={{ opacity: 0.94, y: 6 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.01 }}
          transition={{ duration: 0.14, ease: "easeOut" }}
          className="scroll-mt-6 space-y-4 min-w-0"
        >
          <EmergencyNumbersTopBar />
        </motion.section>
          );
        })}
          </motion.div>
        </AnimatePresence>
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
      <Toaster position="top-right" richColors theme={resolvedTheme === "light" ? "light" : "dark"} />
    </div>
  );
}
