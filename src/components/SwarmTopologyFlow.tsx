"use client";

import {
  Background,
  Edge,
  Node,
  Position,
  ReactFlow,
} from "@xyflow/react";
import { useMemo, useState } from "react";
import { AgentId } from "@/lib/types";

interface SwarmTopologyFlowProps {
  activeAgent: AgentId;
  activeEdgeId: string;
  eventCount: number;
}

interface MeshNodeDef {
  id: string;
  label: string;
  role: string;
  x: number;
  y: number;
  accent: string;
  group: "INGEST" | "PROCESS" | "SYNTH";
  linkedAgent: AgentId;
}

const MESH_NODES: MeshNodeDef[] = [
  // Layer 1: Open-Source Ingestors
  {
    id: "OPEN-METEO",
    label: "OPEN-METEO",
    role: "Solar & AQI",
    x: 0,
    y: 0,
    accent: "#38bdf8",
    group: "INGEST",
    linkedAgent: "INGEST-CORE",
  },
  {
    id: "OPENSKY-FIR",
    label: "OPENSKY-FIR",
    role: "NG Airspace",
    x: 0,
    y: 66,
    accent: "#06b6d4",
    group: "INGEST",
    linkedAgent: "AIRSPACE-OPS",
  },
  {
    id: "BINANCE-WSS",
    label: "BINANCE-WSS",
    role: "Crypto + ER-API",
    x: 0,
    y: 132,
    accent: "#10b981",
    group: "INGEST",
    linkedAgent: "FX-ORACLE",
  },
  {
    id: "RSS-SOCIAL",
    label: "RSS-SOCIAL",
    role: "NG News + Social",
    x: 0,
    y: 198,
    accent: "#f59e0b",
    group: "INGEST",
    linkedAgent: "GIST-HUNTER",
  },
  {
    id: "OVERPASS-FUN",
    label: "OVERPASS-FUN",
    role: "Places+Pharma",
    x: 0,
    y: 264,
    accent: "#f59e0b",
    group: "INGEST",
    linkedAgent: "INGEST-CORE",
  },
  {
    id: "NIGERIA-LIVE",
    label: "NIGERIA-LIVE",
    role: "Grid+GDELT+NASA",
    x: 0,
    y: 330,
    accent: "#10b981",
    group: "INGEST",
    linkedAgent: "INGEST-CORE",
  },

  // Layer 2: Concurrent Processors
  {
    id: "GEO-NOMINATIM",
    label: "NOMINATIM",
    role: "OSM Street/LGA",
    x: 165,
    y: 0,
    accent: "#38bdf8",
    group: "PROCESS",
    linkedAgent: "INGEST-CORE",
  },
  {
    id: "AIRSPACE-OPS",
    label: "AIRSPACE-OPS",
    role: "Flight Radar",
    x: 165,
    y: 52,
    accent: "#06b6d4",
    group: "PROCESS",
    linkedAgent: "AIRSPACE-OPS",
  },
  {
    id: "FX-ORACLE",
    label: "FX-ORACLE",
    role: "NGN Spread",
    x: 165,
    y: 104,
    accent: "#10b981",
    group: "PROCESS",
    linkedAgent: "FX-ORACLE",
  },
  {
    id: "HUSTLE-RADAR",
    label: "SCAM-SHIELD",
    role: "RemoteOK Verify",
    x: 165,
    y: 156,
    accent: "#10b981",
    group: "PROCESS",
    linkedAgent: "HUSTLE-RADAR",
  },
  {
    id: "GIST-HUNTER",
    label: "GIST-HUNTER",
    role: "Trends + Wiki",
    x: 165,
    y: 208,
    accent: "#f59e0b",
    group: "PROCESS",
    linkedAgent: "GIST-HUNTER",
  },
  {
    id: "NOLLY-MEDIA",
    label: "NOLLY-MEDIA",
    role: "2026 Movies+FM",
    x: 165,
    y: 264,
    accent: "#8b5cf6",
    group: "PROCESS",
    linkedAgent: "GIST-HUNTER",
  },

  // Layer 3: Synthesis & Live Broadcast
  {
    id: "DEEP-RESEARCH",
    label: "DEEP-RESEARCH",
    role: "Categorizer",
    x: 335,
    y: 34,
    accent: "#8b5cf6",
    group: "SYNTH",
    linkedAgent: "GIST-HUNTER",
  },
  {
    id: "PIDGIN-SYNTH",
    label: "PIDGIN-SYNTH",
    role: "EN <-> Pidgin",
    x: 335,
    y: 104,
    accent: "#8b5cf6",
    group: "SYNTH",
    linkedAgent: "PIDGIN-SYNTH",
  },
  {
    id: "SSE-BROADCASTER",
    label: "SSE-BUS",
    role: "Live UI + Chat",
    x: 335,
    y: 174,
    accent: "#ec4899",
    group: "SYNTH",
    linkedAgent: "INGEST-CORE",
  },
  {
    id: "MEMORY-BRAIN",
    label: "MEMORY-BRAIN",
    role: "Watch+PWA Push",
    x: 335,
    y: 244,
    accent: "#06b6d4",
    group: "SYNTH",
    linkedAgent: "INGEST-CORE",
  },
];

const MESH_EDGES: Array<{
  id: string;
  source: string;
  target: string;
  color: string;
  agent: AgentId;
}> = [
  // Ingest -> Process
  { id: "m1-ingest-core", source: "OPEN-METEO", target: "GEO-NOMINATIM", color: "#38bdf8", agent: "INGEST-CORE" },
  { id: "m2-airspace-ops", source: "OPEN-METEO", target: "AIRSPACE-OPS", color: "#06b6d4", agent: "AIRSPACE-OPS" },
  { id: "m3-opensky-airspace", source: "OPENSKY-FIR", target: "AIRSPACE-OPS", color: "#06b6d4", agent: "AIRSPACE-OPS" },
  { id: "m4-opensky-geo", source: "OPENSKY-FIR", target: "GEO-NOMINATIM", color: "#38bdf8", agent: "INGEST-CORE" },
  { id: "m5-binance-fx", source: "BINANCE-WSS", target: "FX-ORACLE", color: "#10b981", agent: "FX-ORACLE" },
  { id: "m6-binance-hustle", source: "BINANCE-WSS", target: "HUSTLE-RADAR", color: "#10b981", agent: "HUSTLE-RADAR" },
  { id: "m7-rss-gist", source: "RSS-SOCIAL", target: "GIST-HUNTER", color: "#f59e0b", agent: "GIST-HUNTER" },
  { id: "m8-rss-hustle", source: "RSS-SOCIAL", target: "HUSTLE-RADAR", color: "#10b981", agent: "HUSTLE-RADAR" },
  { id: "m9-rss-fx", source: "RSS-SOCIAL", target: "FX-ORACLE", color: "#10b981", agent: "FX-ORACLE" },
  { id: "m10-overpass-geo", source: "OVERPASS-FUN", target: "GEO-NOMINATIM", color: "#f59e0b", agent: "INGEST-CORE" },
  { id: "m11-nigeria-deep", source: "NIGERIA-LIVE", target: "DEEP-RESEARCH", color: "#10b981", agent: "INGEST-CORE" },
  { id: "m12-rss-nolly", source: "RSS-SOCIAL", target: "NOLLY-MEDIA", color: "#8b5cf6", agent: "GIST-HUNTER" },
  { id: "m13-nolly-memory", source: "NOLLY-MEDIA", target: "MEMORY-BRAIN", color: "#06b6d4", agent: "INGEST-CORE" },

  // Process -> Synth
  { id: "m14-synth-geo", source: "GEO-NOMINATIM", target: "DEEP-RESEARCH", color: "#8b5cf6", agent: "INGEST-CORE" },
  { id: "m15-synth-view", source: "GEO-NOMINATIM", target: "SSE-BROADCASTER", color: "#ec4899", agent: "INGEST-CORE" },
  { id: "m16-airspace-pidgin", source: "AIRSPACE-OPS", target: "PIDGIN-SYNTH", color: "#06b6d4", agent: "AIRSPACE-OPS" },
  { id: "m17-airspace-broadcast", source: "AIRSPACE-OPS", target: "SSE-BROADCASTER", color: "#06b6d4", agent: "AIRSPACE-OPS" },
  { id: "m18-fx-pidgin", source: "FX-ORACLE", target: "PIDGIN-SYNTH", color: "#10b981", agent: "FX-ORACLE" },
  { id: "m19-fx-deep", source: "FX-ORACLE", target: "DEEP-RESEARCH", color: "#10b981", agent: "FX-ORACLE" },
  { id: "m20-hustle-pidgin", source: "HUSTLE-RADAR", target: "PIDGIN-SYNTH", color: "#10b981", agent: "HUSTLE-RADAR" },
  { id: "m21-hustle-broadcast", source: "HUSTLE-RADAR", target: "SSE-BROADCASTER", color: "#10b981", agent: "HUSTLE-RADAR" },
  { id: "m22-gist-deep", source: "GIST-HUNTER", target: "DEEP-RESEARCH", color: "#f59e0b", agent: "GIST-HUNTER" },
  { id: "m23-gist-pidgin", source: "GIST-HUNTER", target: "PIDGIN-SYNTH", color: "#f59e0b", agent: "GIST-HUNTER" },

  // Synth cross-links
  { id: "m24-deep-pidgin", source: "DEEP-RESEARCH", target: "PIDGIN-SYNTH", color: "#8b5cf6", agent: "PIDGIN-SYNTH" },
  { id: "m25-pidgin-broadcast", source: "PIDGIN-SYNTH", target: "SSE-BROADCASTER", color: "#ec4899", agent: "PIDGIN-SYNTH" },
];

export function SwarmTopologyFlow({
  activeAgent,
  activeEdgeId,
  eventCount,
}: SwarmTopologyFlowProps) {
  const [pinnedNode, setPinnedNode] = useState<string | null>(null);

  const nodes: Node[] = useMemo(
    () =>
      MESH_NODES.map((n) => {
        const isHot =
          n.id === pinnedNode ||
          n.linkedAgent === activeAgent ||
          n.id === "SSE-BROADCASTER";
        return {
          id: n.id,
          position: { x: n.x, y: n.y },
          sourcePosition: Position.Right,
          targetPosition: Position.Left,
          data: {
            label: (
              <div
                onClick={() =>
                  setPinnedNode((prev) => (prev === n.id ? null : n.id))
                }
                className="flex cursor-pointer flex-col rounded-lg px-2 py-1 text-left transition-all"
                style={{
                  background: isHot
                    ? "rgba(15, 23, 42, 0.98)"
                    : "rgba(7, 11, 20, 0.9)",
                  border: `1px solid ${
                    isHot ? n.accent : "rgba(148,163,184,0.22)"
                  }`,
                  boxShadow: isHot ? `0 0 14px -2px ${n.accent}` : "none",
                  minWidth: 102,
                }}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className="font-mono text-[8.5px] font-bold tracking-wider"
                    style={{ color: n.accent }}
                  >
                    {n.label}
                  </span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isHot ? "animate-ping" : "opacity-45"
                    }`}
                    style={{ backgroundColor: n.accent }}
                  />
                </div>
                <span className="font-mono text-[7.5px] text-slate-400">
                  {n.role}
                </span>
              </div>
            ),
          },
          style: {
            background: "transparent",
            border: "none",
            padding: 0,
            width: "auto",
          },
        };
      }),
    [activeAgent, pinnedNode]
  );

  const edges: Edge[] = useMemo(() => {
    return MESH_EDGES.map((e, idx) => {
      const hotByAgent = e.agent === activeAgent;
      const hotByPin =
        pinnedNode !== null &&
        (e.source === pinnedNode || e.target === pinnedNode);
      const hotByPulse = (eventCount + idx) % 5 === 0;
      const hot = hotByAgent || hotByPin || hotByPulse || e.id === activeEdgeId;

      return {
        id: e.id,
        source: e.source,
        target: e.target,
        animated: true,
        style: {
          stroke: hot ? e.color : "rgba(100,116,139,0.32)",
          strokeWidth: hot ? 2.1 : 1.0,
          opacity: hot ? 1 : 0.65,
        },
      };
    });
  }, [activeAgent, activeEdgeId, eventCount, pinnedNode]);

  return (
    <div className="bento-card flex h-[350px] flex-col rounded-2xl p-3.5">
      <div className="mb-2 flex items-center justify-between gap-2">
        <div>
          <span className="font-mono text-[11px] font-semibold tracking-wider text-cyan-300 uppercase">
            OPEN-SOURCE SWARM MESH (16 NODES)
          </span>
          <p className="text-[11px] text-slate-400">
            {pinnedNode
              ? `Pinned: ${pinnedNode} (click to unpin)`
              : "25 live connections · Click any node to trace"}
          </p>
        </div>
        <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-300 tabular-nums">
          {eventCount} PKTS
        </span>
      </div>

      <div className="relative flex-1 overflow-hidden rounded-xl border border-slate-800/80 bg-[#04070f]">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          fitView
          fitViewOptions={{ padding: 0.12 }}
          nodesDraggable={false}
          nodesConnectable={false}
          zoomOnScroll={false}
          panOnDrag={false}
          proOptions={{ hideAttribution: true }}
        >
          <Background color="rgba(56,189,248,0.1)" gap={16} size={1} />
        </ReactFlow>
      </div>
    </div>
  );
}
