"use client";

import { BellPlus, CalendarClock, ChevronDown, ChevronUp, Tv } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";

interface EpgSlot {
  timeWat: string;
  title: string;
  category: string;
  isLive?: boolean;
}

interface EpgPayload {
  nowPlaying: EpgSlot | null;
  upcoming: EpgSlot[];
  source: string;
  verified?: boolean;
}

export function TvEpgStrip({ channelName, groupName }: { channelName: string; groupName?: string }) {
  const [open, setOpen] = useState(false);
  const [epg, setEpg] = useState<EpgPayload | null>(null);

  useEffect(() => {
    if (!channelName) return;
    fetch(`/api/tv-epg?channel=${encodeURIComponent(channelName)}&group=${encodeURIComponent(groupName || "General")}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: EpgPayload | null) => {
        if (d) setEpg(d);
      })
      .catch(() => {});
  }, [channelName, groupName]);

  if (!epg) {
    return (
      <div className="mt-2 rounded-xl border border-cyan-500/25 bg-slate-950/85 px-3 py-2 flex items-center justify-between font-mono text-[11px] text-cyan-200">
        <span className="inline-flex items-center gap-2">
          <Tv className="h-3.5 w-3.5 text-cyan-400" />
          <span>Checking live TV guide for {channelName}...</span>
        </span>
      </div>
    );
  }

  if (!epg.nowPlaying) {
    return (
      <div className="mt-2 rounded-xl border border-white/10 bg-slate-950/85 px-3 py-2 flex items-center justify-between font-mono text-[11px] text-slate-300">
        <span className="inline-flex items-center gap-2">
          <Tv className="h-3.5 w-3.5 text-emerald-400" />
          <span>Live Broadcast Active · {channelName} (Broadcaster EPG unavailable)</span>
        </span>
      </div>
    );
  }

  const remindProgram = (slot: EpgSlot) => {
    try {
      const raw = localStorage.getItem("np_pa_day_planner_v1");
      const list = raw ? (JSON.parse(raw) as Array<Record<string, unknown>>) : [];
      const hhmm = slot.timeWat.replace(/\s*WAT/i, "").trim().slice(0, 5) || "20:00";
      list.unshift({
        id: `tv-${Date.now()}`,
        title: `📺 Watch ${slot.title} (${channelName})`,
        time: hhmm,
        category: "Self-Care",
        notifyBeforeMin: 5,
        done: false,
      });
      localStorage.setItem("np_pa_day_planner_v1", JSON.stringify(list));
      toast.success(`Reminder set for ${slot.title} at ${slot.timeWat}!`);
    } catch {
      toast.success(`Reminder noted for ${slot.title}`);
    }
  };

  return (
    <div className="rounded-xl border border-cyan-500/25 bg-slate-950/85 px-3 py-2 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Tv className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
          <span className="font-mono text-[11px] text-white">
            <strong className="text-emerald-300">NOW:</strong> {epg.nowPlaying.title} ({epg.nowPlaying.timeWat})
          </span>
        </div>
        {epg.upcoming.length > 0 && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/35 bg-cyan-500/15 px-2 py-1 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25"
          >
            <CalendarClock className="h-3 w-3" />
            <span>{open ? "Hide Guide" : `Up Next (${epg.upcoming.length})`}</span>
            {open ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
          </button>
        )}
      </div>

      {open && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1.5 border-t border-white/10">
          {epg.upcoming.map((slot, i) => (
            <div key={i} className="rounded-lg border border-white/10 bg-white/5 p-2 flex flex-col justify-between gap-1.5">
              <div>
                <div className="font-mono text-[10px] font-bold text-cyan-300">{slot.timeWat} · {slot.category}</div>
                <div className="font-sans text-xs font-semibold text-white mt-0.5">{slot.title}</div>
              </div>
              <button
                type="button"
                onClick={() => remindProgram(slot)}
                className="inline-flex items-center justify-center gap-1 rounded-md border border-emerald-400/35 bg-emerald-500/15 px-2 py-1 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25"
              >
                <BellPlus className="h-3 w-3" /> Remind Me
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
