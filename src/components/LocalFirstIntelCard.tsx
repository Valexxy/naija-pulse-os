"use client";

import { speakAloud, stopSpeaking } from "@/lib/tts";

import {
  CloudRain,
  Crosshair,
  Loader2,
  MapPin,
  Mic,
  Navigation,
  Newspaper,
  RotateCcw,
  Search,
  Share2,
  Smartphone,
  Sun,
  Sunrise,
  Sunset,
  Thermometer,
  Volume2,
  Wind,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { NIGERIA_37_STATES } from "@/lib/nigeria-states";
import { VisitorGuideCard } from "@/components/VisitorGuideCard";
import { SatelliteAndTrafficCard } from "@/components/SatelliteAndTrafficCard";
import { LangMode } from "@/lib/types";
import { ReaderTarget } from "./InAppReaderModal";
import { ReceiptShareButton } from "./ReceiptShareButton";
import { SpeakButton } from "./SpeakButton";
import { useAuth } from "@/contexts";
import { resilientPost } from "@/lib/offline-sync";
import { pulseBus } from "@/lib/pulse-event-bus";

export interface LocationIntelData {
  lat: number;
  lng: number;
  displayName: string;
  pinpoint?: string;
  adjoiningLocations?: string[];
  street: string;
  neighbourhood: string;
  town?: string;
  lga: string;
  city: string;
  state: string;
  country: string;
  weather: {
    temperatureC: number | null;
    apparentTemperatureC?: number | null;
    humidity: number | null;
    windKmh: number | null;
    solarWm2: number | null;
    uvIndex: number | null;
    visibilityKm?: number | null;
    sunrise?: string;
    sunset?: string;
    rainRadar?: Array<{ time: string; prob: number; mm: number }>;
  };
  nationwideIntel?: {
    nearestAirport: {
      code: string;
      name: string;
      distKm: number;
      visibilityKm: number | null;
      flightRisk: "CLEAR" | "HAZY" | "LOW VISIBILITY";
    };
    outdoorSafety: string;
    postHarvestAdvisory?: string;
    disco?: { name: string; fullName: string; support: string };
    energy?: { lpg12kgNgn: number; dieselNgn: number; petrolNgn: number };
    stateClub?: { name: string; stadium: string };
    legalAidPhone?: string;
    civicSchedule: {
      isHoliday: boolean;
      holidayName: string | null;
      isWeekend: boolean;
      bankGovOpen: boolean;
      bankGovLabel: string;
      bankGovHours: string;
    };
  };
  weatherAdvisory?: {
    headline: string;
    summary: string;
    pidginSummary: string;
    tips: string[];
    severity: "NORMAL" | "CAUTION" | "ALERT";
  };
  airQuality: {
    pm25: number | null;
    usAqi: number | null;
  };
  nearbyPlaces: Array<{ title: string; distM: number; url: string }>;
  localNews: Array<{
    title: string;
    source: string;
    url: string;
    timeAgo?: string;
    watTime?: string;
  }>;
}

interface GeoTownItem {
  name: string;
  lat?: number;
  lng?: number;
  kind: string;
}

interface GeoAreaItem {
  name: string;
  lat: number;
  lng: number;
  kind: string;
  category?: string;
  distM: number;
  phone?: string;
  openingHours?: string;
}

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function LocalFirstIntelCard({
  intel,
  loading,
  sourceLabel,
  lang,
  onGpsDetect,
  onSearchPlace,
  onSelectState,
  onPinCoords,
  onOpenPhoneBeam,
  onResetLocation,
  onOpenReader,
}: {
  intel: LocationIntelData | null;
  loading: boolean;
  sourceLabel: string;
  lang: LangMode;
  onGpsDetect: () => void;
  onSearchPlace: (q: string) => void;
  onSelectState: (stateName: string) => void;
  onPinCoords: (lat: number, lng: number, label: string) => void;
  onOpenPhoneBeam: () => void;
  onResetLocation: () => void;
  onOpenReader: (target: ReaderTarget) => void;
}) {
  const [placeInput, setPlaceInput] = useState("");
  const [showAllLocalNews, setShowAllLocalNews] = useState(false);
  const [newsDaysAgo, setNewsDaysAgo] = useState<number | null>(null);
  const [archiveNews, setArchiveNews] = useState<LocationIntelData["localNews"] | null>(null);
  const [archiveLoading, setArchiveLoading] = useState(false);
  const [geoTowns, setGeoTowns] = useState<GeoTownItem[]>([]);
  const [geoAreas, setGeoAreas] = useState<GeoAreaItem[]>([]);
  const [geoHierarchyLoading, setGeoHierarchyLoading] = useState(false);
  const [pulseRadius, setPulseRadius] = useState<number>(5);
  const [nearbyScouts, setNearbyScouts] = useState<number>(0);
  const [areaFilter, setAreaFilter] = useState<string>("all");
  const [showAreaExplorer, setShowAreaExplorer] = useState(false);
  const [routeEta, setRouteEta] = useState<{
    target: string;
    distanceKm: number;
    durationMin: number;
    engine: string;
    phone?: string;
    alternatives?: Array<{ label: string; distanceKm: number; durationMin: number }>;
  } | null>(null);
  const [listeningVoice, setListeningVoice] = useState(false);
  const [speakingNews, setSpeakingNews] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const vibrateTap = () => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate(10);
    }
  };

  const handleVoiceSearch = () => {
    if (typeof window === "undefined") return;
    const SpeechRec =
      (window as unknown as { SpeechRecognition?: new () => unknown; webkitSpeechRecognition?: new () => unknown })
        .SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: new () => unknown }).webkitSpeechRecognition;
    if (!SpeechRec) return;
    const rec = new SpeechRec() as {
      lang: string;
      interimResults: boolean;
      onresult: (e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void;
      onerror: () => void;
      onend: () => void;
      start: () => void;
    };
    rec.lang = "en-NG";
    rec.interimResults = false;
    setListeningVoice(true);
    rec.onresult = (e) => {
      const text = e.results?.[0]?.[0]?.transcript?.trim();
      if (text) {
        setPlaceInput(text);
        onSearchPlace(text);
      }
    };
    rec.onerror = () => setListeningVoice(false);
    rec.onend = () => setListeningVoice(false);
    rec.start();
  };

  useEffect(() => {
    setNewsDaysAgo(null);
    setArchiveNews(null);
  }, [intel?.lat, intel?.lng, intel?.state]);

  const [ruralTruth, setRuralTruth] = useState<{
    coordinate: { lat: number; lng: number; h3Cell: string };
    flood: { riverDischarge: number | null; risk: "LOW" | "MODERATE" | "HIGH" };
    agro: { soilMoisture: number | null; soilTempC: number | null; rain3dMm: number; waterStress?: string; advisory: string };
    infrastructure12km: {
      counts: { health: number; markets: number; schools: number; water: number; fuel: number; transit?: number; police?: number };
      nearest: Array<{ name: string; kind: string; distKm: number; address?: string; phone?: string; hours?: string; lat?: number; lng?: number }>;
    };
    verifiedClaimsCount: number;
  } | null>(null);
  const { user } = useAuth();
  const [ruralConfirmNotice, setRuralConfirmNotice] = useState<string | null>(null);
  const [infraFilter, setInfraFilter] = useState<string | null>(null);

  useEffect(() => {
    if (!intel?.lat || !intel?.lng) return;
    const ctrl = new AbortController();
    fetch(
      `/api/rural-truth?lat=${intel.lat}&lng=${intel.lng}&state=${encodeURIComponent(intel.state)}&lga=${encodeURIComponent(intel.lga)}&town=${encodeURIComponent(intel.town || intel.city)}`,
      { signal: ctrl.signal }
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ok) setRuralTruth(d);
      })
      .catch(() => {});
    return () => ctrl.abort();
  }, [intel?.lat, intel?.lng, intel?.state, intel?.lga, intel?.town, intel?.city]);

  const handleSelectNewsDay = async (day: number | null) => {
    vibrateTap();
    setNewsDaysAgo(day);
    if (day === null || !intel) {
      setArchiveNews(null);
      return;
    }
    setArchiveLoading(true);
    try {
      const res = await fetch(
        `/api/location-intel?lat=${intel.lat}&lng=${intel.lng}&newsDaysAgo=${day}`
      );
      if (res.ok) {
        const d = (await res.json()) as { localNews?: LocationIntelData["localNews"] };
        setArchiveNews(d.localNews ?? []);
      }
    } catch {
      // keep existing
    } finally {
      setArchiveLoading(false);
    }
  };

  const displayedLocalNews = archiveNews ?? intel?.localNews ?? [];

  const handleReadLocalNews = () => {
    if (!intel?.localNews.length) return;
    if (speakingNews) {
      stopSpeaking();
      setSpeakingNews(false);
      return;
    }
    const headlines = intel.localNews
      .slice(0, 4)
      .map((n, i) => `Update ${i + 1}: ${n.title}`)
      .join(". ");
    const ok = speakAloud(
      `Local news for ${intel.town || intel.city}, ${intel.state}. ${headlines}`,
      lang,
      () => setSpeakingNews(false)
    );
    if (ok) setSpeakingNews(true);
  };

  const handleCheckEtaAndPin = async (ar: GeoAreaItem) => {
    vibrateTap();
    if (intel) {
      fetch(
        `/api/route-eta?fromLat=${intel.lat}&fromLng=${intel.lng}&toLat=${ar.lat}&toLng=${ar.lng}`
      )
        .then((r) => (r.ok ? r.json() : null))
        .then((eta: {
          distanceKm?: number;
          durationMin?: number;
          engine?: string;
          alternatives?: Array<{ label: string; distanceKm: number; durationMin: number }>;
        } | null) => {
          if (eta?.distanceKm !== undefined && eta?.durationMin !== undefined) {
            setRouteEta({
              target: ar.name,
              distanceKm: eta.distanceKm,
              durationMin: eta.durationMin,
              engine: eta.engine ?? "OSRM",
              phone: ar.phone,
              alternatives: eta.alternatives,
            });
          }
        })
        .catch(() => {});
    }
    onPinCoords(ar.lat, ar.lng, `${ar.name}, ${intel?.town || intel?.city || ""}`);
  };

  const handleSharePin = async () => {
    if (!intel || typeof navigator === "undefined" || typeof window === "undefined") return;
    const deepLink = `${window.location.origin}/?lat=${intel.lat.toFixed(6)}&lng=${intel.lng.toFixed(6)}`;
    const text = `My Naija Pulse OS Pinpoint: ${intel.pinpoint || intel.town || intel.city}, LGA: ${intel.lga || "N/A"}, ${intel.state} (${intel.lat.toFixed(6)}, ${intel.lng.toFixed(6)})`;
    if ("share" in navigator) {
      try {
        await navigator.share({ title: "Naija Pulse OS Pinpoint", text, url: deepLink });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    navigator.clipboard?.writeText(`${text} -> ${deepLink}`);
  };

  const nearestStates = useMemo(() => {
    const baseLat = intel?.lat ?? 6.5244;
    const baseLng = intel?.lng ?? 3.3792;
    return [...NIGERIA_37_STATES]
      .sort(
        (a, b) =>
          haversineKm(baseLat, baseLng, a.lat, a.lng) -
          haversineKm(baseLat, baseLng, b.lat, b.lng)
      )
      .slice(0, 10);
  }, [intel?.lat, intel?.lng]);

  useEffect(() => {
    if (!intel) return;
    let cancelled = false;
    setGeoHierarchyLoading(true);
    fetch(
      `/api/geo-hierarchy?lat=${intel.lat}&lng=${intel.lng}&state=${encodeURIComponent(
        intel.state || ""
      )}&radiusKm=${pulseRadius}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { towns?: GeoTownItem[]; areas?: GeoAreaItem[] } | null) => {
        if (cancelled || !d) return;
        setGeoTowns(d.towns ?? []);
        setGeoAreas(d.areas ?? []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setGeoHierarchyLoading(false);
      });
    fetch(`/api/nearby-scouts?lat=${intel.lat}&lng=${intel.lng}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { nearbyCount?: number } | null) => {
        if (!cancelled && d?.nearbyCount !== undefined) setNearbyScouts(d.nearbyCount);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [intel?.lat, intel?.lng, intel?.state, pulseRadius]);

  const aqiBadge = (aqi: number | null) => {
    if (aqi === null) return { label: "N/A", cls: "text-slate-400" };
    if (aqi <= 50) return { label: `${aqi} GOOD`, cls: "text-emerald-400" };
    if (aqi <= 100) return { label: `${aqi} MODERATE`, cls: "text-amber-300" };
    return { label: `${aqi} HARMATTAN`, cls: "text-rose-400" };
  };

  const aqi = aqiBadge(intel?.airQuality.usAqi ?? null);

  return (
    <section
      ref={cardRef}
      className="bento-card rounded-2xl border-emerald-500/35 bg-gradient-to-br from-slate-950 via-[#07131a] to-emerald-950/20 p-4 shadow-2xl"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0 flex-1 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-lg bg-emerald-500/20 border border-emerald-400/40">
              <MapPin className="h-3.5 w-3.5 text-emerald-300" />
            </span>
            <span className="font-mono text-xs font-extrabold tracking-wider text-emerald-300 uppercase">
              SENTINEL RADAR // 37-STATE LIVE INTEL
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-200">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
              {sourceLabel}
            </span>
            {intel && (
              <span className="rounded-full border border-cyan-400/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[9px] font-bold text-cyan-200 tabular-nums">
                {intel.lat.toFixed(3)}, {intel.lng.toFixed(3)}
              </span>
            )}
          </div>
          <p className="text-xs leading-snug text-slate-300">
            {lang === "PIDGIN"
              ? "Pick any of the 36 States + FCT, search your street, or press GPS LOCK for live local news & weather"
              : "36 States + FCT · Live Coordinate Intel, Weather & Landmarks"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={handleSharePin}
            title="Share or copy exact pinpoint"
            className="rounded-xl border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:border-emerald-400 hover:text-emerald-300"
          >
            <Share2 className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onResetLocation}
            title="Clear saved location"
            className="rounded-xl border border-slate-700 bg-slate-900 p-1.5 text-slate-400 hover:text-amber-300"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
          <ReceiptShareButton targetRef={cardRef} fileName="local-intel" />
        </div>
      </div>

      {/* Pulse Radius Selector + Fuzzy ~1km Neighborhood Grid */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 font-mono text-[9px] min-w-0">
        <div className="flex flex-wrap items-center gap-1 min-w-0 max-w-full">
          <span className="font-bold text-emerald-300 whitespace-nowrap">PULSE RADIUS:</span>
          {[1, 5, 20, 100].map((km) => (
            <button
              key={km}
              type="button"
              onClick={() => setPulseRadius(km)}
              className={`rounded-md px-2 py-0.5 font-bold transition ${
                pulseRadius === km
                  ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/60"
                  : "border border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
              }`}
            >
              {km}KM
            </button>
          ))}
        </div>
        {intel && (
          <button
            type="button"
            onClick={() => {
              fetch("/api/nearby-scouts", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  lat: intel.lat,
                  lng: intel.lng,
                  town: intel.town || intel.city,
                  state: intel.state,
                }),
              }).then(() => setNearbyScouts((c) => Math.max(1, c + 1)));
            }}
            className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-bold text-cyan-200 hover:bg-cyan-500/20"
            title="Opt-in to ~1km fuzzy neighborhood presence (exact home coordinates never shared)"
          >
            ~1KM GRID: {nearbyScouts} ACTIVE · CHECK IN
          </button>
        )}
      </div>

      <div className="mt-2.5 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setShowAreaExplorer((v) => !v)}
          className="rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1 font-mono text-[9px] font-bold text-cyan-200 hover:bg-cyan-500/20"
        >
          {showAreaExplorer
            ? "▲ Hide Nearby States, Towns & Places"
            : `📍 Explore Nearby States, Towns & Places (${geoAreas.length || geoTowns.length || 10}+) ▼`}
        </button>
      </div>

      {showAreaExplorer && (
      <div>
      {/* Nearest States to Current Pinpoint */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1">
        <span className="font-mono text-[9px] font-bold text-amber-300">
          NEAREST STATES:
        </span>
        {nearestStates
          .filter((st) => intel?.state?.toLowerCase() !== st.name.toLowerCase())
          .map((st) => (
            <button
              key={st.name}
              type="button"
              onClick={() => onSelectState(st.name)}
              className="rounded-md border border-slate-800 bg-slate-900/80 px-2 py-0.5 font-mono text-[9px] text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-200"
            >
              {st.name}
            </button>
          ))}
      </div>

      {/* Every Town / LGA in Active State (Pills + Full Dropdown) */}
      {(() => {
        const activeStateObj = NIGERIA_37_STATES.find(
          (s) => s.name.toLowerCase() === (intel?.state ?? "").toLowerCase()
        );
        const fallbackTowns: GeoTownItem[] = (activeStateObj?.towns ?? []).map((t) => ({
          name: t,
          kind: "town",
        }));
        const allTowns = geoTowns.length > 0 ? geoTowns : fallbackTowns;
        if (allTowns.length === 0) return null;
        return (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            <span className="font-mono text-[9px] font-bold text-cyan-300">
              {(activeStateObj?.name ?? intel?.state ?? "STATE").toUpperCase()} TOWNS ({allTowns.length}):
            </span>
            {allTowns.slice(0, 12).map((t) => {
              const isTown =
                intel?.town?.toLowerCase() === t.name.toLowerCase() ||
                intel?.city?.toLowerCase() === t.name.toLowerCase() ||
                intel?.lga?.toLowerCase() === t.name.toLowerCase();
              return (
                <button
                  key={t.name}
                  type="button"
                  onClick={() => {
                    if (t.lat && t.lng) {
                      onPinCoords(t.lat, t.lng, `${t.name}, ${intel?.state ?? ""}`);
                    } else {
                      onSearchPlace(`${t.name}, ${activeStateObj?.name ?? intel?.state ?? ""}`);
                    }
                  }}
                  className={`rounded-md px-2 py-0.5 font-mono text-[9px] transition ${
                    isTown
                      ? "bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/60"
                      : "border border-slate-800 bg-slate-950 text-slate-300 hover:border-cyan-400/50 hover:text-cyan-200"
                  }`}
                >
                  {t.name}
                </button>
              );
            })}
            {allTowns.length > 12 && (
              <select
                value=""
                onChange={(e) => {
                  const picked = allTowns.find((x) => x.name === e.target.value);
                  if (!picked) return;
                  if (picked.lat && picked.lng) {
                    onPinCoords(picked.lat, picked.lng, `${picked.name}, ${intel?.state ?? ""}`);
                  } else {
                    onSearchPlace(`${picked.name}, ${activeStateObj?.name ?? intel?.state ?? ""}`);
                  }
                }}
                className="rounded-md border border-cyan-500/40 bg-slate-950 px-2 py-0.5 font-mono text-[9px] text-cyan-200 focus:border-cyan-400 focus:outline-none"
              >
                <option value="">ALL TOWNS &amp; LGAS ({allTowns.length})...</option>
                {allTowns.map((t) => (
                  <option key={`opt-${t.name}`} value={t.name}>
                    {t.name} {t.kind === "lga" ? "(LGA)" : ""}
                  </option>
                ))}
              </select>
            )}
          </div>
        );
      })()}

      {/* Deep Areas, Neighbourhoods, Markets, Hospitals, Fuel & Streets around Current Town / Pinpoint */}
      {intel && (() => {
        const filteredAreas =
          areaFilter === "all"
            ? geoAreas
            : geoAreas.filter((a) => a.category === areaFilter);
        return (
          <div className="mt-2 space-y-1.5">
            <div className="flex flex-wrap items-center gap-1 overflow-x-auto pb-0.5">
              <span className="font-mono text-[9px] font-bold text-violet-300">
                {(intel?.town || intel?.city || "LOCAL").toUpperCase()} AREAS &amp; PLACES ({filteredAreas.length}):
              </span>
              {[
                { id: "all", label: "ALL" },
                { id: "area", label: "AREAS" },
                { id: "street", label: "STREETS" },
                { id: "market", label: "MARKETS" },
                { id: "hospital", label: "HOSPITALS" },
                { id: "fuel_bank", label: "FUEL/BANKS" },
                { id: "campus", label: "CAMPUSES" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAreaFilter(tab.id)}
                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[8px] font-bold transition ${
                    areaFilter === tab.id
                      ? "bg-violet-500/30 text-violet-100 ring-1 ring-violet-400/60"
                      : "bg-slate-900 text-slate-400 hover:text-slate-200"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
              {routeEta && (
                <span className="ml-auto inline-flex flex-wrap items-center gap-1.5 rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] font-semibold text-emerald-300">
                  <Navigation className="h-2.5 w-2.5" />
                  {routeEta.target}: {routeEta.distanceKm} km · {routeEta.durationMin} min
                  {routeEta.alternatives?.[0] && (
                    <span className="text-cyan-300">
                      | {routeEta.alternatives[0].label}: {routeEta.alternatives[0].durationMin}m
                    </span>
                  )}
                  {routeEta.phone && (
                    <a
                      href={`tel:${routeEta.phone}`}
                      className="rounded bg-cyan-500/20 px-1.5 py-0.2 text-cyan-200 hover:bg-cyan-500/35"
                    >
                      📞 {routeEta.phone}
                    </a>
                  )}
                </span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {filteredAreas.slice(0, 10).map((ar) => {
                const isArea =
                  intel?.pinpoint?.toLowerCase().includes(ar.name.toLowerCase()) ||
                  intel?.neighbourhood?.toLowerCase() === ar.name.toLowerCase() ||
                  intel?.street?.toLowerCase() === ar.name.toLowerCase();
                return (
                  <button
                    key={`${ar.name}-${ar.lat}`}
                    type="button"
                    onClick={() => handleCheckEtaAndPin(ar)}
                    className={`rounded-md px-2 py-0.5 font-mono text-[9px] transition ${
                      isArea
                        ? "bg-violet-500/25 text-violet-200 ring-1 ring-violet-400/60"
                        : "border border-slate-800 bg-slate-950 text-slate-300 hover:border-violet-400/50 hover:text-violet-200"
                    }`}
                  >
                    {ar.name}
                  </button>
                );
              })}
              {filteredAreas.length > 0 && (
                <select
                  value=""
                  onChange={(e) => {
                    const picked = filteredAreas.find((x) => x.name === e.target.value);
                    if (picked) handleCheckEtaAndPin(picked);
                  }}
                  className="rounded-md border border-violet-500/40 bg-slate-950 px-2 py-0.5 font-mono text-[9px] text-violet-200 focus:border-violet-400 focus:outline-none"
                >
                  <option value="">DEEP AREAS &amp; STREETS ({filteredAreas.length})...</option>
                  {filteredAreas.map((ar) => (
                    <option key={`area-opt-${ar.name}-${ar.lat}`} value={ar.name}>
                      {ar.name} ({ar.kind} · {ar.distM < 1000 ? `${ar.distM}m` : `${(ar.distM / 1000).toFixed(1)}km`})
                    </option>
                  ))}
                </select>
              )}
              {filteredAreas.length === 0 && !geoHierarchyLoading && (
                <span className="font-mono text-[9px] text-slate-400">
                  {geoAreas.length > 0
                    ? `No ${areaFilter} items in this radius — tap ALL to view ${geoAreas.length} places.`
                    : "No mapped streets/places returned for this pinpoint yet."}
                </span>
              )}
              {geoHierarchyLoading && filteredAreas.length === 0 && (
                <span className="font-mono text-[9px] text-violet-300 animate-pulse">
                  Scanning nearby streets, markets, hospitals &amp; fuel stations...
                </span>
              )}
            </div>
          </div>
        );
      })()}
      </div>
      )}

      {intel ? (
        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
          {/* LOCAL NEWS FIRST (With Timestamps) */}
          <div className="rounded-xl border border-amber-500/30 bg-slate-950/80 p-3 lg:col-span-5">
            <div className="mb-2 flex items-center justify-between gap-1.5 font-mono text-[10px] font-semibold text-amber-300 uppercase">
              <span className="inline-flex items-center gap-1.5 min-w-0">
                <Newspaper className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">LOCAL NEWS FIRST // {(intel.state || intel.city).toUpperCase()}</span>
              </span>
              <div className="flex flex-wrap items-center gap-1.5 max-w-full">
                <button
                  type="button"
                  onClick={handleReadLocalNews}
                  title="Listen to Local News aloud"
                  className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[8px] font-bold transition ${
                    speakingNews
                      ? "bg-emerald-500/25 text-emerald-200"
                      : "bg-slate-800 text-cyan-300 hover:bg-slate-700"
                  }`}
                >
                  <Volume2 className="h-2.5 w-2.5" />
                  {speakingNews ? "STOP" : "LISTEN"}
                </button>
                <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[8px] text-amber-200 whitespace-nowrap">
                  LATEST UPDATES
                </span>
              </div>
            </div>
            {/* 7-Day Backward Check Pills */}
            <div className="mb-2 flex flex-wrap items-center gap-1 font-mono text-[8px]">
              <span className="text-slate-400">7D CHECK:</span>
              {[
                { label: "ALL 7D", val: null },
                { label: "TODAY", val: 0 },
                { label: "1D AGO", val: 1 },
                { label: "2D", val: 2 },
                { label: "3D", val: 3 },
                { label: "4D", val: 4 },
                { label: "5D", val: 5 },
                { label: "6D", val: 6 },
                { label: "7D", val: 7 },
              ].map((d) => (
                <button
                  key={d.label}
                  type="button"
                  onClick={() => void handleSelectNewsDay(d.val)}
                  className={`rounded px-1.5 py-0.5 font-bold transition ${
                    newsDaysAgo === d.val
                      ? "bg-amber-400 text-slate-950"
                      : "border border-slate-800 bg-slate-900 text-slate-300 hover:border-amber-400/50"
                  }`}
                >
                  {d.label}
                </button>
              ))}
              {archiveLoading && <span className="text-cyan-300 animate-pulse">SCANNING...</span>}
            </div>
            <div className="max-h-[195px] space-y-1.5 overflow-y-auto pr-1">
              {displayedLocalNews.length === 0 ? (
                <p className="font-mono text-[10px] text-slate-500">
                  {archiveLoading
                    ? "Scanning coordinate news archive..."
                    : "No headlines found for this day — try another day or State above."}
                </p>
              ) : (
                (showAllLocalNews
                  ? displayedLocalNews
                  : displayedLocalNews.slice(0, 3)
                ).map((n, idx) => {
                  const cleanTitle = n.source && n.title.endsWith(` - ${n.source}`)
                    ? n.title.slice(0, -(` - ${n.source}`).length)
                    : n.title;
                  return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() =>
                      onOpenReader({
                        title: cleanTitle,
                        source: "Verified State Desk",
                        url: n.url,
                        subtitle: `${n.timeAgo ?? "Live"} · ${n.watTime ?? ""} · ${intel.state || intel.city}`,
                      })
                    }
                    className="block w-full rounded-xl border border-slate-800/80 bg-slate-900/75 p-2.5 text-left text-[11px] leading-snug text-slate-100 hover:border-amber-400/50 transition"
                  >
                    <span className="block break-words font-semibold text-white">{cleanTitle}</span>
                    <div className="mt-1 flex items-center justify-between font-mono text-[9px]">
                      <span className="text-cyan-300 font-bold">Verified State Desk</span>
                      <span className="text-emerald-400 tabular-nums">
                        {n.timeAgo ?? "LIVE"} · {n.watTime ?? ""}
                      </span>
                    </div>
                  </button>
                  );
                })
              )}
            </div>
            {displayedLocalNews.length > 4 && (
              <button
                type="button"
                onClick={() => setShowAllLocalNews((s) => !s)}
                className="mt-2 w-full rounded-lg border border-slate-800 bg-slate-900 py-1 font-mono text-[9px] font-bold text-amber-300 hover:border-amber-400/50"
              >
                {showAllLocalNews
                  ? "COLLAPSE TO TOP 4 ▲"
                  : `SHOW ALL ${displayedLocalNews.length} LOCAL UPDATES ▼`}
              </button>
            )}
          </div>

          {/* Expanded Coordinate Rural & LGA Truth */}
          <div className="space-y-2.5 rounded-xl border border-emerald-500/30 bg-slate-950/75 p-3.5 lg:col-span-4">
            {ruralTruth ? (
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-xs">
                  <span className="font-bold uppercase text-emerald-300">
                    🌾 Coordinate Rural &amp; LGA Truth
                  </span>
                  <span className="rounded-lg bg-slate-900 px-2 py-0.5 text-[10px] text-cyan-300">
                    H3: {ruralTruth.coordinate.h3Cell.slice(0, 10)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 font-mono text-xs">
                  <div className="rounded-xl bg-slate-900/80 border border-white/10 p-2">
                    <div className="text-[10px] text-slate-400">RIVER / FLOOD RISK</div>
                    <div
                      className={`mt-0.5 font-bold ${
                        ruralTruth.flood.risk === "HIGH"
                          ? "text-rose-300"
                          : ruralTruth.flood.risk === "MODERATE"
                          ? "text-amber-300"
                          : "text-emerald-300"
                      }`}
                    >
                      {ruralTruth.flood.risk}
                      {ruralTruth.flood.riverDischarge !== null
                        ? ` (${Math.round(ruralTruth.flood.riverDischarge)} m³/s)`
                        : ""}
                    </div>
                  </div>
                  <div className="rounded-xl bg-slate-900/80 border border-white/10 p-2">
                    <div className="text-[10px] text-slate-400">SOIL &amp; 3D RAIN</div>
                    <div className="mt-0.5 font-bold text-cyan-200">
                      {ruralTruth.agro.soilMoisture !== null
                        ? `${Math.round(ruralTruth.agro.soilMoisture * 100)}% moist`
                        : "Live"}{" "}
                      · {ruralTruth.agro.rain3dMm}mm
                    </div>
                    {ruralTruth.agro.soilTempC !== null && (
                      <div className="text-[10px] text-slate-400">Soil Temp: {ruralTruth.agro.soilTempC}°C</div>
                    )}
                  </div>
                </div>
                <div className="rounded-xl border border-amber-500/25 bg-amber-950/20 px-2.5 py-2 font-sans text-xs text-amber-100">
                  🌱 {ruralTruth.agro.advisory}
                </div>
                {intel?.nationwideIntel && (
                  <div className="rounded-xl border border-cyan-500/25 bg-cyan-950/20 p-2.5 space-y-1.5 font-mono text-[10px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-cyan-300 font-bold">
                        ✈️ {intel.nationwideIntel.nearestAirport.code} ({intel.nationwideIntel.nearestAirport.distKm}km)
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 font-bold ${
                          intel.nationwideIntel.nearestAirport.flightRisk === "LOW VISIBILITY"
                            ? "bg-rose-500/25 text-rose-200"
                            : intel.nationwideIntel.nearestAirport.flightRisk === "HAZY"
                              ? "bg-amber-500/25 text-amber-200"
                              : "bg-emerald-500/25 text-emerald-200"
                        }`}
                      >
                        {intel.nationwideIntel.nearestAirport.flightRisk}
                        {intel.nationwideIntel.nearestAirport.visibilityKm !== null
                          ? ` · ${intel.nationwideIntel.nearestAirport.visibilityKm}km vis`
                          : ""}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-slate-200">
                      <span>🏦 Banks &amp; Gov:</span>
                      <span className={intel.nationwideIntel.civicSchedule.bankGovOpen ? "text-emerald-300 font-bold" : "text-amber-300 font-bold"}>
                        {intel.nationwideIntel.civicSchedule.bankGovLabel} ({intel.nationwideIntel.civicSchedule.bankGovHours})
                      </span>
                    </div>
                    <div className="text-slate-300">
                      ☀️ Feels {intel.weather.apparentTemperatureC ?? intel.weather.temperatureC ?? "--"}°C · {intel.nationwideIntel.outdoorSafety}
                    </div>
                    {intel.nationwideIntel.postHarvestAdvisory && (
                      <div className="text-emerald-200">
                        🌾 Post-Harvest: {intel.nationwideIntel.postHarvestAdvisory}
                      </div>
                    )}
                    {intel.nationwideIntel.stateClub && (
                      <div className="text-amber-200">
                        ⚽ State Club: {intel.nationwideIntel.stateClub.name} ({intel.nationwideIntel.stateClub.stadium})
                      </div>
                    )}
                  </div>
                )}
                <div className="rounded-xl border border-white/10 bg-slate-900/60 p-2.5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[10px] font-bold text-cyan-300">
                    <span>12KM ESSENTIAL INFRASTRUCTURE</span>
                    {ruralTruth.agro.waterStress && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-[9px] text-amber-200">
                        Dryness: {ruralTruth.agro.waterStress}
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-1 font-mono text-[10px]">
                    {[
                      { emoji: "🏥", kind: "Health", expect: "Hospitals, PHCs, maternity & pharmacies nearby", count: ruralTruth.infrastructure12km.counts.health },
                      { emoji: "🛒", kind: "Market", expect: "Local markets, food stalls, POS & supermarkets", count: ruralTruth.infrastructure12km.counts.markets },
                      { emoji: "💧", kind: "Water", expect: "Boreholes, water points & river/supply access", count: ruralTruth.infrastructure12km.counts.water },
                      { emoji: "🏫", kind: "School", expect: "Primary, secondary & tertiary schools nearby", count: ruralTruth.infrastructure12km.counts.schools },
                      { emoji: "⛽", kind: "Fuel", expect: "Filling stations for petrol, diesel & cooking gas", count: ruralTruth.infrastructure12km.counts.fuel },
                      { emoji: "🚌", kind: "Park / Transit", expect: "Motor parks, Keke/bus hubs & ferry crossings", count: ruralTruth.infrastructure12km.counts.transit ?? 0 },
                      { emoji: "🚓", kind: "Police", expect: "Police stations, checkpoints & rapid-response posts", count: ruralTruth.infrastructure12km.counts.police ?? 0 },
                    ].map((cat) => {
                      const active = infraFilter === cat.kind;
                      return (
                        <button
                          key={cat.kind}
                          type="button"
                          onClick={() => setInfraFilter(active ? null : cat.kind)}
                          title={`${cat.kind}: ${cat.expect}`}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-0.5 font-bold transition ${
                            active
                              ? "border-cyan-400 bg-cyan-500/25 text-white"
                              : "border-white/10 bg-slate-950/80 text-slate-200 hover:border-cyan-400/45"
                          }`}
                        >
                          <span>{cat.emoji}</span>
                          <span className="tabular-nums">{cat.count}</span>
                        </button>
                      );
                    })}
                  </div>
                  {infraFilter && (
                    <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 px-2.5 py-1.5 font-sans text-[11px] text-cyan-100">
                      <strong className="font-mono text-[10px] uppercase text-cyan-300">{infraFilter}:</strong>{" "}
                      {
                        ({
                          Health: "Hospitals, Primary Health Centres (PHCs), clinics & pharmacies for emergency or routine care.",
                          Market: "Open-air markets, food traders, supermarkets & POS cash agents around your coordinates.",
                          Water: "Mapped boreholes, public taps & water infrastructure within 12km.",
                          School: "Primary, secondary & higher-education campuses near this coordinate.",
                          Fuel: "Petrol, diesel & LPG cooking gas filling stations along nearby corridors.",
                          "Park / Transit": "Motor parks, Keke/bus terminals & river ferry crossings for intercity/local travel.",
                          Police: "Local police divisions, stations & security outposts (emergency toll-free: 112).",
                        } as Record<string, string>)[infraFilter]
                      }
                    </div>
                  )}
                  {(() => {
                    const list = infraFilter
                      ? ruralTruth.infrastructure12km.nearest.filter((s) => s.kind === infraFilter)
                      : ruralTruth.infrastructure12km.nearest.slice(0, 4);
                    if (list.length === 0) {
                      return infraFilter ? (
                        <div className="font-mono text-[10px] text-slate-400 pt-0.5">
                          No mapped {infraFilter} points returned within 12km — tap again to show all.
                        </div>
                      ) : null;
                    }
                    return (
                      <div className="grid grid-cols-1 gap-1.5 pt-1 max-h-48 overflow-y-auto pr-1">
                        {list.map((spot, idx) => (
                          <div
                            key={`${spot.name}-${idx}`}
                            className="rounded-lg border border-white/10 bg-slate-950/70 px-2.5 py-1.5 space-y-0.5"
                          >
                            <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                              <span className="font-bold text-white truncate">
                                {spot.name} <span className="font-normal text-slate-400">({spot.kind})</span>
                              </span>
                              <span className="shrink-0 text-emerald-300 font-bold">{spot.distKm} km</span>
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-1.5 font-sans text-[10px] text-slate-300">
                              <span className="truncate">
                                📍 {spot.address || `${intel.town || intel.city}, ${intel.state}`}
                                {spot.hours ? ` · 🕒 ${spot.hours}` : ""}
                              </span>
                              <div className="flex items-center gap-2 shrink-0 font-mono">
                                {spot.phone ? (
                                  <a
                                    href={`tel:${spot.phone}`}
                                    className="text-emerald-300 hover:underline font-bold"
                                  >
                                    📞 {spot.phone}
                                  </a>
                                ) : (
                                  <a
                                    href={`https://www.google.com/search?q=${encodeURIComponent(`${spot.name} ${intel.town || intel.city} ${intel.state} Nigeria phone contact`)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-cyan-300 hover:underline"
                                  >
                                    Contact ↗
                                  </a>
                                )}
                                <a
                                  href={
                                    spot.lat != null && spot.lng != null
                                      ? `https://www.google.com/maps/dir/?api=1&destination=${spot.lat},${spot.lng}`
                                      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${spot.name} ${intel.town || intel.city} ${intel.state} Nigeria`)}`
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-amber-300 hover:underline"
                                >
                                  Route ↗
                                </a>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    );
                  })()}
                </div>
                {/* Closest Airports & Parks Full Details */}
                {intel.nationwideIntel?.nearestAirport && (() => {
                  const ap = intel.nationwideIntel.nearestAirport;
                  const nearbyParks = [
                    ...(ruralTruth.infrastructure12km?.nearest ?? [])
                      .filter((b) => b.kind === "Park / Transit")
                      .map((b) => ({
                        name: b.name,
                        kind: "Motor Park / Transit",
                        address: b.address || `${intel.town || intel.city}, ${intel.state}`,
                        distKm: b.distKm,
                        lat: b.lat,
                        lng: b.lng,
                      })),
                    ...(intel.nearbyPlaces ?? [])
                      .filter((p) => /park|garden|square|recreation|zoo|resort|plaza/i.test(p.title))
                      .map((p) => ({
                        name: p.title,
                        kind: "Park / Public Space",
                        address: `${intel.town || intel.city}, ${intel.state}`,
                        distKm: Math.round((p.distM / 1000) * 10) / 10,
                        lat: undefined as number | undefined,
                        lng: undefined as number | undefined,
                      })),
                  ].slice(0, 4);
                  return (
                    <div className="rounded-xl border border-cyan-500/25 bg-slate-950/75 p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-mono text-[10px] font-bold uppercase text-cyan-300">
                          ✈️ CLOSEST AIRPORT &amp; PARKS
                        </span>
                        <span className="font-mono text-[10px] text-emerald-300 font-bold">
                          {ap.code} · {ap.distKm} km away
                        </span>
                      </div>
                      <div className="rounded-lg border border-white/10 bg-white/[0.03] px-2.5 py-2 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-sans text-xs font-extrabold text-white">
                            ✈️ {ap.name} ({ap.code})
                          </span>
                          <span
                            className={`rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                              ap.flightRisk === "LOW VISIBILITY"
                                ? "bg-rose-500/20 text-rose-200"
                                : ap.flightRisk === "HAZY"
                                  ? "bg-amber-500/20 text-amber-200"
                                  : "bg-emerald-500/20 text-emerald-200"
                            }`}
                          >
                            {ap.flightRisk}
                            {ap.visibilityKm != null ? ` · ${ap.visibilityKm}km vis` : ""}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] text-slate-300">
                          <span>Distance: {ap.distKm} km from {intel.town || intel.city}</span>
                          <a
                            href={`https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${ap.name} Nigeria`)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-amber-300 hover:underline font-bold"
                          >
                            Airport Route ↗
                          </a>
                        </div>
                      </div>
                      {nearbyParks.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                          {nearbyParks.map((pk, idx) => (
                            <div
                              key={`${pk.name}-${idx}`}
                              className="rounded-lg border border-white/10 bg-black/40 px-2.5 py-1.5 space-y-0.5"
                            >
                              <div className="flex items-center justify-between gap-2 font-mono text-[10px]">
                                <span className="font-bold text-white">{pk.name}</span>
                                <span className="shrink-0 text-emerald-300">{pk.distKm} km</span>
                              </div>
                              <div className="flex items-center justify-between gap-2 font-sans text-[10px] text-slate-300">
                                <span>{pk.kind} · {pk.address}</span>
                                <a
                                  href={
                                    pk.lat != null && pk.lng != null
                                      ? `https://www.google.com/maps/dir/?api=1&destination=${pk.lat},${pk.lng}`
                                      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${pk.name} ${intel.state} Nigeria`)}`
                                  }
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="shrink-0 font-mono text-amber-300 hover:underline"
                                >
                                  Route ↗
                                </a>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })()}
                <SatelliteAndTrafficCard
                  lat={intel.lat}
                  lng={intel.lng}
                  state={intel.state}
                  town={intel.town || intel.city}
                />
                <VisitorGuideCard stateName={intel.state} townName={intel.town || intel.city} />
                <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
                  <span className="font-mono text-[10px] text-slate-400">
                    {ruralTruth.verifiedClaimsCount} verified claims here
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      if (!user) {
                        setRuralConfirmNotice("Sign in required to confirm coordinate truth.");
                        pulseBus.emit("auth:open", {});
                        return;
                      }
                      const res = await resilientPost("/api/ground-truth/claims", {
                        town: intel.town || intel.city,
                        category: "event",
                        text: `Coordinate truth verified (${ruralTruth.coordinate.lat.toFixed(4)}, ${ruralTruth.coordinate.lng.toFixed(4)}): Flood ${ruralTruth.flood.risk}, ${ruralTruth.agro.advisory}.`,
                      });
                      if (res.ok && !res.queued) {
                        setRuralConfirmNotice("✓ Saved & verified on Ground Truth Board!");
                        pulseBus.emit("ground-truth:updated", {});
                      } else if (res.queued) {
                        setRuralConfirmNotice("Offline: queued in outbox & will sync automatically!");
                      }
                    }}
                    className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/30"
                  >
                    {user ? "✓ CONFIRM COORDINATE TRUTH" : "🔒 SIGN IN TO CONFIRM TRUTH"}
                  </button>
                </div>
                {ruralConfirmNotice && (
                  <p className="font-mono text-[10px] font-bold text-emerald-300">{ruralConfirmNotice}</p>
                )}
              </div>
            ) : (
              <div className="font-mono text-xs text-slate-400 py-4 text-center">
                Scanning 12km rural infrastructure, soil moisture &amp; flood risk...
              </div>
            )}
          </div>

        </div>
      ) : (
        <div className="mt-3 flex items-center gap-2 font-mono text-xs text-slate-400">
          <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
          Resolving Nigerian state, weather, solar & local news...
        </div>
      )}
    </section>
  );
}
