"use client";

import { createContext, useContext, useEffect, useRef, useState, ReactNode } from "react";
import { PulseSnapshot, AgentEvent, AgentId, HeatmapCell } from "@/lib/types";
import { ChatMessage } from "@/lib/chat-store";

interface SwarmContextType {
  snapshot: PulseSnapshot | null;
  events: AgentEvent[];
  bufferedCount: number;
  activeAgent: AgentId;
  activeEdgeId: string;
  watchers: number;
  sseConnected: boolean;
  heatmap: HeatmapCell[];
  eventCount: number;
  latestChat: ChatMessage | null;
  paused: boolean;
  setPaused: (paused: boolean | ((prev: boolean) => boolean)) => void;
  logSearch: string;
  setLogSearch: (search: string | ((prev: string) => string)) => void;
  showAllLogs: boolean;
  setShowAllLogs: (show: boolean | ((prev: boolean) => boolean)) => void;
  lens: "ALL" | "GIST" | "FX" | "HUSTLE" | "WAVE";
  setLens: (lens: "ALL" | "GIST" | "FX" | "HUSTLE" | "WAVE" | ((prev: "ALL" | "GIST" | "FX" | "HUSTLE" | "WAVE") => "ALL" | "GIST" | "FX" | "HUSTLE" | "WAVE")) => void;
}

const SwarmContext = createContext<SwarmContextType | undefined>(undefined);

export function SwarmProvider({
  children,
  initialSnapshot,
}: {
  children: ReactNode;
  initialSnapshot?: PulseSnapshot;
}) {
  const [paused, setPaused] = useState(false);
  const [logSearch, setLogSearch] = useState("");
  const [showAllLogs, setShowAllLogs] = useState(false);
  const [lens, setLens] = useState<"ALL" | "GIST" | "FX" | "HUSTLE" | "WAVE">("ALL");

  const pausedRef = useRef(paused);
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

  interface SwarmState {
    snapshot: PulseSnapshot | null;
    events: AgentEvent[];
    bufferedCount: number;
    activeAgent: AgentId;
    activeEdgeId: string;
    watchers: number;
    sseConnected: boolean;
    heatmap: HeatmapCell[];
    eventCount: number;
    latestChat: ChatMessage | null;
  }

  const [state, setState] = useState<SwarmState>({
    snapshot: initialSnapshot ?? null,
    events: initialSnapshot?.initialEvents ?? [],
    bufferedCount: 0,
    activeAgent: "INGEST-CORE",
    activeEdgeId: "e-ingest-gist",
    watchers: 1,
    sseConnected: false,
    heatmap: initialSnapshot?.heatmap ?? [],
    eventCount: initialSnapshot?.initialEvents?.length ?? 0,
    latestChat: null,
  });

  useEffect(() => {
    if (!paused) {
      setState((prev) => ({ ...prev, bufferedCount: 0 }));
    }
  }, [paused]);

  useEffect(() => {
    const es = new EventSource("/api/swarm/stream");

    es.onopen = () => {
      setState((prev) => ({ ...prev, sseConnected: true }));
    };

    es.addEventListener("presence", (e) => {
      try {
        const data = JSON.parse((e as MessageEvent).data) as { watchers?: number };
        if (typeof data.watchers === "number") {
          setState((prev) => ({
            ...prev,
            watchers: Math.max(1, data.watchers ?? 1),
            sseConnected: true,
          }));
        }
      } catch {}
    });

    es.addEventListener("agent_event", (e) => {
      try {
        const data = JSON.parse((e as MessageEvent).data) as {
          event: AgentEvent;
          activeEdgeId: string;
          activeAgent: AgentId;
          watchers?: number;
          heatmapPulses?: Array<{ dayIndex: number; slot: number }>;
        };

        setState((prev) => {
          const days = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
          const pulses = data.heatmapPulses ?? [];
          const nextHeatmap =
            pulses.length > 0
              ? prev.heatmap.map((cell) => {
                  const hit = pulses.some(
                    (p) =>
                      days[p.dayIndex % days.length] === cell.day && p.slot === cell.slot
                  );
                  return hit
                    ? { ...cell, intensity: (cell.intensity + 1) % 5 }
                    : cell;
                })
              : prev.heatmap;

          if (pausedRef.current) {
            return {
              ...prev,
              bufferedCount: prev.bufferedCount + 1,
              activeAgent: data.activeAgent,
              activeEdgeId: data.activeEdgeId,
              watchers: data.watchers ?? prev.watchers,
              sseConnected: true,
              heatmap: nextHeatmap,
              eventCount: prev.eventCount + 1,
            };
          }

          return {
            ...prev,
            events: [data.event, ...prev.events].slice(0, 80),
            activeAgent: data.activeAgent,
            activeEdgeId: data.activeEdgeId,
            watchers: data.watchers ?? prev.watchers,
            sseConnected: true,
            heatmap: nextHeatmap,
            eventCount: prev.eventCount + 1,
          };
        });
      } catch {}
    });

    es.addEventListener("chat_message", (e) => {
      try {
        const chatMsg = JSON.parse((e as MessageEvent).data) as ChatMessage;
        setState((prev) => ({ ...prev, latestChat: chatMsg }));
      } catch {}
    });

    es.addEventListener("snapshot_refresh", (e) => {
      try {
        const nextSnap = JSON.parse((e as MessageEvent).data) as PulseSnapshot;
        setState((prev) => ({
          ...prev,
          snapshot: nextSnap,
        }));
      } catch {}
    });

    es.onerror = () => {
      setState((prev) => ({ ...prev, sseConnected: false }));
    };

    return () => {
      es.close();
    };
  }, []);

  return (
    <SwarmContext.Provider
      value={{
        ...state,
        paused,
        setPaused,
        logSearch,
        setLogSearch,
        showAllLogs,
        setShowAllLogs,
        lens,
        setLens,
      }}
    >
      {children}
    </SwarmContext.Provider>
  );
}

export function useSwarm() {
  const ctx = useContext(SwarmContext);
  if (!ctx) throw new Error("useSwarm must be used within SwarmProvider");
  return ctx;
}