"use client";

import * as maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { toPng } from "html-to-image";
import { TrafficTrackerPanel } from "./TrafficTrackerPanel";
import {
  Anchor,
  Bot,
  Box,
  Camera,
  Car,
  CloudRain,
  Compass,
  Flame,
  Globe2,
  MapPin,
  Network,
  Pause,
  Plane,
  Play,
  Radio,
  Satellite,
  Search,
  Sparkles,
  TrendingUp,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

// === MAP WIDGET: TOP-LEFT SEARCH / FILTER ===
const FlightFilter = ({ setArea }) => {
  const [text, setText] = useState("");
  const [area, setAreaState] = useState(null);

  const handleChange = (e) => setText(e.target.value);
  const handleSelect = (a) => {
    setAreaState(a);
    setText(a.name);
    setArea(a);
  };
  const areas = [
    { name: "LAGOS", lat: 6.4559, lng: 3.4054 },
    { name: "ABUJA", lat: 9.0765, lng: 7.3986 },
    { name: "PORTHARCOURT", lat: 4.8064, lng: 7.0233 },
    { name: "KANO", lat: 12.0092, lng: 8.5188 },
    { name: "IBADAN", lat: 7.3679, lng: 3.9428 },
    { name: "KUMASI", lat: 6.3355, lng: -1.5608 },
    { name: "Owerri", lat: 5.4835, lng: 6.9516 },
    { name: "BENIN", lat: 6.3352, lng: 5.6213 },
    { name: "PHINI", lat: 6.6033, lng: 5.2223 },
    { name: "IBadan", lat: 7.3819, lng: 4.0055 },
    { name: "ABUJA", lat: 9.082, lng: 7.3997 },
    { name: "Lagos", lat: 6.5244, lng: 3.3792 },
  ];

  return (
    <div className="relative">
      <Anchor className="h-3 w-3" />
      <input
        type="text"
        value={text}
        onChange={handleChange}
        placeholder="Find flights, ships, ports, or cities..."
        className="w-full rounded-xl border border-cyan-400/35 bg-slate-950/80 py-1.5 pl-8 pr-3 font-mono text-[10px] text-white shadow-xl backdrop-blur-xl placeholder:text-slate-400 focus:border-cyan-400"
      />
      <div className="absolute right-2 top-2 w-16 space-y-1">
        {areas.map((a) => (
          <button
            key={a.name}
            onClick={() => handleSelect(a)}
            className={`flex w-full items-center justify-between rounded-lg px-1.5 py-1 text-left transition hover:bg-white/10`}
          >
            <span className="text-[8px] text-slate-400">{a.name}</span>
            <span className="text-[8px] text-amber-300">{a.lat?.toFixed(2)}°N {a.lng?.toFixed(2)}°E</span>
          </button>
        ))}
      </div>
    </div>
  );
};

// === LIVE NIGERIA MAP COMPONENT ===
export default function LiveNigeriaMap({ cities, flights }) {
  const mapRef = useRef(null);
  const shellRef = useRef(null);
  const mapContainerRef = useRef(null);

  const [trafficStats, setTrafficStats] = useState({
    gridlockPct: 24,
    avgSpeedKmh: 45,
  });
  const [showHazards, setShowHazards] = useState(true);
  const [showAgentChat, setShowAgentChat] = useState(true);
  const [selectedPin, setSelectedPin] = useState(null);
  const [areaView, setAreaView] = useState("GLOBAL");

  return (
    <div ref={shellRef} className="flex w-full flex-col gap-3">
      {/* CLEAN UNOBSTRUCTED MAP CANVAS */}
      <div className="relative h-[460px] w-full overflow-hidden rounded-2xl border border-cyan-500/35 bg-[#030b1c] shadow-[0_0_40px_rgba(6,182,212,0.18)]">
        <div ref={mapContainerRef} className="h-full w-full" />

        {/* TOP-LEFT COMPACT SEARCH BAR (offset right of visible zoom controls) */}
        <input
          type="text"
          value="Find flights, ships, ports, or cities..."
          className="w-full rounded-xl border border-cyan-400/35 bg-slate-950/80 py-1.5 pl-8 pr-3 font-mono text-[10px] text-white shadow-xl backdrop-blur-xl placeholder:text-slate-400 focus:border-cyan-400"
        />

        {/* ...rest of search UI from production... */}
        <div className="pointer-events-auto absolute left-12 top-2.5 z-20 flex w-[210px] flex-col gap-1 sm:w-[260px]">
          {/* ... */}
        </div>

        {/* Aircraft markers */}
        {(flights || []).slice(0, 4).map((f) => (
          <Anchor key={f.callsign} className="h-3 w-3" />
        ))}

        {/* Zoom controls */}
        {/* ... */}
      </div>

      {/* CLEAN BENTO TELEMETRY & LIVE AGENT CHAT GRID BELOW THE MAP */}
      {/* This grid is a SIBLING of the map container (confirmed from production bundle) */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
        {/* 1. LIVE AIRSPACE */}
        <div className="rounded-2xl border border-amber-400/30 bg-slate-950/90 p-3 shadow-xl">
          {/* ✈ Live Airspace */}
        </div>

        {/* 2. LIVE AGENT CHAT */}
        <div className="rounded-2xl border border-cyan-400/30 bg-slate-950/90 p-3 shadow-xl">
          {/* Live Agent Chat */}
        </div>

        {/* 3. SOLAR KP */}
        {/* ... */}
      </div>

      {/* ... remaining cards ... */}
    </div>
  );
}
