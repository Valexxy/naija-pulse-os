"use client";

import { Car, AlertTriangle, Clock, MapPin, TrendingUp, RotateCcw, Navigation, BellRing } from "lucide-react";
import { useEffect, useState } from "react";
import { TrafficRoad } from "./LiveNigeriaMap";

interface RouteResult {
  destinationLabel?: string;
  distanceKm?: number;
  durationMin?: number;
  alternatives?: Array<{ label: string; distanceKm: number; durationMin: number }>;
  steps?: string[];
  error?: string;
}

interface TrafficTrackerPanelProps {
  trafficStats: { gridlockPct: number; avgSpeedKmh: number; roads: number };
  trafficRoads: TrafficRoad[];
  userLat?: number;
  userLng?: number;
  onRefresh: () => void;
}

export function TrafficTrackerPanel({ trafficStats, trafficRoads, userLat = 6.1241, userLng = 6.7748, onRefresh }: TrafficTrackerPanelProps) {
  const [destInput, setDestInput] = useState("");
  const [routeLoading, setRouteLoading] = useState(false);
  const [routeResult, setRouteResult] = useState<RouteResult | null>(null);
  const [watchingRoad, setWatchingRoad] = useState<string | null>(null);
  const [roadFreeNotice, setRoadFreeNotice] = useState<string | null>(null);

  const checkRoute = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!destInput.trim()) return;
    setRouteLoading(true);
    setRouteResult(null);
    try {
      const qs = new URLSearchParams({
        fromLat: String(userLat),
        fromLng: String(userLng),
        to: destInput.trim(),
      });
      const r = await fetch(`/api/route-eta?${qs.toString()}`);
      const d = (await r.json()) as RouteResult;
      setRouteResult(d);
    } catch {
      setRouteResult({ error: "Unable to calculate route right now" });
    } finally {
      setRouteLoading(false);
    }
  };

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
  const gridlockRoads = trafficRoads.filter((r) => r.status === "GRIDLOCK");
  const slowRoads = trafficRoads.filter((r) => r.status === "SLOW");
  const clearRoads = trafficRoads.filter((r) => r.status === "CLEAR");

  const getStatusColor = (status: string) => {
    switch (status) {
      case "GRIDLOCK": return "bg-rose-500/20 text-rose-300 border-rose-500/30";
      case "SLOW": return "bg-amber-500/20 text-amber-300 border-amber-500/30";
      case "CLEAR": return "bg-emerald-500/20 text-emerald-300 border-emerald-500/30";
      default: return "bg-slate-500/20 text-slate-300 border-slate-500/30";
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "GRIDLOCK": return <AlertTriangle className="h-3 w-3" />;
      case "SLOW": return <Clock className="h-3 w-3" />;
      case "CLEAR": return <TrendingUp className="h-3 w-3" />;
      default: return <Car className="h-3 w-3" />;
    }
  };

  return (
    <div className="flex flex-col justify-between gap-2 rounded-2xl border border-rose-500/30 bg-slate-950/90 p-3 font-mono shadow-xl">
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
        {/* Summary Stats */}
        <div className="grid grid-cols-3 gap-1">
          <div className="rounded-lg bg-rose-500/15 border border-rose-500/30 p-2">
            <div className="text-[7px] text-rose-300">GRIDLOCK %</div>
            <div className="text-[14px] font-bold text-rose-200">{trafficStats.gridlockPct}%</div>
          </div>
          <div className="rounded-lg bg-amber-500/15 border border-amber-500/30 p-2">
            <div className="text-[7px] text-amber-300">AVG SPEED</div>
            <div className="text-[14px] font-bold text-amber-200">{trafficStats.avgSpeedKmh} km/h</div>
          </div>
          <div className="rounded-lg bg-cyan-500/15 border border-cyan-500/30 p-2">
            <div className="text-[7px] text-cyan-300">ROADS TRACKED</div>
            <div className="text-[14px] font-bold text-cyan-200">{trafficStats.roads}</div>
          </div>
        </div>

        {/* Deep Gridlock Analysis */}
        {trafficRoads.length > 0 && (
          <div className="rounded-lg border border-cyan-500/25 bg-cyan-500/10 p-2 text-[9px] text-cyan-200">
            <div className="font-bold uppercase text-cyan-300">Deep Road Analysis</div>
            <div className="mt-0.5 text-slate-300">
              {gridlockRoads.length > 0
                ? `⚠️ Bottleneck on ${gridlockRoads[0].name} (${gridlockRoads[0].speedKmh} km/h, +${gridlockRoads[0].delayMin}m delay).`
                : slowRoads.length > 0
                  ? `🟡 Moderate congestion on ${slowRoads[0].name} (${slowRoads[0].speedKmh} km/h).`
                  : "🟢 All tracked corridors flowing smoothly."}
              {clearRoads.length > 0 && (
                <span className="ml-1 text-emerald-300">
                  Best clear route: <strong>{clearRoads[0].name}</strong> ({clearRoads[0].speedKmh} km/h).
                </span>
              )}
            </div>
          </div>
        )}

        {/* OSRM Route, Alternative Bypass & "Alert Me When Road Is Free" */}
        <form onSubmit={checkRoute} className="space-y-2 rounded-xl border border-emerald-500/25 bg-slate-900/70 p-2.5">
          <div className="flex items-center justify-between text-[8px] font-bold uppercase text-emerald-300">
            <span className="flex items-center gap-1">
              <Navigation className="h-3 w-3" /> Route & Bypass Checker (OSRM + OSM)
            </span>
            {watchingRoad && (
              <span className="animate-pulse text-amber-300">🔔 Watching: {watchingRoad}</span>
            )}
          </div>
          <div className="flex gap-1.5">
            <input
              type="text"
              value={destInput}
              onChange={(e) => setDestInput(e.target.value)}
              placeholder="Where to? e.g. Head Bridge Onitsha, Main Market..."
              className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[9px] text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={routeLoading}
              className="rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-[9px] font-bold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50"
            >
              {routeLoading ? "..." : "CHECK"}
            </button>
            <button
              type="button"
              onClick={() => void toggleRoadWatch(destInput.trim() || gridlockRoads[0]?.name || "Head Bridge")}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-[9px] font-bold ${
                watchingRoad ? "bg-amber-500/30 text-amber-200" : "border border-amber-500/40 bg-amber-500/10 text-amber-300"
              }`}
              title="Notify me when this road is free"
            >
              <BellRing className="h-3 w-3" />
              {watchingRoad ? "WATCHING" : "ALERT FREE"}
            </button>
          </div>
          {roadFreeNotice && (
            <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-[9px] font-bold text-emerald-200">
              {roadFreeNotice}
            </div>
          )}
          {routeResult && (
            <div className="space-y-1.5 rounded-lg border border-slate-800 bg-slate-950/90 p-2 text-[9px]">
              {routeResult.error ? (
                <p className="text-rose-300">{routeResult.error}</p>
              ) : (
                <>
                  <div className="flex items-center justify-between font-bold text-white">
                    <span className="truncate">→ {routeResult.destinationLabel}</span>
                    <span className="shrink-0 text-emerald-300">
                      {routeResult.durationMin} min · {routeResult.distanceKm} km
                    </span>
                  </div>
                  {routeResult.alternatives && routeResult.alternatives.length > 0 && (
                    <div className="flex flex-wrap gap-1">
                      {routeResult.alternatives.map((alt, idx) => (
                        <span key={idx} className="rounded bg-cyan-500/15 px-1.5 py-0.5 text-[8px] text-cyan-200">
                          {alt.label}: {alt.durationMin}m ({alt.distanceKm}km)
                        </span>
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

        {/* Active Incidents */}
        <div>
          <div className="flex items-center justify-between text-[8px] mb-1">
            <span className="text-slate-400">ACTIVE INCIDENTS</span>
            <span className="font-bold text-rose-300">{gridlockRoads.length} GRIDLOCK · {slowRoads.length} SLOW</span>
          </div>
          
          {gridlockRoads.length > 0 && (
            <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
              {gridlockRoads.map((road) => (
                <div key={road.id} className={`rounded-lg border p-1.5 ${getStatusColor(road.status)}`}>
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0">
                      {getStatusIcon(road.status)}
                      <span className="truncate text-[9px] font-bold">{road.name}</span>
                    </div>
                    <span className="shrink-0 text-[8px] font-bold text-rose-200">{road.speedKmh} km/h</span>
                  </div>
                  <div className="flex items-center justify-between text-[8px] mt-0.5">
                    <span className="text-slate-300">{road.highway.toUpperCase()}</span>
                    <span className="font-bold text-rose-200">+{road.delayMin} min delay</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {gridlockRoads.length === 0 && slowRoads.length > 0 && (
            <div className="space-y-1 max-h-32 overflow-y-auto pr-1">
              {slowRoads.map((road) => (
                <div key={road.id} className={`rounded-lg border p-1.5 ${getStatusColor(road.status)}`}>
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex items-center gap-1 min-w-0">
                      {getStatusIcon(road.status)}
                      <span className="truncate text-[9px] font-bold">{road.name}</span>
                    </div>
                    <span className="shrink-0 text-[8px] font-bold text-amber-200">{road.speedKmh} km/h</span>
                  </div>
                  <div className="flex items-center justify-between text-[8px] mt-0.5">
                    <span className="text-slate-300">{road.highway.toUpperCase()}</span>
                    <span className="font-bold text-amber-200">+{road.delayMin} min delay</span>
                  </div>
                </div>
              ))}
            </div>
          )}

          {gridlockRoads.length === 0 && slowRoads.length === 0 && (
            <div className="py-2 text-center text-[9px] text-slate-400">
              <MapPin className="h-4 w-4 mx-auto mb-1 text-emerald-400" />
              <div>All roads clear — no incidents detected</div>
              {lastUpdated && (
                <div className="text-[8px] text-slate-500">Last updated: {lastUpdated}</div>
              )}
            </div>
          )}
        </div>

        {/* Live vehicle count */}
        <div className="flex items-center justify-between text-[8px] text-slate-400 border-t border-white/10 pt-1.5">
          <span>🚗 Ground vehicles animating on map</span>
          <span className="font-bold text-cyan-300">LIVE</span>
        </div>
      </div>
    </div>
  );
}