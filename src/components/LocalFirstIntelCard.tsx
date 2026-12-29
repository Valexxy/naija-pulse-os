"use client";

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
import { LangMode } from "@/lib/types";
import { ReaderTarget } from "./InAppReaderModal";
import { ReceiptShareButton } from "./ReceiptShareButton";
import { SpeakButton } from "./SpeakButton";

export interface LocationIntelData {
  lat: number;
  lng: number;
  displayName: string;
  pinpoint?: string;
  street: string;
  neighbourhood: string;
  town?: string;
  lga: string;
  city: string;
  state: string;
  country: string;
  weather: {
    temperatureC: number | null;
    humidity: number | null;
    windKmh: number | null;
    solarWm2: number | null;
    uvIndex: number | null;
    sunrise?: string;
    sunset?: string;
    rainRadar?: Array<{ time: string; prob: number; mm: number }>;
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
    agro: { soilMoisture: number | null; soilTempC: number | null; rain3dMm: number; advisory: string };
    infrastructure12km: {
      counts: { health: number; markets: number; schools: number; water: number; fuel: number };
      nearest: Array<{ name: string; kind: string; distKm: number }>;
    };
    verifiedClaimsCount: number;
  } | null>(null);
  const [ruralConfirmNotice, setRuralConfirmNotice] = useState<string | null>(null);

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
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !intel?.localNews.length) {
      return;
    }
    if (speakingNews) {
      window.speechSynthesis.cancel();
      setSpeakingNews(false);
      return;
    }
    const headlines = intel.localNews
      .slice(0, 4)
      .map((n, i) => `Update ${i + 1}: ${n.title}`)
      .join(". ");
    const utter = new SpeechSynthesisUtterance(
      `Local news for ${intel.town || intel.city}, ${intel.state}. ${headlines}`
    );
    utter.lang = "en-NG";
    utter.onend = () => setSpeakingNews(false);
    utter.onerror = () => setSpeakingNews(false);
    setSpeakingNews(true);
    window.speechSynthesis.speak(utter);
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
      className="bento-card rounded-2xl border-emerald-500/30 p-4"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <MapPin className="h-4 w-4 text-emerald-400" />
            <span className="font-mono text-xs font-bold tracking-wider text-emerald-300 uppercase">
              GOD&apos;S EYE // 37-STATE HYPER-LOCATION RADAR
            </span>
            <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-emerald-300">
              {sourceLabel}
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {lang === "PIDGIN"
              ? "Pick any of the 36 States + FCT, search your street, or press GPS LOCK for live local news & weather"
              : "Connected to all 36 Nigerian States + FCT Abuja — live local news with timestamps, AQI, solar & landmarks"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* 37-State Dropdown */}
          <select
            value={
              NIGERIA_37_STATES.find(
                (s) => s.name.toLowerCase() === (intel?.state ?? "").toLowerCase()
              )?.name ?? ""
            }
            onChange={(e) => {
              if (e.target.value) onSelectState(e.target.value);
            }}
            className="rounded-xl border border-cyan-500/40 bg-slate-950 px-2.5 py-1.5 font-mono text-[11px] font-semibold text-cyan-200 focus:border-cyan-400 focus:outline-none"
          >
            <option value="">ALL 36 STATES + FCT...</option>
            {NIGERIA_37_STATES.map((st) => (
              <option key={st.name} value={st.name}>
                {st.name} ({st.capital})
              </option>
            ))}
          </select>

          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={placeInput}
              onChange={(e) => setPlaceInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && placeInput.trim()) {
                  onSearchPlace(placeInput.trim());
                }
              }}
              placeholder="Street / LGA / Town..."
              className="w-40 rounded-xl border border-slate-700 bg-slate-950 py-1.5 pl-8 pr-2.5 font-mono text-[11px] text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={handleVoiceSearch}
            title="Voice search street, town or state"
            className={`rounded-xl border px-2 py-1.5 font-mono text-[10px] transition ${
              listeningVoice
                ? "border-rose-400 bg-rose-500/20 text-rose-300 animate-pulse"
                : "border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-400 hover:text-cyan-200"
            }`}
          >
            <Mic className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => placeInput.trim() && onSearchPlace(placeInput.trim())}
            className="rounded-xl border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[10px] font-semibold text-cyan-300 hover:border-cyan-400"
          >
            GO
          </button>
          <button
            type="button"
            onClick={() => {
              vibrateTap();
              onGpsDetect();
            }}
            className="inline-flex items-center gap-1 rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1.5 font-mono text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/25"
          >
            {loading ? (
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
            ) : (
              <Crosshair className="h-3.5 w-3.5" />
            )}
            GPS
          </button>
          <button
            type="button"
            onClick={onOpenPhoneBeam}
            title="Beam exact ±5m GPS from your phone to this laptop"
            className="hidden sm:inline-flex items-center gap-1 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-2 py-1.5 font-mono text-[10px] font-bold text-cyan-300 hover:bg-cyan-500/20"
          >
            <Smartphone className="h-3.5 w-3.5" />
            BEAM
          </button>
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
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-1.5 font-mono text-[9px]">
        <div className="flex items-center gap-1">
          <span className="font-bold text-emerald-300">PULSE RADIUS:</span>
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
              <span className="inline-flex items-center gap-1.5">
                <Newspaper className="h-3.5 w-3.5" />
                LOCAL NEWS FIRST // {(intel.state || intel.city).toUpperCase()}
              </span>
              <div className="flex items-center gap-1.5">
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
                <span className="rounded bg-amber-500/15 px-1.5 py-0.2 text-[8px] text-amber-200">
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
                  : displayedLocalNews.slice(0, 4)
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
                        source: n.source,
                        url: n.url,
                        subtitle: `${n.timeAgo ?? "Live"} · ${n.watTime ?? ""} · ${intel.state || intel.city}`,
                      })
                    }
                    className="block w-full rounded-lg border border-slate-800/80 bg-slate-900/70 p-2 text-left text-[11px] leading-snug text-slate-100 hover:border-amber-400/50"
                  >
                    <span className="font-medium">{cleanTitle}</span>
                    <div className="mt-1 flex items-center justify-between font-mono text-[9px]">
                      <span className="text-cyan-300">{n.source}</span>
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

          {/* Exact Address & Environment */}
          <div className="space-y-2 rounded-xl border border-slate-800/90 bg-slate-950/75 p-3 lg:col-span-4">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-mono text-[10px] text-emerald-400 uppercase">
                    EXACT PINPOINT // TOWN &amp; LGA LOCK
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      const q = window.prompt("Correct your location (enter street, market, town, or state):", `${intel.town || intel.city}, ${intel.state}`);
                      if (!q || !q.trim()) return;
                      fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q.trim())}&countrycodes=ng&limit=1`)
                        .then((r) => (r.ok ? r.json() : []))
                        .then((arr: Array<{ lat: string; lon: string }>) => {
                          if (arr?.[0]) {
                            window.location.href = `/?lat=${arr[0].lat}&lng=${arr[0].lon}`;
                          }
                        })
                        .catch(() => {});
                    }}
                    className="rounded border border-cyan-400/40 bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-200 hover:bg-cyan-500/30"
                    title="Immediately correct your location using OpenStreetMap Nominatim"
                  >
                    ✏️ Fix Location
                  </button>
                </div>
                <h3 className="truncate text-sm font-bold text-white" title={intel.displayName}>
                  {intel.pinpoint && !/^\s*-?\d+\.\d+/.test(intel.pinpoint)
                    ? intel.pinpoint
                    : intel.street || intel.neighbourhood || `${intel.town || intel.city}, ${intel.state}`}
                </h3>
                <div className="mt-1.5 grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono text-[10px]">
                  <div className="rounded-md border border-slate-800 bg-slate-900/80 px-2 py-1">
                    <span className="block text-[8px] text-slate-400 uppercase">TOWN / AREA</span>
                    <span className="font-semibold text-cyan-300">
                      {intel.town || intel.city || "Detecting..."}
                    </span>
                  </div>
                  <div className="rounded-md border border-slate-800 bg-slate-900/80 px-2 py-1">
                    <span className="block text-[8px] text-slate-400 uppercase">LOCAL GOVT (LGA)</span>
                    <span className="font-semibold text-amber-300">
                      {intel.lga || "Detecting..."}
                    </span>
                  </div>
                  <div className="rounded-md border border-slate-800 bg-slate-900/80 px-2 py-1">
                    <span className="block text-[8px] text-slate-400 uppercase">STATE</span>
                    <span className="font-semibold text-emerald-300">
                      {intel.state || "Nigeria"}
                    </span>
                  </div>
                  <div className="rounded-md border border-slate-800 bg-slate-900/80 px-2 py-1">
                    <span className="block text-[8px] text-slate-400 uppercase">EXACT PIN</span>
                    <span className="font-semibold text-violet-300 tabular-nums">
                      {intel.lat.toFixed(6)}°, {intel.lng.toFixed(6)}°
                    </span>
                  </div>
                </div>
              </div>
              <span className={`shrink-0 font-mono text-[10px] font-bold ${aqi.cls}`}>
                AQI {aqi.label}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2">
                <Thermometer className="h-3.5 w-3.5 text-amber-400" />
                <div className="mt-1 font-mono text-sm font-bold text-white tabular-nums">
                  {intel.weather.temperatureC ?? "--"}°C
                </div>
                <div className="font-mono text-[8px] text-slate-400">TEMP</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2">
                <Sun className="h-3.5 w-3.5 text-yellow-400" />
                <div className="mt-1 font-mono text-sm font-bold text-white tabular-nums">
                  {intel.weather.solarWm2 ?? "--"}
                </div>
                <div className="font-mono text-[8px] text-slate-400">W/m² SOLAR</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2">
                <Wind className="h-3.5 w-3.5 text-cyan-400" />
                <div className="mt-1 font-mono text-sm font-bold text-white tabular-nums">
                  {intel.weather.windKmh ?? "--"}
                </div>
                <div className="font-mono text-[8px] text-slate-400">KM/H</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2">
                <span className="font-mono text-[9px] font-bold text-rose-300">
                  PM2.5
                </span>
                <div className="mt-1 font-mono text-sm font-bold text-white tabular-nums">
                  {intel.airQuality.pm25 ?? "--"}
                </div>
                <div className="font-mono text-[8px] text-slate-400">µg/m³</div>
              </div>
            </div>

            {(intel.weather.sunrise || intel.weather.sunset) && (
              <div className="flex items-center justify-between rounded-lg border border-slate-800/70 bg-slate-900/50 px-2.5 py-1.5 font-mono text-[10px] text-slate-300">
                <span className="inline-flex items-center gap-1 text-amber-300">
                  <Sunrise className="h-3.5 w-3.5" />
                  {intel.weather.sunrise}
                </span>
                <span className="text-[9px] text-slate-500">GOD&apos;S EYE SOLAR</span>
                <span className="inline-flex items-center gap-1 text-violet-300">
                  <Sunset className="h-3.5 w-3.5" />
                  {intel.weather.sunset}
                </span>
              </div>
            )}

            {intel.weather.rainRadar && intel.weather.rainRadar.length > 0 && (
              <div className="rounded-lg border border-cyan-500/20 bg-slate-900/60 px-2.5 py-1.5">
                <div className="mb-1 flex items-center gap-1 font-mono text-[9px] font-semibold text-cyan-300">
                  <CloudRain className="h-3 w-3" />
                  6H RAIN &amp; STORM RADAR (OPEN-METEO)
                </div>
                <div className="grid grid-cols-6 gap-1 font-mono text-[9px] tabular-nums">
                  {intel.weather.rainRadar.map((r) => (
                    <div key={r.time} className="rounded bg-slate-950/80 px-1 py-0.5 text-center">
                      <div className="text-[8px] text-slate-400">{r.time}</div>
                      <div className={r.prob >= 50 ? "font-bold text-cyan-300" : "text-slate-200"}>
                        {r.prob}%
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {intel.weatherAdvisory && (
              <div
                className={`rounded-lg border px-2.5 py-2 text-[10px] leading-relaxed ${
                  intel.weatherAdvisory.severity === "ALERT"
                    ? "border-rose-500/40 bg-rose-500/10 text-rose-100"
                    : intel.weatherAdvisory.severity === "CAUTION"
                      ? "border-amber-500/40 bg-amber-500/10 text-amber-100"
                      : "border-emerald-500/30 bg-emerald-500/10 text-emerald-100"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="font-mono text-[9px] font-bold uppercase tracking-wide">
                    {intel.weatherAdvisory.headline}
                  </div>
                  <SpeakButton
                    text={`${intel.weatherAdvisory.headline}. ${
                      lang === "PIDGIN"
                        ? intel.weatherAdvisory.pidginSummary
                        : intel.weatherAdvisory.summary
                    }`}
                  />
                </div>
                <p className="mt-0.5 text-[10px] opacity-95">
                  {lang === "PIDGIN"
                    ? intel.weatherAdvisory.pidginSummary
                    : intel.weatherAdvisory.summary}
                </p>
              </div>
            )}

            {ruralTruth && (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-2.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[9px]">
                  <span className="font-bold uppercase text-emerald-300">
                    🌾 Coordinate Rural &amp; LGA Truth
                  </span>
                  <span className="rounded bg-slate-900 px-1.5 py-0.5 text-[8px] text-cyan-300">
                    H3: {ruralTruth.coordinate.h3Cell.slice(0, 10)}
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-1.5 font-mono text-[9px]">
                  <div className="rounded bg-slate-950/75 p-1.5">
                    <div className="text-[8px] text-slate-400">RIVER / FLOOD RISK</div>
                    <div
                      className={`font-bold ${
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
                  <div className="rounded bg-slate-950/75 p-1.5">
                    <div className="text-[8px] text-slate-400">SOIL &amp; 3D RAIN</div>
                    <div className="font-bold text-cyan-200">
                      {ruralTruth.agro.soilMoisture !== null
                        ? `${Math.round(ruralTruth.agro.soilMoisture * 100)}% moist`
                        : "Live"}{" "}
                      · {ruralTruth.agro.rain3dMm}mm
                    </div>
                  </div>
                </div>
                <div className="rounded bg-slate-950/60 px-2 py-1 font-mono text-[8px] text-amber-200">
                  🌱 {ruralTruth.agro.advisory}
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[8px] text-slate-300">
                  <span>
                    12km: 🏥 {ruralTruth.infrastructure12km.counts.health} · 🛒{" "}
                    {ruralTruth.infrastructure12km.counts.markets} · 💧{" "}
                    {ruralTruth.infrastructure12km.counts.water} · 🏫{" "}
                    {ruralTruth.infrastructure12km.counts.schools}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        const res = await fetch("/api/ground-truth/claims", {
                          method: "POST",
                          headers: { "Content-Type": "application/json" },
                          body: JSON.stringify({
                            town: intel.town || intel.city,
                            category: "event",
                            text: `Coordinate truth verified (${ruralTruth.coordinate.lat.toFixed(4)}, ${ruralTruth.coordinate.lng.toFixed(4)}): Flood ${ruralTruth.flood.risk}, ${ruralTruth.agro.advisory}.`,
                          }),
                        });
                        if (res.ok) setRuralConfirmNotice("✓ Coordinate truth logged & verified!");
                      } catch {}
                    }}
                    className="rounded border border-emerald-400/40 bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-200 hover:bg-emerald-500/30"
                  >
                    ✓ CONFIRM COORDINATE TRUTH
                  </button>
                </div>
                {ruralConfirmNotice && (
                  <p className="font-mono text-[8px] font-bold text-emerald-300">{ruralConfirmNotice}</p>
                )}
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
