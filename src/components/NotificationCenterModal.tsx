"use client";

import { Drawer } from "vaul";
import { Bell, BellRinging, Checks, SpeakerHigh, SpeakerSlash, Trash, X } from "@phosphor-icons/react";

export interface NotificationItem {
  id: string;
  title: string;
  body: string;
  accent: "emerald" | "cyan" | "amber" | "violet";
  time: string;
  read: boolean;
}

export function NotificationCenterModal({
  open,
  onClose,
  items,
  browserPermission,
  soundEnabled,
  onRequestBrowserPush,
  onToggleSound,
  onMarkAllRead,
  onClearAll,
}: {
  open: boolean;
  onClose: () => void;
  items: NotificationItem[];
  browserPermission: NotificationPermission | "unsupported";
  soundEnabled: boolean;
  onRequestBrowserPush: () => void;
  onToggleSound: () => void;
  onMarkAllRead: () => void;
  onClearAll: () => void;
}) {
  const dotCls = (accent: NotificationItem["accent"]) => {
    if (accent === "amber") return "bg-amber-400";
    if (accent === "cyan") return "bg-sky-400";
    if (accent === "violet") return "bg-violet-400";
    return "bg-emerald-400";
  };

  return (
    <Drawer.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <Drawer.Portal>
        <Drawer.Overlay className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
        <Drawer.Content className="fixed inset-x-0 bottom-0 z-50 mx-auto max-w-xl rounded-t-3xl border border-white/15 bg-zinc-950/95 p-5 shadow-2xl backdrop-blur-2xl outline-none">
          <div className="mx-auto mb-4 h-1.5 w-12 rounded-full bg-white/20" />
          <div className="flex items-center justify-between border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <BellRinging weight="duotone" className="h-5 w-5 text-emerald-400" />
              <Drawer.Title className="font-sans text-sm font-bold text-white">
                Live Alert Center ({items.length})
              </Drawer.Title>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white transition"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 font-sans text-xs">
            <button
              type="button"
              onClick={onRequestBrowserPush}
              className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 font-medium transition ${
                browserPermission === "granted"
                  ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-200"
                  : "border-white/10 bg-white/5 text-zinc-200 hover:bg-white/10"
              }`}
            >
              <Bell weight="duotone" className="h-3.5 w-3.5" />
              {browserPermission === "granted" ? "Browser Push Active" : "Enable Browser Push"}
            </button>

            <button
              type="button"
              onClick={onToggleSound}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 font-medium text-zinc-200 hover:bg-white/10 transition"
            >
              {soundEnabled ? (
                <SpeakerHigh weight="duotone" className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <SpeakerSlash weight="duotone" className="h-3.5 w-3.5 text-zinc-500" />
              )}
              {soundEnabled ? "Sound On" : "Muted"}
            </button>

            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 font-medium text-zinc-300 hover:bg-white/10"
            >
              <Checks className="h-3.5 w-3.5" /> Read All
            </button>

            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 rounded-xl border border-white/10 bg-white/5 px-2.5 py-1.5 font-medium text-rose-300 hover:bg-rose-500/15"
            >
              <Trash className="h-3.5 w-3.5" /> Clear
            </button>
          </div>

          <div className="mt-3 max-h-[55vh] space-y-2 overflow-y-auto pr-1">
            {items.length === 0 ? (
              <div className="rounded-2xl border border-white/10 bg-zinc-900/50 p-6 text-center font-sans text-xs text-zinc-400">
                No alerts yet — live traffic, weather, and PA reminders will appear here.
              </div>
            ) : (
              items.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-2xl border border-white/10 bg-zinc-900/70 p-3 ${
                    n.read ? "opacity-65" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className={`h-2 w-2 shrink-0 rounded-full ${dotCls(n.accent)}`} />
                      <span className="truncate font-sans text-xs font-semibold text-white">{n.title}</span>
                    </div>
                    <span className="shrink-0 font-mono text-[10px] text-zinc-400">{n.time}</span>
                  </div>
                  <p className="mt-1 font-sans text-xs text-zinc-300 leading-relaxed">{n.body}</p>
                </div>
              ))
            )}
          </div>
        </Drawer.Content>
      </Drawer.Portal>
    </Drawer.Root>
  );
}
