"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { useGeo } from "@/contexts";
import { tStrings } from "@/lib/naija-i18n";
import { resilientPost } from "@/lib/offline-sync";
import { getBorderStateArbitrage } from "@/lib/nigeria-local-directory";
import { LangMode } from "@/lib/types";
import { ShareCardButton } from "./SocialShareCard";
import { getNigerianTransportModes } from "@/lib/nigeria-transport";
import { SpeakButton } from "./SpeakButton";
import { pulseBus } from "@/lib/pulse-event-bus";

interface ViralPulseData {
  location: { lat: number; lng: number; town: string; lga: string; state: string };
  nepaSolar: {
    solarWm2: number;
    watHour?: number;
    rainProbNextHr?: number;
    status: string;
    advice?: string;
    bestChargeWindow: string;
  };
  fareEstimator: {
    destination: string;
    distanceKm: number;
    etaMin: number;
    speedKmh: number;
    holdupWarning: boolean;
    okada: string;
    keke: string;
    danfo: string;
    quickDestinations: Array<{ name: string; distKm: number; lat: number; lng: number }>;
  };
  atmCash: {
    holidayName: string | null;
    items: Array<{ name: string; distKm: number; kind: string; status: string }>;
  };
  fuelRadar: {
    verifiedPumpNgn: number;
    stations: Array<{ name: string; distKm: number; queue: string; priceNgn: number }>;
  };
  turnUpRadar: {
    isWeekend: boolean;
    spots: Array<{ name: string; distKm: number; kind: string; energy: string }>;
  };
  rainFlood: {
    elevationM: number | null;
    riverDischarge: number | null;
    rainProbNextHr: number;
    rainMmNextHr: number;
    alertEn: string;
    alertPidgin: string;
  };
  marketArbitrage: Array<{
    item: string;
    localNgn: number;
    bestMarket: string;
    bestNgn: number;
    distKm: number;
  }>;
  roadSafety: {
    status: "SAFE" | "CAUTION" | "HAZARD";
    speedKmh: number;
    visibilityKm: number;
    isNight: boolean;
    nearbyHazards: number;
    summary: string;
  };
}

type ModuleTab = "LIGHT" | "FARE" | "ATM" | "FUEL" | "TURNUP" | "FOOD" | "ROAD";

export function NaijaViralCoordinateHub({ lang = "EN" }: { lang?: LangMode }) {
  const { locationIntel } = useGeo();
  const [tab, setTab] = useState<ModuleTab>("LIGHT");
  const [data, setData] = useState<ViralPulseData | null>(null);
  const [loading, setLoading] = useState(false);
  const [lightClicks, setLightClicks] = useState(0);
  const [lightConfirmed, setLightConfirmed] = useState<string | null>(null);
  const [gridChoice, setGridChoice] = useState<"POWER_ON" | "NO_LIGHT" | "LOW_VOLT" | "SOLAR_ON" | null>(null);
  const [destOverride, setDestOverride] = useState<{
    lat: number;
    lng: number;
    name: string;
  } | null>(null);

  const loadPulse = useCallback(async () => {
    if (!locationIntel?.lat || !locationIntel?.lng) return;
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        lat: String(locationIntel.lat),
        lng: String(locationIntel.lng),
        state: locationIntel.state || "Nigeria",
        lga: locationIntel.lga || "",
        town: locationIntel.town || locationIntel.city || "",
      });
      if (destOverride) {
        qs.set("destLat", String(destOverride.lat));
        qs.set("destLng", String(destOverride.lng));
        qs.set("destName", destOverride.name);
      }
      const res = await fetch(`/api/naija-viral-pulse?${qs.toString()}`);
      if (res.ok) {
        const d = (await res.json()) as ViralPulseData & { ok?: boolean };
        if (d.ok) setData(d);
      }
    } catch {} finally {
      setLoading(false);
    }
  }, [
    locationIntel?.lat,
    locationIntel?.lng,
    locationIntel?.state,
    locationIntel?.lga,
    locationIntel?.town,
    locationIntel?.city,
    destOverride,
  ]);

  useEffect(() => {
    void loadPulse();
  }, [loadPulse]);

  const handleGridReport = async (
    kind: "POWER_ON" | "NO_LIGHT" | "LOW_VOLT" | "SOLAR_ON",
    label: string
  ) => {
    setGridChoice(kind);
    setLightClicks((c) => c + 1);
    setLightConfirmed(label);
    if (!locationIntel) return;
    const townLabel = locationIntel.town || locationIntel.city || locationIntel.state;
    const result = await resilientPost("/api/ground-truth/claims", {
      town: townLabel,
      state: locationIntel.state,
      lat: locationIntel.lat,
      lng: locationIntel.lng,
      category: "shop-status",
      text: `${label} in ${townLabel} (${locationIntel.state}) — Solar ${data?.nepaSolar.solarWm2 ?? 0} W/m².`,
    });
    if (result.ok && !result.queued) {
      pulseBus.emit("ground-truth:updated", {});
    }
  };

  if (!data) {
    return (
      <section className="bento-card rounded-2xl border-cyan-500/30 p-4">
        <div className="flex items-center justify-between font-mono text-xs text-cyan-300">
          <span>⚡ COORDINATE STREET UTILITIES (8 LIVE ENGINES)</span>
          <span className="text-[10px] text-slate-400">
            {loading ? "Syncing coordinates..." : "Waiting for coordinate lock..."}
          </span>
        </div>
      </section>
    );
  }

  const tabs: Array<{ id: ModuleTab; label: string }> = [
    { id: "LIGHT", label: "⚡ Light & Solar" },
    { id: "FARE", label: "🛵 Fair Fare" },
    { id: "ATM", label: "🏦 ATM / Cash" },
    { id: "FUEL", label: "⛽ Fuel Queue" },
    { id: "TURNUP", label: "⚽ Turn-Up" },
    { id: "FOOD", label: "🌾 Cheap Food" },
    { id: "ROAD", label: "🛡️ Road Safe" },
  ];

  return (
    <section className="bento-card rounded-2xl border-cyan-500/35 bg-gradient-to-br from-slate-950 via-[#071022] to-emerald-950/20 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold uppercase text-cyan-300">
            <span>⚡ LIVE STREET PULSE · {data.location.town}, {data.location.state}</span>
            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[8px] text-emerald-200">
              100% AUTOMATED COORDINATE ENGINE
            </span>
          </div>
          <p className="text-[10px] text-slate-400">
            Zero-form click-only utilities anchored to your exact coordinates
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadPulse()}
          disabled={loading}
          className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 font-mono text-[9px] font-bold text-cyan-200 hover:bg-cyan-500/25"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
          REFRESH
        </button>
      </div>

      {/* Click-Only 8-Module Selector */}
      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
        {tabs.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-xl border px-2.5 py-1 font-bold transition ${
              tab === t.id
                ? "border-cyan-400 bg-cyan-500/25 text-white shadow"
                : "border-white/10 bg-white/5 text-slate-300 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* 1. NEPA & Solar Power Tracker */}
      {tab === "LIGHT" && (
        <div className="rounded-xl border border-amber-500/30 bg-slate-950/75 p-3 space-y-2.5">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2 font-mono text-[9px] text-amber-300 uppercase">
                <span>POWER &amp; SOLAR YIELD</span>
                {typeof data.nepaSolar.watHour === "number" && (
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-cyan-200">
                    {String(data.nepaSolar.watHour).padStart(2, "0")}:00 WAT
                  </span>
                )}
                {typeof data.nepaSolar.rainProbNextHr === "number" && (
                  <span className="rounded bg-white/10 px-1.5 py-0.5 text-slate-200">
                    ☁️ Rain {data.nepaSolar.rainProbNextHr}%
                  </span>
                )}
              </div>
              <div className="font-mono text-sm font-extrabold text-white">
                {data.nepaSolar.status} · {data.nepaSolar.solarWm2} W/m²
              </div>
              {data.nepaSolar.advice && (
                <p className="font-sans text-xs text-slate-200">{data.nepaSolar.advice}</p>
              )}
              <p className="font-mono text-[10px] text-emerald-300">
                🔋 Best Charge Window: {data.nepaSolar.bestChargeWindow}
              </p>
              {locationIntel?.nationwideIntel?.disco && (
                <p className="font-mono text-[10px] text-cyan-200">
                  🏢 DisCo: {locationIntel.nationwideIntel.disco.name} ({locationIntel.nationwideIntel.disco.fullName}) · Fault Line: {locationIntel.nationwideIntel.disco.support}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <SpeakButton
                text={`${data.location.town}: ${data.nepaSolar.status}. Solar ${data.nepaSolar.solarWm2} watts per square meter. ${data.nepaSolar.advice || ""} Best charge window: ${data.nepaSolar.bestChargeWindow}.`}
              />
              <ShareCardButton
                payload={{
                  title: `⚡ Power & Solar Update — ${data.location.town}`,
                  body: `${data.nepaSolar.status} (${data.nepaSolar.solarWm2} W/m²). Best charge window: ${data.nepaSolar.bestChargeWindow}.`,
                }}
                compact
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/10">
            {(
              [
                { id: "POWER_ON", label: "⚡ Light Just Come!", activeCls: "bg-amber-400 text-slate-950 border-amber-300" },
                { id: "NO_LIGHT", label: "🔌 No Light / Outage", activeCls: "bg-rose-500 text-white border-rose-400" },
                { id: "LOW_VOLT", label: "⚠️ Low Voltage", activeCls: "bg-orange-400 text-slate-950 border-orange-300" },
                { id: "SOLAR_ON", label: "☀️ On Solar / Inverter", activeCls: "bg-emerald-400 text-slate-950 border-emerald-300" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => void handleGridReport(opt.id, opt.label)}
                className={`rounded-xl border px-2.5 py-1.5 font-mono text-[10px] font-extrabold transition ${
                  gridChoice === opt.id
                    ? opt.activeCls
                    : "border-white/15 bg-white/5 text-slate-200 hover:bg-white/15"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
          {lightConfirmed && (
            <p className="font-mono text-[10px] font-bold text-emerald-300">
              ✓ Reported &ldquo;{lightConfirmed}&rdquo; to Ground Truth Board for {data.location.town} ({lightClicks} logged)!
            </p>
          )}
        </div>
      )}

      {/* 2. Localized Nigerian Fair Fare Estimator */}
      {tab === "FARE" && (() => {
        const tm = getNigerianTransportModes(data.location.state, data.location.town);
        return (
        <div className="rounded-xl border border-emerald-500/30 bg-slate-950/75 p-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="font-mono text-[9px] text-emerald-300 uppercase">
                OSRM ROUTE + FUEL INDEX ({data.fareEstimator.distanceKm} km · {data.fareEstimator.etaMin} min)
              </span>
              <div className="font-mono text-xs font-bold text-white">
                {data.location.town} → {data.fareEstimator.destination}
                {data.fareEstimator.holdupWarning && (
                  <span className="ml-2 rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] text-rose-300">
                    HOLD-UP SURCHARGE
                  </span>
                )}
              </div>
              <div className="font-mono text-[9px] text-slate-400">
                Local Transit: {tm.allModesSummary}
              </div>
            </div>
            <ShareCardButton
              payload={{
                title: `🛵 Fair Fare: ${data.location.town} → ${data.fareEstimator.destination}`,
                body: `${tm.slot1Label}: ${data.fareEstimator.okada} | ${tm.slot2Label}: ${data.fareEstimator.keke} | ${tm.slot3Label}: ${data.fareEstimator.danfo} (${data.fareEstimator.distanceKm}km).`,
              }}
              compact
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 font-mono text-center">
            <div className="rounded-lg border border-white/10 bg-slate-900 p-2">
              <div className="text-[9px] text-slate-400">{tm.slot1Label}</div>
              <div className="text-xs font-bold text-amber-300">{data.fareEstimator.okada}</div>
            </div>
            <div className="rounded-lg border border-white/10 bg-slate-900 p-2">
              <div className="text-[9px] text-slate-400">{tm.slot2Label}</div>
              <div className="text-xs font-bold text-cyan-300">{data.fareEstimator.keke}</div>
            </div>
            <div className="rounded-lg border border-white/10 bg-slate-900 p-2">
              <div className="text-[9px] text-slate-400">{tm.slot3Label}</div>
              <div className="text-xs font-bold text-emerald-300">{data.fareEstimator.danfo}</div>
            </div>
          </div>
          {data.fareEstimator.quickDestinations.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9px]">
              <span className="text-slate-400">TAP DESTINATION:</span>
              {data.fareEstimator.quickDestinations.map((d) => (
                <button
                  key={`${d.name}-${d.distKm}`}
                  type="button"
                  onClick={() => setDestOverride({ lat: d.lat, lng: d.lng, name: d.name })}
                  className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 text-cyan-200 hover:bg-cyan-500/20"
                >
                  {d.name} ({d.distKm}km)
                </button>
              ))}
            </div>
          )}
        </div>
        );
      })()}

      {/* 3. ATM & POS Cash Finder */}
      {tab === "ATM" && (
        <div className="rounded-xl border border-cyan-500/30 bg-slate-950/75 p-3 space-y-2">
          <div className="flex items-center justify-between font-mono text-[9px]">
            <span className="font-bold text-cyan-300 uppercase">
              NEARBY BANKS &amp; ATMS ({data.atmCash.items.length})
            </span>
            {data.atmCash.holidayName && (
              <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-amber-200">
                Holiday: {data.atmCash.holidayName}
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {data.atmCash.items.length === 0 ? (
              <p className="font-mono text-[10px] text-slate-400">
                No bank/ATM nodes tagged within 12km in our directory.
              </p>
            ) : (
              data.atmCash.items.map((a, i) => (
                <div key={`${a.name}-${i}`} className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 font-mono text-[9px]">
                  <div className="min-w-0">
                    <div className="truncate font-bold text-white">{a.name}</div>
                    <div className="text-emerald-300">{a.status}</div>
                  </div>
                  <span className="ml-2 shrink-0 text-slate-400">{a.distKm} km</span>
                </div>
              ))
            )}
          </div>
          {(() => {
            const arb = getBorderStateArbitrage(data.location.state);
            return (
              <div className="rounded-lg border border-cyan-500/25 bg-cyan-950/20 p-2.5 space-y-1.5 font-mono text-[9px]">
                <div className="font-bold text-cyan-300 uppercase">
                  🧭 Border-State Energy Arbitrage (vs {arb.currentState})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {arb.neighbors.map((nb) => (
                    <div key={nb.state} className="rounded-md border border-white/10 bg-black/40 px-2 py-1.5 space-y-0.5">
                      <div className="font-bold text-white">{nb.state}</div>
                      <div className={nb.petrolDiff < 0 ? "text-emerald-300" : "text-amber-200"}>
                        Petrol: ₦{Math.max(850, nb.petrolNgn - 40).toLocaleString()}–₦{(nb.petrolNgn + 55).toLocaleString()}/L ({nb.petrolDiff < 0 ? `${Math.abs(nb.petrolDiff)} cheaper` : `+₦${nb.petrolDiff}`})
                      </div>
                      <div className={nb.lpgDiff < 0 ? "text-emerald-300" : "text-slate-300"}>
                        12.5kg Gas: ₦{Math.max(12500, nb.lpg12kgNgn - 600).toLocaleString()}–₦{(nb.lpg12kgNgn + 800).toLocaleString()} ({nb.lpgDiff < 0 ? `₦${Math.abs(nb.lpgDiff)} less` : `+₦${nb.lpgDiff}`})
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 4. Fuel Queue & Verified Pump Price */}
      {tab === "FUEL" && (
        <div className="rounded-xl border border-amber-500/30 bg-slate-950/75 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[9px]">
            <span className="font-bold text-amber-300 uppercase">
              NEARBY FUEL STATIONS · PETROL ₦{Math.max(850, (locationIntel?.nationwideIntel?.energy?.petrolNgn ?? data.fuelRadar.verifiedPumpNgn) - 35).toLocaleString()}–₦{((locationIntel?.nationwideIntel?.energy?.petrolNgn ?? data.fuelRadar.verifiedPumpNgn) + 60).toLocaleString()}/L
            </span>
            {locationIntel?.nationwideIntel?.energy && (
              <span className="rounded bg-white/10 px-2 py-0.5 text-cyan-200">
                🔥 12.5kg Gas: ₦{Math.max(12500, locationIntel.nationwideIntel.energy.lpg12kgNgn - 600).toLocaleString()}–₦{(locationIntel.nationwideIntel.energy.lpg12kgNgn + 800).toLocaleString()} · 🚛 Diesel: ₦{Math.max(1100, locationIntel.nationwideIntel.energy.dieselNgn - 60).toLocaleString()}–₦{(locationIntel.nationwideIntel.energy.dieselNgn + 90).toLocaleString()}/L
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {data.fuelRadar.stations.length === 0 ? (
              <p className="font-mono text-[10px] text-slate-400">
                No filling stations mapped within 12km on OpenStreetMap.
              </p>
            ) : (
              data.fuelRadar.stations.map((f, i) => (
                <div key={`${f.name}-${i}`} className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 font-mono text-[9px]">
                  <div className="min-w-0">
                    <div className="truncate font-bold text-white">{f.name}</div>
                    <div className="text-emerald-300">₦{f.priceNgn}/L · {f.queue}</div>
                  </div>
                  <span className="ml-2 shrink-0 text-slate-400">{f.distKm} km</span>
                </div>
              ))
            )}
          </div>
          {(() => {
            const arb = getBorderStateArbitrage(data.location.state);
            return (
              <div className="rounded-lg border border-cyan-500/25 bg-cyan-950/20 p-2.5 space-y-1.5 font-mono text-[9px]">
                <div className="font-bold text-cyan-300 uppercase">
                  🧭 Border-State Energy Arbitrage (vs {arb.currentState})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {arb.neighbors.map((nb) => (
                    <div key={nb.state} className="rounded-md border border-white/10 bg-black/40 px-2 py-1.5 space-y-0.5">
                      <div className="font-bold text-white">{nb.state}</div>
                      <div className={nb.petrolDiff < 0 ? "text-emerald-300" : "text-amber-200"}>
                        Petrol: ₦{Math.max(850, nb.petrolNgn - 40).toLocaleString()}–₦{(nb.petrolNgn + 55).toLocaleString()}/L ({nb.petrolDiff < 0 ? `${Math.abs(nb.petrolDiff)} cheaper` : `+₦${nb.petrolDiff}`})
                      </div>
                      <div className={nb.lpgDiff < 0 ? "text-emerald-300" : "text-slate-300"}>
                        12.5kg Gas: ₦{Math.max(12500, nb.lpg12kgNgn - 600).toLocaleString()}–₦{(nb.lpg12kgNgn + 800).toLocaleString()} ({nb.lpgDiff < 0 ? `₦${Math.abs(nb.lpgDiff)} less` : `+₦${nb.lpgDiff}`})
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 5. Viewing Centre & Weekend Turn-Up */}
      {tab === "TURNUP" && (
        <div className="rounded-xl border border-pink-500/30 bg-slate-950/75 p-3 space-y-2">
          <div className="font-mono text-[9px] font-bold uppercase text-pink-300">
            ⚽ VIEWING CENTRES, SUYA &amp; CHILL SPOTS ({data.turnUpRadar.spots.length})
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {data.turnUpRadar.spots.length === 0 ? (
              <p className="font-mono text-[10px] text-slate-400">
                No hangout spots tagged within 12km yet.
              </p>
            ) : (
              data.turnUpRadar.spots.map((s, i) => (
                <div key={`${s.name}-${i}`} className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 font-mono text-[9px]">
                  <div className="min-w-0">
                    <div className="truncate font-bold text-white">{s.name}</div>
                    <div className="text-pink-300">{s.kind} · {s.energy}</div>
                  </div>
                  <span className="ml-2 shrink-0 text-slate-400">{s.distKm} km</span>
                </div>
              ))
            )}
          </div>
          {(() => {
            const arb = getBorderStateArbitrage(data.location.state);
            return (
              <div className="rounded-lg border border-cyan-500/25 bg-cyan-950/20 p-2.5 space-y-1.5 font-mono text-[9px]">
                <div className="font-bold text-cyan-300 uppercase">
                  🧭 Border-State Energy Arbitrage (vs {arb.currentState})
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-1.5">
                  {arb.neighbors.map((nb) => (
                    <div key={nb.state} className="rounded-md border border-white/10 bg-black/40 px-2 py-1.5 space-y-0.5">
                      <div className="font-bold text-white">{nb.state}</div>
                      <div className={nb.petrolDiff < 0 ? "text-emerald-300" : "text-amber-200"}>
                        Petrol: ₦{Math.max(850, nb.petrolNgn - 40).toLocaleString()}–₦{(nb.petrolNgn + 55).toLocaleString()}/L ({nb.petrolDiff < 0 ? `${Math.abs(nb.petrolDiff)} cheaper` : `+₦${nb.petrolDiff}`})
                      </div>
                      <div className={nb.lpgDiff < 0 ? "text-emerald-300" : "text-slate-300"}>
                        12.5kg Gas: ₦{Math.max(12500, nb.lpg12kgNgn - 600).toLocaleString()}–₦{(nb.lpg12kgNgn + 800).toLocaleString()} ({nb.lpgDiff < 0 ? `₦${Math.abs(nb.lpgDiff)} less` : `+₦${nb.lpgDiff}`})
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {/* 7. LGA Market Arbitrage */}
      {tab === "FOOD" && (
        <div className="rounded-xl border border-emerald-500/30 bg-slate-950/75 p-3 space-y-2">
          <div className="font-mono text-[9px] font-bold uppercase text-emerald-300">
            🌾 CHEAPEST NEARBY LGA MARKETS (WITHIN 45KM)
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
            {data.marketArbitrage.map((m) => (
              <div key={m.item} className="flex items-center justify-between rounded-lg border border-white/10 bg-slate-900 px-2.5 py-1.5 font-mono text-[9px]">
                <div className="min-w-0">
                  <div className="font-bold text-white">{m.item}</div>
                  <div className="truncate text-emerald-300">
                    Best: ₦{m.bestNgn.toLocaleString()} @ {m.bestMarket} ({m.distKm}km)
                  </div>
                </div>
                <span className="ml-2 shrink-0 text-slate-400">Local ₦{m.localNgn.toLocaleString()}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 8. Road Safety & Night-Trip Truth */}
      {tab === "ROAD" && (
        <div className="rounded-xl border border-rose-500/30 bg-slate-950/75 p-3 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className={`rounded px-2 py-0.5 font-mono text-[10px] font-extrabold ${
                data.roadSafety.status === "SAFE"
                  ? "bg-emerald-500/20 text-emerald-300"
                  : data.roadSafety.status === "CAUTION"
                  ? "bg-amber-500/20 text-amber-300"
                  : "bg-rose-500/20 text-rose-300"
              }`}
            >
              🛡️ ROAD STATUS: {data.roadSafety.status}
            </span>
            <div className="flex items-center gap-1.5">
              <SpeakButton text={`${tStrings(lang).roadSafe}: ${data.roadSafety.status}. ${data.roadSafety.summary}`} />
              <ShareCardButton
                payload={{
                  title: `🛡️ Road Safety Check — ${data.location.town}`,
                  body: data.roadSafety.summary,
                }}
                compact
              />
            </div>
          </div>
          <p className="font-sans text-xs text-slate-200">{data.roadSafety.summary}</p>
          {locationIntel?.nationwideIntel && (
            <div className="flex flex-wrap items-center gap-2 pt-1.5 border-t border-white/10 font-mono text-[10px]">
              <span className="rounded bg-cyan-500/15 px-2 py-0.5 text-cyan-200">
                ✈️ {locationIntel.nationwideIntel.nearestAirport.code} ({locationIntel.nationwideIntel.nearestAirport.distKm}km): {locationIntel.nationwideIntel.nearestAirport.flightRisk}
              </span>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 text-emerald-200">
                🏦 Banks &amp; Gov: {locationIntel.nationwideIntel.civicSchedule.bankGovLabel}
              </span>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
