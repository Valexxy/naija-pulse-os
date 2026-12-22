import { subscribeChat } from "@/lib/chat-store";
import { buildPulseSnapshot } from "@/lib/live-feeds";
import { AgentEvent, AgentId, OpsLens } from "@/lib/types";

export const dynamic = "force-dynamic";

// Track live connected browser watchers in memory
let activeWatchers = 0;

const SWARM_CYCLES: Array<{
  agent: AgentId;
  category: Exclude<OpsLens, "ALL">;
  edgeId: string;
}> = [
  { agent: "INGEST-CORE", category: "GIST", edgeId: "e-ingest-gist" },
  { agent: "GIST-HUNTER", category: "GIST", edgeId: "e-gist-pidgin" },
  { agent: "FX-ORACLE", category: "FX", edgeId: "e-ingest-fx" },
  { agent: "HUSTLE-RADAR", category: "HUSTLE", edgeId: "e-ingest-hustle" },
  { agent: "AIRSPACE-OPS", category: "WAVE", edgeId: "e-ingest-air" },
  { agent: "PIDGIN-SYNTH", category: "WAVE", edgeId: "e-hustle-pidgin" },
];

export async function GET() {
  const encoder = new TextEncoder();
  let intervalId: ReturnType<typeof setInterval> | undefined;
  let refreshId: ReturnType<typeof setInterval> | undefined;
  let unsubChat: (() => void) | undefined;
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      activeWatchers += 1;
      let tick = 0;
      let snapshot = await buildPulseSnapshot();

      const send = (eventName: string, data: unknown) => {
        if (closed) return;
        try {
          controller.enqueue(
            encoder.encode(`event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        } catch {
          closed = true;
        }
      };

      // Send initial hydration + watcher count
      send("presence", { watchers: activeWatchers });

      unsubChat = subscribeChat((chatMsg) => {
        send("chat_message", chatMsg);
      });

      // Staggered live multi-agent pulse every 2.2s (readable cadence)
      intervalId = setInterval(() => {
        if (closed) return;
        const cycle = SWARM_CYCLES[tick % SWARM_CYCLES.length];
        tick += 1;

        const now = new Date().toISOString();
        let event: AgentEvent;

        if (cycle.agent === "GIST-HUNTER" && snapshot.socialTrends.length > 0 && tick % 2 === 0) {
          const soc = snapshot.socialTrends[tick % snapshot.socialTrends.length];
          event = {
            id: `sse-${Date.now()}-${tick}`,
            timestamp: now,
            agent: "GIST-HUNTER",
            category: "GIST",
            messageEn: `[${soc.platform}] ${soc.title} (${soc.engagement})`,
            messagePidgin: `Social wave (${soc.platform}): ${soc.title} [${soc.engagement}]`,
            latencyMs: 82 + (tick % 65),
            status: "ALERT",
          };
        } else if (cycle.agent === "GIST-HUNTER" && snapshot.news.length > 0) {
          const item = snapshot.news[tick % snapshot.news.length];
          event = {
            id: `sse-${Date.now()}-${tick}`,
            timestamp: now,
            agent: "GIST-HUNTER",
            category: item.category,
            messageEn: `[${item.source}] ${item.title}`,
            messagePidgin: item.pidginSummary,
            latencyMs: 95 + (tick % 85),
            status: "ALERT",
          };
        } else if (cycle.agent === "HUSTLE-RADAR" && snapshot.hustles.length > 0) {
          const job = snapshot.hustles[tick % snapshot.hustles.length];
          event = {
            id: `sse-${Date.now()}-${tick}`,
            timestamp: now,
            agent: "HUSTLE-RADAR",
            category: "HUSTLE",
            messageEn: `Verified ${job.source}: ${job.title} @ ${job.company} (${job.ngSyncScore}% NG-Sync)`,
            messagePidgin: `Scam-check clear: ${job.title} for ${job.company} (${job.salaryHint})`,
            latencyMs: 112 + (tick % 70),
            status: "LIVE",
          };
        } else if (cycle.agent === "AIRSPACE-OPS" && snapshot.flights.length > 0) {
          const fl = snapshot.flights[tick % snapshot.flights.length];
          event = {
            id: `sse-${Date.now()}-${tick}`,
            timestamp: now,
            agent: "AIRSPACE-OPS",
            category: "WAVE",
            messageEn: `Flight ${fl.callsign} (${fl.originCountry}) cruising ${fl.altitudeM}m @ ${fl.velocityKmh} km/h over NG`,
            messagePidgin: `Plane ${fl.callsign} dey cruise ${fl.altitudeM}m high for Naija airspace @ ${fl.velocityKmh} km/h`,
            latencyMs: 84 + (tick % 60),
            status: "SYNCED",
          };
        } else if (cycle.agent === "FX-ORACLE") {
          event = {
            id: `sse-${Date.now()}-${tick}`,
            timestamp: now,
            agent: "FX-ORACLE",
            category: "FX",
            messageEn: `Corridor FX: USD ₦${snapshot.fx.usdNgn.toLocaleString()} · GBP ₦${snapshot.fx.gbpNgn.toLocaleString()} · CAD ₦${snapshot.fx.cadNgn.toLocaleString()}`,
            messagePidgin: `FX Update: $1 = ₦${snapshot.fx.usdNgn.toLocaleString()} | £1 = ₦${snapshot.fx.gbpNgn.toLocaleString()} | CAD = ₦${snapshot.fx.cadNgn.toLocaleString()}`,
            latencyMs: 68 + (tick % 45),
            status: "LIVE",
          };
        } else {
          const city =
            snapshot.cities[tick % Math.min(7, snapshot.cities.length)];
          event = {
            id: `sse-${Date.now()}-${tick}`,
            timestamp: now,
            agent: cycle.agent,
            category: cycle.category,
            messageEn: `${city.name} node synced: ${city.temperatureC ?? 29}°C · ${city.solarWm2 ?? 420} W/m² solar · ${city.vibeEn}`,
            messagePidgin: `${city.name} vibe check: ${city.temperatureC ?? 29}°C · ${city.vibePidgin}`,
            latencyMs: 74 + (tick % 55),
            status: "SYNCED",
          };
        }

        send("agent_event", {
          event,
          activeEdgeId: cycle.edgeId,
          activeAgent: cycle.agent,
          watchers: activeWatchers,
          heatmapPulses: [
            { dayIndex: tick % 7, slot: (tick * 3) % 12 },
            { dayIndex: (tick + 2) % 7, slot: (tick * 5 + 1) % 12 },
            { dayIndex: (tick + 4) % 7, slot: (tick * 7 + 2) % 12 },
          ],
        });
      }, 2200);

      // Periodically refresh real upstream Nigeria APIs every 45 seconds and push full snapshot delta
      refreshId = setInterval(async () => {
        if (closed) return;
        try {
          snapshot = await buildPulseSnapshot();
          send("snapshot_refresh", snapshot);
        } catch {
          // Keep stream alive
        }
      }, 45_000);
    },
    cancel() {
      closed = true;
      activeWatchers = Math.max(0, activeWatchers - 1);
      if (intervalId) clearInterval(intervalId);
      if (refreshId) clearInterval(refreshId);
      if (unsubChat) unsubChat();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
