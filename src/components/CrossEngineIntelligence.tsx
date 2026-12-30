"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { toast } from "sonner";
import { BellRing, Sparkles, Volume2, X } from "lucide-react";
import { useGeo, useMedia, useNotifications, useUI } from "@/contexts";
import { triggerBackgroundNotification } from "@/lib/media-session-lock";
import { speakAloud } from "@/lib/tts";
import { loadIntelligenceBank, type AlertTopicKey } from "@/lib/intelligence-bank";
import {
  BusMatchSummary,
  PulseBusEvents,
  evaluateCrossSectionRules,
  findBestTvChannelForMatch,
  pulseBus,
} from "@/lib/pulse-event-bus";

interface CrossEngineIntelligenceProps {
  usdNgn?: number;
}

type TriggerPayload = PulseBusEvents["ai:intelligence-trigger"];

export function CrossEngineIntelligence({ usdNgn = 0 }: CrossEngineIntelligenceProps) {
  const { locationIntel } = useGeo();
  const { mediaData } = useMedia();
  const { addNotification, alertsEnabled } = useNotifications();
  const { lang } = useUI();
  const [matches, setMatches] = useState<BusMatchSummary[]>([]);
  const [urgentPopup, setUrgentPopup] = useState<TriggerPayload | null>(null);
  const firedKeysRef = useRef<Set<string>>(new Set());
  const lastPopupAtRef = useRef<number>(0);
  const prevTempRef = useRef<number | null>(null);

  const isTopicAllowed = useCallback((ruleId: string): boolean => {
    const topics = loadIntelligenceBank().alertTopics;
    let key: AlertTopicKey | null = null;
    if (/match|sport|football/i.test(ruleId)) key = "sports";
    else if (/weather|rain|aqi|harmattan|temp/i.test(ruleId)) key = "weather";
    else if (/news|viral|breaking/i.test(ruleId)) key = "news";
    else if (/fx|price|market/i.test(ruleId)) key = "market";
    else if (/civic|lga|state/i.test(ruleId)) key = "civic";
    else if (/faith|hourly|prayer/i.test(ruleId)) key = "faith";
    return key ? topics[key] !== false : true;
  }, []);

  const firePopup = useCallback(
    (payload: TriggerPayload) => {
      if (!alertsEnabled) return;
      if (!isTopicAllowed(payload.ruleId)) return;
      if (firedKeysRef.current.has(payload.ruleId)) return;

      // 4-hour persistent cooldown per ruleId so refreshes never repeat the same popup
      const now = Date.now();
      try {
        const raw = localStorage.getItem("np_intel_cooldown_v1");
        const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
        if (map[payload.ruleId] && now - map[payload.ruleId] < 4 * 3600_000) {
          firedKeysRef.current.add(payload.ruleId);
          return;
        }
        map[payload.ruleId] = now;
        localStorage.setItem("np_intel_cooldown_v1", JSON.stringify(map));
      } catch {}

      // Pace popups (at most 1 every 12s unless urgent)
      if (!payload.urgent && now - lastPopupAtRef.current < 12_000) {
        addNotification({
          title: payload.title,
          body: payload.body,
          accent: payload.accent === "rose" ? "amber" : payload.accent,
        });
        firedKeysRef.current.add(payload.ruleId);
        return;
      }

      lastPopupAtRef.current = now;
      firedKeysRef.current.add(payload.ruleId);

      // Log once to Alert Inbox (without spawning a duplicate SwarmToast)
      addNotification({
        title: payload.title,
        body: payload.body,
        accent: payload.accent === "rose" ? "amber" : payload.accent,
      });

      if (typeof document !== "undefined" && document.hidden) {
        void triggerBackgroundNotification(payload.title, payload.body, payload.ruleId);
      }

      if (payload.urgent) {
        setUrgentPopup(payload);
        return;
      }

      const accentBorder =
        payload.accent === "emerald"
          ? "border-emerald-400/50 bg-emerald-950/90"
          : payload.accent === "amber"
            ? "border-amber-400/50 bg-amber-950/90"
            : payload.accent === "rose"
              ? "border-rose-400/50 bg-rose-950/90"
              : "border-cyan-400/50 bg-slate-950/95";

      toast.custom(
        (t) => (
          <div
            className={`w-[340px] max-w-[92vw] rounded-2xl border p-3.5 shadow-2xl backdrop-blur-xl ${accentBorder}`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono text-xs font-bold text-white">
                <Sparkles className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>{payload.title}</span>
              </div>
              <button
                type="button"
                onClick={() => toast.dismiss(t)}
                className="rounded p-0.5 text-slate-400 hover:text-white"
                aria-label="Dismiss popup"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
            <p className="mt-1.5 font-sans text-xs leading-snug text-slate-100">{payload.body}</p>
            <div className="mt-2.5 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => speakAloud(`${payload.title}. ${payload.body}`, lang)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2.5 py-1 font-mono text-[10px] font-bold text-white hover:bg-white/20 transition"
              >
                <Volume2 className="h-3 w-3" /> Listen
              </button>
              {(payload.actionLabel || payload.actionSelector || payload.actionChannel) && (
                <button
                  type="button"
                  onClick={() => {
                    toast.dismiss(t);
                    if (payload.actionSelector) {
                      document.querySelector(payload.actionSelector)?.scrollIntoView({ behavior: "smooth" });
                    }
                    if (payload.actionChannel) {
                      pulseBus.emit("tv:tune-channel", { channelName: payload.actionChannel });
                    }
                    payload.onAction?.();
                  }}
                  className="rounded-lg bg-white px-2.5 py-1 font-mono text-[10px] font-bold text-slate-950 hover:bg-cyan-200 transition"
                >
                  {payload.actionLabel || "OPEN"}
                </button>
              )}
            </div>
          </div>
        ),
        { duration: 6500 }
      );
    },
    [alertsEnabled, addNotification, lang, isTopicAllowed]
  );

  // Network Sense (2G/3G/Save-Data) & Visibility Return Sense
  useEffect(() => {
    if (typeof window === "undefined") return;
    const nav = navigator as Navigator & {
      connection?: { effectiveType?: string; saveData?: boolean; addEventListener?: (t: string, fn: () => void) => void; removeEventListener?: (t: string, fn: () => void) => void };
    };
    const checkNetwork = () => {
      const conn = nav.connection;
      if (!conn) return;
      if (conn.saveData || conn.effectiveType === "2g" || conn.effectiveType === "slow-2g") {
        firePopup({
          ruleId: `net-slow-${conn.effectiveType}-${Boolean(conn.saveData)}`,
          title: "📶 Network Sense · Data-Saver Recommended",
          body: `Slow connection (${conn.effectiveType || "save-data"}) detected. Offline DVR & cached emergency tools remain ready.`,
          accent: "amber",
        });
      }
    };
    checkNetwork();
    nav.connection?.addEventListener?.("change", checkNetwork);

    let hiddenAt = 0;
    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
      } else if (hiddenAt && Date.now() - hiddenAt > 180_000) {
        hiddenAt = 0;
        firePopup({
          ruleId: `welcome-back-${Math.floor(Date.now() / 180_000)}`,
          title: "⚡ Welcome Back · Live Sync Active",
          body: `Refreshing live Nigerian telemetry, sports scores & local feeds for ${locationIntel?.town || "your area"}.`,
          accent: "cyan",
        });
      }
    };
    document.addEventListener("visibilitychange", onVisibility);

    return () => {
      nav.connection?.removeEventListener?.("change", checkNetwork);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [firePopup, locationIntel?.town]);

  // Listen for live sports updates & cross-section AI intelligence triggers
  useEffect(() => {
    const onMatches = ({ matches: next }: { matches: BusMatchSummary[] }) => {
      setMatches(next);
    };
    const onTrigger = (payload: TriggerPayload) => {
      firePopup(payload);
    };
    pulseBus.on("sports:matches-updated", onMatches);
    pulseBus.on("ai:intelligence-trigger", onTrigger);
    return () => {
      pulseBus.off("sports:matches-updated", onMatches);
      pulseBus.off("ai:intelligence-trigger", onTrigger);
    };
  }, [firePopup]);

  // Sudden Weather Change Sentinel + High-Impact Viral Nigeria News Sentinel
  useEffect(() => {
    if (!alertsEnabled || !locationIntel) return;
    const town = locationIntel.town || locationIntel.city || "your area";
    const temp = locationIntel.weather?.temperatureC;
    if (typeof temp === "number") {
      if (prevTempRef.current !== null && Math.abs(temp - prevTempRef.current) >= 3) {
        const diff = temp - prevTempRef.current;
        firePopup({
          ruleId: `weather-temp-shift-${town}-${Math.round(temp)}`,
          title: `🌡️ Sudden Weather Shift in ${town}`,
          body: `Temperature ${diff > 0 ? `jumped +${diff.toFixed(1)}°C` : `dropped ${diff.toFixed(1)}°C`} to ${temp}°C.`,
          accent: "amber",
          urgent: true,
          actionLabel: "Check Radar",
          actionSelector: "#sec-local",
        });
      }
      prevTempRef.current = temp;
    }
  }, [alertsEnabled, locationIntel, firePopup]);

  useEffect(() => {
    if (!alertsEnabled) return;
    const VIRAL_RX = /\b(breaking|urgent|fuel|petrol|naira|cbn|national grid|nepa|flood|strike|waec|jamb|asuu|curfew|emergency|grant|minimum wage|airport)\b/i;
    const scanViralNews = async () => {
      try {
        const res = await fetch("/api/news?scope=nigeria");
        if (!res.ok) return;
        const j = (await res.json()) as { news?: Array<{ title: string; source: string }> };
        const viral = (j.news ?? []).find((n) => VIRAL_RX.test(n.title));
        if (viral) {
          firePopup({
            ruleId: `viral-news-${viral.title.slice(0, 32)}`,
            title: `🔥 High-Impact Alert · ${viral.source}`,
            body: viral.title,
            accent: "rose",
            urgent: false,
            actionLabel: "Read Story",
            actionSelector: "#sec-news",
          });
        }
      } catch {}
    };
    const t0 = setTimeout(() => void scanViralNews(), 6000);
    const interval = setInterval(() => void scanViralNews(), 300_000);
    return () => {
      clearTimeout(t0);
      clearInterval(interval);
    };
  }, [alertsEnabled, firePopup]);

  // Evaluate json-rules-engine across Sports, Live TV, Weather/AQI, and FX
  useEffect(() => {
    if (!alertsEnabled) return;
    const tvChannels = mediaData?.tvChannels ?? [];
    const town = locationIntel?.town || locationIntel?.city || "Nigeria";
    const state = (locationIntel?.state || "Nigeria").replace(/\s+state$/i, "");
    const now = Date.now();

    const liveMatch = matches.find((m) => m.state === "in");
    const soonMatch = matches
      .filter((m) => m.state === "pre")
      .map((m) => ({ m, mins: Math.round((Date.parse(m.date) - now) / 60_000) }))
      .find((x) => x.mins >= 0 && x.mins <= 45);

    const targetMatch = liveMatch || soonMatch?.m;
    const minsToKickoff = liveMatch ? 0 : soonMatch ? soonMatch.mins : -1;
    const tvMatch = targetMatch
      ? findBestTvChannelForMatch(targetMatch.league, tvChannels)
      : { isDirectStream: false, channelName: "", platformNote: "" };

    const facts = {
      liveMatchName: targetMatch ? `${targetMatch.home.name} vs ${targetMatch.away.name}` : "",
      liveMatchLeague: targetMatch?.league || "",
      liveMatchScore: targetMatch ? `${targetMatch.home.score}-${targetMatch.away.score}` : "",
      liveMatchMinutesToKickoff: minsToKickoff,
      recommendedTvChannel: tvMatch.channelName,
      recommendedTvNote: tvMatch.platformNote,
      usAqi: locationIntel?.airQuality?.usAqi ?? 0,
      rainProb: locationIntel?.weather?.rainRadar?.[0]?.prob ?? 0,
      usdNgn,
      town,
      state,
    };

    let cancelled = false;
    void evaluateCrossSectionRules(facts).then((triggered) => {
      if (cancelled) return;

      for (const ruleId of triggered) {
        if (ruleId === "MATCH_TV_TRIGGER" && targetMatch) {
          firePopup({
            ruleId: `match-${targetMatch.id}-${minsToKickoff === 0 ? "live" : "pre"}`,
            title:
              minsToKickoff === 0
                ? `⚽ LIVE NOW: ${targetMatch.home.abbr} ${targetMatch.home.score}-${targetMatch.away.score} ${targetMatch.away.abbr}`
                : `⏰ Kickoff in ${minsToKickoff}m: ${targetMatch.home.name} vs ${targetMatch.away.name}`,
            body: `${targetMatch.league} · ${tvMatch.platformNote}`,
            accent: "emerald",
            urgent: true,
            actionLabel: tvMatch.isDirectStream ? "📺 Watch on TV" : "🎙️ Matchday Hub",
            actionSelector: tvMatch.isDirectStream ? "#sec-media" : "#sec-sports",
            actionChannel: tvMatch.isDirectStream ? tvMatch.channelName : undefined,
            onAction: tvMatch.isDirectStream
              ? undefined
              : () => {
                  pulseBus.emit("tv:open-football-guide", {
                    league: targetMatch.league,
                    matchName: `${targetMatch.home.name} vs ${targetMatch.away.name}`,
                  });
                },
          });
        }

        if (ruleId === "AQI_HARMATTAN_ALERT") {
          const aqiVal = locationIntel?.airQuality?.usAqi ?? 0;
          firePopup({
            ruleId: `aqi-${town}-${Math.floor(aqiVal / 50)}`,
            title: `😷 Air Quality Alert · ${town}`,
            body: `AQI ${aqiVal} (Harmattan / Dust Haze). Keep masks handy & check live map.`,
            accent: "amber",
            actionLabel: "🗺️ View Map",
            actionSelector: "#sec-map",
          });
        }

        if (ruleId === "STORM_ROUTE_ALERT") {
          firePopup({
            ruleId: `rain-${town}`,
            title: `⛈️ Rain & Traffic Alert · ${town}`,
            body: `${facts.rainProb}% rain probability soon — check Route & Bypass Engine before moving.`,
            accent: "cyan",
            urgent: true,
            actionLabel: "🗺️ Check Route",
            actionSelector: "#sec-map",
          });
        }

        if (ruleId === "FX_MARKET_ALERT" && usdNgn > 0) {
          firePopup({
            ruleId: `fx-live-${Math.round(usdNgn / 25)}`,
            title: `💸 FX & Market Pulse · ₦${usdNgn.toLocaleString("en-US")}/$`,
            body: `Live USD/NGN rate synced at ₦${usdNgn.toLocaleString("en-US")}. Tap to check Market & Hustle.`,
            accent: "cyan",
            actionLabel: "💸 View Market",
            actionSelector: "#sec-market",
          });
        }
      }
    });

    return () => {
      cancelled = true;
    };
  }, [matches, mediaData?.tvChannels, locationIntel, usdNgn, alertsEnabled, firePopup]);

  return (
    <Dialog.Root open={Boolean(urgentPopup)} onOpenChange={(open) => !open && setUrgentPopup(null)}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/65 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[95] w-[92vw] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-emerald-400/40 bg-[#080d1a] p-4 shadow-2xl">
          {urgentPopup && (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-white/10 pb-2.5">
                <div className="flex items-center gap-2">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/20 text-emerald-300">
                    <BellRing className="h-4 w-4 animate-bounce" />
                  </div>
                  <div>
                    <Dialog.Title className="font-sans text-sm font-bold text-white">
                      {urgentPopup.title}
                    </Dialog.Title>
                    <p className="font-mono text-[9px] uppercase tracking-wider text-emerald-300">
                      Naija Pulse AI · Smart Alert
                    </p>
                  </div>
                </div>
                <Dialog.Close asChild>
                  <button
                    type="button"
                    className="rounded-lg border border-white/10 bg-white/5 p-1 text-slate-300 hover:text-white"
                    aria-label="Close alert"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </Dialog.Close>
              </div>
              <Dialog.Description className="mt-3 font-sans text-xs leading-relaxed text-slate-200">
                {urgentPopup.body}
              </Dialog.Description>
              <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
                <Dialog.Close asChild>
                  <button
                    type="button"
                    className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-[10px] font-bold text-slate-300 hover:text-white"
                  >
                    DISMISS
                  </button>
                </Dialog.Close>
                {(urgentPopup.actionLabel || urgentPopup.actionSelector || urgentPopup.actionChannel) && (
                  <button
                    type="button"
                    onClick={() => {
                      const p = urgentPopup;
                      setUrgentPopup(null);
                      if (p.actionSelector) {
                        document.querySelector(p.actionSelector)?.scrollIntoView({ behavior: "smooth" });
                      }
                      if (p.actionChannel) {
                        pulseBus.emit("tv:tune-channel", { channelName: p.actionChannel });
                      }
                      p.onAction?.();
                    }}
                    className="rounded-xl bg-emerald-400 px-4 py-1.5 font-mono text-[10px] font-bold text-slate-950 hover:bg-emerald-300"
                  >
                    {urgentPopup.actionLabel || "TAKE ACTION"}
                  </button>
                )}
              </div>
            </>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
