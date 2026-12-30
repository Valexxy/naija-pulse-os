"use client";

import { AlertTriangle, CheckCircle2, ChevronDown, ChevronUp, Lock, Sun, Wrench } from "lucide-react";
import { useState } from "react";
import { useAuth, useGeo } from "@/contexts";
import { resilientPost } from "@/lib/offline-sync";
import { pulseBus } from "@/lib/pulse-event-bus";

interface ProjectItem {
  id: string;
  label: string;
  icon: string;
  category: string;
}

const LGA_INFRA_ITEMS: ProjectItem[] = [
  { id: "solar-grid", label: "Community Solar Mini-Grid / Streetlights", icon: "☀️", category: "Clean Energy" },
  { id: "clinic", label: "Primary Health Centre (PHC)", icon: "🏥", category: "Healthcare" },
  { id: "water", label: "Public Borehole / Water Point", icon: "💧", category: "Water & Sanitation" },
  { id: "road", label: "Main LGA Road / Drainage", icon: "🛣️", category: "Infrastructure" },
];

export function LgaProjectTracker() {
  const { user } = useAuth();
  const { locationIntel } = useGeo();
  const [open, setOpen] = useState(false);
  const [statuses, setStatuses] = useState<Record<string, "WORKING" | "REPAIR" | "STALLED">>({});
  const [notice, setNotice] = useState<string | null>(null);

  const lga = locationIntel?.lga || locationIntel?.town || locationIntel?.city || "Your LGA";
  const state = (locationIntel?.state || "Nigeria").replace(/\s+state$/i, "").trim();

  const reportStatus = async (item: ProjectItem, status: "WORKING" | "REPAIR" | "STALLED") => {
    if (!user) {
      setNotice("Sign in required to submit verified LGA project reports.");
      pulseBus.emit("auth:open", {});
      return;
    }
    setStatuses((prev) => ({ ...prev, [item.id]: status }));
    const labelMap = {
      WORKING: "Working Properly",
      REPAIR: "Needs Repair",
      STALLED: "Stalled / Not Working",
    };
    const result = await resilientPost("/api/ground-truth/claims", {
      town: lga,
      category: "event",
      text: `[CIVIC TRACKER] ${item.icon} ${item.label} in ${lga}, ${state}: ${labelMap[status]}.`,
    });
    if (result.ok && !result.queued) {
      setNotice(`✓ Logged ${item.label} (${labelMap[status]}) for ${lga} — visible to NGOs & Ministries.`);
      pulseBus.emit("ground-truth:updated", {});
    } else if (result.queued) {
      setNotice(`Offline mode: queued ${item.label} (${labelMap[status]}) — will auto-sync when online.`);
    } else {
      setNotice("Could not submit report right now.");
    }
  };

  return (
    <section className="bento-card rounded-2xl border border-amber-500/25 bg-slate-950/80 p-3.5 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sun className="h-4 w-4 text-amber-400" />
          <div>
            <h3 className="font-mono text-xs font-bold uppercase text-amber-300">
              🏗️ TRACK MY LGA PROJECT &amp; SOLAR GRID · {lga.toUpperCase()}
            </h3>
            <p className="font-sans text-xs text-slate-300">
              1-tap citizen accountability for {lga}, {state} — verify working solar grids, clinics, water &amp; roads.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="inline-flex items-center gap-1 rounded-xl border border-amber-400/35 bg-amber-500/15 px-3 py-1.5 font-mono text-xs font-bold text-amber-200 hover:bg-amber-500/25 transition"
        >
          <span>{open ? "Collapse" : "Verify Projects"}</span>
          {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
        </button>
      </div>

      {open && (
        <div className="space-y-2.5 pt-2 border-t border-white/10">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {LGA_INFRA_ITEMS.map((item) => {
              const cur = statuses[item.id];
              return (
                <div key={item.id} className="ios-squircle border border-white/10 bg-black/40 p-3 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-sans text-xs font-bold text-white">
                      {item.icon} {item.label}
                    </span>
                    <span className="font-mono text-[10px] text-slate-400">{item.category}</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
                    <button
                      type="button"
                      onClick={() => void reportStatus(item, "WORKING")}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold transition ${
                        cur === "WORKING"
                          ? "border-emerald-400 bg-emerald-500/25 text-emerald-200"
                          : "border-white/15 bg-white/5 text-slate-200 hover:border-emerald-400/50"
                      }`}
                    >
                      <CheckCircle2 className="h-3 w-3" /> Working
                    </button>
                    <button
                      type="button"
                      onClick={() => void reportStatus(item, "REPAIR")}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold transition ${
                        cur === "REPAIR"
                          ? "border-amber-400 bg-amber-500/25 text-amber-200"
                          : "border-white/15 bg-white/5 text-slate-200 hover:border-amber-400/50"
                      }`}
                    >
                      <Wrench className="h-3 w-3" /> Needs Repair
                    </button>
                    <button
                      type="button"
                      onClick={() => void reportStatus(item, "STALLED")}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold transition ${
                        cur === "STALLED"
                          ? "border-rose-400 bg-rose-500/25 text-rose-200"
                          : "border-white/15 bg-white/5 text-slate-200 hover:border-rose-400/50"
                      }`}
                    >
                      <AlertTriangle className="h-3 w-3" /> Stalled
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          {notice && <p className="font-mono text-xs font-bold text-emerald-300">{notice}</p>}
        </div>
      )}
    </section>
  );
}
