"use client";

import { useEffect, useState, useCallback } from "react";
import { Heart, MessageSquare, Send } from "lucide-react";

interface SectionComment {
  id: string;
  handle: string;
  isRealUser: boolean;
  text: string;
  likes: string[];
  ts: number;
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

function ago(ts: number): string {
  const s = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
}

export function CommentDrawer({
  itemId,
  placeholder = "Drop a comment...",
  compact = false,
}: {
  itemId: string;
  placeholder?: string;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<SectionComment[]>([]);
  const [count, setCount] = useState(0);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    if (!itemId) return;
    try {
      const res = await fetch(`/api/comments?itemId=${encodeURIComponent(itemId)}`);
      if (res.ok) {
        const d = (await res.json()) as { comments?: SectionComment[]; count?: number };
        setComments(d.comments ?? []);
        setCount(d.count ?? d.comments?.length ?? 0);
      }
    } catch {}
  }, [itemId]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!open) return;
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void load();
    }, 12_000);
    return () => clearInterval(t);
  }, [open, load]);

  const submit = async () => {
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    setText("");
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "add", itemId, text: clean, deviceId: getDeviceId() }),
      });
      if (res.ok) {
        const d = (await res.json()) as { comments?: SectionComment[]; count?: number };
        if (d.comments) setComments(d.comments);
        if (typeof d.count === "number") setCount(d.count);
      }
    } finally {
      setSending(false);
    }
  };

  const toggleLike = async (commentId: string) => {
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "like", itemId, commentId, deviceId: getDeviceId() }),
      });
      if (res.ok) {
        const d = (await res.json()) as { comments?: SectionComment[] };
        if (d.comments) setComments(d.comments);
      }
    } catch {}
  };

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
        }}
        className={`inline-flex items-center gap-1 rounded-full border border-white/10 bg-slate-900/80 font-mono font-bold text-cyan-200 hover:border-cyan-400/50 transition ${
          compact ? "px-2 py-0.5 text-[9px]" : "px-2.5 py-0.5 text-[10px]"
        }`}
      >
        <MessageSquare className="h-3 w-3 text-cyan-400" />
        <span>{count > 0 ? `${count} Comments` : "Comment"}</span>
      </button>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="rounded-xl border border-cyan-500/30 bg-slate-950/90 p-2.5 space-y-2 shadow-lg"
        >
          <div className="flex gap-1.5">
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && void submit()}
              placeholder={placeholder}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[10px] text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="button"
              disabled={sending || !text.trim()}
              onClick={() => void submit()}
              className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-2.5 py-1 font-mono text-[9px] font-bold text-slate-950 disabled:opacity-40"
            >
              <Send className="h-3 w-3" /> POST
            </button>
          </div>

          <div className="max-h-36 space-y-1.5 overflow-y-auto pr-1">
            {comments.length === 0 ? (
              <p className="text-center font-mono text-[9px] text-slate-500 py-2">
                Be the first to drop a comment!
              </p>
            ) : (
              comments.map((c) => (
                <div key={c.id} className="rounded-lg border border-white/5 bg-slate-900/70 px-2 py-1.5">
                  <div className="flex items-center justify-between font-mono text-[8px]">
                    <span className="font-bold text-cyan-300">{c.handle}</span>
                    <div className="flex items-center gap-2 text-slate-500">
                      <span>{ago(c.ts)}</span>
                      <button
                        type="button"
                        onClick={() => void toggleLike(c.id)}
                        className="inline-flex items-center gap-0.5 text-rose-300 hover:text-rose-200"
                      >
                        <Heart className="h-2.5 w-2.5" /> {c.likes.length || ""}
                      </button>
                    </div>
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-200">{c.text}</p>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
