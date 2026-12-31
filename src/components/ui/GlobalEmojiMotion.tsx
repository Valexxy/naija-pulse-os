"use client";

import { useEffect } from "react";

const EMOJI_RE = /(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)/gu;

/**
 * GlobalEmojiMotion — wraps visible Unicode emojis across the platform in
 * GPU-accelerated `.np-emoji-motion` spans so every emoji has smooth,
 * living motion without touching React state or breaking layouts.
 */
export function GlobalEmojiMotion() {
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;

    const processRoot = (root: Node) => {
      if (document.documentElement.dataset.npTranslating === "1") return;
      if (document.documentElement.dataset.npLang && document.documentElement.dataset.npLang !== "EN") return;
      const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
        acceptNode(node) {
          const parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          const tag = parent.tagName;
          if (
            tag === "SCRIPT" ||
            tag === "STYLE" ||
            tag === "NOSCRIPT" ||
            tag === "CODE" ||
            tag === "PRE" ||
            tag === "TEXTAREA" ||
            tag === "INPUT" ||
            tag === "SELECT" ||
            tag === "OPTION" ||
            parent.classList.contains("np-emoji-motion") ||
            parent.closest(".np-emoji-motion")
          ) {
            return NodeFilter.FILTER_REJECT;
          }
          if (!node.nodeValue || !EMOJI_RE.test(node.nodeValue)) {
            return NodeFilter.FILTER_REJECT;
          }
          EMOJI_RE.lastIndex = 0;
          return NodeFilter.FILTER_ACCEPT;
        },
      });

      const targets: Text[] = [];
      let cur: Node | null;
      while ((cur = walker.nextNode())) {
        targets.push(cur as Text);
      }

      for (const textNode of targets) {
        const val = textNode.nodeValue;
        const parent = textNode.parentElement;
        if (!val || !parent) continue;
        const trimmed = val.trim();
        // Pure-emoji element: animate parent directly without detaching React's textNode
        if (parent.childNodes.length === 1 && trimmed.length <= 6 && /^(\p{Extended_Pictographic}(?:\uFE0F|\u200D\p{Extended_Pictographic})*)+$/u.test(trimmed)) {
          parent.classList.add("np-emoji-motion");
          parent.style.animationDelay = `${(trimmed.length % 5) * 0.2}s`;
          continue;
        }
        // Only split mixed text+emoji inside prose/heading/label containers to stay 100% React-safe
        if (!/^(P|H1|H2|H3|H4|LI|DIV|A)$/.test(parent.tagName)) continue;
        EMOJI_RE.lastIndex = 0;
        const parts = val.split(EMOJI_RE);
        if (parts.length <= 1) continue;

        const frag = document.createDocumentFragment();
        parts.forEach((part, idx) => {
          if (!part) return;
          if (idx % 2 === 1) {
            const span = document.createElement("span");
            span.className = "np-emoji-motion";
            span.setAttribute("data-no-translate", "true");
            span.style.animationDelay = `${((idx + val.length) % 7) * 0.18}s`;
            span.textContent = part;
            frag.appendChild(span);
          } else {
            frag.appendChild(document.createTextNode(part));
          }
        });
        parent.replaceChild(frag, textNode);
      }
    };

    const initTimer = setTimeout(() => processRoot(document.body), 250);

    let mutTimer: ReturnType<typeof setTimeout> | null = null;
    const observer = new MutationObserver(() => {
      if (mutTimer) clearTimeout(mutTimer);
      mutTimer = setTimeout(() => processRoot(document.body), 350);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    return () => {
      clearTimeout(initTimer);
      if (mutTimer) clearTimeout(mutTimer);
      observer.disconnect();
    };
  }, []);

  return null;
}
