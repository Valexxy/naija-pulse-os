"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { get as idbGet, set as idbSet } from "idb-keyval";
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Bell,
  Brain,
  Clock,
  Compass,
  MapPin,
  RefreshCw,
  ShieldAlert,
  TrendingUp,
} from "lucide-react";

const STATE_EMERGENCY: Record<string, { police: string; fire: string; road: string }> = {
  Lagos: { police: "112 / 767", fire: "112 / 08033235890", road: "122" },
  "FCT Abuja": { police: "112 / 08032003913", fire: "112 / 08032003557", road: "122" },
  Anambra: { police: "112 / 07039194332", fire: "112 / 08037029671", road: "122" },
  Rivers: { police: "112 / 08032003514", fire: "112 / 08033106635", road: "122" },
  Oyo: { police: "112 / 08081768614", fire: "112 / 08067397732", road: "122" },
  Kano: { police: "112 / 08032419754", fire: "112 / 08033489050", road: "122" },
  Enugu: { police: "112 / 08032003702", fire: "112 / 08037864995", road: "122" },
  Delta: { police: "112 / 08036684974", fire: "112 / 08037272276", road: "122" },
  Ogun: { police: "112 / 08081770416", fire: "112 / 08035048505", road: "122" },
  Edo: { police: "112 / 08037646272", fire: "112 / 08035050045", road: "122" },
};

const ALL_STATES = [
  "Abia","Adamawa","Akwa Ibom","Anambra","Bauchi","Bayelsa","Benue","Borno","Cross River",
  "Delta","Ebonyi","Edo","Ekiti","Enugu","FCT Abuja","Gombe","Imo","Jigawa","Kaduna","Kano",
  "Katsina","Kebbi","Kogi","Kwara","Lagos","Nasarawa","Niger","Ogun","Ondo","Osun","Oyo",
  "Plateau","Rivers","Sokoto","Taraba","Yobe","Zamfara",
];

type BrainSnapshot = {
  lastVisitAt: number;
  lastCity: string;
  lastState: string;
  lastTempC: number | null;
  lastAqi: number | null;
  lastUsdNgn: number | null;
  visitCount: number;
};

type WatchedFeed = {
  state: string;
  city: string;
  tempC: number | null;
  usAqi: number | null;
  headlines: Array<{
    title: string;
    source: string;
    url: string;
    timeAgo?: string;
  }>;
  updatedAt: string;
  loading?: boolean;
};

const BRAIN_KEY = "np_brain_session_v2";
const WATCH_IDB_KEY = "np_watched_locs_v2";
const SESSION_FLAG = "np_session_booted_v2";

function formatAgo(ms: number): string {
  const mins = Math.max(1, Math.round(ms / 60000));
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.round(hrs / 24);
  return `${days}d ago`;
}

export function EmergencyAndMemoryHub({
  activeState,
  activeCity,
  tempC = null,
  aqi = null,
  usdNgn = null,
  localNewsCount = 0,
  username = null,
  onSelectLocation,
  onOpenReader,
}: {
  activeState: string;
  activeCity: string;
  tempC?: number | null;
  aqi?: number | null;
  usdNgn?: number | null;
  localNewsCount?: number;
  username?: string | null;
  onSelectLocation: (state: string) => void;
  onOpenReader?: (target: { title: string; source: string; url: string; subtitle?: string }) => void;
}) {
  const [prevSnap, setPrevSnap] = useState<BrainSnapshot | null>(null);
  const [visitNum, setVisitNum] = useState<number>(1);
  const [watched, setWatched] = useState<string[]>([]);
  const [watchFeeds, setWatchFeeds] = useState<Record<string, WatchedFeed>>({});
  const [collapsedWatch, setCollapsedWatch] = useState<Record<string, boolean>>({});
  const [watchLoading, setWatchLoading] = useState(false);
  const [pickState, setPickState] = useState("Lagos");
  const [showEmergency, setShowEmergency] = useState(false);
  const bootedRef = useRef(false);

  // Load previous session snapshot + watched locations from IndexedDB ONCE per tab boot
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const idbWatch = await idbGet<string[]>(WATCH_IDB_KEY);
        if (!cancelled && Array.isArray(idbWatch) && idbWatch.length > 0) {
          setWatched(idbWatch.slice(0, 3));
        } else {
          const savedWatch = JSON.parse(localStorage.getItem("np_watched_locs") || "[]");
          if (!cancelled && Array.isArray(savedWatch)) setWatched(savedWatch.slice(0, 3));
        }
      } catch {}

      try {
        const stored = await idbGet<BrainSnapshot>(BRAIN_KEY);
        if (cancelled) return;
        const alreadyBooted = sessionStorage.getItem(SESSION_FLAG);
        if (stored) {
          setPrevSnap(stored);
          setVisitNum(alreadyBooted ? stored.visitCount : stored.visitCount + 1);
        }
        if (!alreadyBooted) {
          sessionStorage.setItem(SESSION_FLAG, String(Date.now()));
          bootedRef.current = true;
        }
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist current telemetry into IndexedDB cleanly when live metrics settle
  useEffect(() => {
    const timer = setTimeout(() => {
      const next: BrainSnapshot = {
        lastVisitAt: Date.now(),
        lastCity: activeCity,
        lastState: activeState,
        lastTempC: tempC,
        lastAqi: aqi,
        lastUsdNgn: usdNgn,
        visitCount: visitNum,
      };
      idbSet(BRAIN_KEY, next).catch(() => {});
    }, 2500);
    return () => clearTimeout(timer);
  }, [activeCity, activeState, tempC, aqi, usdNgn, visitNum]);

  // Concurrent multi-location live event monitor (up to 3 watched locations)
  const refreshWatchedFeeds = useCallback(async (statesToFetch: string[]) => {
    if (statesToFetch.length === 0) {
      setWatchFeeds({});
      return;
    }
    setWatchLoading(true);
    try {
      const results = await Promise.allSettled(
        statesToFetch.slice(0, 3).map(async (st) => {
          const res = await fetch(`/api/location-intel?state=${encodeURIComponent(st)}`);
          if (!res.ok) throw new Error(`HTTP ${res.status}`);
          const d = (await res.json()) as {
            state?: string;
            city?: string;
            weather?: { temperatureC?: number | null };
            airQuality?: { usAqi?: number | null };
            localNews?: Array<{ title: string; source: string; url: string; timeAgo?: string }>;
          };
          return {
            state: st,
            city: d.city || st,
            tempC: d.weather?.temperatureC ?? null,
            usAqi: d.airQuality?.usAqi ?? null,
            headlines: (d.localNews ?? []).slice(0, 20).map((n) => ({
              title:
                n.source && n.title.endsWith(` - ${n.source}`)
                  ? n.title.slice(0, -(` - ${n.source}`).length)
                  : n.title,
              source: n.source,
              url: n.url,
              timeAgo: n.timeAgo,
            })),
            updatedAt: new Date().toLocaleTimeString("en-NG", {
              timeZone: "Africa/Lagos",
              hour: "2-digit",
              minute: "2-digit",
              hour12: false,
            }),
          } satisfies WatchedFeed;
        })
      );

      setWatchFeeds((prev) => {
        const next = { ...prev };
        for (const r of results) {
          if (r.status === "fulfilled") {
            next[r.value.state] = r.value;
          }
        }
        return next;
      });
    } finally {
      setWatchLoading(false);
    }
  }, []);

  useEffect(() => {
    if (watched.length === 0) return;
    refreshWatchedFeeds(watched);
    const interval = setInterval(() => refreshWatchedFeeds(watched), 300_000);
    return () => clearInterval(interval);
  }, [watched, refreshWatchedFeeds]);

  const addWatch = () => {
    if (watched.includes(pickState) || watched.length >= 3) return;
    const next = [...watched, pickState].slice(0, 3);
    setWatched(next);
    idbSet(WATCH_IDB_KEY, next).catch(() => {});
    try {
      localStorage.setItem("np_watched_locs", JSON.stringify(next));
    } catch {}
  };

  const removeWatch = (st: string) => {
    const next = watched.filter((s) => s !== st);
    setWatched(next);
    idbSet(WATCH_IDB_KEY, next).catch(() => {});
    try {
      localStorage.setItem("np_watched_locs", JSON.stringify(next));
    } catch {}
  };

  const hour = new Date().getHours();
  const timeGreet = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  const handleTag = username ? `@${username.replace(/^@/, "")}` : "Scout";
  const elapsedMs = prevSnap ? Date.now() - prevSnap.lastVisitAt : 0;
  const hasRealGap = Boolean(prevSnap && elapsedMs > 120_000);
  const locationChanged = Boolean(
    prevSnap &&
      prevSnap.lastCity &&
      prevSnap.lastCity.toLowerCase() !== activeCity.toLowerCase()
  );

  const tempDelta =
    prevSnap?.lastTempC != null && tempC != null
      ? Number((tempC - prevSnap.lastTempC).toFixed(1))
      : null;
  const fxDelta =
    prevSnap?.lastUsdNgn != null && usdNgn != null
      ? Number((usdNgn - prevSnap.lastUsdNgn).toFixed(2))
      : null;

  const em = STATE_EMERGENCY[activeState] || { police: "112", fire: "112", road: "122" };

  return (
    <section
      id="sec-emergency"
      className="bento-card rounded-2xl border-cyan-500/25 p-3.5 space-y-3"
    >
      {/* Top Row: Session Brain Greeting + Emergency Trigger */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2 py-1 font-mono text-[10px] font-bold text-cyan-300">
            <Brain className="h-3.5 w-3.5" />
            SESSION BRAIN · IDB
          </span>
          <span className="text-sm sm:text-base font-extrabold tracking-tight text-white">
            {timeGreet}, {handleTag}
          </span>
          <span className="font-mono text-[10px] text-slate-400">
            {hasRealGap && prevSnap
              ? `Last visit ${formatAgo(elapsedMs)} in ${prevSnap.lastCity}, ${prevSnap.lastState}`
              : `Live session #${visitNum} · Locked on ${activeCity}, ${activeState}`}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowEmergency((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-rose-400/50 bg-rose-500/15 px-2.5 py-1 font-mono text-[10px] font-extrabold text-rose-200 transition hover:bg-rose-500/25"
        >
          <ShieldAlert className="h-3.5 w-3.5 text-rose-400" />
          {activeState.toUpperCase()} EMERGENCY {showEmergency ? "▲" : "▼"}
        </button>
      </div>

      {/* Rich Non-Repetitive Brief Grid */}
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-950/75 px-3 py-2">
          <div className="flex items-center gap-1.5 font-mono text-[9px] font-bold text-cyan-300 uppercase">
            <Compass className="h-3 w-3" />
            LOCATION CONTEXT
          </div>
          <p className="mt-1 text-xs font-semibold text-white">
            {locationChanged && prevSnap
              ? `${prevSnap.lastCity} → ${activeCity}`
              : `${activeCity}, ${activeState}`}
          </p>
          <p className="font-mono text-[9px] text-slate-400">
            {locationChanged ? "Position shifted since last check" : "Pinpoint active & synced"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/75 px-3 py-2">
          <div className="flex items-center gap-1.5 font-mono text-[9px] font-bold text-amber-300 uppercase">
            <Activity className="h-3 w-3" />
            CLIMATE &amp; AIR DELTA
          </div>
          <p className="mt-1 font-mono text-xs font-semibold text-white tabular-nums">
            {tempC != null ? `${tempC}°C` : "Syncing..."}
            {tempDelta !== null && tempDelta !== 0
              ? ` (${tempDelta > 0 ? "+" : ""}${tempDelta}°C)`
              : ""}
            {aqi != null ? ` · AQI ${aqi}` : ""}
          </p>
          <p className="font-mono text-[9px] text-slate-400">
            {aqi != null && aqi > 150 ? "High dust/haze — mask advised" : "Open-Meteo live telemetry"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/75 px-3 py-2">
          <div className="flex items-center gap-1.5 font-mono text-[9px] font-bold text-emerald-300 uppercase">
            <TrendingUp className="h-3 w-3" />
            USD / NGN PULSE
          </div>
          <p className="mt-1 font-mono text-xs font-semibold text-white tabular-nums">
            {usdNgn != null
              ? `₦${usdNgn.toLocaleString("en-NG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
              : "Syncing..."}
            {fxDelta !== null && Math.abs(fxDelta) >= 0.05
              ? ` (${fxDelta > 0 ? "+" : ""}₦${fxDelta})`
              : ""}
          </p>
          <p className="font-mono text-[9px] text-slate-400">
            {fxDelta !== null && Math.abs(fxDelta) >= 0.05 ? "Moved since last visit" : "Steady vs last snapshot"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/75 px-3 py-2">
          <div className="flex items-center gap-1.5 font-mono text-[9px] font-bold text-violet-300 uppercase">
            <Clock className="h-3 w-3" />
            LOCAL BRIEF
          </div>
          <p className="mt-1 font-mono text-xs font-semibold text-white tabular-nums">
            {localNewsCount} {activeState} headlines · {watched.length}/3 watched
          </p>
          <p className="font-mono text-[9px] text-slate-400">
            IndexedDB local memory (0 tracking)
          </p>
        </div>
      </div>

      {showEmergency && (
        <div className="grid grid-cols-1 gap-2 rounded-xl border border-rose-500/30 bg-rose-950/20 p-2.5 text-xs sm:grid-cols-3">
          <a href={`tel:${em.police.split(" ")[0]}`} className="rounded-lg border border-rose-500/20 bg-slate-900/80 p-2 hover:border-rose-400">
            <div className="text-[10px] font-bold text-rose-300">🚓 POLICE / CONTROL ({activeState})</div>
            <div className="font-mono font-bold text-white">{em.police}</div>
          </a>
          <a href={`tel:${em.fire.split(" ")[0]}`} className="rounded-lg border border-amber-500/20 bg-slate-900/80 p-2 hover:border-amber-400">
            <div className="text-[10px] font-bold text-amber-300">🚒 FIRE SERVICE ({activeState})</div>
            <div className="font-mono font-bold text-white">{em.fire}</div>
          </a>
          <a href={`tel:${em.road}`} className="rounded-lg border border-emerald-500/20 bg-slate-900/80 p-2 hover:border-emerald-400">
            <div className="text-[10px] font-bold text-emerald-300">🚑 FRSC / AMBULANCE (ALL STATES)</div>
            <div className="font-mono font-bold text-white">{em.road} / 112</div>
          </a>
        </div>
      )}

      {/* Multi-Location Live Event Monitor Controls (Max 3 States) */}
      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          <span className="inline-flex items-center gap-1 font-bold text-cyan-300">
            <Bell className="h-3 w-3 text-cyan-400" />
            LIVE WATCH MONITOR ({watched.length}/3):
          </span>
          <select
            value={pickState}
            onChange={(e) => setPickState(e.target.value)}
            className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-slate-200"
          >
            {ALL_STATES.map((s) => (
              <option key={s} value={s}>{s}</option>
            ))}
          </select>
          <button
            type="button"
            disabled={watched.length >= 3 || watched.includes(pickState)}
            onClick={addWatch}
            className="rounded border border-cyan-400/40 bg-cyan-500/20 px-2 py-0.5 font-bold text-cyan-200 hover:bg-cyan-500/30 disabled:opacity-40"
          >
            + MONITOR
          </button>
          {watched.length === 0 && (
            <span className="inline-flex items-center gap-1 text-slate-500">
              <AlertTriangle className="h-3 w-3" /> Add up to 3 states to monitor live events simultaneously
            </span>
          )}
        </div>

        {watched.length > 0 && (
          <button
            type="button"
            onClick={() => refreshWatchedFeeds(watched)}
            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[9px] font-bold text-cyan-300 hover:border-cyan-400/50"
          >
            <RefreshCw className={`h-2.5 w-2.5 ${watchLoading ? "animate-spin" : ""}`} />
            REFRESH WATCH
          </button>
        )}
      </div>

      {/* Live Side-by-Side Event Cards for Watched Locations */}
      {watched.length > 0 && (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-3">
          {watched.map((st) => {
            const feed = watchFeeds[st];
            return (
              <div
                key={st}
                className="rounded-xl border border-cyan-500/25 bg-slate-950/85 p-2.5 flex flex-col justify-between gap-2"
              >
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <MapPin className="h-3 w-3 shrink-0 text-cyan-400" />
                    <span className="truncate font-mono text-[11px] font-bold text-white uppercase">
                      {st}
                    </span>
                    {feed?.tempC != null && (
                      <span className="rounded bg-slate-800 px-1.5 py-0.2 font-mono text-[9px] text-amber-300 tabular-nums">
                        {feed.tempC}°C{feed.usAqi != null ? ` · AQI ${feed.usAqi}` : ""}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    {feed && (
                      <span className="font-mono text-[8px] text-slate-400 tabular-nums">
                        {feed.headlines.length}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setCollapsedWatch((prev) => ({ ...prev, [st]: !prev[st] }))
                      }
                      className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 font-mono text-[8px] font-bold text-slate-300 hover:text-white"
                      title="Collapse or expand feed"
                    >
                      {collapsedWatch[st] ? "▼" : "▲"}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectLocation(st)}
                      className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[8px] font-bold text-cyan-300 hover:bg-cyan-500/30"
                      title="Switch main dashboard to this location"
                    >
                      LOCK
                    </button>
                    <button
                      type="button"
                      onClick={() => removeWatch(st)}
                      className="rounded px-1 py-0.5 font-mono text-[9px] text-slate-400 hover:text-rose-300"
                      title="Remove from watch monitor"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                {!collapsedWatch[st] && (
                <div className="max-h-[250px] space-y-1.5 overflow-y-auto pr-1">
                  {!feed ? (
                    <p className="font-mono text-[9px] text-slate-500 animate-pulse">
                      Syncing live events for {st}...
                    </p>
                  ) : feed.headlines.length === 0 ? (
                    <p className="font-mono text-[9px] text-slate-500">
                      No breaking headlines in {st} right now.
                    </p>
                  ) : (
                    feed.headlines.map((h, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() =>
                          onOpenReader?.({
                            title: h.title,
                            source: h.source,
                            url: h.url,
                            subtitle: `${st} Watch Monitor · ${h.timeAgo || "Live"}`,
                          })
                        }
                        className="group block w-full rounded-lg border border-slate-800/80 bg-slate-900/65 p-1.5 text-left transition hover:border-cyan-400/50"
                      >
                        <p className="line-clamp-2 text-[10px] font-medium leading-snug text-slate-200 group-hover:text-cyan-200">
                          {h.title}
                        </p>
                        <div className="mt-0.5 flex items-center justify-between font-mono text-[8px] text-slate-400">
                          <span className="text-cyan-300">{h.source}</span>
                          <span className="inline-flex items-center gap-0.5 text-emerald-400">
                            {h.timeAgo || "LIVE"}
                            <ArrowUpRight className="h-2.5 w-2.5" />
                          </span>
                        </div>
                      </button>
                    ))
                  )}
                </div>
                )}

                {feed && (
                  <div className="font-mono text-[8px] text-slate-500 text-right tabular-nums">
                    Synced {feed.updatedAt} WAT
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
