"use client";

import { useEffect } from "react";
import { flushOfflineOutbox } from "@/lib/offline-sync";

interface NetworkInfoLike {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (type: string, cb: () => void) => void;
  removeEventListener?: (type: string, cb: () => void) => void;
}

/**
 * Mounts Silicon Valley PWA & offline-first enhancements:
 * 1. Persistent Storage API guard against OS cache eviction.
 * 2. Periodic Background Sync registration for daily briefings (Chromium).
 * 3. Automatic IndexedDB outbox replay on reconnect.
 * 4. NetworkInformation adaptive data-saver flag on <html>.
 */
export function OfflineSyncMount() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    // 1. Request persistent storage so Offline Vault, DVR & Saved Jobs aren't evicted
    if (navigator.storage?.persist) {
      navigator.storage.persist().catch(() => undefined);
    }

    // 2. Register Periodic Background Sync if supported by installed PWA
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.ready
        .then(async (reg) => {
          const r = reg as ServiceWorkerRegistration & {
            periodicSync?: {
              register: (tag: string, opts: { minInterval: number }) => Promise<void>;
            };
          };
          if (r.periodicSync?.register) {
            await r.periodicSync
              .register("np-daily-briefing", { minInterval: 12 * 60 * 60 * 1000 })
              .catch(() => undefined);
          }
        })
        .catch(() => undefined);
    }

    // 3. Flush queued offline mutations now and whenever network comes back online
    void flushOfflineOutbox();
    const onOnline = () => {
      void flushOfflineOutbox();
    };
    window.addEventListener("online", onOnline);

    // 4. Adaptive NetworkInformation awareness (2G / Save-Data)
    const conn = (navigator as Navigator & { connection?: NetworkInfoLike }).connection;
    const syncNetworkAttr = () => {
      if (!conn) return;
      const constrained =
        Boolean(conn.saveData) ||
        conn.effectiveType === "slow-2g" ||
        conn.effectiveType === "2g";
      document.documentElement.dataset.networkConstrained = constrained ? "true" : "false";
    };
    syncNetworkAttr();
    conn?.addEventListener?.("change", syncNetworkAttr);

    // 5. Inject Chromium Speculation Rules without rendering a <script> inside React JSX
    if (
      typeof HTMLScriptElement !== "undefined" &&
      HTMLScriptElement.supports?.("speculationrules") &&
      !document.getElementById("np-speculation-rules")
    ) {
      const s = document.createElement("script");
      s.id = "np-speculation-rules";
      s.type = "speculationrules";
      s.textContent = JSON.stringify({
        prerender: [
          {
            where: {
              and: [
                { href_matches: "/*" },
                { not: { href_matches: "/api/*" } },
                { not: { selector_matches: ".no-prerender" } },
              ],
            },
            eagerness: "moderate",
          },
        ],
      });
      document.head.appendChild(s);
    }

    return () => {
      window.removeEventListener("online", onOnline);
      conn?.removeEventListener?.("change", syncNetworkAttr);
    };
  }, []);

  return null;
}
