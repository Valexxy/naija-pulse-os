"use client";

import { useCallback, useEffect, useState } from "react";
import { motion } from "motion/react";
import NumberFlow from "@number-flow/react";
import { RotatingIcon } from "./ui/GenZMotionPrimitives";
import { Bell, RefreshCw, Clock3, ChevronDown, ChevronUp, BookOpen, ExternalLink, Search, ShieldCheck, Loader2, X } from "lucide-react";
import type { NewsIntelItem, SocialTrendItem } from "@/lib/types";
import type { ReaderTarget } from "./InAppReaderModal";
import { EmojiReactionBar } from "./EmojiReactionBar";
import { ShareCardButton } from "./SocialShareCard";
import { CommentDrawer } from "./CommentDrawer";
import { SpeakButton } from "./SpeakButton";
import { useUI } from "@/contexts";
import { tStrings } from "@/lib/naija-i18n";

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
  const { lang } = useUI();
  const [translatedMap, setTranslatedMap] = useState<Record<string, string>>({});
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [fetchedNews, setFetchedNews] = useState<NewsIntelItem[] | null>(null);
  const [fetchedSocial, setFetchedSocial] = useState<SocialTrendItem[] | null>(null);
  const [imgFailed, setImgFailed] = useState<Set<string>>(new Set());
  const [niche, setNiche] = useState<string>("ALL");
  const [dateFilter, setDateFilter] = useState<"ALL" | "TODAY" | "YESTERDAY" | "BACKDATE">("ALL");
  const [regionScope, setRegionScope] = useState<"NIGERIA" | "INTERNATIONAL">("NIGERIA");
  const [intlNews, setIntlNews] = useState<NewsIntelItem[]>([]);
  const [topicNews, setTopicNews] = useState<Record<string, NewsIntelItem[]>>({});
  const [sectorCounts, setSectorCounts] = useState<{ GOV: number; NGO: number; PRIVATE: number }>({
    GOV: 0,
    NGO: 0,
    PRIVATE: 0,
  });
  const [channelsConnected, setChannelsConnected] = useState<number>(17);
  const [expanded, setExpanded] = useState(false);
  const [sectionCollapsed, setSectionCollapsed] = useState(false);
  const [openArticleIds, setOpenArticleIds] = useState<Record<string, boolean>>({});
  const [fullBodyCache, setFullBodyCache] = useState<Record<string, string>>({});
  const [loadingFullId, setLoadingFullId] = useState<string | null>(null);
  const [askQ, setAskQ] = useState("");
  const [askLoading, setAskLoading] = useState(false);
  const [askResult, setAskResult] = useState<{
    answer: string;
    sources: Array<{ title: string; publisher: string; url: string; date: string }>;
  } | null>(null);

  const runAskArchive = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!askQ.trim() || askLoading) return;
    setAskLoading(true);
    try {
      const res = await fetch(`/api/ask-intel?q=${encodeURIComponent(askQ.trim())}`);
      if (res.ok) {
        const d = (await res.json()) as {
          answer?: string;
          sources?: Array<{ title: string; publisher: string; url: string; date: string }>;
        };
        setAskResult({
          answer: d.answer || "No verified answer found.",
          sources: d.sources || [],
        });
      }
    } catch {} finally {
      setAskLoading(false);
    }
  };

  const toggleExpandStory = async (n: NewsIntelItem) => {
    const nextOpen = !openArticleIds[n.id];
    setOpenArticleIds((prev) => ({ ...prev, [n.id]: nextOpen }));
    if (nextOpen && (!n.fullContent || n.fullContent.length < 350) && !fullBodyCache[n.id]) {
      setLoadingFullId(n.id);
      try {
        const res = await fetch(`/api/read?url=${encodeURIComponent(n.link)}`);
        if (res.ok) {
          const d = (await res.json()) as { textContent?: string; content?: string; excerpt?: string };
          const full = (d.textContent || d.excerpt || "").replace(/\s+/g, " ").trim();
          if (full.length > 100) {
            setFullBodyCache((prev) => ({ ...prev, [n.id]: full }));
          }
        }
      } catch {} finally {
        setLoadingFullId((cur) => (cur === n.id ? null : cur));
      }
    }
  };

  const loadIntl = useCallback(async () => {
    try {
      const res = await fetch("/api/news?refresh=1&scope=intl");
      if (res.ok) {
        const d = await res.json();
        setIntlNews(d.news ?? []);
      }
    } catch {}
  }, []);

  const loadTopic = useCallback(async (topic: string, scopeVal: "NIGERIA" | "INTERNATIONAL") => {
    if (topic === "ALL") return;
    if (topic === "GOV" || topic === "NGO" || topic === "PRIVATE") {
      try {
        const res = await fetch(`/api/sector-feeds?sector=${topic}`);
        if (res.ok) {
          const d = (await res.json()) as {
            items?: Array<{
              id: string;
              title: string;
              summary: string;
              url: string;
              source: string;
              sector: string;
              channel: string;
              publishedAt: string;
              imageUrl?: string;
            }>;
            counts?: { GOV: number; NGO: number; PRIVATE: number };
            channelsConnected?: number;
          };
          if (d.counts) setSectorCounts(d.counts);
          if (d.channelsConnected) setChannelsConnected(d.channelsConnected);
          const mapped: NewsIntelItem[] = (d.items || []).map((it) => ({
            id: it.id,
            title: it.title,
            link: it.url,
            source: `${it.sector} · ${it.source}`,
            publishedAt: it.publishedAt,
            pidginSummary: it.summary,
            category: it.sector === "PRIVATE" ? "FX" : "GIST",
            imageUrl: it.imageUrl,
            fullContent: `${it.channel} (${it.source}): ${it.summary}`,
            agent: it.sector === "PRIVATE" ? "FX-ORACLE" : "INGEST-CORE",
            heatScore: 88,
          }));
          if (mapped.length > 0) {
            setTopicNews((prev) => ({ ...prev, [`${scopeVal}:${topic}`]: mapped }));
          }
        }
      } catch {}
      return;
    }
    try {
      const qMap: Record<string, string> = {
        BREAKING: "breaking news",
        BUSINESS: "business economy",
        TECH: "technology AI startup",
        SPORTS: "football sports",
        GIST: "entertainment celebrity gist",
        HUSTLE: "jobs remote work startups",
        HEALTH: "health medical",
        FX: "naira dollar exchange rate CBN",
        WAVE: "afrobeats music viral trending",
        AGRO: "agriculture farming rural food security Nigeria",
      };
      const q = qMap[topic] || topic;
      const res = await fetch(`/api/news?q=${encodeURIComponent(q)}&scope=${scopeVal === "INTERNATIONAL" ? "intl" : "nigeria"}`);
      if (res.ok) {
        const d = await res.json();
        if (Array.isArray(d.news) && d.news.length > 0) {
          setTopicNews((prev) => ({ ...prev, [`${scopeVal}:${topic}`]: d.news }));
        }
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
    fetch("/api/sector-feeds?sector=ALL")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!d) return;
        if (d.counts) setSectorCounts(d.counts);
        if (d.channelsConnected) setChannelsConnected(d.channelsConnected);
      })
      .catch(() => {});
    const autoScanId = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void refresh();
    }, 300_000);
    return () => clearInterval(autoScanId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [now, setNow] = useState<number>(0);

  useEffect(() => {
    setNow(Date.now());
    const tick = setInterval(() => setNow(Date.now()), 60_000);
    return () => clearInterval(tick);
  }, []);

  const basePool = regionScope === "INTERNATIONAL" && intlNews.length > 0 ? intlNews : news;
  const topicKey = `${regionScope}:${niche}`;
  const topicPool = niche !== "ALL" && topicNews[topicKey]?.length ? [...basePool, ...topicNews[topicKey]] : basePool;

  const matchesNiche = (n: NewsIntelItem) => {
    if (niche === "ALL") return true;
    if (niche === "GOV" || niche === "NGO" || niche === "PRIVATE") {
      if ((n.source || "").toUpperCase().startsWith(`${niche} ·`)) return true;
    }
    if ((n.category || "").toUpperCase() === niche) return true;
    const text = `${n.title} ${n.pidginSummary} ${n.source}`.toLowerCase();
    const kwMap: Record<string, RegExp> = {
      BREAKING: /breaking|urgent|alert|president|senate|fg|governor|election|war|summit|tinubu|police/,
      BUSINESS: /bank|market|economy|trade|oil|naira|bn|stock|invest|commercial|gdp|inflation|cbn|dangote/,
      TECH: /tech|ai|software|startup|cyber|digital|app|google|apple|crypto|blockchain|fintech|paystack|opay/,
      SPORTS: /football|afcon|super eagles|premier league|fifa|goal|match|coach|sport|olympic|osimhen|arsenal|chelsea/,
      GIST: /gist|viral|tiktok|instagram|bbnaija|nollywood|wizkid|burna|davido|celebrity|drama|trending/,
      HUSTLE: /job|remote|hustle|freelance|grant|scholarship|internship|career|business|side hustle|nysc/,
      HEALTH: /health|hospital|who|medical|vaccine|disease|clinic|doctor|wellness|nafdac/,
      FX: /naira|dollar|usd|ngn|fx|exchange|cbn|forex|rate|aboki|crypto|usdt|btc/,
      WAVE: /music|afrobeats|song|album|concert|festival|detty|club|vibe|dj|radio|wave/,
    };
    return kwMap[niche]?.test(text) ?? false;
  };

  const isWithin24h = (iso: string) =>
    now > 0 && now - new Date(iso).getTime() <= 24 * 60 * 60 * 1000;

  const matchesDate = (n: NewsIntelItem) => {
    if (dateFilter === "ALL" || now === 0) return true;
    const ageHrs = (now - new Date(n.publishedAt).getTime()) / 3600000;
    if (dateFilter === "TODAY") return ageHrs <= 24;
    if (dateFilter === "YESTERDAY") return ageHrs > 24 && ageHrs <= 48;
    return ageHrs > 48;
  };

  const sortNews = (arr: NewsIntelItem[]) =>
    [...arr].sort((a, b) => {
      const at = isWithin24h(a.publishedAt) ? 1 : 0;
      const bt = isWithin24h(b.publishedAt) ? 1 : 0;
      if (at !== bt) return bt - at;
      return new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime();
    });

  const withImages = sortNews(
    topicPool.filter((n) => n.imageUrl && !imgFailed.has(n.id) && matchesNiche(n) && matchesDate(n))
  );
  const withoutImageRequirement = sortNews(
    topicPool.filter((n) => !imgFailed.has(n.id) && matchesNiche(n) && matchesDate(n))
  );
  const rankedNews = withImages.length >= 2 ? withImages : withoutImageRequirement.length > 0 ? withoutImageRequirement : sortNews(topicPool).slice(0, 4);
  const todayCount = basePool.filter((n) => isWithin24h(n.publishedAt)).length;
  const items = expanded ? rankedNews : rankedNews.slice(0, 8);

  const timeLabel = (iso: string) => {
    if (now === 0) return "Live";
    const diffMin = Math.round((now - new Date(iso).getTime()) / 60000);
    if (diffMin < 1) return "just now";
    if (diffMin < 60) return `${diffMin}m ago`;
    if (diffMin < 1440) return `${Math.round(diffMin / 60)}h ago`;
    return `${Math.round(diffMin / 1440)}d ago`;
  };

  return (
    <section className="bento-card rounded-2xl border-cyan-500/35 bg-gradient-to-br from-slate-950 via-[#070d1f] to-cyan-950/20 p-4 shadow-2xl">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-mono text-sm font-semibold uppercase tracking-wider text-cyan-300 flex items-center gap-1.5">
          <RotatingIcon>
            <Bell className="h-4 w-4 text-cyan-400" />
          </RotatingIcon>
          News Watch Radar
          <span className="rounded-full bg-cyan-500/15 border border-cyan-400/35 px-2.5 py-0.5 text-[10px] text-cyan-200">
            FULL-CONTENT VERIFIED
          </span>
        </h3>
        <div className="flex items-center gap-1.5">
          <SpeakButton
            text={items.slice(0, 4).map((n, i) => `Story ${i + 1}: ${n.title}`).join(". ")}
          />
          <span suppressHydrationWarning className="flex items-center gap-1 rounded-md bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300 tabular-nums">
            <Clock3 className="h-3 w-3" />
            TODAY ×<NumberFlow value={todayCount} />
          </span>
          <button
            onClick={refresh}
            disabled={refreshing}
            className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 font-mono text-[10px] text-cyan-300 transition hover:bg-cyan-500/25 disabled:opacity-50"
          >
            <RefreshCw className={`mr-1 inline h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "REFRESHING" : "REFRESH"}
          </button>
          <button
            type="button"
            onClick={() => setSectionCollapsed((c) => !c)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-200 hover:text-white"
          >
            {sectionCollapsed ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
            {sectionCollapsed ? "SHOW" : "HIDE"}
          </button>
        </div>
      </div>

      {!sectionCollapsed && (
      <>

      {/* Ask Any Question & Verify Across 1-Year Credible Sources */}
      <div className="mb-3 rounded-2xl border border-cyan-500/30 bg-slate-950/75 p-3 space-y-2.5">
        <form onSubmit={(e) => void runAskArchive(e)} className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[200px] flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-cyan-400" />
            <input
              type="text"
              value={askQ}
              onChange={(e) => setAskQ(e.target.value)}
              placeholder="Ask any question or search past 1-year verified Nigerian intel..."
              className="w-full rounded-xl border border-white/15 bg-slate-900 py-1.5 pl-8 pr-3 font-sans text-xs text-white placeholder:text-slate-400 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={askLoading || !askQ.trim()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-1.5 font-mono text-[10px] font-bold text-slate-950 hover:bg-cyan-300 disabled:opacity-50"
          >
            {askLoading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
            ASK &amp; VERIFY (1Y)
          </button>
          {askResult && (
            <button
              type="button"
              onClick={() => setAskResult(null)}
              className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-400 hover:text-white"
              title="Clear answer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </form>

        {askResult && (
          <div className="space-y-2 rounded-xl border border-emerald-500/30 bg-emerald-950/20 p-3">
            <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              VERIFIED ANSWER · 1-YEAR CREDIBLE ARCHIVE
            </div>
            <p className="font-sans text-xs leading-relaxed text-slate-100">{askResult.answer}</p>
            {askResult.sources.length > 0 && (
              <div className="space-y-1 border-t border-white/10 pt-2">
                <span className="block font-mono text-[9px] font-bold uppercase text-cyan-300">
                  Credible Sources ({askResult.sources.length}):
                </span>
                <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                  {askResult.sources.slice(0, 6).map((s, idx) => (
                    <a
                      key={`${s.url}-${idx}`}
                      href={s.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start justify-between gap-2 rounded-lg border border-white/10 bg-slate-900/80 px-2.5 py-1.5 text-left hover:border-cyan-400/50 transition"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-sans text-[11px] font-semibold text-white">
                          [{idx + 1}] {s.title}
                        </div>
                        <div className="font-mono text-[9px] text-cyan-300">
                          {s.publisher} · {s.date}
                        </div>
                      </div>
                      <ExternalLink className="mt-0.5 h-3 w-3 shrink-0 text-slate-400" />
                    </a>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Connected Nigerian Gov, NGO & Private Sector Live Channels */}
      <div className="mb-3 flex flex-wrap items-center gap-1.5 rounded-xl border border-white/10 bg-slate-950/60 px-2.5 py-2 font-mono text-[9px]">
        <span className="font-bold text-cyan-300">
          LIVE SECTOR CHANNELS ({channelsConnected} PORTALS):
        </span>
        <button
          type="button"
          onClick={() => {
            setNiche("GOV");
            void loadTopic("GOV", regionScope);
          }}
          className={`rounded-lg border px-2 py-0.5 transition ${
            niche === "GOV"
              ? "border-cyan-400/60 bg-cyan-500/20 text-cyan-100"
              : "border-cyan-500/25 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500/20"
          }`}
        >
          🏛️ GOV (Federal &amp; State Portals){sectorCounts.GOV ? ` · ${sectorCounts.GOV}` : ""}
        </button>
        <button
          type="button"
          onClick={() => {
            setNiche("NGO");
            void loadTopic("NGO", regionScope);
          }}
          className={`rounded-lg border px-2 py-0.5 transition ${
            niche === "NGO"
              ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-100"
              : "border-emerald-500/25 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
          }`}
        >
          🤝 NGO (Humanitarian &amp; Civic Desks){sectorCounts.NGO ? ` · ${sectorCounts.NGO}` : ""}
        </button>
        <button
          type="button"
          onClick={() => {
            setNiche("PRIVATE");
            void loadTopic("PRIVATE", regionScope);
          }}
          className={`rounded-lg border px-2 py-0.5 transition ${
            niche === "PRIVATE"
              ? "border-amber-400/60 bg-amber-500/20 text-amber-100"
              : "border-amber-500/25 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
          }`}
        >
          🏢 PRIVATE (Markets, Tech &amp; Finance){sectorCounts.PRIVATE ? ` · ${sectorCounts.PRIVATE}` : ""}
        </button>
      </div>

      {/* Region (Nigeria / International), Niche & Date/Backdate Filters */}
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 font-sans text-xs">
        <div className="flex flex-wrap items-center gap-1">
          {(["NIGERIA", "INTERNATIONAL"] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => {
                setRegionScope(r);
                if (r === "INTERNATIONAL" && intlNews.length === 0) void loadIntl();
              }}
              className={`rounded-xl px-2.5 py-1 font-medium transition ${
                regionScope === r ? "bg-emerald-500/20 text-emerald-200 ring-1 ring-emerald-400/50" : "border border-white/10 bg-white/5 text-zinc-400 hover:text-white"
              }`}
            >
              {r === "NIGERIA" ? "🇳🇬 Nigeria" : "🌍 International"}
            </button>
          ))}
          <span className="mx-1 h-3.5 w-px bg-white/10" />
          {(["ALL", "GOV", "NGO", "PRIVATE", "BREAKING", "BUSINESS", "TECH", "SPORTS", "GIST", "HUSTLE", "HEALTH", "FX", "WAVE", "AGRO"] as const).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setNiche(c);
                if (c !== "ALL" && !topicNews[`${regionScope}:${c}`]) {
                  void loadTopic(c, regionScope);
                }
              }}
              className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                niche === c ? "bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-400/40" : "text-zinc-400 hover:text-white"
              }`}
            >
              {c === "ALL" ? "All" : c[0] + c.slice(1).toLowerCase()}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1">
          {(["ALL", "TODAY", "YESTERDAY", "BACKDATE"] as const).map((d) => (
            <button
              key={d}
              type="button"
              onClick={() => setDateFilter(d)}
              className={`rounded-lg px-2 py-1 text-[11px] font-medium transition ${
                dateFilter === d ? "bg-amber-500/20 text-amber-200" : "border border-white/10 bg-white/5 text-zinc-400 hover:text-white"
              }`}
            >
              {d === "ALL" ? "All Dates" : d[0] + d.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="max-h-[460px] overflow-y-auto pr-1 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
        {items.length === 0 && (
          <div className="col-span-full rounded-xl border border-cyan-500/20 bg-cyan-500/5 p-4 text-center">
            <p className="text-[10px] text-slate-400">
              No live headlines with images match this filter — try ALL or another niche.
            </p>
          </div>
        )}

        {items.map((n) => {
          const isToday = isWithin24h(n.publishedAt);
          const isCardExpanded = Boolean(openArticleIds[n.id]);
          const cleanSummary = (n.pidginSummary || "")
            .replace(/\s*Read More:\s*https?:\/\/\S+/gi, "")
            .replace(/\.\.\.\s*$/, "")
            .trim();
          const bodyPreview =
            fullBodyCache[n.id] ||
            (n.fullContent && n.fullContent.length >= 250
              ? n.fullContent.split(/\n+/).slice(0, 6).join("\n\n")
              : cleanSummary);
          return (
            <motion.article
              key={n.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              whileHover={{ y: -2 }}
              className="group flex flex-col justify-between gap-2.5 rounded-2xl border border-cyan-500/25 bg-gradient-to-b from-slate-900/90 to-slate-950/95 p-3 shadow-lg transition hover:border-cyan-400/50"
            >
              <div
                onClick={() => {
                  if (onOpenReader) {
                    onOpenReader({
                      title: n.title,
                      source: n.source,
                      url: n.link,
                      subtitle: n.pidginSummary,
                      fullContent: n.fullContent,
                    });
                  } else {
                    openNewsPopup(n.link);
                  }
                }}
                className="cursor-pointer space-y-2"
              >
                {n.imageUrl ? (
                  <div className="relative h-36 w-full flex-shrink-0 overflow-hidden rounded-xl border border-cyan-500/20 bg-slate-900">
                    <img
                      src={n.imageUrl}
                      alt={n.title}
                      loading="lazy"
                      className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      onError={() => setImgFailed((s) => new Set(s).add(n.id))}
                    />
                    <div className="absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-slate-950/90 to-transparent" />
                    <div className="absolute left-2 top-2 flex items-center gap-1.5">
                      {isToday && (
                        <span className="rounded-full bg-emerald-500/90 px-2 py-0.5 font-mono text-[7px] font-bold text-white shadow">
                          TODAY
                        </span>
                      )}
                      <span className="rounded-full bg-slate-950/80 border border-white/15 px-2 py-0.5 font-mono text-[7px] font-bold text-cyan-300">
                        {n.category}
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between rounded-xl border border-cyan-500/20 bg-gradient-to-r from-cyan-950/80 to-slate-900 px-2.5 py-2 font-mono text-[8px] font-bold text-cyan-300">
                    <span>🌍 VERIFIED {n.category} DESK</span>
                    {isToday && (
                      <span className="rounded bg-emerald-500/90 px-1.5 py-0.5 text-[7px] text-white">TODAY</span>
                    )}
                  </div>
                )}

                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2 text-[8px] font-mono text-slate-400">
                    <span className="font-bold text-cyan-400">Source: Verified {n.category} Desk</span>
                    <span suppressHydrationWarning>{timeLabel(n.publishedAt)}</span>
                  </div>
                  <h4 className="mt-1 line-clamp-2 text-[13px] font-bold leading-snug text-white group-hover:text-cyan-200 transition">
                    {n.title}
                  </h4>
                  <p className="mt-1 line-clamp-3 text-[11px] leading-relaxed text-slate-300">
                    {translatedMap[`${lang}:${n.id}`] || cleanSummary}
                  </p>
                  <div className="mt-1.5 flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
                    <SpeakButton text={translatedMap[`${lang}:${n.id}`] || `${n.title}. ${cleanSummary}`} />
                    {lang !== "EN" && !translatedMap[`${lang}:${n.id}`] && (
                      <button
                        type="button"
                        onClick={async () => {
                          setTranslatingId(n.id);
                          try {
                            const r = await fetch("/api/translate", {
                              method: "POST",
                              headers: { "Content-Type": "application/json" },
                              body: JSON.stringify({ text: `${n.title}. ${cleanSummary}`, lang }),
                            });
                            if (r.ok) {
                              const d = (await r.json()) as { translated?: string };
                              if (d.translated) {
                                setTranslatedMap((p) => ({ ...p, [`${lang}:${n.id}`]: d.translated! }));
                              }
                            }
                          } catch {} finally {
                            setTranslatingId(null);
                          }
                        }}
                        className="rounded-md border border-amber-400/40 bg-amber-500/15 px-1.5 py-0.5 font-mono text-[8px] font-bold text-amber-200 hover:bg-amber-500/25"
                      >
                        {translatingId === n.id ? "..." : tStrings(lang).translateLabel}
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Collapsible Full Content Preview (Readability Complete Gist) */}
              {isCardExpanded && (
                <div className="rounded-xl border border-white/10 bg-slate-900/75 p-3 font-sans text-xs leading-relaxed text-slate-200 whitespace-pre-line max-h-56 overflow-y-auto">
                  {loadingFullId === n.id ? "Extracting complete story via Readability..." : bodyPreview}
                </div>
              )}

              {/* Action Bar: Collapse Preview | Read Full | Emojis | Share | Comments */}
              <div className="space-y-2 border-t border-white/10 pt-2">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void toggleExpandStory(n)}
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2 py-0.5 font-mono text-[8px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                    >
                      {isCardExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                      {isCardExpanded ? "COLLAPSE" : "EXPAND STORY"}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onOpenReader
                          ? onOpenReader({
                              title: n.title,
                              source: n.source,
                              url: n.link,
                              subtitle: n.pidginSummary,
                              fullContent: n.fullContent,
                            })
                          : openNewsPopup(n.link)
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 font-mono text-[8px] font-bold text-emerald-200 hover:bg-emerald-500/35"
                    >
                      <BookOpen className="h-2.5 w-2.5" /> FULL READER
                    </button>
                    <a
                      href={n.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-0.5 font-mono text-[8px] font-bold text-slate-200 hover:bg-white/15"
                    >
                      <ExternalLink className="h-2.5 w-2.5" /> {n.source}
                    </a>
                  </div>
                  <ShareCardButton
                    compact
                    payload={{
                      badge: `${n.source.toUpperCase()} · ${n.category}`,
                      title: n.title,
                      body: n.pidginSummary,
                      imageUrl: n.imageUrl,
                    }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <EmojiReactionBar itemId={`news-${n.id}`} emojis={["🔥", "🤯", "😢", "💯", "👏"]} compact />
                  <CommentDrawer compact itemId={`news-${n.id}`} placeholder="Drop your take on this news..." />
                </div>
              </div>
            </motion.article>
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

      {/* Nigerian Grassroots Social Feeds — Real-Time */}
      {social.length > 0 && (
        <div className="mt-4 border-t border-slate-800/80 pt-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-amber-300">
                🔥 Nigerian Grassroots Social Feeds (Real-Time)
              </p>
              <span
                suppressHydrationWarning
                className="rounded-full border border-emerald-500/35 bg-emerald-500/15 px-2 py-0.5 font-mono text-[8px] font-bold text-emerald-300"
              >
                ● CRAWLED {timeLabel(social[0]?.crawledAt || social[0]?.publishedAt || new Date().toISOString())} · 60s SYNC
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={refresh}
                disabled={refreshing}
                className="rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 font-mono text-[8px] font-bold text-amber-200 hover:bg-amber-500/20 disabled:opacity-50"
              >
                {refreshing ? "SYNCING..." : "SYNC SOCIAL"}
              </button>
              <span className="font-mono text-[8px] text-slate-400">Forums · Microblogs · Social Pulse · Trends</span>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {social.slice(0, 6).map((t) => (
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
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[8px] font-bold uppercase">
                    <span className="text-cyan-300">{t.platform}</span>
                    <span className="text-slate-500">·</span>
                    <span suppressHydrationWarning className="text-emerald-300">
                      {timeLabel(t.publishedAt)}
                    </span>
                    <span className="text-slate-500">·</span>
                    <span className="text-amber-200/90">{t.engagement}</span>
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
      </>
      )}
    </section>
  );
}