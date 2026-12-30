"use client";

import {
  Bot,
  CheckCircle2,
  Copy,
  Layers,
  Loader2,
  Search,
  Sparkles,
  Zap,
} from "lucide-react";
import { useRef, useState } from "react";
import { LangMode } from "@/lib/types";
import { ReaderTarget } from "./InAppReaderModal";
import { ReceiptShareButton } from "./ReceiptShareButton";

interface ResearchNews {
  id: string;
  title: string;
  source: string;
  url: string;
  publishedAt: string;
  bucket: string;
  sentiment: string;
}

interface ResearchSocial {
  id: string;
  title: string;
  platform: string;
  engagement: string;
  url: string;
}

interface AgentLaneState {
  status: "IDLE" | "RUNNING" | "DONE";
  progress: number;
  log: string;
}

const PRESET_TOPICS = [
  { label: "Naira & Crypto", q: "Naira CBN dollar crypto", cat: "FINANCE" },
  { label: "Lagos Tech & AI", q: "Lagos tech startups AI", cat: "TECH" },
  { label: "Japa & Remote", q: "Nigeria remote jobs visa", cat: "HUSTLE" },
  { label: "Afrobeats & Wave", q: "Afrobeats Burna Rema", cat: "CULTURE" },
  { label: "Solar & Grid", q: "Nigeria power solar energy", cat: "INFRA" },
];

export function DeepResearchSwarm({
  lang,
  defaultCity,
  onOpenReader,
}: {
  lang: LangMode;
  defaultCity: string;
  onOpenReader: (target: ReaderTarget) => void;
}) {
  const [query, setQuery] = useState("Nigeria tech startups FX");
  const [city, setCity] = useState(defaultCity || "All Nigeria");
  const [category, setCategory] = useState("ALL");
  const [horizon, setHorizon] = useState("7d");
  const [running, setRunning] = useState(false);
  const [copied, setCopied] = useState(false);

  const [lanes, setLanes] = useState<Record<string, AgentLaneState>>({
    "NEWS-CRAWLER": { status: "IDLE", progress: 0, log: "Ready for parameterized crawl" },
    "SOCIAL-PULSE": { status: "IDLE", progress: 0, log: "Ready for community & tech pulse scan" },
    "WIKI-CONTEXT": { status: "IDLE", progress: 0, log: "Ready for entity verification" },
  });

  const [news, setNews] = useState<ResearchNews[]>([]);
  const [social, setSocial] = useState<ResearchSocial[]>([]);
  const [summary, setSummary] = useState<{
    overallMood: string;
    totalLatencyMs: number;
    categoryCounts: Record<string, number>;
    wikiRefs: Array<{ title: string; url: string }>;
    summaryEn: string;
    summaryPidgin: string;
  } | null>(null);

  const cardRef = useRef<HTMLDivElement | null>(null);

  const runResearch = (overrideQ?: string, overrideCat?: string) => {
    const q = (overrideQ ?? query).trim();
    const c = overrideCat ?? category;
    if (!q) return;

    setRunning(true);
    setNews([]);
    setSocial([]);
    setSummary(null);
    setLanes({
      "NEWS-CRAWLER": { status: "RUNNING", progress: 15, log: "Launching Nigeria live intelligence swarm..." },
      "SOCIAL-PULSE": { status: "IDLE", progress: 0, log: "Queued..." },
      "WIKI-CONTEXT": { status: "IDLE", progress: 0, log: "Queued..." },
    });

    const params = new URLSearchParams({
      q,
      city,
      category: c,
      horizon,
    });
    const es = new EventSource(`/api/research/stream?${params.toString()}`);

    es.addEventListener("phase", (e) => {
      try {
        const d = JSON.parse((e as MessageEvent).data) as {
          agent: string;
          status: "RUNNING" | "DONE";
          progress: number;
          logEn: string;
          logPidgin: string;
          findings?: ResearchNews[];
          social?: ResearchSocial[];
        };
        setLanes((prev) => ({
          ...prev,
          [d.agent]: {
            status: d.status,
            progress: d.progress,
            log: lang === "PIDGIN" ? d.logPidgin : d.logEn,
          },
        }));
        if (d.findings) setNews(d.findings);
        if (d.social) setSocial(d.social);
      } catch {
        // ignore
      }
    });

    es.addEventListener("complete", (e) => {
      try {
        const d = JSON.parse((e as MessageEvent).data) as {
          overallMood: string;
          totalLatencyMs: number;
          categoryCounts: Record<string, number>;
          wikiRefs: Array<{ title: string; url: string }>;
          summaryEn: string;
          summaryPidgin: string;
        };
        setLanes((prev) => ({
          ...prev,
          "WIKI-CONTEXT": {
            status: "DONE",
            progress: 100,
            log: `Verified ${d.wikiRefs.length} reference entities`,
          },
        }));
        setSummary(d);
      } finally {
        setRunning(false);
        es.close();
      }
    });

    es.onerror = () => {
      setRunning(false);
      es.close();
    };
  };

  const copyDossier = async () => {
    if (!summary) return;
    const text = [
      `# NAIJA PULSE OS — DEEP RESEARCH DOSSIER`,
      `Query: ${query} | Region: ${city} | Horizon: ${horizon} | Mood: ${summary.overallMood}`,
      ``,
      lang === "PIDGIN" ? summary.summaryPidgin : summary.summaryEn,
      ``,
      `## Categorized Live News (${news.length})`,
      ...news.map((n) => `- [${n.bucket} | ${n.sentiment}] ${n.title} (${n.source})`),
      ``,
      `## Social Signals (${social.length})`,
      ...social.map((s) => `- [${s.platform}] ${s.title} (${s.engagement})`),
    ].join("\n");
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <section
      ref={cardRef}
      className="bento-card rounded-2xl border-cyan-500/25 p-4"
    >
      {/* Header & Controls */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-cyan-400/40 bg-cyan-500/15">
              <Bot className="h-4 w-4 text-cyan-300" />
            </div>
            <span className="font-mono text-xs font-bold tracking-wider text-cyan-300 uppercase">
              PARAMETERIZED DEEP RESEARCH AI SWARM
            </span>
            <span className="rounded bg-violet-500/20 px-1.5 py-0.5 font-mono text-[9px] font-semibold text-violet-300">
              LIVE MULTI-AGENT
            </span>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            {lang === "PIDGIN"
              ? "Put any topic, city, or category—our AI swarm go scan verified local & global intel categorize am live"
              : "Query any Nigerian topic with custom city, category & time horizon—agents crawl, verify & categorize live"}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {summary && (
            <button
              type="button"
              onClick={copyDossier}
              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 font-mono text-[10px] text-cyan-300 hover:border-cyan-400"
            >
              <Copy className="h-3 w-3" />
              {copied ? "COPIED MD" : "COPY BRIEF"}
            </button>
          )}
          <ReceiptShareButton targetRef={cardRef} fileName="deep-research" />
        </div>
      </div>

      {/* Parameter Bar */}
      <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-12">
        <div className="relative md:col-span-5">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && runResearch()}
            placeholder="e.g. CBN dollar policy, Lagos tech, Afrobeats..."
            className="w-full rounded-xl border border-slate-700/80 bg-slate-950/90 py-2 pl-9 pr-3 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
          />
        </div>

        <select
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-2 font-mono text-xs text-slate-200 focus:border-cyan-400 focus:outline-none md:col-span-2"
        >
          <option value="All Nigeria">All Nigeria</option>
          <option value="Lagos">Lagos</option>
          <option value="Abuja">Abuja</option>
          <option value="Port Harcourt">Port Harcourt</option>
          <option value="Ibadan">Ibadan</option>
          <option value="Enugu">Enugu</option>
          <option value="Kano">Kano</option>
          <option value="London UK">Diaspora UK</option>
        </select>

        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-2 font-mono text-xs text-slate-200 focus:border-cyan-400 focus:outline-none md:col-span-2"
        >
          <option value="ALL">All Categories</option>
          <option value="FINANCE">Finance & FX</option>
          <option value="TECH">Tech & AI</option>
          <option value="HUSTLE">Jobs & Japa</option>
          <option value="CULTURE">Culture & Music</option>
          <option value="INFRA">Power & Infra</option>
        </select>

        <select
          value={horizon}
          onChange={(e) => setHorizon(e.target.value)}
          className="rounded-xl border border-slate-700/80 bg-slate-950/90 px-3 py-2 font-mono text-xs text-slate-200 focus:border-cyan-400 focus:outline-none md:col-span-1"
        >
          <option value="24h">24H</option>
          <option value="7d">7D</option>
          <option value="30d">30D</option>
        </select>

        <button
          type="button"
          disabled={running}
          onClick={() => runResearch()}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-3 py-2 font-mono text-xs font-bold text-slate-950 shadow-lg shadow-emerald-500/20 transition hover:brightness-110 disabled:opacity-60 md:col-span-2"
        >
          {running ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              SWARMING...
            </>
          ) : (
            <>
              <Zap className="h-3.5 w-3.5" />
              RUN SWARM
            </>
          )}
        </button>
      </div>

      {/* 1-Tap Preset Chips */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        <span className="font-mono text-[10px] text-slate-500">PRESETS:</span>
        {PRESET_TOPICS.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => {
              setQuery(p.q);
              setCategory(p.cat);
              runResearch(p.q, p.cat);
            }}
            className="rounded-lg border border-slate-800 bg-slate-900/90 px-2.5 py-1 font-mono text-[10px] text-slate-300 transition hover:border-cyan-400/50 hover:text-cyan-300"
          >
            ⚡ {p.label}
          </button>
        ))}
      </div>

      {/* 3 Concurrent Agent Execution Lanes */}
      <div className="mt-3 grid grid-cols-1 gap-2 md:grid-cols-3">
        {Object.entries(lanes).map(([name, lane]) => (
          <div
            key={name}
            className="rounded-xl border border-slate-800/90 bg-slate-950/75 p-2.5"
          >
            <div className="flex items-center justify-between font-mono text-[10px]">
              <span className="font-bold text-cyan-300">{name}</span>
              <span className="inline-flex items-center gap-1 text-slate-400">
                {lane.status === "RUNNING" && (
                  <Loader2 className="h-3 w-3 animate-spin text-amber-400" />
                )}
                {lane.status === "DONE" && (
                  <CheckCircle2 className="h-3 w-3 text-emerald-400" />
                )}
                {lane.status}
              </span>
            </div>
            <p className="mt-1 truncate font-mono text-[10px] text-slate-400">
              {lane.log}
            </p>
            <div className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className={`h-full rounded-full transition-all duration-500 ${
                  lane.status === "DONE" ? "bg-emerald-400" : "bg-cyan-400"
                }`}
                style={{ width: `${lane.progress}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Synthesized & Auto-Categorized Results */}
      {(summary || news.length > 0 || social.length > 0) && (
        <div className="mt-3 space-y-3">
          {summary && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 shrink-0 text-emerald-400" />
                <p className="text-xs text-emerald-100">
                  {lang === "PIDGIN" ? summary.summaryPidgin : summary.summaryEn}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                <span className="rounded bg-slate-950/80 px-2 py-0.5 text-amber-300">
                  MOOD: {summary.overallMood}
                </span>
                <span className="rounded bg-slate-950/80 px-2 py-0.5 text-cyan-300 tabular-nums">
                  {summary.totalLatencyMs}ms
                </span>
              </div>
            </div>
          )}

          {summary && Object.keys(summary.categoryCounts).length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
                <Layers className="h-3 w-3 text-violet-400" />
                AUTO-CATEGORIES:
              </span>
              {Object.entries(summary.categoryCounts).map(([bucket, count]) => (
                <span
                  key={bucket}
                  className="rounded-md border border-violet-500/30 bg-violet-500/10 px-2 py-0.5 font-mono text-[10px] text-violet-200 tabular-nums"
                >
                  {bucket}: {count}
                </span>
              ))}
              {summary.wikiRefs.map((w) => (
                <button
                  key={w.title}
                  type="button"
                  onClick={() =>
                    onOpenReader({
                      title: w.title,
                      source: "Verified Reference",
                      url: w.url,
                    })
                  }
                  className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-cyan-300 hover:border-cyan-400"
                >
                  Wiki: {w.title}
                </button>
              ))}
            </div>
          )}

          <div className="grid grid-cols-1 gap-2.5 lg:grid-cols-2">
            {/* Categorized News Column */}
            <div className="max-h-[220px] space-y-1.5 overflow-y-auto pr-1">
              {news.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onOpenReader({
                      title: item.title,
                      source: item.source,
                      url: item.url,
                      subtitle: `${item.bucket} · ${item.sentiment}`,
                    })
                  }
                  className="block w-full rounded-xl border border-slate-800 bg-slate-950/75 p-2.5 text-left transition hover:border-cyan-400/50"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[9px]">
                    <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-bold text-cyan-300">
                      {item.bucket}
                    </span>
                    <span
                      className={`rounded px-1.5 py-0.5 font-bold ${
                        item.sentiment === "BULLISH"
                          ? "bg-emerald-500/15 text-emerald-300"
                          : item.sentiment === "HEATED"
                            ? "bg-rose-500/15 text-rose-300"
                            : "bg-slate-800 text-slate-300"
                      }`}
                    >
                      {item.sentiment}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-100">
                    {item.title}
                  </p>
                  <span className="mt-1 block font-mono text-[9px] text-slate-500">
                    {item.source}
                  </span>
                </button>
              ))}
            </div>

            {/* Social Pulse Column */}
            <div className="max-h-[220px] space-y-1.5 overflow-y-auto pr-1">
              {social.length === 0 && !running && (
                <div className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 font-mono text-[11px] text-slate-400">
                  No direct community threads matched that exact query—try broader keywords like &quot;Naira&quot;, &quot;Lagos&quot;, or &quot;Tech&quot;.
                </div>
              )}
              {social.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() =>
                    onOpenReader({
                      title: s.title,
                      source: s.platform,
                      url: s.url,
                      subtitle: s.engagement,
                    })
                  }
                  className="block w-full rounded-xl border border-slate-800 bg-slate-950/75 p-2.5 text-left transition hover:border-violet-400/50"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[9px]">
                    <span className="rounded bg-violet-500/15 px-1.5 py-0.5 font-bold text-violet-300">
                      {s.platform}
                    </span>
                    <span className="text-emerald-300 tabular-nums">
                      {s.engagement}
                    </span>
                  </div>
                  <p className="mt-1 text-xs font-medium text-slate-100">
                    {s.title}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
