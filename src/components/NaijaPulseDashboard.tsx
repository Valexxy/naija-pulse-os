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
import {
  CityTelemetry,
  FlightState,
  OpsLens,
  PulseSnapshot,
} from "@/lib/types";
import { AuthModal } from "./AuthModal";
import { CommodityPriceTracker } from "./CommodityPriceTracker";
import { BusinessDirectory } from "./BusinessDirectory";
import { ProverbRefresh } from "./ProverbRefresh";
import { DailyFacts } from "./DailyFacts";
import { EmergencyAndMemoryHub } from "./EmergencyAndMemoryHub";
import { GroundTruthBoard } from "./GroundTruthBoard";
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
    dismissToast,
    notifItems,
    alertsEnabled,
    setAlertsEnabled,
    soundEnabled,
    setSoundEnabled,
    markAllRead,
    clearAll,
  } = useNotifications();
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

  const { tickers } = useBinanceStream();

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

  const handleDetectGps = () => {
    requestDeviceLocation(() => {}, true);
  };

  return (
    <div className="min-h-screen w-full px-3 py-3 sm:px-5 sm:py-4">
      {/* Header */}
      <header className="sticky top-0 z-30 mb-4 rounded-2xl border border-slate-800/80 bg-slate-950/90 px-4 py-3 backdrop-blur-md">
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
              </div>
              <div className="flex items-center gap-2 font-mono text-[10px] text-slate-400">
                <span>WAT {lagosClock}</span>
                <span>·</span>
                <span>{watchers} online</span>
              </div>
            </div>
          </div>

          <nav className="hidden xl:flex items-center gap-3 font-mono text-[10px] font-bold uppercase text-slate-400">
            <a href="#sec-local" className="hover:text-emerald-300 transition">{lang === "PIDGIN" ? "Area" : "Local"}</a>
            <a href="#sec-globe" className="hover:text-cyan-300 transition">{lang === "PIDGIN" ? "Map" : "Globe"}</a>
            <a href="#sec-news" className="hover:text-amber-300 transition">{lang === "PIDGIN" ? "Tori" : "News"}</a>
            <a href="#sec-market-places" className="hover:text-emerald-300 transition">Market</a>
            <a href="#sec-wisdom" className="hover:text-violet-300 transition">{lang === "PIDGIN" ? "Sense" : "Wisdom"}</a>
            <a href="#sec-media" className="hover:text-pink-300 transition">{lang === "PIDGIN" ? "Gbedu" : "Media"}</a>
            <a href="#sec-swarm" className="hover:text-cyan-300 transition">Swarm</a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDetectGps}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25 transition"
              title="Detect GPS Location"
            >
              <Crosshair className={`h-3.5 w-3.5 ${geoLoading ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">GPS</span>
            </button>

            <button
              type="button"
              onClick={() => setLang(lang === "EN" ? "PIDGIN" : "EN")}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[10px] font-bold text-slate-200 hover:border-amber-400/50 transition"
            >
              <Languages className="h-3.5 w-3.5 text-amber-400" />
              {lang}
            </button>

            <button
              type="button"
              onClick={() => setNotifOpen(true)}
              className="relative rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:border-cyan-400/50 transition"
              aria-label="Notifications"
            >
              {alertsEnabled ? <Bell className="h-4 w-4 text-cyan-300" /> : <BellOff className="h-4 w-4" />}
              {notifItems.length > 0 && (
                <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-rose-500 text-[9px] font-bold text-white">
                  {notifItems.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => setToolsOpen(true)}
              className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:border-emerald-400/50 transition"
              aria-label="Smart Tools"
            >
              <Wrench className="h-4 w-4 text-emerald-300" />
            </button>

            <button
              type="button"
              onClick={() => setAuthOpen(true)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[10px] font-bold text-slate-200 hover:border-violet-400/50 transition"
            >
              <LogIn className="h-3.5 w-3.5 text-violet-300" />
              <span className="hidden sm:inline">{headerUser ? headerUser.username : "Sign In"}</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6">
        {/* 1. PREMIUM TOP GREETING + COORDINATE INTEL + DEVICE & RADAR */}
        <section className="rounded-2xl border border-emerald-500/30 bg-gradient-to-r from-slate-950 via-emerald-950/25 to-cyan-950/20 p-4 shadow-xl">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <div className="flex items-center gap-2 font-mono text-xs font-extrabold uppercase tracking-wider text-emerald-300">
                <Sparkles className="h-4 w-4 text-amber-400" />
                {(() => {
                  const hr = parseInt(lagosClock.split(":")[0] || "12", 10);
                  if (lang === "PIDGIN") {
                    if (hr < 12) return "GOOD MORNING, BOSS! HOW MARKET?";
                    if (hr < 17) return "GOOD AFTERNOON! HUSTLE DEY PAY!";
                    if (hr < 21) return "GOOD EVENING! AREA DEY CALM!";
                    return "NIGHT SHIFT! STAY SHARP & SAFE!";
                  }
                  if (hr < 12) return "GOOD MORNING — LIVE NIGERIA INTEL";
                  if (hr < 17) return "GOOD AFTERNOON — REAL-TIME PULSE";
                  if (hr < 21) return "GOOD EVENING — NIGHTFALL TELEMETRY";
                  return "LATE NIGHT OPS — 24/7 MONITORING";
                })()}
              </div>
              <p className="mt-1 font-mono text-[11px] text-slate-300">
                {locationIntel
                  ? `📍 ${locationIntel.pinpoint ? `${locationIntel.pinpoint} · ` : ""}${locationIntel.town || locationIntel.city}, ${locationIntel.lga ? `${locationIntel.lga}, ` : ""}${locationIntel.state} (${locationIntel.lat.toFixed(5)}, ${locationIntel.lng.toFixed(5)}) · ${locationIntel.weather?.temperatureC ?? "--"}°C · AQI ${locationIntel.airQuality?.usAqi ?? "--"}`
                  : `📍 ${activeCity.name} · ${activeCity.temperatureC ?? 30}°C · Detecting exact street & building...`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 font-mono text-[10px]">
              <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-200">
                💵 USD/NGN ₦{liveSnap.fx.usdNgn.toLocaleString()}
              </span>
              <span className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-cyan-200">
                ✈ {liveSnap.flights.length} {lang === "PIDGIN" ? "Aeroplane" : "Flights"}
              </span>
              <span className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-amber-200">
                📰 {filteredNews.length} {lang === "PIDGIN" ? "Hot Tori" : "Live Intel"}
              </span>
            </div>
          </div>
        </section>

        <DeviceIntelAndDailyHub
          locationLabel={geoLabel}
          hasLocation={Boolean(locationIntel)}
          intel={locationIntel}
        />

        <section id="sec-local">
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

        {/* 2. GLOBE, TELEMETRY & OPEN-SOURCE SWARM MESH */}
        <section id="sec-globe" className="space-y-3.5">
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
          <div id="sec-swarm">
            <SwarmTopologyFlow
              activeAgent={activeAgent}
              activeEdgeId={activeEdgeId}
              eventCount={eventCount}
            />
          </div>
        </section>

        {/* 3. NEWS & MULTI-SOURCE GROUND TRUTH */}
        <section id="sec-news" className="space-y-3.5">
          <NewsWatchRadar
            news={filteredNews}
            social={rotatedSocial}
            onOpenReader={setReaderTarget}
          />
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <GroundTruthBoard />
            </div>
            <div className="lg:col-span-6">
              <PresencePulse />
            </div>
          </div>
        </section>

        {/* 4. MONEY & MARKET */}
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
          <div className="lg:col-span-6">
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
          <div className="lg:col-span-6">
            <BusinessDirectory
              initialState={locationIntel?.state || "Lagos"}
              initialLocation={
                locationIntel?.lat != null && locationIntel?.lng != null
                  ? { lat: locationIntel.lat, lng: locationIntel.lng }
                  : undefined
              }
              onBusinessSelected={() => {}}
            />
          </div>
        </section>

        {/* 5. NEAREST SERVICES & PROMINENT PLACES */}
        <section className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <NearestServiceCentres radiusKm={50} />
          </div>
          <div className="lg:col-span-6">
            <ProminentPlaces />
          </div>
        </section>

        {/* 6. WISDOM & GIST */}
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
          <div className="lg:col-span-6">
            <ProverbRefresh />
          </div>
          <div className="lg:col-span-6">
            <DailyFacts />
          </div>
        </section>

        {/* 7. CULTURE, MUSIC, VIDEO & SPORTS */}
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
        <section id="sec-media" className="space-y-4">
          <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <GenZMusicSection
                radioStations={mediaData?.radioStations ?? []}
                topSongs={mediaData?.topSongs ?? []}
                activeState={locationIntel?.state || "Lagos"}
                activeTown={locationIntel?.town || locationIntel?.city || "Lagos"}
                onOpenReader={setReaderTarget}
              />
            </div>
            <div className="lg:col-span-6">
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

        {/* 8. VIRAL, OPPORTUNITIES, DEVICE INTEL & SWARM */}
        <ViralIntelligenceHub onOpenReader={setReaderTarget} />

        <RemoteAndOpportunitiesHub
          hustles={liveSnap.hustles}
          activeState={locationIntel?.state || "Lagos"}
          activeCity={locationIntel?.town || locationIntel?.city || "Lagos"}
          onOpenReader={setReaderTarget}
        />
      </main>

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
    </div>
  );
}
