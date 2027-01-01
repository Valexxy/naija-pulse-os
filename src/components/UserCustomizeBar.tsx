"use client";

import { useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, RotateCcw, SlidersHorizontal, Sparkles } from "lucide-react";

export type PillarId = "PA" | "LOCAL" | "NEWS" | "MARKET" | "MEDIA" | "SOS";

export const DEFAULT_PILLAR_ORDER: PillarId[] = ["LOCAL", "MARKET", "PA", "NEWS", "MEDIA", "SOS"];

export const PILLAR_META: Record<PillarId, { label: string; emoji: string }> = {
  LOCAL: { label: "1. Right Here (Your Spot)", emoji: "📍" },
  MARKET: { label: "2. Local Gov (Markets & Shops)", emoji: "🏘️" },
  PA: { label: "3. Your State & Ask AI", emoji: "🏛️" },
  NEWS: { label: "4. Nigeria News (Country)", emoji: "🇳🇬" },
  MEDIA: { label: "5. Music, TV, Radio & Sports", emoji: "🎵" },
  SOS: { label: "6. Help & 112 Emergency", emoji: "🚨" },
};

const INTENTS = [
  { id: "ALL", label: "✨ Everything", deck: "ALL" as const },
  { id: "LOCAL", label: "📍 1. Right Here", deck: "LOCAL" as const },
  { id: "MARKET", label: "🏘️ 2. Local Gov & Market", deck: "MARKET" as const },
  { id: "PA", label: "🏛️ 3. State & Ask AI", deck: "PA" as const },
  { id: "NEWS", label: "🇳🇬 4. Nigeria News", deck: "NEWS" as const },
  { id: "MEDIA", label: "🎵 TV, Music & Sports", deck: "MEDIA" as const },
  { id: "SOS", label: "🚨 Help / 112 SOS", deck: "SOS" as const },
];

interface UserCustomizeBarProps {
  activeDeck: "ALL" | PillarId;
  onSelectDeck: (deck: "ALL" | PillarId) => void;
  order: PillarId[];
  hidden: PillarId[];
  onChangeOrder: (next: PillarId[]) => void;
  onToggleHidden: (id: PillarId) => void;
  onReset: () => void;
}

export function UserCustomizeBar({
  activeDeck,
  onSelectDeck,
  order,
  hidden,
  onChangeOrder,
  onToggleHidden,
  onReset,
}: UserCustomizeBarProps) {
  const [customizeOpen, setCustomizeOpen] = useState(false);

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= order.length) return;
    const copy = [...order];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onChangeOrder(copy);
  };

  return (
    <div className="bento-card rounded-2xl border border-white/12 bg-slate-950/75 px-3 py-2.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase text-cyan-300">
          <Sparkles className="h-3.5 w-3.5 text-emerald-300" />
          <span>What Do You Want Today?</span>
        </div>
        <button
          type="button"
          onClick={() => setCustomizeOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-200 hover:border-cyan-400/50 transition"
        >
          <SlidersHorizontal className="h-3 w-3 text-cyan-300" />
          <span>{customizeOpen ? "Done Reordering ▲" : "Reorganize Sections ⇅"}</span>
        </button>
      </div>

      {/* Goal / Intent Chips */}
      <div className="np-hscroll-animated flex items-center gap-1.5 overflow-x-auto pb-0.5 font-mono text-[10px] font-bold">
        {INTENTS.map((it) => {
          const active = activeDeck === it.deck;
          return (
            <button
              key={it.id}
              type="button"
              onClick={() => onSelectDeck(it.deck)}
              className={`shrink-0 rounded-xl border px-2.5 py-1 transition ${
                active
                  ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-100"
                  : "border-white/10 bg-white/5 text-slate-300 hover:border-cyan-400/40 hover:text-white"
              }`}
            >
              {it.label}
            </button>
          );
        })}
      </div>

      {/* Reorder & Show/Hide Panel */}
      {customizeOpen && (
        <div className="border-t border-white/10 pt-2.5 space-y-2">
          <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
            <span>Move sections up/down or hide what you don&apos;t need (saved automatically):</span>
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 text-amber-300 hover:underline"
            >
              <RotateCcw className="h-3 w-3" />
              <span>Reset</span>
            </button>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
            {order.map((id, idx) => {
              const meta = PILLAR_META[id];
              const isHidden = hidden.includes(id);
              return (
                <div
                  key={id}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 font-mono text-[10px] ${
                    isHidden
                      ? "border-white/5 bg-black/30 text-slate-500"
                      : "border-white/15 bg-white/5 text-slate-100"
                  }`}
                >
                  <span className="truncate font-bold">
                    {meta.emoji} {meta.label}
                  </span>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => move(idx, -1)}
                      disabled={idx === 0}
                      aria-label={`Move ${meta.label} up`}
                      className="rounded border border-white/10 p-1 hover:bg-white/10 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => move(idx, 1)}
                      disabled={idx === order.length - 1}
                      aria-label={`Move ${meta.label} down`}
                      className="rounded border border-white/10 p-1 hover:bg-white/10 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onToggleHidden(id)}
                      aria-label={isHidden ? `Show ${meta.label}` : `Hide ${meta.label}`}
                      className="rounded border border-white/10 p-1 hover:bg-white/10"
                    >
                      {isHidden ? <EyeOff className="h-3 w-3 text-rose-300" /> : <Eye className="h-3 w-3 text-emerald-300" />}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
