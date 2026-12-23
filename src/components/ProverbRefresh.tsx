"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useGeo } from "@/contexts";
import { EmojiReactionBar } from "./EmojiReactionBar";
import { CommentDrawer } from "./CommentDrawer";
import { ShareCardButton } from "./SocialShareCard";
import {
  Sparkles,
  BookOpen,
  Quote,
  RefreshCw,
  ChevronDown,
  ChevronUp,
  Flame,
  Copy,
  Check,
} from "lucide-react";

interface WisdomEntry {
  label: string;
  text: string;
  english: string;
  pidgin: string;
  imageUrl?: string;
}

interface WisdomResponse {
  language: string;
  town: string;
  state: string;
  sections: {
    proverb: WisdomEntry;
    wiseWords: WisdomEntry;
    quoteOfDay: WisdomEntry;
    trendingGist?: WisdomEntry;
  };
}

export function ProverbRefresh({ onRefresh }: { onRefresh?: () => void } = {}) {
  const { locationIntel } = useGeo();
  const [data, setData] = useState<WisdomResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [collapsedSection, setCollapsedSection] = useState(false);
  const [openCards, setOpenCards] = useState<Record<string, boolean>>({
    proverb: true,
    wiseWords: true,
    quoteOfDay: true,
    trendingGist: true,
  });
  const [reactions, setReactions] = useState<Record<string, number>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const slotCounter = useRef(0);

  const fetchWisdom = async (advanceSlot = false) => {
    if (!locationIntel?.state) return;
    setLoading(true);
    try {
      if (advanceSlot) slotCounter.current += 1;
      const st = encodeURIComponent(locationIntel.state);
      const tw = encodeURIComponent(locationIntel.town || locationIntel.city || locationIntel.state);
      const slot = Math.floor(Date.now() / 60_000) + slotCounter.current;
      const res = await fetch(`/api/wisdom-gist?state=${st}&town=${tw}&slot=${slot}`);
      if (res.ok) {
        const json = (await res.json()) as WisdomResponse;
        setData(json);
        onRefresh?.();
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!locationIntel?.state) return;
    void fetchWisdom(false);
    const autoId = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void fetchWisdom(true);
    }, 300_000); // Auto-refresh every 5 min when tab visible
    return () => clearInterval(autoId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [locationIntel?.state, locationIntel?.town, locationIntel?.city]);

  const cards = data
    ? [
        {
          key: "proverb",
          icon: <BookOpen className="h-3.5 w-3.5 text-emerald-300" />,
          accent: "border-emerald-500/30 bg-emerald-500/5",
          item: data.sections.proverb,
        },
        {
          key: "trendingGist",
          icon: <Flame className="h-3.5 w-3.5 text-fuchsia-300" />,
          accent: "border-fuchsia-500/35 bg-fuchsia-500/5",
          item: data.sections.trendingGist ?? data.sections.wiseWords,
        },
        {
          key: "wiseWords",
          icon: <Sparkles className="h-3.5 w-3.5 text-amber-300" />,
          accent: "border-amber-500/30 bg-amber-500/5",
          item: data.sections.wiseWords,
        },
        {
          key: "quoteOfDay",
          icon: <Quote className="h-3.5 w-3.5 text-violet-300" />,
          accent: "border-violet-500/30 bg-violet-500/5",
          item: data.sections.quoteOfDay,
        },
      ]
    : [];

  return (
    <section className="bento-card rounded-2xl border-emerald-500/30 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-emerald-300">
          <Sparkles className="h-4 w-4 animate-pulse text-amber-400" />
          <span>
            {data ? `${data.language.toUpperCase()} · ${data.town.toUpperCase()} WISDOM & GIST` : "LOCAL WISDOM & GIST"}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => void fetchWisdom(true)}
            disabled={loading}
            className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
          >
            <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} />
            NEW DROP
          </button>
          <button
            type="button"
            onClick={() => setCollapsedSection((c) => !c)}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[10px] text-slate-300 hover:text-white"
          >
            {collapsedSection ? <ChevronDown className="h-3 w-3" /> : <ChevronUp className="h-3 w-3" />}
            {collapsedSection ? "OPEN" : "HIDE"}
          </button>
        </div>
      </div>

      {!collapsedSection && (
        <>
          {loading && !data ? (
            <p className="font-mono text-xs text-slate-400 animate-pulse">Loading local wisdom &amp; gist...</p>
          ) : (
            <AnimatePresence mode="wait">
              <motion.div
                key={`${data?.sections.proverb.text.slice(0, 18)}`}
                initial={{ opacity: 0.4, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0.4, y: -6 }}
                transition={{ duration: 0.25 }}
                className="max-h-[420px] space-y-2.5 overflow-y-auto pr-1"
              >
                {cards.map(({ key, icon, accent, item }) => {
                  const isOpen = openCards[key] ?? true;
                  return (
                    <div key={key} className={`rounded-xl border p-3 ${accent}`}>
                      <button
                        type="button"
                        onClick={() => setOpenCards((p) => ({ ...p, [key]: !isOpen }))}
                        className="flex w-full items-center justify-between gap-2 font-mono text-[10px] font-bold uppercase text-slate-300"
                      >
                        <span className="flex items-center gap-1.5">
                          {icon}
                          <span>{item.label}</span>
                        </span>
                        {isOpen ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                      </button>

                      {isOpen && (
                        <div className="mt-2 space-y-2">
                          <div className="flex items-start gap-2.5">
                            {item.imageUrl && item.imageUrl !== "/icon.svg" && (
                              <img
                                src={item.imageUrl}
                                alt={item.label}
                                loading="lazy"
                                onError={(e) => {
                                  (e.currentTarget as HTMLImageElement).style.display = "none";
                                }}
                                className="h-14 w-14 shrink-0 rounded-lg border border-white/15 object-cover"
                              />
                            )}
                            <p className="text-sm font-bold leading-snug text-white">{item.text}</p>
                          </div>

                          <div className="grid grid-cols-1 gap-1.5 border-t border-white/10 pt-2 text-xs sm:grid-cols-2">
                            <p className="text-slate-200">
                              <span className="font-mono text-[10px] font-bold text-cyan-300">EN: </span>
                              {item.english}
                            </p>
                            <p className="text-amber-200/95">
                              <span className="font-mono text-[10px] font-bold text-amber-300">PIDGIN: </span>
                              {item.pidgin}
                            </p>
                          </div>

                          <div className="space-y-2 pt-1 font-mono text-[10px]">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <EmojiReactionBar
                                itemId={`wisdom-${data?.state || "ng"}-${key}-${item.text.slice(0, 24)}`}
                                emojis={["😂", "🔥", "💯", "🤯", "👏"]}
                              />
                              <div className="flex items-center gap-1.5">
                                <ShareCardButton
                                  compact
                                  payload={{
                                    badge: `${data?.language.toUpperCase()} · ${item.label}`,
                                    title: item.text,
                                    subtitle: `EN: ${item.english}`,
                                    body: `PIDGIN: ${item.pidgin}`,
                                    location: `${data?.town}, ${data?.state}`,
                                    imageUrl: item.imageUrl,
                                  }}
                                />
                                <button
                              type="button"
                              onClick={() => {
                                navigator.clipboard?.writeText(`${item.text}\nEN: ${item.english}\nPIDGIN: ${item.pidgin}`);
                                setCopiedKey(key);
                                setTimeout(() => setCopiedKey(null), 1500);
                              }}
                              className="inline-flex items-center gap-1 rounded-md bg-slate-900/80 px-2 py-0.5 text-cyan-300 hover:bg-slate-800"
                            >
                              {copiedKey === key ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                                  {copiedKey === key ? "COPIED" : "COPY"}
                                </button>
                              </div>
                            </div>
                            <CommentDrawer
                              compact
                              itemId={`wisdom-${data?.state || "ng"}-${key}`}
                              placeholder={`React or drop your own ${data?.state || "local"} gist...`}
                            />
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </motion.div>
            </AnimatePresence>
          )}
        </>
      )}
    </section>
  );
}
