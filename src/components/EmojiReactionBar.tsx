"use client";

import { useEffect, useState, useCallback } from "react";
import confetti from "canvas-confetti";
import { useAuth } from "@/contexts";
import { pulseBus } from "@/lib/pulse-event-bus";

interface ReactionState {
  counts: Record<string, number>;
  userReacted: Record<string, boolean>;
  reactors: Record<string, string[]>;
}

interface EmojiReactionBarProps {
  itemId: string;
  emojis?: string[];
  compact?: boolean;
}

function getDeviceId(): string {
  if (typeof window === "undefined") return "np-server";
  let id = localStorage.getItem("np-device-id");
  if (!id) {
    id = `np-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
    localStorage.setItem("np-device-id", id);
  }
  return id;
}

export function EmojiReactionBar({
  itemId,
  emojis = ["🔥", "❤️", "😂", "💯", "👏"],
  compact = false,
}: EmojiReactionBarProps) {
  const { user } = useAuth();
  const [state, setState] = useState<ReactionState>({
    counts: {},
    userReacted: {},
    reactors: {},
  });

  const load = useCallback(async () => {
    if (!itemId) return;
    try {
      const qs = new URLSearchParams({
        ids: itemId,
        deviceId: getDeviceId(),
      });
      const res = await fetch(`/api/reactions?${qs.toString()}`);
      if (res.ok) {
        const d = (await res.json()) as { items?: Record<string, ReactionState> };
        if (d.items?.[itemId]) setState(d.items[itemId]);
      }
    } catch {}
  }, [itemId]);

  useEffect(() => {
    void load();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void load();
    }, 15_000);
    return () => clearInterval(t);
  }, [load]);

  const toggle = async (emoji: string) => {
    if (!user) {
      pulseBus.emit("auth:open", {});
      return;
    }
    const wasReacted = Boolean(state.userReacted[emoji]);
    // Optimistic update
    setState((prev) => ({
      ...prev,
      counts: {
        ...prev.counts,
        [emoji]: Math.max(0, (prev.counts[emoji] || 0) + (wasReacted ? -1 : 1)),
      },
      userReacted: {
        ...prev.userReacted,
        [emoji]: !wasReacted,
      },
    }));

    if (!wasReacted) {
      try {
        confetti({ particleCount: 14, spread: 40, origin: { y: 0.75 } });
      } catch {}
    }

    try {
      const res = await fetch("/api/reactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          itemId,
          emoji,
          deviceId: getDeviceId(),
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as ReactionState;
        setState({
          counts: d.counts || {},
          userReacted: d.userReacted || {},
          reactors: d.reactors || {},
        });
      }
    } catch {}
  };

  return (
    <div className="flex flex-wrap items-center gap-1">
      {emojis.map((em) => {
        const count = state.counts[em] || 0;
        const active = Boolean(state.userReacted[em]);
        const who = state.reactors[em]?.length
          ? `Reacted by: ${state.reactors[em].join(", ")}`
          : "Tap to react";
        return (
          <button
            key={em}
            type="button"
            title={who}
            onClick={(e) => {
              e.stopPropagation();
              void toggle(em);
            }}
            className={`inline-flex items-center gap-1 rounded-full border transition active:scale-95 ${
              compact ? "px-1.5 py-0.5 text-[9px]" : "px-2 py-0.5 text-[10px]"
            } ${
              active
                ? "border-fuchsia-400/70 bg-fuchsia-500/25 text-white shadow-[0_0_10px_rgba(217,70,239,0.3)]"
                : "border-white/10 bg-slate-900/80 text-slate-300 hover:border-cyan-400/40 hover:bg-slate-800"
            }`}
          >
            <span>{em}</span>
            {count > 0 && <span className="font-mono font-bold tabular-nums">{count}</span>}
          </button>
        );
      })}
    </div>
  );
}
