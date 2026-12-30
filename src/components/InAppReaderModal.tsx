"use client";

import { AnimatePresence, motion } from "motion/react";
import { Loader2, MessageSquare, ShieldCheck, Sparkles, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { ReceiptShareButton } from "./ReceiptShareButton";
import { SpeakButton } from "./SpeakButton";

export interface ReaderTarget {
  title: string;
  source: string;
  url: string;
  subtitle?: string;
  fullContent?: string;
  imageUrl?: string;
  images?: string[];
}

interface ReaderPayload {
  title: string;
  source: string;
  paragraphs: string[];
  images?: string[];
  comments: Array<{ author: string; score: number; body: string }>;
  mode: string;
}

export function InAppReaderModal({
  target,
  onClose,
}: {
  target: ReaderTarget | null;
  onClose: () => void;
}) {
  const [data, setData] = useState<ReaderPayload | null>(null);
  const [loading, setLoading] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!target) {
      setData(null);
      return;
    }
    const rawContent = target.fullContent?.trim() || "";
    const looksTruncated =
      rawContent.length < 550 ||
      /\[\.\.\.\]|appeared first on|\.\.\.$|read more/i.test(rawContent);
    const hasImage = Boolean(target.imageUrl || (target.images && target.images.length > 0));
    const isWebUrl = /^https?:\/\//i.test(target.url || "");

    if (rawContent.length >= 180 && !looksTruncated && (hasImage || !isWebUrl)) {
      const paras = rawContent
        .split(/\n+/)
        .map((p) => p.trim())
        .filter((p) => p.length > 20);
      setData({
        title: target.title,
        source: target.source,
        paragraphs: paras.length > 0 ? paras : [rawContent],
        images: target.images ?? (target.imageUrl ? [target.imageUrl] : []),
        comments: [],
        mode: "VERIFIED FULL ARTICLE",
      });
      setLoading(false);
      return;
    }
    setLoading(true);
    const qs = new URLSearchParams({
      url: target.url,
      title: target.title,
      source: target.source,
    });
    fetch(`/api/read?${qs.toString()}`)
      .then((r) => r.json())
      .then((d: ReaderPayload) => {
        const cleanFallback = rawContent
          .replace(/\s*The post .* appeared first on .*\.?$/i, "")
          .trim();
        const useFetchedParas =
          Array.isArray(d.paragraphs) &&
          d.paragraphs.length > 0 &&
          d.mode !== "SYNTHESIS";
        setData({
          ...d,
          paragraphs: useFetchedParas
            ? d.paragraphs
            : cleanFallback
            ? [cleanFallback]
            : d.paragraphs,
        });
      })
      .catch(() => {
        setData({
          title: target.title,
          source: target.source,
          paragraphs: [target.subtitle || target.title],
          comments: [],
          mode: "INLINE",
        });
      })
      .finally(() => setLoading(false));
  }, [target]);

  return (
    <AnimatePresence>
      {target && (
        <>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            className="fixed inset-4 z-50 mx-auto my-auto flex max-h-[86vh] max-w-2xl flex-col overflow-hidden rounded-2xl border border-cyan-500/35 bg-[#070b14] shadow-2xl"
          >
            <div ref={cardRef} className="flex flex-1 flex-col overflow-hidden p-5">
              <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                      <ShieldCheck className="h-3 w-3" />
                      IN-PLATFORM READER
                    </span>
                    <span className="font-mono text-[10px] text-cyan-300">
                      {data?.source || target.source}
                    </span>
                  </div>
                  <h2 className="mt-2 text-base font-bold leading-snug text-white sm:text-lg">
                    {target.title}
                  </h2>
                  {target.subtitle && (
                    <p className="mt-1 font-mono text-[11px] text-amber-300">
                      {target.subtitle}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  {data?.paragraphs?.length ? (
                    <SpeakButton
                      text={`${target.title}. ${data.paragraphs.slice(0, 4).join(" ")}`}
                      compact
                    />
                  ) : null}
                  <ReceiptShareButton targetRef={cardRef} fileName="naija-intel-brief" />
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="mt-4 flex-1 space-y-3 overflow-y-auto pr-1">
                {(() => {
                  const gallery = Array.from(
                    new Set(
                      [
                        ...(target.images ?? []),
                        ...(target.imageUrl ? [target.imageUrl] : []),
                        ...(data?.images ?? []),
                      ].filter((u) => typeof u === "string" && u.startsWith("http"))
                    )
                  );
                  if (gallery.length === 0) return null;
                  return (
                    <div
                      className={`grid gap-2 ${
                        gallery.length > 1 ? "grid-cols-1 sm:grid-cols-2" : "grid-cols-1"
                      }`}
                    >
                      {gallery.slice(0, 4).map((src, idx) => (
                        <img
                          key={`${src}-${idx}`}
                          src={src}
                          alt={`${target.title} visual ${idx + 1}`}
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                          className="max-h-[65vh] w-full rounded-xl border border-white/10 bg-black/50 object-contain"
                        />
                      ))}
                    </div>
                  );
                })()}
                {target?.url && /(\.(mp3|aac|ogg|wav|m3u8)(\?|$)|zeno\.fm|radiobrowser|live tv|live radio)/i.test(`${target.source} ${target.url}`) && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[11px] font-bold text-emerald-300 uppercase">
                        📡 Live Station Player
                      </span>
                      <a
                        href={target.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 transition"
                      >
                        ▶ PLAY LIVE STREAM
                      </a>
                    </div>
                    {/\.(mp3|aac|ogg|wav)(\?|$)/i.test(target.url) && (
                      <audio controls autoPlay className="w-full h-9" src={target.url} />
                    )}
                  </div>
                )}

                {loading ? (
                  <div className="flex items-center gap-2 py-4 font-mono text-xs text-cyan-300">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Loading clean in-app article...
                  </div>
                ) : (
                  <>
                    {(data?.paragraphs ?? []).map((p, idx) => (
                      <p
                        key={idx}
                        className="font-sans text-[15px] sm:text-base leading-[1.75] text-slate-100"
                      >
                        {p}
                      </p>
                    ))}

                    {(data?.comments ?? []).length > 0 && (
                      <div className="mt-4 space-y-2 border-t border-slate-800 pt-3">
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold text-violet-300">
                          <MessageSquare className="h-3.5 w-3.5" />
                          LIVE COMMUNITY REACTIONS
                        </div>
                        {data?.comments.map((c, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl border border-slate-800/80 bg-slate-950/80 p-2.5"
                          >
                            <div className="flex items-center justify-between font-mono text-[9px] text-slate-400">
                              <span className="text-cyan-300">{c.author}</span>
                              <span className="text-emerald-400">{c.score} pts</span>
                            </div>
                            <p className="mt-1 text-xs text-slate-200">{c.body}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-2.5 font-mono text-[10px] text-slate-400">
                <span className="inline-flex items-center gap-1 text-emerald-300">
                  <Sparkles className="h-3 w-3" />
                  Source: {data?.source || target.source} · {Math.max(1, Math.round(((data?.paragraphs ?? []).join(" ").split(/\s+/).length) / 200))} min read
                </span>
                <span>MODE: {data?.mode ?? "LIVE"}</span>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
