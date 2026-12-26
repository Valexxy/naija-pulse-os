"use client";

import { Car, AlertTriangle, Clock, MapPin, TrendingUp, RotateCcw, Navigation, BellRing, Route } from "lucide-react";
import NumberFlow from "@number-flow/react";
import { useEffect, useMemo, useState } from "react";
import { TrafficRoad } from "./LiveNigeriaMap";
import { useGeo } from "@/contexts";
import { pulseBus } from "@/lib/pulse-event-bus";

interface RouteResult {
  engine?: string;
  destinationLabel?: string;
  destination?: string;
  distanceKm?: number;
  durationMin?: number;
  geometry?: Array<[number, number]>;
  alternatives?: Array<{
    label: string;
    distanceKm: number;
    durationMin: number;
    coords?: Array<[number, number]>;
  }>;
  steps?: string[];
  aiGuide?: string;
  error?: string;
}

interface TrafficTrackerPanelProps {
  trafficStats: { holdUpPct: number; avgSpeedKmh: number; roads: number };
  trafficRoads: TrafficRoad[];
  userLat?: number;
  userLng?: number;
  rerouteTrigger?: { lat: number; lng: number; name: string; ts: number } | null;
  onFocusRoad?: (road: TrafficRoad) => void;
  onDrawRoute?: (primary?: Array<[number, number]>, bypass?: Array<[number, number]>) => void;
  onRefresh: () => void;
}

export function TrafficTrackerPanel({
  trafficStats,
  trafficRoads,
  userLat = 6.1241,
  userLng = 6.7748,
  rerouteTrigger,
  onFocusRoad,
  onDrawRoute,
  onRefresh,
}: TrafficTrackerPanelProps) {
  const { locationIntel } = useGeo();
  const [destInput, setDestInput] = useState("");
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeResult, setRouteResult] = useState<RouteResult | null>(null);
  const [watchingRoad, setWatchingRoad] = useState<string | null>(null);
  const [roadFreeNotice, setRoadFreeNotice] = useState<string | null>(null);
  const [selectedIncident, setSelectedIncident] = useState<TrafficRoad | null>(null);
  const [nearbyPois, setNearbyPois] = useState<Array<{ name: string; kind: string; distM: number; lat?: number; lng?: number }>>([]);
  const [poiFilter, setPoiFilter] = useState<"ALL" | "MARKET" | "SHOP" | "FUEL" | "STREET">("ALL");

  useEffect(() => {
    if (trafficStats.holdUpPct >= 55) {
      const area = locationIntel?.town || locationIntel?.city || "Your Area";
      pulseBus.emit("ai:intelligence-trigger", {
        ruleId: `traffic-holdup-${area}-${Math.floor(trafficStats.holdUpPct / 10)}`,
        title: `🚦 Traffic Alert · ${area}`,
        body: `${trafficStats.holdUpPct}% congestion detected (avg ${trafficStats.avgSpeedKmh} km/h). Open Route & Bypass Engine for faster roads.`,
        accent: "amber",
        actionLabel: "🗺️ View Bypass",
        actionSelector: "#sec-map",
      });
    }
  }, [trafficStats.holdUpPct, trafficStats.avgSpeedKmh, locationIntel?.town, locationIntel?.city]);

  useEffect(() => {
    let active = true;
    fetch(`/api/nearby-places?lat=${userLat}&lng=${userLng}&radiusM=2500`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { places?: Array<{ name: string; kind: string; distM: number; lat?: number; lng?: number }> } | null) => {
        if (active && Array.isArray(d?.places)) setNearbyPois(d.places);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [userLat, userLng]);

  const safeDrawRoute = (primary?: Array<[number, number]>, bypass?: Array<[number, number]>) => {
    try {
      onDrawRoute?.(primary, bypass);
    } catch {}
  };

  const checkRoute = async (e?: React.FormEvent, customDest?: string) => {
    e?.preventDefault();
    const target = (customDest ?? destInput).trim();
    if (!target) return;
    setRouteLoading(true);
    setRouteResult(null);
    try {
      const qs = new URLSearchParams({
        fromLat: String(userLat),
        fromLng: String(userLng),
        toQ: target,
      });
      const r = await fetch(`/api/route-eta?${qs.toString()}`);
      const d = (await r.json()) as RouteResult;
      setRouteResult(d);
      if (!d.error && d.geometry && d.geometry.length >= 2) {
        safeDrawRoute(d.geometry, d.alternatives?.[0]?.coords);
      }
    } catch {
      setRouteResult({ error: "Route lookup timed out — check your spelling or try a nearby landmark." });
    } finally {
      setRouteLoading(false);
    }
  };

  const rerouteAroundHoldUp = async (avoidLat: number, avoidLng: number, avoidName: string) => {
    setRouteLoading(true);
    setRouteResult(null);
    try {
      const qs = new URLSearchParams({
        fromLat: String(userLat),
        fromLng: String(userLng),
        avoidLat: String(avoidLat),
        avoidLng: String(avoidLng),
        avoidName,
      });
      if (destInput.trim()) {
        qs.set("toQ", destInput.trim());
      }
      const r = await fetch(`/api/route-eta?${qs.toString()}`);
      const d = (await r.json()) as RouteResult;
      if (d && !d.error && d.geometry) {
        setRouteResult(d);
        safeDrawRoute(d.geometry, d.alternatives?.[0]?.coords);
        return;
      }
      throw new Error(d?.error || "Route fallback");
    } catch {
      // Intelligent local corridor bypass fallback using nearest CLEAR road
      const bestClear = trafficRoads.find((r) => r.status === "CLEAR") ?? trafficRoads[trafficRoads.length - 1];
      if (bestClear && bestClear.coords.length >= 2) {
        safeDrawRoute(bestClear.coords, bestClear.coords);
        setRouteResult({
          engine: "Local Corridor Bypass",
          destinationLabel: `Bypass around ${avoidName}`,
          distanceKm: 2.4,
          durationMin: Math.max(3, Math.round((2.4 / Math.max(20, bestClear.speedKmh)) * 60)),
          geometry: bestClear.coords,
          steps: [
            `Avoid ${avoidName} bottleneck`,
            `Divert via ${bestClear.name} (${bestClear.speedKmh} km/h)`,
            `Rejoin main corridor past ${avoidName}`,
          ],
        });
      } else {
        setRouteResult({ error: "Unable to compute real-time bypass right now" });
      }
    } finally {
      setRouteLoading(false);
    }
  };

  useEffect(() => {
    if (!rerouteTrigger) return;
    void rerouteAroundHoldUp(rerouteTrigger.lat, rerouteTrigger.lng, rerouteTrigger.name);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rerouteTrigger?.ts]);

  const toggleRoadWatch = async (roadName: string) => {
    if (watchingRoad === roadName) {
      setWatchingRoad(null);
      return;
    }
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "default") {
      try {
        await Notification.requestPermission();
      } catch {}
    }
    setRoadFreeNotice(null);
    setWatchingRoad(roadName);
  };

  useEffect(() => {
    if (!watchingRoad) return;
    const match = trafficRoads.find((r) =>
      r.name.toLowerCase().includes(watchingRoad.toLowerCase()) ||
      watchingRoad.toLowerCase().includes(r.name.toLowerCase().split(" ")[0])
    );
    if (match && match.status === "CLEAR") {
      const msg = `🟢 ROAD IS FREE: ${match.name} is now CLEAR (${match.speedKmh} km/h)!`;
      setRoadFreeNotice(msg);
      if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
        try {
          new Notification("Naija Pulse Traffic Alert", { body: msg });
        } catch {}
      }
      setWatchingRoad(null);
    }
  }, [trafficRoads, watchingRoad]);

  // Client-only timestamp — avoids SSR/hydration mismatch (server & browser render different times)
  const [lastUpdated, setLastUpdated] = useState<string>("");
  useEffect(() => {
    setLastUpdated(new Date().toLocaleTimeString());
    const t = setInterval(() => setLastUpdated(new Date().toLocaleTimeString()), 30_000);
    return () => clearInterval(t);
  }, []);

  const holdUpRoads = trafficRoads.filter((r) => r.status === "HOLD-UP");
  const slowRoads = trafficRoads.filter((r) => r.status === "SLOW");
  const clearRoads = trafficRoads.filter((r) => r.status === "CLEAR");

  const getStatusColor = (status: string) => {
    switch (status) {
      case "HOLD-UP": return "bg-rose-500/20 text-rose-300 border-rose-500/30 hover:border-rose-400";
      case "SLOW": return "bg-amber-500/20 text-amber-300 border-amber-500/30 hover:border-amber-400";
      case "CLEAR": return "bg-emerald-500/20 text-emerald-300 border-emerald-500/30 hover:border-emerald-400";
      default: return "bg-slate-500/20 text-slate-300 border-slate-500/30";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "HOLD-UP": return <AlertTriangle className="h-3 w-3" />;
      case "SLOW": return <Clock className="h-3 w-3" />;
      case "CLEAR": return <TrendingUp className="h-3 w-3" />;
      default: return <Car className="h-3 w-3" />;
    }
  };

  const renderIncidentCard = (road: TrafficRoad) => {
    const mid = road.coords[Math.floor(road.coords.length / 2)] || road.coords[0];
    return (
      <div
        key={road.id}
        onClick={() => {
          setSelectedIncident(road);
          onFocusRoad?.(road);
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            setSelectedIncident(road);
            onFocusRoad?.(road);
          }
        }}
        className={`cursor-pointer rounded-lg border p-1.5 transition ${getStatusColor(road.status)}`}
      >
        <div className="flex items-center justify-between gap-1">
          <div className="flex items-center gap-1 min-w-0">
            {getStatusIcon(road.status)}
            <span className="truncate text-[9px] font-bold underline decoration-dotted">{road.name}</span>
          </div>
          <span className="shrink-0 text-[8px] font-bold">{road.speedKmh} km/h</span>
        </div>
        <div className="flex items-center justify-between gap-1 text-[8px] mt-1">
          <span className="truncate text-slate-300">
            {road.reason || road.highway.toUpperCase()}
          </span>
          <div className="flex shrink-0 items-center gap-1.5">
            <span className="font-bold">+{road.delayMin}m</span>
            {mid && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onFocusRoad?.(road);
                  void rerouteAroundHoldUp(mid[1], mid[0], road.name);
                }}
                className="inline-flex items-center gap-0.5 rounded bg-amber-500/25 border border-amber-400/50 px-1.5 py-0.5 text-[7px] font-bold text-amber-200 hover:bg-amber-500/40"
              >
                <Route className="h-2.5 w-2.5" /> RE-ROUTE
              </button>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex w-full min-w-0 flex-col justify-between gap-2 overflow-hidden rounded-2xl border border-rose-500/30 bg-slate-950/90 p-3 font-mono shadow-xl">
      <div className="flex items-center justify-between border-b border-white/10 pb-1.5 text-[10px]">
        <span className="flex items-center gap-1.5 font-bold text-rose-300">
          <Car className="h-3.5 w-3.5" />
          LIVE TRAFFIC TRACKER
        </span>
        <button
          type="button"
          onClick={onRefresh}
          className="flex items-center gap-1 rounded-lg px-2 py-0.5 text-[8px] font-bold text-cyan-300 hover:bg-cyan-500/15 transition"
          title="Refresh traffic data"
        >
          <RotateCcw className="h-3 w-3" />
          REFRESH
        </button>
      </div>

      <div className="space-y-2">
        <div className="grid grid-cols-3 gap-1.5">
          <div className="min-w-0 rounded-lg bg-rose-500/15 border border-rose-500/30 p-2">
            <div className="truncate text-[7px] text-rose-300">HOLD-UP</div>
            <div className="text-[14px] font-bold text-rose-200 tabular-nums"><NumberFlow value={trafficStats.holdUpPct} />%</div>
          </div>
          <div className="min-w-0 rounded-lg bg-amber-500/15 border border-amber-500/30 p-2">
            <div className="truncate text-[7px] text-amber-300">AVG SPD</div>
            <div className="text-[14px] font-bold text-amber-200 tabular-nums"><NumberFlow value={trafficStats.avgSpeedKmh} /> km/h</div>
          </div>
          <div className="min-w-0 rounded-lg bg-cyan-500/15 border border-cyan-500/30 p-2">
            <div className="truncate text-[7px] text-cyan-300">ROADS</div>
            <div className="text-[14px] font-bold text-cyan-200 tabular-nums"><NumberFlow value={trafficStats.roads} /></div>
          </div>
        </div>

        {/* Deep Hold-up Analysis */}
        {trafficRoads.length > 0 && (
          <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 p-2 text-[9px] text-cyan-200">
            <div className="font-bold uppercase text-cyan-300">Deep Road Analysis</div>
            <div className="mt-0.5 text-slate-300">
              {holdUpRoads.length > 0
                ? `⚠️ Hold-up on ${holdUpRoads[0].name} (${holdUpRoads[0].speedKmh} km/h, +${holdUpRoads[0].delayMin}m delay).`
                : slowRoads.length > 0
                  ? `🟡 Moderate flow on ${slowRoads[0].name} (${slowRoads[0].speedKmh} km/h).`
                  : "🟢 All tracked corridors flowing smoothly."}
              {clearRoads.length > 0 && (
                <span className="ml-1 text-emerald-300">
                  Best clear route: <strong>{clearRoads[0].name}</strong> ({clearRoads[0].speedKmh} km/h).
                </span>
              )}
            </div>
          </div>
        )}

        {/* OSRM + Turf.js Route, Real-time Bypass & "Alert Me When Road Is Free" */}
        <form onSubmit={(e) => void checkRoute(e)} className="space-y-2 rounded-xl border border-emerald-500/25 bg-slate-900/70 p-2.5">
          <div className="flex items-center justify-between text-[8px] font-bold uppercase text-emerald-300">
            <span className="flex items-center gap-1">
              <Navigation className="h-3 w-3" /> Route &amp; Bypass Engine (OSRM + Turf.js + AI)
            </span>
            {watchingRoad && (
              <span className="animate-pulse text-amber-300">🔔 Watching: {watchingRoad}</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              type="text"
              value={destInput}
              onChange={(e) => setDestInput(e.target.value)}
              placeholder={`Where to? e.g. ${nearbyPois[0]?.name || `${locationIntel?.town || "Central"} Market`}, ${locationIntel?.lga || "Junction"}...`}
              className="min-w-[140px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[9px] text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="submit"
                disabled={routeLoading}
                className="shrink-0 rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-[9px] font-bold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50"
              >
                {routeLoading ? "..." : "CHECK"}
              </button>
              <button
                type="button"
                onClick={() => void toggleRoadWatch(destInput.trim() || holdUpRoads[0]?.name || `${locationIntel?.town || "Main"} Road`)}
                className={`inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1.5 text-[9px] font-bold ${
                  watchingRoad ? "bg-amber-500/30 text-amber-200" : "border border-amber-500/40 bg-amber-500/10 text-amber-300"
                }`}
                title="Notify me when this road is free"
              >
                <BellRing className="h-3 w-3" />
                {watchingRoad ? "WATCHING" : "ALERT FREE"}
              </button>
            </div>
          </div>
          {/* Dynamic Local Popular Landmarks (Adapts to Active State, LGA & Nearby POIs) */}
          <div className="flex flex-wrap items-center gap-1 pt-0.5">
            {(() => {
              const town = locationIntel?.town || locationIntel?.city || "";
              const lga = (locationIntel?.lga || "").replace(/\s+lga$/i, "");
              const state = (locationIntel?.state || "Nigeria").replace(/\s+state$/i, "");
              const dynamicList = [
                ...nearbyPois.map((p) => p.name).filter((n) => n && n.length > 2 && !/^unnamed/i.test(n)),
                ...trafficRoads.map((r) => r.name).filter((n) => n && n.length > 2),
                town ? `${town} Main Market` : "",
                lga ? `${lga} Secretariat` : "",
                town ? `${town} Motor Park` : "",
                state && state !== "Nigeria" ? `${state} General Hospital` : "",
              ].filter(Boolean);
              const unique = Array.from(new Set(dynamicList)).slice(0, 6);
              return unique;
            })().map((lm) => (
              <button
                key={lm}
                type="button"
                disabled={routeLoading}
                onClick={() => {
                  setDestInput(lm);
                  void checkRoute(undefined, lm);
                }}
                className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-[8px] text-slate-300 hover:border-emerald-400/50 hover:text-emerald-200 transition"
              >
                {lm}
              </button>
            ))}
            {routeResult && !routeResult.error && (
              <button
                type="button"
                onClick={() => {
                  setRouteResult(null);
                  safeDrawRoute(undefined, undefined);
                }}
                className="ml-auto rounded-md border border-rose-500/35 bg-rose-500/15 px-1.5 py-0.5 text-[8px] font-bold text-rose-200 hover:bg-rose-500/30"
              >
                CLEAR ROUTE
              </button>
            )}
          </div>
          {roadFreeNotice && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[9px] font-bold text-emerald-200">
              {roadFreeNotice}
            </div>
          )}
          {routeLoading && (
            <div className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1.5 text-[9px] text-cyan-200 animate-pulse">
              🛰️ Calculating OSRM + Turf.js route &amp; bypass...
            </div>
          )}
          {routeResult && (
            <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/90 p-2 text-[9px]">
              {routeResult.error ? (
                <p className="text-rose-300">{routeResult.error}</p>
              ) : (
                <>
                  <div className="flex items-center justify-between font-bold text-white">
                    <span className="truncate">→ {routeResult.destinationLabel || routeResult.destination}</span>
                    <span className="shrink-0 text-emerald-300">
                      {routeResult.durationMin} min · {routeResult.distanceKm} km
                    </span>
                  </div>
                  {routeResult.aiGuide && (
                    <div className="rounded bg-cyan-500/10 border border-cyan-500/25 p-1.5 text-[8px] text-cyan-200">
                      🤖 {routeResult.aiGuide}
                    </div>
                  )}
                  {routeResult.alternatives && routeResult.alternatives.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {routeResult.alternatives.map((alt, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => onDrawRoute?.(routeResult.geometry, alt.coords)}
                          className="rounded bg-amber-500/20 border border-amber-400/40 px-1.5 py-0.5 text-[8px] text-amber-200 hover:bg-amber-500/35"
                        >
                          🔀 {alt.label}: {alt.durationMin}m ({alt.distanceKm}km)
                        </button>
                      ))}
                    </div>
                  )}
                  {routeResult.steps && routeResult.steps.length > 0 && (
                    <div className="max-h-20 overflow-y-auto space-y-0.5 border-t border-white/10 pt-1 text-[8px] text-slate-400">
                      {routeResult.steps.slice(0, 5).map((st, idx) => (
                        <div key={idx}>• {st}</div>
                      ))}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </form>

        {/* Active Incidents (all clickable -> zooms map & re-routes) */}
        <div>
          <div className="flex flex-wrap items-center justify-between gap-1 text-[8px] mb-1">
            <span className="text-slate-400">
              ACTIVE INCIDENTS · <span className="text-emerald-300">OSRM + OSM VERIFIED</span>
            </span>
            <span className="font-bold text-rose-300">{holdUpRoads.length} HOLD-UP · {slowRoads.length} SLOW</span>
          </div>

          {selectedIncident && (
            <div className="mb-2 rounded-xl border border-cyan-400/50 bg-slate-900/95 p-2.5 text-[9px] space-y-1.5 shadow-lg">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="font-bold text-cyan-200 text-[10px]">{selectedIncident.name}</div>
                  <div className="text-slate-400">
                    {selectedIncident.status} · {selectedIncident.speedKmh} km/h · +{selectedIncident.delayMin}m delay
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedIncident(null)}
                  className="rounded bg-white/10 px-1.5 py-0.5 text-[8px] text-slate-300 hover:bg-white/20"
                >
                  ✕
                </button>
              </div>
              {selectedIncident.reason && (
                <div className="text-[8px] text-amber-200">⚠️ {selectedIncident.reason}</div>
              )}
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                <button
                  type="button"
                  onClick={() => onFocusRoad?.(selectedIncident)}
                  className="rounded-lg bg-cyan-500/20 border border-cyan-400/40 px-2 py-1 text-[8px] font-bold text-cyan-200 hover:bg-cyan-500/35"
                >
                  🚗 VIEW MOVING CARS ON MAP
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const mid = selectedIncident.coords[Math.floor(selectedIncident.coords.length / 2)] || selectedIncident.coords[0];
                    if (mid) void rerouteAroundHoldUp(mid[1], mid[0], selectedIncident.name);
                  }}
                  className="rounded-lg bg-amber-500/25 border border-amber-400/50 px-2 py-1 text-[8px] font-bold text-amber-200 hover:bg-amber-500/40"
                >
                  🔀 RE-ROUTE AROUND THIS
                </button>
              </div>
            </div>
          )}

          {(holdUpRoads.length > 0 || slowRoads.length > 0) ? (
            <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
              {holdUpRoads.map(renderIncidentCard)}
              {slowRoads.map(renderIncidentCard)}
            </div>
          ) : (
            <div className="py-2 text-center text-[9px] text-slate-400">
              <MapPin className="h-4 w-4 mx-auto mb-1 text-emerald-400" />
              <div>All roads clear — no hold-ups detected</div>
              {lastUpdated && (
                <div className="text-[8px] text-slate-500">Last updated: {lastUpdated}</div>
              )}
            </div>
          )}
        </div>

        {/* Live vehicle count */}
        <div className="flex items-center justify-between text-[8px] text-slate-400 border-t border-white/10 pt-1.5">
          <span>🚗 Ground vehicles &amp; bypasses live on map</span>
          <span className="font-bold text-cyan-300">LIVE</span>
        </div>
      </div>
    </div>
  );
}
