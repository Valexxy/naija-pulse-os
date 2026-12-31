"use client";

import { useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "motion/react";
import { useUI } from "@/contexts";
import {
  useFloating,
  autoUpdate,
  offset,
  flip,
  shift,
  useHover,
  useFocus,
  useDismiss,
  useRole,
  useInteractions,
  FloatingPortal,
} from "@floating-ui/react";

export function SmartTooltip({
  content,
  children,
}: {
  content: string;
  children: ReactNode;
}) {
  const { hoverTips } = useUI();
  const [open, setOpen] = useState(false);

  const { refs, floatingStyles, context } = useFloating({
    open,
    onOpenChange: setOpen,
    placement: "top",
    whileElementsMounted: autoUpdate,
    middleware: [offset(8), flip(), shift({ padding: 8 })],
  });

  const hover = useHover(context, { move: false, delay: { open: 140, close: 60 } });
  const focus = useFocus(context);
  const dismiss = useDismiss(context);
  const role = useRole(context, { role: "tooltip" });

  const { getReferenceProps, getFloatingProps } = useInteractions([hover, focus, dismiss, role]);

  return (
    <>
      <span ref={refs.setReference} {...getReferenceProps()} data-smart-tooltip="true" className="inline-flex max-w-full">
        {children}
      </span>
      <FloatingPortal>
        <AnimatePresence>
          {open && hoverTips && (
            <div
              ref={refs.setFloating}
              style={floatingStyles}
              {...getFloatingProps()}
              className="z-[999] pointer-events-none"
            >
              <motion.div
                initial={{ opacity: 0, y: 5, scale: 0.94 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: 3, scale: 0.95 }}
                transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
                className="max-w-[250px] rounded-xl border border-cyan-400/35 bg-slate-950/95 px-3 py-2 font-sans text-[11px] font-medium leading-snug text-cyan-50 shadow-[0_10px_28px_rgba(6,182,212,0.22)] backdrop-blur-xl"
              >
                {content}
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </FloatingPortal>
    </>
  );
}
