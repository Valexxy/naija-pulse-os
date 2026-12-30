"use client";

import { motion } from "motion/react";
import type { ReactNode } from "react";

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
      animate={{ rotate: [0, 10, -10, 0] }}
      transition={{ duration: 3.4, repeat: Infinity, ease: "easeInOut" }}
      whileHover={{ rotate: 360, transition: { duration: 0.55 } }}
      className={`inline-flex items-center justify-center ${className}`}
    >
      {children}
    </motion.span>
  );
}
