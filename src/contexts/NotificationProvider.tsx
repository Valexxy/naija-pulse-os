"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { SwarmToast } from "@/components/SwarmToastStack";
import { NotificationItem } from "@/components/NotificationCenterModal";

interface NotificationContextType {
  toasts: SwarmToast[];
  pushToast: (title: string, body: string, accent?: SwarmToast["accent"]) => void;
  dismissToast: (id: string) => void;
  notifItems: NotificationItem[];
  addNotification: (item: Omit<NotificationItem, "id" | "time" | "read">) => void;
  markAllRead: () => void;
  clearAll: () => void;
  alertsEnabled: boolean;
  setAlertsEnabled: (enabled: boolean | ((prev: boolean) => boolean)) => void;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean | ((prev: boolean) => boolean)) => void;
}

const NotificationContext = createContext<NotificationContextType | undefined>(undefined);

export function NotificationProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<SwarmToast[]>([]);
  const [notifItems, setNotifItems] = useState<NotificationItem[]>([]);
  const [alertsEnabled, setAlertsEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);

  const playChime = () => {
    // Silent notifications by default per user preference
    return;
  };

  const pushToast = (title: string, body: string, accent: SwarmToast["accent"] = "cyan") => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const nowStr = new Date().toLocaleTimeString("en-NG", {
      timeZone: "Africa/Lagos",
      hour: "2-digit",
      minute: "2-digit",
    });
    setNotifItems((prev) => [
      { id, title, body, accent, time: `${nowStr} WAT`, read: false },
      ...prev,
    ].slice(0, 30));
    if (!alertsEnabled) return;
    playChime();
    if (typeof window !== "undefined" && "Notification" in window && Notification.permission === "granted") {
      try {
        new Notification(`NAIJA PULSE OS: ${title}`, { body, icon: "/icon.svg" });
      } catch {}
    }
    setToasts((prev) => [{ id, title, body, accent }, ...prev].slice(0, 3));
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  };

  const addNotification = (item: Omit<NotificationItem, "id" | "time" | "read">) => {
    const id = `notif-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`;
    const nowStr = new Date().toLocaleTimeString("en-NG", {
      timeZone: "Africa/Lagos",
      hour: "2-digit",
      minute: "2-digit",
    });
    setNotifItems((prev) => [{ id, ...item, time: `${nowStr} WAT`, read: false }, ...prev].slice(0, 30));
  };

  const markAllRead = () => {
    setNotifItems((prev) => prev.map((n) => ({ ...n, read: true })));
  };

  const clearAll = () => {
    setNotifItems([]);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  return (
    <NotificationContext.Provider
      value={{
        toasts,
        pushToast,
        dismissToast,
        notifItems,
        addNotification,
        markAllRead,
        clearAll,
        alertsEnabled,
        setAlertsEnabled,
        soundEnabled,
        setSoundEnabled,
      }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error("useNotifications must be used within NotificationProvider");
  return ctx;
}