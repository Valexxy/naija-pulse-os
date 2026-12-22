"use client";

import {
  AlertTriangle,
  Bot,
  Coins,
  Flag,
  Flame,
  Fuel,
  Loader2,
  MapPin,
  Navigation,
  RefreshCw,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  ThumbsUp,
  TrafficCone,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { recordBrainMemory } from "@/lib/memory-brain";
import { LocationIntelData } from "./LocalFirstIntelCard";

interface CrowdAlert {
  id: string;
  kind: "TRAFFIC" | "FUEL" | "POWER_ON" | "POWER_OFF" | "CLEAR" | "FLOOD";
  message: string;
  town: string;
  lga: string;
  state: string;
  lat: number;
  lng: number;
  reporterHandle?: string;
  trustScore?: number;
  verificationTags?: string[];
  confirmCount?: number;
  flagCount?: number;
  ts: number;
}

interface MarketPriceEntry {
  id: string;
  item: string;
  priceNgn: number;
  unit: string;
  town: string;
  state: string;
  ts: number;
}

function minsAgo(ts: number): string {
  const m = Math.max(1, Math.floor((Date.now() - ts) / 60_000));
  return m < 60 ? `${m}m ago` : `${Math.floor(m / 60)}h ago`;
}

function runOnDeviceCopilot(mode: "pidgin" | "scam" | "summarize", input: string): string {
  const text = input.trim();
  if (!text) return "Paste or type any Nigerian street gist, job offer, or news snippet above.";

  if (mode === "scam") {
    const redFlags: string[] = [];
    if (/pay|fee|registration|training fee|deposit|activate|bvn|pin|otp/i.test(text)) {
      redFlags.push("Asks for upfront fee, deposit, BVN, or OTP");
    }
    if (/telegram|whatsapp only|dm me|inbox/i.test(text)) {
      redFlags.push("Off-platform recruiting via Telegram/WhatsApp DM only");
    }
    if (/guaranteed|daily|50k daily|100k|double your|urgent hiring|no experience/i.test(text)) {
      redFlags.push("Unrealistic guaranteed daily payout / urgency pressure");
    }
    if (/gmail\.com|yahoo\.com/i.test(text)) {
      redFlags.push("Uses free personal email instead of verified company domain");
    }
    if (redFlags.length === 0) {
      return "LOW RISK (0 red flags detected). Still verify the company domain and never pay upfront for any job or remote gig.";
    }
    return `HIGH SCAM RISK (${redFlags.length} red flags):\n• ${redFlags.join("\n• ")}`;
  }

  if (mode === "pidgin") {
    const dictionary: Array<[RegExp, string]> = [
      [/\bhow far\b/gi, "how are you"],
      [/\bno wahala\b/gi, "no problem"],
      [/\bwahala\b/gi, "trouble / issue"],
      [/\babeg\b/gi, "please"],
      [/\bwey\b/gi, "that / which"],
      [/\bmake we\b/gi, "let us"],
      [/\bgo slow\b/gi, "traffic jam"],
      [/\bnepa\b/gi, "electricity grid"],
      [/\bchilling\b|\bdey\b/gi, "is / around"],
      [/\bsabi\b/gi, "know / understand"],
      [/\bsharpaly\b|\bsharp sharp\b/gi, "immediately / quickly"],
      [/\bgist\b/gi, "news / update"],
      [/\bpikin\b/gi, "child"],
      [/\bchop\b/gi, "eat / spend"],
    ];
    let out = text;
    let hits = 0;
    for (const [re, rep] of dictionary) {
      if (re.test(out)) {
        hits++;
        out = out.replace(re, rep);
      }
    }
    return hits > 0
      ? `English Translation: ${out}`
      : `Pidgin Remix: "${text}" — No wahala, we dey monitor am sharpaly!`;
  }

  // Summarize mode
  const sentences = text
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const bullets = sentences.slice(0, 3).map((s) => `• ${s}`);
  return `Key Takeaways (${sentences.length} sentences scanned):\n${bullets.join("\n")}`;
}

export function IntelligentSwarmPanel({
  intel,
  onPinCoords,
}: {
  intel: LocationIntelData | null;
  onPinCoords: (lat: number, lng: number, label: string) => void;
}) {
  const [tab, setTab] = useState<"crowd" | "places" | "market" | "copilot">("crowd");
  const [placesList, setPlacesList] = useState<
    Array<{
      id: string;
      name: string;
      category: string;
      kind: string;
      address: string;
      lat: number;
      lng: number;
      distM: number;
      phone?: string;
      openingHours?: string;
      website?: string;
      googleMapsUrl: string;
      source: string;
    }>
  >([]);
  const [placesAiSummary, setPlacesAiSummary] = useState("");
  const [placesCategory, setPlacesCategory] = useState("all");
  const [placesSearch, setPlacesSearch] = useState("");
  const [placesLoading, setPlacesLoading] = useState(false);

  const fetchNearbyPlaces = async (cat = placesCategory) => {
    if (!intel?.lat || !intel?.lng) return;
    setPlacesLoading(true);
    try {
      const res = await fetch(
        `/api/nearby-places?lat=${intel.lat}&lng=${intel.lng}&category=${encodeURIComponent(cat)}&radiusM=6000&ai=1`
      );
      if (res.ok) {
        const d = (await res.json()) as {
          places?: typeof placesList;
          aiSummary?: string;
        };
        setPlacesList(d.places ?? []);
        if (d.aiSummary) setPlacesAiSummary(d.aiSummary);
      }
    } catch {} finally {
      setPlacesLoading(false);
    }
  };

  useEffect(() => {
    if (intel?.lat && intel?.lng) {
      fetchNearbyPlaces(placesCategory);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, placesCategory, intel?.lat, intel?.lng]);
  const [alerts, setAlerts] = useState<CrowdAlert[]>([]);
  const [alertKind, setAlertKind] = useState<CrowdAlert["kind"]>("TRAFFIC");
  const [alertMsg, setAlertMsg] = useState("");
  const [postingAlert, setPostingAlert] = useState(false);

  const [fx, setFx] = useState<{ usdNgn: number | null; gbpNgn: number | null; eurNgn: number | null }>({
    usdNgn: null,
    gbpNgn: null,
    eurNgn: null,
  });
  const [prices, setPrices] = useState<MarketPriceEntry[]>([]);
  const [priceItem, setPriceItem] = useState("PMS Petrol");
  const [priceVal, setPriceVal] = useState("");
  const [postingPrice, setPostingPrice] = useState(false);

  const [copilotMode, setCopilotMode] = useState<"pidgin" | "scam" | "summarize">("scam");
  const [copilotInput, setCopilotInput] = useState("");
  const [copilotOut, setCopilotOut] = useState("");
  const [webGpuReady, setWebGpuReady] = useState(false);

  useEffect(() => {
    if (typeof navigator !== "undefined" && "gpu" in navigator) {
      setWebGpuReady(true);
    }
  }, []);

  const fetchCrowd = async () => {
    try {
      const qs = intel?.state ? `?state=${encodeURIComponent(intel.state)}` : "";
      const res = await fetch(`/api/crowd-pulse${qs}`);
      if (res.ok) {
        const d = (await res.json()) as { alerts?: CrowdAlert[] };
        setAlerts(d.alerts ?? []);
      }
    } catch {
      // ignore
    }
  };

  const fetchMarket = async () => {
    try {
      const res = await fetch("/api/market-index");
      if (res.ok) {
        const d = (await res.json()) as {
          fx?: { usdNgn: number | null; gbpNgn: number | null; eurNgn: number | null };
          prices?: MarketPriceEntry[];
        };
        if (d.fx) setFx(d.fx);
        setPrices(d.prices ?? []);
      }
    } catch {
      // ignore
    }
  };

  const [aroundPlaces, setAroundPlaces] = useState<
    Array<{ name: string; kind: string; category: string; distM: number; lat: number; lng: number }>
  >([]);
  const [aroundEta, setAroundEta] = useState<{
    target: string;
    distanceKm: number;
    durationMin: number;
    altLabel?: string;
    altMin?: number;
    steps?: string[];
    aiGuide?: string;
  } | null>(null);
  const [destQuery, setDestQuery] = useState("");
  const [destLoading, setDestLoading] = useState(false);
  const [destError, setDestError] = useState("");
  const [scanningAround, setScanningAround] = useState(false);

  const handleFindRoute = async (customDest?: string) => {
    const q = (customDest ?? destQuery).trim();
    if (!q || !intel?.lat || !intel?.lng) return;
    recordBrainMemory("route", q);
    setDestLoading(true);
    setDestError("");
    try {
      const res = await fetch(
        `/api/route-eta?fromLat=${intel.lat}&fromLng=${intel.lng}&toQ=${encodeURIComponent(q)}`
      );
      const d = (await res.json()) as {
        error?: string;
        destination?: string;
        distanceKm?: number;
        durationMin?: number;
        alternatives?: Array<{ label: string; durationMin: number }>;
        steps?: string[];
        aiGuide?: string;
      };
      if (!res.ok || d.distanceKm === undefined || d.durationMin === undefined) {
        setDestError(d.error || "Destination not found");
      } else {
        setAroundEta({
          target: d.destination || q,
          distanceKm: d.distanceKm,
          durationMin: d.durationMin,
          altLabel: d.alternatives?.[0]?.label,
          altMin: d.alternatives?.[0]?.durationMin,
          steps: d.steps ?? [],
          aiGuide: d.aiGuide,
        });
      }
    } catch {
      setDestError("Route check failed");
    } finally {
      setDestLoading(false);
    }
  };

  const scanAroundMe = async () => {
    if (!intel?.lat || !intel?.lng) return;
    setScanningAround(true);
    try {
      const res = await fetch(
        `/api/geo-hierarchy?lat=${intel.lat}&lng=${intel.lng}&state=${encodeURIComponent(
          intel.state || ""
        )}&radiusKm=5`
      );
      if (res.ok) {
        const d = (await res.json()) as {
          areas?: Array<{
            name: string;
            kind: string;
            category: string;
            distM: number;
            lat: number;
            lng: number;
          }>;
        };
        const top = (d.areas ?? []).slice(0, 6);
        setAroundPlaces(top);
        const target = top.find((a) => a.distM >= 250) ?? top[0];
        if (target) {
          const etaRes = await fetch(
            `/api/route-eta?fromLat=${intel.lat}&fromLng=${intel.lng}&toLat=${target.lat}&toLng=${target.lng}&target=${encodeURIComponent(
              target.name
            )}`
          );
          if (etaRes.ok) {
            const ed = (await etaRes.json()) as {
              distanceKm?: number;
              durationMin?: number;
              alternatives?: Array<{ label: string; durationMin: number }>;
            };
            if (ed.distanceKm !== undefined && ed.durationMin !== undefined) {
              setAroundEta({
                target: target.name,
                distanceKm: ed.distanceKm,
                durationMin: ed.durationMin,
                altLabel: ed.alternatives?.[0]?.label,
                altMin: ed.alternatives?.[0]?.durationMin,
              });
            }
          }
        }
      }
    } catch {
      // ignore
    } finally {
      setScanningAround(false);
    }
  };

  useEffect(() => {
    scanAroundMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intel?.lat, intel?.lng, intel?.state]);

  useEffect(() => {
    fetchCrowd();
    fetchMarket();
    const id = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      fetchCrowd();
    }, 25000);
    return () => clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intel?.state]);

  const [alertError, setAlertError] = useState("");

  const handleDropAlert = async () => {
    if (!alertMsg.trim()) return;
    setPostingAlert(true);
    setAlertError("");
    let handle = "@StreetScout";
    try {
      const sess = localStorage.getItem("np_session_user");
      if (sess) {
        const parsed = JSON.parse(sess) as { username?: string };
        if (parsed.username) handle = parsed.username;
      } else {
        const savedDaily = localStorage.getItem("naija_pulse_daily_v1");
        if (savedDaily) {
          const parsed = JSON.parse(savedDaily) as { handle?: string };
          if (parsed.handle) handle = parsed.handle;
        }
      }
    } catch {}
    let realLat = intel?.lat;
    let realLng = intel?.lng;
    if (typeof navigator !== "undefined" && navigator.geolocation) {
      await new Promise<void>((resolve) => {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            realLat = pos.coords.latitude;
            realLng = pos.coords.longitude;
            resolve();
          },
          () => resolve(),
          { timeout: 1800, maximumAge: 60000 }
        );
      });
    }
    try {
      const res = await fetch("/api/crowd-pulse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: alertKind,
          message: alertMsg.trim(),
          town: intel?.town || intel?.city || "Lagos",
          lga: intel?.lga || "",
          state: intel?.state || "Lagos",
          lat: realLat ?? intel?.lat ?? 6.5244,
          lng: realLng ?? intel?.lng ?? 3.3792,
          deviceLat: realLat,
          deviceLng: realLng,
          reporterHandle: handle,
        }),
      });
      if (res.ok) {
        setAlertMsg("");
        await fetchCrowd();
      } else {
        const err = (await res.json()) as { error?: string };
        setAlertError(err.error || "Could not post report");
      }
    } finally {
      setPostingAlert(false);
    }
  };

  const handleVoteAlert = async (id: string, vote: "confirm" | "flag") => {
    try {
      const res = await fetch("/api/crowd-pulse", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, vote }),
      });
      if (res.ok) await fetchCrowd();
    } catch {}
  };

  const handleSubmitPrice = async () => {
    const num = parseFloat(priceVal);
    if (!priceItem.trim() || Number.isNaN(num) || num <= 0) return;
    setPostingPrice(true);
    try {
      const res = await fetch("/api/market-index", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          item: priceItem,
          priceNgn: num,
          unit: priceItem.includes("Petrol") ? "per litre" : priceItem.includes("Rice") ? "50kg bag" : "drop/unit",
          town: intel?.town || intel?.city || "Lagos",
          state: intel?.state || "Lagos",
        }),
      });
      if (res.ok) {
        setPriceVal("");
        await fetchMarket();
      }
    } finally {
      setPostingPrice(false);
    }
  };

  const kindBadge = (k: CrowdAlert["kind"]) => {
    if (k === "TRAFFIC") return "bg-amber-500/20 text-amber-300";
    if (k === "FUEL") return "bg-rose-500/20 text-rose-300";
    if (k === "POWER_ON") return "bg-emerald-500/20 text-emerald-300";
    if (k === "POWER_OFF") return "bg-slate-700 text-slate-300";
    if (k === "FLOOD") return "bg-cyan-500/20 text-cyan-300";
    return "bg-emerald-500/20 text-emerald-200";
  };

  return (
    <section className="bento-card rounded-2xl border-cyan-500/30 p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 font-mono text-xs font-bold text-cyan-300 uppercase">
            <Sparkles className="h-4 w-4 text-emerald-400" />
            INTELLIGENT STREET SWARM // CROWD, MARKET &amp; ON-DEVICE AI
          </div>
          <p className="text-[11px] text-slate-400">
            Live crowd street/power alerts, Naira market prices, and zero-cost on-device AI copilot
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1 font-mono text-[10px]">
          <button
            type="button"
            onClick={() => setTab("crowd")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition ${
              tab === "crowd" ? "bg-amber-500/20 text-amber-300" : "text-slate-400 hover:text-white"
            }`}
          >
            <TrafficCone className="h-3 w-3" />
            STREET CROWD
          </button>
          <button
            type="button"
            onClick={() => setTab("places")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition ${
              tab === "places" ? "bg-cyan-500/20 text-cyan-300" : "text-slate-400 hover:text-white"
            }`}
          >
            <MapPin className="h-3 w-3" />
            PLACES &amp; BIZ
          </button>
          <button
            type="button"
            onClick={() => setTab("market")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition ${
              tab === "market" ? "bg-emerald-500/20 text-emerald-300" : "text-slate-400 hover:text-white"
            }`}
          >
            <Coins className="h-3 w-3" />
            NAIRA INDEX
          </button>
          <button
            type="button"
            onClick={() => setTab("copilot")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition ${
              tab === "copilot" ? "bg-violet-500/20 text-violet-300" : "text-slate-400 hover:text-white"
            }`}
          >
            <Bot className="h-3 w-3" />
            AI COPILOT
          </button>
        </div>
      </div>

      {tab === "crowd" && (
        <div className="mt-3 space-y-3">
          {/* LIVE BEFORE-YOU-LEAVE / LOOK-AROUND-ME RADAR */}
          <div className="rounded-xl border border-cyan-500/30 bg-slate-950/90 p-3">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-cyan-300 uppercase">
                <Navigation className="h-3.5 w-3.5 text-emerald-400" />
                LIVE AROUND-ME SCAN · {intel?.town || intel?.city || "YOUR PINPOINT"}
              </div>
              <button
                type="button"
                onClick={scanAroundMe}
                className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 font-mono text-[9px] font-bold text-cyan-200 hover:bg-cyan-500/25"
              >
                <RefreshCw className={`h-2.5 w-2.5 ${scanningAround ? "animate-spin" : ""}`} />
                {scanningAround ? "SCANNING..." : "SCAN AROUND ME"}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
              {/* 1. Conditions Before Leaving */}
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="font-mono text-[9px] font-bold text-amber-300 uppercase">
                  BEFORE YOU STEP OUT
                </div>
                <div className="mt-1 font-mono text-xs font-bold text-white tabular-nums">
                  {intel?.weather?.temperatureC ?? "--"}°C · AQI {intel?.airQuality?.usAqi ?? "--"}
                </div>
                <p className="mt-0.5 text-[10px] text-slate-300 line-clamp-2">
                  {(intel?.airQuality?.usAqi ?? 0) > 150
                    ? "High dust/haze — mask advised outdoors."
                    : (intel?.weather?.temperatureC ?? 0) >= 34
                      ? "Hot sun — stay hydrated & use shade."
                      : "Clear street conditions around your pinpoint."}
                </p>
              </div>

              {/* 2. Nearest Live Places & Streets Around You */}
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="font-mono text-[9px] font-bold text-emerald-300 uppercase">
                  SPOTTED AROUND YOU ({aroundPlaces.length})
                </div>
                {aroundPlaces.length === 0 ? (
                  <p className="mt-1 font-mono text-[10px] text-slate-400">
                    {scanningAround ? "Probing Overpass, Geoapify & Photon..." : "Tap SCAN AROUND ME"}
                  </p>
                ) : (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {aroundPlaces.slice(0, 4).map((ap, i) => (
                      <button
                        key={`${ap.name}-${i}`}
                        type="button"
                        onClick={() => onPinCoords?.(ap.lat, ap.lng, ap.name)}
                        className="rounded border border-slate-700 bg-slate-950 px-1.5 py-0.5 font-mono text-[9px] text-slate-200 hover:border-emerald-400 hover:text-emerald-200"
                      >
                        {ap.name} ({ap.distM < 1000 ? `${ap.distM}m` : `${(ap.distM / 1000).toFixed(1)}km`})
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Live OSRM Route ETA */}
              <div className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5">
                <div className="font-mono text-[9px] font-bold text-violet-300 uppercase">
                  LIVE EXIT ROUTE (OSRM)
                </div>
                {aroundEta ? (
                  <>
                    <div className="mt-1 font-mono text-xs font-bold text-white tabular-nums">
                      → {aroundEta.target}: {aroundEta.durationMin} min ({aroundEta.distanceKm} km)
                    </div>
                    <p className="mt-0.5 font-mono text-[9px] text-cyan-300">
                      {aroundEta.altLabel
                        ? `${aroundEta.altLabel}: ~${aroundEta.altMin} min`
                        : "Fastest road corridor active"}
                    </p>
                  </>
                ) : (
                  <p className="mt-1 font-mono text-[10px] text-slate-400">
                    Calculating live road ETA from your pinpoint...
                  </p>
                )}
              </div>
            </div>

            {/* Interactive Turn-by-Turn Destination Navigator */}
            <div className="mt-2.5 space-y-2 border-t border-slate-800/80 pt-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <input
                  type="text"
                  value={destQuery}
                  onChange={(e) => setDestQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleFindRoute()}
                  placeholder="Direction to anywhere (e.g. Shoprite Onitsha, Main Market...)"
                  className="min-w-[200px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={destLoading || !destQuery.trim()}
                  onClick={() => handleFindRoute()}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-2.5 py-1 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-50"
                >
                  <Navigation className="h-3 w-3" />
                  {destLoading ? "ROUTING..." : "GET ROUTE"}
                </button>
              </div>
              {destError && (
                <p className="font-mono text-[9px] text-rose-400">{destError}</p>
              )}
              {aroundEta?.aiGuide && (
                <div className="rounded-lg border border-cyan-500/35 bg-cyan-950/25 p-2.5 font-mono text-[10px] leading-relaxed text-cyan-100 whitespace-pre-line">
                  <div className="mb-1 font-bold text-cyan-300">
                    🧠 GROQ AI CLEAR ROUTE GUIDE → {aroundEta.target.toUpperCase()}
                  </div>
                  {aroundEta.aiGuide}
                </div>
              )}
              {aroundEta?.steps && aroundEta.steps.length > 0 && (
                <div className="max-h-[120px] space-y-1 overflow-y-auto rounded-lg border border-slate-800 bg-slate-900/70 p-2 font-mono text-[9px] text-slate-200">
                  <div className="font-bold text-emerald-300">
                    TURN-BY-TURN TO {aroundEta.target.toUpperCase()}:
                  </div>
                  {aroundEta.steps.map((st, idx) => (
                    <div key={idx} className="text-slate-300">
                      <span className="text-cyan-400">{idx + 1}.</span> {st}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 lg:col-span-5">
            <div className="font-mono text-[10px] font-bold text-amber-300 uppercase">
              DROP LIVE PINPOINT ALERT ({intel?.town || intel?.city || "YOUR AREA"})
            </div>
            <div className="mt-2 flex flex-wrap gap-1">
              {(
                [
                  { id: "TRAFFIC", label: "HOLD-UP", icon: TrafficCone },
                  { id: "FUEL", label: "FUEL QUEUE", icon: Fuel },
                  { id: "POWER_ON", label: "NEPA ON", icon: Zap },
                  { id: "POWER_OFF", label: "NO LIGHT", icon: AlertTriangle },
                  { id: "FLOOD", label: "FLOOD/RAIN", icon: Flame },
                  { id: "CLEAR", label: "ROAD CLEAR", icon: MapPin },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setAlertKind(opt.id)}
                  className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-mono text-[9px] font-bold transition ${
                    alertKind === opt.id
                      ? "bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/60"
                      : "border border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
                  }`}
                >
                  <opt.icon className="h-2.5 w-2.5" />
                  {opt.label}
                </button>
              ))}
            </div>
            <div className="mt-2 flex gap-1.5">
              <input
                type="text"
                value={alertMsg}
                onChange={(e) => setAlertMsg(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleDropAlert()}
                placeholder={`What's happening in ${intel?.town || "your street"}?`}
                className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[11px] text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
              <button
                type="button"
                disabled={postingAlert || !alertMsg.trim()}
                onClick={handleDropAlert}
                className="inline-flex items-center gap-1 rounded-lg bg-amber-500/20 px-3 py-1.5 font-mono text-[10px] font-bold text-amber-200 ring-1 ring-amber-400/50 hover:bg-amber-500/30 disabled:opacity-50"
              >
                {postingAlert ? <Loader2 className="h-3 w-3 animate-spin" /> : <Send className="h-3 w-3" />}
                DROP
              </button>
            </div>
            {alertError && (
              <p className="mt-1 font-mono text-[9px] text-rose-400">{alertError}</p>
            )}
            <p className="mt-1.5 font-mono text-[9px] text-slate-400">
              Anti-Fake Guard: GPS proximity + Open-Meteo weather cross-check + peer votes
            </p>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:col-span-7">
            {alerts.slice(0, 4).map((a) => (
              <div
                key={a.id}
                className="rounded-xl border border-slate-800 bg-slate-950/75 p-2.5 text-left transition hover:border-amber-400/50"
              >
                <div className="flex items-center justify-between gap-1 font-mono text-[9px]">
                  <span className={`rounded px-1.5 py-0.5 font-bold ${kindBadge(a.kind)}`}>
                    {a.kind}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-300">
                    <ShieldCheck className="h-2.5 w-2.5" />
                    {a.trustScore ?? 75}% TRUST
                  </span>
                  <span className="text-slate-400">{minsAgo(a.ts)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => onPinCoords(a.lat, a.lng, `${a.town}, ${a.state}`)}
                  className="mt-1.5 block w-full text-left text-xs font-medium text-slate-100 hover:text-cyan-200"
                >
                  {a.message}
                </button>
                <div className="mt-1 flex flex-wrap gap-1">
                  {(a.verificationTags ?? []).slice(0, 2).map((tag) => (
                    <span
                      key={tag}
                      className={`rounded px-1 py-0.5 font-mono text-[8px] ${
                        tag.includes("MISMATCH") || tag.includes("UNVERIFIED")
                          ? "bg-rose-500/15 text-rose-300"
                          : "bg-cyan-500/15 text-cyan-200"
                      }`}
                    >
                      {tag}
                    </span>
                  ))}
                </div>
                <div className="mt-1.5 flex items-center justify-between font-mono text-[9px]">
                  <span className="truncate text-cyan-300">
                    {a.town} · {a.state}
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => handleVoteAlert(a.id, "confirm")}
                      className="inline-flex items-center gap-0.5 rounded bg-emerald-500/15 px-1.5 py-0.5 text-emerald-300 hover:bg-emerald-500/25"
                      title="Confirm Ground Truth"
                    >
                      <ThumbsUp className="h-2.5 w-2.5" />
                      {a.confirmCount ?? 0}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleVoteAlert(a.id, "flag")}
                      className="inline-flex items-center gap-0.5 rounded bg-rose-500/15 px-1.5 py-0.5 text-rose-300 hover:bg-rose-500/25"
                      title="Flag Fake Report"
                    >
                      <Flag className="h-2.5 w-2.5" />
                      {a.flagCount ?? 0}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        </div>
      )}

      {tab === "places" && (
        <div className="mt-3 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1 font-mono text-[9px]">
              {[
                { id: "all", label: "ALL PLACES" },
                { id: "market", label: "MARKETS" },
                { id: "hospital", label: "HOSPITALS" },
                { id: "school", label: "SCHOOLS" },
                { id: "church", label: "CHURCHES" },
                { id: "bank_fuel", label: "BANKS & FUEL" },
                { id: "food_hotel", label: "FOOD & HOTELS" },
              ].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setPlacesCategory(c.id)}
                  className={`rounded-md px-2 py-1 font-bold transition ${
                    placesCategory === c.id
                      ? "bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/50"
                      : "bg-slate-900 text-slate-400 hover:text-white"
                  }`}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={placesSearch}
              onChange={(e) => setPlacesSearch(e.target.value)}
              placeholder="Filter businesses, churches, schools..."
              className="w-56 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>

          {placesAiSummary && (
            <div className="rounded-xl border border-cyan-500/35 bg-cyan-950/25 p-2.5 font-mono text-[10px] text-cyan-100">
              <span className="font-bold text-cyan-300">🧠 AI LOCAL BRIEF: </span>
              {placesAiSummary}
            </div>
          )}

          {placesLoading ? (
            <div className="py-6 text-center font-mono text-xs text-cyan-300 animate-pulse">
              Scanning Geoapify + OpenStreetMap for businesses, churches, schools, markets &amp; hospitals around you...
            </div>
          ) : (
            <div className="grid max-h-[340px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 md:grid-cols-2 lg:grid-cols-3">
              {placesList
                .filter((p) => {
                  const q = placesSearch.trim().toLowerCase();
                  return !q || `${p.name} ${p.kind} ${p.address}`.toLowerCase().includes(q);
                })
                .map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/85 p-3 hover:border-cyan-400/50"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="text-xs font-bold text-white line-clamp-2">{p.name}</h4>
                        <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-300 tabular-nums">
                          {p.distM < 1000 ? `${p.distM}m` : `${(p.distM / 1000).toFixed(1)}km`}
                        </span>
                      </div>
                      <div className="mt-0.5 font-mono text-[9px] text-cyan-300 uppercase">
                        {p.kind} · {p.source}
                      </div>
                      <p className="mt-1 text-[10px] text-slate-400 line-clamp-2">{p.address}</p>
                      {p.openingHours && (
                        <p className="mt-0.5 font-mono text-[9px] text-amber-300">🕒 {p.openingHours}</p>
                      )}
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-2 font-mono text-[8px]">
                      {p.phone && (
                        <a
                          href={`tel:${p.phone}`}
                          className="rounded border border-emerald-500/40 bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-200 hover:bg-emerald-500/30"
                        >
                          📞 {p.phone}
                        </a>
                      )}
                      <a
                        href={p.googleMapsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded border border-cyan-500/40 bg-cyan-500/15 px-1.5 py-0.5 font-bold text-cyan-200 hover:bg-cyan-500/30"
                      >
                        📍 GOOGLE MAPS
                      </a>
                      <button
                        type="button"
                        onClick={() => {
                          setTab("crowd");
                          setDestQuery(p.name);
                          handleFindRoute(p.name);
                        }}
                        className="ml-auto rounded border border-violet-500/40 bg-violet-500/15 px-1.5 py-0.5 font-bold text-violet-200 hover:bg-violet-500/30"
                      >
                        🛣️ ROUTE
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>
      )}

      {tab === "market" && (
        <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/80 p-3 lg:col-span-5">
            <div className="grid grid-cols-3 gap-1.5 font-mono">
              <div className="rounded-lg border border-slate-800 bg-slate-900 p-2">
                <div className="text-[8px] text-slate-400">USD / NGN</div>
                <div className="text-sm font-bold text-emerald-300">₦{fx.usdNgn ?? "--"}</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900 p-2">
                <div className="text-[8px] text-slate-400">GBP / NGN</div>
                <div className="text-sm font-bold text-cyan-300">₦{fx.gbpNgn ?? "--"}</div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-900 p-2">
                <div className="text-[8px] text-slate-400">EUR / NGN</div>
                <div className="text-sm font-bold text-amber-300">₦{fx.eurNgn ?? "--"}</div>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5 pt-1">
              <select
                value={priceItem}
                onChange={(e) => setPriceItem(e.target.value)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-[10px] text-white"
              >
                <option value="PMS Petrol">PMS Petrol (₦/L)</option>
                <option value="Diesel (AGO)">Diesel (₦/L)</option>
                <option value="Local Rice (50kg)">Local Rice (50kg)</option>
                <option value="City Bus / Keke Drop">Keke / Bus Drop</option>
                <option value="Cooking Gas (12.5kg)">Cooking Gas (12.5kg)</option>
              </select>
              <input
                type="number"
                value={priceVal}
                onChange={(e) => setPriceVal(e.target.value)}
                placeholder="₦ Price"
                className="w-24 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 font-mono text-[10px] text-white"
              />
              <button
                type="button"
                disabled={postingPrice || !priceVal}
                onClick={handleSubmitPrice}
                className="rounded-lg bg-emerald-500/20 px-3 py-1.5 font-mono text-[10px] font-bold text-emerald-300 ring-1 ring-emerald-400/50 hover:bg-emerald-500/30 disabled:opacity-50"
              >
                POST PRICE
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:col-span-7">
            {prices.slice(0, 4).map((p) => (
              <div
                key={p.id}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/75 p-3"
              >
                <div>
                  <div className="text-xs font-bold text-white">{p.item}</div>
                  <div className="font-mono text-[9px] text-slate-400">
                    {p.town}, {p.state} · {minsAgo(p.ts)}
                  </div>
                </div>
                <div className="text-right font-mono">
                  <div className="text-sm font-bold text-emerald-300">
                    ₦{p.priceNgn.toLocaleString()}
                  </div>
                  <div className="text-[8px] text-slate-400">{p.unit}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "copilot" && (
        <div className="mt-3 rounded-xl border border-violet-500/30 bg-slate-950/80 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
              {[
                { id: "scam", label: "SCAM / JOB CHECKER", icon: ShieldAlert },
                { id: "pidgin", label: "PIDGIN ↔ ENGLISH", icon: Bot },
                { id: "summarize", label: "NEWS SUMMARIZER", icon: Sparkles },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setCopilotMode(m.id as "pidgin" | "scam" | "summarize")}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold transition ${
                    copilotMode === m.id
                      ? "bg-violet-500/25 text-violet-200 ring-1 ring-violet-400/60"
                      : "bg-slate-900 text-slate-400 hover:text-white"
                  }`}
                >
                  <m.icon className="h-3 w-3" />
                  {m.label}
                </button>
              ))}
            </div>
            <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] font-semibold text-emerald-300">
              {webGpuReady ? "WEBGPU + LOCAL ENGINE" : "ZERO-COST LOCAL ENGINE"}
            </span>
          </div>

          <div className="mt-2.5 flex flex-col gap-2 sm:flex-row">
            <textarea
              rows={2}
              value={copilotInput}
              onChange={(e) => setCopilotInput(e.target.value)}
              placeholder={
                copilotMode === "scam"
                  ? "Paste any remote job offer, WhatsApp alert, or crypto DM to scan for red flags..."
                  : copilotMode === "pidgin"
                    ? "Type Pidgin or English (e.g. 'How far, go slow dey bridge sharpaly')..."
                    : "Paste any news paragraph to extract instant key takeaways..."
              }
              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 p-2 font-mono text-[11px] text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={async () => {
                const localOut = runOnDeviceCopilot(copilotMode, copilotInput);
                setCopilotOut(localOut);
                try {
                  const res = await fetch("/api/ai-brain", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      action: "copilot",
                      mode: copilotMode,
                      input: copilotInput,
                    }),
                  });
                  if (res.ok) {
                    const d = (await res.json()) as { output?: string; engine?: string };
                    if (d.output) setCopilotOut(`[${d.engine || "Groq AI"}]\n${d.output}`);
                  }
                } catch {}
              }}
              className="shrink-0 rounded-lg bg-violet-500/25 px-4 py-2 font-mono text-[10px] font-bold text-violet-200 ring-1 ring-violet-400/60 hover:bg-violet-500/35"
            >
              RUN AI COPILOT
            </button>
          </div>

          {copilotOut && (
            <pre className="mt-2 whitespace-pre-wrap rounded-lg border border-slate-800 bg-slate-900/90 p-2.5 font-mono text-[11px] text-emerald-200">
              {copilotOut}
            </pre>
          )}
        </div>
      )}
    </section>
  );
}
