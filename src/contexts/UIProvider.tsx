"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import type { LangMode } from "@/lib/types";

interface UIContextType {
  lang: LangMode;
  setLang: (lang: LangMode | ((prev: LangMode) => LangMode)) => void;
  easyMode: boolean;
  setEasyMode: (v: boolean | ((prev: boolean) => boolean)) => void;
  hoverTips: boolean;
  setHoverTips: (v: boolean | ((prev: boolean) => boolean)) => void;
  dataSaver: boolean;
  setDataSaver: (v: boolean) => void;
  deviceInfo: {
    label: string;
    isMobile: boolean;
    network: string;
  };
  feedRotate: number;
  activeDeck: "ALL" | "PA" | "NEWS" | "MARKET" | "MEDIA" | "LOCAL" | "SOS" | "EXPLORE";
  setActiveDeck: (
    deck: "ALL" | "PA" | "NEWS" | "MARKET" | "MEDIA" | "LOCAL" | "SOS" | "EXPLORE"
  ) => void;
  themeMode: "DARK" | "LIGHT";
  setThemeMode: (mode: "DARK" | "LIGHT" | ((prev: "DARK" | "LIGHT") => "DARK" | "LIGHT")) => void;
  isFocusMode: boolean;
  setIsFocusMode: (focus: boolean) => void;
}

const UIContext = createContext<UIContextType | undefined>(undefined);
const LANG_STORAGE_KEY = "np_lang_v1";
const EASY_STORAGE_KEY = "np_easy_mode_v1";
const HOVER_TIPS_STORAGE_KEY = "np_hover_tips_v1";

export function UIProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<LangMode>("EN");
  const [easyMode, setEasyModeState] = useState<boolean>(false);
  const [hoverTips, setHoverTipsState] = useState<boolean>(true);
  const [dataSaver, setDataSaver] = useState<boolean>(false);
  const [deviceInfo, setDeviceInfo] = useState<{ label: string; isMobile: boolean; network: string }>({
    label: "Device",
    isMobile: false,
    network: "Online",
  });
  const [feedRotate] = useState<number>(0);
  const [activeDeck, setActiveDeck] = useState<
    "ALL" | "PA" | "NEWS" | "MARKET" | "MEDIA" | "LOCAL" | "SOS" | "EXPLORE"
  >("ALL");
  const [themeMode, setThemeMode] = useState<"DARK" | "LIGHT">("DARK");
  const [isFocusMode, setIsFocusMode] = useState<boolean>(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(LANG_STORAGE_KEY) as LangMode | null;
      if (saved === "EN" || saved === "PIDGIN" || saved === "HAUSA" || saved === "YORUBA" || saved === "IGBO") {
        setLangState(saved);
      }
      const savedEasy = localStorage.getItem(EASY_STORAGE_KEY);
      if (savedEasy === "1") setEasyModeState(true);
      const savedHover = localStorage.getItem(HOVER_TIPS_STORAGE_KEY);
      if (savedHover === "0") setHoverTipsState(false);
      const isMob = /Android|iPhone|iPad|Mobile/i.test(navigator.userAgent);
      const nav = navigator as unknown as { connection?: { effectiveType?: string; saveData?: boolean } };
      const net = nav.connection?.effectiveType?.toUpperCase() || "4G/WIFI";
      if (nav.connection?.saveData) setDataSaver(true);
      setDeviceInfo({
        label: isMob ? "Mobile" : "Desktop",
        isMobile: isMob,
        network: net,
      });
    } catch {}
  }, []);

  const setLang: UIContextType["setLang"] = (next) => {
    setLangState((prev) => {
      const resolved = typeof next === "function" ? next(prev) : next;
      try {
        localStorage.setItem(LANG_STORAGE_KEY, resolved);
        document.cookie = `${LANG_STORAGE_KEY}=${resolved}; path=/; max-age=31536000; SameSite=Lax`;
      } catch {}
      return resolved;
    });
  };

  const setEasyMode: UIContextType["setEasyMode"] = (next) => {
    setEasyModeState((prev) => {
      const resolved = typeof next === "function" ? next(prev) : next;
      try {
        localStorage.setItem(EASY_STORAGE_KEY, resolved ? "1" : "0");
      } catch {}
      return resolved;
    });
  };

  const setHoverTips: UIContextType["setHoverTips"] = (next) => {
    setHoverTipsState((prev) => {
      const resolved = typeof next === "function" ? next(prev) : next;
      try {
        localStorage.setItem(HOVER_TIPS_STORAGE_KEY, resolved ? "1" : "0");
      } catch {}
      return resolved;
    });
  };

  return (
    <UIContext.Provider
      value={{
        lang,
        setLang,
        easyMode,
        setEasyMode,
        hoverTips,
        setHoverTips,
        dataSaver,
        setDataSaver,
        deviceInfo,
        feedRotate,
        activeDeck,
        setActiveDeck,
        themeMode,
        setThemeMode,
        isFocusMode,
        setIsFocusMode,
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
