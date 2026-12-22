"use client";

import { BatteryCharging, Check, Copy, Radio, Smartphone, Vibrate, Wifi, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface TelemetryPacket {
  lat: number;
  lng: number;
  accuracy: number;
  speedKmh?: number;
  heading?: number | null;
  altitudeM?: number | null;
  batteryPct?: number | null;
  charging?: boolean;
  transport?: "WEBRTC_P2P" | "HTTP_RELAY";
}

export function PhoneGpsBeamModal({
  open,
  onClose,
  onReceiveFix,
}: {
  open: boolean;
  onClose: () => void;
  onReceiveFix: (lat: number, lng: number, accuracy: number) => void;
}) {
  const [room] = useState(() => Math.random().toString(36).substring(2, 8).toUpperCase());
  const [beamUrl, setBeamUrl] = useState("");
  const [copied, setCopied] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<number>(0);
  const [p2pStatus, setP2pStatus] = useState<"WAITING" | "WEBRTC_LOCKED" | "HTTP_RELAY">("WAITING");
  const [liveTelemetry, setLiveTelemetry] = useState<TelemetryPacket | null>(null);
  const [beaconInfo, setBeaconInfo] = useState<string>("");
  const connRef = useRef<{ send: (d: unknown) => void } | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setBeamUrl(`${window.location.origin}/gps-beam?room=${room}`);
    }
  }, [room]);

  // 1. WebRTC PeerJS P2P Listener (direct phone -> laptop streaming)
  useEffect(() => {
    if (!open || typeof window === "undefined") return;
    let cancelled = false;
    let peerInstance: { destroy: () => void } | null = null;

    import("peerjs")
      .then(({ default: Peer }) => {
        if (cancelled) return;
        const peer = new Peer(`naija-pulse-${room}`);
        peerInstance = peer;
        peer.on("connection", (conn) => {
          connRef.current = conn;
          setP2pStatus("WEBRTC_LOCKED");
          conn.on("data", (raw: unknown) => {
            const pkt = raw as TelemetryPacket;
            if (typeof pkt?.lat === "number" && typeof pkt?.lng === "number") {
              setLiveTelemetry({ ...pkt, transport: "WEBRTC_P2P" });
              onReceiveFix(pkt.lat, pkt.lng, pkt.accuracy ?? 10);
            }
          });
          conn.on("close", () => {
            connRef.current = null;
          });
        });
      })
      .catch(() => {});

    return () => {
      cancelled = true;
      connRef.current = null;
      try {
        peerInstance?.destroy();
      } catch {}
    };
  }, [open, room, onReceiveFix]);

  // 2. HTTP Relay Fallback Polling
  useEffect(() => {
    if (!open) return;
    const id = setInterval(async () => {
      try {
        const res = await fetch(`/api/gps-beam?room=${room}`);
        if (!res.ok) return;
        const json = (await res.json()) as {
          fix?: { lat: number; lng: number; accuracy: number; updatedAt: number } | null;
        };
        if (json.fix && json.fix.updatedAt > lastUpdated) {
          setLastUpdated(json.fix.updatedAt);
          if (p2pStatus === "WAITING") setP2pStatus("HTTP_RELAY");
          setLiveTelemetry((prev) => ({
            ...prev,
            lat: json.fix!.lat,
            lng: json.fix!.lng,
            accuracy: json.fix!.accuracy,
            transport: p2pStatus === "WEBRTC_LOCKED" ? "WEBRTC_P2P" : "HTTP_RELAY",
          }));
          onReceiveFix(json.fix.lat, json.fix.lng, json.fix.accuracy);
        }
      } catch {}
    }, 2000);
    return () => clearInterval(id);
  }, [open, room, lastUpdated, onReceiveFix, p2pStatus]);

  const checkBeaconDb = async () => {
    setBeaconInfo("Scanning beaconDB & cell towers...");
    try {
      const tLat = liveTelemetry?.lat ?? 6.1667;
      const tLng = liveTelemetry?.lng ?? 6.7833;
      const res = await fetch(`/api/beacondb?lat=${tLat}&lng=${tLng}`);
      if (res.ok) {
        const d = (await res.json()) as { triangulationNote?: string; beaconLocation?: { lat: number; lng: number; accuracy: number } | null };
        setBeaconInfo(d.triangulationNote || "beaconDB scan complete.");
        if (!liveTelemetry && d.beaconLocation) {
          onReceiveFix(d.beaconLocation.lat, d.beaconLocation.lng, d.beaconLocation.accuracy);
        }
      }
    } catch {
      setBeaconInfo("beaconDB unavailable right now.");
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md">
      <div className="w-full max-w-md rounded-2xl border border-cyan-500/45 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-cyan-300">
            <Smartphone className="h-4 w-4" />
            WEBRTC P2P GPS + BEACONDB BRIDGE
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mt-2 text-xs text-slate-300">
          Scan with your phone to stream live <strong className="text-emerald-300">±5m hardware GPS, speed &amp; battery</strong> directly over WebRTC P2P (with HTTP fallback).
        </p>

        {beamUrl && (
          <div className="mt-3 flex flex-col items-center gap-2.5 rounded-xl border border-slate-800 bg-slate-950 p-3.5">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`https://api.qrserver.com/v1/create-qr-code/?size=150x150&data=${encodeURIComponent(beamUrl)}`}
              alt="Scan to beam phone GPS"
              width={150}
              height={150}
              className="rounded-lg bg-white p-1.5"
            />
            <div className="flex items-center gap-2 font-mono text-[10px]">
              <span className="text-slate-400">
                ROOM: <strong className="text-emerald-300">{room}</strong>
              </span>
              <span
                className={`rounded px-1.5 py-0.5 text-[9px] font-bold ${
                  p2pStatus === "WEBRTC_LOCKED"
                    ? "bg-emerald-500/20 text-emerald-300"
                    : p2pStatus === "HTTP_RELAY"
                      ? "bg-cyan-500/20 text-cyan-300"
                      : "bg-amber-500/20 text-amber-300"
                }`}
              >
                {p2pStatus}
              </span>
            </div>

            {liveTelemetry && (
              <div className="grid w-full grid-cols-3 gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-2 font-mono text-[9px]">
                <div>
                  <span className="text-slate-400">PRECISION</span>
                  <div className="font-bold text-emerald-300">±{liveTelemetry.accuracy}m</div>
                </div>
                <div>
                  <span className="text-slate-400">SPEED</span>
                  <div className="font-bold text-cyan-200">{liveTelemetry.speedKmh ?? 0} km/h</div>
                </div>
                <div>
                  <span className="text-slate-400">PHONE BAT</span>
                  <div className="inline-flex items-center gap-1 font-bold text-amber-200">
                    <BatteryCharging className="h-3 w-3" />
                    {liveTelemetry.batteryPct ?? "--"}%
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(beamUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-[10px] text-cyan-200 hover:border-cyan-400"
              >
                {copied ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                {copied ? "COPIED" : "COPY LINK"}
              </button>
              {connRef.current && (
                <>
                  <button
                    type="button"
                    onClick={() => connRef.current?.send({ cmd: "PING_NOW" })}
                    className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-[10px] text-emerald-200"
                  >
                    <Radio className="h-3 w-3" /> PING
                  </button>
                  <button
                    type="button"
                    onClick={() => connRef.current?.send({ cmd: "VIBRATE" })}
                    className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 font-mono text-[10px] text-amber-200"
                  >
                    <Vibrate className="h-3 w-3" /> BUZZ
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={checkBeaconDb}
                className="inline-flex items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/15 px-2.5 py-1 font-mono text-[10px] text-violet-200"
              >
                <Wifi className="h-3 w-3" /> BEACONDB SCAN
              </button>
            </div>
            {beaconInfo && <p className="text-center font-mono text-[9px] text-violet-200">{beaconInfo}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
