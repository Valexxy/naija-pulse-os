"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import {
  Building2,
  Bus,
  Compass,
  Droplets,
  Landmark,
  ShieldAlert,
  Signal,
  Store,
  TreePine,
  Utensils,
  Zap,
} from "lucide-react";
import { buildVisitorGuide } from "@/lib/visitor-intel";

interface VisitorGuideCardProps {
  stateName: string;
  townName?: string;
  capital?: string;
}

export function VisitorGuideCard({ stateName, townName, capital }: VisitorGuideCardProps) {
  const [open, setOpen] = useState(false);
  const [showAllItems, setShowAllItems] = useState(false);
  const [mode, setMode] = useState<"village" | "town">("village");
  const guide = buildVisitorGuide(stateName || "Nigeria", townName, capital || stateName);

  const items =
    mode === "village"
      ? [
          { icon: Store, label: "Market-Day Cycle", text: guide.village.marketCycle, color: "text-amber-300" },
          { icon: Landmark, label: "Palace & Etiquette", text: guide.village.palaceEtiquette, color: "text-emerald-300" },
          { icon: Signal, label: "Network, POS & Cash", text: guide.village.telecomAndCash, color: "text-cyan-300" },
          { icon: Compass, label: "Last-Mile Access", text: guide.village.lastMileAccess, color: "text-fuchsia-300" },
          { icon: Droplets, label: "Water & PHC Clinic", text: guide.village.waterAndHealth, color: "text-sky-300" },
        ]
      : [
          { icon: Bus, label: "Transit & Fares", text: guide.town.transitAndFares, color: "text-cyan-300" },
          { icon: Zap, label: "Power, Solar & Work", text: guide.town.powerAndWork, color: "text-amber-300" },
          { icon: Building2, label: "24/7 Health & Banks", text: guide.town.healthAndBanking, color: "text-emerald-300" },
          { icon: Utensils, label: "Food & Lodging", text: guide.town.foodAndLodging, color: "text-fuchsia-300" },
          { icon: ShieldAlert, label: "Traffic & Advisories", text: guide.town.advisoriesAndTraffic, color: "text-rose-300" },
        ];

  return (
    <div className="ios-squircle border border-cyan-500/25 bg-slate-950/75 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
            VISITOR SURVIVAL GUIDE · {guide.zone.toUpperCase()}
          </div>
          <p className="font-sans text-[11px] text-slate-300">
            Essential ground rules for {townName || stateName}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="inline-flex rounded-xl border border-white/10 bg-black/40 p-0.5 font-mono text-[10px] font-bold">
            <button
              type="button"
              onClick={() => {
                setMode("village");
                setOpen(true);
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${
                mode === "village"
                  ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/40"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <TreePine className="h-3 w-3" />
              <span>Village</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("town");
                setOpen(true);
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 transition ${
                mode === "town"
                  ? "bg-cyan-500/25 text-cyan-200 border border-cyan-400/40"
                  : "text-slate-400 hover:text-white"
              }`}
            >
              <Building2 className="h-3 w-3" />
              <span>Town &amp; City</span>
            </button>
          </div>
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25 transition"
          >
            {open ? "Hide ▲" : "Show Guide ▼"}
          </button>
        </div>
      </div>

      {open && (
      <AnimatePresence mode="wait">
        <motion.div
          key={mode}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.2 }}
          className="space-y-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {(showAllItems ? items : items.slice(0, 1)).map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="rounded-xl border border-white/10 bg-white/[0.03] px-2.5 py-2 space-y-0.5"
                >
                  <div className={`flex items-center gap-1.5 font-mono text-[10px] font-bold uppercase ${item.color}`}>
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span>{item.label}</span>
                  </div>
                  <p className="font-sans text-[11px] leading-relaxed text-slate-200">{item.text}</p>
                </div>
              );
            })}
          </div>
          {items.length > 1 && (
            <button
              type="button"
              onClick={() => setShowAllItems((v) => !v)}
              className="rounded-xl border border-white/15 bg-white/5 px-3 py-1 font-mono text-[10px] font-bold text-cyan-200 hover:bg-white/10 transition"
            >
              {showAllItems ? "Collapse extra tips ▲" : `+${items.length - 1} more survival tips ▼`}
            </button>
          )}
        </motion.div>
      </AnimatePresence>
      )}
    </div>
  );
}
