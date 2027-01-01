"use client";

import React, { useEffect, useState } from "react";
import { BellRing, CheckCircle2, Download, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function getBriefingSlot(): { slot: "morning" | "afternoon" | "evening"; title: string; body: string } {
  const watHour = new Date(Date.now() + 3_600_000).getUTCHours();
  if (watHour >= 5 && watHour < 12) {
    return {
      slot: "morning",
      title: "☀️ Good Morning — Naija Pulse Briefing",
      body: "Check today's weather, Harmattan air alert, cheapest market prices & morning headlines in your area.",
    };
  }
  if (watHour >= 12 && watHour < 17) {
    return {
      slot: "afternoon",
      title: "⚡ Afternoon Solar & Market Briefing",
      body: "Peak solar charging window active — check live FX, nearby open businesses & local updates.",
    };
  }
  return {
    slot: "evening",
    title: "🌙 Evening Wind-Down & Night Safety Briefing",
    body: "Review today's verified news, night weather forecast & SOS quick lines before bed.",
  };
}

export function PwaInstallBanner() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [briefingNotice, setBriefingNotice] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const isStandalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;

    if (isStandalone) {
      setInstalled(true);
    }

    // Auto-send scheduled Morning/Afternoon/Evening briefing once per window if permission granted
    if ("Notification" in window && Notification.permission === "granted") {
      try {
        const b = getBriefingSlot();
        const today = new Date().toISOString().slice(0, 10);
        const key = `np_briefing_sent_${today}_${b.slot}`;
        if (!localStorage.getItem(key)) {
          localStorage.setItem(key, "1");
          new Notification(b.title, { body: b.body, icon: "/icon.svg" });
        }
      } catch {}
    }

    if (isStandalone) return;

    const ua = window.navigator.userAgent.toLowerCase();
    const ios = /iphone|ipad|ipod/.test(ua) && !("MSStream" in window);
    setIsIos(ios);

    const handler = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", handler);
    return () => window.removeEventListener("beforeinstallprompt", handler);
  }, []);

  const triggerBriefing = async () => {
    const b = getBriefingSlot();
    try {
      await fetch("/api/push/briefing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: b.title, body: b.body }),
      }).catch(() => null);

      if ("Notification" in window) {
        let perm = Notification.permission;
        if (perm === "default") perm = await Notification.requestPermission();
        if (perm === "granted") {
          const swReg = await navigator.serviceWorker?.getRegistration().catch(() => null);
          if (swReg?.showNotification) {
            await swReg.showNotification(b.title, { body: b.body, icon: "/icon.svg" });
          } else {
            new Notification(b.title, { body: b.body, icon: "/icon.svg" });
          }
          setBriefingNotice("Briefing sent to your device!");
          setTimeout(() => setBriefingNotice(null), 3000);
          return;
        }
      }
      setBriefingNotice(b.title);
      setTimeout(() => setBriefingNotice(null), 3500);
    } catch {}
  };

  if (installed) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-1.5 text-xs">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
          <span className="font-mono text-[11px] font-bold text-emerald-200">
            PWA Installed · Native App Mode Active
          </span>
          {briefingNotice && (
            <span className="font-mono text-[10px] text-cyan-300">· {briefingNotice}</span>
          )}
        </div>
        <button
          type="button"
          onClick={() => void triggerBriefing()}
          className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25 transition"
        >
          <BellRing className="h-3 w-3" />
          <span>Send Briefing</span>
        </button>
      </div>
    );
  }

  if (dismissed || (!deferredPrompt && !isIos)) return null;

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstalled(true);
    }
    setDeferredPrompt(null);
  };

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-gradient-to-r from-emerald-500/15 via-slate-900/90 to-cyan-500/15 px-3.5 py-2 text-xs">
      <div className="flex items-center gap-2">
        <Download className="h-4 w-4 text-emerald-400 shrink-0" />
        <span className="font-semibold text-slate-100">
          {isIos
            ? "Install Naija Pulse App: tap Share → Add to Home Screen"
            : "Install Naija Pulse OS on your device for instant offline & push briefings"}
        </span>
      </div>
      <div className="flex items-center gap-2">
        {deferredPrompt && (
          <button
            type="button"
            onClick={() => void handleInstall()}
            className="rounded-lg bg-emerald-500 px-3 py-1 text-[11px] font-extrabold text-slate-950 hover:bg-emerald-400 transition"
          >
            📲 Install App
          </button>
        )}
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss install banner"
          className="rounded-md p-1 text-slate-400 hover:text-white"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
