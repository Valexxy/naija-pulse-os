"use client";

import { useEffect, useState } from "react";
import { ReaderTarget } from "./InAppReaderModal";

interface IntelItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
  tag: string;
}

interface HistoricalNewsItem {
  id: string;
  title: string;
  link: string;
  pubDate: string;
  source: string;
  tag: string;
  category: string;
  heatScore: number;
  pidginSummary: string;
  agent: string;
}

export function NigeriaLiveIntelHub({
  state,
  city,
  onOpenReader,
}: {
  state: string;
  city: string;
  onOpenReader: (target: ReaderTarget) => void;
}) {
  const [tab, setTab] = useState<"gridFuel" | "gdeltFires" | "portsTransit" | "marketPrices" | "history">("gridFuel");
  const [data, setData] = useState<{
    gridFuel: IntelItem[];
    gdeltFires: IntelItem[];
    portsTransit: IntelItem[];
    marketPrices: IntelItem[];
  }>({ gridFuel: [], gdeltFires: [], portsTransit: [], marketPrices: [] });
  const [historyData, setHistoryData] = useState<HistoricalNewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyDays, setHistoryDays] = useState(7);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(`/api/nigeria-live?state=${encodeURIComponent(state)}&city=${encodeURIComponent(city)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d) setData(d);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [state, city]);

  const fetchHistory = async (days: number) => {
    setHistoryLoading(true);
    try {
      const res = await fetch(`/api/news/history?state=${encodeURIComponent(state)}&city=${encodeURIComponent(city)}&days=${days}&limit=50`);
      if (res.ok) {
        const d = await res.json();
        setHistoryData(d.items || []);
      }
    } catch {}
    setHistoryLoading(false);
  };

  useEffect(() => {
    if (tab === "history") {
      fetchHistory(historyDays);
    }
  }, [tab, historyDays, state, city]);

  const items = tab === "history" ? historyData : (data[tab] ?? []);
  const tabConfigs = [
    { id: "gridFuel", label: `⚡ GRID & FUEL (${data.gridFuel.length})` },
    { id: "gdeltFires", label: `🛰️ GDELT & NASA (${data.gdeltFires.length})` },
    { id: "portsTransit", label: `🚢 PORTS & TRANSIT (${data.portsTransit.length})` },
    { id: "marketPrices", label: `🛒 MARKET (${data.marketPrices.length})` },
    { id: "history", label: `📜 7-DAY HISTORY (${historyData.length})` },
  ] as const;

  return (
    <section id="sec-nigeria-live" className="bento-card rounded-2xl border-emerald-500/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
        <div>
          <h2 className="text-xs font-extrabold tracking-widest text-emerald-300 uppercase">
            ⚡ NIGERIA LIVE INFRASTRUCTURE · {city.toUpperCase()} FIRST
          </h2>
          <p className="text-[11px] text-slate-400">
            TCN Power Grid, Fuel/PMS, GDELT &amp; NASA Satellite Alerts, Ports/Airports &amp; Market Prices
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {tabConfigs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase tracking-wider transition ${
                tab === t.id
                  ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/50"
                  : "bg-slate-900/70 text-slate-400 border border-slate-700/60"
              }`}
            >
              {t.label}
            </button>
          ))}
          {tab === "history" && (
            <select
              value={historyDays}
              onChange={(e) => {
                setHistoryDays(parseInt(e.target.value, 10));
              }}
              className="ml-2 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-mono text-cyan-300 focus:border-emerald-400 focus:outline-none"
            >
              <option value={1}>1 Day</option>
              <option value={3}>3 Days</option>
              <option value={7}>7 Days</option>
              <option value={14}>14 Days</option>
              <option value={30}>30 Days</option>
            </select>
          )}
        </div>
      </div>

      {tab === "history" && historyLoading ? (
        <div className="text-xs text-slate-400 py-4 text-center">
          Fetching {historyDays}-day historical news for {city}...
        </div>
      ) : loading ? (
        <div className="text-xs text-slate-400 py-4 text-center">
          Syncing live Nigerian infrastructure feeds for {city}...
        </div>
      ) : items.length === 0 ? (
        <div className="text-xs text-slate-400 py-4 text-center">
          No live updates returned for this category right now.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {items.slice(0, 8).map((item, i) => {
            const isHistory = tab === "history";
            const histItem = item as HistoricalNewsItem;
            const intelItem = item as IntelItem;
            return (
              <button
                key={isHistory ? histItem.id : i}
                type="button"
                onClick={() =>
                  onOpenReader({
                    title: isHistory ? histItem.title : intelItem.title,
                    source: isHistory ? histItem.source : intelItem.source,
                    url: isHistory ? histItem.link : intelItem.link,
                    subtitle: isHistory
                      ? `${histItem.agent} · HEAT ${histItem.heatScore} · ${histItem.category}`
                      : `${intelItem.tag} · ${intelItem.pubDate}`,
                  })
                }
                className="rounded-xl border border-slate-700/60 bg-slate-900/70 p-3 text-left hover:border-emerald-400/50 transition flex flex-col justify-between gap-1.5"
              >
                <div className="text-xs font-bold text-white line-clamp-2">{isHistory ? histItem.title : intelItem.title}</div>
                <div className="flex items-center justify-between text-[10px] text-slate-400">
                  <span className="text-emerald-300 font-semibold">{isHistory ? histItem.source : intelItem.source}</span>
                  <span className="text-cyan-300 font-mono">READ IN-APP</span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
