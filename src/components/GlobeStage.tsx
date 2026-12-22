"use client";

import createGlobe from "cobe";
import { Brain, Map as MapIcon, Plane, Radio, Sparkles, Zap } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { CityTelemetry, CorridorArc, FlightState, LangMode, OpsLens } from "@/lib/types";
import { LiveNigeriaMap } from "./LiveNigeriaMap";

const Globe = dynamic(() => import("react-globe.gl"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full w-full items-center justify-center text-xs font-mono text-cyan-400/80">
      INITIALIZING 3D ORBITAL TELEMETRY...
    </div>
  ),
});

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

function createProceduralEarthTexture(): string {
  if (typeof document === "undefined") return "";
  const canvas = document.createElement("canvas");
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) return "";

  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0, "#020a1f");
  grad.addColorStop(0.5, "#062152");
  grad.addColorStop(1, "#020a1f");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 1024, 512);

  ctx.strokeStyle = "rgba(56, 189, 248, 0.3)";
  ctx.lineWidth = 1.1;
  for (let x = 0; x <= 1024; x += 32) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(1024, y);
    ctx.stroke();
  }

  const drawPoly = (pts: Array<[number, number]>, highlight = false) => {
    ctx.beginPath();
    pts.forEach(([lon, lat], idx) => {
      const x = ((lon + 180) / 360) * 1024;
      const y = ((90 - lat) / 180) * 512;
      if (idx === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    });
    ctx.closePath();
    ctx.fillStyle = highlight
      ? "rgba(16, 185, 129, 0.52)"
      : "rgba(14, 116, 144, 0.5)";
    ctx.strokeStyle = highlight
      ? "#34d399"
      : "#38bdf8";
    ctx.lineWidth = highlight ? 2.6 : 1.7;
    ctx.fill();
    ctx.stroke();
  };

  drawPoly(
    [
      [-17, 15], [-6, 35], [10, 37], [32, 31], [43, 12], [51, 12],
      [41, -1], [40, -11], [35, -25], [20, -35], [14, -22],
      [12, -6], [9, 4], [2, 6], [-8, 5], [-16, 12],
    ],
    true
  );
  drawPoly([
    [-9, 37], [-9, 43], [-2, 48], [2, 51], [10, 55], [20, 60],
    [30, 65], [40, 60], [38, 46], [28, 41], [18, 40], [12, 44], [3, 43],
  ]);
  drawPoly([[-6, 50], [-5, 58], [1, 57], [1, 51]]);
  drawPoly([
    [-165, 64], [-140, 69], [-95, 68], [-65, 52], [-70, 42],
    [-81, 25], [-97, 26], [-105, 20], [-117, 32], [-125, 48], [-150, 60],
  ]);
  drawPoly([
    [-80, 10], [-62, 10], [-35, -6], [-40, -22], [-55, -35],
    [-68, -53], [-75, -45], [-71, -18], [-81, -4],
  ]);
  drawPoly([
    [35, 35], [50, 42], [70, 55], [110, 68], [160, 65], [142, 45],
    [122, 30], [108, 12], [98, 16], [80, 8], [68, 24], [55, 25], [44, 14],
  ]);
  drawPoly([
    [114, -22], [130, -12], [144, -14], [153, -28], [147, -38],
    [130, -32], [115, -34],
  ]);

  const ngX = ((7.5 + 180) / 360) * 1024;
  const ngY = ((90 - 9.0) / 180) * 512;
  const beacon = ctx.createRadialGradient(ngX, ngY, 2, ngX, ngY, 52);
  beacon.addColorStop(0, "rgba(16, 185, 129, 1)");
  beacon.addColorStop(0.45, "rgba(6, 182, 212, 0.55)");
  beacon.addColorStop(1, "rgba(16, 185, 129, 0)");
  ctx.fillStyle = beacon;
  ctx.beginPath();
  ctx.arc(ngX, ngY, 52, 0, Math.PI * 2);
  ctx.fill();

  const lights: Array<[number, number]> = [
    [3.38, 6.52], [7.4, 9.08], [7.05, 4.82], [5.6, 6.34], [8.59, 12.0],
    [-0.13, 51.51], [2.35, 48.85], [-79.38, 43.65], [-95.37, 29.76], [-84.39, 33.75],
  ];
  lights.forEach(([lon, lat]) => {
    const lx = ((lon + 180) / 360) * 1024;
    const ly = ((90 - lat) / 180) * 512;
    ctx.fillStyle = "rgba(250, 204, 21, 0.9)";
    ctx.beginPath();
    ctx.arc(lx, ly, 2.8, 0, Math.PI * 2);
    ctx.fill();
  });

  return canvas.toDataURL("image/png");
}

function StarfieldBackdrop() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const stars = Array.from({ length: 75 }, () => ({
      x: Math.random() * 700,
      y: Math.random() * 420,
      r: Math.random() * 1.5 + 0.3,
      speed: Math.random() * 0.25 + 0.05,
      alpha: Math.random() * 0.7 + 0.2,
    }));

    let raf = 0;
    let frame = 0;
    const render = () => {
      raf = requestAnimationFrame(render);
      if (typeof document !== "undefined" && document.hidden) return;
      frame++;
      if (frame % 3 !== 0) return; // ~20fps instead of 60fps to save battery
      ctx.clearRect(0, 0, 700, 420);
      for (const s of stars) {
        s.x -= s.speed;
        if (s.x < 0) s.x = 700;
        ctx.fillStyle = `rgba(186, 230, 253, ${s.alpha})`;
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    };
    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <canvas
      ref={ref}
      width={700}
      height={420}
      className="pointer-events-none absolute inset-0 h-full w-full opacity-80"
    />
  );
}

function CobeLiteGlobe({
  cities,
  arcs,
  lang,
}: {
  cities: CityTelemetry[];
  arcs: CorridorArc[];
  lang: LangMode;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const pointerDownRef = useRef<number | null>(null);
  const phiRef = useRef(4.6);
  const [spotlightIdx, setSpotlightIdx] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setSpotlightIdx((i) => i + 1);
    }, 3200);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!canvasRef.current) return;
    let rafId = 0;

    const globe = createGlobe(canvasRef.current, {
      devicePixelRatio: typeof window !== "undefined" ? Math.min(1.5, window.devicePixelRatio || 1) : 1,
      width: 760,
      height: 760,
      phi: phiRef.current,
      theta: 0.24,
      dark: 1,
      diffuse: 1.45,
      mapSamples: 22000,
      mapBrightness: 9.5,
      baseColor: [0.03, 0.16, 0.38],
      markerColor: [0.98, 0.8, 0.18],
      glowColor: [0.14, 0.72, 1.0],
      arcColor: [0.98, 0.75, 0.16],
      arcWidth: 0.65,
      arcHeight: 0.34,
      markers: cities.map((c) => ({
        location: [c.lat, c.lng],
        size: c.region === "NIGERIA" ? 0.09 : 0.06,
      })),
      arcs: arcs.map((a) => ({
        from: [a.startLat, a.startLng],
        to: [a.endLat, a.endLng],
      })),
    });

    const tick = () => {
      if (pointerDownRef.current === null) {
        phiRef.current += 0.0045;
      }
      globe.update({ phi: phiRef.current });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      globe.destroy();
    };
  }, [cities, arcs]);

  const activeCity = cities[spotlightIdx % Math.max(1, cities.length)];

  return (
    <div className="relative flex h-full w-full items-center justify-center">
      <canvas
        ref={canvasRef}
        onPointerDown={(e) => {
          pointerDownRef.current = e.clientX;
        }}
        onPointerMove={(e) => {
          if (pointerDownRef.current !== null) {
            const delta = e.clientX - pointerDownRef.current;
            pointerDownRef.current = e.clientX;
            phiRef.current += delta * 0.008;
          }
        }}
        onPointerUp={() => {
          pointerDownRef.current = null;
        }}
        onPointerLeave={() => {
          pointerDownRef.current = null;
        }}
        className="cursor-grab active:cursor-grabbing"
        style={{ width: 380, height: 380, maxWidth: "100%", aspectRatio: "1/1" }}
      />
      {activeCity && (
        <div className="pointer-events-none absolute left-3 top-3 max-w-[270px] rounded-2xl border border-cyan-400/50 bg-slate-950/80 p-2.5 shadow-[0_0_24px_rgba(34,211,238,0.25)] backdrop-blur-xl">
          <div className="flex items-center justify-between font-mono text-[9px]">
            <span className="font-bold text-cyan-300">
              CYBER LITE · {activeCity.name.toUpperCase()}
            </span>
            <span className="text-amber-300">
              {activeCity.temperatureC ?? 29}°C · {activeCity.solarWm2 ?? 420}W
            </span>
          </div>
          <p className="mt-1 text-[10px] leading-snug text-slate-200">
            {lang === "PIDGIN" ? activeCity.vibePidgin : activeCity.vibeEn}
          </p>
        </div>
      )}
      <div className="pointer-events-none absolute right-3 top-3 rounded-xl border border-amber-400/40 bg-slate-950/75 px-2.5 py-1 font-mono text-[9px] font-bold text-amber-200 backdrop-blur-xl">
        ✨ CYBER GLOBE · {cities.length} NODES · {arcs.length} ARCS
      </div>
    </div>
  );
}

export function GlobeStage({
  cities,
  arcs,
  flights,
  airspaceSource,
  lens,
  lang,
  activeCityId,
  touchedPoint,
  city,
  state,
  headlines,
  onTouchLocation,
  onSelectCity,
  onSelectFlight,
}: GlobeStageProps) {
  const [viewMode, setViewMode] = useState<"3D" | "MAP" | "LITE">("MAP");
  const [showFlights, setShowFlights] = useState(true);
  const [focusView, setFocusView] = useState<"NIGERIA" | "DIASPORA">("NIGERIA");
  const [aiAutopilot, setAiAutopilot] = useState(true);
  const [aiTickIdx, setAiTickIdx] = useState(0);
  const [flightStep, setFlightStep] = useState(0);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const globeRef = useRef<{
    pointOfView: (pov: { lat: number; lng: number; altitude: number }, ms?: number) => void;
    controls: () => { autoRotate: boolean; autoRotateSpeed: number; enableZoom: boolean };
  } | null>(null);
  const [dims, setDims] = useState({ width: 560, height: 420 });

  const earthTex = useMemo(() => createProceduralEarthTexture(), []);

  useEffect(() => {
    if (!aiAutopilot) return;
    const id = setInterval(() => setAiTickIdx((i) => i + 1), 5000);
    return () => clearInterval(id);
  }, [aiAutopilot]);

  // Real-time 1Hz aircraft position propagation along true compass heading & velocity
  useEffect(() => {
    if (!showFlights || flights.length === 0) return;
    const id = setInterval(() => setFlightStep((s) => (s + 1) % 300), 1000);
    return () => clearInterval(id);
  }, [showFlights, flights.length]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const obs = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const w = Math.max(280, Math.floor(entry.contentRect.width));
        const h = Math.max(340, Math.floor(entry.contentRect.height));
        setDims({ width: w, height: h });
      }
    });
    obs.observe(el);
    return () => obs.disconnect();
  }, []);

  const syncCamera = (view: "NIGERIA" | "DIASPORA", cityId?: string) => {
    if (!globeRef.current || viewMode !== "3D") return;
    const ctrl = globeRef.current.controls?.();
    if (ctrl) {
      ctrl.autoRotate = true;
      ctrl.autoRotateSpeed = 0.25;
      ctrl.enableZoom = true;
    }
    const targetCity = cityId ? cities.find((c) => c.id === cityId) : undefined;
    if (targetCity && view === "NIGERIA") {
      globeRef.current.pointOfView(
        { lat: targetCity.lat, lng: targetCity.lng, altitude: 1.08 },
        900
      );
      return;
    }
    if (view === "NIGERIA") {
      globeRef.current.pointOfView({ lat: 8.8, lng: 6.5, altitude: 1.12 }, 900);
    } else {
      globeRef.current.pointOfView({ lat: 24.0, lng: -22.0, altitude: 1.85 }, 900);
    }
  };

  useEffect(() => {
    syncCamera(focusView, activeCityId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusView, viewMode, activeCityId]);

  const filteredArcs = useMemo(() => {
    if (lens === "ALL") return arcs;
    return arcs.filter((a) => a.category === lens);
  }, [arcs, lens]);

  const flightPoints = useMemo(() => {
    if (!showFlights) return [];
    const dtHours = flightStep / 3600;
    return flights.map((f) => {
      const rad = ((f.heading || 90) * Math.PI) / 180;
      const distKm = (f.velocityKmh || 750) * dtHours;
      const dLat = (distKm * Math.cos(rad)) / 111.32;
      const dLng = (distKm * Math.sin(rad)) / (111.32 * Math.max(0.2, Math.cos((f.lat * Math.PI) / 180)));
      return {
        ...f,
        lat: f.lat + dLat,
        lng: f.lng + dLng,
        color: "#38bdf8",
        size: 0.48,
        altitude: 0.055,
      };
    });
  }, [flights, showFlights, flightStep]);

  const aiInsightCity = cities[aiTickIdx % Math.max(1, cities.length)];

  useEffect(() => {
    if (!aiAutopilot || !aiInsightCity || !globeRef.current || viewMode !== "3D") return;
    globeRef.current.pointOfView(
      {
        lat: aiInsightCity.lat,
        lng: aiInsightCity.lng,
        altitude: aiInsightCity.region === "NIGERIA" ? 1.05 : 1.55,
      },
      1400
    );
  }, [aiTickIdx, aiAutopilot, aiInsightCity, viewMode]);

  return (
    <div className="bento-card relative flex h-full min-h-[430px] flex-col overflow-hidden rounded-2xl p-3 sm:p-4">
      <div className="z-10 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-2 w-2 animate-ping rounded-full bg-emerald-400" />
            <span className="font-mono text-[11px] font-semibold tracking-widest text-emerald-400 uppercase">
              INTELLIGENT ORBITAL GLOBE & 3D MAP
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {viewMode === "MAP"
              ? "Touch any spot on the dark tactical map for live street & local news"
              : "Live AI satellite telemetry tracking Nigeria ↔ Diaspora corridors"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="flex rounded-lg border border-slate-700/80 bg-slate-900/90 p-0.5">
            <button
              type="button"
              onClick={() => setViewMode("3D")}
              className={`rounded-md px-2 py-0.5 font-mono text-[10px] transition ${
                viewMode === "3D"
                  ? "bg-cyan-500/25 text-cyan-200"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              3D GLOBE
            </button>
            <button
              type="button"
              onClick={() => setViewMode("MAP")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[10px] transition ${
                viewMode === "MAP"
                  ? "bg-amber-500/25 text-amber-200"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <MapIcon className="h-3 w-3" />
              TOUCH MAP
            </button>
            <button
              type="button"
              onClick={() => setViewMode("LITE")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 font-mono text-[10px] transition ${
                viewMode === "LITE"
                  ? "bg-emerald-500/25 text-emerald-200"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Zap className="h-3 w-3" />
              LITE
            </button>
          </div>

          {viewMode === "3D" && (
            <>
              <button
                type="button"
                onClick={() => setAiAutopilot((a) => !a)}
                className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] transition ${
                  aiAutopilot
                    ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                    : "border-slate-700/80 bg-slate-900/90 text-slate-400"
                }`}
                title="Toggle AI Orbital Camera Autopilot"
              >
                <Sparkles className="h-3 w-3" />
                {aiAutopilot ? "AI FLY" : "MANUAL"}
              </button>
              <button
                type="button"
                onClick={() =>
                  setFocusView((v) => (v === "NIGERIA" ? "DIASPORA" : "NIGERIA"))
                }
                className="rounded-lg border border-slate-700/80 bg-slate-900/90 px-2 py-1 font-mono text-[10px] text-cyan-300 transition hover:border-cyan-400/50"
              >
                {focusView === "NIGERIA" ? "NG" : "GLOBAL"}
              </button>
            </>
          )}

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

      <div
        ref={containerRef}
        className={`relative mt-1.5 flex-1 min-h-[340px] w-full rounded-xl bg-[#03060d] ${
          viewMode === "MAP" ? "overflow-visible" : "overflow-hidden"
        }`}
      >
        {viewMode !== "MAP" && <StarfieldBackdrop />}

        {/* Live AI Intelligence Callout HUD inside 3D Globe */}
        {viewMode === "3D" && aiInsightCity && (
          <div className="pointer-events-none absolute left-3 top-3 z-10 max-w-[290px] rounded-xl border border-cyan-400/45 bg-slate-950/90 p-2.5 shadow-2xl backdrop-blur-md">
            <div className="flex items-center justify-between gap-2 font-mono text-[9px]">
              <span className="inline-flex items-center gap-1 font-bold text-cyan-300">
                <Brain className="h-3 w-3 animate-pulse text-emerald-400" />
                AI ORBITAL SCAN: {aiInsightCity.name.toUpperCase()}
              </span>
              <span className="text-emerald-300 tabular-nums">
                {aiInsightCity.pulseScore}/100
              </span>
            </div>
            <div className="mt-1 flex flex-wrap gap-1.5 font-mono text-[8px] text-amber-300 tabular-nums">
              <span>{aiInsightCity.temperatureC ?? "--"}°C</span>
              <span>· {aiInsightCity.solarWm2 ?? "--"} W/m²</span>
              <span>· {aiInsightCity.windKmh ?? "--"} km/h</span>
              <span>· {flights.length} AIR</span>
            </div>
            <p className="mt-1 text-[10px] leading-snug text-slate-200">
              {lang === "PIDGIN" ? aiInsightCity.vibePidgin : aiInsightCity.vibeEn}
            </p>
          </div>
        )}

        {viewMode === "MAP" ? (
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
        ) : viewMode === "LITE" ? (
          <CobeLiteGlobe cities={cities} arcs={filteredArcs} lang={lang} />
        ) : (
          <Globe
            ref={globeRef as never}
            width={dims.width}
            height={dims.height}
            backgroundColor="rgba(0,0,0,0)"
            globeImageUrl={earthTex}
            showAtmosphere
            atmosphereColor="#0ea5e9"
            atmosphereAltitude={0.26}
            onGlobeReady={() => syncCamera(focusView, activeCityId)}
            arcsData={filteredArcs}
            arcStartLat="startLat"
            arcStartLng="startLng"
            arcEndLat="endLat"
            arcEndLng="endLng"
            arcColor="color"
            arcDashLength={0.42}
            arcDashGap={0.22}
            arcDashAnimateTime={1800}
            arcStroke={0.85}
            ringsData={cities}
            ringLat="lat"
            ringLng="lng"
            ringColor={(d: object) => {
              const c = d as CityTelemetry;
              return c.region === "NIGERIA"
                ? ["rgba(16,185,129,0.95)", "rgba(16,185,129,0)"]
                : ["rgba(139,92,246,0.85)", "rgba(139,92,246,0)"];
            }}
            ringMaxRadius={(d: object) =>
              (d as CityTelemetry).region === "NIGERIA" ? 3.8 : 2.5
            }
            ringPropagationSpeed={2.2}
            ringRepeatPeriod={1050}
            labelsData={cities}
            labelLat="lat"
            labelLng="lng"
            labelText={(d: object) => {
              const c = d as CityTelemetry;
              return c.temperatureC !== undefined
                ? `${c.name} (${Math.round(c.temperatureC)}°)`
                : c.name;
            }}
            labelSize={(d: object) =>
              (d as CityTelemetry).region === "NIGERIA" ? 1.2 : 0.88
            }
            labelDotRadius={(d: object) =>
              (d as CityTelemetry).region === "NIGERIA" ? 0.62 : 0.38
            }
            labelColor={(d: object) => (d as CityTelemetry).color}
            labelResolution={2}
            onLabelClick={(d: object) => {
              const c = d as CityTelemetry;
              onTouchLocation(c.lat, c.lng);
              onSelectCity(c);
            }}
            pointsData={flightPoints}
            pointLat="lat"
            pointLng="lng"
            pointColor="color"
            pointAltitude="altitude"
            pointRadius="size"
            pointLabel={(d: object) => {
              const f = d as FlightState;
              return `<div style="background:#090d16;border:1px solid #38bdf8;padding:6px 8px;border-radius:6px;font-family:monospace;font-size:11px;color:#e2e8f0">
                <b>✈ ${f.callsign}</b> (${f.originCountry})<br/>
                Alt: ${f.altitudeM}m · ${f.velocityKmh} km/h
              </div>`;
            }}
            onPointClick={(d: object) => onSelectFlight(d as FlightState)}
          />
        )}

        {viewMode !== "MAP" && (
          <div className="absolute bottom-2 left-2 right-2 z-10 flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/85 px-2.5 py-1.5 backdrop-blur-md">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[10px] text-slate-400">
              <Radio className="h-3 w-3 text-emerald-400" />
              NODES:
            </span>
            {cities.slice(0, 7).map((city) => (
              <button
                key={city.id}
                type="button"
                onClick={() => {
                  onTouchLocation(city.lat, city.lng);
                  onSelectCity(city);
                }}
                className="shrink-0 rounded-md border border-slate-800 bg-slate-900/90 px-2 py-0.5 font-mono text-[10px] text-slate-200 transition hover:border-emerald-400/60 hover:text-emerald-300"
              >
                {city.name}{" "}
                <span className="text-emerald-400">
                  {city.temperatureC !== undefined ? `${Math.round(city.temperatureC)}°` : ""}
                </span>
              </button>
            ))}
          </div>
          <span className="hidden shrink-0 items-center gap-1 font-mono text-[10px] text-cyan-400 sm:inline-flex">
            <Sparkles className="h-3 w-3" />
            {filteredArcs.length} ARCS
          </span>
        </div>
        )}
      </div>
    </div>
  );
}
