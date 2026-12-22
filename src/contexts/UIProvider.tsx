"use client";

import { createContext, useContext, useEffect, useRef, useState, ReactNode } from "react";

interface UIContextType {
  lang: "EN" | "PIDGIN";
  setLang: (lang: "EN" | "PIDGIN" | ((prev: "EN" | "PIDGIN") => "EN" | "PIDGIN")) => void;
  wakeLockActive: boolean;
  toggleWakeLock: () => Promise<void>;
  dataSaver: boolean;
  setDataSaver: (saver: boolean | ((prev: boolean) => boolean)) => void;
  deviceInfo: { net: string; bat: string };
  feedRotate: number;
  setFeedRotate: (rotate: number | ((prev: number) => number)) => void;
  browserPerm: NotificationPermission | "unsupported";
  setBrowserPerm: (perm: NotificationPermission | "unsupported") => void;
}

const UIContext = createContext<UIContextType | undefined>(undefined);

export function UIProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<"EN" | "PIDGIN">("EN");
  const [wakeLockActive, setWakeLockActive] = useState(false);
  const wakeLockRef = useRef<{ release: () => Promise<void> } | null>(null);
  const [dataSaver, setDataSaver] = useState(false);
  const [deviceInfo, setDeviceInfo] = useState<{ net: string; bat: string }>({ net: "ONLINE", bat: "" });
  const [feedRotate, setFeedRotate] = useState(0);
  const [browserPerm, setBrowserPerm] = useState<NotificationPermission | "unsupported">("default");

  const toggleWakeLock = async () => {
    if (typeof navigator === "undefined" || !("wakeLock" in navigator)) return;
    try {
      if (wakeLockActive && wakeLockRef.current) {
        await wakeLockRef.current.release();
        wakeLockRef.current = null;
        setWakeLockActive(false);
      } else {
        const wl = await (navigator as unknown as { wakeLock: { request: (t: string) => Promise<{ release: () => Promise<void> }> } }).wakeLock.request("screen");
        wakeLockRef.current = wl;
        setWakeLockActive(true);
      }
    } catch {}
  };

  useEffect(() => {
    const rotId = setInterval(() => setFeedRotate((r) => r + 1), 3500);
    return () => clearInterval(rotId);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const nav = navigator as unknown as {
      connection?: { effectiveType?: string; saveData?: boolean };
      getBattery?: () => Promise<{ level: number; charging: boolean }>;
    };
    const netType = nav.connection?.effectiveType?.toUpperCase() || "ONLINE";
    if (nav.connection?.saveData || netType === "2G" || netType === "SLOW-2G") {
      setDataSaver(true);
    }
    setDeviceInfo((prev) => ({ ...prev, net: netType }));
    nav.getBattery?.().then((b: { level: number; charging: boolean; addEventListener?: (e: string, cb: () => void) => void }) => {
      const updateBat = () => {
        const pct = Math.round(b.level * 100);
        if (pct <= 25 && !b.charging) setDataSaver(true);
        setDeviceInfo((prev) => ({ ...prev, bat: `${pct}%${b.charging ? "⚡" : ""}` }));
      };
      updateBat();
      b.addEventListener?.("levelchange", updateBat);
      b.addEventListener?.("chargingchange", updateBat);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (typeof window !== "undefined" && "Notification" in window) {
      setBrowserPerm(Notification.permission);
    } else {
      setBrowserPerm("unsupported");
    }
  }, []);

  return (
    <UIContext.Provider
      value={{
        lang,
        setLang,
        wakeLockActive,
        toggleWakeLock,
        dataSaver,
        setDataSaver,
        deviceInfo,
        feedRotate,
        setFeedRotate,
        browserPerm,
        setBrowserPerm,
      }}
    >
      {children}
    </UIContext.Provider>
  );
}

export function useUI() {
  const ctx = useContext(UIContext);
  if (!ctx) throw new Error("useUI must be used within UIProvider");
  return ctx;
}