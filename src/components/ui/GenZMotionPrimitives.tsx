"use client";

import { motion, useScroll, useSpring } from "motion/react";
import { useRef, type ReactNode } from "react";

export function FlyInCard({
  children,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 20, scale: 0.97 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 320, damping: 24, delay }}
      className={className}
    >
      {children}
    </motion.div>
  );
}

export function JumpTile({
  children,
  onClick,
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  onClick?: () => void;
  delay?: number;
  className?: string;
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      initial={{ opacity: 0, y: 18, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 380, damping: 22, delay }}
      whileHover={{ y: -4, scale: 1.03 }}
      whileTap={{ scale: 0.93, y: 2 }}
      className={className}
    >
      {children}
    </motion.button>
  );
}

export function RotatingIcon({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <motion.span
      animate={{
        y: [0, -2, 0],
        scale: [1, 1.08, 1],
      }}
      transition={{ duration: 2.6, repeat: Infinity, ease: "easeInOut" }}
      whileHover={{ rotate: 360, scale: 1.2, transition: { type: "spring", stiffness: 260, damping: 14 } }}
      whileTap={{ scale: 0.9 }}
      className={`inline-flex items-center justify-center ${className}`}
    >
      {children}
    </motion.span>
  );
}

export function MotionScrollRail({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  const railRef = useRef<HTMLDivElement | null>(null);
  const { scrollXProgress } = useScroll({ container: railRef });
  const scaleX = useSpring(scrollXProgress, { stiffness: 260, damping: 28, restDelta: 0.001 });

  return (
    <div className="space-y-1 min-w-0">
      <div
        ref={railRef}
        className={`np-hscroll-animated flex flex-nowrap overflow-x-auto no-scrollbar ${className}`}
      >
        {children}
      </div>
      <div className="h-[2px] w-full overflow-hidden rounded-full bg-white/10 sm:hidden">
        <motion.div
          style={{ scaleX }}
          className="h-full w-full origin-left rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-fuchsia-400"
        />
      </div>
    </div>
  );
}
