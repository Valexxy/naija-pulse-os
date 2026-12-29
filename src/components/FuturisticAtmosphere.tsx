"use client";

import { useEffect, useRef } from "react";
import Lenis from "lenis";

interface FuturisticAtmosphereProps {
  resolvedTheme: "dark" | "light" | "solar" | "storm" | "cyber";
}

export function FuturisticAtmosphere({ resolvedTheme }: FuturisticAtmosphereProps) {
  const glowRef = useRef<HTMLDivElement | null>(null);

  // 1. Lenis inertial smooth-scroll physics (2026/2027 spatial feel)
  useEffect(() => {
    if (typeof window === "undefined") return;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const lenis = new Lenis({
      lerp: 0.09,
      smoothWheel: true,
      syncTouch: false,
    });

    let rafId = 0;
    const raf = (time: number) => {
      lenis.raf(time);
      rafId = requestAnimationFrame(raf);
    };
    rafId = requestAnimationFrame(raf);

    return () => {
      cancelAnimationFrame(rafId);
      lenis.destroy();
    };
  }, []);

  // 2. Subtle pointer-reactive ambient light field (GPU composited, zero AI slop)
  useEffect(() => {
    const el = glowRef.current;
    if (!el || typeof window === "undefined") return;
    const onMove = (e: PointerEvent) => {
      el.style.setProperty("--mx", `${e.clientX}px`);
      el.style.setProperty("--my", `${e.clientY}px`);
    };
    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, []);

  const glowColor =
    resolvedTheme === "light"
      ? "rgba(14, 165, 233, 0.08)"
      : resolvedTheme === "solar"
        ? "rgba(245, 158, 11, 0.11)"
        : resolvedTheme === "storm"
          ? "rgba(56, 189, 248, 0.12)"
          : resolvedTheme === "cyber"
            ? "rgba(217, 70, 239, 0.12)"
            : "rgba(16, 185, 129, 0.10)";

  return (
    <div
      ref={glowRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-opacity duration-700"
      style={{
        background: `radial-gradient(560px circle at var(--mx, 50%) var(--my, 20%), ${glowColor}, transparent 72%)`,
      }}
    />
  );
}
