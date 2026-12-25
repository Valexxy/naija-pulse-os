"use client";

import { Plane } from "lucide-react";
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
    <div className="bento-card relative flex h-full min-h-[430px] flex-col overflow-hidden rounded-2xl p-3 sm:p-4">
      <div className="z-10 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2 w-2 animate-ping rounded-full bg-emerald-400" />
            <span className="font-mono text-[11px] font-semibold tracking-widest text-emerald-400 uppercase">
              REAL-TIME 3D TACTICAL MAP
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Live 3D buildings, moving traffic, flights, ships &amp; weather — touch any spot for local ground truth
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowFlights((s) => !s)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] transition ${
              showFlights
                ? "border-sky-500/50 bg-sky-500/15 text-sky-300"
                : "border-slate-700/80 bg-slate-900/90 text-slate-400"
            }`}
          >
            <Plane className="h-3 w-3" />
            {flights.length} {airspaceSource === "OPENSKY_LIVE" ? "LIVE" : "AIR"}
          </button>
        </div>
      </div>

      <div className="relative mt-1.5 flex-1 min-h-[340px] w-full overflow-visible rounded-xl bg-[#03060d]">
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
