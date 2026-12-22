"use client";

import {
  AudioLines,
  Loader2,
  Mic,
  MicOff,
  Radar,
  Sparkles,
  Volume2,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { LocationIntelData } from "./LocalFirstIntelCard";

interface ScanResult {
  headline: string;
  vibeSummary: string;
  nearestSpots: Array<{ name: string; kind: string; distM: number }>;
  crowdAlertsCount: number;
  scannedAt: string;
}

export function AmbientSensoryRadar({
  intel,
  onPinCoords,
}: {
  intel: LocationIntelData | null;
  onPinCoords: (lat: number, lng: number, label: string) => void;
}) {
  const [micActive, setMicActive] = useState(false);
  const [micError, setMicError] = useState("");
  const [dbLevel, setDbLevel] = useState<number>(0);
  const [soundVibe, setSoundVibe] = useState<string>("Ear Off — Tap EAR ON to hear your area");

  const [scanning, setScanning] = useState(false);
  const [scanResult, setScanResult] = useState<ScanResult | null>(null);
  const [speaking, setSpeaking] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const rafRef = useRef<number>(0);

  const stopMic = () => {
    cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
    setMicActive(false);
    setDbLevel(0);
    setSoundVibe("Ear Off — Tap EAR ON to hear your area");
  };

  useEffect(() => {
    return () => stopMic();
  }, []);

  const toggleMic = async () => {
    if (micActive) {
      stopMic();
      return;
    }
    setMicError("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setMicError("Microphone API unavailable in this browser.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      audioCtxRef.current = ctx;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 64;
      source.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);

      setMicActive(true);

      const renderLoop = () => {
        analyser.getByteFrequencyData(data);
        let sum = 0;
        let bass = 0;
        for (let i = 0; i < data.length; i++) {
          sum += data[i];
          if (i < 6) bass += data[i];
        }
        const avg = sum / data.length;
        const bassAvg = bass / 6;
        const approxDb = Math.min(105, Math.max(18, Math.round(20 + (avg / 255) * 85)));
        setDbLevel(approxDb);

        if (approxDb < 34) {
          setSoundVibe("Chill & Quiet Zone — peaceful for focus or rest");
        } else if (approxDb < 58) {
          setSoundVibe("Normal Street / Room Buzz — light movement & voices");
        } else if (bassAvg > 135 && approxDb >= 72) {
          setSoundVibe("Heavy Bass / Party / Loud Turn-Up Energy!");
        } else if (approxDb >= 60) {
          setSoundVibe("Busy Market / Traffic / Generator Hum Detected");
        }

        const canvas = canvasRef.current;
        if (canvas) {
          const c = canvas.getContext("2d");
          if (c) {
            c.clearRect(0, 0, canvas.width, canvas.height);
            const barW = canvas.width / data.length - 1.5;
            for (let i = 0; i < data.length; i++) {
              const h = Math.max(3, (data[i] / 255) * (canvas.height - 4));
              c.fillStyle = approxDb > 70 ? "#f43f5e" : approxDb > 50 ? "#fbbf24" : "#34d399";
              c.fillRect(i * (barW + 1.5), canvas.height - h, barW, h);
            }
          }
        }
        rafRef.current = requestAnimationFrame(renderLoop);
      };
      renderLoop();
    } catch {
      setMicError("Allow microphone permission to hear your ambient area.");
    }
  };

  const runDeepAreaScan = async () => {
    if (!intel) return;
    setScanning(true);
    try {
      const [hierRes, crowdRes] = await Promise.allSettled([
        fetch(
          `/api/geo-hierarchy?lat=${intel.lat}&lng=${intel.lng}&state=${encodeURIComponent(
            intel.state || ""
          )}`
        ),
        fetch(`/api/crowd-pulse?state=${encodeURIComponent(intel.state || "")}`),
      ]);

      let spots: Array<{ name: string; kind: string; distM: number; lat?: number; lng?: number }> = [];
      if (hierRes.status === "fulfilled" && hierRes.value.ok) {
        const hj = (await hierRes.value.json()) as {
          areas?: Array<{ name: string; kind: string; distM: number; lat: number; lng: number }>;
        };
        spots = (hj.areas ?? []).slice(0, 6);
      }

      let crowdCount = 0;
      if (crowdRes.status === "fulfilled" && crowdRes.value.ok) {
        const cj = (await crowdRes.value.json()) as { alerts?: unknown[] };
        crowdCount = cj.alerts?.length ?? 0;
      }

      const areaName = intel.pinpoint || intel.town || intel.city;
      const weatherBit = intel.weatherAdvisory?.summary || `${intel.weather.temperatureC ?? "--"}°C`;
      const earBit = micActive ? `Ambient sound is ${dbLevel} dB (${soundVibe}).` : "";

      const summary = `Deep Scan locked on ${areaName} (${intel.lga ? `${intel.lga}, ` : ""}${intel.state}). Mapped ${spots.length} immediate streets & spots around you and ${crowdCount} live ground-truth reports. ${weatherBit} ${earBit}`;

      setScanResult({
        headline: `DEEP SCAN // ${areaName.toUpperCase()}`,
        vibeSummary: summary.trim(),
        nearestSpots: spots,
        crowdAlertsCount: crowdCount,
        scannedAt: new Date().toLocaleTimeString("en-NG", {
          timeZone: "Africa/Lagos",
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
      });
    } finally {
      setScanning(false);
    }
  };

  const speakBriefing = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !scanResult) return;
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(scanResult.vibeSummary);
    u.lang = "en-NG";
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(u);
  };

  return (
    <section className="bento-card rounded-2xl border-violet-500/30 p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold text-violet-300 uppercase">
            <Radar className="h-4 w-4 text-emerald-400" />
            DEVICE SENSORY RADAR // HEAR SOUNDS &amp; DEEP SCAN YOUR AREA
          </div>
          <p className="text-[11px] text-slate-400">
            Let your phone, tablet, or laptop hear ambient street vibes and deep-scan everything around your immediate pinpoint
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <button
            type="button"
            onClick={toggleMic}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-bold transition ${
              micActive
                ? "border-rose-400/60 bg-rose-500/20 text-rose-200"
                : "border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
            }`}
          >
            {micActive ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
            {micActive ? "EAR OFF" : "EAR ON (HEAR AREA)"}
          </button>

          <button
            type="button"
            disabled={!intel || scanning}
            onClick={runDeepAreaScan}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/50 bg-emerald-500/20 px-3 py-1.5 font-bold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50"
          >
            {scanning ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
            DEEP SCAN EVERYTHING
          </button>
        </div>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Live Ambient Soundscape Sensor */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 lg:col-span-5">
          <div className="flex items-center justify-between font-mono text-[10px]">
            <span className="inline-flex items-center gap-1 font-bold text-cyan-300">
              <AudioLines className="h-3.5 w-3.5" />
              AMBIENT SOUND SENSOR
            </span>
            <span className="font-bold text-emerald-300 tabular-nums">
              {micActive ? `${dbLevel} dB` : "STANDBY"}
            </span>
          </div>
          <canvas
            ref={canvasRef}
            width={320}
            height={44}
            className="mt-2 h-11 w-full rounded-lg border border-slate-800/80 bg-slate-900/70"
          />
          <p className="mt-1.5 font-mono text-[10px] text-slate-300">
            {micError ? <span className="text-rose-400">{micError}</span> : soundVibe}
          </p>
        </div>

        {/* Immediate Deep Scan Briefing */}
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 lg:col-span-7">
          {scanResult ? (
            <div className="space-y-2">
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="font-bold text-emerald-300">
                  {scanResult.headline} · {scanResult.scannedAt} WAT
                </span>
                <button
                  type="button"
                  onClick={speakBriefing}
                  className="inline-flex items-center gap-1 rounded bg-violet-500/20 px-2 py-0.5 text-[9px] font-bold text-violet-200 hover:bg-violet-500/35"
                >
                  <Volume2 className="h-3 w-3" />
                  {speaking ? "STOP VOICE" : "SPEAK BRIEFING"}
                </button>
              </div>
              <p className="text-xs leading-relaxed text-slate-200">{scanResult.vibeSummary}</p>
              {scanResult.nearestSpots.length > 0 && (
                <div className="flex flex-wrap gap-1 pt-1">
                  {scanResult.nearestSpots.map((sp) => (
                    <button
                      key={`${sp.name}-${sp.distM}`}
                      type="button"
                      onClick={() => {
                        const s = sp as { name: string; lat?: number; lng?: number };
                        if (s.lat && s.lng) onPinCoords(s.lat, s.lng, s.name);
                      }}
                      className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 font-mono text-[9px] text-cyan-200 hover:border-cyan-400"
                    >
                      {sp.name} ({sp.distM}m)
                    </button>
                  ))}
                </div>
              )}
            </div>
          ) : (
            <div className="flex h-full items-center justify-center p-3 text-center font-mono text-[11px] text-slate-400">
              Press <strong className="mx-1 text-emerald-300">DEEP SCAN EVERYTHING</strong> to fuse your immediate streets, crowd truth, weather, and ambient sound into one live area briefing.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
