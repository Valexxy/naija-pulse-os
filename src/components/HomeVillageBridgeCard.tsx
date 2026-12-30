"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { ExternalLink, MapPin, Plus, RefreshCw, X } from "lucide-react";
import { useGeo } from "@/contexts";
import { NIGERIA_STATES_LGAS } from "@/lib/nigeria-states-lgas";
import type { ReaderTarget } from "./InAppReaderModal";
import { SpeakButton } from "./SpeakButton";

interface PinnedVillage {
  id: string;
  state: string;
  lga: string;
  village: string;
}

interface VillageIntelResponse {
  ok: boolean;
  target: {
    state: string;
    lga: string;
    village: string;
    lat: number;
    lng: number;
    precision: "VILLAGE" | "LGA" | "STATE_FALLBACK";
  };
  weatherFlood: {
    tempC: number | null;
    humidity: number | null;
    rainProb: number;
    soilMoist: number | null;
    rain3dMm: number;
    riverDischarge: number | null;
    floodRisk: "LOW" | "MODERATE" | "HIGH";
  };
  neighbors15km: Array<{ name: string; kind: string; distKm: number }>;
  infra15km: {
    counts: { health: number; markets: number; water: number; schools: number; fuel: number };
    nearest: Array<{ name: string; kind: string; distKm: number; lat: number; lng: number }>;
  };
  localNews: Array<{
    title: string;
    url: string;
    source: string;
    publishedAt: string;
    scopeTag: "VILLAGE" | "LGA" | "RELIEFWEB";
  }>;
  reliefReports: Array<{
    title: string;
    url: string;
    source: string;
    publishedAt: string;
  }>;
  heritage: Array<{ title: string; extract: string; url: string }>;
  voiceBriefing: string;
}

const STORAGE_KEY = "naija_pulse_home_villages_v1";

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return Math.round(2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function HomeVillageBridgeCard({
  onOpenReader,
}: {
  onOpenReader?: (target: ReaderTarget) => void;
}) {
  const { locationIntel } = useGeo();
  const [pins, setPins] = useState<PinnedVillage[]>([]);
  const [activeId, setActiveId] = useState<string>("");
  const [tab, setTab] = useState<"NEWS" | "WEATHER" | "RELIEF" | "INFRA" | "HERITAGE">("NEWS");
  const [data, setData] = useState<VillageIntelResponse | null>(null);
  const [loading, setLoading] = useState(false);

  // Pin Village Form (defaults dynamically to user's current state or first state in list)
  const [showAdd, setShowAdd] = useState(false);
  const [pickState, setPickState] = useState(NIGERIA_STATES_LGAS[0].state);
  const [pickLga, setPickLga] = useState(NIGERIA_STATES_LGAS[0].lgas[0] || "");
  const [pickVillage, setPickVillage] = useState("");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as PinnedVillage[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setPins(parsed);
          setActiveId(parsed[0].id);
        }
      }
    } catch {}
  }, []);

  const activePin = useMemo(
    () => pins.find((p) => p.id === activeId) || pins[0] || null,
    [pins, activeId]
  );

  const lgaOptions = useMemo(
    () => NIGERIA_STATES_LGAS.find((s) => s.state === pickState)?.lgas ?? [],
    [pickState]
  );

  const fetchVillage = useCallback(async (pin: PinnedVillage, force = false) => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        state: pin.state,
        lga: pin.lga,
        village: pin.village,
      });
      if (force) qs.set("refresh", "1");
      const [res, newsRes] = await Promise.all([
        fetch(`/api/village-intel?${qs.toString()}`),
        fetch(`/api/news?state=${encodeURIComponent(pin.state)}&limit=6`).catch(() => null),
      ]);
      if (res.ok) {
        const d = (await res.json()) as VillageIntelResponse;
        if (d.ok) {
          if (newsRes && newsRes.ok) {
            try {
              const nj = (await newsRes.json()) as {
                articles?: Array<{ title?: string; url?: string; link?: string; source?: string; timeAgo?: string }>;
                news?: Array<{ title?: string; url?: string; link?: string; source?: string; timeAgo?: string }>;
              };
              const stateNews = (nj.articles ?? nj.news ?? [])
                .filter((a) => a.title && (a.url || a.link))
                .map((a) => ({
                  title: String(a.title),
                  url: String(a.url || a.link),
                  source: String(a.source || `${pin.state} Press`),
                  publishedAt: String(a.timeAgo || "Live"),
                  scopeTag: "LGA" as const,
                }));
              const seen = new Set(d.localNews.map((n) => n.title.toLowerCase()));
              for (const sn of stateNews) {
                if (!seen.has(sn.title.toLowerCase())) {
                  seen.add(sn.title.toLowerCase());
                  d.localNews.push(sn);
                }
              }
            } catch {}
          }
          setData(d);
        }
      }
    } catch {} finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activePin) void fetchVillage(activePin, false);
  }, [activePin, fetchVillage]);

  const addPin = (e: React.FormEvent) => {
    e.preventDefault();
    const vName = pickVillage.trim() || pickLga;
    const id = `${pickState.toLowerCase()}:${pickLga.toLowerCase()}:${vName.toLowerCase()}`;
    const nextPin: PinnedVillage = { id, state: pickState, lga: pickLga, village: vName };
    const nextList = [nextPin, ...pins.filter((p) => p.id !== id)].slice(0, 6);
    setPins(nextList);
    setActiveId(id);
    setPickVillage("");
    setShowAdd(false);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
    } catch {}
  };

  const removePin = (id: string) => {
    const nextList = pins.filter((p) => p.id !== id);
    setPins(nextList);
    if (activeId === id) setActiveId(nextList[0]?.id || "");
    if (nextList.length === 0) setData(null);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(nextList));
    } catch {}
  };

  const distAwayKm = useMemo(() => {
    if (!locationIntel?.lat || !locationIntel?.lng || !data?.target) return null;
    return haversineKm(locationIntel.lat, locationIntel.lng, data.target.lat, data.target.lng);
  }, [locationIntel?.lat, locationIntel?.lng, data?.target]);

  return (
    <section className="bento-card rounded-2xl border-amber-500/35 bg-gradient-to-br from-slate-950 via-[#100d1c] to-amber-950/20 p-4 space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold uppercase text-amber-300">
            <MapPin className="h-3.5 w-3.5 text-amber-400" />
            <span>🏡 HOME VILLAGE, DIASPORA &amp; WATCH MONITOR</span>
            {distAwayKm !== null && activePin && (
              <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 text-[8px] text-cyan-200">
                {locationIntel?.town || locationIntel?.city || "You"} ↔ {activePin.village}, {activePin.state} · {distAwayKm} km
              </span>
            )}
          </div>
          <p className="mt-0.5 text-[10px] text-slate-400">
            Unified family, business &amp; diaspora monitor — follow live news, weather, flood alerts, 15km infra &amp; heritage for any of Nigeria&apos;s 774 LGAs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {data?.voiceBriefing && <SpeakButton text={data.voiceBriefing} />}
          <button
            type="button"
            onClick={() => setShowAdd((v) => !v)}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/45 bg-amber-500/20 px-2.5 py-1 font-mono text-[9px] font-bold text-amber-200 hover:bg-amber-500/30"
          >
            <Plus className="h-3 w-3" /> PIN VILLAGE / LGA
          </button>
          {activePin && (
            <button
              type="button"
              onClick={() => void fetchVillage(activePin, true)}
              disabled={loading}
              className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 font-mono text-[9px] text-slate-200 hover:bg-white/10"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            </button>
          )}
        </div>
      </div>

      {/* Multi-Pin Switcher */}
      <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9px]">
        {pins.map((p) => (
          <div
            key={p.id}
            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 transition ${
              p.id === activeId
                ? "border-amber-400 bg-amber-500/25 text-amber-100"
                : "border-white/10 bg-white/5 text-slate-300"
            }`}
          >
            <button type="button" onClick={() => setActiveId(p.id)} className="font-bold">
              🏡 {p.village}, {p.state}
            </button>
            <button
              type="button"
              onClick={() => removePin(p.id)}
              className="text-slate-400 hover:text-rose-300"
              title="Remove pinned village"
            >
              <X className="h-2.5 w-2.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Cascading State -> 774 LGA -> Village Picker */}
      {showAdd && (
        <form
          onSubmit={addPin}
          className="grid grid-cols-1 gap-1.5 rounded-xl border border-amber-500/35 bg-slate-950/90 p-2.5 font-mono text-[10px] sm:grid-cols-4"
        >
          <select
            value={pickState}
            onChange={(e) => {
              const st = e.target.value;
              setPickState(st);
              const firstLga = NIGERIA_STATES_LGAS.find((s) => s.state === st)?.lgas[0] || "";
              setPickLga(firstLga);
            }}
            className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-amber-200"
          >
            {NIGERIA_STATES_LGAS.map((s) => (
              <option key={s.state} value={s.state}>
                {s.state}
              </option>
            ))}
          </select>
          <select
            value={pickLga}
            onChange={(e) => setPickLga(e.target.value)}
            className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-cyan-200"
          >
            {lgaOptions.map((l) => (
              <option key={l} value={l}>
                {l} LGA
              </option>
            ))}
          </select>
          <input
            type="text"
            value={pickVillage}
            onChange={(e) => setPickVillage(e.target.value)}
            placeholder="Village / Ward name (optional)"
            className="rounded-lg border border-white/15 bg-slate-900 px-2 py-1.5 text-white placeholder:text-slate-500"
          />
          <button
            type="submit"
            className="rounded-lg bg-amber-400 px-2.5 py-1.5 font-bold text-slate-950 hover:bg-amber-300"
          >
            FOLLOW HOME VILLAGE
          </button>
        </form>
      )}

      {!activePin && !showAdd && (
        <div className="rounded-xl border border-amber-500/25 bg-slate-950/70 p-3 text-center">
          <p className="font-mono text-[10px] text-slate-300">
            No home village pinned yet. Tap <strong className="text-amber-300">+ PIN VILLAGE / LGA</strong> to follow any of Nigeria&apos;s 36 States &amp; 774 LGAs.
          </p>
        </div>
      )}

      {/* 5 Village Intel Tabs */}
      {activePin && (
      <div className="flex flex-wrap items-center gap-1 font-mono text-[9px]">
        {(
          [
            { id: "NEWS", label: `📰 Local Press (${data?.localNews.length ?? 0})` },
            { id: "WEATHER", label: "🌦️ Weather & Flood" },
            { id: "RELIEF", label: `🇺🇳 UN & Rural (${data?.reliefReports.length ?? 0})` },
            { id: "INFRA", label: `🏥 15km Map & Infra (${data?.neighbors15km.length ?? 0})` },
            { id: "HERITAGE", label: "📜 Heritage" },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg border px-2 py-1 font-bold transition ${
              tab === t.id
                ? "border-amber-400 bg-amber-500/20 text-amber-100"
                : "border-white/10 bg-white/5 text-slate-300 hover:text-white"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>
      )}

      {data && (
        <div className="rounded-xl border border-white/10 bg-slate-950/75 p-3">
          {tab === "NEWS" && (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {data.localNews.length === 0 ? (
                <p className="font-mono text-[10px] text-slate-400">
                  No recent press mentions for {data.target.village} — check UN &amp; Rural or Weather &amp; Flood tabs for live field telemetry.
                </p>
              ) : (
                data.localNews.map((n, i) => (
                  <button
                    key={`${n.url}-${i}`}
                    type="button"
                    onClick={() =>
                      onOpenReader
                        ? onOpenReader({
                            title: n.title,
                            source: n.source,
                            url: n.url,
                            subtitle: `${data.target.village}, ${data.target.state} · ${n.publishedAt || "Live"}`,
                          })
                        : window.open(n.url, "_blank", "noopener,noreferrer")
                    }
                    className="flex w-full text-left items-start justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/80 px-2.5 py-2 hover:border-amber-400/50 transition"
                  >
                    <div className="min-w-0">
                      <span className="mr-1.5 rounded bg-amber-500/20 px-1 py-0.2 font-mono text-[8px] font-bold text-amber-200">
                        {n.scopeTag}
                      </span>
                      <span className="text-xs font-semibold text-white">{n.title}</span>
                      <div className="mt-0.5 font-mono text-[8px] text-cyan-300">{n.source}</div>
                    </div>
                    <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" />
                  </button>
                ))
              )}
            </div>
          )}

          {tab === "WEATHER" && (
            <div className="grid grid-cols-2 gap-2 font-mono text-[10px] sm:grid-cols-4">
              <div className="rounded-lg bg-slate-900 p-2">
                <div className="text-[8px] text-slate-400">TEMP / HUMIDITY</div>
                <div className="font-bold text-white">
                  {data.weatherFlood.tempC ?? "--"}°C · {data.weatherFlood.humidity ?? "--"}%
                </div>
              </div>
              <div className="rounded-lg bg-slate-900 p-2">
                <div className="text-[8px] text-slate-400">RAIN PROB / 3D</div>
                <div className="font-bold text-cyan-300">
                  {data.weatherFlood.rainProb}% · {data.weatherFlood.rain3dMm}mm
                </div>
              </div>
              <div className="rounded-lg bg-slate-900 p-2">
                <div className="text-[8px] text-slate-400">RIVER / FLOOD</div>
                <div className="font-bold text-emerald-300">
                  {data.weatherFlood.floodRisk}
                  {data.weatherFlood.riverDischarge !== null
                    ? ` (${Math.round(data.weatherFlood.riverDischarge)} m³/s)`
                    : ""}
                </div>
              </div>
              <div className="rounded-lg bg-slate-900 p-2">
                <div className="text-[8px] text-slate-400">SOIL MOISTURE</div>
                <div className="font-bold text-amber-200">
                  {data.weatherFlood.soilMoist !== null
                    ? `${Math.round(data.weatherFlood.soilMoist * 100)}%`
                    : "Live"}
                </div>
              </div>
            </div>
          )}

          {tab === "RELIEF" && (
            <div className="space-y-1.5 max-h-56 overflow-y-auto pr-1">
              {data.reliefReports.length === 0 ? (
                <p className="font-mono text-[10px] text-slate-400">
                  No active humanitarian or rural crisis bulletins for {data.target.lga}, {data.target.state}.
                </p>
              ) : (
                data.reliefReports.map((r, i) => (
                  <a
                    key={`${r.url}-${i}`}
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-start justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/80 px-2.5 py-2 hover:border-cyan-400/50"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white">{r.title}</div>
                      <div className="font-mono text-[8px] text-emerald-300">{r.source}</div>
                    </div>
                    <ExternalLink className="h-3 w-3 shrink-0 text-slate-400" />
                  </a>
                ))
              )}
            </div>
          )}

          {tab === "INFRA" && (
            <div className="space-y-2 font-mono text-[9px]">
              <div className="text-cyan-300">
                15km Radius: 🏥 {data.infra15km.counts.health} Clinics · 🛒 {data.infra15km.counts.markets} Markets · 💧 {data.infra15km.counts.water} Water · 🏫 {data.infra15km.counts.schools} Schools
              </div>
              {data.neighbors15km.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {data.neighbors15km.map((n) => (
                    <span key={n.name} className="rounded bg-slate-900 px-2 py-0.5 text-slate-200">
                      {n.name} ({n.distKm}km)
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === "HERITAGE" && (
            <div className="space-y-2">
              {data.heritage.length === 0 ? (
                <p className="font-mono text-[10px] text-slate-400">
                  Resolved {data.target.village}, {data.target.lga} ({data.target.lat.toFixed(4)}°N, {data.target.lng.toFixed(4)}°E · {data.target.precision}).
                </p>
              ) : (
                data.heritage.map((h) => (
                  <a
                    key={h.title}
                    href={h.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block rounded-lg border border-white/10 bg-slate-900/80 p-2.5 hover:border-amber-400/50"
                  >
                    <div className="font-mono text-[10px] font-bold text-amber-300">{h.title}</div>
                    <p className="mt-0.5 text-xs text-slate-200">{h.extract}</p>
                  </a>
                ))
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
