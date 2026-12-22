"use client";

import { useEffect, useRef, useState } from "react";
import { ChatMessage } from "@/lib/chat-store";
import { AgentEvent, AgentId, HeatmapCell, PulseSnapshot } from "@/lib/types";

interface SwarmStreamState {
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

export function useSwarmStream(initialSnapshot: PulseSnapshot, paused = false) {
  const pausedRef = useRef(paused);

  const [state, setState] = useState<SwarmStreamState>({
    snapshot: initialSnapshot,
    events: initialSnapshot.initialEvents,
    bufferedCount: 0,
    activeAgent: "INGEST-CORE",
    activeEdgeId: "e-ingest-gist",
    watchers: 1,
    sseConnected: false,
    heatmap: initialSnapshot.heatmap,
    eventCount: initialSnapshot.initialEvents.length,
    latestChat: null,
  });

  // Sync pausedRef in effect (not during render)
  useEffect(() => {
    pausedRef.current = paused;
  }, [paused]);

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
        const data = JSON.parse((e as MessageEvent).data) as {
          watchers?: number;
        };
        if (typeof data.watchers === "number") {
          setState((prev) => ({
            ...prev,
            watchers: Math.max(1, data.watchers ?? 1),
            sseConnected: true,
          }));
        }
      } catch {
        // ignore
      }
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
                      days[p.dayIndex % days.length] === cell.day &&
                      p.slot === cell.slot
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
      } catch {
        // ignore
      }
    });

    es.addEventListener("chat_message", (e) => {
      try {
        const chatMsg = JSON.parse((e as MessageEvent).data) as ChatMessage;
        setState((prev) => ({ ...prev, latestChat: chatMsg }));
      } catch {
        // ignore
      }
    });

    es.addEventListener("snapshot_refresh", (e) => {
      try {
        const nextSnap = JSON.parse((e as MessageEvent).data) as PulseSnapshot;
        setState((prev) => ({
          ...prev,
          snapshot: nextSnap,
        }));
      } catch {
        // ignore
      }
    });

    es.onerror = () => {
      setState((prev) => ({ ...prev, sseConnected: false }));
    };

    return () => {
      es.close();
    };
  }, []);

  return state;
}
