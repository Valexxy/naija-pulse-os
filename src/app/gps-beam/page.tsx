"use client";

import { CheckCircle2, Crosshair, Loader2, Radio } from "lucide-react";
import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

function GpsBeamSenderInner() {
  const params = useSearchParams();
  const room = (params?.get("room") ?? "").trim().toUpperCase();
  const [status, setStatus] = useState("Connecting WebRTC P2P & GPS...");
  const [fix, setFix] = useState<{ lat: number; lng: number; acc: number; speedKmh: number } | null>(null);
  const [sentCount, setSentCount] = useState(0);
  const [p2pConnected, setP2pConnected] = useState(false);
  const [error, setError] = useState("");
  const connRef = useRef<{ open: boolean; send: (d: unknown) => void } | null>(null);

  useEffect(() => {
    if (!room) {
      setError("Missing room code. Open PHONE BEAM on your laptop first.");
      return;
    }
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError("Geolocation is not supported on this browser.");
      return;
    }

    let cancelled = false;
    let peerInst: { destroy: () => void } | null = null;

    // 1. Connect PeerJS WebRTC DataChannel to Laptop
    import("peerjs")
      .then(({ default: Peer }) => {
        if (cancelled) return;
        const peer = new Peer();
        peerInst = peer;
        peer.on("open", () => {
          const conn = peer.connect(`naija-pulse-${room}`, { reliable: true });
          conn.on("open", () => {
            connRef.current = conn;
            setP2pConnected(true);
            setStatus("WebRTC P2P Connected — Streaming GPS!");
          });
          conn.on("data", (raw: unknown) => {
            const msg = raw as { cmd?: string };
            if (msg?.cmd === "VIBRATE") {
              navigator.vibrate?.([140, 60, 140]);
            }
          });
        });
      })
      .catch(() => {});

    // 2. Stream GPS + Battery + Speed continuously
    const watchId = navigator.geolocation.watchPosition(
      async (pos) => {
        const lat = pos.coords.latitude;
        const lng = pos.coords.longitude;
        const acc = Math.round(pos.coords.accuracy || 0);
        const speedKmh = pos.coords.speed ? Math.round(pos.coords.speed * 3.6) : 0;
        setFix({ lat, lng, acc, speedKmh });
        setStatus(`Beaming exact GPS (±${acc}m) to laptop...`);

        let batteryPct: number | null = null;
        let charging = false;
        try {
          const navBat = navigator as Navigator & {
            getBattery?: () => Promise<{ level: number; charging: boolean }>;
          };
          if (navBat.getBattery) {
            const b = await navBat.getBattery();
            batteryPct = Math.round(b.level * 100);
            charging = b.charging;
          }
        } catch {}

        if (connRef.current?.open) {
          connRef.current.send({
            lat,
            lng,
            accuracy: acc,
            speedKmh,
            heading: pos.coords.heading,
            altitudeM: pos.coords.altitude ? Math.round(pos.coords.altitude) : null,
            batteryPct,
            charging,
          });
          setSentCount((c) => c + 1);
        }

        try {
          const res = await fetch("/api/gps-beam", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ room, lat, lng, accuracy: acc }),
          });
          if (res.ok && !connRef.current?.open) setSentCount((c) => c + 1);
        } catch {}
      },
      (err) => {
        setError(
          err.code === 1
            ? "Location permission denied. Allow Location access in your phone browser."
            : "Waiting for GPS satellite fix..."
        );
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );

    return () => {
      cancelled = true;
      navigator.geolocation.clearWatch(watchId);
      try {
        peerInst?.destroy();
      } catch {}
    };
  }, [room]);

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 p-4 text-slate-100">
      <div className="w-full max-w-md rounded-2xl border border-emerald-500/40 bg-slate-900/90 p-6 shadow-2xl">
        <div className="flex items-center justify-between font-mono text-xs font-bold text-emerald-300">
          <span className="inline-flex items-center gap-2">
            <Radio className="h-4 w-4 animate-pulse" />
            WEBRTC GPS BEAM
          </span>
          <span className={`rounded px-2 py-0.5 text-[9px] ${p2pConnected ? "bg-emerald-500/20 text-emerald-300" : "bg-cyan-500/20 text-cyan-300"}`}>
            {p2pConnected ? "P2P LIVE" : "HTTP RELAY"}
          </span>
        </div>
        <div className="mt-2 font-mono text-[11px] text-slate-400">
          ROOM CODE: <span className="font-bold text-cyan-300">{room || "---"}</span>
        </div>

        <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4">
          {error ? (
            <p className="font-mono text-xs text-rose-400">{error}</p>
          ) : (
            <div className="space-y-2">
              <div className="flex items-center gap-2 font-mono text-xs text-emerald-300">
                {fix ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                )}
                <span>{status}</span>
              </div>
              {fix && (
                <div className="grid grid-cols-3 gap-2 pt-2 font-mono text-[11px]">
                  <div className="rounded-lg border border-slate-800 bg-slate-900 p-2">
                    <span className="block text-[9px] text-slate-400">LAT</span>
                    <span className="font-bold text-white">{fix.lat.toFixed(6)}</span>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900 p-2">
                    <span className="block text-[9px] text-slate-400">LNG</span>
                    <span className="font-bold text-white">{fix.lng.toFixed(6)}</span>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-slate-900 p-2">
                    <span className="block text-[9px] text-slate-400">PRECISION</span>
                    <span className="font-bold text-emerald-300">±{fix.acc}m</span>
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between pt-2 font-mono text-[10px] text-slate-400">
                <span className="inline-flex items-center gap-1">
                  <Crosshair className="h-3 w-3 text-cyan-400" />
                  Packets streamed: {sentCount}
                </span>
                <span>{fix?.speedKmh ?? 0} km/h</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

export default function GpsBeamPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-slate-950 font-mono text-xs text-slate-400">
          Initializing WebRTC GPS Beam...
        </div>
      }
    >
      <GpsBeamSenderInner />
    </Suspense>
  );
}
