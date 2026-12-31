"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { CornerDownRight, Heart, Lock, MessageSquare, Pencil, Send, ShieldCheck, Trash2, X } from "lucide-react";
import { useAuth, useUI } from "@/contexts";
import { tStrings } from "@/lib/naija-i18n";
import { pulseBus } from "@/lib/pulse-event-bus";

interface SectionComment {
  id: string;
  handle: string;
  isRealUser: boolean;
  text: string;
  likes: string[];
  replyToId?: string;
  replyToHandle?: string;
  editedAt?: number;
  ts: number;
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
  const { user } = useAuth();
  const { lang } = useUI();
  const strings = tStrings(lang);
  const myHandle = user ? `@${user.username.replace(/^@+/, "")}` : "";

  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<SectionComment[]>([]);
  const [count, setCount] = useState(0);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [sortBy, setSortBy] = useState<"newest" | "top">("newest");
  const [replyTo, setReplyTo] = useState<{ id: string; handle: string } | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editText, setEditText] = useState("");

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

  const sortedComments = useMemo(() => {
    const arr = [...comments];
    if (sortBy === "top") {
      arr.sort((a, b) => b.likes.length - a.likes.length || b.ts - a.ts);
    }
    return arr;
  }, [comments, sortBy]);

  const submit = async () => {
    if (!user) {
      pulseBus.emit("auth:open", {});
      return;
    }
    const clean = text.trim();
    if (!clean || sending) return;
    setSending(true);
    setText("");
    const activeReply = replyTo;
    setReplyTo(null);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add",
          itemId,
          text: clean,
          replyToId: activeReply?.id,
          replyToHandle: activeReply?.handle,
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as { comments?: SectionComment[]; count?: number };
        setComments(d.comments ?? []);
        setCount(d.count ?? 0);
      }
    } finally {
      setSending(false);
    }
  };

  const toggleLike = async (commentId: string) => {
    if (!user) {
      pulseBus.emit("auth:open", {});
      return;
    }
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "like", itemId, commentId }),
      });
      if (res.ok) {
        const d = (await res.json()) as { comments?: SectionComment[]; count?: number };
        setComments(d.comments ?? []);
        setCount(d.count ?? 0);
      }
    } catch {}
  };

  const saveEdit = async (commentId: string) => {
    const clean = editText.trim();
    if (!clean || !user) return;
    try {
      const res = await fetch("/api/comments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ itemId, commentId, text: clean }),
      });
      if (res.ok) {
        const d = (await res.json()) as { comments?: SectionComment[]; count?: number };
        setComments(d.comments ?? []);
        setCount(d.count ?? 0);
        setEditingId(null);
      }
    } catch {}
  };

  const deleteComment = async (commentId: string) => {
    if (!user) return;
    try {
      const res = await fetch(
        `/api/comments?itemId=${encodeURIComponent(itemId)}&commentId=${encodeURIComponent(commentId)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        const d = (await res.json()) as { comments?: SectionComment[]; count?: number };
        setComments(d.comments ?? []);
        setCount(d.count ?? 0);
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
        <span>{count > 0 ? `${count} ${strings.commentsLabel}` : strings.commentLabel}</span>
      </button>

      {open && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="rounded-xl border border-cyan-500/30 bg-slate-950/95 p-3 space-y-2.5 shadow-xl"
        >
          <div className="flex items-center justify-between gap-2 font-mono text-[9px]">
            <span className="font-bold text-cyan-300">
              {count} {strings.commentsLabel}
            </span>
            <div className="flex items-center gap-1">
              {(["newest", "top"] as const).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => setSortBy(mode)}
                  className={`rounded-md px-2 py-0.5 uppercase font-bold transition ${
                    sortBy === mode
                      ? "bg-cyan-500/25 text-cyan-200 border border-cyan-400/40"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {mode === "newest" ? "Newest" : "Top Liked"}
                </button>
              ))}
            </div>
          </div>

          {user ? (
            <div className="space-y-1.5">
              {replyTo && (
                <div className="flex items-center justify-between rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[9px] text-cyan-200">
                  <span>Replying to {replyTo.handle}</span>
                  <button type="button" onClick={() => setReplyTo(null)} className="text-slate-400 hover:text-white">
                    <X className="h-3 w-3" />
                  </button>
                </div>
              )}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  maxLength={280}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && void submit()}
                  placeholder={replyTo ? `Reply to ${replyTo.handle}...` : placeholder}
                  className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="button"
                  disabled={sending || !text.trim()}
                  onClick={() => void submit()}
                  className="inline-flex items-center gap-1 rounded-lg bg-cyan-500 px-3 py-1.5 font-mono text-[10px] font-bold text-slate-950 disabled:opacity-40"
                >
                  <Send className="h-3 w-3" /> POST
                </button>
              </div>
              {text.length > 0 && (
                <div className="text-right font-mono text-[8px] text-slate-500">
                  {text.length}/280
                </div>
              )}
            </div>
          ) : (
            <button
              type="button"
              onClick={() => pulseBus.emit("auth:open", {})}
              className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-400/35 bg-amber-500/10 px-2.5 py-1.5 font-mono text-[10px] font-bold text-amber-200 hover:bg-amber-500/20 transition"
            >
              <Lock className="h-3 w-3" /> {strings.signInToComment}
            </button>
          )}

          <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
            {sortedComments.length === 0 ? (
              <p className="text-center font-mono text-[10px] text-slate-500 py-2">
                Be the first verified user to comment!
              </p>
            ) : (
              sortedComments.map((c) => {
                const isMine = Boolean(myHandle && c.handle.toLowerCase() === myHandle.toLowerCase());
                const likedByMe = Boolean(myHandle && c.likes.includes(myHandle));
                return (
                  <div
                    key={c.id}
                    className={`rounded-lg border px-2.5 py-2 ${
                      c.replyToId
                        ? "ml-3 border-cyan-500/20 bg-slate-900/55"
                        : "border-white/10 bg-slate-900/80"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 font-mono text-[9px]">
                      <div className="flex items-center gap-1.5">
                        <span className="inline-flex items-center gap-0.5 font-bold text-cyan-300">
                          {c.handle}
                          {c.isRealUser && <ShieldCheck className="h-2.5 w-2.5 text-emerald-400" />}
                        </span>
                        {c.replyToHandle && (
                          <span className="inline-flex items-center gap-0.5 text-slate-400">
                            <CornerDownRight className="h-2.5 w-2.5" /> {c.replyToHandle}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-slate-400">
                        <span>{ago(c.ts)}{c.editedAt ? " · edited" : ""}</span>
                        <button
                          type="button"
                          onClick={() => void toggleLike(c.id)}
                          className={`inline-flex items-center gap-0.5 transition ${
                            likedByMe ? "text-rose-400 font-bold" : "text-slate-400 hover:text-rose-300"
                          }`}
                        >
                          <Heart className={`h-2.5 w-2.5 ${likedByMe ? "fill-current" : ""}`} />
                          {c.likes.length || ""}
                        </button>
                        {user && (
                          <button
                            type="button"
                            onClick={() => setReplyTo({ id: c.id, handle: c.handle })}
                            className="text-cyan-300 hover:text-white"
                            title="Reply"
                          >
                            Reply
                          </button>
                        )}
                        {isMine && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingId(c.id);
                                setEditText(c.text);
                              }}
                              className="text-amber-300 hover:text-white"
                              title="Edit comment"
                            >
                              <Pencil className="h-2.5 w-2.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => void deleteComment(c.id)}
                              className="text-rose-400 hover:text-rose-200"
                              title="Delete comment"
                            >
                              <Trash2 className="h-2.5 w-2.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                    {editingId === c.id ? (
                      <div className="mt-1.5 flex gap-1.5">
                        <input
                          type="text"
                          value={editText}
                          onChange={(e) => setEditText(e.target.value)}
                          onKeyDown={(e) => e.key === "Enter" && void saveEdit(c.id)}
                          className="flex-1 rounded border border-amber-400/50 bg-slate-950 px-2 py-0.5 text-[10px] text-white focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => void saveEdit(c.id)}
                          className="rounded bg-amber-400 px-2 py-0.5 font-mono text-[9px] font-bold text-slate-950"
                        >
                          Save
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="rounded border border-white/15 px-1.5 py-0.5 font-mono text-[9px] text-slate-300"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <p className="mt-1 break-words text-[11px] leading-snug text-slate-100">{c.text}</p>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}
