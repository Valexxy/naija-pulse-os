"use client";

import {
  ExternalLink,
  Flame,
  Globe,
  Loader2,
  Microscope,
  Package,
  Search,
  ShoppingBag,
  Sparkles,
  Star,
  TrendingUp,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ReaderTarget } from "./InAppReaderModal";

interface HuntedKeyword {
  keyword: string;
  region: string;
  traffic: string;
  whereUsed: string[];
  context: string;
  url: string;
}

interface TrendingProduct {
  id: string;
  name: string;
  brand: string;
  description: string;
  image: string;
  category: string;
  rating: number;
  stock: number;
  usdPrice: number;
  ngnPrice: number;
  platformPrices: {
    localMarketNgn: number;
    jumiaEstNgn: number;
    kongaEstNgn: number;
    globalUsd: number;
  };
  region: string;
  trendTag: string;
}

export function ViralIntelligenceHub({
  onOpenReader,
}: {
  onOpenReader: (target: ReaderTarget) => void;
}) {
  const [tab, setTab] = useState<"keywords" | "products">("keywords");
  const [kwRegion, setKwRegion] = useState<"NG" | "AFRICA" | "GLOBAL">("NG");
  const [kwSearch, setKwSearch] = useState("");
  const [keywords, setKeywords] = useState<HuntedKeyword[]>([]);
  const [loadingKw, setLoadingKw] = useState(false);

  const [prodRegion, setProdRegion] = useState<"NIGERIA" | "AFRICA" | "GLOBAL">("NIGERIA");
  const [prodCat, setProdCat] = useState<string>("ALL");
  const [prodSearch, setProdSearch] = useState("");
  const [products, setProducts] = useState<TrendingProduct[]>([]);
  const [loadingProd, setLoadingProd] = useState(false);

  // Integrated Deep Research Stream + Multi-Source Keyword Detail Modal
  const [researchTopic, setResearchTopic] = useState("");
  const [researchRunning, setResearchRunning] = useState(false);
  const [researchSteps, setResearchSteps] = useState<Array<{ agent: string; text: string }>>([]);
  const [selectedKw, setSelectedKw] = useState<HuntedKeyword | null>(null);
  const [kwDetailLoading, setKwDetailLoading] = useState(false);
  const [kwDetail, setKwDetail] = useState<{
    summary: string;
    articles: Array<{ title: string; url: string; source: string; pubDate: string }>;
    redditPosts: Array<{ title: string; subreddit: string; score: number; url: string }>;
    hashtags: string[];
    angles: string[];
  } | null>(null);

  const openKeywordDetail = async (k: HuntedKeyword) => {
    setSelectedKw(k);
    setKwDetail(null);
    setKwDetailLoading(true);
    try {
      const res = await fetch(
        `/api/keyword-hunter?region=${kwRegion}&detail=${encodeURIComponent(k.keyword)}`
      );
      if (res.ok) {
        const d = await res.json();
        setKwDetail(d);
      }
    } catch {} finally {
      setKwDetailLoading(false);
    }
  };

  useEffect(() => {
    setLoadingKw(true);
    fetch(`/api/keyword-hunter?region=${kwRegion}&q=${encodeURIComponent(kwSearch)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { keywords?: HuntedKeyword[] } | null) => {
        setKeywords(d?.keywords ?? []);
      })
      .catch(() => {})
      .finally(() => setLoadingKw(false));
  }, [kwRegion, kwSearch]);

  useEffect(() => {
    setLoadingProd(true);
    fetch(
      `/api/trending-products?region=${prodRegion}&category=${prodCat}&q=${encodeURIComponent(
        prodSearch
      )}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { products?: TrendingProduct[] } | null) => {
        setProducts(d?.products ?? []);
      })
      .catch(() => {})
      .finally(() => setLoadingProd(false));
  }, [prodRegion, prodCat, prodSearch]);

  const runDeepResearch = (topic: string) => {
    const clean = topic.trim();
    if (!clean) return;
    setResearchTopic(clean);
    setResearchRunning(true);
    setResearchSteps([]);

    const es = new EventSource(`/api/research/stream?q=${encodeURIComponent(clean)}`);
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data) as {
          type?: string;
          agent?: string;
          message?: string;
          summary?: string;
        };
        if (msg.type === "done") {
          setResearchRunning(false);
          es.close();
          return;
        }
        const text = msg.summary || msg.message;
        if (text) {
          setResearchSteps((prev) => [
            ...prev,
            { agent: msg.agent || "RESEARCH-SWARM", text },
          ]);
        }
      } catch {
        // ignore
      }
    };
    es.onerror = () => {
      setResearchRunning(false);
      es.close();
    };
  };

  return (
    <section className="bento-card rounded-2xl border-fuchsia-500/30 p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold text-fuchsia-300 uppercase">
            <Flame className="h-4 w-4 text-amber-400" />
            VIRAL KEYWORD HUNTER · AFRICA TRENDING PRODUCTS · DEEP RESEARCH
            <span className="rounded bg-fuchsia-500/15 px-1.5 py-0.5 text-[8px] text-fuchsia-200">
              100% OPEN SOURCE
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Hunt live rising keywords &amp; where they are used, track hot products across Nigeria &amp; Africa, and run 1-click Deep Research
          </p>
        </div>

        <div className="flex rounded-xl border border-slate-800 bg-slate-950 p-1 font-mono text-[10px]">
          <button
            type="button"
            onClick={() => setTab("keywords")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
              tab === "keywords"
                ? "bg-fuchsia-500/25 text-fuchsia-200"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <TrendingUp className="h-3 w-3" />
            KEYWORD HUNTER
          </button>
          <button
            type="button"
            onClick={() => setTab("products")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
              tab === "products"
                ? "bg-emerald-500/25 text-emerald-200"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <ShoppingBag className="h-3 w-3" />
            TRENDING PRODUCTS
          </button>
        </div>
      </div>

      {tab === "keywords" && (
        <div className="mt-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9px]">
            {(["NG", "AFRICA", "GLOBAL"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setKwRegion(r)}
                className={`rounded-md px-2.5 py-1 font-bold ${
                  kwRegion === r
                    ? "bg-fuchsia-500/25 text-fuchsia-200 ring-1 ring-fuchsia-400/50"
                    : "border border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
                }`}
              >
                {r === "NG" ? "🇳🇬 NIGERIA" : r === "AFRICA" ? "🌍 AFRICA" : "🌐 GLOBAL"}
              </button>
            ))}
            <div className="relative flex-1 min-w-[180px]">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={kwSearch}
                onChange={(e) => setKwSearch(e.target.value)}
                placeholder="Filter or hunt specific keyword..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1 pl-7 pr-2 text-[10px] text-white placeholder:text-slate-500 focus:border-fuchsia-400 focus:outline-none"
              />
            </div>
            {loadingKw && <Loader2 className="h-3.5 w-3.5 animate-spin text-fuchsia-300" />}
          </div>

          <div className="grid max-h-[260px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {keywords.slice(0, 9).map((k, idx) => (
              <div
                key={`${k.keyword}-${idx}`}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/80 p-2.5 transition hover:border-fuchsia-400/50"
              >
                <div>
                  <div className="flex items-center justify-between gap-1 font-mono text-[9px]">
                    <span className="font-bold text-amber-300">{k.traffic}</span>
                    <span className="text-slate-400">{k.region}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => void openKeywordDetail(k)}
                    className="mt-1 block text-left text-xs font-bold text-white hover:text-cyan-200"
                  >
                    {k.keyword}
                  </button>
                  <p className="mt-0.5 line-clamp-2 text-[10px] text-slate-400">{k.context}</p>
                </div>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-1">
                  <div className="flex flex-wrap gap-1">
                    {[...new Set(k.whereUsed.slice(0, 2))].map((w, i) => (
                      <span
                        key={`${w}-${i}`}
                        className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[8px] text-cyan-200"
                      >
                        {w}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      void openKeywordDetail(k);
                      runDeepResearch(k.keyword);
                    }}
                    className="inline-flex items-center gap-1 rounded-md bg-fuchsia-500/20 px-2 py-0.5 font-mono text-[8px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/35"
                  >
                    <Microscope className="h-2.5 w-2.5" />
                    INSPECT &amp; RESEARCH
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === "products" && (
        <div className="mt-3 space-y-2.5">
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9px]">
            {(["NIGERIA", "AFRICA", "GLOBAL"] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setProdRegion(r)}
                className={`rounded-md px-2.5 py-1 font-bold ${
                  prodRegion === r
                    ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50"
                    : "border border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
                }`}
              >
                {r === "NIGERIA" ? "🇳🇬 NIGERIA" : r === "AFRICA" ? "🌍 AFRICA" : "🌐 GLOBAL"}
              </button>
            ))}
            {(["ALL", "PHONES", "LAPTOPS", "ACCESSORIES", "FASHION", "BEAUTY", "HOME"] as const).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setProdCat(c)}
                className={`rounded-md px-2 py-1 font-bold ${
                  prodCat === c
                    ? "bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/50"
                    : "border border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
                }`}
              >
                {c}
              </button>
            ))}
            <div className="relative flex-1 min-w-[160px]">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={prodSearch}
                onChange={(e) => setProdSearch(e.target.value)}
                placeholder="Search product (iPhone, laptop, watch)..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1 pl-7 pr-2 text-[10px] text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
              />
            </div>
            {loadingProd && <Loader2 className="h-3.5 w-3.5 animate-spin text-emerald-300" />}
          </div>

          <div className="grid max-h-[380px] grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {products.slice(0, 9).map((p) => (
              <div
                key={p.id}
                className="flex flex-col justify-between rounded-xl border border-slate-800 bg-slate-950/85 p-3 transition hover:border-emerald-400/50"
              >
                <div>
                  <div className="flex gap-2.5">
                    {p.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={p.image}
                        alt={p.name}
                        className="h-16 w-16 shrink-0 rounded-lg border border-slate-800 bg-white/95 object-contain p-0.5"
                      />
                    ) : (
                      <Package className="h-16 w-16 shrink-0 text-emerald-400" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1 font-mono text-[8px]">
                        <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-300">
                          {p.trendTag}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-amber-300">
                          <Star className="h-2.5 w-2.5 fill-amber-300" />
                          {p.rating}
                        </span>
                      </div>
                      <h4 className="mt-1 line-clamp-1 text-xs font-bold text-white" title={p.name}>
                        {p.name}
                      </h4>
                      <div className="font-mono text-[9px] text-cyan-300">
                        {p.brand} · {p.category} ({p.stock} in stock)
                      </div>
                    </div>
                  </div>

                  <p className="mt-2 line-clamp-2 text-[10px] leading-snug text-slate-300">
                    {p.description}
                  </p>

                  {/* Multi-Platform & Local Market Selling Prices */}
                  <div className="mt-2 grid grid-cols-2 gap-1 rounded-lg border border-slate-800 bg-slate-900/70 p-1.5 font-mono text-[9px]">
                    <div>
                      <span className="block text-[7px] text-slate-400">LOCAL MARKET</span>
                      <span className="font-bold text-emerald-300">
                        ₦{p.platformPrices.localMarketNgn.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[7px] text-slate-400">JUMIA EST.</span>
                      <span className="font-bold text-amber-300">
                        ₦{p.platformPrices.jumiaEstNgn.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[7px] text-slate-400">KONGA EST.</span>
                      <span className="font-bold text-cyan-300">
                        ₦{p.platformPrices.kongaEstNgn.toLocaleString()}
                      </span>
                    </div>
                    <div>
                      <span className="block text-[7px] text-slate-400">GLOBAL USD</span>
                      <span className="font-bold text-white">
                        ${p.platformPrices.globalUsd}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="mt-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1 font-mono text-[8px] text-slate-400">
                    <Globe className="h-2.5 w-2.5 text-cyan-400" />
                    {p.region}
                  </span>
                  <button
                    type="button"
                    onClick={() => runDeepResearch(`${p.name} ${p.brand} price Nigeria Africa demand`)}
                    className="inline-flex items-center gap-1 rounded-md bg-emerald-500/20 px-2.5 py-1 font-mono text-[8px] font-bold text-emerald-200 hover:bg-emerald-500/35"
                  >
                    <Microscope className="h-2.5 w-2.5" />
                    DEEP RESEARCH
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Integrated Live Deep Research Output */}
      {(researchTopic || researchSteps.length > 0) && (
        <div className="mt-3 rounded-xl border border-cyan-500/30 bg-slate-950/90 p-3">
          <div className="flex items-center justify-between font-mono text-[10px] font-bold text-cyan-300">
            <span className="inline-flex items-center gap-1.5">
              {researchRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-fuchsia-400" />
              ) : (
                <Sparkles className="h-3.5 w-3.5 text-emerald-400" />
              )}
              INTEGRATED DEEP RESEARCH // {researchTopic.toUpperCase()}
            </span>
            <button
              type="button"
              onClick={() => {
                setResearchTopic("");
                setResearchSteps([]);
              }}
              className="text-[9px] text-slate-400 hover:text-white"
            >
              CLOSE
            </button>
          </div>
          <div className="mt-2 max-h-[160px] space-y-1.5 overflow-y-auto pr-1 font-mono text-[10px]">
            {researchSteps.map((st, idx) => (
              <div key={idx} className="rounded-lg border border-slate-800 bg-slate-900/70 px-2.5 py-1.5">
                <span className="font-bold text-fuchsia-300">[{st.agent}] </span>
                <span className="text-slate-200">{st.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}
      {selectedKw &&
        typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md">
            <div className="max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-fuchsia-500/40 bg-[#080d1e] p-5 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="rounded bg-fuchsia-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-fuchsia-200">
                    {selectedKw.traffic} · {selectedKw.region} · {selectedKw.whereUsed.join(" · ")}
                  </span>
                  <h4 className="mt-1.5 font-mono text-lg font-extrabold text-white">
                    {selectedKw.keyword}
                  </h4>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedKw(null)}
                  className="rounded-lg border border-slate-700 p-1 text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {kwDetailLoading ? (
                <div className="flex items-center justify-center gap-2 py-10 font-mono text-xs text-fuchsia-300">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Hunting Google News, Reddit, Wikipedia &amp; DuckDuckGo for {selectedKw.keyword}...
                </div>
              ) : (
                <div className="mt-4 space-y-3">
                  <div className="rounded-xl border border-cyan-500/25 bg-slate-950/80 p-3">
                    <p className="font-mono text-[10px] font-bold uppercase text-cyan-300">
                      ✦ Live Multi-Source Intelligence
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-200">
                      {kwDetail?.summary || selectedKw.context}
                    </p>
                  </div>

                  {kwDetail?.angles && kwDetail.angles.length > 0 && (
                    <div className="rounded-xl border border-emerald-500/25 bg-emerald-950/20 p-3">
                      <p className="font-mono text-[10px] font-bold uppercase text-emerald-300">
                        ⚡ Creator &amp; Hustle Angles
                      </p>
                      <ul className="mt-1.5 space-y-1 text-xs text-slate-200">
                        {kwDetail.angles.map((ang, i) => (
                          <li key={i}>{ang}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {kwDetail?.articles && kwDetail.articles.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-mono text-[10px] font-bold uppercase text-amber-300">
                        📰 Live Coverage ({kwDetail.articles.length})
                      </p>
                      {kwDetail.articles.map((art, i) => (
                        <button
                          key={i}
                          type="button"
                          onClick={() => {
                            setSelectedKw(null);
                            onOpenReader({
                              title: art.title,
                              source: art.source,
                              url: art.url,
                            });
                          }}
                          className="flex w-full items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-left hover:border-cyan-400/50"
                        >
                          <div className="min-w-0 pr-2">
                            <p className="truncate text-xs font-semibold text-white">{art.title}</p>
                            <p className="font-mono text-[10px] text-cyan-300">{art.source}</p>
                          </div>
                          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        </button>
                      ))}
                    </div>
                  )}

                  {kwDetail?.redditPosts && kwDetail.redditPosts.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-mono text-[10px] font-bold uppercase text-orange-300">
                        💬 Community Discussions
                      </p>
                      {kwDetail.redditPosts.map((rp, i) => (
                        <a
                          key={i}
                          href={rp.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 hover:border-orange-400/50"
                        >
                          <span className="truncate text-xs text-slate-200">{rp.title}</span>
                          <span className="ml-2 shrink-0 font-mono text-[10px] text-orange-300">
                            {rp.subreddit} · ▲{rp.score}
                          </span>
                        </a>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
