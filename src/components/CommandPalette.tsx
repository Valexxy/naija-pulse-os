"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Command } from "cmdk";
import { get as idbGet, set as idbSet } from "idb-keyval";
import {
  Compass,
  GameController,
  MagnifyingGlass,
  MapPinLine,
  MusicNotes,
  NavigationArrow,
  PhoneCall,
  ShieldWarning,
  Sparkle,
  TrendUp,
  ClockCounterClockwise,
} from "@phosphor-icons/react";
import { NIGERIA_37_STATES } from "@/lib/nigeria-states";
import { fuzzySearchItems, type SearchableItem } from "@/lib/fuzzy-search";
import { pulseBus } from "@/lib/pulse-event-bus";

interface CommandPaletteProps {
  onSelectState?: (stateName: string, lat: number, lng: number) => void;
  onPlayRadio?: (stationName: string) => void;
  onRunPaCommand?: (command: string) => void;
  onCheckTraffic?: () => void;
}

const RECENT_FN_KEY = "np_recent_functions_v1";

const APP_FUNCTIONS: Array<{ id: string; title: string; subtitle: string; selector: string; deck: string }> = [
  { id: "fn-pa", title: "Ask AI Research & Smart Planner", subtitle: "Members-only AI research, portraits & planner", selector: "#sec-pa", deck: "PA" },
  { id: "fn-local", title: "Sentinel Radar, City Encyclopedia & Ground Truth", subtitle: "Live weather, AQI, Gov, Companies & street pulse", selector: "#sec-local", deck: "LOCAL" },
  { id: "fn-news", title: "News Watch Radar & 1-Year Archive", subtitle: "Verified Nigerian/global news & sector feeds", selector: "#sec-news", deck: "NEWS" },
  { id: "fn-market", title: "Money, Commodity Prices & Remote Jobs", subtitle: "Live FX, market prices, service centres & jobs", selector: "#sec-market", deck: "MARKET" },
  { id: "fn-music", title: "Music, 2,350+ Radio, Live TV & Sports", subtitle: "Afrobeats, live FM/TV & AuraScore match hub", selector: "#sec-media", deck: "MEDIA" },
  { id: "fn-sos", title: "24/7 SOS & Emergency Lines", subtitle: "Toll-free 112, police, FRSC & state hotlines", selector: "#sec-sos", deck: "SOS" },
];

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
  const [recentIds, setRecentIds] = useState<string[]>([]);

  useEffect(() => {
    idbGet<string[]>(RECENT_FN_KEY)
      .then((saved) => {
        if (Array.isArray(saved)) setRecentIds(saved);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((prev) => !prev);
      }
    };
    const onOpenEvent = () => setOpen(true);
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("np:open-command-palette", onOpenEvent);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("np:open-command-palette", onOpenEvent);
    };
  }, []);

  const rememberFunction = (id: string) => {
    setRecentIds((prev) => {
      const next = [id, ...prev.filter((x) => x !== id)].slice(0, 5);
      idbSet(RECENT_FN_KEY, next).catch(() => {});
      return next;
    });
  };

  const jumpToSection = (fnId: string, selector: string, deck?: string) => {
    rememberFunction(fnId);
    setOpen(false);
    if (deck) {
      pulseBus.emit("deck:switch", { deck, selector });
    } else {
      setTimeout(() => {
        document.querySelector(selector)?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 90);
    }
  };

  const allItems = useMemo<SearchableItem[]>(() => {
    const fnItems: SearchableItem[] = APP_FUNCTIONS.map((f) => ({
      id: f.id,
      title: f.title,
      subtitle: f.subtitle,
      category: "function",
      location: "App Workspace",
      meta: { selector: f.selector, deck: f.deck },
    }));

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

    return [...fnItems, ...stateItems, ...radioItems, ...emergencyItems];
  }, []);

  const filtered = useMemo(() => fuzzySearchItems(query, allItems, 18), [query, allItems]);
  const recentFunctions = useMemo(
    () => recentIds.map((id) => APP_FUNCTIONS.find((f) => f.id === id)).filter((x): x is (typeof APP_FUNCTIONS)[number] => Boolean(x)),
    [recentIds]
  );

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[9999] flex items-start justify-center bg-black/70 backdrop-blur-sm pt-[12vh] px-4"
      onClick={() => setOpen(false)}
    >
      <div
        className="w-full max-w-xl overflow-hidden rounded-2xl border border-white/15 bg-zinc-950/95 shadow-2xl text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <Command className="w-full" shouldFilter={false}>
          <div className="flex items-center gap-2.5 border-b border-white/10 px-4 py-3">
            <MagnifyingGlass className="h-4 w-4 text-emerald-400" />
            <Command.Input
              autoFocus
              value={query}
              onValueChange={setQuery}
              placeholder="Jump to any function, Nigerian state, FM radio, or ask PA..."
              className="w-full bg-transparent font-sans text-sm text-white placeholder:text-zinc-500 focus:outline-none"
            />
            <kbd className="rounded bg-zinc-800 px-1.5 py-0.5 font-mono text-[10px] text-zinc-400">
              ESC
            </kbd>
          </div>

          <Command.List className="max-h-[380px] overflow-y-auto p-2 space-y-1 font-sans">
            {filtered.length === 0 && !query.trim() && (
              <Command.Empty className="py-6 text-center text-xs text-zinc-500">
                Type to search functions, states, radio, or AI commands.
              </Command.Empty>
            )}

            {!query.trim() && recentFunctions.length > 0 && (
              <Command.Group heading="Remembered For You" className="text-[11px] font-medium text-emerald-400 px-2 py-1">
                {recentFunctions.map((fn) => (
                  <Command.Item
                    key={`rec-${fn.id}`}
                    onSelect={() => jumpToSection(fn.id, fn.selector, fn.deck)}
                    className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-xs text-zinc-100 hover:bg-white/10 transition"
                  >
                    <span className="flex items-center gap-2">
                      <ClockCounterClockwise weight="duotone" className="h-4 w-4 text-emerald-400" />
                      <span>{fn.title}</span>
                    </span>
                    <span className="text-[11px] text-zinc-500">Recent</span>
                  </Command.Item>
                ))}
              </Command.Group>
            )}

            {!query.trim() && (
              <Command.Group heading="Quick Actions" className="text-[11px] font-medium text-zinc-400 px-2 py-1">
                <Command.Item
                  onSelect={() => {
                    onCheckTraffic?.();
                    jumpToSection("fn-local", "#sec-local", "LOCAL");
                  }}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-zinc-200 hover:bg-white/10 transition"
                >
                  <NavigationArrow weight="duotone" className="h-4 w-4 text-emerald-400" />
                  <span>Check Live Traffic &amp; Local Radar</span>
                </Command.Item>
                <Command.Item
                  onSelect={() => {
                    onRunPaCommand?.("Give me a smart Nigerian live briefing right now");
                    jumpToSection("fn-pa", "#sec-pa", "PA");
                  }}
                  className="flex cursor-pointer items-center gap-2.5 rounded-xl px-3 py-2 text-xs text-zinc-200 hover:bg-white/10 transition"
                >
                  <Sparkle weight="duotone" className="h-4 w-4 text-sky-400" />
                  <span>Ask AI for Live Area Brief</span>
                </Command.Item>
              </Command.Group>
            )}

            <Command.Group heading={query.trim() ? "Search Results" : "All Workspaces & States"} className="text-[11px] font-medium text-zinc-400 px-2 py-1">
              {filtered.map((item) => {
                const icon =
                  item.category === "function" ? (
                    <Compass weight="duotone" className="h-4 w-4 text-emerald-400" />
                  ) : item.category === "state" ? (
                    <MapPinLine weight="duotone" className="h-4 w-4 text-sky-400" />
                  ) : item.category === "radio" ? (
                    <MusicNotes weight="duotone" className="h-4 w-4 text-pink-400" />
                  ) : item.category === "emergency" ? (
                    <ShieldWarning weight="duotone" className="h-4 w-4 text-rose-400" />
                  ) : (
                    <TrendUp weight="duotone" className="h-4 w-4 text-amber-400" />
                  );

                return (
                  <Command.Item
                    key={item.id}
                    onSelect={() => {
                      if (item.category === "function" && item.meta?.selector) {
                        jumpToSection(item.id, String(item.meta.selector), item.meta.deck ? String(item.meta.deck) : undefined);
                      } else if (item.category === "state" && item.meta) {
                        onSelectState?.(String(item.meta.name), Number(item.meta.lat), Number(item.meta.lng));
                        pulseBus.emit("state:select", { state: String(item.meta.name), lat: Number(item.meta.lat), lng: Number(item.meta.lng) });
                        jumpToSection("fn-local", "#sec-local", "LOCAL");
                      } else if (item.category === "radio") {
                        onPlayRadio?.(item.title);
                        jumpToSection("fn-music", "#sec-media", "MEDIA");
                      } else if (item.category === "emergency") {
                        jumpToSection("fn-sos", "#sec-sos", "SOS");
                      }
                    }}
                    className="flex cursor-pointer items-center justify-between rounded-xl px-3 py-2 text-xs text-zinc-200 hover:bg-white/10 transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {icon}
                      <div className="min-w-0">
                        <div className="truncate font-medium text-white">{item.title}</div>
                        <div className="truncate text-[11px] text-zinc-500">{item.subtitle}</div>
                      </div>
                    </div>
                    {item.category === "emergency" && <PhoneCall weight="duotone" className="h-3.5 w-3.5 text-rose-400 shrink-0" />}
                    {item.category === "function" && <GameController weight="duotone" className="h-3.5 w-3.5 text-zinc-500 shrink-0 opacity-0" />}
                  </Command.Item>
                );
              })}
            </Command.Group>

            {query.trim() && (
              <Command.Item
                onSelect={() => {
                  onRunPaCommand?.(query.trim());
                  jumpToSection("fn-pa", "#sec-pa", "PA");
                }}
                className="mt-1 flex cursor-pointer items-center gap-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-emerald-300 hover:bg-white/10"
              >
                <Sparkle weight="duotone" className="h-4 w-4" />
                <span>Ask Digital Twin: &ldquo;{query}&rdquo;</span>
              </Command.Item>
            )}
          </Command.List>
        </Command>
      </div>
    </div>
  );
}
