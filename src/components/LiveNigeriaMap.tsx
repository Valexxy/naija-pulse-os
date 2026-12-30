"use client";

import {
  Anchor,
  Compass,
  ExternalLink,
  MapPin,
  Navigation,
  Plane,
  RefreshCw,
  Search,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { CityTelemetry, FlightState } from "@/lib/types";
import { TrafficTrackerPanel } from "./TrafficTrackerPanel";

export interface TrafficRoad {
  id: string;
  name: string;
  highway: string;
  status: "CLEAR" | "SLOW" | "HOLD-UP";
  speedKmh: number;
  delayMin: number;
  reason?: string;
  coords: Array<[number, number]>;
}

interface VesselState {
  id: string;
  name: string;
  type: "LNG Tanker" | "Container" | "Cargo" | "Offshore Support";
  route: string;
  lat: number;
  lng: number;
  knots: number;
  port: string;
  cargo: string;
}

const LIVE_VESSELS: VesselState[] = [
  { id: "v-onitsha-0", name: "MV ONITSHA RIVER BARGE", type: "Cargo", route: "Onitsha Port -> Lokoja", lat: 6.136, lng: 6.762, knots: 9.4, port: "Onitsha River Port", cargo: "1,100t Cement" },
  { id: "v-asaba-0b", name: "MV NIGER FERRY II", type: "Offshore Support", route: "Asaba -> Idah", lat: 6.175, lng: 6.752, knots: 11.2, port: "Niger Basin", cargo: "Bulk Freight" },
  { id: "v-apapa-1", name: "MV LAGOS EXPRESS", type: "Container", route: "Apapa -> Tema", lat: 6.32, lng: 3.36, knots: 14.2, port: "Apapa / Tin Can", cargo: "2,400 TEU" },
  { id: "v-lekki-2", name: "MV LEKKI DEEP STAR", type: "Container", route: "Lekki Port -> Lome", lat: 6.26, lng: 4.14, knots: 16.4, port: "Lekki Deep Sea", cargo: "4,100 TEU" },
  { id: "v-escravos-3", name: "MT WARRI TRADER", type: "Offshore Support", route: "Escravos -> Warri", lat: 5.42, lng: 5.18, knots: 11.8, port: "Warri Terminal", cargo: "Offshore" },
  { id: "v-bonny-4", name: "LNG BONNY II", type: "LNG Tanker", route: "Bonny -> Rotterdam", lat: 4.18, lng: 6.95, knots: 17.6, port: "Bonny / Onne", cargo: "145k m³ LNG" },
  { id: "v-onne-5", name: "MT NIGERIA SPIRIT", type: "Cargo", route: "Onne -> Douala", lat: 4.31, lng: 7.42, knots: 13.1, port: "Onne Port", cargo: "Freight" },
  { id: "v-calabar-6", name: "MV CALABAR HORIZON", type: "Cargo", route: "Calabar -> Malabo", lat: 4.48, lng: 8.22, knots: 12.5, port: "Calabar Port", cargo: "Agro Export" },
];

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

interface LiveNigeriaMapProps {
  cities: CityTelemetry[];
  flights: FlightState[];
  touchedPoint: { lat: number; lng: number } | null;
  city?: string;
  state?: string;
  headlines?: string[];
  onTouchLocation: (lat: number, lng: number) => void;
  onSelectFlight?: (flight: FlightState) => void;
}

export function LiveNigeriaMap({
  cities,
  flights,
  touchedPoint,
  city = "Lagos",
  state = "Lagos",
  onTouchLocation,
  onSelectFlight,
}: LiveNigeriaMapProps) {
  const activeLat = touchedPoint?.lat ?? 6.5244;
  const activeLng = touchedPoint?.lng ?? 3.3792;

  const [query, setQuery] = useState("");
  const [trafficRoads, setTrafficRoads] = useState<TrafficRoad[]>([]);
  const [trafficStats, setTrafficStats] = useState<{ holdUpPct: number; avgSpeedKmh: number; roads: number }>({
    holdUpPct: 0,
    avgSpeedKmh: 40,
    roads: 0,
  });
  const [loadingTraffic, setLoadingTraffic] = useState(false);
  const [focusedRoad, setFocusedRoad] = useState<TrafficRoad | null>(null);
  const [activeRouteMeta, setActiveRouteMeta] = useState<{ primaryPts: number; bypassPts: number } | null>(null);

  const fetchTrafficFor = async (tLat: number, tLng: number, forceRefresh = false) => {
    setLoadingTraffic(true);
    try {
      const res = await fetch(`/api/traffic-radar?lat=${tLat}&lng=${tLng}${forceRefresh ? "&refresh=1" : ""}`);
      if (!res.ok) return;
      const d = (await res.json()) as { holdUpPct?: number; gridlockPct?: number; avgSpeedKmh?: number; roads?: TrafficRoad[] };
      const roads = d.roads ?? [];
      setTrafficRoads(roads);
      setTrafficStats({
        holdUpPct: d.holdUpPct ?? d.gridlockPct ?? 0,
        avgSpeedKmh: d.avgSpeedKmh ?? 40,
        roads: roads.length,
      });
    } catch {
      // Keep previous road state on transient network drop
    } finally {
      setLoadingTraffic(false);
    }
  };

  useEffect(() => {
    void fetchTrafficFor(activeLat, activeLng);
  }, [activeLat, activeLng]);

  const matchingCities = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return cities.slice(0, 6);
    return cities
      .filter((c) => `${c.name} ${c.tag}`.toLowerCase().includes(q))
      .slice(0, 6);
  }, [cities, query]);

  const nearestFlights = useMemo(() => {
    return [...flights]
      .sort((a, b) => haversineKm(activeLat, activeLng, a.lat, a.lng) - haversineKm(activeLat, activeLng, b.lat, b.lng))
      .slice(0, 3);
  }, [flights, activeLat, activeLng]);

  const nearestVessels = useMemo(() => {
    return [...LIVE_VESSELS]
      .map((v) => ({ ...v, distKm: Math.round(haversineKm(activeLat, activeLng, v.lat, v.lng)) }))
      .sort((a, b) => a.distKm - b.distKm)
      .slice(0, 3);
  }, [activeLat, activeLng]);

  const gmapsUrl = `https://www.google.com/maps?q=${activeLat.toFixed(5)},${activeLng.toFixed(5)}`;
  const osmUrl = `https://www.openstreetmap.org/?mlat=${activeLat.toFixed(5)}&mlon=${activeLng.toFixed(5)}#map=15/${activeLat.toFixed(5)}/${activeLng.toFixed(5)}`;

  return (
    <div className="space-y-3">
      {/* Coordinate Pin & Native Navigation Bar */}
      <div className="ios-squircle border border-emerald-500/25 bg-slate-950/75 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
              <MapPin className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <div className="truncate font-sans text-xs font-bold text-white">
                {city}, {state}
              </div>
              <div className="font-mono text-[10px] text-emerald-300 tabular-nums">
                {activeLat.toFixed(4)}° N, {activeLng.toFixed(4)}° E
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <a
              href={gmapsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1.5 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25 transition"
            >
              <Navigation className="h-3 w-3" />
              <span>Route Map</span>
              <ExternalLink className="h-2.5 w-2.5 opacity-75" />
            </a>
            <a
              href={osmUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1.5 font-mono text-[10px] font-semibold text-zinc-200 hover:bg-white/10 transition"
            >
              <Compass className="h-3 w-3 text-emerald-300" />
              <span>Street View</span>
            </a>
            <button
              type="button"
              onClick={() => void fetchTrafficFor(activeLat, activeLng, true)}
              disabled={loadingTraffic}
              className="inline-flex items-center gap-1 rounded-xl border border-emerald-400/30 bg-emerald-500/10 px-2.5 py-1.5 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/20 transition disabled:opacity-50"
            >
              <RefreshCw className={`h-3 w-3 ${loadingTraffic ? "animate-spin" : ""}`} />
              <span>Sync Roads</span>
            </button>
          </div>
        </div>

        {/* Quick City / Corridor Search */}
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Jump coordinate to Nigerian city or state..."
            className="w-full rounded-xl border border-white/10 bg-black/40 py-2 pl-8 pr-3 font-sans text-xs text-white placeholder:text-zinc-500 focus:border-emerald-400/50 focus:outline-none"
          />
        </div>

        {matchingCities.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {matchingCities.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => {
                  onTouchLocation(c.lat, c.lng);
                  setQuery("");
                }}
                className="rounded-lg border border-white/10 bg-white/5 px-2 py-1 font-mono text-[10px] text-zinc-200 hover:border-emerald-400/40 hover:bg-emerald-500/15 hover:text-emerald-200 transition"
              >
                {c.name} · {c.tag}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Focused Road / Route Summary (when user taps a road or OSRM route) */}
      {(focusedRoad || activeRouteMeta) && (
        <div className="ios-squircle border border-amber-400/35 bg-amber-500/10 p-3 flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-0.5">
            <div className="font-mono text-[10px] font-bold uppercase text-amber-300">
              {focusedRoad ? `Focused Corridor · ${focusedRoad.status}` : "OSRM Bypass Route Ready"}
            </div>
            <div className="font-sans text-xs font-semibold text-white">
              {focusedRoad
                ? `${focusedRoad.name} — ${focusedRoad.speedKmh} km/h${focusedRoad.delayMin > 0 ? ` (+${focusedRoad.delayMin}m delay)` : ""}`
                : `${activeRouteMeta?.primaryPts ?? 0} primary waypoints · ${activeRouteMeta?.bypassPts ?? 0} bypass waypoints`}
            </div>
          </div>
          {focusedRoad?.coords?.[0] && (
            <a
              href={`https://www.google.com/maps?q=${focusedRoad.coords[0][1]},${focusedRoad.coords[0][0]}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-xl border border-amber-300/40 bg-amber-400/20 px-2.5 py-1 font-mono text-[10px] font-bold text-amber-100 hover:bg-amber-400/30"
            >
              <span>Navigate Road</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          )}
        </div>
      )}

      {/* Nearest Live Flights & Maritime Vessels */}
      <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
        <div className="ios-squircle border border-sky-500/20 bg-slate-950/65 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-sky-300">
              <Plane className="h-3.5 w-3.5" />
              <span>Nearest Airspace ({flights.length})</span>
            </span>
          </div>
          {nearestFlights.length === 0 ? (
            <p className="font-mono text-[10px] text-zinc-500">Airspace telemetry paused or empty.</p>
          ) : (
            <div className="space-y-1.5">
              {nearestFlights.map((f) => (
                <button
                  key={f.icao24}
                  type="button"
                  onClick={() => {
                    onSelectFlight?.(f);
                    onTouchLocation(f.lat, f.lng);
                  }}
                  className="w-full flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-left hover:border-sky-400/40 hover:bg-sky-500/10 transition"
                >
                  <div className="min-w-0">
                    <div className="truncate font-mono text-[11px] font-bold text-white">{f.callsign || f.icao24}</div>
                    <div className="truncate font-mono text-[9px] text-zinc-400">{f.originCountry}</div>
                  </div>
                  <div className="text-right font-mono text-[10px] text-sky-300 tabular-nums shrink-0 ml-2">
                    {Math.round(f.velocityKmh)} km/h
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="ios-squircle border border-cyan-500/20 bg-slate-950/65 p-3 space-y-2">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-cyan-300">
              <Anchor className="h-3.5 w-3.5" />
              <span>Nearest Ports &amp; Vessels</span>
            </span>
          </div>
          <div className="space-y-1.5">
            {nearestVessels.map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => onTouchLocation(v.lat, v.lng)}
                className="w-full flex items-center justify-between rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 text-left hover:border-cyan-400/40 hover:bg-cyan-500/10 transition"
              >
                <div className="min-w-0">
                  <div className="truncate font-mono text-[11px] font-bold text-white">{v.name}</div>
                  <div className="truncate font-mono text-[9px] text-zinc-400">{v.port} · {v.route}</div>
                </div>
                <div className="text-right font-mono text-[10px] text-cyan-300 tabular-nums shrink-0 ml-2">
                  {v.knots} kts · {v.distKm}km
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* LIVE TRAFFIC TRACKER + OSRM ROUTE & BYPASS ENGINE */}
      <TrafficTrackerPanel
        trafficStats={trafficStats}
        trafficRoads={trafficRoads}
        userLat={activeLat}
        userLng={activeLng}
        onFocusRoad={(road) => setFocusedRoad(road)}
        onDrawRoute={(primary, bypass) =>
          setActiveRouteMeta({ primaryPts: primary?.length ?? 0, bypassPts: bypass?.length ?? 0 })
        }
        onRefresh={() => void fetchTrafficFor(activeLat, activeLng, true)}
      />
    </div>
  );
}
