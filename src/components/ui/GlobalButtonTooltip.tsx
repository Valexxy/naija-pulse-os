"use client";

import { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useUI } from "@/contexts";
import {
  useFloating,
  autoUpdate,
  offset,
  flip,
  shift,
  FloatingPortal,
} from "@floating-ui/react";

function deriveTip(el: HTMLElement): string | null {
  const explicit =
    el.getAttribute("data-tip") ||
    el.getAttribute("title") ||
    el.getAttribute("aria-label");

  if (explicit) {
    if (el.hasAttribute("title")) {
      el.setAttribute("data-tip", explicit);
      el.removeAttribute("title");
    }
    return explicit.trim();
  }

  const rawText = (el.innerText || "").replace(/\s+/g, " ").trim();
  if (!rawText || rawText.length > 60) return null;
  if (/^[✕×+-]$/.test(rawText)) return "Close or toggle";
  return `Tap: ${rawText}`;
}

export function GlobalButtonTooltip() {
  const { hoverTips } = useUI();
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const [tip, setTip] = useState<string>("");

  const { refs, floatingStyles } = useFloating({
    open: Boolean(target && tip),
    placement: "top",
    whileElementsMounted: autoUpdate,
    middleware: [offset(8), flip(), shift({ padding: 8 })],
  });

  useEffect(() => {
    if (!hoverTips) {
      setTarget(null);
      setTip("");
      return;
    }
    let hoverTimer: ReturnType<typeof setTimeout> | null = null;

    const clear = () => {
      if (hoverTimer) {
        clearTimeout(hoverTimer);
        hoverTimer = null;
      }
      setTarget(null);
      setTip("");
    };

    const onOver = (e: Event) => {
      const node = e.target as HTMLElement | null;
      if (!node) return;
      const btn = node.closest("button, [role='button']") as HTMLElement | null;
      if (!btn || btn.closest("[data-smart-tooltip='true']")) {
        clear();
        return;
      }
      const text = deriveTip(btn);
      if (!text) {
        clear();
        return;
      }
      if (hoverTimer) clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => {
        refs.setReference(btn);
        setTip(text);
        setTarget(btn);
      }, 180);
    };

    const onOut = (e: Event) => {
      const rel = (e as MouseEvent).relatedTarget as HTMLElement | null;
      if (rel && target && target.contains(rel)) return;
      clear();
    };

    document.addEventListener("pointerover", onOver, true);
    document.addEventListener("pointerout", onOut, true);
    document.addEventListener("pointerdown", clear, true);
    window.addEventListener("scroll", clear, true);
    return () => {
      clear();
      document.removeEventListener("pointerover", onOver, true);
      document.removeEventListener("pointerout", onOut, true);
      document.removeEventListener("pointerdown", clear, true);
      window.removeEventListener("scroll", clear, true);
    };
  }, [refs, target, hoverTips]);

  if (!hoverTips) return null;

  return (
    <FloatingPortal>
      <AnimatePresence>
        {target && tip && (
          <div
            ref={refs.setFloating}
            style={floatingStyles}
            className="z-[1000] pointer-events-none"
          >
            <motion.div
              initial={{ opacity: 0, y: 5, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 3, scale: 0.95 }}
              transition={{ duration: 0.15, ease: [0.22, 1, 0.36, 1] }}
              className="max-w-[240px] rounded-xl border border-cyan-400/35 bg-slate-950/95 px-3 py-1.5 font-sans text-[11px] font-medium leading-snug text-cyan-50 shadow-[0_10px_28px_rgba(6,182,212,0.22)] backdrop-blur-xl"
            >
              {tip}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </FloatingPortal>
  );
}
