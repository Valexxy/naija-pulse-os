"use client";

import { Bell, BellRing, CheckCheck, Trash2, Volume2, VolumeX, X } from "lucide-react";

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
  if (!open) return null;

  const badgeCls = (accent: NotificationItem["accent"]) => {
    if (accent === "amber") return "border-amber-500/40 bg-amber-500/10 text-amber-200";
    if (accent === "cyan") return "border-cyan-500/40 bg-cyan-500/10 text-cyan-200";
    if (accent === "violet") return "border-violet-500/40 bg-violet-500/10 text-violet-200";
    return "border-emerald-500/40 bg-emerald-500/10 text-emerald-200";
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-end bg-slate-950/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[85vh] w-full max-w-md flex-col rounded-2xl border border-cyan-500/40 bg-slate-900 p-4 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2 font-mono text-xs font-bold text-cyan-300">
            <Bell className="h-4 w-4 text-emerald-400" />
            NOTIFICATION CENTER ({items.length})
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onToggleSound}
              title={soundEnabled ? "Mute alert chimes" : "Enable alert chimes"}
              className="rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-300 hover:text-white"
            >
              {soundEnabled ? <Volume2 className="h-3.5 w-3.5 text-emerald-400" /> : <VolumeX className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Browser Push & Controls */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950/80 p-2.5 font-mono text-[10px]">
          {browserPermission === "granted" ? (
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
              <BellRing className="h-3.5 w-3.5" />
              DEVICE PUSH ALERTS ACTIVE
            </span>
          ) : browserPermission === "unsupported" ? (
            <span className="text-slate-400">In-app alerts active</span>
          ) : (
            <button
              type="button"
              onClick={onRequestBrowserPush}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-2.5 py-1 font-bold text-emerald-200 ring-1 ring-emerald-400/50 hover:bg-emerald-500/30"
            >
              <BellRing className="h-3.5 w-3.5" />
              ENABLE DEVICE PUSH ALERTS
            </button>
          )}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onMarkAllRead}
              className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[9px] text-slate-300 hover:text-white"
            >
              <CheckCheck className="h-3 w-3" />
              READ ALL
            </button>
            <button
              type="button"
              onClick={onClearAll}
              className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[9px] text-rose-300 hover:border-rose-400"
            >
              <Trash2 className="h-3 w-3" />
              CLEAR
            </button>
          </div>
        </div>

        {/* Notification List */}
        <div className="mt-3 flex-1 space-y-2 overflow-y-auto pr-1">
          {items.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-slate-950/60 p-6 text-center font-mono text-xs text-slate-400">
              No notifications yet. Location advisories, sports kickoffs, and crowd alerts appear here.
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className={`rounded-xl border p-2.5 ${badgeCls(item.accent)} ${
                  item.read ? "opacity-75" : "ring-1 ring-white/10"
                }`}
              >
                <div className="flex items-center justify-between font-mono text-[10px] font-bold">
                  <span>{item.title}</span>
                  <span className="text-[9px] opacity-75">{item.time}</span>
                </div>
                <p className="mt-1 text-xs opacity-90">{item.body}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
