"use client";

import { useEffect, useRef } from "react";
import Two from "two.js";

export function TwoNeuralOrb({ busy = false, size = 40 }: { busy?: boolean; size?: number }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const busyRef = useRef(busy);
  busyRef.current = busy;

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;
    el.innerHTML = "";

    const two = new Two({ width: size, height: size, type: Two.Types.svg }).appendTo(el);
    const cx = size / 2;
    const cy = size / 2;

    const outerRing = two.makeCircle(cx, cy, size * 0.42);
    outerRing.noFill();
    outerRing.stroke = "rgba(52, 211, 153, 0.55)";
    outerRing.linewidth = 1.5;

    const innerRing = two.makePolygon(cx, cy, size * 0.28, 6);
    innerRing.noFill();
    innerRing.stroke = "rgba(56, 189, 248, 0.75)";
    innerRing.linewidth = 1.25;

    const core = two.makeCircle(cx, cy, size * 0.13);
    core.fill = "#34d399";
    core.noStroke();

    two.bind("update", (frameCount: number) => {
      const speed = busyRef.current ? 0.08 : 0.025;
      const t = frameCount * speed;
      innerRing.rotation = t;
      outerRing.scale = 1 + Math.sin(t * 1.4) * (busyRef.current ? 0.09 : 0.04);
      core.scale = 1 + Math.cos(t * 2.0) * (busyRef.current ? 0.22 : 0.1);
      core.fill = busyRef.current ? "#f472b6" : "#34d399";
    });
    two.play();

    return () => {
      two.pause();
      el.innerHTML = "";
    };
  }, [size]);

  return (
    <div
      ref={hostRef}
      style={{ width: size, height: size }}
      className="relative flex shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-zinc-900/90 shadow-inner"
      aria-hidden="true"
    />
  );
}
