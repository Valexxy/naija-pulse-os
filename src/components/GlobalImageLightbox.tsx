"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Download, ExternalLink, X, ZoomIn } from "lucide-react";

interface LightboxState {
  src: string;
  alt: string;
}

export function GlobalImageLightbox() {
  const [image, setImage] = useState<LightboxState | null>(null);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const img = target.closest("img") as HTMLImageElement | null;
      if (!img) return;
      if (!img.closest("main")) return;
      if (img.dataset.noLightbox === "true") return;
      const rect = img.getBoundingClientRect();
      if (rect.width < 32 && rect.height < 32) return;
      const src = img.currentSrc || img.src;
      if (!src) return;
      // Don't hijack clicks inside links that navigate externally unless user clicks non-link image
      if (img.closest("a")) {
        e.preventDefault();
      }
      e.stopPropagation();
      setImage({ src, alt: img.alt || "Naija Pulse Image" });
    };

    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, []);

  const safeFile = (image?.alt || "naija-pulse-image")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "naija-pulse-image";

  const downloadHref = image
    ? image.src.startsWith("https://")
      ? `/api/image-proxy?download=1&name=${encodeURIComponent(`${safeFile}.jpg`)}&url=${encodeURIComponent(image.src)}`
      : image.src
    : "#";

  return (
    <AnimatePresence>
      {image && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/85 p-4 backdrop-blur-xl"
          onClick={() => setImage(null)}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 14 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.92, y: 14 }}
            transition={{ type: "spring", stiffness: 320, damping: 26 }}
            onClick={(e) => e.stopPropagation()}
            className="relative w-full max-w-2xl overflow-hidden rounded-3xl border border-cyan-400/35 bg-slate-950/95 p-4 shadow-2xl space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <ZoomIn className="h-4 w-4 shrink-0 text-cyan-300" />
                <span className="font-sans text-sm font-bold text-white truncate">{image.alt}</span>
              </div>
              <button
                type="button"
                onClick={() => setImage(null)}
                aria-label="Close image viewer"
                className="rounded-xl border border-white/15 bg-white/5 p-1.5 text-slate-300 hover:bg-white/15 hover:text-white transition"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex items-center justify-center overflow-hidden rounded-2xl border border-white/10 bg-black/60 max-h-[68vh]">
              <img
                src={image.src}
                alt={image.alt}
                referrerPolicy="no-referrer"
                className="max-h-[66vh] w-auto max-w-full object-contain"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <span className="font-mono text-[10px] text-slate-400">
                Full-resolution viewer · Tap Download to save
              </span>
              <div className="flex items-center gap-2">
                {image.src.startsWith("https://") && (
                  <a
                    href={image.src}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-[11px] font-bold text-slate-200 hover:border-cyan-400/50 transition"
                  >
                    <span>Open Original</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                )}
                <a
                  href={downloadHref}
                  download={`${safeFile}.jpg`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-cyan-500 px-3.5 py-1.5 font-mono text-[11px] font-bold text-slate-950 hover:brightness-110 transition"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Download</span>
                </a>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
