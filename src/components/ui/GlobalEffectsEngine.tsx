"use client";

import { useEffect } from "react";

/**
 * GlobalEffectsEngine — lightweight, zero-lag event-driven 2026 spatial polish:
 * 1. Radial cursor spotlight (--mx / --my) across .bento-card surfaces
 * 2. Crisp circular tap ripple on buttons & links
 * 3. Double-tap / double-click floating 🔥 reaction burst
 * 4. Inline "Copied ✓" floating badge on clipboard copy
 * 5. Smooth blur-to-sharp image fade-in on load
 */
export function GlobalEffectsEngine() {
  useEffect(() => {
    if (typeof document === "undefined") return;
    if (document.documentElement.dataset.lite === "true") return;

    const spawnBurst = (x: number, y: number, label: string, cls: string) => {
      const el = document.createElement("span");
      el.className = cls;
      el.style.left = `${x}px`;
      el.style.top = `${y}px`;
      el.textContent = label;
      document.body.appendChild(el);
      setTimeout(() => el.remove(), 820);
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const target = e.target as HTMLElement | null;
      const card = target?.closest(".bento-card") as HTMLElement | null;
      if (!card) return;
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty("--mx", `${x}px`);
      card.style.setProperty("--my", `${y}px`);
      // Gen-Z subtle 3D magnetic tilt (±1.8deg)
      const rx = (((y / Math.max(1, rect.height)) - 0.5) * -2.8).toFixed(2);
      const ry = (((x / Math.max(1, rect.width)) - 0.5) * 2.8).toFixed(2);
      card.style.setProperty("--rx", `${rx}deg`);
      card.style.setProperty("--ry", `${ry}deg`);
    };

    let pressTimer: ReturnType<typeof setTimeout> | null = null;
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      const btn = target?.closest("button, a") as HTMLElement | null;
      if (btn) {
        if (e.pointerType === "touch" && navigator.vibrate) {
          navigator.vibrate(6);
        }
        const ripple = document.createElement("span");
        ripple.className = "np-tap-ripple";
        ripple.style.left = `${e.clientX}px`;
        ripple.style.top = `${e.clientY}px`;
        document.body.appendChild(ripple);
        setTimeout(() => ripple.remove(), 480);
      }
      // Long-press radial aura pulse
      if (pressTimer) clearTimeout(pressTimer);
      pressTimer = setTimeout(() => {
        spawnBurst(e.clientX, e.clientY, "✨", "np-dbltap-burst");
        if (navigator.vibrate) navigator.vibrate(12);
      }, 460);
    };
    const cancelPress = () => {
      if (pressTimer) {
        clearTimeout(pressTimer);
        pressTimer = null;
      }
    };

    const onDblClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest("input, textarea, select, button, a")) return;
      if (!target.closest(".bento-card, article")) return;
      spawnBurst(e.clientX, e.clientY, "🔥", "np-dbltap-burst");
    };

    const onCopy = () => {
      const active = document.activeElement as HTMLElement | null;
      const rect = active?.getBoundingClientRect();
      const x = rect ? rect.left + rect.width / 2 : window.innerWidth / 2;
      const y = rect ? Math.max(24, rect.top - 8) : 64;
      spawnBurst(x, y, "Copied ✓", "np-copied-toast");
    };

    const onImgLoad = (e: Event) => {
      const img = e.target as HTMLElement | null;
      if (img && img.tagName === "IMG") {
        img.classList.add("np-img-loaded");
      }
    };

    // 6. Global dynamic scroll color + kinetic scroll motion across page & all scrollables
    let lastScrollY = window.scrollY;
    let windowScrollTimer: ReturnType<typeof setTimeout> | null = null;
    const innerTimers = new WeakMap<HTMLElement, ReturnType<typeof setTimeout>>();

    const PALETTES = [
      { from: "#10b981", mid: "#22d3ee", to: "#38bdf8", accent: "#10b981", glow: "rgba(16,185,129,0.55)" },
      { from: "#22d3ee", mid: "#6366f1", to: "#e879f9", accent: "#22d3ee", glow: "rgba(34,211,238,0.55)" },
      { from: "#a855f7", mid: "#ec4899", to: "#f59e0b", accent: "#e879f9", glow: "rgba(232,121,249,0.55)" },
      { from: "#f59e0b", mid: "#10b981", to: "#22d3ee", accent: "#f59e0b", glow: "rgba(245,158,11,0.55)" },
    ];

    const onWindowScroll = () => {
      const root = document.documentElement;
      const curY = window.scrollY;
      const delta = curY - lastScrollY;
      lastScrollY = curY;

      const maxScroll = Math.max(1, root.scrollHeight - window.innerHeight);
      const ratio = Math.min(1, Math.max(0, curY / maxScroll));
      const p = PALETTES[Math.min(PALETTES.length - 1, Math.floor(ratio * PALETTES.length))];

      root.style.setProperty("--np-scroll-from", p.from);
      root.style.setProperty("--np-scroll-mid", p.mid);
      root.style.setProperty("--np-scroll-to", p.to);
      root.style.setProperty("--np-scroll-accent", p.accent);
      root.style.setProperty("--np-scroll-glow", p.glow);

      const shift = Math.max(-14, Math.min(14, delta * 0.42));
      const scale = Math.max(0.984, 1 - Math.min(0.016, Math.abs(delta) * 0.0008));
      root.style.setProperty("--np-scroll-shift", `${shift.toFixed(2)}px`);
      root.style.setProperty("--np-scroll-scale", scale.toFixed(4));
      root.dataset.npScrolling = "true";

      if (windowScrollTimer) clearTimeout(windowScrollTimer);
      windowScrollTimer = setTimeout(() => {
        root.style.setProperty("--np-scroll-shift", "0px");
        root.style.setProperty("--np-scroll-scale", "1");
        delete root.dataset.npScrolling;
      }, 170);
    };

    const onAnyScroll = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target || target === document.documentElement || target === (document.body as HTMLElement)) return;
      if (!(target instanceof HTMLElement)) return;
      target.style.setProperty("--np-inner-shift", "-2px");
      target.dataset.npInnerScrolling = "true";
      const prev = innerTimers.get(target);
      if (prev) clearTimeout(prev);
      innerTimers.set(
        target,
        setTimeout(() => {
          target.style.setProperty("--np-inner-shift", "0px");
          delete target.dataset.npInnerScrolling;
        }, 180)
      );
    };

    // 7. Universal IntersectionObserver scroll-reveal for cards & articles
    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          if (entry.isIntersecting) {
            el.classList.remove("np-scroll-reveal-pending");
            el.classList.add("np-scroll-reveal-visible");
          }
        }
      },
      { threshold: 0.01, rootMargin: "120px 0px 120px 0px" }
    );

    const observeCards = () => {
      document.querySelectorAll<HTMLElement>("main section.bento-card, main article").forEach((el) => {
        if (el.dataset.npObserved === "1") return;
        el.dataset.npObserved = "1";
        const rect = el.getBoundingClientRect();
        if (rect.top > window.innerHeight * 0.95) {
          el.classList.add("np-scroll-reveal-pending");
        }
        io.observe(el);
      });
    };
    observeCards();
    const mo = new MutationObserver(() => observeCards());
    mo.observe(document.body, { childList: true, subtree: true });

    document.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerdown", onPointerDown, { passive: true });
    document.addEventListener("pointerup", cancelPress, { passive: true });
    document.addEventListener("pointercancel", cancelPress, { passive: true });
    document.addEventListener("dblclick", onDblClick);
    document.addEventListener("copy", onCopy);
    document.addEventListener("load", onImgLoad, true);
    window.addEventListener("scroll", onWindowScroll, { passive: true });
    document.addEventListener("scroll", onAnyScroll, { capture: true, passive: true });
    return () => {
      cancelPress();
      document.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("pointerup", cancelPress);
      document.removeEventListener("pointercancel", cancelPress);
      document.removeEventListener("dblclick", onDblClick);
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("load", onImgLoad, true);
      window.removeEventListener("scroll", onWindowScroll);
      document.removeEventListener("scroll", onAnyScroll, { capture: true });
      if (windowScrollTimer) clearTimeout(windowScrollTimer);
      io.disconnect();
      mo.disconnect();
    };
  }, []);

  return null;
}
