"use client";

import * as echarts from "echarts";
import {
  forceCenter,
  forceCollide,
  forceLink,
  forceManyBody,
  forceSimulation,
  SimulationLinkDatum,
  SimulationNodeDatum,
} from "d3-force";
import { Activity, GitFork, Network, Radar } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CityTelemetry } from "@/lib/types";
import { ReaderTarget } from "./InAppReaderModal";

interface ForceNode extends SimulationNodeDatum {
  id: string;
  group: "hub" | "trend" | "source";
  color: string;
  r: number;
}

export function VisualSwarmLab({
  cities,
  ecoMode = false,
  onOpenReader,
}: {
  cities: CityTelemetry[];
  ecoMode?: boolean;
  onOpenReader?: (target: ReaderTarget) => void;
}) {
  const [tab, setTab] = useState<"radar" | "sankey" | "force">("radar");
  const radarRef = useRef<HTMLDivElement | null>(null);
  const sankeyRef = useRef<HTMLDivElement | null>(null);
  const forceCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // 1. Apache ECharts: City Radar
  useEffect(() => {
    if (tab !== "radar" || !radarRef.current) return;
    const chart = echarts.init(radarRef.current);
    const topCities = cities.slice(0, 4);

    chart.setOption({
      backgroundColor: "transparent",
      tooltip: { trigger: "item" },
      legend: {
        bottom: 0,
        textStyle: { color: "#94a3b8", fontSize: 10 },
      },
      radar: {
        radius: "62%",
        indicator: [
          { name: "Solar W/m²", max: 1000 },
          { name: "Temp °C", max: 45 },
          { name: "Wind km/h", max: 40 },
          { name: "Swarm Pulse", max: 100 },
          { name: "Grid Index", max: 100 },
        ],
        axisName: { color: "#67e8f9", fontSize: 10 },
        splitArea: { areaStyle: { color: ["rgba(15,23,42,0.5)", "rgba(2,6,23,0.7)"] } },
        splitLine: { lineStyle: { color: "rgba(56,189,248,0.18)" } },
      },
      series: [
        {
          type: "radar",
          data: topCities.map((c, idx) => ({
            name: c.name,
            value: [
              c.solarWm2 ?? 620,
              c.temperatureC ?? 31,
              c.windKmh ?? 14,
              72 + idx * 6,
              68 + ((c.solarWm2 ?? 500) % 28),
            ],
            areaStyle: { opacity: 0.16 },
          })),
        },
      ],
    });

    chart.on("click", (params: { name?: string }) => {
      const label = (params.name || "Nigeria").trim();
      onOpenReader?.({
        title: `${label} — Live Swarm Telemetry & Local News`,
        source: "Visual Swarm Lab",
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(label)}`,
      });
    });

    const onResize = () => chart.resize();
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      chart.dispose();
    };
  }, [tab, cities]);

  // 2. Apache ECharts: Trend Sankey Flow
  useEffect(() => {
    if (tab !== "sankey" || !sankeyRef.current) return;
    const chart = echarts.init(sankeyRef.current);

    chart.setOption({
      backgroundColor: "transparent",
      tooltip: { trigger: "item", triggerOn: "mousemove" },
      series: [
        {
          type: "sankey",
          emphasis: { focus: "adjacency" },
          nodeGap: 12,
          label: { color: "#e2e8f0", fontSize: 10 },
          lineStyle: { color: "gradient", curveness: 0.5, opacity: 0.45 },
          data: [
            { name: "Local Search Pulse" },
            { name: "Grassroots Thread" },
            { name: "X / Social Gist" },
            { name: "Lagos Node" },
            { name: "Onitsha Node" },
            { name: "Abuja Node" },
            { name: "Viral Content" },
            { name: "Market Demand" },
          ],
          links: [
            { source: "Local Search Pulse", target: "Lagos Node", value: 35 },
            { source: "Local Search Pulse", target: "Abuja Node", value: 22 },
            { source: "Grassroots Thread", target: "Lagos Node", value: 20 },
            { source: "Grassroots Thread", target: "Onitsha Node", value: 18 },
            { source: "X / Social Gist", target: "Onitsha Node", value: 26 },
            { source: "X / Social Gist", target: "Abuja Node", value: 19 },
            { source: "Lagos Node", target: "Viral Content", value: 32 },
            { source: "Lagos Node", target: "Market Demand", value: 23 },
            { source: "Onitsha Node", target: "Market Demand", value: 34 },
            { source: "Onitsha Node", target: "Viral Content", value: 10 },
            { source: "Abuja Node", target: "Viral Content", value: 24 },
            { source: "Abuja Node", target: "Market Demand", value: 17 },
          ],
        },
      ],
    });

    chart.on("click", (params: { name?: string }) => {
      const label = (params.name || "Nigeria").trim();
      onOpenReader?.({
        title: `${label} — Live Swarm Telemetry & Local News`,
        source: "Visual Swarm Lab",
        url: `https://en.wikipedia.org/wiki/${encodeURIComponent(label)}`,
      });
    });

    const onResize = () => chart.resize();
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("resize", onResize);
      chart.dispose();
    };
  }, [tab]);

  // 3. D3-Force Neural Trend Graph (ecoMode & visibility-aware)
  useEffect(() => {
    if (tab !== "force" || !forceCanvasRef.current) return;
    const canvas = forceCanvasRef.current;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const nodes: ForceNode[] = [
      { id: "NAIJA PULSE", group: "hub", color: "#34d399", r: 16 },
      { id: "Lagos", group: "hub", color: "#22d3ee", r: 12 },
      { id: "Onitsha", group: "hub", color: "#22d3ee", r: 12 },
      { id: "Abuja", group: "hub", color: "#22d3ee", r: 12 },
      { id: "Afrobeats", group: "trend", color: "#e879f9", r: 10 },
      { id: "Solar/NEPA", group: "trend", color: "#fbbf24", r: 10 },
      { id: "FX / Naira", group: "trend", color: "#fb7185", r: 10 },
      { id: "Search Pulse", group: "source", color: "#818cf8", r: 9 },
      { id: "Open-Meteo", group: "source", color: "#818cf8", r: 9 },
    ];

    const links: SimulationLinkDatum<ForceNode>[] = [
      { source: "NAIJA PULSE", target: "Lagos" },
      { source: "NAIJA PULSE", target: "Onitsha" },
      { source: "NAIJA PULSE", target: "Abuja" },
      { source: "Lagos", target: "Afrobeats" },
      { source: "Lagos", target: "FX / Naira" },
      { source: "Onitsha", target: "Solar/NEPA" },
      { source: "Onitsha", target: "FX / Naira" },
      { source: "Abuja", target: "Search Pulse" },
      { source: "Abuja", target: "Open-Meteo" },
      { source: "Search Pulse", target: "Afrobeats" },
      { source: "Open-Meteo", target: "Solar/NEPA" },
    ];

    const sim = forceSimulation(nodes)
      .force("link", forceLink<ForceNode, SimulationLinkDatum<ForceNode>>(links).id((d) => d.id).distance(68))
      .force("charge", forceManyBody().strength(-160))
      .force("center", forceCenter(canvas.width / 2, canvas.height / 2))
      .force("collide", forceCollide<ForceNode>((d) => d.r + 10));

    let raf = 0;
    let frame = 0;
    const draw = () => {
      if (typeof document !== "undefined" && document.hidden) {
        raf = requestAnimationFrame(draw);
        return;
      }
      frame++;
      if (ecoMode && frame % 3 !== 0) {
        raf = requestAnimationFrame(draw);
        return;
      }
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
      ctx.lineWidth = 1.2;
      for (const l of links) {
        const s = l.source as ForceNode;
        const t = l.target as ForceNode;
        if (s.x === undefined || s.y === undefined || t.x === undefined || t.y === undefined) continue;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(t.x, t.y);
        ctx.stroke();
      }
      for (const n of nodes) {
        if (n.x === undefined || n.y === undefined) continue;
        ctx.fillStyle = n.color;
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = "#f8fafc";
        ctx.font = "bold 10px monospace";
        ctx.textAlign = "center";
        ctx.fillText(n.id, n.x, n.y - n.r - 4);
      }
      if (sim.alpha() > 0.02) {
        raf = requestAnimationFrame(draw);
      }
    };
    sim.on("tick", () => {
      if (!raf) raf = requestAnimationFrame(draw);
    });
    draw();

    return () => {
      cancelAnimationFrame(raf);
      sim.stop();
    };
  }, [tab, ecoMode]);

  return (
    <section className="bento-card rounded-2xl border-cyan-500/30 p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold text-cyan-300 uppercase">
            <Activity className="h-4 w-4 text-emerald-400" />
            VISUAL SWARM LAB // ECHARTS RADAR, SANKEY &amp; D3-FORCE GRAPH
          </div>
          <p className="text-[11px] text-slate-400">
            Interactive open-source data visualizations powered by Apache ECharts &amp; D3-Force
          </p>
        </div>

        <div className="flex rounded-xl border border-slate-800 bg-slate-950 p-1 font-mono text-[10px]">
          <button
            type="button"
            onClick={() => setTab("radar")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
              tab === "radar" ? "bg-cyan-500/25 text-cyan-200" : "text-slate-400 hover:text-white"
            }`}
          >
            <Radar className="h-3 w-3" />
            CITY RADAR
          </button>
          <button
            type="button"
            onClick={() => setTab("sankey")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
              tab === "sankey" ? "bg-emerald-500/25 text-emerald-200" : "text-slate-400 hover:text-white"
            }`}
          >
            <GitFork className="h-3 w-3" />
            TREND SANKEY
          </button>
          <button
            type="button"
            onClick={() => setTab("force")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
              tab === "force" ? "bg-fuchsia-500/25 text-fuchsia-200" : "text-slate-400 hover:text-white"
            }`}
          >
            <Network className="h-3 w-3" />
            NEURAL GRAPH
          </button>
        </div>
      </div>

      <div className="mt-3 rounded-xl border border-slate-800 bg-slate-950/85 p-3">
        {tab === "radar" && <div ref={radarRef} className="h-[250px] w-full" />}
        {tab === "sankey" && <div ref={sankeyRef} className="h-[250px] w-full" />}
        {tab === "force" && (
          <div className="flex justify-center">
            <canvas ref={forceCanvasRef} width={640} height={250} className="h-[250px] w-full max-w-[640px]" />
          </div>
        )}
      </div>
    </section>
  );
}
