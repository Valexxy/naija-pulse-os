"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { Compass, Activity, BatteryCharging, Volume2, Sun, Wifi } from "lucide-react";
import { useGeo } from "@/contexts";

function computeQiblaBearing(lat: number, lng: number): number {
  const toRad = (d: number) => (d * Math.PI) / 180;
  const toDeg = (r: number) => (r * 180) / Math.PI;
  const makkahLat = toRad(21.4225);
  const makkahLng = toRad(39.8262);
  const phi = toRad(lat);
  const dLambda = makkahLng - toRad(lng);
  const y = Math.sin(dLambda) * Math.cos(makkahLat);
  const x =
    Math.cos(phi) * Math.sin(makkahLat) -
    Math.sin(phi) * Math.cos(makkahLat) * Math.cos(dLambda);
  return (Math.round(toDeg(Math.atan2(y, x))) + 360) % 360;
}

function headingToCardinal(deg: number): string {
  const dirs = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return dirs[Math.round(deg / 45) % 8];
}

export function LiveDeviceSensorsPanel() {
  const { locationIntel } = useGeo();

  // 1. Live Battery & Drain/Charge Time
  const [battery, setBattery] = useState<{
    pct: number | null;
    charging: boolean;
    timeSec: number | null;
  }>({ pct: null, charging: false, timeSec: null });

  // 2. Live Compass & Tilt (DeviceOrientationEvent)
  const [orientation, setOrientation] = useState<{
    heading: number | null;
    tilt: number | null;
    needsPermission: boolean;
  }>({ heading: null, tilt: null, needsPermission: false });

  // 3. Live Motion / Road Bump Detector (DeviceMotionEvent)
  const [motionMag, setMotionMag] = useState<number>(0);

  // 4. Live Network Listener
  const [netLive, setNetLive] = useState<{
    online: boolean;
    type: string;
    downlink: string;
    rtt: string;
  }>({ online: true, type: "WIFI/4G", downlink: "Active", rtt: "--" });

  // 5. Optional Local Acoustic dB Meter (zero upload/recording)
  const [micActive, setMicActive] = useState(false);
  const [noiseDb, setNoiseDb] = useState<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);

  // 6. WakeLock & Emergency SOS Strobe
  const [wakeLocked, setWakeLocked] = useState(false);
  const [sosStrobe, setSosStrobe] = useState(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);

  const qiblaDeg = useMemo(() => {
    if (!locationIntel?.lat || !locationIntel?.lng) return 68; // ~Nigeria ENE average
    return computeQiblaBearing(locationIntel.lat, locationIntel.lng);
  }, [locationIntel?.lat, locationIntel?.lng]);

  // Live Battery listener
  useEffect(() => {
    const nav = navigator as unknown as {
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        chargingTime: number;
        dischargingTime: number;
        addEventListener: (ev: string, fn: () => void) => void;
        removeEventListener: (ev: string, fn: () => void) => void;
      }>;
    };
    let batObj: Awaited<ReturnType<NonNullable<typeof nav.getBattery>>> | null = null;
    const sync = () => {
      if (!batObj) return;
      const rawTime = batObj.charging ? batObj.chargingTime : batObj.dischargingTime;
      setBattery({
        pct: Math.round(batObj.level * 100),
        charging: batObj.charging,
        timeSec: Number.isFinite(rawTime) && rawTime > 0 ? rawTime : null,
      });
    };
    nav.getBattery?.()
      .then((b) => {
        batObj = b;
        sync();
        b.addEventListener("levelchange", sync);
        b.addEventListener("chargingchange", sync);
        b.addEventListener("dischargingtimechange", sync);
        b.addEventListener("chargingtimechange", sync);
      })
      .catch(() => {});
    return () => {
      if (batObj) {
        batObj.removeEventListener("levelchange", sync);
        batObj.removeEventListener("chargingchange", sync);
        batObj.removeEventListener("dischargingtimechange", sync);
        batObj.removeEventListener("chargingtimechange", sync);
      }
    };
  }, []);

  // Live Network listener
  useEffect(() => {
    const nav = navigator as unknown as {
      connection?: {
        effectiveType?: string;
        downlink?: number;
        rtt?: number;
        addEventListener?: (ev: string, fn: () => void) => void;
        removeEventListener?: (ev: string, fn: () => void) => void;
      };
    };
    const updateNet = () => {
      setNetLive({
        online: navigator.onLine,
        type: nav.connection?.effectiveType?.toUpperCase() || "4G/WIFI",
        downlink: nav.connection?.downlink ? `${nav.connection.downlink} Mbps` : "Live",
        rtt: nav.connection?.rtt !== undefined ? `${nav.connection.rtt} ms` : "--",
      });
    };
    updateNet();
    window.addEventListener("online", updateNet);
    window.addEventListener("offline", updateNet);
    nav.connection?.addEventListener?.("change", updateNet);
    return () => {
      window.removeEventListener("online", updateNet);
      window.removeEventListener("offline", updateNet);
      nav.connection?.removeEventListener?.("change", updateNet);
    };
  }, []);

  // Live Orientation & Motion listeners
  useEffect(() => {
    const devOri = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<"granted" | "denied">;
    };
    if (typeof devOri?.requestPermission === "function") {
      setOrientation((p) => ({ ...p, needsPermission: true }));
    }

    const onOrient = (e: DeviceOrientationEvent) => {
      const webkitHeading = (e as unknown as { webkitCompassHeading?: number }).webkitCompassHeading;
      const alpha = typeof webkitHeading === "number" ? webkitHeading : e.alpha !== null ? (360 - e.alpha) % 360 : null;
      setOrientation((p) => ({
        ...p,
        heading: alpha !== null ? Math.round(alpha) : p.heading,
        tilt: e.beta !== null ? Math.round(e.beta) : p.tilt,
        needsPermission: false,
      }));
    };

    const onMotion = (e: DeviceMotionEvent) => {
      const a = e.acceleration || e.accelerationIncludingGravity;
      if (!a) return;
      const mag = Math.sqrt((a.x || 0) ** 2 + (a.y || 0) ** 2 + (a.z || 0) ** 2);
      setMotionMag(Math.round(mag * 10) / 10);
    };

    window.addEventListener("deviceorientation", onOrient);
    window.addEventListener("devicemotion", onMotion);
    return () => {
      window.removeEventListener("deviceorientation", onOrient);
      window.removeEventListener("devicemotion", onMotion);
    };
  }, []);

  const enableIosSensors = async () => {
    try {
      const devOri = DeviceOrientationEvent as unknown as {
        requestPermission?: () => Promise<"granted" | "denied">;
      };
      if (typeof devOri?.requestPermission === "function") {
        await devOri.requestPermission();
      }
      const devMot = DeviceMotionEvent as unknown as {
        requestPermission?: () => Promise<"granted" | "denied">;
      };
      if (typeof devMot?.requestPermission === "function") {
        await devMot.requestPermission();
      }
      setOrientation((p) => ({ ...p, needsPermission: false }));
    } catch {}
  };

  // Optional 100% Local Acoustic Noise Meter
  const toggleMicMeter = async () => {
    if (micActive) {
      micStreamRef.current?.getTracks().forEach((t) => t.stop());
      void audioCtxRef.current?.close();
      micStreamRef.current = null;
      audioCtxRef.current = null;
      setMicActive(false);
      setNoiseDb(null);
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      micStreamRef.current = stream;
      const ctx = new AudioContext();
      audioCtxRef.current = ctx;
      const src = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      src.connect(analyser);
      const data = new Uint8Array(analyser.frequencyBinCount);
      setMicActive(true);
      const sample = () => {
        if (!audioCtxRef.current) return;
        analyser.getByteTimeDomainData(data);
        let sum = 0;
        for (let i = 0; i < data.length; i++) {
          const v = (data[i] - 128) / 128;
          sum += v * v;
        }
        const rms = Math.sqrt(sum / data.length);
        const db = Math.max(28, Math.min(105, Math.round(92 + 20 * Math.log10(rms || 0.001))));
        setNoiseDb(db);
        requestAnimationFrame(sample);
      };
      sample();
    } catch {}
  };

  const toggleWakeLock = async () => {
    if (wakeLocked && wakeLockRef.current) {
      await wakeLockRef.current.release();
      wakeLockRef.current = null;
      setWakeLocked(false);
      return;
    }
    try {
      const nav = navigator as unknown as {
        wakeLock?: { request: (type: "screen") => Promise<{ release: () => Promise<void> }> };
      };
      if (nav.wakeLock) {
        wakeLockRef.current = await nav.wakeLock.request("screen");
        setWakeLocked(true);
      }
    } catch {}
  };

  const formatTime = (sec: number | null) => {
    if (!sec) return null;
    const h = Math.floor(sec / 3600);
    const m = Math.round((sec % 3600) / 60);
    return h > 0 ? `${h}h ${m}m` : `${m}m`;
  };

  const roadLabel =
    motionMag > 14
      ? "Bumpy / Rough Road"
      : motionMag > 10.6
      ? "Moving / Walking"
      : "Steady / Stationary";

  return (
    <div
      className={`mt-3 rounded-xl border p-3 space-y-2.5 transition ${
        sosStrobe
          ? "animate-pulse border-rose-400 bg-rose-950/60"
          : "border-emerald-500/30 bg-slate-950/85"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[10px]">
        <span className="font-bold uppercase text-emerald-300 flex items-center gap-1.5">
          <Activity className="h-3.5 w-3.5 text-cyan-400" />
          LIVE HAND-HELD DEVICE SENSORS · REAL-TIME
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          {orientation.needsPermission && (
            <button
              type="button"
              onClick={() => void enableIosSensors()}
              className="rounded-md border border-amber-400/50 bg-amber-500/20 px-2 py-0.5 text-[8px] font-bold text-amber-200"
            >
              ENABLE COMPASS
            </button>
          )}
          <button
            type="button"
            onClick={() => void toggleMicMeter()}
            className={`rounded-md border px-2 py-0.5 text-[8px] font-bold ${
              micActive
                ? "border-emerald-400 bg-emerald-500/25 text-emerald-100"
                : "border-white/15 bg-white/5 text-slate-300 hover:text-white"
            }`}
          >
            <Volume2 className="mr-1 inline h-2.5 w-2.5" />
            {micActive ? "STOP dB METER" : "NOISE dB METER"}
          </button>
          <button
            type="button"
            onClick={() => void toggleWakeLock()}
            className={`rounded-md border px-2 py-0.5 text-[8px] font-bold ${
              wakeLocked
                ? "border-cyan-400 bg-cyan-500/25 text-cyan-100"
                : "border-white/15 bg-white/5 text-slate-300 hover:text-white"
            }`}
          >
            <Sun className="mr-1 inline h-2.5 w-2.5" />
            {wakeLocked ? "SCREEN LOCKED ON" : "KEEP SCREEN AWAKE"}
          </button>
          <button
            type="button"
            onClick={() => setSosStrobe((s) => !s)}
            className={`rounded-md border px-2 py-0.5 text-[8px] font-bold ${
              sosStrobe
                ? "border-rose-400 bg-rose-500 text-white"
                : "border-rose-500/40 bg-rose-500/15 text-rose-200 hover:bg-rose-500/25"
            }`}
          >
            {sosStrobe ? "STOP SOS BEACON" : "🔦 SOS BEACON"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 font-mono text-[9px] sm:grid-cols-4">
        {/* Battery + NEPA Survival */}
        <div className="rounded-lg border border-white/10 bg-slate-900/85 p-2">
          <div className="flex items-center gap-1 text-[8px] text-slate-400">
            <BatteryCharging className="h-3 w-3 text-emerald-400" /> POWER &amp; NEPA SURVIVAL
          </div>
          <div className="mt-1 font-bold text-white">
            {battery.pct !== null ? `${battery.pct}% ${battery.charging ? "⚡ Charging" : "On Battery"}` : "Desktop / AC"}
          </div>
          <div className="text-[8px] text-emerald-300">
            {formatTime(battery.timeSec)
              ? `${battery.charging ? "Full in" : "Est. left"}: ${formatTime(battery.timeSec)}`
              : battery.pct !== null && battery.pct <= 25 && !battery.charging
              ? "Low Power: Enable Data Saver"
              : "Power Telemetry Live"}
          </div>
        </div>

        {/* Live Compass & Qibla */}
        <div className="rounded-lg border border-white/10 bg-slate-900/85 p-2">
          <div className="flex items-center gap-1 text-[8px] text-slate-400">
            <Compass className="h-3 w-3 text-amber-400" /> COMPASS &amp; QIBLA ({qiblaDeg}°)
          </div>
          <div className="mt-1 font-bold text-amber-200">
            {orientation.heading !== null
              ? `${orientation.heading}° ${headingToCardinal(orientation.heading)}`
              : `Qibla: ${qiblaDeg}° ENE`}
          </div>
          <div className="text-[8px] text-slate-400">
            {orientation.tilt !== null ? `Tilt ${orientation.tilt}°` : "Move device to stream"}
          </div>
        </div>

        {/* Road Bump / Motion */}
        <div className="rounded-lg border border-white/10 bg-slate-900/85 p-2">
          <div className="flex items-center gap-1 text-[8px] text-slate-400">
            <Activity className="h-3 w-3 text-cyan-400" /> MOTION / ROAD BUMP
          </div>
          <div className="mt-1 font-bold text-cyan-200">{motionMag} m/s²</div>
          <div className="text-[8px] text-slate-400">{roadLabel}</div>
        </div>

        {/* Live Signal / Noise */}
        <div className="rounded-lg border border-white/10 bg-slate-900/85 p-2">
          <div className="flex items-center gap-1 text-[8px] text-slate-400">
            <Wifi className="h-3 w-3 text-violet-400" />{" "}
            {micActive ? "AMBIENT NOISE (LOCAL)" : "LIVE SIGNAL & DATA"}
          </div>
          <div className="mt-1 font-bold text-violet-200">
            {micActive && noiseDb !== null
              ? `${noiseDb} dB`
              : `${netLive.online ? netLive.type : "OFFLINE"} · ${netLive.downlink}`}
          </div>
          <div className="text-[8px] text-slate-400">
            {micActive && noiseDb !== null
              ? noiseDb >= 78
                ? "Loud Traffic / Gen"
                : noiseDb >= 55
                ? "Moderate Street"
                : "Quiet Environment"
              : netLive.rtt !== "--"
              ? `Latency ${netLive.rtt}`
              : "Auto-adapting bandwidth"}
          </div>
        </div>
      </div>
    </div>
  );
}
