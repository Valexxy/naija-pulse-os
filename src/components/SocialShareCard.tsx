"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toPng } from "html-to-image";
import confetti from "canvas-confetti";
import { Check, Copy, Download, Share2, Sparkles, X } from "lucide-react";

export interface ShareCardPayload {
  title: string;
  subtitle?: string;
  body: string;
  badge?: string;
  location?: string;
  imageUrl?: string;
}

export function ShareCardButton({
  payload,
  compact = false,
}: {
  payload: ShareCardPayload;
  compact?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [exporting, setExporting] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);

  const shareUrl = typeof window !== "undefined" ? window.location.href : "https://naija-pulse-os.vercel.app";
  const fullCaption = [
    payload.badge ? `[${payload.badge}]` : "🔥 NAIJA PULSE OS",
    payload.title,
    payload.body,
    payload.location ? `📍 ${payload.location}` : "",
    `Live on Naija Pulse OS 🇳🇬✨ ${shareUrl}`,
  ]
    .filter(Boolean)
    .join("\n\n");

  const downloadCardPng = async () => {
    if (!cardRef.current) return null;
    setExporting(true);
    try {
      const dataUrl = await toPng(cardRef.current, { pixelRatio: 2 });
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `naija-pulse-${Date.now()}.png`;
      a.click();
      try {
        confetti({ particleCount: 28, spread: 55, origin: { y: 0.7 } });
      } catch {}
      return dataUrl;
    } catch {
      return null;
    } finally {
      setExporting(false);
    }
  };

  const nativeAutoShare = async () => {
    if (typeof navigator !== "undefined" && "share" in navigator) {
      try {
        await navigator.share({
          title: payload.title,
          text: fullCaption,
          url: shareUrl,
        });
        return;
      } catch {}
    }
    await downloadCardPng();
  };

  const copyCaption = () => {
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      void navigator.clipboard.writeText(fullCaption);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    }
  };

  const safeEncode = (s: string, maxChars?: number) => {
    const sliced = maxChars ? Array.from(s).slice(0, maxChars).join("") : s;
    const wellFormed =
      typeof (sliced as unknown as { toWellFormed?: () => string }).toWellFormed === "function"
        ? (sliced as unknown as { toWellFormed: () => string }).toWellFormed()
        : sliced.replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "");
    return encodeURIComponent(wellFormed);
  };

  const platforms = [
    {
      name: "WhatsApp",
      emoji: "💬",
      cls: "border-emerald-400/50 bg-emerald-500/20 text-emerald-200 hover:bg-emerald-500/35",
      href: `https://wa.me/?text=${safeEncode(fullCaption)}`,
    },
    {
      name: "Microblog Share",
      emoji: "𝕏",
      cls: "border-slate-500/50 bg-slate-800 text-white hover:bg-slate-700",
      href: `https://twitter.com/intent/tweet?text=${safeEncode(fullCaption, 260)}`,
    },
    {
      name: "Social Feed Share",
      emoji: "📘",
      cls: "border-blue-400/50 bg-blue-500/20 text-blue-200 hover:bg-blue-500/35",
      href: `https://www.facebook.com/sharer/sharer.php?u=${safeEncode(shareUrl)}&quote=${safeEncode(payload.title + " — " + payload.body)}`,
    },
    {
      name: "Telegram",
      emoji: "✈️",
      cls: "border-sky-400/50 bg-sky-500/20 text-sky-200 hover:bg-sky-500/35",
      href: `https://t.me/share/url?url=${safeEncode(shareUrl)}&text=${safeEncode(fullCaption)}`,
    },
    {
      name: "LinkedIn",
      emoji: "💼",
      cls: "border-indigo-400/50 bg-indigo-500/20 text-indigo-200 hover:bg-indigo-500/35",
      href: `https://www.linkedin.com/sharing/share-offsite/?url=${safeEncode(shareUrl)}`,
    },
  ];

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className={`inline-flex items-center gap-1 rounded-full border border-fuchsia-400/40 bg-fuchsia-500/15 font-mono font-bold text-fuchsia-200 hover:bg-fuchsia-500/30 transition ${
          compact ? "px-2 py-0.5 text-[9px]" : "px-2.5 py-0.5 text-[10px]"
        }`}
      >
        <Share2 className="h-3 w-3" /> SHARE CARD
      </button>

      {open &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[1100] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
            onClick={() => setOpen(false)}
          >
            <div
              className="w-full max-w-md rounded-2xl border border-fuchsia-500/40 bg-[#070b1a] p-4 space-y-3 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-fuchsia-300">
                  <Sparkles className="h-3.5 w-3.5" /> GEN-Z SHARE CARD STUDIO
                </span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-lg bg-slate-800 p-1 text-slate-300 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Branded PNG-exportable 2026 Story Card */}
              <div
                ref={cardRef}
                className="overflow-hidden rounded-2xl border border-cyan-400/40 bg-gradient-to-br from-[#081229] via-[#120b2e] to-[#061e24] p-4 space-y-2.5 shadow-xl"
              >
                <div className="flex items-center justify-between font-mono text-[9px]">
                  <span className="rounded-full bg-gradient-to-r from-fuchsia-500 to-cyan-500 px-2.5 py-0.5 font-extrabold text-slate-950">
                    {payload.badge || `NAIJA PULSE OS · ${new Date().getFullYear()}`}
                  </span>
                  {payload.location && <span className="text-cyan-300">📍 {payload.location}</span>}
                </div>
                {payload.imageUrl && payload.imageUrl !== "/icon.svg" && (
                  <img
                    src={payload.imageUrl}
                    alt={payload.title}
                    crossOrigin="anonymous"
                    className="h-36 w-full rounded-xl object-cover border border-white/15"
                  />
                )}
                <h4 className="text-base font-extrabold text-white leading-snug">{payload.title}</h4>
                {payload.subtitle && <p className="font-mono text-[10px] text-amber-300">{payload.subtitle}</p>}
                <p className="text-xs text-slate-200 leading-relaxed">{payload.body}</p>
                <div className="flex items-center justify-between border-t border-white/10 pt-2 font-mono text-[8px] text-slate-400">
                  <span>🇳🇬 NAIJA PULSE OS</span>
                  <span className="text-emerald-300">LIVE {new Date().getFullYear()} EDITION</span>
                </div>
              </div>

              {/* Platform Auto-Post Buttons */}
              <div className="space-y-1.5">
                <div className="font-mono text-[9px] font-bold uppercase text-slate-400">
                  AUTO-POST TO PLATFORM:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {platforms.map((pl) => (
                    <a
                      key={pl.name}
                      href={pl.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => copyCaption()}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 font-mono text-[10px] font-bold transition ${pl.cls}`}
                    >
                      <span>{pl.emoji}</span> {pl.name}
                    </a>
                  ))}
                  <button
                    type="button"
                    onClick={() => void nativeAutoShare()}
                    className="inline-flex items-center gap-1 rounded-lg border border-pink-400/50 bg-pink-500/20 px-2.5 py-1.5 font-mono text-[10px] font-bold text-pink-200 hover:bg-pink-500/35"
                  >
                    📱 More Share Apps
                  </button>
                </div>
              </div>

              <div className="flex gap-2 pt-1 font-mono text-[10px] font-bold">
                <button
                  type="button"
                  onClick={copyCaption}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 py-2 text-cyan-200 hover:bg-slate-800"
                >
                  {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied ? "CAPTION COPIED!" : "COPY CAPTION"}
                </button>
                <button
                  type="button"
                  disabled={exporting}
                  onClick={() => void downloadCardPng()}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-fuchsia-500 to-cyan-500 py-2 text-slate-950"
                >
                  <Download className="h-3.5 w-3.5" />
                  {exporting ? "SAVING..." : "SAVE PNG CARD"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
