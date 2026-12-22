"use client";

import { toPng } from "html-to-image";
import {
  Camera,
  Car,
  Fuel,
  MapPin,
  Share2,
  ShoppingBasket,
  Sparkles,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";

interface PowerRow {
  state: string;
  avgHoursPerDay: number;
  uptimePct: number;
  status: string;
  reportsCount: number;
}

interface FuelStation {
  name: string;
  brand: string;
  pmsPrice: number;
  dieselPrice: number;
  queue: string;
  distM: number;
  lat: number;
  lng: number;
  verifiedBy: string;
}

interface Commodity {
  id: string;
  item: string;
  unit: string;
  avgPriceNgn: number;
  range: string;
  trend: string;
  market: string;
}

export function NaijaViralPulseHub({
  lat,
  lng,
  city,
  state,
  tempC,
  usAqi,
  usdNgn,
  cnyNgn,
  topHeadline,
  username,
}: {
  lat: number;
  lng: number;
  city: string;
  state: string;
  tempC: number | null;
  usAqi: number | null;
  usdNgn: number | null;
  cnyNgn: number | null;
  topHeadline: string;
  username?: string;
}) {
  const [tab, setTab] = useState<"power" | "fuel" | "fare" | "market" | "wrapped">("power");
  const [data, setData] = useState<{
    powerLeaderboard: PowerRow[];
    fuelStations: FuelStation[];
    commodities: Commodity[];
  }>({ powerLeaderboard: [], fuelStations: [], commodities: [] });

  const [dest, setDest] = useState("");
  const [fareLoading, setFareLoading] = useState(false);
  const [fareResult, setFareResult] = useState<{
    destination: string;
    distanceKm: number;
    durationMin: number;
    fares: Array<{ mode: string; range: string }>;
    aiNote: string;
  } | null>(null);

  const [mktItem, setMktItem] = useState("Local Rice (50 kg)");
  const [mktPrice, setMktPrice] = useState("");
  const [mktMsg, setMktMsg] = useState("");

  const wrappedRef = useRef<HTMLDivElement | null>(null);
  const [savingCard, setSavingCard] = useState(false);

  const loadData = async () => {
    try {
      const res = await fetch(
        `/api/nigeria-street-os?lat=${lat}&lng=${lng}&state=${encodeURIComponent(state)}&city=${encodeURIComponent(city)}`
      );
      if (res.ok) {
        const d = (await res.json()) as typeof data;
        setData(d);
      }
    } catch {}
  };

  useEffect(() => {
    void loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lat, lng, state, city]);

  const estimateFare = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dest.trim()) return;
    setFareLoading(true);
    try {
      const res = await fetch("/api/nigeria-street-os", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "estimate_fare",
          originLat: lat,
          originLng: lng,
          originLabel: `${city}, ${state}`,
          destination: dest.trim(),
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as typeof fareResult;
        setFareResult(d);
      }
    } catch {} finally {
      setFareLoading(false);
    }
  };

  const submitMarketPrice = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseInt(mktPrice.replace(/[^\d]/g, ""), 10);
    if (!num) return;
    try {
      const res = await fetch("/api/nigeria-street-os", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "report_market",
          item: mktItem,
          price: num,
          market: `${city} Market`,
          reporter: username || "@Scout",
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as { message?: string };
        setMktMsg(d.message || "Price verified!");
        setMktPrice("");
        void loadData();
      }
    } catch {}
  };

  const downloadWrapped = async () => {
    if (!wrappedRef.current) return;
    setSavingCard(true);
    try {
      const url = await toPng(wrappedRef.current, { pixelRatio: 2 });
      const a = document.createElement("a");
      a.href = url;
      a.download = `naija-wrapped-${city.toLowerCase().replace(/\s+/g, "-")}.png`;
      a.click();
    } catch {} finally {
      setSavingCard(false);
    }
  };

  const shareWrapped = async () => {
    const txt = `⚡ NAIJA WRAPPED // ${city.toUpperCase()}, ${state.toUpperCase()}\n🌡️ ${tempC ?? 31}°C · AQI ${usAqi ?? 150}\n💵 $1 = ₦${usdNgn ?? 1387} | ¥1 = ₦${cnyNgn ?? 207}\n⛽ PMS ~₦${data.fuelStations[0]?.pmsPrice ?? 1020}/L\n📰 ${topHeadline || "Live Street Pulse"}\nhttps://naija-pulse-os.vercel.app`;
    if (navigator.share) {
      await navigator.share({ title: `Naija Wrapped — ${city}`, text: txt }).catch(() => {});
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(txt).catch(() => {});
    }
  };

  return (
    <section className="bento-card rounded-2xl border-emerald-500/35 p-4 space-y-3">
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold text-emerald-300 uppercase">
            <Sparkles className="h-4 w-4 text-amber-400" />
            NAIJA STREET PULSE OS // GRID · FUEL · FARES · MARKET · WRAPPED
          </div>
          <p className="text-[11px] text-slate-400">
            Real-time state NEPA uptime, nearest fuel prices, OSRM transport fares, commodity index &amp; shareable daily card for {city}
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-xl border border-slate-800 bg-slate-950 p-1 font-mono text-[10px]">
          {[
            { id: "power", label: "⚡ NEPA GRID" },
            { id: "fuel", label: "⛽ FUEL RADAR" },
            { id: "fare", label: "🚕 FARE EST" },
            { id: "market", label: "🛒 MARKET" },
            { id: "wrapped", label: "✨ WRAPPED" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-lg px-2.5 py-1 font-bold transition ${
                tab === t.id
                  ? "bg-gradient-to-r from-emerald-500/35 to-cyan-500/30 text-white ring-1 ring-emerald-400/50"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {/* 1. LIVE NEPA / GRID UPTIME LEADERBOARD */}
      {tab === "power" && (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {data.powerLeaderboard.map((row, idx) => (
            <div
              key={row.state}
              className={`rounded-xl border p-3 ${
                row.state.toLowerCase() === state.toLowerCase()
                  ? "border-emerald-400/60 bg-emerald-500/10"
                  : "border-slate-800 bg-slate-950/80"
              }`}
            >
              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="font-bold text-white">
                  #{idx + 1} {row.state}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[8px] font-bold ${
                    row.status === "STRONG GRID"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : row.status === "MIXED"
                        ? "bg-amber-500/20 text-amber-300"
                        : "bg-rose-500/20 text-rose-300"
                  }`}
                >
                  {row.status}
                </span>
              </div>
              <div className="mt-2 flex items-baseline justify-between font-mono">
                <span className="text-lg font-extrabold text-amber-300">
                  {row.avgHoursPerDay} hrs/day
                </span>
                <span className="text-xs font-bold text-cyan-300">{row.uptimePct}%</span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400"
                  style={{ width: `${row.uptimePct}%` }}
                />
              </div>
              <div className="mt-1 font-mono text-[9px] text-slate-500">
                {row.reportsCount} verified check-ins
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 2. FUEL PUMP PRICE & QUEUE RADAR */}
      {tab === "fuel" && (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2 lg:grid-cols-3">
          {data.fuelStations.map((st, idx) => (
            <div key={`${st.name}-${idx}`} className="rounded-xl border border-slate-800 bg-slate-950/80 p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-white">
                    <Fuel className="h-3.5 w-3.5 text-amber-400" />
                    {st.name}
                  </div>
                  <div className="font-mono text-[9px] text-slate-400">
                    {st.brand} · {(st.distM / 1000).toFixed(1)} km away
                  </div>
                </div>
                <span
                  className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[8px] font-bold ${
                    st.queue === "No Queue"
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "bg-amber-500/20 text-amber-300"
                  }`}
                >
                  {st.queue}
                </span>
              </div>
              <div className="mt-2.5 grid grid-cols-2 gap-2 font-mono text-[10px]">
                <div className="rounded-lg bg-white/5 px-2 py-1.5">
                  <div className="text-[8px] text-slate-400">PMS PETROL</div>
                  <div className="font-extrabold text-emerald-300">₦{st.pmsPrice}/L</div>
                </div>
                <div className="rounded-lg bg-white/5 px-2 py-1.5">
                  <div className="text-[8px] text-slate-400">AGO DIESEL</div>
                  <div className="font-extrabold text-amber-300">₦{st.dieselPrice}/L</div>
                </div>
              </div>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${st.lat},${st.lng}`}
                target="_blank"
                rel="noreferrer"
                className="mt-2 inline-flex items-center gap-1 font-mono text-[9px] text-cyan-300 hover:underline"
              >
                <MapPin className="h-3 w-3" /> Navigate to Station ↗
              </a>
            </div>
          ))}
        </div>
      )}

      {/* 3. REAL-TIME TRANSPORT FARE & SURGE ESTIMATOR */}
      {tab === "fare" && (
        <div className="space-y-3">
          <form onSubmit={estimateFare} className="flex flex-col gap-2 sm:flex-row">
            <input
              type="text"
              value={dest}
              onChange={(e) => setDest(e.target.value)}
              placeholder={`Enter destination from ${city} (e.g. Shoprite Onitsha, Awka, Lekki Phase 1)...`}
              className="flex-1 rounded-xl border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={fareLoading}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-4 py-2 font-mono text-xs font-bold text-slate-950 hover:brightness-110 disabled:opacity-50"
            >
              <Car className="h-3.5 w-3.5" />
              {fareLoading ? "CALCULATING..." : "ESTIMATE FARE"}
            </button>
          </form>

          {fareResult && (
            <div className="rounded-xl border border-cyan-500/40 bg-slate-950/85 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                <span className="font-bold text-white">
                  {city} → {fareResult.destination}
                </span>
                <span className="text-emerald-300">
                  {fareResult.distanceKm} km · ~{fareResult.durationMin} min
                </span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                {fareResult.fares.map((f) => (
                  <div key={f.mode} className="rounded-xl border border-slate-800 bg-white/5 p-2.5 font-mono">
                    <div className="text-[9px] text-slate-400">{f.mode}</div>
                    <div className="mt-1 text-sm font-extrabold text-amber-300">{f.range}</div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-cyan-200">{fareResult.aiNote}</p>
            </div>
          )}
        </div>
      )}

      {/* 4. MARKET COMMODITY & FOOD INDEX */}
      {tab === "market" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {data.commodities.map((c) => (
              <div key={c.id} className="rounded-xl border border-slate-800 bg-slate-950/80 p-3 font-mono">
                <div className="flex items-center justify-between text-[10px]">
                  <span className="inline-flex items-center gap-1 font-bold text-white">
                    <ShoppingBasket className="h-3.5 w-3.5 text-emerald-400" /> {c.item}
                  </span>
                  <span
                    className={`rounded px-1.5 py-0.5 text-[8px] font-bold ${
                      c.trend === "UP"
                        ? "bg-rose-500/20 text-rose-300"
                        : c.trend === "DOWN"
                          ? "bg-emerald-500/20 text-emerald-300"
                          : "bg-cyan-500/20 text-cyan-300"
                    }`}
                  >
                    {c.trend}
                  </span>
                </div>
                <div className="mt-1.5 flex items-baseline justify-between">
                  <span className="text-base font-extrabold text-amber-300">
                    ₦{c.avgPriceNgn.toLocaleString()}
                  </span>
                  <span className="text-[9px] text-slate-400">{c.unit}</span>
                </div>
                <div className="mt-1 text-[9px] text-slate-400">
                  {c.range} · {c.market}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={submitMarketPrice} className="flex flex-wrap gap-2">
            <select
              value={mktItem}
              onChange={(e) => setMktItem(e.target.value)}
              className="rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 font-mono text-[10px] text-white"
            >
              <option>Local Rice (50 kg)</option>
              <option>Cooking Gas (12.5 kg)</option>
              <option>White / Yellow Garri</option>
              <option>Fresh Eggs</option>
              <option>PMS Petrol</option>
            </select>
            <input
              type="text"
              value={mktPrice}
              onChange={(e) => setMktPrice(e.target.value)}
              placeholder="Today's market price (₦)..."
              className="w-44 rounded-xl border border-slate-800 bg-slate-950 px-3 py-1.5 font-mono text-[10px] text-white"
            />
            <button
              type="submit"
              className="rounded-xl bg-emerald-500 px-3 py-1.5 font-mono text-[10px] font-bold text-slate-950"
            >
              UPDATE PRICE
            </button>
            {mktMsg && <span className="self-center font-mono text-[10px] text-emerald-300">{mktMsg}</span>}
          </form>
        </div>
      )}

      {/* 5. 1-TAP "NAIJA WRAPPED" SHAREABLE DAILY CARD */}
      {tab === "wrapped" && (
        <div className="flex flex-col items-center gap-3 md:flex-row md:items-start">
          <div
            ref={wrappedRef}
            className="w-full max-w-md rounded-2xl border border-cyan-400/50 bg-gradient-to-br from-[#061638] via-[#07264d] to-[#041229] p-5 shadow-[0_0_35px_rgba(34,211,238,0.25)]"
          >
            <div className="flex items-center justify-between font-mono text-[10px]">
              <span className="font-extrabold tracking-widest text-cyan-300">⚡ NAIJA PULSE WRAPPED</span>
              <span className="rounded-full bg-amber-400/20 px-2 py-0.5 font-bold text-amber-200">
                {new Date().toLocaleDateString("en-NG", { day: "numeric", month: "short", year: "numeric" })}
              </span>
            </div>
            <h3 className="mt-2 text-xl font-extrabold text-white">
              {city}, {state}
            </h3>
            <p className="font-mono text-[10px] text-emerald-300">
              Scout: {username || "@NaijaPulse"} · Live Area Telemetry
            </p>

            <div className="mt-3 grid grid-cols-2 gap-2 font-mono">
              <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                <div className="text-[8px] text-slate-400">CLIMATE &amp; AIR</div>
                <div className="text-sm font-extrabold text-white">
                  {tempC ?? 31}°C · AQI {usAqi ?? 150}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                <div className="text-[8px] text-slate-400">FX PULSE</div>
                <div className="text-sm font-extrabold text-amber-300">
                  $1=₦{usdNgn ?? 1387} · ¥1=₦{cnyNgn ?? 207}
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                <div className="text-[8px] text-slate-400">POWER LEADER</div>
                <div className="text-sm font-extrabold text-emerald-300">
                  {data.powerLeaderboard[0]?.state || "Abuja"} ({data.powerLeaderboard[0]?.avgHoursPerDay || 19.4}h)
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/5 p-2.5">
                <div className="text-[8px] text-slate-400">NEAREST FUEL</div>
                <div className="text-sm font-extrabold text-cyan-300">
                  ₦{data.fuelStations[0]?.pmsPrice ?? 1020}/L
                </div>
              </div>
            </div>

            {topHeadline && (
              <div className="mt-3 rounded-xl border border-white/10 bg-black/30 p-2.5 text-xs text-slate-200">
                <span className="font-mono text-[9px] font-bold text-fuchsia-300">TOP LOCAL GIST: </span>
                {topHeadline}
              </div>
            )}
          </div>

          <div className="flex flex-col gap-2">
            <button
              type="button"
              onClick={downloadWrapped}
              disabled={savingCard}
              className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-cyan-400 to-emerald-400 px-4 py-2.5 font-mono text-xs font-extrabold text-slate-950 shadow-lg hover:brightness-110"
            >
              <Camera className="h-4 w-4" />
              {savingCard ? "EXPORTING PNG..." : "DOWNLOAD STORY PNG"}
            </button>
            <button
              type="button"
              onClick={shareWrapped}
              className="inline-flex items-center gap-2 rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-4 py-2.5 font-mono text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
            >
              <Share2 className="h-4 w-4" />
              SHARE TO WHATSAPP / X
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
