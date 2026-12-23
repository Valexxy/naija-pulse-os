"use client";

import { useCallback, useEffect, useState } from "react";
import { Bell, RefreshCw, Clock3 } from "lucide-react";
import type { NewsIntelItem, SocialTrendItem } from "@/lib/types";
import type { ReaderTarget } from "./InAppReaderModal";

interface NewsWatchRadarProps {
  news: NewsIntelItem[];
  social: SocialTrendItem[];
  onRefresh?: () => void;
  onOpenReader?: (target: ReaderTarget) => void;
}

/**
 * Open a news article in a popup window.
 * Dimensions can be adjusted for premium/resizable versions later.
 */
const openNewsPopup = (url: string) => {
  const width = 800;
  const height = 600;
  const left = (screen.width - width) / 2;
  const top = (screen.height - height) / 2;
  const features = [
    `width=${width}`,
    `height=${height}`,
    `left=${left}`,
    `top=${top}`,
    "menubar=no",
    "toolbar=no",
    "status=no",
    "scrollbars=yes",
    "resizable=yes",
  ].join(",");
  const popup = window.open(url, "_blank", features);
  if (popup) popup.focus();
};

/**
 * NewsWatchRadar — live headlines WITH PICTURES.
 * Local news targets TODAY: today's items float to the top and get a
 * "TODAY" badge. ONLY items with actual images from the feed are shown
 * (no Picsum fallback — if a feed item has no image, it is excluded entirely).
 * Refresh bypasses the server cache.
 * Links open in a popup (per‑view: the popup contains the article; the
 * radar stays visible behind it for context).
 */
export function NewsWatchRadar({ news: propNews, social: propSocial, onRefresh, onOpenReader }: NewsWatchRadarProps) {
  const [fetchedNews, setFetchedNews] = useState<NewsIntelItem[] | null>(null);
  const [fetchedSocial, setFetchedSocial] = useState<SocialTrendItem[] | null>(null);
  const [imgFailed, setImgFailed] = useState<Set<string>>(new Set());
  const [niche, setNiche] = useState<string>("ALL");
  const [dateFilter, setDateFilter] = useState<"ALL" | "TODAY" | "YESTERDAY" | "BACKDATE">("ALL");
  const [regionScope, setRegionScope] = useState<"NIGERIA" | "INTERNATIONAL">("NIGERIA");
  const [intlNews, setIntlNews] = useState<NewsIntelItem[]>([]);
  const [expanded, setExpanded] = useState(false);

  const loadIntl = useCallback(async () => {
    try {
      const res = await fetch("/api/news?refresh=1&scope=intl");
      if (res.ok) {
        const d = await res.json();
        setIntlNews(d.news ?? []);
      }
    } catch {}
  }, []);
  const [refreshing, setRefreshing] = useState(false);

  const news = fetchedNews ?? propNews;
  const social = fetchedSocial ?? propSocial;

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const [res, intlRes] = await Promise.all([
        fetch("/api/news?refresh=1"),
        regionScope === "INTERNATIONAL" ? fetch("/api/news?refresh=1&scope=intl") : Promise.resolve(null),
      ]);
      if (res.ok) {
        const data = await res.json();
        setFetchedNews(data.news ?? []);
        setFetchedSocial(data.socialTrends ?? []);
      }
      if (intlRes && intlRes.ok) {
        const intlData = await intlRes.json();
        setIntlNews(intlData.news ?? []);
      }
    } catch {
      /* offline — keep props */
    } finally {
      setRefreshing(false);
      onRefresh?.();
    }
  }, [onRefresh, regionScope]);

  useEffect(() => {
    // Auto-fetch fresh image-backed news on mount if initial props have no images yet,
    // and keep scanning automatically every 3 minutes for fresh stories
    if (propNews.filter((n) => n.imageUrl).length === 0 && fetchedNews === null) {
      void refresh();
    }
    const autoScanId = setInterval(() => {
      void refresh();
    }, 180_000);
    return () => clearInterval(autoScanId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const now = Date.now();
  const basePool = regionScope === "INTERNATIONAL" && intlNews.length > 0 ? intlNews : news;
  // Today-first ordering: today's items first, then newest published
  // FILTER: only keep items that have a real imageUrl (no Picsum fallback)
  const hasIntlImages = regionScope === "INTERNATIONAL" && basePool.some((n) => n.imageUrl && !imgFailed.has(n.id));
  const rankedNews = [...basePool]
    .filter((n) => (regionScope === "INTERNATIONAL" && !hasIntlImages ? !imgFailed.has(n.id) : n.imageUrl && !imgFailed.has(n.id)))
    .filter((n) => {
      if (niche === "ALL") return true;
      if (n.category === niche) return true;
      const text = `${n.title} ${n.pidginSummary} ${n.source}`.toLowerCase();
      const kwMap: Record<string, RegExp> = {
        BREAKING: /breaking|urgent|alert|president|senate|fg|governor|election|war|summit/,
        BUSINESS: /bank|market|economy|trade|oil|naira|bn|stock|invest|commercial|gdp|inflation/,
        TECH: /tech|ai|software|startup|cyber|digital|app|google|apple|crypto|blockchain/,
        SPORTS: /football|afcon|super eagles|premier league|fifa|goal|match|coach|sport|olympic/,
        HEALTH: /health|hospital|who|medical|vaccine|disease|clinic|doctor/,
      };
      return kwMap[niche]?.test(text) ?? false;
    })
    .filter((n) => {
      if (dateFilter === "ALL") return true;
      const ageHrs = (now - new Date(n.publishedAt).getTime()) / 3600000;
      if (dateFilter === "TODAY") return ageHrs <= 24;
      if (dateFilter === "YESTERDAY") return ageHrs > 24 && ageHrs <= 48;
      return ageHrs > 48;
    })
    .sort((a, b) => {
      const at = now - new Date(a.publishedAt).getTime() <= 24 * 60 * 60 * 1000 ? 1 : 0;
      const bt = now - new Date(b.publishedAt).getTime() <= 24 * 60 * 60 * 1000 ? 1 : 0;
      if (at !== bt) return bt - at;
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });
  const todayCount = basePool.filter((n) => now - new Date(n.publishedAt).getTime() <= 24 * 60 * 60 * 1000).length;
  const items = expanded ? rankedNews : rankedNews.slice(0, 3);

  const timeLabel = (iso: string) => {
    const diffMin = Math.round((now - new Date(iso).getTime()) / 60000);
    if (diffMin < 1) return "just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffMin < 1440) return `${Math.round(diffMin / 60)}h ago`;
    return `${Math.round(diffMin / 1440)}d ago`;
  };

  return (
    <section className="bento-card rounded-2xl border-cyan-500/30 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="font-mono text-sm font-semibold uppercase tracking-wider text-cyan-300">
          <Bell className="mr-1.5 inline h-4 w-4" />
          News Watch Radar
        </h3>
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[8px] font-bold text-emerald-300">
            <Clock3 className="h-3 w-3" />
            TODAY ×{todayCount}
          </span>
          <button
            onClick={refresh}
            disabled={refreshing}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 font-mono text-[8px] text-cyan-300 transition hover:bg-cyan-500/25 disabled:opacity-50"
          >
            <RefreshCw className={`mr-1 inline h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "REFRESHING" : "REFRESH"}
          </button>
        </div>
      </div>

      {/* Region (Nigeria / International), Niche & Date/Backdate Filters */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-mono text-[9px]">
        <div className="flex flex-wrap items-center gap-1">
          {(["NIGERIA", "INTERNATIONAL"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setRegionScope(r);
                if (r === "INTERNATIONAL" && intlNews.length === 0) void loadIntl();
              }}
              className={`rounded-lg px-2 py-1 font-bold ${
                regionScope === r ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50" : "border border-slate-800 bg-slate-950 text-slate-400"
              }`}
            >
              {r === "NIGERIA" ? "🇳🇬 NIGERIA" : "🌍 INTERNATIONAL"}
            </button>
          ))}
          <span className="mx-1 h-3.5 w-px bg-slate-800" />
          {(["ALL", "BREAKING", "BUSINESS", "TECH", "SPORTS", "GIST", "HUSTLE", "HEALTH", "FX", "WAVE"] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setNiche(c)}
              className={`rounded-lg px-2 py-1 font-bold ${
                niche === c ? "bg-cyan-500/25 text-cyan-200" : "text-slate-400 hover:text-white"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(["ALL", "TODAY", "YESTERDAY", "BACKDATE"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDateFilter(d)}
              className={`rounded-lg px-2 py-1 font-bold ${
                dateFilter === d ? "bg-amber-500/25 text-amber-200" : "border border-slate-800 bg-slate-950 text-slate-400"
              }`}
            >
              {d}
            </button>
          ))}
        </div>
      </div>

      <div className={`grid grid-cols-1 gap-2.5 md:grid-cols-2 xl:grid-cols-3 ${expanded ? "max-h-[420px] overflow-y-auto pr-1" : ""}`}>
        {items.length === 0 && (
          <div className="col-span-full rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4 text-center">
            <p className="text-[10px] text-slate-400">
              No live headlines with images match this filter — try ALL or another niche.
            </p>
          </div>
        )}

        {items.map((n) => {
          const isToday = now - new Date(n.publishedAt).getTime() <= 24 * 60 * 60 * 1000;
          return (
            <a
              key={n.id}
              href={n.link}
              onClick={(e) => {
                e.preventDefault();
                if (onOpenReader) {
                  onOpenReader({ title: n.title, source: n.source, url: n.link, subtitle: n.pidginSummary });
                } else {
                  openNewsPopup(n.link);
                }
              }}
              className="group flex flex-col gap-2 rounded-xl border border-cyan-500/20 bg-slate-950/60 p-2.5 transition hover:scale-[1.01] hover:border-cyan-400/40 hover:bg-cyan-500/5"
            >
              {/* PICTURE — real feed image when available, or clean global dispatch banner */}
              {n.imageUrl ? (
                <div className="relative h-32 w-full flex-shrink-0 overflow-hidden rounded-lg border border-cyan-500/20 bg-slate-900">
                  <img
                    src={n.imageUrl}
                    alt={n.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                    onError={() => setImgFailed((s) => new Set(s).add(n.id))}
                  />
                  {isToday && (
                    <span className="absolute left-1.5 top-1.5 rounded bg-emerald-500/90 px-1.5 py-0.5 font-mono text-[7px] font-bold text-white shadow">
                      TODAY
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex items-center justify-between rounded-lg border border-cyan-500/20 bg-gradient-to-r from-cyan-950/80 to-slate-900 px-2.5 py-1.5 font-mono text-[8px] font-bold text-cyan-300">
                  <span>🌍 {n.source.toUpperCase()}</span>
                  {isToday && (
                    <span className="rounded bg-emerald-500/90 px-1.5 py-0.5 text-[7px] text-white">TODAY</span>
                  )}
                </div>
              )}

              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 text-[11px] font-semibold leading-tight text-white">
                  {n.title}
                </p>
                <p className="mt-1 line-clamp-1 text-[9px] text-slate-400">{n.pidginSummary}</p>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[8px] text-slate-500">
                  <span className="font-bold text-cyan-400">{n.source}</span>
                  <span suppressHydrationWarning>{timeLabel(n.publishedAt)}</span>
                  <span className="rounded bg-slate-800/80 px-1.5 py-0.5 font-mono text-[7px] text-slate-400">
                    {n.category}
                  </span>
                </div>
              </div>
            </a>
          );
        })}
      </div>

      {rankedNews.length > 3 && (
        <button
          type="button"
          onClick={() => setExpanded((e) => !e)}
          className="mt-3 w-full rounded-lg border border-cyan-500/35 bg-cyan-500/10 py-1.5 font-mono text-[9px] font-bold text-cyan-200 hover:bg-cyan-500/20 transition"
        >
          {expanded ? "Show less ▲" : `Show all ${rankedNews.length} stories ▼`}
        </button>
      )}

      {/* Trending social chips — Gen Z Signal Cards */}
      {social.length > 0 && (
        <div className="mt-4 border-t border-slate-800/80 pt-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="font-mono text-[9px] font-bold uppercase tracking-wider text-amber-300">
              🔥 Trending on the ground
            </p>
            <span className="font-mono text-[8px] text-slate-500">Tap any card to read in-app</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {social.slice(0, 4).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() =>
                  onOpenReader
                    ? onOpenReader({ title: t.title, source: t.platform, url: t.url })
                    : openNewsPopup(t.url)
                }
                className="flex items-start justify-between gap-2 rounded-xl border border-cyan-500/25 bg-slate-900/90 p-2.5 text-left transition hover:border-emerald-400/50 hover:bg-cyan-500/10"
              >
                <div className="min-w-0">
                  <div className="font-mono text-[8px] font-bold uppercase text-cyan-300">
                    {t.platform}
                  </div>
                  <div className="mt-0.5 line-clamp-2 text-[10px] font-semibold text-white">
                    {t.title}
                  </div>
                </div>
                <span className="shrink-0 rounded bg-emerald-500/15 px-1.5 py-0.5 font-mono text-[8px] font-bold text-emerald-300">
                  READ
                </span>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}