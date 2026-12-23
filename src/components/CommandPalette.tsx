"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Command } from "cmdk";
import {
  MapPin,
  Radio,
  ShieldAlert,
  Sparkles,
  Search,
  Navigation,
  PhoneCall,
} from "lucide-react";
import { NIGERIA_37_STATES } from "@/lib/nigeria-states";
import { fuzzySearchItems, type SearchableItem } from "@/lib/fuzzy-search";

interface CommandPaletteProps {
  onSelectState?: (stateName: string, lat: number, lng: number) => void;
  onPlayRadio?: (stationName: string) => void;
  onRunPaCommand?: (command: string) => void;
  onCheckTraffic?: () => void;
}

const QUICK_STATIONS = [
  { name: "Cool FM 96.9 Lagos", city: "Lagos" },
  { name: "Wazobia FM 95.1 Lagos", city: "Lagos" },
  { name: "Rhythm 93.7 FM", city: "Lagos" },
  { name: "Nigeria Info 99.3 FM", city: "Lagos / Abuja" },
  { name: "Dream 92.5 FM Enugu", city: "Enugu" },
  { name: "Odenigbo 99.1 FM Awka", city: "Anambra" },
];

const EMERGENCY_QUICK = [
  { title: "Nigeria National Emergency", number: "112", state: "All States" },
  { title: "FRSC Road Rescue / Hold-Up", number: "122", state: "Federal" },
  { title: "Lagos LASEMA", number: "767 / 112", state: "Lagos" },
  { title: "Anambra Police Control", number: "07039194332", state: "Anambra" },
];

export function CommandPalette({
  onSelectState,
  onPlayRadio,
  onRunPaCommand,
  onCheckTraffic,
}: CommandPaletteProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const allItems = useMemo<SearchableItem[]>(() => {
    const stateItems: SearchableItem[] = NIGERIA_37_STATES.map((s) => ({
      id: `state-${s.name}`,
      title: s.name,
      subtitle: `${s.capital} • Nigeria`,
      category: "state",
      location: `${s.name} ${s.capital}`,
      meta: { lat: s.lat, lng: s.lng, name: s.name },
    }));

    const radioItems: SearchableItem[] = QUICK_STATIONS.map((r) => ({
      id: `radio-${r.name}`,
      title: r.name,
      subtitle: `Live FM Stream • ${r.city}`,
      category: "radio",
      location: r.city,
    }));

    const emergencyItems: SearchableItem[] = EMERGENCY_QUICK.map((em) => ({
      id: `em-${em.title}`,
      title: `${em.title} (${em.number})`,
      subtitle: `Emergency Hotline • ${em.state}`,
      category: "emergency",
      location: em.state,
    }));

    return [...stateItems, ...radioItems, ...emergencyItems];
  }, []);

  const filtered = useMemo(() => fuzzySearchItems(query, allItems, 18), [query, allItems]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-start justify-center bg-black/70 backdrop-blur-sm pt-[14vh] px-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-emerald-500/30 bg-zinc-950/95 shadow-2xl shadow-emerald-950/50 text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <Command shouldFilter={false} className="w-full">
          <div className="flex items-center gap-2 border-b border-zinc-800 px-4 py-3">
            <Search className="h-4 w-4 text-emerald-400 shrink-0" />
            <Command.Input
              value={query}
              onValueChange={setQuery}
              placeholder="Jump to state, play FM, check hold-up, or ask AI PA... (Ctrl+K)"
              className="w-full bg-transparent text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none"
              autoFocus
            />
            <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 text-[10px] text-zinc-400">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[360px] overflow-y-auto p-2 space-y-1">
            {query.trim().length > 0 && (
              <Command.Item
                value={`pa-${query}`}
                onSelect={() => {
                  onRunPaCommand?.(query);
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-emerald-500/15 aria-selected:bg-emerald-500/15"
              >
                <Sparkles className="h-4 w-4 text-amber-400 shrink-0" />
                <div className="flex-1">
                  <div className="font-medium text-emerald-300">Ask AI PA: &ldquo;{query}&rdquo;</div>
                  <div className="text-xs text-zinc-400">Run agentic command or planner action</div>
                </div>
              </Command.Item>
            )}

            <Command.Item
              value="check-traffic-bypass"
              onSelect={() => {
                onCheckTraffic?.();
                setOpen(false);
              }}
              className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm hover:bg-emerald-500/15 aria-selected:bg-emerald-500/15"
            >
              <Navigation className="h-4 w-4 text-cyan-400 shrink-0" />
              <div className="flex-1">
                <div className="font-medium">Check Hold-Up &amp; OSRM Bypass</div>
                <div className="text-xs text-zinc-400">Open live traffic &amp; ground truth radar</div>
              </div>
            </Command.Item>

            {filtered.map((item) => (
              <Command.Item
                key={item.id}
                value={item.id}
                onSelect={() => {
                  if (item.category === "state" && item.meta) {
                    onSelectState?.(
                      String(item.meta.name),
                      Number(item.meta.lat),
                      Number(item.meta.lng)
                    );
                  } else if (item.category === "radio") {
                    onPlayRadio?.(item.title);
                  }
                  setOpen(false);
                }}
                className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-emerald-500/15 aria-selected:bg-emerald-500/15"
              >
                {item.category === "state" && <MapPin className="h-4 w-4 text-emerald-400 shrink-0" />}
                {item.category === "radio" && <Radio className="h-4 w-4 text-violet-400 shrink-0" />}
                {item.category === "emergency" && <PhoneCall className="h-4 w-4 text-rose-400 shrink-0" />}
                {item.category !== "state" && item.category !== "radio" && item.category !== "emergency" && (
                  <ShieldAlert className="h-4 w-4 text-zinc-400 shrink-0" />
                )}
                <div className="flex-1 min-w-0">
                  <div className="truncate font-medium text-zinc-100">{item.title}</div>
                  {item.subtitle && (
                    <div className="truncate text-xs text-zinc-400">{item.subtitle}</div>
                  )}
                </div>
                <span className="rounded-md bg-zinc-800/80 px-2 py-0.5 text-[10px] uppercase tracking-wider text-zinc-400">
                  {item.category}
                </span>
              </Command.Item>
            ))}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
