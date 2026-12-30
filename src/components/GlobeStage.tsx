"use client";

import { AirplaneTilt } from "@phosphor-icons/react";
import { useState } from "react";
import { CityTelemetry, CorridorArc, FlightState, LangMode, OpsLens } from "@/lib/types";
import { LiveNigeriaMap } from "./LiveNigeriaMap";

interface GlobeStageProps {
  cities: CityTelemetry[];
  arcs: CorridorArc[];
  flights: FlightState[];
  airspaceSource: "OPENSKY_LIVE" | "FALLBACK_SIM";
  lens: OpsLens;
  lang: LangMode;
  activeCityId?: string;
  touchedPoint: { lat: number; lng: number } | null;
  ecoMode?: boolean;
  city?: string;
  state?: string;
  headlines?: string[];
  onTouchLocation: (lat: number, lng: number) => void;
  onSelectCity: (city: CityTelemetry) => void;
  onSelectFlight: (flight: FlightState) => void;
}

export function GlobeStage({
  cities,
  flights,
  airspaceSource,
  touchedPoint,
  city,
  state,
  headlines = [],
  onTouchLocation,
  onSelectFlight,
}: GlobeStageProps) {
  const [showFlights, setShowFlights] = useState(true);

  return (
    <div className="bento-card relative flex h-full min-h-[430px] flex-col overflow-hidden rounded-3xl p-4 sm:p-5">
      <div className="z-10 flex flex-wrap items-center justify-between gap-2 pb-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2 w-2 rounded-full bg-emerald-400" />
            <h2 className="font-sans text-sm font-bold tracking-tight text-white">
              Live Coordinate &amp; Route Hub
            </h2>
          </div>
          <p className="mt-0.5 font-sans text-xs text-zinc-400">
            Real-time road hold-ups, OSRM bypass routes, nearby airspace &amp; ports — jump to any city or open native maps
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowFlights((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-mono text-[11px] font-semibold transition ${
              showFlights
                ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-200"
                : "border-white/10 bg-white/5 text-zinc-400 hover:text-white"
            }`}
          >
            <AirplaneTilt weight="duotone" className="h-3.5 w-3.5" />
            <span>{flights.length} {airspaceSource === "OPENSKY_LIVE" ? "Live" : "Air"}</span>
          </button>
        </div>
      </div>

      <div className="relative mt-1 flex-1 min-h-[340px] w-full overflow-visible rounded-2xl bg-[#04060c]">
        <LiveNigeriaMap
          cities={cities}
          flights={showFlights ? flights : []}
          touchedPoint={touchedPoint}
          city={city}
          state={state}
          headlines={headlines}
          onTouchLocation={onTouchLocation}
          onSelectFlight={onSelectFlight}
        />
      </div>
    </div>
  );
}
