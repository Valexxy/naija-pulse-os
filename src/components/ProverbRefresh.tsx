"use client";

import { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { useGeo } from "@/contexts";
import { EmojiReactionBar } from "./EmojiReactionBar";
import { CommentDrawer } from "./CommentDrawer";
import { ShareCardButton } from "./SocialShareCard";
import { SpeakButton } from "./SpeakButton";
import * as Collapsible from "@radix-ui/react-collapsible";
import {
  Sparkle,
  BookOpenText,
  Quotes,
  ArrowsClockwise,
  CaretDown,
  CaretUp,
  Fire,
  Copy,
  Check,
} from "@phosphor-icons/react";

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
          icon: <BookOpenText weight="duotone" className="h-4 w-4 text-emerald-400" />,
          accent: "border-emerald-500/20 bg-emerald-500/5",
          item: data.sections.proverb,
        },
        {
          key: "trendingGist",
          icon: <Fire weight="duotone" className="h-4 w-4 text-fuchsia-400" />,
          accent: "border-fuchsia-500/20 bg-fuchsia-500/5",
          item: data.sections.trendingGist ?? data.sections.wiseWords,
        },
        {
          key: "wiseWords",
          icon: <Sparkle weight="duotone" className="h-4 w-4 text-amber-400" />,
          accent: "border-amber-500/20 bg-amber-500/5",
          item: data.sections.wiseWords,
        },
        {
          key: "quoteOfDay",
          icon: <Quotes weight="duotone" className="h-4 w-4 text-violet-400" />,
          accent: "border-violet-500/20 bg-violet-500/5",
          item: data.sections.quoteOfDay,
        },
      ]
    : [];

  return (
    <Collapsible.Root
      open={!collapsedSection}
      onOpenChange={(open) => setCollapsedSection(!open)}
      className="bento-card rounded-2xl border-white/10 p-4"
    >
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-sans text-xs font-semibold tracking-tight text-white">
          <Sparkle weight="duotone" className="h-4 w-4 text-amber-400" />
          <span>
            {data
              ? `👴 Grandfather's Wisdom · ${data.language} (${data.town})`
              : "👴 Grandfather's Wisdom & Ancestral Proverbs"}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {data && (
            <SpeakButton
              text={`Grandfather's Wisdom from ${data.town}, ${data.state}. ${data.sections.proverb.text}. Meaning: ${data.sections.proverb.english}. ${data.sections.wiseWords.text}`}
              compact
            />
          )}
          <button
            type="button"
            onClick={() => void fetchWisdom(true)}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/30 bg-emerald-500/15 px-2.5 py-1 font-sans text-[11px] font-medium text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50 transition"
          >
            <ArrowsClockwise weight="bold" className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            New Drop
          </button>
          <Collapsible.Trigger asChild>
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1 font-sans text-[11px] font-medium text-zinc-300 hover:bg-white/10 hover:text-white transition"
            >
              {collapsedSection ? <CaretDown weight="bold" className="h-3.5 w-3.5" /> : <CaretUp weight="bold" className="h-3.5 w-3.5" />}
              {collapsedSection ? "Open" : "Hide"}
            </button>
          </Collapsible.Trigger>
        </div>
      </div>

      <Collapsible.Content>
        {loading && !data ? (
          <p className="font-sans text-xs text-zinc-400 animate-pulse">Loading local wisdom &amp; gist...</p>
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
                  <Collapsible.Root
                    key={key}
                    open={isOpen}
                    onOpenChange={(open) => setOpenCards((p) => ({ ...p, [key]: open }))}
                    className={`rounded-xl border p-3 ${accent}`}
                  >
                    <Collapsible.Trigger asChild>
                      <button
                        type="button"
                        className="flex w-full items-center justify-between gap-2 font-sans text-xs font-semibold text-zinc-200 hover:text-white transition"
                      >
                        <span className="flex items-center gap-2">
                          {icon}
                          <span>{item.label}</span>
                        </span>
                        {isOpen ? <CaretUp weight="bold" className="h-3.5 w-3.5 text-zinc-400" /> : <CaretDown weight="bold" className="h-3.5 w-3.5 text-zinc-400" />}
                      </button>
                    </Collapsible.Trigger>

                    <Collapsible.Content className="mt-2.5 space-y-2.5 rounded-xl border border-white/10 bg-zinc-950/60 p-3 backdrop-blur-md transition-all">
                      <p className="font-sans text-sm font-semibold leading-snug text-white tracking-tight">{item.text}</p>

                      <div className="grid grid-cols-1 gap-1.5 border-t border-white/10 pt-2 font-sans text-xs sm:grid-cols-2">
                        <p className="text-zinc-200">
                          <span className="font-mono text-[10px] font-bold text-cyan-300">EN: </span>
                          {item.english}
                        </p>
                        <p className="text-amber-200/95">
                          <span className="font-mono text-[10px] font-bold text-amber-300">PIDGIN: </span>
                          {item.pidgin}
                        </p>
                      </div>

                      <div className="space-y-2 pt-1 font-sans text-[11px]">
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
                              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2 py-0.5 font-sans text-[11px] font-medium text-cyan-300 hover:bg-white/10 transition"
                            >
                              {copiedKey === key ? <Check weight="bold" className="h-3 w-3 text-emerald-400" /> : <Copy weight="duotone" className="h-3 w-3" />}
                              {copiedKey === key ? "Copied" : "Copy"}
                            </button>
                          </div>
                        </div>
                        <CommentDrawer
                          compact
                          itemId={`wisdom-${data?.state || "ng"}-${key}`}
                          placeholder={`React or drop your own ${data?.state || "local"} gist...`}
                        />
                      </div>
                    </Collapsible.Content>
                  </Collapsible.Root>
                );
              })}
            </motion.div>
          </AnimatePresence>
        )}
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
