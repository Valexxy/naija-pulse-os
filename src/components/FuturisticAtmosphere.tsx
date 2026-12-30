"use client";

import { useEffect, useRef } from "react";
import Lenis from "lenis";
import { createNoise2D } from "simplex-noise";

interface FuturisticAtmosphereProps {
  resolvedTheme: "dark" | "light" | "solar" | "storm" | "cyber";
}

export function FuturisticAtmosphere({ resolvedTheme }: FuturisticAtmosphereProps) {
  const glowRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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

  // 2. Organic simplex-noise liquid aurora mesh (low-res GPU-scaled canvas)
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === "undefined") return;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (prefersReduced) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const noise2D = createNoise2D();
    const cols = 48;
    const rows = 28;
    canvas.width = cols;
    canvas.height = rows;

    const palette: Record<FuturisticAtmosphereProps["resolvedTheme"], [number, number, number]> = {
      dark: [16, 185, 129],
      light: [14, 165, 233],
      solar: [245, 158, 11],
      storm: [56, 189, 248],
      cyber: [217, 70, 239],
    };
    const [r, g, b] = palette[resolvedTheme];

    let rafId = 0;
    let lastDraw = 0;
    const render = (now: number) => {
      rafId = requestAnimationFrame(render);
      if (now - lastDraw < 50) return; // ~20fps fluid drift for zero CPU overhead
      lastDraw = now;

      const t = now * 0.00018;
      const img = ctx.createImageData(cols, rows);
      const data = img.data;
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const n = noise2D(x * 0.075 + t, y * 0.095 - t * 0.65);
          const alpha = Math.max(0, Math.min(28, Math.round((n + 0.35) * 20)));
          const idx = (y * cols + x) * 4;
          data[idx] = r;
          data[idx + 1] = g;
          data[idx + 2] = b;
          data[idx + 3] = alpha;
        }
      }
      ctx.putImageData(img, 0, 0);
    };
    rafId = requestAnimationFrame(render);

    return () => cancelAnimationFrame(rafId);
  }, [resolvedTheme]);

  // 3. Subtle pointer-reactive ambient light field (GPU composited, zero AI slop)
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
    >
      <canvas
        ref={canvasRef}
        className="h-full w-full opacity-80 blur-3xl scale-110"
      />
    </div>
  );
}
