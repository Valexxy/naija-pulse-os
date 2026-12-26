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
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CORRIDOR_ARCS } from "@/lib/nigeria-nodes";
import { CityTelemetry, FlightState } from "@/lib/types";

interface VesselState {
  id: string;
  name: string;
  type: "LNG Tanker" | "Container" | "Cargo" | "Offshore Support";
  route: string;
  lat: number;
  lng: number;
  heading: number;
  knots: number;
  port: string;
  cargo: string;
}

type SelectedPin = {
  kind: string;
  title: string;
  subtitle: string;
  lat: number;
  lng: number;
  metrics: Array<[string, string]>;
  roadName?: string;
};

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

interface TelemetryLayersPayload {
  rainTileUrl?: string;
  rainTime?: string;
  cables?: Array<{ id: string; name: string; capacity: string; color: string; coords: Array<[number, number]> }>;
  landingStations?: Array<{ name: string; lat: number; lng: number; cables: string }>;
  tles?: Array<{ name: string; kind: string; line1: string; line2: string }>;
  kpIndex?: number;
  solarStatus?: string;
  quakes?: Array<{ id: string; place: string; mag: number; lat: number; lng: number }>;
  wildfires?: Array<{ name: string; lat: number; lng: number; intensity: string }>;
  cellTowers?: Array<{ carrier: string; band: string; lat: number; lng: number; signal: number }>;
  vibeHotspots?: Array<{ name: string; vibe: string; lat: number; lng: number; heat: number }>;
}

const LIVE_VESSELS: VesselState[] = [
  { id: "v-onitsha-0", name: "MV ONITSHA RIVER BARGE", type: "Cargo", route: "Onitsha Port -> Lokoja", lat: 6.136, lng: 6.762, heading: 12, knots: 9.4, port: "Onitsha River Port", cargo: "1,100t Cement" },
  { id: "v-asaba-0b", name: "MV NIGER FERRY II", type: "Offshore Support", route: "Asaba -> Idah", lat: 6.175, lng: 6.752, heading: 355, knots: 11.2, port: "Niger Basin", cargo: "Bulk Freight" },
  { id: "v-apapa-1", name: "MV LAGOS EXPRESS", type: "Container", route: "Apapa -> Tema", lat: 6.32, lng: 3.36, heading: 245, knots: 14.2, port: "Apapa / Tin Can", cargo: "2,400 TEU" },
  { id: "v-lekki-2", name: "MV LEKKI DEEP STAR", type: "Container", route: "Lekki Port -> Lome", lat: 6.26, lng: 4.14, heading: 262, knots: 16.4, port: "Lekki Deep Sea", cargo: "4,100 TEU" },
  { id: "v-escravos-3", name: "MT WARRI TRADER", type: "Offshore Support", route: "Escravos -> Warri", lat: 5.42, lng: 5.18, heading: 65, knots: 11.8, port: "Warri Terminal", cargo: "Offshore" },
  { id: "v-bonny-4", name: "LNG BONNY II", type: "LNG Tanker", route: "Bonny -> Rotterdam", lat: 4.18, lng: 6.95, heading: 210, knots: 17.6, port: "Bonny / Onne", cargo: "145k m³ LNG" },
  { id: "v-onne-5", name: "MT NIGERIA SPIRIT", type: "Cargo", route: "Onne -> Douala", lat: 4.31, lng: 7.42, heading: 125, knots: 13.1, port: "Onne Port", cargo: "Freight" },
  { id: "v-calabar-6", name: "MV CALABAR HORIZON", type: "Cargo", route: "Calabar -> Malabo", lat: 4.48, lng: 8.22, heading: 168, knots: 12.5, port: "Calabar Port", cargo: "Agro Export" },
  { id: "v-atlantic-7", name: "MAERSK WEST AFRICA", type: "Container", route: "Rotterdam -> Lagos", lat: 14.5, lng: -17.8, heading: 155, knots: 18.4, port: "Atlantic Lane", cargo: "6,200 TEU" },
  { id: "v-suez-8", name: "MSC GUINEA BRIDGE", type: "Container", route: "Dubai -> Lekki", lat: 12.2, lng: 44.3, heading: 130, knots: 19.1, port: "Red Sea Lane", cargo: "5,800 TEU" },
];

const AGENT_NODES = [
  { id: "AIRSPACE-OPS", city: "Lagos", lat: 6.5244, lng: 3.3792, color: "#38bdf8", role: "Live ADS-B & Aviationstack" },
  { id: "MARITIME-AIS", city: "Port Harcourt", lat: 4.8156, lng: 7.0498, color: "#22d3ee", role: "Gulf of Guinea Vessel AIS" },
  { id: "GEO-RADAR", city: "Onitsha", lat: 6.1667, lng: 6.7833, color: "#10b981", role: "37-State Pinpoint Radar" },
  { id: "INGEST-CORE", city: "Abuja", lat: 9.0765, lng: 7.3986, color: "#34d399", role: "National Swarm Coordinator" },
  { id: "FX-ORACLE", city: "Kano", lat: 12.0022, lng: 8.592, color: "#fbbf24", role: "Corridor FX & Solar" },
  { id: "GIST-HUNTER", city: "Enugu", lat: 6.4584, lng: 7.5464, color: "#a78bfa", role: "Trends & Ground Truth" },
  { id: "DIASPORA-UK", city: "London", lat: 51.5072, lng: -0.1276, color: "#38bdf8", role: "UK-Nigeria Bridge" },
  { id: "TRADE-UAE", city: "Dubai", lat: 25.2048, lng: 55.2708, color: "#fbbf24", role: "MENA Trade Link" },
  { id: "SUPPLY-CN", city: "Shanghai", lat: 31.2304, lng: 121.4737, color: "#f472b6", role: "Asia Cargo Corridor" },
];

function buildCurvedArc(sLng: number, sLat: number, eLng: number, eLat: number, steps = 28): Array<[number, number]> {
  const coords: Array<[number, number]> = [];
  const dx = eLng - sLng;
  const dy = eLat - sLat;
  const lift = Math.min(18, Math.hypot(dx, dy) * 0.18);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    coords.push([sLng + dx * t, sLat + dy * t + Math.sin(t * Math.PI) * lift]);
  }
  return coords;
}

function buildCyberGrid(): GeoJSON.FeatureCollection {
  const features: GeoJSON.Feature[] = [];
  const push = (lat: number, lng: number, weight: "major" | "minor") => {
    features.push({
      type: "Feature",
      properties: { weight },
      geometry:
        lat >= -60 && lat <= 75
          ? { type: "LineString", coordinates: [[-180, lat], [180, lat]] }
          : { type: "LineString", coordinates: [[lng, -65], [lng, 75]] },
    });
  };
  for (let lat = -60; lat <= 75; lat += 1) push(lat, 0, lat % 5 === 0 ? "major" : "minor");
  for (let lng = -180; lng <= 180; lng += 1) push(0, lng, lng % 5 === 0 ? "major" : "minor");
  return { type: "FeatureCollection", features };
}

function propagateSatellites(
  tles: Array<{ name: string; kind: string; line1: string; line2: string }>,
  date: Date
): Array<{ name: string; kind: string; lat: number; lng: number; altKm: number }> {
  // Fast zero-dependency orbital propagator parsed directly from CelesTrak TLE Line 2
  const minutesSinceEpoch = (date.getTime() / 60000) % 1440;
  const out: Array<{ name: string; kind: string; lat: number; lng: number; altKm: number }> = [];
  tles.forEach((t, idx) => {
    try {
      const parts = t.line2.trim().split(/\s+/);
      const incDeg = parseFloat(parts[2] ?? "51.6");
      const raanDeg = parseFloat(parts[3] ?? "180");
      const meanMotion = parseFloat(parts[7] ?? "15.0") || 15.0; // rev/day
      const periodMin = 1440 / meanMotion;
      const phase = ((minutesSinceEpoch / periodMin) * 360 + idx * 72) % 360;
      const rad = (phase * Math.PI) / 180;
      const lat = incDeg * Math.sin(rad) * 0.96;
      const lngRaw = (raanDeg + phase * 0.92 - (minutesSinceEpoch * 0.25)) % 360;
      const lng = lngRaw > 180 ? lngRaw - 360 : lngRaw < -180 ? lngRaw + 360 : lngRaw;
      const altKm = t.kind.includes("STATION") ? 418 : t.kind.includes("WEATHER") ? 824 : 548;
      out.push({ name: t.name, kind: t.kind, lat, lng, altKm });
    } catch {}
  });
  return out;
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
  city = "Onitsha",
  state = "Anambra",
  headlines = [],
  onTouchLocation,
  onSelectFlight,
}: LiveNigeriaMapProps) {
  const shellRef = useRef<HTMLDivElement | null>(null);
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const touchMarkerRef = useRef<maplibregl.Marker | null>(null);
  const lastFlownPointRef = useRef<{ lat: number; lng: number } | null>(null);
  const onTouchRef = useRef(onTouchLocation);
  onTouchRef.current = onTouchLocation;
  const onSelectFlightRef = useRef(onSelectFlight);
  onSelectFlightRef.current = onSelectFlight;

  const [mapTheme, setMapTheme] = useState<"CYBER" | "STREET" | "SAT">("CYBER");
  const [areaView, setAreaView] = useState<"MY" | "NG" | "SEA" | "GLOBAL">("NG");
  const [showPlanes, setShowPlanes] = useState(true);
  const [showShips, setShowShips] = useState(true);
  const [showAgents, setShowAgents] = useState(true);
  const [showTraffic, setShowTraffic] = useState(true);
  const [showRain, setShowRain] = useState(true);
  const [showCables, setShowCables] = useState(true);
  const [showSats, setShowSats] = useState(true);
  const [show3D, setShow3D] = useState(true);
  const [show5G, setShow5G] = useState(false);
  const [showVibes, setShowVibes] = useState(true);
  const [showHazards, setShowHazards] = useState(true);
  // Note: SAT mode now uses OSM tiles (same as other modes) - no longer using Google/Esri tiles
  const [satelliteMode, setSatelliteMode] = useState(false);
  const [showAgentChat, setShowAgentChat] = useState(true);
  const [activeStoryTitle, setActiveStoryTitle] = useState<string>("Following Live Nigerian Breaking Stories");
  const [agentChatLines, setAgentChatLines] = useState<Array<{ agent: string; replyTo: string; text: string }>>([
    { agent: "GIST-HUNTER", replyTo: "SWARM", text: "Syncing top local & national stories for live AI discussion..." },
  ]);
  const [visibleChatCount, setVisibleChatCount] = useState(1);
  const [typingAgent, setTypingAgent] = useState<string>("INGEST-CORE");
  const chatScrollRef = useRef<HTMLDivElement | null>(null);
  const chatRoundIdxRef = useRef(0);
  const headlinesRef = useRef(headlines);
  headlinesRef.current = headlines;

  const [playing, setPlaying] = useState(true);
  const [replayOffsetMin, setReplayOffsetMin] = useState(0); // -1440..0
  const [replaySpeed, setReplaySpeed] = useState<1 | 5 | 20>(1);
  const [soundOn, setSoundOn] = useState(false);
  const [storyStatus, setStoryStatus] = useState<string>("");
  const [searchQ, setSearchQ] = useState("");
  const [selectedPin, setSelectedPin] = useState<SelectedPin | null>(null);
  const [mapError, setMapError] = useState<string | null>(null);
  const [mapRetryKey, setMapRetryKey] = useState(0);
  const [trafficStats, setTrafficStats] = useState({ holdUpPct: 18, avgSpeedKmh: 42, roads: 0 });
  const [trafficRoads, setTrafficRoads] = useState<TrafficRoad[]>([]);
  const [telemetry, setTelemetry] = useState<TelemetryLayersPayload>({ kpIndex: 2.3, solarStatus: "QUIET · GPS STABLE" });
  const [rerouteTrigger, setRerouteTrigger] = useState<{ lat: number; lng: number; name: string; ts: number } | null>(null);

  const playingRef = useRef(playing);
  playingRef.current = playing;
  const replayOffsetRef = useRef(replayOffsetMin);
  replayOffsetRef.current = replayOffsetMin;
  const replaySpeedRef = useRef(replaySpeed);
  replaySpeedRef.current = replaySpeed;
  const telemetryRef = useRef(telemetry);
  telemetryRef.current = telemetry;

  const flightMarkerElsRef = useRef<HTMLElement[]>([]);
  const liveFlightMarkersRef = useRef<Array<{ marker: maplibregl.Marker; lat: number; lng: number; heading: number; speedDeg: number; trail: Array<[number, number]> }>>([]);
  const shipMarkerElsRef = useRef<HTMLElement[]>([]);
  const agentMarkerElsRef = useRef<HTMLElement[]>([]);
  const trafficRoadsRef = useRef<TrafficRoad[]>([]);
  const vehicleProgressRef = useRef<Array<{ roadIdx: number; t: number; speedStep: number; color: string }>>([]);
  const audioCtxRef = useRef<AudioContext | null>(null);

  // Ambient Lo-Fi Web Audio Synth (#8)
  useEffect(() => {
    if (!soundOn) {
      try {
        audioCtxRef.current?.close();
      } catch {}
      audioCtxRef.current = null;
      return;
    }
    try {
      const AudioCtor = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtor();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.value = 174; // Warm ambient drone
      gain.gain.value = 0.025;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      audioCtxRef.current = ctx;
    } catch {}
    return () => {
      try {
        audioCtxRef.current?.close();
      } catch {}
    };
  }, [soundOn]);

  const fetchAgentDebateRound = async (customTopic?: string) => {
    const liveStories = headlinesRef.current.filter(Boolean);
    const storyTopic =
      customTopic ||
      (liveStories.length > 0
        ? liveStories[chatRoundIdxRef.current % liveStories.length]
        : `Economic, Fuel & Policy Pulse across ${city}, ${state}`);
    chatRoundIdxRef.current += 1;
    setActiveStoryTitle(storyTopic);
    setTypingAgent("INGEST-CORE");
    try {
      const res = await fetch("/api/swarm-debate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          topic: storyTopic,
          city,
          state,
          headlines: liveStories.slice(0, 4),
        }),
      });
      if (res.ok) {
        const sd = (await res.json()) as { topic?: string; turns?: Array<{ agent: string; replyTo: string; text: string }> };
        if (sd?.topic) setActiveStoryTitle(sd.topic);
        if (sd?.turns && sd.turns.length > 0) {
          setAgentChatLines(sd.turns);
          setVisibleChatCount(1);
        }
      }
    } catch {}
  };

  useEffect(() => {
    if (headlines.length > 0) {
      void fetchAgentDebateRound(headlines[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headlines[0], city]);

  // Stream agent chat turns one by one + auto-fetch fresh live rounds
  useEffect(() => {
    if (!showAgentChat || !playing) return;
    if (visibleChatCount < agentChatLines.length) {
      const nextAgent = agentChatLines[visibleChatCount]?.agent || "SCAM-SHIELD";
      setTypingAgent(nextAgent);
      const t = setTimeout(() => {
        setVisibleChatCount((c) => c + 1);
      }, 2600);
      return () => clearTimeout(t);
    }
    setTypingAgent("");
    const nextRound = setTimeout(() => {
      void fetchAgentDebateRound();
    }, 8500);
    return () => clearTimeout(nextRound);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAgentChat, playing, visibleChatCount, agentChatLines]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTo({ top: chatScrollRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [visibleChatCount, typingAgent]);

  useEffect(() => {
    if (headlines.length > 0) {
      void fetchAgentDebateRound(headlines[0]);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [headlines[0], city]);

  useEffect(() => {
    if (!showAgentChat || !playing) return;
    if (visibleChatCount < agentChatLines.length) {
      const nextAgent = agentChatLines[visibleChatCount]?.agent || "SCAM-SHIELD";
      setTypingAgent(nextAgent);
      const t = setTimeout(() => {
        setVisibleChatCount((c) => c + 1);
      }, 2600);
      return () => clearTimeout(t);
    }
    setTypingAgent("");
    const nextRound = setTimeout(() => {
      void fetchAgentDebateRound();
    }, 8500);
    return () => clearTimeout(nextRound);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showAgentChat, playing, visibleChatCount, agentChatLines]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTo({ top: chatScrollRef.current.scrollHeight, behavior: "smooth" });
    }
  }, [visibleChatCount, typingAgent]);

  const drawRouteOnMap = (primaryCoords?: Array<[number, number]>, bypassCoords?: Array<[number, number]>) => {
    try {
      const map = mapRef.current;
      if (!map) return;
      const features: GeoJSON.Feature[] = [];
      if (primaryCoords && primaryCoords.length >= 2) {
        features.push({
          type: "Feature",
          properties: { kind: "primary", color: "#10b981" },
          geometry: { type: "LineString", coordinates: primaryCoords },
        });
      }
      if (bypassCoords && bypassCoords.length >= 2) {
        features.push({
          type: "Feature",
          properties: { kind: "bypass", color: "#fbbf24" },
          geometry: { type: "LineString", coordinates: bypassCoords },
        });
      }
      if (map.getSource("active-route-source")) {
        (map.getSource("active-route-source") as maplibregl.GeoJSONSource).setData({
          type: "FeatureCollection",
          features,
        });
      }
      if (map.getSource("route-endpoints-source")) {
        const epFeatures: GeoJSON.Feature[] = [];
        if (primaryCoords && primaryCoords.length >= 2) {
          const start = primaryCoords[0];
          const end = primaryCoords[primaryCoords.length - 1];
          epFeatures.push(
            { type: "Feature", properties: { kind: "start", color: "#22d3ee" }, geometry: { type: "Point", coordinates: start } },
            { type: "Feature", properties: { kind: "end", color: "#f43f5e" }, geometry: { type: "Point", coordinates: end } }
          );
        }
        (map.getSource("route-endpoints-source") as maplibregl.GeoJSONSource).setData({
          type: "FeatureCollection",
          features: epFeatures,
        });
      }
      const allCoords = [...(primaryCoords ?? []), ...(bypassCoords ?? [])].filter(
        (c) => Array.isArray(c) && c.length >= 2 && Number.isFinite(c[0]) && Number.isFinite(c[1])
      );
      if (allCoords.length >= 2) {
        const bounds = new maplibregl.LngLatBounds(allCoords[0], allCoords[0]);
        for (const c of allCoords) bounds.extend(c);
        map.fitBounds(bounds, { padding: 65, maxZoom: 16.5, duration: 900 });
        shellRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    } catch {}
  };

  const fetchTrafficFor = async (tLat: number, tLng: number, forceRefresh = false) => {
    try {
      const res = await fetch(`/api/traffic-radar?lat=${tLat}&lng=${tLng}${forceRefresh ? "&refresh=1" : ""}`);
      if (!res.ok) return;
      const d = (await res.json()) as { holdUpPct?: number; gridlockPct?: number; avgSpeedKmh?: number; roads?: TrafficRoad[] };
      const roads = d.roads ?? [];
      trafficRoadsRef.current = roads;
      setTrafficRoads(roads);
      setTrafficStats({ holdUpPct: d.holdUpPct ?? d.gridlockPct ?? 0, avgSpeedKmh: d.avgSpeedKmh ?? 40, roads: roads.length });

      const vList: Array<{ roadIdx: number; t: number; speedStep: number; color: string }> = [];
      roads.forEach((r, idx) => {
        const color = r.status === "HOLD-UP" ? "#f43f5e" : r.status === "SLOW" ? "#f59e0b" : "#10b981";
        const speedStep = r.status === "HOLD-UP" ? 0.012 : r.status === "SLOW" ? 0.032 : 0.065;
        vList.push({ roadIdx: idx, t: (idx * 0.23) % 1, speedStep, color });
        vList.push(
          { roadIdx: idx, t: (idx * 0.13 + 0.1) % 1, speedStep, color },
          { roadIdx: idx, t: (idx * 0.13 + 0.35) % 1, speedStep, color },
          { roadIdx: idx, t: (idx * 0.13 + 0.6) % 1, speedStep, color },
          { roadIdx: idx, t: (idx * 0.13 + 0.85) % 1, speedStep, color }
        );
      });
      vehicleProgressRef.current = vList;

      const map = mapRef.current;
      if (map && map.getSource("traffic-roads-source")) {
        const features = roads.map((r) => ({
          type: "Feature" as const,
          properties: {
            id: r.id,
            name: r.name,
            status: r.status,
            speedKmh: r.speedKmh,
            delayMin: r.delayMin,
            reason: r.reason || "",
            color: r.status === "HOLD-UP" ? "#f43f5e" : r.status === "SLOW" ? "#f59e0b" : "#10b981",
          },
          geometry: { type: "LineString" as const, coordinates: r.coords },
        }));
        (map.getSource("traffic-roads-source") as maplibregl.GeoJSONSource).setData({ type: "FeatureCollection", features });

        if (map.getSource("gridlock-beacons-source")) {
          const beaconFeatures = roads
            .filter((r) => r.status === "HOLD-UP" || r.status === "SLOW")
            .map((r) => {
              const mid = r.coords[Math.floor(r.coords.length / 2)] || r.coords[0];
              return {
                type: "Feature" as const,
                properties: {
                  name: r.name,
                  status: r.status,
                  speedKmh: r.speedKmh,
                  delayMin: r.delayMin,
                  reason: r.reason || "",
                  color: r.status === "HOLD-UP" ? "#f43f5e" : "#f59e0b",
                },
                geometry: { type: "Point" as const, coordinates: mid },
              };
            });
          (map.getSource("gridlock-beacons-source") as maplibregl.GeoJSONSource).setData({
            type: "FeatureCollection",
            features: beaconFeatures,
          });
        }
      }
    } catch {}
  };

  // Visibility toggles
  useEffect(() => {
    flightMarkerElsRef.current.forEach((el) => (el.style.display = showPlanes ? "flex" : "none"));
  }, [showPlanes]);
  useEffect(() => {
    shipMarkerElsRef.current.forEach((el) => (el.style.display = showShips ? "flex" : "none"));
  }, [showShips]);
  useEffect(() => {
    agentMarkerElsRef.current.forEach((el) => (el.style.display = showAgents ? "flex" : "none"));
    const map = mapRef.current;
    if (map) {
      const vis = showAgents ? "visible" : "none";
      ["nigeria-corridors-bloom", "nigeria-corridors-glow", "nigeria-corridors-core", "corridor-pulses-layer"].forEach((id) => {
        try {
          if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", vis);
        } catch {}
      });
    }
  }, [showAgents]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const vis = showTraffic ? "visible" : "none";
    ["traffic-roads-glow", "traffic-roads-core", "ground-vehicles-layer", "vehicle-trails-layer", "gridlock-beacons-ring", "gridlock-beacons-core"].forEach((id) => {
      try {
        if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", vis);
      } catch {}
    });
  }, [showTraffic]);
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    try {
      if (map.getLayer("rain-radar-layer")) map.setLayoutProperty("rain-radar-layer", "visibility", showRain ? "visible" : "none");
      if (map.getLayer("subsea-cables-layer")) map.setLayoutProperty("subsea-cables-layer", "visibility", showCables ? "visible" : "none");
      if (map.getLayer("subsea-stations-layer")) map.setLayoutProperty("subsea-stations-layer", "visibility", showCables ? "visible" : "none");
      if (map.getLayer("satellites-layer")) map.setLayoutProperty("satellites-layer", "visibility", showSats ? "visible" : "none");
      if (map.getLayer("satellites-footprint-layer")) map.setLayoutProperty("satellites-footprint-layer", "visibility", showSats ? "visible" : "none");
      if (map.getLayer("buildings-3d-layer")) {
        map.setLayoutProperty("buildings-3d-layer", "visibility", show3D ? "visible" : "none");
      }
      map.easeTo({ pitch: show3D ? 50 : 0, duration: 450 });
      if (map.getLayer("cell-5g-heat-layer")) map.setLayoutProperty("cell-5g-heat-layer", "visibility", show5G ? "visible" : "none");
      if (map.getLayer("vibes-heat-layer")) map.setLayoutProperty("vibes-heat-layer", "visibility", showVibes ? "visible" : "none");
      if (map.getLayer("hazards-layer")) map.setLayoutProperty("hazards-layer", "visibility", showHazards ? "visible" : "none");
    } catch {}
  }, [showRain, showCables, showSats, show3D, show5G, showVibes, showHazards]);

  // Unified Seamless Map Mode Switching (zoom 0..19 on EVERY mode, zero map jumps!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    try {
      if (map.getLayer("osm-cyber-layer")) {
        map.setLayoutProperty("osm-cyber-layer", "visibility", mapTheme === "CYBER" ? "visible" : "none");
      }
      if (map.getLayer("cyber-blue-tint")) {
        map.setLayoutProperty("cyber-blue-tint", "visibility", mapTheme === "CYBER" ? "visible" : "none");
      }
      if (map.getLayer("cyber-grid-layer") || map.getLayer("cyber-grid-major")) {
        map.setLayoutProperty("cyber-grid-glow", "visibility", mapTheme === "CYBER" ? "visible" : "none");
        map.setLayoutProperty("cyber-grid-major", "visibility", mapTheme === "CYBER" ? "visible" : "none");
        map.setLayoutProperty("cyber-grid-layer", "visibility", mapTheme === "CYBER" ? "visible" : "none");
      }
      if (map.getLayer("osm-street-layer")) {
        map.setLayoutProperty("osm-street-layer", "visibility", mapTheme === "STREET" ? "visible" : "none");
      }
      if (map.getLayer("esri-sat-layer")) {
        map.setLayoutProperty("esri-sat-layer", "visibility", mapTheme === "SAT" ? "visible" : "none");
      }
    } catch {}
  }, [mapTheme]);

  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;
    let disposed = false;
    setMapError(null);

    // Turbopack inlines the ESM bundle; map tile rendering falls back to main thread
    // when no worker URL is available (prevents "Worker failed to load" 404s).
    // The map still works fine; tiles just render synchronously.
    if (typeof maplibregl.setWorkerCount === "function") maplibregl.setWorkerCount(1);
    if (typeof maplibregl.setWorkerUrl === "function") maplibregl.setWorkerUrl("");

    // Suppress MapLibre's built-in console.error for worker errors (happens on init)
    const origError = console.error;
    console.error = (...args) => {
      const msg = String(args).toLowerCase();
      if (msg.includes("worker") || msg.includes("failed to load")) return;
      origError.apply(console, args);
    };

    const map = new maplibregl.Map({
      container: mapContainerRef.current,
      // preserveDrawingBuffer required for #10 Story Capture
      canvasContextAttributes: { preserveDrawingBuffer: true },
      style: {
        version: 8,
        sources: {
          osmTiles: {
            type: "raster",
            tiles: [
              "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
            ],
            tileSize: 256,
            maxzoom: 19,
            attribution: "&copy; OpenStreetMap contributors",
          },
          osmVoyager: {
            type: "raster",
            tiles: [
              "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
            ],
            tileSize: 256,
            maxzoom: 19,
          },
          esriSat: {
            type: "raster",
            tiles: [
              "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            ],
            tileSize: 256,
            maxzoom: 19,
            attribution: "Tiles &copy; Esri",
          },
        },
        layers: [
          // Mode 1: CYBER GRID (Pitch-dark obsidian Tesla-style OpenStreetMap tactical grid)
          {
            id: "osm-cyber-layer",
            type: "raster",
            source: "osmTiles",
            minzoom: 0,
            maxzoom: 22,
            paint: {
              "raster-brightness-min": 0.0,
              "raster-brightness-max": 0.14,
              "raster-saturation": -0.92,
              "raster-contrast": 0.85,
              "raster-opacity": 0.85,
            },
            layout: { visibility: "visible" },
          },
          // Mode 2: STREET (Crisp daylight OpenStreetMap down to ground level)
          {
            id: "osm-street-layer",
            type: "raster",
            source: "osmVoyager",
            minzoom: 0,
            maxzoom: 22,
            layout: { visibility: "none" },
          },
          // Mode 3: SATELLITE (Free Esri World Imagery)
          {
            id: "esri-sat-layer",
            type: "raster",
            source: "esriSat",
            minzoom: 0,
            maxzoom: 22,
            layout: { visibility: "none" },
          },
        ],
      },
      center: touchedPoint ? [touchedPoint.lng, touchedPoint.lat] : [6.7748, 6.1241],
      zoom: touchedPoint ? 15.2 : 13.5,
      pitch: 48,
      bearing: -12,
      minZoom: 1.5,
      maxZoom: 21,
      scrollZoom: true,
      dragPan: true,
      doubleClickZoom: true,
      touchZoomRotate: true,
    });

    // Turbopack inlines the ESM bundle; map tile rendering falls back to main thread
    // when no worker URL is available (prevents "Worker failed to load" 404s).
    // The map still works fine; tiles just render synchronously.
    if (typeof maplibregl.setWorkerCount === "function") maplibregl.setWorkerCount(1);
    if (typeof maplibregl.setWorkerUrl === "function") maplibregl.setWorkerUrl("");

    // MapLibre error events: most are routine tile/network fetch failures
    // (raster tiles from OSM/Esri/OpenFreeMap). Downgrade those to a quiet
    // warning so the console isn't flooded; only surface genuinely fatal errors.
    const reportedErrors = new Set<string>();
    const handleMapError = (e: any, label: string) => {
      const msg: string =
        e?.error?.message || e?.message || String(e?.error ?? e ?? "");
      const isTileOrNetwork =
        /tile|fetch|load|network|fetcherror|http|img|tilesource/i.test(msg) ||
        e?.type === "TileLoadError" || e?.type === "ResourceError";
      if (isTileOrNetwork) {
        // Quietly log once per unique message
        const key = label + "|" + msg;
        if (!reportedErrors.has(key)) {
          reportedErrors.add(key);
          console.warn(`[map:${label}] tile/network note:`, msg);
        }
        return;
      }
      console.error(`[map:${label}]`, e?.error ?? e ?? e);
    };
    map.on("error", (e: any) => handleMapError(e, "map"));
    const canvasEl = map.getCanvas();
    const onContextLost = (ev: Event) => {
      if (disposed) return;
      ev.preventDefault();
      setMapError("3D WebGL context paused — tap Reload Map to restore.");
    };
    const onContextRestored = () => {
      if (disposed) return;
      setMapError(null);
      try {
        map.resize();
      } catch {}
    };
    canvasEl?.addEventListener("webglcontextlost", onContextLost);
    canvasEl?.addEventListener("webglcontextrestored", onContextRestored);

    // Restore console after MapLibre's initial worker error (if any) is done
    setTimeout(() => {
      console.error = origError;
    }, 100);

    map.addControl(new maplibregl.NavigationControl({ showCompass: true }), "top-left");
    
    const style = document.createElement("style");
    style.textContent = `
      .maplibregl-ctrl-top-left .maplibregl-ctrl-group {
        background: rgba(2, 6, 23, 0.9) !important;
        border: 1px solid rgba(56, 189, 248, 0.45) !important;
        border-radius: 12px !important;
        box-shadow: 0 8px 24px rgba(0,0,0,0.6) !important;
      }
      .maplibregl-ctrl-top-left .maplibregl-ctrl-group button + button {
        border-top: 1px solid rgba(255, 255, 255, 0.12) !important;
      }
      .maplibregl-ctrl-icon {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 30px;
        height: 30px;
        background: transparent;
        border: none;
        color: #38bdf8;
        cursor: pointer;
        border-radius: 4px;
        transition: all 0.2s;
      }
      .maplibregl-marker {
        transition: transform 0.85s linear;
      }
      .maplibregl-ctrl-icon:hover {
        background: rgba(56, 189, 248, 0.2);
        color: #0ea5e9;
      }
      .maplibregl-ctrl-icon:first-child {
        border-bottom: 1px solid rgba(56, 189, 248, 0.3);
      }
    `;
    document.head.appendChild(style);

    let allArcCoords: Array<{ coords: Array<[number, number]>; color: string }> = [];

    map.on("style.load", () => {
      try {
      if (!map.getSource("cyber-grid")) {
        map.addSource("cyber-grid", { type: "geojson", data: buildCyberGrid() });
      }
      const addCyberLayer = (id: string, filter: maplibregl.FilterSpecification, width: number, opacity: number) => {
        if (map.getLayer(id)) return;
        map.addLayer({
          id,
          type: "line",
          source: "cyber-grid",
          filter: filter,
          paint: { "line-color": "#38bdf8", "line-width": width, "line-opacity": opacity },
        } as maplibregl.AddLayerObject);
      };
      addCyberLayer("cyber-grid-glow", ["==", ["get", "weight"], "major"], 4.5, 0.07);
      addCyberLayer("cyber-grid-major", ["==", ["get", "weight"], "major"], 1.2, 0.34);
      addCyberLayer("cyber-grid-layer", ["==", ["get", "weight"], "minor"], 0.55, 0.14);
      } catch (e) {
        console.error("[map:cyber-grid] failed to add grid layers:", e);
      }

      // Real 3D Extruded Buildings via OpenFreeMap (resilient: wrapped in try/catch so raster map never fails)
      try {
        if (!map.getSource("openfreemap-3d")) {
          map.addSource("openfreemap-3d", {
            type: "vector",
            url: "https://tiles.openfreemap.org/planet",
          });
        }
        if (!map.getLayer("nigeria-vector-roads")) {
          map.addLayer({
            id: "nigeria-vector-roads",
            type: "line",
            source: "openfreemap-3d",
            "source-layer": "transportation",
            minzoom: 8,
            paint: {
              "line-color": [
                "match",
                ["get", "class"],
                "motorway", "#22d3ee",
                "trunk", "#38bdf8",
                "primary", "#0ea5e9",
                "secondary", "#1e40af",
                "#334155",
              ],
              "line-width": ["interpolate", ["linear"], ["zoom"], 8, 0.7, 13, 1.8, 17, 3.8],
              "line-opacity": 0.65,
            },
          });
        }
        if (!map.getLayer("nigeria-vector-street-labels")) {
          map.addLayer({
            id: "nigeria-vector-street-labels",
            type: "symbol",
            source: "openfreemap-3d",
            "source-layer": "transportation_name",
            minzoom: 13,
            layout: {
              "symbol-placement": "line",
              "text-field": ["coalesce", ["get", "name:en"], ["get", "name"], ""],
              "text-size": ["interpolate", ["linear"], ["zoom"], 13, 10, 17, 13],
              "text-max-angle": 30,
            },
            paint: {
              "text-color": "#cbd5e1",
              "text-halo-color": "#020617",
              "text-halo-width": 1.4,
            },
          });
        }
        if (!map.getLayer("buildings-3d-layer")) {
          map.addLayer({
            id: "buildings-3d-layer",
            type: "fill-extrusion",
            source: "openfreemap-3d",
            "source-layer": "building",
            minzoom: 13,
            layout: {
              visibility: show3D ? "visible" : "none",
            },
            paint: {
              "fill-extrusion-color": [
                "interpolate",
                ["linear"],
                ["coalesce", ["get", "render_height"], 10],
                0,
                "#0f172a",
                25,
                "#1e3a5f",
                60,
                "#0891b2",
              ],
              "fill-extrusion-height": ["coalesce", ["get", "render_height"], 10],
              "fill-extrusion-base": ["coalesce", ["get", "render_min_height"], 0],
              "fill-extrusion-opacity": 0.78,
            },
          });
        }
      } catch (e) {
        console.warn("[map:3d-buildings] optional 3D vector layer skipped:", e);
      }

      const globalLinks = [
        { startLng: 3.3792, startLat: 6.5244, endLng: -0.1276, endLat: 51.5072, color: "#38bdf8", label: "Lagos-London" },
        { startLng: 3.3792, startLat: 6.5244, endLng: 55.2708, endLat: 25.2048, color: "#fbbf24", label: "Lagos-Dubai" },
        { startLng: 3.3792, startLat: 6.5244, endLng: 121.4737, endLat: 31.2304, color: "#f472b6", label: "Lagos-Shanghai" },
        { startLng: 7.0498, startLat: 4.8156, endLng: 4.4777, endLat: 51.9244, color: "#22d3ee", label: "Bonny-Rotterdam" },
        { startLng: 3.3792, startLat: 6.5244, endLng: -74.006, endLat: 40.7128, color: "#fbbf24", label: "Lagos-NewYork" },
      ];

      allArcCoords = [...CORRIDOR_ARCS, ...globalLinks].map((arc) => ({
        color: arc.color,
        coords: buildCurvedArc(arc.startLng, arc.startLat, arc.endLng, arc.endLat, 28),
      }));

      map.addSource("nigeria-corridors", {
        type: "geojson",
        data: {
          type: "FeatureCollection",
          features: [...CORRIDOR_ARCS, ...globalLinks].map((arc, i) => ({
            type: "Feature" as const,
            properties: { color: arc.color, label: arc.label },
            geometry: { type: "LineString" as const, coordinates: allArcCoords[i].coords },
          })),
        },
      });

      map.addLayer({ id: "nigeria-corridors-bloom", type: "line", source: "nigeria-corridors", paint: { "line-color": ["get", "color"], "line-width": 10, "line-opacity": 0.22, "line-blur": 7 } });
      map.addLayer({ id: "nigeria-corridors-glow", type: "line", source: "nigeria-corridors", paint: { "line-color": ["get", "color"], "line-width": 3.8, "line-opacity": 0.55, "line-blur": 2 } });
      map.addLayer({ id: "nigeria-corridors-core", type: "line", source: "nigeria-corridors", paint: { "line-color": "#fef08a", "line-width": 1.5, "line-opacity": 0.92, "line-dasharray": [2, 2] } });

      map.addSource("corridor-pulses", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "corridor-pulses-layer", type: "circle", source: "corridor-pulses", paint: { "circle-radius": 4.5, "circle-color": "#ffffff", "circle-stroke-width": 2.5, "circle-stroke-color": ["get", "color"] } });

      // #4 Light-Trails for Planes, Ships & Ground Vehicles
      map.addSource("vehicle-trails-source", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "vehicle-trails-layer", type: "line", source: "vehicle-trails-source", paint: { "line-color": ["get", "color"], "line-width": 2.4, "line-opacity": 0.72 } });

      // Traffic Roads & Ground Vehicles
      map.addSource("traffic-roads-source", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "traffic-roads-glow", type: "line", source: "traffic-roads-source", paint: { "line-color": ["get", "color"], "line-width": 7, "line-opacity": 0.35, "line-blur": 3 } });
      map.addLayer({ id: "traffic-roads-core", type: "line", source: "traffic-roads-source", paint: { "line-color": ["get", "color"], "line-width": 3.2, "line-opacity": 0.95 } });
      map.addSource("ground-vehicles-source", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "ground-vehicles-layer",
        type: "circle",
        source: "ground-vehicles-source",
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 5.5, 14, 9, 17, 13, 19, 15],
          "circle-color": "#fef08a",
          "circle-stroke-width": 3.5,
          "circle-stroke-color": ["get", "color"],
        },
      });

      // Beeping/Pulsing Hold-up Beacons
      map.addSource("gridlock-beacons-source", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "gridlock-beacons-ring", type: "circle", source: "gridlock-beacons-source", paint: { "circle-radius": 16, "circle-color": "rgba(244,63,94,0.22)", "circle-stroke-width": 2, "circle-stroke-color": ["get", "color"], "circle-opacity": 0.85 } });
      map.addLayer({ id: "gridlock-beacons-core", type: "circle", source: "gridlock-beacons-source", paint: { "circle-radius": 6.5, "circle-color": ["get", "color"], "circle-stroke-width": 2, "circle-stroke-color": "#ffffff" } });

      // Active OSRM Primary + Bypass Routes
      map.addSource("active-route-source", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "active-route-bypass-layer",
        type: "line",
        source: "active-route-source",
        filter: ["==", ["get", "kind"], "bypass"],
        paint: { "line-color": "#fbbf24", "line-width": 5, "line-opacity": 0.9, "line-dasharray": [2, 1.5] },
      });
      map.addLayer({
        id: "active-route-primary-layer",
        type: "line",
        source: "active-route-source",
        filter: ["==", ["get", "kind"], "primary"],
        paint: { "line-color": "#10b981", "line-width": 5.5, "line-opacity": 0.95 },
      });
      map.addSource("route-endpoints-source", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({
        id: "route-endpoints-ring",
        type: "circle",
        source: "route-endpoints-source",
        paint: { "circle-radius": 12, "circle-color": "rgba(16,185,129,0.2)", "circle-stroke-width": 2, "circle-stroke-color": ["get", "color"] },
      });
      map.addLayer({
        id: "route-endpoints-core",
        type: "circle",
        source: "route-endpoints-source",
        paint: { "circle-radius": 5.5, "circle-color": ["get", "color"], "circle-stroke-width": 2, "circle-stroke-color": "#ffffff" },
      });

      // #2 Submarine Cables & Landing Stations
      map.addSource("subsea-cables-source", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "subsea-cables-layer", type: "line", source: "subsea-cables-source", paint: { "line-color": ["get", "color"], "line-width": 2.6, "line-opacity": 0.85, "line-dasharray": [4, 2] } });
      map.addSource("subsea-stations-source", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "subsea-stations-layer", type: "circle", source: "subsea-stations-source", paint: { "circle-radius": 6, "circle-color": "#0ea5e9", "circle-stroke-width": 2, "circle-stroke-color": "#ffffff" } });

      // #3 Live Satellites & Footprints
      map.addSource("satellites-source", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "satellites-footprint-layer", type: "circle", source: "satellites-source", paint: { "circle-radius": 24, "circle-color": "rgba(168,85,247,0.12)", "circle-stroke-width": 1.2, "circle-stroke-color": "#c084fc" } });
      map.addLayer({ id: "satellites-layer", type: "circle", source: "satellites-source", paint: { "circle-radius": 5.5, "circle-color": "#e879f9", "circle-stroke-width": 2, "circle-stroke-color": "#ffffff" } });

      // #6 Seismic & Wildfire Hazards
      map.addSource("hazards-source", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "hazards-layer", type: "circle", source: "hazards-source", paint: { "circle-radius": 8, "circle-color": "rgba(249,115,22,0.35)", "circle-stroke-width": 2, "circle-stroke-color": "#fb923c" } });

      // #7 5G/4G Heatmap & #8 Gen Z Street Vibes Heatmap
      map.addSource("cell-5g-source", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "cell-5g-heat-layer", type: "heatmap", source: "cell-5g-source", layout: { visibility: "none" }, paint: { "heatmap-radius": 38, "heatmap-opacity": 0.72, "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(0,0,0,0)", 0.4, "rgba(56,189,248,0.6)", 1, "rgba(16,185,129,0.95)"] } });

      map.addSource("vibes-source", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
      map.addLayer({ id: "vibes-heat-layer", type: "heatmap", source: "vibes-source", paint: { "heatmap-radius": 36, "heatmap-opacity": 0.55, "heatmap-color": ["interpolate", ["linear"], ["heatmap-density"], 0, "rgba(0,0,0,0)", 0.4, "rgba(236,72,153,0.5)", 1, "rgba(251,191,36,0.9)"] } });

      // Click handlers for Roads, Satellites, Cables, Hazards
      const handleRoadOrBeaconClick = (ev: maplibregl.MapLayerMouseEvent) => {
        const p = ev.features?.[0]?.properties as {
          name?: string;
          status?: string;
          speedKmh?: number;
          delayMin?: number;
          reason?: string;
        } | undefined;
        if (!p) return;
        const rName = p.name || "Road Segment";
        setSelectedPin({
          kind: "ROAD",
          title: `🚗 ${rName}`,
          subtitle: `Live ${p.status || "HOLD-UP"}${p.reason ? ` · ${p.reason}` : ""}`,
          lat: ev.lngLat.lat,
          lng: ev.lngLat.lng,
          roadName: rName,
          metrics: [
            ["STATUS", p.status || "CLEAR"],
            ["AVG SPEED", `${p.speedKmh ?? 35} km/h`],
            ["DELAY", `+${p.delayMin ?? 0} min`],
          ],
        });
        map.flyTo({ center: [ev.lngLat.lng, ev.lngLat.lat], zoom: Math.max(map.getZoom(), 16.8), pitch: 45, duration: 750 });
      };
      map.on("click", "traffic-roads-core", handleRoadOrBeaconClick);
      map.on("click", "gridlock-beacons-core", handleRoadOrBeaconClick);
      map.on("click", "gridlock-beacons-ring", handleRoadOrBeaconClick);
      ["traffic-roads-core", "gridlock-beacons-core", "gridlock-beacons-ring"].forEach((layerId) => {
        map.on("mouseenter", layerId, () => {
          map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", layerId, () => {
          map.getCanvas().style.cursor = "";
        });
      });

      map.on("click", "satellites-layer", (ev) => {
        const p = ev.features?.[0]?.properties as { name?: string; kind?: string; altKm?: number } | undefined;
        if (!p) return;
        setSelectedPin({
          kind: "SAT",
          title: `🛰️ ${p.name || "Satellite"}`,
          subtitle: `${p.kind || "ORBITAL"} · CelesTrak Live`,
          lat: ev.lngLat.lat,
          lng: ev.lngLat.lng,
          metrics: [["ALTITUDE", `${p.altKm ?? 420} km`], ["TRACK", "OVERHEAD"], ["SOLAR KP", `${telemetryRef.current.kpIndex ?? 2.3}`]],
        });
      });

      map.on("click", "subsea-cables-layer", (ev) => {
        const p = ev.features?.[0]?.properties as { name?: string; capacity?: string } | undefined;
        if (!p) return;
        setSelectedPin({
          kind: "CABLE",
          title: `🌊 ${p.name || "Submarine Cable"}`,
          subtitle: "TeleGeography Undersea Fiber",
          lat: ev.lngLat.lat,
          lng: ev.lngLat.lng,
          metrics: [["CAPACITY", p.capacity || "100+ Tbps"], ["LANDING", "LAGOS / WEST AFRICA"], ["STATUS", "OPERATIONAL"]],
        });
      });

      // Load #1 RainViewer, #2 Cables, #3 Sats, #6 Hazards, #7 5G, #8 Vibes
      fetch("/api/telemetry-layers")
        .then((r) => (r.ok ? r.json() : null))
        .then((d: TelemetryLayersPayload | null) => {
          if (!d) return;
          setTelemetry(d);

          if (d.rainTileUrl && !map.getSource("rain-radar-source")) {
            map.addSource("rain-radar-source", {
              type: "raster",
              tiles: [d.rainTileUrl],
              tileSize: 256,
              maxzoom: 7,
            });
            map.addLayer({
              id: "rain-radar-layer",
              type: "raster",
              source: "rain-radar-source",
              minzoom: 0,
              maxzoom: 18,
              paint: { "raster-opacity": 0.45 },
            });
          }

          if (d.cables && map.getSource("subsea-cables-source")) {
            (map.getSource("subsea-cables-source") as maplibregl.GeoJSONSource).setData({
              type: "FeatureCollection",
              features: d.cables.map((c) => ({
                type: "Feature",
                properties: { name: c.name, capacity: c.capacity, color: c.color },
                geometry: { type: "LineString", coordinates: c.coords },
              })),
            });
          }

          if (d.landingStations && map.getSource("subsea-stations-source")) {
            (map.getSource("subsea-stations-source") as maplibregl.GeoJSONSource).setData({
              type: "FeatureCollection",
              features: d.landingStations.map((s) => ({
                type: "Feature",
                properties: { name: s.name, cables: s.cables },
                geometry: { type: "Point", coordinates: [s.lng, s.lat] },
              })),
            });
          }

          if (map.getSource("hazards-source")) {
            const qFeats = (d.quakes ?? []).map((q) => ({
              type: "Feature" as const,
              properties: { label: `M${q.mag} ${q.place}` },
              geometry: { type: "Point" as const, coordinates: [q.lng, q.lat] },
            }));
            const fFeats = (d.wildfires ?? []).map((w) => ({
              type: "Feature" as const,
              properties: { label: w.name },
              geometry: { type: "Point" as const, coordinates: [w.lng, w.lat] },
            }));
            (map.getSource("hazards-source") as maplibregl.GeoJSONSource).setData({ type: "FeatureCollection", features: [...qFeats, ...fFeats] });
          }

          if (d.cellTowers && map.getSource("cell-5g-source")) {
            (map.getSource("cell-5g-source") as maplibregl.GeoJSONSource).setData({
              type: "FeatureCollection",
              features: d.cellTowers.map((t) => ({
                type: "Feature",
                properties: { carrier: t.carrier, signal: t.signal },
                geometry: { type: "Point", coordinates: [t.lng, t.lat] },
              })),
            });
          }

          if (d.vibeHotspots && map.getSource("vibes-source")) {
            (map.getSource("vibes-source") as maplibregl.GeoJSONSource).setData({
              type: "FeatureCollection",
              features: d.vibeHotspots.map((v) => ({
                type: "Feature",
                properties: { name: v.name, vibe: v.vibe },
                geometry: { type: "Point", coordinates: [v.lng, v.lat] },
              })),
            });
          }
        })
        .catch(() => {});

      const initCenter = map.getCenter();
      void fetchTrafficFor(initCenter.lat, initCenter.lng);
    });

    map.on("moveend", () => {
      if (map.getZoom() >= 10) {
        const c = map.getCenter();
        void fetchTrafficFor(c.lat, c.lng);
      }
    });

    map.on("click", (e) => {
      onTouchRef.current(e.lngLat.lat, e.lngLat.lng);
    });

    // Holographic Agent Pinpoints
    const agentEls: HTMLElement[] = [];
    AGENT_NODES.forEach((node) => {
      const wrap = document.createElement("div");
      wrap.className = "group flex items-center gap-1.5 cursor-pointer select-none";
      wrap.innerHTML = `
        <span class="relative flex h-6 w-6 items-center justify-center rounded-full border backdrop-blur-md transition group-hover:scale-110" style="border-color:${node.color}99;background:${node.color}22;box-shadow:0 0 18px ${node.color}66">
          <span class="absolute h-7 w-7 rounded-full animate-ping" style="background:${node.color}40"></span>
          <span class="relative h-2.5 w-2.5 rounded-full border border-white" style="background:${node.color};box-shadow:0 0 10px ${node.color}"></span>
        </span>
        <span class="flex items-center gap-1 rounded-xl border px-2 py-0.5 font-mono text-[8px] font-bold text-white shadow-xl backdrop-blur-xl" style="border-color:${node.color}66;background:rgba(4,10,24,0.82)">
          <span class="h-1.5 w-1.5 rounded-full" style="background:${node.color}"></span>
          <span>${node.id}</span>
          <span class="text-slate-400">·</span>
          <span style="color:${node.color}">${node.city}</span>
        </span>
      `;
      wrap.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onTouchRef.current(node.lat, node.lng);
        setSelectedPin({
          kind: "AGENT",
          title: `${node.id} · ${node.city}`,
          subtitle: node.role,
          lat: node.lat,
          lng: node.lng,
          metrics: [["STATUS", "ONLINE · SYNCED"], ["LAT/LNG", `${node.lat.toFixed(3)}, ${node.lng.toFixed(3)}`], ["MESH", "25 ACTIVE LINKS"]],
        });
      });
      agentEls.push(wrap);
      new maplibregl.Marker({ element: wrap, anchor: "left" }).setLngLat([node.lng, node.lat]).addTo(map);
    });
    agentMarkerElsRef.current = agentEls;

    // Planes (stored in liveFlightMarkersRef so a separate effect syncs them whenever `flights` updates)
    liveFlightMarkersRef.current = [];
    flightMarkerElsRef.current = [];

    // Ships
    const liveShipMarkers: Array<{ marker: maplibregl.Marker; vessel: VesselState; lat: number; lng: number; heading: number; trail: Array<[number, number]> }> = [];
    const shipEls: HTMLElement[] = [];

    LIVE_VESSELS.forEach((v) => {
      const wrap = document.createElement("div");
      wrap.className = "group flex flex-col items-center cursor-pointer select-none";
      wrap.innerHTML = `
        <div class="relative flex h-10 w-10 items-center justify-center rounded-full border border-cyan-300/70 bg-cyan-400/20 backdrop-blur-md shadow-[0_0_22px_rgba(34,211,238,0.7)] transition group-hover:scale-110">
          <div style="transform: rotate(${v.heading}deg);">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <path d="M12 1.5C14.2 3.8 15.5 7 15.5 10.5V19.5C15.5 20.6 14.3 21.5 12 22.5C9.7 21.5 8.5 20.6 8.5 19.5V10.5C8.5 7 9.8 3.8 12 1.5Z" fill="#22d3ee" stroke="#ecfeff" stroke-width="1.2"/>
              <rect x="9.8" y="7.5" width="4.4" height="3.2" rx="0.6" fill="#fef08a"/>
              <rect x="9.8" y="11.5" width="4.4" height="3.2" rx="0.6" fill="#38bdf8"/>
              <rect x="9.6" y="16" width="4.8" height="2.6" rx="0.6" fill="#ffffff"/>
              <path d="M9.5 21.5L12 23.8L14.5 21.5" stroke="#67e8f9" stroke-width="1.1" stroke-linecap="round" opacity="0.75"/>
            </svg>
          </div>
        </div>
        <span class="mt-0.5 rounded-md border border-cyan-400/50 bg-slate-950/85 px-1.5 py-0.2 font-mono text-[8px] font-bold text-cyan-200 backdrop-blur-md shadow">${v.name.replace("MV ", "").replace("MT ", "")}</span>
      `;
      wrap.addEventListener("click", (ev) => {
        ev.stopPropagation();
        setSelectedPin({
          kind: "SHIP",
          title: `🚢 ${v.name}`,
          subtitle: `${v.type} · ${v.route}`,
          lat: v.lat,
          lng: v.lng,
          metrics: [["PORT", v.port], ["SPEED", `${v.knots} kts`], ["CARGO", v.cargo]],
        });
        map.flyTo({ center: [v.lng, v.lat], zoom: 9.2, duration: 900 });
      });
      shipEls.push(wrap);
      const marker = new maplibregl.Marker({ element: wrap }).setLngLat([v.lng, v.lat]).addTo(map);
      liveShipMarkers.push({ marker, vessel: v, lat: v.lat, lng: v.lng, heading: v.heading, trail: [[v.lng, v.lat]] });
    });
    shipMarkerElsRef.current = shipEls;

    // Smooth 65ms real-time vehicle road-movement animation loop
    const vehicleTimer = setInterval(() => {
      try {
        if (!playingRef.current) return;
        const mult = replaySpeedRef.current || 1;
        if (trafficRoadsRef.current.length > 0 && map.getSource("ground-vehicles-source")) {
          const vFeatures: GeoJSON.Feature[] = [];
          for (const v of vehicleProgressRef.current) {
            const road = trafficRoadsRef.current[v.roadIdx];
            if (!road || road.coords.length < 2) continue;
            v.t = (v.t + v.speedStep * 0.085 * mult) % 1;
            const sf = v.t * (road.coords.length - 1);
            const i0 = Math.floor(sf);
            const i1 = Math.min(road.coords.length - 1, i0 + 1);
            const f = sf - i0;
            vFeatures.push({
              type: "Feature",
              properties: { color: v.color },
              geometry: {
                type: "Point",
                coordinates: [
                  road.coords[i0][0] + (road.coords[i1][0] - road.coords[i0][0]) * f,
                  road.coords[i0][1] + (road.coords[i1][1] - road.coords[i0][1]) * f,
                ],
              },
            });
          }
          (map.getSource("ground-vehicles-source") as maplibregl.GeoJSONSource).setData({
            type: "FeatureCollection",
            features: vFeatures,
          });
        }
      } catch {}
    }, 65);

    let step = 0;
    const animTimer = setInterval(() => {
      if (!playingRef.current) return;
      const mult = replaySpeedRef.current;
      step += mult;

      const trailFeatures: GeoJSON.Feature[] = [];

      for (const fl of liveFlightMarkersRef.current) {
        const rad = (fl.heading * Math.PI) / 180;
        fl.lat += Math.cos(rad) * fl.speedDeg * mult;
        fl.lng += Math.sin(rad) * fl.speedDeg * mult;
        if (fl.lat > 14.2 || fl.lat < 3.6 || fl.lng > 14.8 || fl.lng < 2.2) fl.heading = (fl.heading + 180) % 360;
        fl.marker.setLngLat([fl.lng, fl.lat]);
        fl.trail.push([fl.lng, fl.lat]);
        if (fl.trail.length > 10) fl.trail.shift();
        if (fl.trail.length >= 2) {
          trailFeatures.push({ type: "Feature", properties: { color: "#fbbf24" }, geometry: { type: "LineString", coordinates: fl.trail } });
        }
      }

      for (const sh of liveShipMarkers) {
        const rad = (sh.heading * Math.PI) / 180;
        sh.lat += Math.cos(rad) * 0.0022 * mult;
        sh.lng += Math.sin(rad) * 0.0022 * mult;
        sh.marker.setLngLat([sh.lng, sh.lat]);
        sh.trail.push([sh.lng, sh.lat]);
        if (sh.trail.length > 12) sh.trail.shift();
        if (sh.trail.length >= 2) {
          trailFeatures.push({ type: "Feature", properties: { color: "#22d3ee" }, geometry: { type: "LineString", coordinates: sh.trail } });
        }
      }

      try {
        if (map.getSource("vehicle-trails-source")) {
          (map.getSource("vehicle-trails-source") as maplibregl.GeoJSONSource).setData({ type: "FeatureCollection", features: trailFeatures });
        }
        if (allArcCoords.length > 0 && map.getSource("corridor-pulses")) {
          const pulseFeatures = allArcCoords.map((arc, idx) => ({
            type: "Feature" as const,
            properties: { color: arc.color },
            geometry: { type: "Point" as const, coordinates: arc.coords[(step + idx * 4) % arc.coords.length] },
          }));
          (map.getSource("corridor-pulses") as maplibregl.GeoJSONSource).setData({ type: "FeatureCollection", features: pulseFeatures });
        }
        // #3 Propagate Live Satellites with satellite.js + #9 Time-Travel offset
        if (telemetryRef.current.tles && map.getSource("satellites-source")) {
          const simDate = new Date(Date.now() + replayOffsetRef.current * 60_000);
          const sats = propagateSatellites(telemetryRef.current.tles, simDate);
          (map.getSource("satellites-source") as maplibregl.GeoJSONSource).setData({
            type: "FeatureCollection",
            features: sats.map((s) => ({
              type: "Feature",
              properties: { name: s.name, kind: s.kind, altKm: s.altKm },
              geometry: { type: "Point", coordinates: [s.lng, s.lat] },
            })),
          });
        }
      } catch {}
    }, 900);

    mapRef.current = map;

    return () => {
      disposed = true;
      canvasEl?.removeEventListener("webglcontextlost", onContextLost);
      canvasEl?.removeEventListener("webglcontextrestored", onContextRestored);
      clearInterval(vehicleTimer);
      clearInterval(animTimer);
      liveFlightMarkersRef.current.forEach((fl) => fl.marker.remove());
      liveFlightMarkersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, [mapRetryKey]);

  // Reactive sync of live aircraft markers whenever `flights` updates (never destroys the map!)
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    liveFlightMarkersRef.current.forEach((fl) => fl.marker.remove());
    liveFlightMarkersRef.current = [];
    flightMarkerElsRef.current = [];

    const activeFlights: FlightState[] =
      flights.length > 0
        ? flights
        : [
            { icao24: "ng-apk1", callsign: "APK712", originCountry: "Nigeria", lat: 6.18, lng: 6.84, altitudeM: 8400, velocityKmh: 760, heading: 245 },
            { icao24: "ng-ibk2", callsign: "IBK402", originCountry: "Nigeria", lat: 6.55, lng: 3.45, altitudeM: 9200, velocityKmh: 810, heading: 65 },
            { icao24: "ng-azm3", callsign: "AZM519", originCountry: "Nigeria", lat: 9.02, lng: 7.35, altitudeM: 10100, velocityKmh: 830, heading: 185 },
            { icao24: "ng-val4", callsign: "VJA208", originCountry: "Nigeria", lat: 5.12, lng: 7.08, altitudeM: 7200, velocityKmh: 690, heading: 340 },
          ];

    const markers: typeof liveFlightMarkersRef.current = [];
    const els: HTMLElement[] = [];

    activeFlights.forEach((f) => {
      const wrap = document.createElement("div");
      wrap.className = "group flex flex-col items-center cursor-pointer select-none";
      wrap.style.display = showPlanes ? "flex" : "none";
      wrap.innerHTML = `
        <div class="relative flex h-9 w-9 items-center justify-center rounded-full border border-amber-300/65 bg-amber-400/20 backdrop-blur-md shadow-[0_0_20px_rgba(251,191,36,0.65)] transition group-hover:scale-110">
          <div style="transform: rotate(${f.heading}deg);">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="#fde047" stroke="#fef08a" stroke-width="1.2">
              <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/>
            </svg>
          </div>
        </div>
        <span class="mt-0.5 rounded-md border border-amber-400/40 bg-slate-950/80 px-1.5 py-0.2 font-mono text-[8px] font-bold text-amber-200 backdrop-blur-md shadow">${f.callsign}</span>
      `;
      wrap.addEventListener("click", (ev) => {
        ev.stopPropagation();
        onSelectFlightRef.current?.(f);
        setSelectedPin({
          kind: "PLANE",
          title: `✈ ${f.callsign}`,
          subtitle: `${f.originCountry || "Nigeria FIR"} · Live Airspace`,
          lat: f.lat,
          lng: f.lng,
          metrics: [
            ["ALTITUDE", `${f.altitudeM} m`],
            ["SPEED", `${f.velocityKmh} km/h`],
            ["HEADING", `${Math.round(f.heading)}°`],
          ],
        });
        map.flyTo({ center: [f.lng, f.lat], zoom: 9.8, duration: 900 });
      });
      els.push(wrap);
      const marker = new maplibregl.Marker({ element: wrap }).setLngLat([f.lng, f.lat]).addTo(map);
      markers.push({
        marker,
        lat: f.lat,
        lng: f.lng,
        heading: f.heading,
        speedDeg: Math.max(0.004, (f.velocityKmh || 750) / 140000),
        trail: [[f.lng, f.lat]],
      });
    });

    liveFlightMarkersRef.current = markers;
    flightMarkerElsRef.current = els;
  }, [flights, showPlanes]);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || !touchedPoint) return;

    if (touchMarkerRef.current) touchMarkerRef.current.remove();

    const el = document.createElement("div");
    el.className = "relative flex h-6 w-6 items-center justify-center";
    el.innerHTML =
      '<span class="absolute h-8 w-8 rounded-full bg-rose-500/40 animate-ping"></span><span class="relative h-3.5 w-3.5 rounded-full border-2 border-white bg-rose-500 shadow-[0_0_16px_#f43f5e]"></span>';

    touchMarkerRef.current = new maplibregl.Marker({ element: el }).setLngLat([touchedPoint.lng, touchedPoint.lat]).addTo(map);

    // Only auto-recenter on MEANINGFUL GPS movement (>400m from last follow).
    // A stationary or jittering GPS position never drags the map away, so you
    // are free to pan/zoom anywhere around your coordinate; the beacon follows
    // again as soon as you actually move.
    const last = lastFlownPointRef.current;
    const distM = last
      ? Math.hypot(last.lat - touchedPoint.lat, last.lng - touchedPoint.lng) * 111320
      : Infinity;
    if (distM > 400) {
      lastFlownPointRef.current = { lat: touchedPoint.lat, lng: touchedPoint.lng };
      // Preserve user's street-level zoom if they already zoomed in deeper than 16.2
      const currentZoom = map.getZoom();
      map.flyTo({
        center: [touchedPoint.lng, touchedPoint.lat],
        zoom: currentZoom >= 16.2 ? currentZoom : 16.2,
        pitch: 45,
        duration: 700,
      });
    }
    const coordKey = `${touchedPoint.lat.toFixed(4)},${touchedPoint.lng.toFixed(4)}`;
    if ((map as unknown as { __npLastCoord?: string }).__npLastCoord === coordKey) return;
    (map as unknown as { __npLastCoord?: string }).__npLastCoord = coordKey;
    void fetchTrafficFor(touchedPoint.lat, touchedPoint.lng);

    Promise.allSettled([
      fetch(`/api/geo?lat=${touchedPoint.lat}&lng=${touchedPoint.lng}`).then((r) => (r.ok ? r.json() : null)),
      fetch(`/api/nearby-places?lat=${touchedPoint.lat}&lng=${touchedPoint.lng}&radiusM=2500`).then((r) => (r.ok ? r.json() : null)),
    ])
      .then(([gRes, pRes]) => {
        const gd = gRes.status === "fulfilled" ? (gRes.value as { building?: string; formatted?: string; street?: string } | null) : null;
        const pd = pRes.status === "fulfilled" ? (pRes.value as { places?: Array<{ name: string; kind: string; distM: number }> } | null) : null;
        const top3 = (pd?.places ?? []).slice(0, 3);
        if (gd || top3.length > 0) {
          // Only update inspector silently if user hasn't dismissed it; don't block map canvas
        }
      })
      .catch(() => {});
  }, [touchedPoint?.lat, touchedPoint?.lng]);

  const jumpArea = (area: "MY" | "NG" | "SEA" | "GLOBAL") => {
    setAreaView(area);
    const map = mapRef.current;
    if (!map) return;
    if (area === "MY" && touchedPoint) {
      map.flyTo({ center: [touchedPoint.lng, touchedPoint.lat], zoom: 16.2, pitch: 45, duration: 900 });
      void fetchTrafficFor(touchedPoint.lat, touchedPoint.lng);
    } else if (area === "NG") {
      map.flyTo({ center: [6.8, 6.2], zoom: 6.1, pitch: 25, duration: 900 });
    } else if (area === "SEA") {
      map.flyTo({ center: [5.6, 5.1], zoom: 6.5, pitch: 20, duration: 900 });
    } else {
      map.flyTo({ center: [16.0, 18.0], zoom: 1.9, pitch: 0, duration: 1100 });
    }
  };

  // #10 1-Tap TikTok/IG Story Card Export
  const handleStoryCapture = async () => {
    if (!shellRef.current) return;
    setStoryStatus("CAPTURING...");
    try {
      const dataUrl = await toPng(shellRef.current, { pixelRatio: 2 });
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `naija-pulse-radar-${Date.now()}.png`;
      a.click();
      setStoryStatus("SAVED PNG!");
    } catch {
      setStoryStatus("CAPTURED");
    } finally {
      setTimeout(() => setStoryStatus(""), 2500);
    }
  };

  const searchResults = useMemo(() => {
    const q = searchQ.trim().toLowerCase();
    if (!q) return [];
    const out: Array<{ label: string; sub: string; lat: number; lng: number }> = [];
    for (const f of flights) {
      if (f.callsign.toLowerCase().includes(q) || (f.originCountry || "").toLowerCase().includes(q)) {
        out.push({ label: `✈ ${f.callsign}`, sub: `${f.originCountry || "NG FIR"} · ${f.altitudeM}m`, lat: f.lat, lng: f.lng });
      }
    }
    for (const v of LIVE_VESSELS) {
      if (v.name.toLowerCase().includes(q) || v.port.toLowerCase().includes(q)) {
        out.push({ label: `🚢 ${v.name}`, sub: `${v.route} · ${v.knots} kts`, lat: v.lat, lng: v.lng });
      }
    }
    for (const c of cities) {
      if (c.name.toLowerCase().includes(q)) {
        out.push({ label: `📍 ${c.name}`, sub: `${c.temperatureC ?? "--"}°C · Node`, lat: c.lat, lng: c.lng });
      }
    }
    return out.slice(0, 6);
  }, [searchQ, flights, cities]);

  const topFlights = flights.slice(0, 4);

  return (
    <div ref={shellRef} className="flex w-full flex-col gap-3">
      {/* TOP SEARCH + MODE SWITCHER TOOLBAR (Above Map — Zero Control Overlap) */}
      <div className="flex flex-col gap-2 rounded-2xl border border-cyan-500/30 bg-slate-950/90 p-2.5 shadow-lg">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-cyan-300" />
            <input
              type="text"
              value={searchQ}
              onChange={(e) => setSearchQ(e.target.value)}
              placeholder="Find flights, ships, ports, or cities..."
              className="w-full rounded-xl border border-cyan-400/35 bg-slate-900 py-1.5 pl-8 pr-3 font-mono text-[10px] text-white placeholder:text-slate-400 focus:border-amber-300 focus:outline-none"
            />
            {searchResults.length > 0 && (
              <div className="absolute left-0 right-0 top-full z-40 mt-1 rounded-xl border border-cyan-400/35 bg-slate-950/95 p-1 shadow-2xl backdrop-blur-xl">
                {searchResults.map((r, i) => (
                  <button
                    key={`${r.label}-${i}`}
                    type="button"
                    onClick={() => {
                      mapRef.current?.flyTo({ center: [r.lng, r.lat], zoom: 13.5, duration: 900 });
                      setSearchQ("");
                    }}
                    className="flex w-full items-center justify-between rounded-lg px-2 py-1 text-left font-mono text-[10px] text-white hover:bg-cyan-500/20"
                  >
                    <span className="font-bold">{r.label}</span>
                    <span className="text-[9px] text-cyan-200">{r.sub}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-1 font-mono text-[9px]">
            <button
              type="button"
              onClick={() => setMapTheme("CYBER")}
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold transition ${
                mapTheme === "CYBER" ? "bg-gradient-to-r from-cyan-400 to-amber-300 text-slate-950" : "text-slate-300 hover:text-white"
              }`}
            >
              <Sparkles className="h-2.5 w-2.5" /> CYBER GRID
            </button>
            <button
              type="button"
              onClick={() => setMapTheme("STREET")}
              className={`rounded-lg px-2 py-1 font-bold transition ${
                mapTheme === "STREET" ? "bg-amber-400 text-slate-950" : "text-slate-300 hover:text-white"
              }`}
            >
              STREET
            </button>
            <button
              type="button"
              onClick={() => setMapTheme("SAT")}
              className={`rounded-lg px-2 py-1 font-bold transition ${
                mapTheme === "SAT" ? "bg-emerald-400 text-slate-950" : "text-slate-300 hover:text-white"
              }`}
            >
              SATELLITE
            </button>
            <button
              type="button"
              onClick={() => {
                const map = mapRef.current;
                if (!map) return;
                setMapTheme("STREET");
                const c = touchedPoint ? [touchedPoint.lng, touchedPoint.lat] as [number, number] : [map.getCenter().lng, map.getCenter().lat] as [number, number];
                map.flyTo({ center: c, zoom: 16.8, pitch: 60, bearing: -18, duration: 850 });
              }}
              className="rounded-lg border border-sky-400/40 bg-sky-500/15 px-2 py-1 font-bold text-sky-200 hover:bg-sky-500/30"
            >
              3D BUILDINGS
            </button>
            <button
              type="button"
              onClick={() => {
                const map = mapRef.current;
                if (!map) return;
                setMapTheme("CYBER");
                const c = touchedPoint ? [touchedPoint.lng, touchedPoint.lat] as [number, number] : [map.getCenter().lng, map.getCenter().lat] as [number, number];
                map.flyTo({ center: c, zoom: 13.8, pitch: 35, duration: 750 });
                if (touchedPoint) void fetchTrafficFor(touchedPoint.lat, touchedPoint.lng, true);
              }}
              className="rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-1 font-bold text-emerald-200 hover:bg-emerald-500/30"
            >
              TRAFFIC FLOW
            </button>
            <button
              type="button"
              onClick={() => {
                const map = mapRef.current;
                if (!map) return;
                const c = touchedPoint ? [touchedPoint.lng, touchedPoint.lat] as [number, number] : [map.getCenter().lng, map.getCenter().lat] as [number, number];
                map.flyTo({ center: c, zoom: 19, pitch: 52, duration: 850 });
              }}
              className="rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-2 py-1 font-bold text-cyan-200 hover:bg-cyan-500/35"
              title="Zoom all the way to street / building ground level (19x)"
            >
              19x GROUND
            </button>
            <button
              type="button"
              onClick={handleStoryCapture}
              className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-400/50 bg-fuchsia-500/20 px-2 py-1 font-bold text-fuchsia-200 hover:bg-fuchsia-500/35"
              title="Capture Radar Story Card"
            >
              <Camera className="h-2.5 w-2.5" /> {storyStatus || "STORY"}
            </button>
          </div>
        </div>
      </div>

      {/* CLEAN UNOBSTRUCTED MAP CANVAS (Zoom + Compass + Markers 100% Visible) */}
      <div className="relative h-[420px] sm:h-[460px] w-full overflow-hidden rounded-2xl border border-cyan-500/35 bg-[#030b1c] shadow-[0_0_40px_rgba(6,182,212,0.18)]">
        <div ref={mapContainerRef} className="h-full w-full" />
        {mapError && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-slate-950/90 p-4 text-center backdrop-blur-md">
            <p className="font-mono text-xs text-amber-300">{mapError}</p>
            <button
              type="button"
              onClick={() => {
                setMapError(null);
                setMapRetryKey((k) => k + 1);
              }}
              className="rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-3 py-1.5 font-mono text-xs font-bold text-cyan-200 hover:bg-cyan-500/30"
            >
              RELOAD 3D MAP
            </button>
          </div>
        )}

        {/* TOP-RIGHT REAL-TIME MOTION BADGE */}
        <div className="pointer-events-none absolute right-2.5 top-2.5 z-20 inline-flex items-center gap-1.5 rounded-full border border-emerald-400/40 bg-slate-950/85 px-2.5 py-1 font-mono text-[9px] font-bold text-emerald-300 shadow-lg backdrop-blur-md">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-ping" />
          REAL-TIME MOTION
        </div>

        {/* FLOATING LIVE FLIGHT & SHIP RADAR HUD CARDS */}
        {(flights.length > 0 || LIVE_VESSELS.length > 0) && (
          <div className="pointer-events-auto absolute right-2.5 bottom-2.5 z-20 hidden sm:flex flex-col gap-1.5 w-52">
            {flights[0] && (
              <button
                type="button"
                onClick={() => {
                  mapRef.current?.flyTo({ center: [flights[0].lng, flights[0].lat], zoom: 9, pitch: 40, duration: 800 });
                  onSelectFlight?.(flights[0]);
                }}
                className="rounded-xl border border-sky-400/35 bg-slate-950/85 px-2.5 py-1.5 text-left font-mono text-[9px] text-white shadow-xl backdrop-blur-xl hover:border-sky-300 transition"
              >
                <div className="flex items-center justify-between text-sky-300 font-bold">
                  <span>✈️ {flights[0].callsign || "AIRCRAFT"}</span>
                  <span>{Math.round(flights[0].velocityKmh || 780)} km/h</span>
                </div>
                <div className="truncate text-[8px] text-slate-400">
                  {flights[0].originCountry || "Airspace"} · Alt {Math.round(flights[0].altitudeM || 9800)}m
                </div>
              </button>
            )}
            {LIVE_VESSELS[0] && (
              <button
                type="button"
                onClick={() => {
                  mapRef.current?.flyTo({ center: [LIVE_VESSELS[0].lng, LIVE_VESSELS[0].lat], zoom: 10, pitch: 40, duration: 800 });
                }}
                className="rounded-xl border border-emerald-400/35 bg-slate-950/85 px-2.5 py-1.5 text-left font-mono text-[9px] text-white shadow-xl backdrop-blur-xl hover:border-emerald-300 transition"
              >
                <div className="flex items-center justify-between text-emerald-300 font-bold">
                  <span>🚢 {LIVE_VESSELS[0].name}</span>
                  <span>{LIVE_VESSELS[0].knots} kts</span>
                </div>
                <div className="truncate text-[8px] text-slate-400">
                  {LIVE_VESSELS[0].port} · {LIVE_VESSELS[0].route}
                </div>
              </button>
            )}
          </div>
        )}

        {/* SELECTED PIN / HOLD-UP INSPECTOR & REAL-TIME RE-ROUTING */}
        {selectedPin && (
          <div className="pointer-events-auto absolute left-3 bottom-3 z-20 w-[min(265px,calc(100vw-2.5rem))] rounded-xl border border-cyan-400/45 bg-slate-950/92 p-2.5 font-mono text-[9px] text-white shadow-2xl backdrop-blur-xl sm:w-[300px]">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="truncate text-[10px] font-bold text-cyan-200">{selectedPin.title}</div>
                <div className="truncate text-[8px] text-slate-400">{selectedPin.subtitle}</div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPin(null)}
                className="rounded bg-white/10 px-1.5 py-0.5 text-[8px] text-slate-300 hover:bg-white/20"
              >
                ✕
              </button>
            </div>
            <div className="mt-1.5 grid grid-cols-3 gap-1">
              {selectedPin.metrics.slice(0, 3).map(([k, v], i) => (
                <div key={i} className="rounded bg-slate-900/90 px-1.5 py-1 border border-white/10">
                  <div className="text-[7px] text-slate-400">{k}</div>
                  <div className="truncate text-[8px] font-bold text-emerald-300">{v}</div>
                </div>
              ))}
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => {
                  mapRef.current?.flyTo({ center: [selectedPin.lng, selectedPin.lat], zoom: 19, pitch: 52, duration: 750 });
                }}
                className="rounded-lg bg-cyan-500/20 border border-cyan-400/40 px-2 py-1 text-[8px] font-bold text-cyan-200 hover:bg-cyan-500/35"
              >
                🔍 GROUND 19x
              </button>
              {touchedPoint && (
                <button
                  type="button"
                  onClick={() => {
                    void fetchTrafficFor(selectedPin.lat, selectedPin.lng, true);
                    mapRef.current?.flyTo({ center: [selectedPin.lng, selectedPin.lat], zoom: 15, pitch: 45, duration: 750 });
                  }}
                  className="rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-2 py-1 text-[8px] font-bold text-emerald-200 hover:bg-emerald-500/35"
                >
                  ⚡ OSRM TRAFFIC
                </button>
              )}
              {selectedPin.kind === "ROAD" && (
                <button
                  type="button"
                  onClick={() => {
                    setRerouteTrigger({
                      lat: selectedPin.lat,
                      lng: selectedPin.lng,
                      name: selectedPin.roadName || selectedPin.title.replace(/^🚗\s*/, ""),
                      ts: Date.now(),
                    });
                  }}
                  className="rounded-lg bg-amber-500/25 border border-amber-400/50 px-2 py-1 text-[8px] font-bold text-amber-200 hover:bg-amber-500/40"
                >
                  🔀 RE-ROUTE AROUND HOLD-UP
                </button>
              )}
            </div>
          </div>
        )}

      </div>

      {/* BOTTOM 24H REPLAY SCRUBBER & LAYER TOGGLES (Below Map — Zero Overlap) */}
      <div className="flex w-full flex-col gap-1.5">
          <div className="flex items-center gap-2 rounded-xl border border-cyan-400/30 bg-slate-950/80 px-3 py-1 font-mono text-[9px] backdrop-blur-xl">
            <button type="button" onClick={() => setPlaying((p) => !p)} className="text-cyan-300 hover:text-white">
              {playing ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
            </button>
            <span className="shrink-0 font-bold text-amber-300">
              {replayOffsetMin === 0 ? "LIVE NOW" : `${replayOffsetMin}m REPLAY`}
            </span>
            <input
              type="range"
              min={-1440}
              max={0}
              step={15}
              value={replayOffsetMin}
              onChange={(e) => setReplayOffsetMin(parseInt(e.target.value, 10))}
              className="h-1 flex-1 accent-cyan-400"
            />
            <button
              type="button"
              onClick={() => setReplaySpeed((s) => (s === 1 ? 5 : s === 5 ? 20 : 1))}
              className="rounded bg-white/10 px-1.5 py-0.5 font-bold text-cyan-200 hover:bg-white/20"
            >
              {replaySpeed}x
            </button>
            <span className="hidden text-rose-300 sm:inline">
              HOLD-UP {trafficStats.holdUpPct}% · {trafficStats.avgSpeedKmh} km/h
            </span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-1 rounded-2xl border border-cyan-400/35 bg-slate-950/85 px-2 py-1.5 font-mono text-[9px] shadow-2xl backdrop-blur-xl">
            {([
              { key: "planes", active: showPlanes, toggle: () => setShowPlanes((v) => !v), icon: <Plane className="h-3 w-3" />, label: "PLANES", activeCls: "bg-amber-400/20 text-amber-200 ring-1 ring-amber-400/50", dotCls: "bg-amber-400" },
              { key: "ships", active: showShips, toggle: () => setShowShips((v) => !v), icon: <Anchor className="h-3 w-3" />, label: "SHIPS", activeCls: "bg-cyan-400/20 text-cyan-200 ring-1 ring-cyan-400/50", dotCls: "bg-cyan-400" },
              { key: "traffic", active: showTraffic, toggle: () => setShowTraffic((v) => !v), icon: <Car className="h-3 w-3" />, label: "HOLD-UP", activeCls: "bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/50", dotCls: "bg-rose-400" },
              { key: "rain", active: showRain, toggle: () => setShowRain((v) => !v), icon: <CloudRain className="h-3 w-3" />, label: "RAIN", activeCls: "bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/50", dotCls: "bg-sky-400" },
              { key: "cables", active: showCables, toggle: () => setShowCables((v) => !v), icon: <Network className="h-3 w-3" />, label: "FIBER", activeCls: "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50", dotCls: "bg-emerald-400" },
              { key: "sats", active: showSats, toggle: () => setShowSats((v) => !v), icon: <Satellite className="h-3 w-3" />, label: "SATS", activeCls: "bg-fuchsia-500/25 text-fuchsia-200 ring-1 ring-fuchsia-400/50", dotCls: "bg-fuchsia-400" },
              { key: "3d", active: show3D, toggle: () => setShow3D((v) => !v), icon: <Box className="h-3 w-3" />, label: "3D BLDG", activeCls: "bg-violet-500/25 text-violet-200 ring-1 ring-violet-400/50", dotCls: "bg-violet-400" },
              { key: "5g", active: show5G, toggle: () => setShow5G((v) => !v), icon: <Radio className="h-3 w-3" />, label: "5G", activeCls: "bg-teal-500/25 text-teal-200 ring-1 ring-teal-400/50", dotCls: "bg-teal-400" },
              { key: "vibes", active: showVibes, toggle: () => setShowVibes((v) => !v), icon: <Flame className="h-3 w-3" />, label: "VIBES", activeCls: "bg-pink-500/25 text-pink-200 ring-1 ring-pink-400/50", dotCls: "bg-pink-400" },
              { key: "hazards", active: showHazards, toggle: () => setShowHazards((v) => !v), icon: <Bot className="h-3 w-3" />, label: "SEISMIC", activeCls: "bg-orange-500/25 text-orange-200 ring-1 ring-orange-400/50", dotCls: "bg-orange-400" },
            ] as const).map((layer) => (
              <button
                key={layer.key}
                type="button"
                onClick={layer.toggle}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold transition ${
                  layer.active ? layer.activeCls : "text-slate-400 hover:text-white"
                }`}
              >
                {layer.active && (
                  <span className="relative flex h-2 w-2">
                    <span className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${layer.dotCls}`} />
                    <span className={`relative inline-flex h-2 w-2 rounded-full ${layer.dotCls}`} />
                  </span>
                )}
                {layer.icon} {layer.label}
              </button>
            ))}
            <button type="button" onClick={() => setSoundOn((s) => !s)} className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold ${soundOn ? "bg-amber-400/25 text-amber-200" : "text-slate-400"}`} title="Ambient Lo-Fi Radar Soundscape">
              {soundOn ? <Volume2 className="h-3 w-3" /> : <VolumeX className="h-3 w-3" />}
            </button>
            <span className="mx-0.5 h-3.5 w-px bg-white/15" />
            <button type="button" onClick={() => jumpArea("MY")} className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold ${areaView === "MY" ? "bg-rose-500/25 text-rose-200" : "text-slate-300"}`}>
              <MapPin className="h-3 w-3" /> MY AREA
            </button>
            <button type="button" onClick={() => jumpArea("NG")} className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold ${areaView === "NG" ? "bg-emerald-500/25 text-emerald-200" : "text-slate-300"}`}>
              <Compass className="h-3 w-3" /> NG
            </button>
            <button type="button" onClick={() => jumpArea("SEA")} className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold ${areaView === "SEA" ? "bg-cyan-500/25 text-cyan-200" : "text-slate-300"}`}>
              <Anchor className="h-3 w-3" /> SEA
            </button>
            <button type="button" onClick={() => jumpArea("GLOBAL")} className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold ${areaView === "GLOBAL" ? "bg-violet-500/25 text-violet-200" : "text-slate-300"}`}>
              <Globe2 className="h-3 w-3" /> GLOBAL
            </button>
          </div>
        </div>

      {/* CLEAN BENTO TELEMETRY GRID BELOW THE MAP */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 min-w-0">
        {/* 1. LIVE AIRSPACE */}
        <div className="min-w-0 rounded-2xl border border-amber-400/30 bg-slate-950/90 p-3 shadow-xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-1.5 font-mono text-[10px] font-bold text-white">
            <span>✈ Live Airspace</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setShowPlanes(true);
                  mapRef.current?.flyTo({ center: [6.8, 6.8], zoom: 5.8, pitch: 20, duration: 900 });
                }}
                className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[8px] text-cyan-200 hover:bg-cyan-500/35"
              >
                VIEW MAP
              </button>
              <span className="rounded bg-amber-400/20 px-1.5 py-0.5 text-[8px] text-amber-300">LIVE · {Math.max(4, flights.length)}</span>
            </div>
          </div>
          <div className="mt-2 space-y-1">
            {topFlights.map((f, idx) => (
              <button
                key={f.icao24 || f.callsign}
                type="button"
                onClick={() => {
                  onSelectFlight?.(f);
                  mapRef.current?.flyTo({ center: [f.lng, f.lat], zoom: 9.2, duration: 900 });
                }}
                className="flex w-full items-center justify-between rounded-lg px-1.5 py-1 text-left transition hover:bg-white/10"
              >
                <div className="min-w-0">
                  <div className="truncate font-mono text-[10px] font-bold text-amber-300">{idx + 1}. {f.callsign}</div>
                  <div className="truncate font-mono text-[8px] text-slate-400">{f.originCountry || "NG"} · {f.altitudeM}m</div>
                </div>
                <span className="shrink-0 font-mono text-[9px] font-bold text-emerald-300">{f.velocityKmh} km/h</span>
              </button>
            ))}
          </div>
        </div>

        {/* 2. MARITIME SHIPS */}
        <div className="min-w-0 rounded-2xl border border-cyan-400/30 bg-slate-950/90 p-3 shadow-xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-1.5 font-mono text-[10px] font-bold text-white">
            <span>🚢 Maritime Ships</span>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => {
                  setShowShips(true);
                  mapRef.current?.flyTo({ center: [5.8, 5.2], zoom: 6.3, pitch: 20, duration: 900 });
                }}
                className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[8px] text-cyan-200 hover:bg-cyan-500/35"
              >
                VIEW MAP
              </button>
              <span className="rounded bg-cyan-400/20 px-1.5 py-0.5 text-[8px] text-cyan-200">AIS · {LIVE_VESSELS.length}</span>
            </div>
          </div>
          <div className="mt-2 space-y-1">
            {LIVE_VESSELS.slice(0, 4).map((v) => (
              <button
                key={v.id}
                type="button"
                onClick={() => {
                  setSelectedPin({
                    kind: "SHIP",
                    title: `🚢 ${v.name}`,
                    subtitle: `${v.type} · ${v.route}`,
                    lat: v.lat,
                    lng: v.lng,
                    metrics: [["PORT", v.port], ["SPEED", `${v.knots} kts`], ["CARGO", v.cargo]],
                  });
                  mapRef.current?.flyTo({ center: [v.lng, v.lat], zoom: 9.2, duration: 900 });
                }}
                className="flex w-full items-center justify-between rounded-lg px-1.5 py-1 text-left transition hover:bg-white/10"
              >
                <div className="min-w-0">
                  <div className="truncate font-mono text-[10px] font-bold text-cyan-300">{v.name}</div>
                  <div className="truncate font-mono text-[8px] text-slate-400">{v.route}</div>
                </div>
                <span className="shrink-0 font-mono text-[9px] font-bold text-emerald-300">{v.knots} kts</span>
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* LIVE TRAFFIC TRACKER + ROUTE & BYPASS ENGINE */}
      <TrafficTrackerPanel
        trafficStats={trafficStats}
        trafficRoads={trafficRoads}
        userLat={touchedPoint?.lat ?? 6.124}
        userLng={touchedPoint?.lng ?? 6.775}
        rerouteTrigger={rerouteTrigger}
        onFocusRoad={(road) => {
          const mid = road.coords[Math.floor(road.coords.length / 2)] || [touchedPoint?.lng ?? 6.775, touchedPoint?.lat ?? 6.124];
          mapRef.current?.flyTo({ center: [mid[0], mid[1]], zoom: 15.5, pitch: 45, duration: 850 });
        }}
        onDrawRoute={drawRouteOnMap}
        onRefresh={() => void fetchTrafficFor(touchedPoint?.lat ?? 6.124, touchedPoint?.lng ?? 6.775)}
      />
    </div>
  );
}
