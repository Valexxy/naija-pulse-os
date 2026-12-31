"use client";

import { useEffect, useRef } from "react";
import { useUI } from "@/contexts";
import type { LangMode } from "@/lib/types";

const CACHE_KEY = "np_i18n_dom_v3";

function loadMemCache(): Record<string, string> {
  if (typeof window === "undefined") return {};
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || "{}") as Record<string, string>;
    // Clean any poisoned entries where cached value equals English source
    const cleaned: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw)) {
      const idx = k.indexOf(":");
      const src = idx >= 0 ? k.slice(idx + 1) : "";
      if (v && v.trim() && v.trim().toLowerCase() !== src.trim().toLowerCase()) {
        cleaned[k] = v;
      }
    }
    return cleaned;
  } catch {
    return {};
  }
}

function saveMemCache(map: Record<string, string>) {
  if (typeof window === "undefined") return;
  try {
    const keys = Object.keys(map);
    if (keys.length > 1600) {
      const trimmed: Record<string, string> = {};
      for (const k of keys.slice(-1200)) trimmed[k] = map[k];
      localStorage.setItem(CACHE_KEY, JSON.stringify(trimmed));
    } else {
      localStorage.setItem(CACHE_KEY, JSON.stringify(map));
    }
  } catch {}
}

function shouldSkipText(txt: string): boolean {
  if (!txt || txt.length < 2 || txt.length > 1800) return true;
  if (/^[@#₦$\d\s.,:%/+\-–—·|•°()[\]!?✕×✓►▶▲▼›‹→↗]+$/i.test(txt)) return true;
  if (/^(WAT|GMT|LDN|NYC|BER|GPS|SOS|AQI|NG|EN|USD|NGN|km|ms|H3)$/i.test(txt)) return true;
  if (/https?:\/\//i.test(txt)) return true;
  return false;
}

const origTextMap = new WeakMap<Text, string>();
const lastAppliedMap = new WeakMap<Text, string>();
const origAttrMap = new WeakMap<HTMLElement, { placeholder?: string; tip?: string }>();

/**
 * AutoDomTranslator — converts 100% of visible website text (header, main,
 * footer, news headlines, bottom dock, modals, placeholders & hover tips)
 * into Pidgin, Hausa, Yorùbá, or Igbo, and restores English cleanly.
 */
export function AutoDomTranslator({ triggerKey }: { triggerKey?: string }) {
  const { lang } = useUI();
  const activeRunIdRef = useRef(0);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.documentElement.dataset.npLang = lang;

    const collectNodesAndAttrs = () => {
      const textNodes: Text[] = [];
      const attrEls: HTMLElement[] = [];

      const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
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
            tag === "KBD" ||
            tag === "SELECT" ||
            tag === "OPTION" ||
            tag === "TEXTAREA" ||
            tag === "INPUT" ||
            parent.closest("[data-no-translate='true']")
          ) {
            return NodeFilter.FILTER_REJECT;
          }
          return NodeFilter.FILTER_ACCEPT;
        },
      });
      let cur: Node | null;
      while ((cur = walker.nextNode())) {
        textNodes.push(cur as Text);
      }

      document
        .querySelectorAll<HTMLElement>("input[placeholder], textarea[placeholder], [data-tip], button[title]")
        .forEach((el) => {
          if (!el.closest("[data-no-translate='true']")) {
            attrEls.push(el);
          }
        });

      return { textNodes, attrEls };
    };

    let isApplying = false;

    const restoreAllToEnglish = () => {
      isApplying = true;
      document.documentElement.dataset.npTranslating = "1";
      try {
        const { textNodes, attrEls } = collectNodesAndAttrs();
        for (const n of textNodes) {
          const orig = origTextMap.get(n);
          if (orig !== undefined && n.nodeValue !== orig) {
            n.nodeValue = orig;
          }
          lastAppliedMap.delete(n);
        }
        for (const el of attrEls) {
          const saved = origAttrMap.get(el);
          if (saved?.placeholder !== undefined) el.setAttribute("placeholder", saved.placeholder);
          if (saved?.tip !== undefined) el.setAttribute("data-tip", saved.tip);
        }
      } finally {
        delete document.documentElement.dataset.npTranslating;
        isApplying = false;
      }
    };

    // Always restore original English synchronously on every language change
    // so stale text from a previous language never lingers.
    restoreAllToEnglish();

    if (lang === "EN") {
      activeRunIdRef.current += 1;
      return;
    }

    let cancelled = false;
    let isBusy = false;
    let requeue = false;
    const myRunId = ++activeRunIdRef.current;

    const runTranslationPass = async (targetLang: LangMode) => {
      if (cancelled || activeRunIdRef.current !== myRunId) return;
      if (isBusy) {
        requeue = true;
        return;
      }
      isBusy = true;
      requeue = false;

      try {
        const { textNodes, attrEls } = collectNodesAndAttrs();
        const cache = loadMemCache();
        const pendingNodes: Array<{ node: Text; orig: string; lead: string; trail: string }> = [];
        const pendingAttrs: Array<{ el: HTMLElement; attr: "placeholder" | "data-tip"; orig: string }> = [];
        const uniqueToFetch: string[] = [];
        const priorityToFetch: string[] = [];
        const seenToFetch = new Set<string>();
        const vh = window.innerHeight || 800;

        const queueString = (trimmed: string, el?: HTMLElement | null) => {
          if (seenToFetch.has(trimmed)) return;
          seenToFetch.add(trimmed);
          const rect = el?.getBoundingClientRect();
          if (rect && rect.bottom >= -200 && rect.top <= vh + 450) {
            priorityToFetch.push(trimmed);
          } else {
            uniqueToFetch.push(trimmed);
          }
        };

        isApplying = true;
        try {
          for (const n of textNodes) {
            const current = n.nodeValue ?? "";
            const prevApplied = lastAppliedMap.get(n);
            let orig = origTextMap.get(n);

            // If React updated the text node in-place to a new English value, capture the new orig
            if (orig === undefined || (prevApplied !== undefined && current !== prevApplied && current !== orig)) {
              orig = current;
              origTextMap.set(n, orig);
            }

            const trimmed = orig.trim();
            if (shouldSkipText(trimmed)) continue;

            const lead = orig.match(/^\s*/)?.[0] || "";
            const trail = orig.match(/\s*$/)?.[0] || "";
            const cacheKey = `${targetLang}:${trimmed}`;
            if (cache[cacheKey]) {
              const nextVal = `${lead}${cache[cacheKey]}${trail}`;
              if (n.nodeValue !== nextVal) n.nodeValue = nextVal;
              lastAppliedMap.set(n, nextVal);
            } else {
              pendingNodes.push({ node: n, orig: trimmed, lead, trail });
              queueString(trimmed, n.parentElement);
            }
          }

          for (const el of attrEls) {
            let saved = origAttrMap.get(el);
            if (!saved) {
              saved = {
                placeholder: el.getAttribute("placeholder") ?? undefined,
                tip: el.getAttribute("data-tip") ?? el.getAttribute("title") ?? undefined,
              };
              origAttrMap.set(el, saved);
            }
            if (saved.placeholder && !shouldSkipText(saved.placeholder.trim())) {
              const pOrig = saved.placeholder.trim();
              const ck = `${targetLang}:${pOrig}`;
              if (cache[ck]) {
                el.setAttribute("placeholder", cache[ck]);
              } else {
                pendingAttrs.push({ el, attr: "placeholder", orig: pOrig });
                queueString(pOrig, el);
              }
            }
            if (saved.tip && !shouldSkipText(saved.tip.trim())) {
              const tOrig = saved.tip.trim();
              const ck = `${targetLang}:${tOrig}`;
              if (cache[ck]) {
                el.setAttribute("data-tip", cache[ck]);
                if (el.hasAttribute("title")) el.removeAttribute("title");
              } else {
                pendingAttrs.push({ el, attr: "data-tip", orig: tOrig });
                queueString(tOrig, el);
              }
            }
          }
        } finally {
          isApplying = false;
        }

        const orderedToFetch = [...priorityToFetch, ...uniqueToFetch];
        if (orderedToFetch.length === 0 || cancelled || activeRunIdRef.current !== myRunId) return;

        // Translate ALL untranslated strings in batches of 25 (viewport-first)
        const chunks: string[][] = [];
        for (let offset = 0; offset < orderedToFetch.length; offset += 25) {
          chunks.push(orderedToFetch.slice(offset, offset + 25));
        }

        for (let cIdx = 0; cIdx < chunks.length; cIdx += 3) {
          if (cancelled || activeRunIdRef.current !== myRunId) break;
          const batch = chunks.slice(cIdx, cIdx + 3);
          await Promise.all(
            batch.map(async (chunk) => {
              try {
                const res = await fetch("/api/translate", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ texts: chunk, lang: targetLang }),
                });
                if (!res.ok || cancelled || activeRunIdRef.current !== myRunId) return;
                const data = (await res.json()) as { translations?: string[] };
                const translatedList = data.translations ?? [];
                chunk.forEach((src, i) => {
                  const tr = translatedList[i]?.trim();
                  // Only persist actual translations (never cache untranslated English fallback)
                  if (tr && tr.toLowerCase() !== src.toLowerCase()) {
                    cache[`${targetLang}:${src}`] = tr;
                  }
                });
              } catch {}
            })
          );

          if (cancelled || activeRunIdRef.current !== myRunId) break;
          saveMemCache(cache);

          isApplying = true;
          document.documentElement.dataset.npTranslating = "1";
          try {
            for (const item of pendingNodes) {
              const tr = cache[`${targetLang}:${item.orig}`];
              if (tr) {
                const nextVal = `${item.lead}${tr}${item.trail}`;
                if (item.node.nodeValue !== nextVal) item.node.nodeValue = nextVal;
                lastAppliedMap.set(item.node, nextVal);
              }
            }
            for (const a of pendingAttrs) {
              const tr = cache[`${targetLang}:${a.orig}`];
              if (tr) {
                a.el.setAttribute(a.attr, tr);
                if (a.attr === "data-tip" && a.el.hasAttribute("title")) a.el.removeAttribute("title");
              }
            }
          } finally {
            delete document.documentElement.dataset.npTranslating;
            isApplying = false;
          }
        }
      } catch {
        // Keep UI responsive on transient failure
      } finally {
        isBusy = false;
        if (requeue && !cancelled && activeRunIdRef.current === myRunId) {
          requeue = false;
          setTimeout(() => void runTranslationPass(targetLang), 150);
        }
      }
    };

    const initialTimer = setTimeout(() => {
      void runTranslationPass(lang);
    }, 120);

    let mutTimer: ReturnType<typeof setTimeout> | null = null;
    const schedulePass = (delayMs: number) => {
      if (isApplying || cancelled || activeRunIdRef.current !== myRunId) return;
      if (mutTimer) clearTimeout(mutTimer);
      mutTimer = setTimeout(() => {
        void runTranslationPass(lang);
      }, delayMs);
    };

    const observer = new MutationObserver(() => {
      schedulePass(350);
    });
    const onScroll = () => {
      schedulePass(400);
    };

    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    window.addEventListener("scroll", onScroll, { passive: true });

    return () => {
      cancelled = true;
      clearTimeout(initialTimer);
      if (mutTimer) clearTimeout(mutTimer);
      observer.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, [lang, triggerKey]);

  return null;
}
