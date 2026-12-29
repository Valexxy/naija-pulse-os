"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useDropzone } from "react-dropzone";
import { motion, AnimatePresence } from "motion/react";
import confetti from "canvas-confetti";
import {
  BatteryCharging,
  BatteryMedium,
  Camera,
  CheckCircle2,
  Film,
  Globe2,
  MapPin,
  MessageCircle,
  Radio,
  Send,
  Share2,
  ShieldCheck,
  Sparkles,
  Users,
  Wand2,
  Wifi,
  X,
  Zap,
} from "lucide-react";
import { useAuth, useGeo } from "@/contexts";
import { awardServerXp, getRankInfo } from "@/lib/xp-engine";
import { EmojiReactionBar } from "./EmojiReactionBar";
import { CommentDrawer } from "./CommentDrawer";
import { ShareCardButton } from "./SocialShareCard";

interface NearbyMember {
  alias: string;
  username?: string | null;
  townLabel: string;
  stateLabel?: string;
  xp?: number;
  rankTitle?: string;
  batteryPct?: number | null;
  charging?: boolean;
  vibe?: string;
  power?: string;
  deviceType?: string;
  networkType?: string;
  statusText?: string | null;
  isRealUser?: boolean;
  vouchCount: number;
  trust: number;
}

interface PresenceQueryResponse {
  ok: boolean;
  scope: "local" | "state" | "all";
  granularity: "city" | "district" | "fine";
  radiusKm: number;
  population: number | null;
  totalCrossState?: number;
  statesOnline?: string[];
  level: "empty" | "quiet" | "a-few" | "busy";
  minPopulation: number;
  members: NearbyMember[];
  myAlias: string | null;
}

type DropTag =
  | "NEPA_ON"
  | "NEPA_OFF"
  | "HOLD_UP"
  | "ROAD_CLEAR"
  | "FUEL"
  | "MARKET"
  | "SAFETY"
  | "VIBE";

interface ExplorerDrop {
  id: string;
  handle: string;
  isRealUser: boolean;
  town: string;
  state: string;
  tag: DropTag;
  text: string;
  mediaType: "none" | "image" | "video";
  mediaUrl?: string;
  batteryPct?: number | null;
  power?: string;
  reactions: Record<string, number>;
  verifies: number;
  ts: number;
}

interface DropsResponse {
  ok: boolean;
  drops: ExplorerDrop[];
  telemetry: {
    onlineCount: number;
    nepaOnPct: number | null;
    avgBattery: number | null;
    drops24h: number;
  };
  aiPulse: string;
}

interface ChatMsg {
  id: string;
  room: string;
  handle: string;
  hood: string;
  state?: string;
  batteryPct?: number;
  text: string;
  tag: "GIST" | "TRAFFIC" | "HUSTLE" | "NEPA/SOLAR" | "WAVE";
  reactions: Record<string, number>;
  timestamp: string;
}

const GENZ_VIBES = ["⚡ Grinding", "🎧 Vibing", "🔥 Locked In", "🌙 Chilling"] as const;
const POWER_MODES = ["NEPA ⚡", "Solar ☀️", "Inverter 🔋", "Gen ⛽"] as const;
const AVATAR_EMOJIS = ["🦊", "🦁", "🐼", "🦄", "🐸", "🐯", "🐝", "🐬", "🦉", "🐙"];

const DROP_TAGS: Array<{ id: DropTag; label: string; cls: string }> = [
  { id: "VIBE", label: "🔥 VIBE", cls: "border-fuchsia-400/50 bg-fuchsia-500/20 text-fuchsia-200" },
  { id: "NEPA_ON", label: "⚡ NEPA ON", cls: "border-emerald-400/50 bg-emerald-500/20 text-emerald-200" },
  { id: "NEPA_OFF", label: "🌑 NEPA OFF", cls: "border-slate-500/50 bg-slate-700/40 text-slate-300" },
  { id: "HOLD_UP", label: "🚗 HOLD-UP", cls: "border-rose-400/50 bg-rose-500/20 text-rose-200" },
  { id: "ROAD_CLEAR", label: "🟢 ROAD CLEAR", cls: "border-teal-400/50 bg-teal-500/20 text-teal-200" },
  { id: "FUEL", label: "⛽ FUEL", cls: "border-amber-400/50 bg-amber-500/20 text-amber-200" },
  { id: "MARKET", label: "🛒 MARKET", cls: "border-cyan-400/50 bg-cyan-500/20 text-cyan-200" },
  { id: "SAFETY", label: "🚨 ALERT", cls: "border-orange-400/50 bg-orange-500/20 text-orange-200" },
];

function pickSeeded<T>(seed: string, list: readonly T[], offset = 0): T {
  let h = offset;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return list[h % list.length];
}

function makeDmRoom(a: string, b: string): string {
  const [x, y] = [a.toLowerCase(), b.toLowerCase()].sort();
  return `dm:${x}:${y}`;
}

function formatAgo(ts: number): string {
  const diff = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxW = 960;
        const scale = img.width > maxW ? maxW / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(String(reader.result));
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
      };
      img.onerror = () => reject(new Error("Invalid image"));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error("Read failed"));
    reader.readAsDataURL(file);
  });
}

export function PresencePulse() {
  const { locationIntel } = useGeo();
  const { user, setUser } = useAuth();
  const town = locationIntel?.town || locationIntel?.city || locationIntel?.state || "Nigeria";
  const activeState = (locationIntel?.state || "Nigeria").replace(/\s+state$/i, "").trim();

  const [scope, setScope] = useState<"all" | "state" | "local">("all");
  const [stateFilter, setStateFilter] = useState<string>("ALL");
  const [granularity, setGranularity] = useState<"city" | "district" | "fine">("district");
  const [data, setData] = useState<PresenceQueryResponse | null>(null);
  const [dropsData, setDropsData] = useState<DropsResponse | null>(null);
  const [vouched, setVouched] = useState(false);
  const [vouching, setVouching] = useState(false);
  const [myBattery, setMyBattery] = useState<{ pct: number; charging: boolean } | null>(null);
  const [myNetwork, setMyNetwork] = useState<string>("4G");
  const [myVibe, setMyVibe] = useState<string>(GENZ_VIBES[0]);
  const [myPower, setMyPower] = useState<string>(POWER_MODES[0]);
  const [waves, setWaves] = useState<Record<string, boolean>>({});
  const [onlineFilter, setOnlineFilter] = useState<"ALL" | "NEPA" | "LOW_BAT" | "TRUSTED">("ALL");
  const [hypes, setHypes] = useState<Record<string, number>>({});
  const [vouches, setVouches] = useState<Record<string, boolean>>({});
  const [copiedInvite, setCopiedInvite] = useState(false);

  // Status + Picture + Video Drop Composer
  const [dropText, setDropText] = useState("");
  const [dropTag, setDropTag] = useState<DropTag>("VIBE");
  const [dropMediaType, setDropMediaType] = useState<"none" | "image" | "video">("none");
  const [dropMediaUrl, setDropMediaUrl] = useState<string | undefined>(undefined);
  const [dropPosting, setDropPosting] = useState(false);
  const [aiPolishing, setAiPolishing] = useState(false);
  const [dropError, setDropError] = useState<string | null>(null);
  const [viewerDrop, setViewerDrop] = useState<ExplorerDrop | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Live Cross-State & DM Chat
  const [chatOpen, setChatOpen] = useState(false);
  const [chatRoom, setChatRoom] = useState<string>("nigeria");
  const [chatLabel, setChatLabel] = useState<string>("🇳🇬 All Nigeria Lounge");
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [chatText, setChatText] = useState("");
  const [chatSending, setChatSending] = useState(false);
  const chatScrollRef = useRef<HTMLDivElement | null>(null);

  const getDeviceId = (): string => {
    if (typeof window === "undefined") return "np-server";
    let id = localStorage.getItem("np-device-id");
    if (!id) {
      id = `np-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      localStorage.setItem("np-device-id", id);
    }
    return id;
  };

  useEffect(() => {
    if (typeof navigator === "undefined") return;
    const nav = navigator as Navigator & {
      connection?: { effectiveType?: string; type?: string };
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener?: (e: string, cb: () => void) => void;
      }>;
    };
    if (nav.connection?.effectiveType) {
      setMyNetwork(nav.connection.effectiveType.toUpperCase());
    }
    if (!nav.getBattery) return;
    nav
      .getBattery()
      .then((bat) => {
        const update = () =>
          setMyBattery({ pct: Math.round(bat.level * 100), charging: bat.charging });
        update();
        bat.addEventListener?.("levelchange", update);
        bat.addEventListener?.("chargingchange", update);
      })
      .catch(() => {});
  }, []);

  const publishMe = useCallback(async () => {
    try {
      const ua = typeof navigator !== "undefined" ? navigator.userAgent : "";
      const deviceType = /Android/i.test(ua)
        ? "Android"
        : /iPhone|iPad/i.test(ua)
        ? "iPhone"
        : "Desktop";
      await fetch("/api/presence/publish", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId: getDeviceId(),
          lat: locationIntel?.lat ?? 6.1489,
          lng: locationIntel?.lng ?? 6.7874,
          townLabel: town,
          stateLabel: activeState,
          batteryPct: myBattery?.pct,
          charging: myBattery?.charging,
          vibe: myVibe,
          power: myPower,
          deviceType,
          networkType: myNetwork,
          statusText: dropText.trim() || undefined,
        }),
      });
    } catch {}
  }, [
    locationIntel?.lat,
    locationIntel?.lng,
    town,
    activeState,
    myBattery?.pct,
    myBattery?.charging,
    myVibe,
    myPower,
    myNetwork,
    dropText,
  ]);

  useEffect(() => {
    void publishMe();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void publishMe();
    }, 90_000);
    return () => clearInterval(t);
  }, [publishMe]);

  const query = useCallback(async () => {
    try {
      const effectiveState =
        scope === "state" ? activeState : stateFilter === "ALL" ? "" : stateFilter;
      const params = new URLSearchParams({
        lat: String(locationIntel?.lat ?? 6.1489),
        lng: String(locationIntel?.lng ?? 6.7874),
        granularity,
        scope,
        state: effectiveState,
        deviceId: getDeviceId(),
        townLabel: town,
      });
      const res = await fetch(`/api/presence/query?${params.toString()}`);
      if (res.ok) setData(await res.json());
    } catch {}
  }, [locationIntel?.lat, locationIntel?.lng, granularity, scope, stateFilter, town, activeState]);

  const fetchDrops = useCallback(async () => {
    try {
      const effectiveState =
        scope === "state"
          ? activeState
          : stateFilter !== "ALL"
          ? stateFilter
          : activeState;
      const qs = new URLSearchParams({
        scope: scope === "local" ? "zone" : stateFilter !== "ALL" ? "state" : scope,
        state: effectiveState,
        town,
      });
      const res = await fetch(`/api/presence/drops?${qs.toString()}`);
      if (res.ok) setDropsData(await res.json());
    } catch {}
  }, [scope, stateFilter, activeState, town]);

  useEffect(() => {
    void query();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void query();
    }, 30_000);
    return () => clearInterval(t);
  }, [query]);

  useEffect(() => {
    void fetchDrops();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void fetchDrops();
    }, 15_000);
    return () => clearInterval(t);
  }, [fetchDrops]);

  const fetchChat = useCallback(async () => {
    try {
      const res = await fetch(`/api/chat?room=${encodeURIComponent(chatRoom)}`);
      if (res.ok) {
        const d = (await res.json()) as { messages?: ChatMsg[] };
        if (d.messages) setMessages(d.messages);
      }
    } catch {}
  }, [chatRoom]);

  useEffect(() => {
    if (!chatOpen) return;
    void fetchChat();
    const t = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      void fetchChat();
    }, 8_000);
    return () => clearInterval(t);
  }, [chatOpen, fetchChat]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages.length, chatOpen]);

  const handleMediaPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDropError(null);
    if (file.type.startsWith("image/")) {
      try {
        const compressed = await compressImageToDataUrl(file);
        setDropMediaType("image");
        setDropMediaUrl(compressed);
      } catch {
        setDropError("Could not process image.");
      }
      return;
    }
    if (file.type.startsWith("video/")) {
      if (file.size > 2_500_000) {
        setDropError("Video must be under 2.5 MB for instant live sync.");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setDropMediaType("video");
        setDropMediaUrl(String(reader.result));
      };
      reader.readAsDataURL(file);
      return;
    }
    setDropError("Select an image or short MP4/WebM video.");
  };

  const onDropMedia = useCallback(async (acceptedFiles: File[]) => {
    const file = acceptedFiles[0];
    if (!file) return;
    setDropError(null);
    if (file.type.startsWith("image/")) {
      try {
        const compressed = await compressImageToDataUrl(file);
        setDropMediaType("image");
        setDropMediaUrl(compressed);
      } catch {
        setDropError("Could not process image.");
      }
      return;
    }
    if (file.type.startsWith("video/")) {
      if (file.size > 2_500_000) {
        setDropError("Video must be under 2.5 MB for instant live sync.");
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        setDropMediaType("video");
        setDropMediaUrl(String(reader.result));
      };
      reader.readAsDataURL(file);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop: (files) => void onDropMedia(files),
    accept: { "image/*": [], "video/*": [] },
    maxFiles: 1,
    noClick: true,
  });

  const handleAiPolish = async () => {
    if (!dropText.trim() || aiPolishing) return;
    setAiPolishing(true);
    try {
      const res = await fetch("/api/presence/drops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ai_polish", text: dropText, town }),
      });
      if (res.ok) {
        const d = (await res.json()) as { polished?: string };
        if (d.polished) setDropText(d.polished);
      }
    } finally {
      setAiPolishing(false);
    }
  };

  const postDrop = async (override?: { text: string; tag: DropTag }) => {
    const textToSend = override?.text ?? dropText.trim();
    const tagToSend = override?.tag ?? dropTag;
    if ((!textToSend && !dropMediaUrl) || dropPosting) return;
    setDropPosting(true);
    setDropError(null);
    try {
      const handle = user ? `@${user.username}` : data?.myAlias || "@explorer";
      const res = await fetch("/api/presence/drops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "post",
          handle,
          town,
          state: activeState,
          lat: locationIntel?.lat ?? 6.1489,
          lng: locationIntel?.lng ?? 6.7874,
          tag: tagToSend,
          text: textToSend,
          mediaType: override ? "none" : dropMediaType,
          mediaUrl: override ? undefined : dropMediaUrl,
          batteryPct: myBattery?.pct ?? null,
          power: myPower,
        }),
      });
      const d = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !d.ok) {
        setDropError(d.error || "Failed to drop update");
        return;
      }
      if (!override) {
        setDropText("");
        setDropMediaType("none");
        setDropMediaUrl(undefined);
      }
      try {
        confetti({ particleCount: 32, spread: 55, origin: { y: 0.72 } });
      } catch {}
      if (user) {
        void awardServerXp(`drop:${Date.now()}`, 10, { state: activeState, town }).then((xpRes) => {
          if (xpRes.user) setUser(xpRes.user);
        });
      }
      void fetchDrops();
      void publishMe();
    } catch {
      setDropError("Network error while posting drop");
    } finally {
      setDropPosting(false);
    }
  };

  const reactToDrop = async (dropId: string, emoji: string) => {
    try {
      const res = await fetch("/api/presence/drops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "react", dropId, emoji }),
      });
      if (res.ok) {
        const d = (await res.json()) as { drop?: ExplorerDrop };
        if (d.drop) {
          setDropsData((prev) =>
            prev
              ? { ...prev, drops: prev.drops.map((item) => (item.id === dropId ? d.drop! : item)) }
              : prev
          );
          if (viewerDrop?.id === dropId) setViewerDrop(d.drop);
        }
      }
    } catch {}
  };

  const verifyDrop = async (dropId: string) => {
    try {
      const res = await fetch("/api/presence/drops", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "verify", dropId }),
      });
      if (res.ok) {
        const d = (await res.json()) as { drop?: ExplorerDrop };
        if (d.drop) {
          setDropsData((prev) =>
            prev
              ? { ...prev, drops: prev.drops.map((item) => (item.id === dropId ? d.drop! : item)) }
              : prev
          );
          if (viewerDrop?.id === dropId) setViewerDrop(d.drop);
        }
      }
    } catch {}
  };

  const handleSendChat = async () => {
    const txt = chatText.trim();
    if (!txt || chatSending) return;
    setChatSending(true);
    setChatText("");
    try {
      const handle = user ? `@${user.username}` : data?.myAlias || "@guest_ng";
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          room: chatRoom,
          handle,
          hood: `${town} · ${activeState}`,
          state: activeState,
          batteryPct: myBattery?.pct,
          text: txt,
          tag: "GIST",
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as { message?: ChatMsg };
        if (d.message) setMessages((prev) => [...prev, d.message!]);
      }
    } finally {
      setChatSending(false);
    }
  };

  const handleReact = async (messageId: string, emoji: string) => {
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "react", messageId, emoji }),
      });
      if (res.ok) {
        const d = (await res.json()) as { message?: ChatMsg };
        if (d.message) {
          setMessages((prev) => prev.map((m) => (m.id === messageId ? d.message! : m)));
        }
      }
    } catch {}
  };

  const handleVouch = async () => {
    if (vouched || vouching || !locationIntel?.lat || !locationIntel?.lng) return;
    setVouching(true);
    try {
      const res = await fetch("/api/presence/vouch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          deviceId: getDeviceId(),
          lat: locationIntel.lat,
          lng: locationIntel.lng,
          townLabel: town,
        }),
      });
      if (res.ok) {
        setVouched(true);
        void query();
      }
    } catch {} finally {
      setVouching(false);
    }
  };

  const openDmWith = (member: NearbyMember) => {
    const targetName = member.username || member.alias;
    const myHandle = user?.username || data?.myAlias || "guest";
    setChatRoom(makeDmRoom(myHandle, targetName));
    setChatLabel(`💬 DM with @${targetName} (${member.stateLabel || member.townLabel})`);
    setChatOpen(true);
  };

  const myRank = getRankInfo(user?.xp ?? 0);
  const liveDrops = dropsData?.drops ?? [];
  const realOnlineCount = Math.max(data?.members?.length ?? 0, data?.totalCrossState ?? 0);
  const filteredOnlineMembers = (data?.members ?? []).filter((m) => {
    if (onlineFilter === "NEPA") return (m.power || "").toUpperCase().includes("NEPA") || Boolean(m.charging);
    if (onlineFilter === "LOW_BAT") return typeof m.batteryPct === "number" && m.batteryPct <= 35;
    if (onlineFilter === "TRUSTED") return (m.trust ?? 0) >= 70 || Boolean(m.isRealUser);
    return true;
  });
  const activeDropsByHandle = new Map<string, ExplorerDrop>();
  for (const d of liveDrops) {
    const key = d.handle.replace(/^@/, "").toLowerCase();
    if (!activeDropsByHandle.has(key)) activeDropsByHandle.set(key, d);
  }

  return (
    <section className="bento-card rounded-2xl border-sky-500/30 p-4 space-y-3">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-mono text-sm font-semibold uppercase tracking-wider text-sky-300 flex items-center gap-1.5">
            <Users className="h-4 w-4 text-cyan-400" />
            Live Naija Explorers &amp; Ground Truth Drops
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 px-2 py-0.5 text-[9px] text-emerald-300">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
              REALTIME
            </span>
          </h3>
          <p className="mt-0.5 text-[10px] text-slate-400">
            100% real online scouts · Drop live status, photos &amp; videos · AI Ground Truth Pulse · Cross-state &amp; 1:1 DM
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (typeof navigator !== "undefined" && navigator.clipboard) {
                void navigator.clipboard.writeText(window.location.href);
                setCopiedInvite(true);
                setTimeout(() => setCopiedInvite(false), 2000);
              }
            }}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2.5 py-1 font-mono text-[9px] font-bold text-amber-200 hover:bg-amber-500/25 transition"
          >
            <Share2 className="h-3 w-3" />
            {copiedInvite ? "LINK COPIED!" : "INVITE"}
          </button>
          <button
            type="button"
            onClick={() => {
              setChatRoom("nigeria");
              setChatLabel("🇳🇬 All Nigeria Lounge");
              setChatOpen((o) => !o);
            }}
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-mono text-[9px] font-bold transition ${
              chatOpen
                ? "border-fuchsia-400 bg-fuchsia-500/20 text-fuchsia-200"
                : "border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25"
            }`}
          >
            <MessageCircle className="h-3 w-3" />
            LIVE CHAT
          </button>
          <span className="flex items-center gap-1 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400" />
            {realOnlineCount} REAL ONLINE
          </span>
        </div>
      </div>

      {/* Premium Logged-In Members Online Path: Funny Status & Live Device Feeds */}
      <div className="rounded-2xl border border-emerald-400/30 bg-gradient-to-br from-slate-950/95 via-emerald-950/15 to-fuchsia-950/15 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-[10px] font-extrabold uppercase tracking-wider text-emerald-300">
            <span className="h-2 w-2 animate-ping rounded-full bg-emerald-400" />
            <span>ONLINE MEMBERS &amp; FUNNY DEVICE FEEDS ({filteredOnlineMembers.length})</span>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {([
              { id: "ALL", label: "All Online" },
              { id: "NEPA", label: "⚡ NEPA / Charging" },
              { id: "LOW_BAT", label: "🔋 Low Bat" },
              { id: "TRUSTED", label: "🛡️ Top Scouts" },
            ] as const).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setOnlineFilter(f.id)}
                className={`rounded-full border px-2 py-0.5 font-mono text-[8px] font-bold transition ${
                  onlineFilter === f.id
                    ? "border-cyan-400 bg-cyan-500/25 text-cyan-100"
                    : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
            {user && (
              <button
                type="button"
                onClick={() => {
                  const funnyOptions = [
                    `🔋 ${myBattery?.pct ?? 50}% battery in ${town} — ${myBattery?.charging ? "NEPA finally remembered us ⚡" : "praying for light before 5% 💀"}`,
                    `🚗 Stuck in ${town} traffic eating Gala & LaCasera — send help 😂`,
                    `💻 ${myNetwork || "4G"} hotspot blazing in ${town} — building the next big thing 🚀`,
                    `⛽ Scanning ${town} for who dey sell fuel without long queue 👀`,
                  ];
                  const pick = funnyOptions[Math.floor(Math.random() * funnyOptions.length)];
                  setDropText(pick);
                  void postDrop({ text: pick, tag: "VIBE" });
                  if (locationIntel?.lat && locationIntel?.lng) {
                    void fetch("/api/presence/publish", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        deviceId: getDeviceId(),
                        lat: locationIntel.lat,
                        lng: locationIntel.lng,
                        townLabel: town,
                        stateLabel: activeState,
                        username: user?.username,
                        xp: user?.xp,
                        batteryPct: myBattery?.pct ?? null,
                        charging: Boolean(myBattery?.charging),
                        networkType: myNetwork || "4G",
                        statusText: pick,
                      }),
                    }).then(() => void query());
                  }
                }}
                className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-400/40 bg-fuchsia-500/15 px-2 py-1 font-mono text-[9px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/30 transition"
              >
                <Sparkles className="h-3 w-3" /> POST FUNNY DEVICE VIBE
              </button>
            )}
          </div>
        </div>

        {/* Horizontal/Responsive Live Online Member Cards */}
        <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
          {filteredOnlineMembers.length === 0 ? (
            <div className="col-span-full rounded-xl border border-white/10 bg-slate-900/60 p-3 text-center font-mono text-[10px] text-slate-400">
              No online scouts match this filter right now.{" "}
              <button
                type="button"
                onClick={() => setOnlineFilter("ALL")}
                className="text-cyan-300 underline hover:text-cyan-200"
              >
                Show All Online
              </button>
            </div>
          ) : (
            filteredOnlineMembers.slice(0, 6).map((m) => {
            const cleanName = m.username ? m.username.replace(/^@+/, "") : "";
            const handle = cleanName ? `@${cleanName}` : m.alias;
            const bat = typeof m.batteryPct === "number" ? m.batteryPct : 64;
            const batColor = bat <= 20 ? "bg-rose-500" : bat <= 50 ? "bg-amber-400" : "bg-emerald-400";
            const waved = waves[m.alias];
            const hypedCount = hypes[m.alias] || 0;
            const vouched = vouches[m.alias];
            const rankBadge = m.rankTitle || (m.xp && m.xp >= 500 ? "👑 OGA BOSS" : m.xp && m.xp >= 150 ? "⚡ AREA COMMANDER" : "🔰 SCOUT");
            const autoFunny =
              m.statusText ||
              (bat <= 25 && !m.charging
                ? `🔋 ${bat}% left — sprinting for socket before NEPA blinks 💀`
                : m.charging
                  ? `⚡ ${bat}% & charging (${m.power || "NEPA"}) — phone dey chop current!`
                  : `📱 On ${m.networkType || "4G"} in ${m.townLabel} — ${m.vibe || "vibing"} ✨`);
            return (
              <div
                key={`online-feed-${m.alias}`}
                className="min-w-0 rounded-xl border border-white/10 bg-slate-900/85 p-2.5 space-y-2 hover:border-cyan-400/45 transition shadow-md"
              >
                <div className="flex items-start justify-between gap-1.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-400 animate-pulse" />
                      <span className="truncate font-mono text-[10px] font-extrabold text-white">{handle}</span>
                      <span className="shrink-0 rounded bg-indigo-500/20 px-1 py-0.2 font-mono text-[7px] font-bold text-indigo-200">
                        {rankBadge}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 font-mono text-[8px] text-cyan-300/90">
                      <span>📍 {m.townLabel}{m.stateLabel ? `, ${m.stateLabel}` : ""}</span>
                      <span className="text-emerald-300">🛡️ {m.trust ?? 82}% Trust</span>
                      <span className="text-slate-400">🤝 {(m.vouchCount || 0) + (vouched ? 1 : 0)} vouches</span>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        setWaves((w) => ({ ...w, [m.alias]: true }));
                        try {
                          confetti({ particleCount: 18, spread: 45, origin: { y: 0.7 } });
                        } catch {}
                      }}
                      className={`rounded-md px-1.5 py-0.5 text-[9px] transition ${
                        waved ? "bg-amber-400/25 text-amber-200" : "bg-white/5 text-slate-300 hover:bg-white/15"
                      }`}
                      title="Wave"
                    >
                      {waved ? "🙌" : "👋"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setHypes((h) => ({ ...h, [m.alias]: (h[m.alias] || 0) + 1 }));
                        void awardServerXp("hype_scout", 5);
                      }}
                      className="rounded-md bg-fuchsia-500/20 px-1.5 py-0.5 font-mono text-[8px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/35"
                      title="Send Hype (+5 XP)"
                    >
                      🔥{hypedCount > 0 ? ` ${hypedCount}` : ""}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!vouched) {
                          setVouches((v) => ({ ...v, [m.alias]: true }));
                          void handleVouch();
                          void awardServerXp("vouch_scout", 5);
                        }
                      }}
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[8px] font-bold transition ${
                        vouched ? "bg-emerald-500/30 text-emerald-200" : "bg-white/5 text-slate-300 hover:bg-white/15"
                      }`}
                      title="Vouch for scout (+5 XP)"
                    >
                      🤝
                    </button>
                    <button
                      type="button"
                      onClick={() => openDmWith(m)}
                      className="rounded-md bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[8px] font-bold text-cyan-200 hover:bg-cyan-500/35"
                    >
                      💬 DM
                    </button>
                  </div>
                </div>
                <p className="text-[10px] leading-snug text-amber-100/95 bg-slate-950/75 rounded-lg px-2 py-1.5 border border-white/5">
                  {autoFunny}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-1 text-[8px]">
                  <span className="rounded bg-fuchsia-500/15 px-1.5 py-0.5 font-semibold text-fuchsia-200">
                    {m.vibe || "⚡ Grinding"}
                  </span>
                  <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-semibold text-emerald-200">
                    {m.power || "NEPA ⚡"}
                  </span>
                  <span className="rounded bg-sky-500/15 px-1.5 py-0.5 font-mono text-sky-200">
                    📱 {m.deviceType || "Mobile"}
                  </span>
                  <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono font-bold text-amber-200">
                    {m.xp ?? 65} XP
                  </span>
                </div>
                <div className="flex items-center gap-1.5 font-mono text-[8px] text-slate-400">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                    <div className={`h-full rounded-full ${batColor} ${m.charging ? "animate-pulse" : ""}`} style={{ width: `${bat}%` }} />
                  </div>
                  <span className="shrink-0 font-bold text-slate-200">
                    🔋 {bat}%{m.charging ? " ⚡ Charging" : ""} · 📶 {m.networkType || "4G"}
                  </span>
                </div>
              </div>
            );
          }))}
        </div>
      </div>

      {/* AI Ground-Truth Area Pulse Banner */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="rounded-xl border border-cyan-500/35 bg-gradient-to-r from-slate-900/95 via-sky-950/60 to-fuchsia-950/40 p-3 shadow-lg"
      >
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-2.5 min-w-0 flex-1">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-cyan-500/30 to-fuchsia-500/30 border border-cyan-400/40">
              <Sparkles className="h-4 w-4 text-cyan-300" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-cyan-300">
                <span>AI AREA PULSE · {town.toUpperCase()}, {activeState.toUpperCase()}</span>
                {dropsData?.telemetry?.nepaOnPct !== null && dropsData?.telemetry?.nepaOnPct !== undefined && (
                  <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[8px] text-emerald-200">
                    ⚡ {dropsData.telemetry.nepaOnPct}% NEPA ON
                  </span>
                )}
                {dropsData?.telemetry?.avgBattery !== null && dropsData?.telemetry?.avgBattery !== undefined && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[8px] text-amber-200">
                    🔋 AVG {dropsData.telemetry.avgBattery}%
                  </span>
                )}
                <span className="rounded bg-fuchsia-500/20 px-1.5 py-0.5 text-[8px] text-fuchsia-200">
                  📸 {dropsData?.telemetry?.drops24h ?? 0} DROPS (24H)
                </span>
              </div>
              <p className="mt-1 text-xs text-slate-200 leading-relaxed">
                {dropsData?.aiPulse || `Syncing live AI street pulse for ${town}, ${activeState}...`}
              </p>
            </div>
          </div>
          <div className="flex w-fit shrink-0 items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-slate-950/75 px-2.5 py-1.5 font-mono text-[9px]">
            <span className="text-cyan-300 font-bold">
              {user ? `@${user.username.replace(/^@+/, "")}` : data?.myAlias || "YOU"}
            </span>
            <span className="text-slate-600">·</span>
            <span className="text-amber-300">{myRank.badge}</span>
            {myBattery && (
              <>
                <span className="text-slate-600">·</span>
                <span className="text-emerald-300 font-bold">
                  {myBattery.charging ? "⚡" : ""}
                  {myBattery.pct}%
                </span>
              </>
            )}
            <span className="text-slate-600">·</span>
            <span className="inline-flex items-center gap-0.5 text-sky-300">
              <Wifi className="h-2.5 w-2.5" /> {myNetwork}
            </span>
          </div>
        </div>
      </motion.div>

      {/* Scope Bar: ALL NIGERIA | MY STATE | MY ZONE | State Dropdown | Vouch */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              setScope("all");
              setStateFilter("ALL");
            }}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[9px] font-bold uppercase transition ${
              scope === "all" && stateFilter === "ALL"
                ? "bg-gradient-to-r from-emerald-500 to-cyan-500 text-slate-950 shadow-md"
                : "border border-slate-700 bg-slate-900/80 text-slate-300 hover:text-white"
            }`}
          >
            <Globe2 className="h-3 w-3" /> ALL NIGERIA
          </button>

          <button
            type="button"
            onClick={() => {
              setScope("state");
              setStateFilter(activeState);
            }}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[9px] font-bold uppercase transition ${
              scope === "state"
                ? "bg-gradient-to-r from-fuchsia-500 to-pink-500 text-white shadow-md"
                : "border border-fuchsia-500/40 bg-fuchsia-500/10 text-fuchsia-200 hover:bg-fuchsia-500/20"
            }`}
          >
            <Radio className="h-3 w-3" /> MY STATE ({activeState})
          </button>

          <button
            type="button"
            onClick={() => {
              setScope("local");
              setStateFilter("ALL");
            }}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[9px] font-bold uppercase transition ${
              scope === "local"
                ? "bg-sky-500 text-slate-950 shadow-md"
                : "border border-slate-700 bg-slate-900/80 text-slate-300 hover:text-white"
            }`}
          >
            <MapPin className="h-3 w-3" /> MY ZONE ({town})
          </button>

          <select
            value={stateFilter}
            onChange={(e) => {
              const val = e.target.value;
              setStateFilter(val);
              setScope(val === "ALL" ? "all" : "state");
            }}
            className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 font-mono text-[9px] font-bold text-cyan-200 focus:border-cyan-400 focus:outline-none"
          >
            <option value="ALL">All States ({data?.statesOnline?.length ?? 0})</option>
            {(data?.statesOnline ?? []).map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>

          {scope === "local" && (
            <div className="flex gap-1">
              {(["city", "district", "fine"] as const).map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGranularity(g)}
                  className={`rounded-md px-2 py-0.5 font-mono text-[8px] font-semibold uppercase ${
                    granularity === g ? "bg-sky-500 text-slate-950" : "bg-slate-800/70 text-slate-400"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={handleVouch}
          disabled={vouched || vouching}
          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[9px] font-bold uppercase transition ${
            vouched
              ? "bg-emerald-500/20 text-emerald-300"
              : "bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
          }`}
        >
          <ShieldCheck className="h-3 w-3" />
          {vouched ? "Vouched Safe" : vouching ? "..." : "Vouch Area Safe"}
        </button>
      </div>

      {/* Gen-Z Live Vibe & Power Selector */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800/80 bg-slate-900/50 px-2.5 py-1.5 text-[9px]">
        <span className="font-mono font-bold text-fuchsia-300">✨ MY VIBE:</span>
        {GENZ_VIBES.map((vb) => (
          <button
            key={vb}
            type="button"
            onClick={() => setMyVibe(vb)}
            className={`rounded-full px-2 py-0.5 font-bold transition ${
              myVibe === vb
                ? "bg-fuchsia-500/30 text-fuchsia-200 border border-fuchsia-400/50"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {vb}
          </button>
        ))}
        <span className="mx-1 text-slate-700">|</span>
        {POWER_MODES.map((pw) => (
          <button
            key={pw}
            type="button"
            onClick={() => setMyPower(pw)}
            className={`rounded-full px-2 py-0.5 font-bold transition ${
              myPower === pw
                ? "bg-emerald-500/25 text-emerald-200 border border-emerald-400/50"
                : "text-slate-400 hover:text-white"
            }`}
          >
            {pw}
          </button>
        ))}
      </div>

      {/* Drop Status, Picture & Video Composer (React Dropzone) */}
      <div
        {...getRootProps()}
        className={`rounded-2xl border p-3 space-y-2.5 transition ${
          isDragActive
            ? "border-emerald-400 bg-emerald-500/10"
            : "border-white/10 bg-zinc-950/75"
        }`}
      >
        <input {...getInputProps()} />
        <div className="flex flex-wrap items-center justify-between gap-1.5">
          <span className="font-sans text-xs font-semibold text-white">
            {isDragActive
              ? "Drop photo or video here..."
              : `Drop live status, photo or video (${town}, ${activeState})`}
          </span>
          <div className="flex flex-wrap gap-1">
            {DROP_TAGS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setDropTag(t.id)}
                className={`rounded-full border px-2 py-0.5 font-mono text-[8px] font-bold transition ${
                  dropTag === t.id ? t.cls : "border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="text"
            value={dropText}
            onChange={(e) => setDropText(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && void postDrop()}
            placeholder={`Drop live street gist, NEPA/fuel check, or vibe in ${town}...`}
            className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-[11px] text-white placeholder:text-slate-500 focus:border-fuchsia-400 focus:outline-none"
          />
          <div className="flex flex-wrap items-center gap-1.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*,video/*"
              onChange={(e) => void handleMediaPick(e)}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-2.5 py-1.5 font-mono text-[9px] font-bold text-cyan-200 hover:bg-cyan-500/25"
            >
              <Camera className="h-3 w-3" /> PHOTO / VIDEO
            </button>
            <button
              type="button"
              disabled={!dropText.trim() || aiPolishing}
              onClick={() => void handleAiPolish()}
              className="inline-flex items-center gap-1 rounded-lg border border-violet-400/40 bg-violet-500/20 px-2.5 py-1.5 font-mono text-[9px] font-bold text-violet-200 hover:bg-violet-500/30 disabled:opacity-40"
            >
              <Wand2 className="h-3 w-3" /> {aiPolishing ? "..." : "AI POLISH"}
            </button>
            <button
              type="button"
              disabled={dropPosting || (!dropText.trim() && !dropMediaUrl)}
              onClick={() => void postDrop()}
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-fuchsia-500 to-cyan-500 px-3 py-1.5 font-mono text-[9px] font-bold text-slate-950 hover:opacity-90 disabled:opacity-40"
            >
              <Zap className="h-3 w-3" /> {dropPosting ? "POSTING..." : "DROP LIVE"}
            </button>
          </div>
        </div>

        {dropMediaUrl && (
          <div className="relative inline-flex items-center gap-2 rounded-lg border border-cyan-400/40 bg-slate-900 p-1.5">
            {dropMediaType === "image" ? (
              <img src={dropMediaUrl} alt="Upload preview" className="h-14 w-20 rounded object-cover" />
            ) : (
              <div className="flex h-14 w-24 items-center justify-center rounded bg-slate-950 text-[9px] text-cyan-300">
                <Film className="mr-1 h-3.5 w-3.5" /> Video Ready
              </div>
            )}
            <button
              type="button"
              onClick={() => {
                setDropMediaType("none");
                setDropMediaUrl(undefined);
              }}
              className="rounded-full bg-rose-500/30 p-1 text-rose-200 hover:bg-rose-500/50"
            >
              <X className="h-3 w-3" />
            </button>
          </div>
        )}
        {dropError && <p className="text-[10px] text-rose-300 font-mono">{dropError}</p>}
      </div>

      {/* Live 24h Story / Photo / Video Drops Feed */}
      {liveDrops.length > 0 && (
        <div className="space-y-1.5">
          <div className="flex items-center justify-between font-mono text-[9px] text-slate-400">
            <span className="font-bold uppercase text-amber-300">
              🔥 LIVE DROPS &amp; GROUND TRUTH REELS ({liveDrops.length})
            </span>
            <span>24h ephemeral · verified by scouts</span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            <AnimatePresence>
              {liveDrops.slice(0, 6).map((d) => {
                const tagMeta = DROP_TAGS.find((t) => t.id === d.tag) || DROP_TAGS[0];
                return (
                  <motion.div
                    key={d.id}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0 }}
                    whileHover={{ y: -2 }}
                    className="rounded-xl border border-slate-700/70 bg-slate-900/85 p-2.5 flex flex-col justify-between gap-2 shadow-lg"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-1 text-[9px] font-mono">
                        <span className="font-bold text-cyan-300 truncate">{d.handle}</span>
                        <span className={`rounded-full border px-1.5 py-0.5 text-[7px] font-bold ${tagMeta.cls}`}>
                          {tagMeta.label}
                        </span>
                      </div>
                      <div className="text-[8px] text-slate-400 mt-0.5">
                        📍 {d.town}, {d.state} · {formatAgo(d.ts)}
                        {typeof d.batteryPct === "number" ? ` · 🔋${d.batteryPct}%` : ""}
                      </div>
                      <p className="mt-1.5 text-[11px] text-slate-100 leading-snug">{d.text}</p>

                      {d.mediaUrl && d.mediaType === "image" && (
                        <button
                          type="button"
                          onClick={() => setViewerDrop(d)}
                          className="mt-2 block w-full overflow-hidden rounded-lg border border-white/10"
                        >
                          <img src={d.mediaUrl} alt={d.text} className="h-28 w-full object-cover hover:scale-105 transition" />
                        </button>
                      )}
                      {d.mediaUrl && d.mediaType === "video" && (
                        <div className="mt-2 overflow-hidden rounded-lg border border-white/10 bg-black">
                          <video src={d.mediaUrl} controls playsInline className="h-28 w-full object-cover" />
                        </div>
                      )}
                    </div>

                    <div className="space-y-1.5 border-t border-white/10 pt-1.5 text-[9px]">
                      <div className="flex flex-wrap items-center justify-between gap-1">
                        <EmojiReactionBar itemId={`drop-${d.id}`} emojis={["🔥", "💯", "⚡", "😂"]} compact />
                        <div className="flex items-center gap-1">
                          <ShareCardButton
                            compact
                            payload={{
                              badge: `${d.tag.replace("_", " ")} · ${d.handle}`,
                              title: `Live Ground Truth in ${d.town}, ${d.state}`,
                              body: d.text,
                              location: `${d.town}, ${d.state}`,
                              imageUrl: d.mediaType === "image" ? d.mediaUrl : undefined,
                            }}
                          />
                          <button
                            type="button"
                            onClick={() => void verifyDrop(d.id)}
                            className="inline-flex items-center gap-0.5 rounded bg-emerald-500/20 border border-emerald-400/40 px-1.5 py-0.5 font-mono text-[8px] font-bold text-emerald-200 hover:bg-emerald-500/35"
                          >
                            <CheckCircle2 className="h-2.5 w-2.5" /> VERIFY ({d.verifies})
                          </button>
                        </div>
                      </div>
                      <CommentDrawer compact itemId={`drop-${d.id}`} placeholder={`Reply to ${d.handle}...`} />
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        </div>
      )}

      {/* Live Cross-State & 1:1 DM Chat Drawer */}
      {chatOpen && (
        <div className="rounded-xl border border-cyan-500/40 bg-slate-950/90 p-3 shadow-2xl">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-mono text-[10px] font-bold text-cyan-200">{chatLabel}</span>
              <button
                type="button"
                onClick={() => {
                  setChatRoom("nigeria");
                  setChatLabel("🇳🇬 All Nigeria Lounge");
                }}
                className={`rounded-md px-2 py-0.5 font-mono text-[8px] font-bold ${
                  chatRoom === "nigeria" ? "bg-cyan-500 text-slate-950" : "bg-slate-800 text-slate-300"
                }`}
              >
                All Nigeria
              </button>
              <button
                type="button"
                onClick={() => {
                  const rm = `state:${activeState.toLowerCase()}`;
                  setChatRoom(rm);
                  setChatLabel(`📍 ${activeState} State Room`);
                }}
                className={`rounded-md px-2 py-0.5 font-mono text-[8px] font-bold ${
                  chatRoom.startsWith("state:") ? "bg-emerald-500 text-slate-950" : "bg-slate-800 text-slate-300"
                }`}
              >
                {activeState} Room
              </button>
            </div>
            <button
              type="button"
              onClick={() => setChatOpen(false)}
              className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div ref={chatScrollRef} className="max-h-56 space-y-1.5 overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <div className="py-6 text-center font-mono text-[9px] text-slate-500">
                No messages yet in this room — drop the first gist!
              </div>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className="rounded-lg border border-slate-800/80 bg-slate-900/70 px-2.5 py-1.5">
                  <div className="flex items-center justify-between gap-2 font-mono text-[8px]">
                    <span className="font-bold text-cyan-300">
                      {msg.handle}{" "}
                      <span className="font-normal text-slate-500">
                        · {msg.hood}
                        {typeof msg.batteryPct === "number" ? ` · 🔋${msg.batteryPct}%` : ""}
                      </span>
                    </span>
                    <span className="text-slate-500">{msg.timestamp}</span>
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-100">{msg.text}</p>
                  <div className="mt-1 flex items-center gap-1">
                    {(["🔥", "💯", "⚡", "😂"] as const).map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => handleReact(msg.id, em)}
                        className="rounded bg-slate-800/70 px-1.5 py-0.5 text-[8px] hover:bg-slate-700"
                      >
                        {em} {msg.reactions?.[em] || ""}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-2 flex gap-1.5">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSendChat()}
              placeholder={`Message ${chatLabel}...`}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-[10px] text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={handleSendChat}
              disabled={chatSending || !chatText.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-cyan-500 to-emerald-500 px-3 py-1.5 font-mono text-[9px] font-bold text-slate-950 disabled:opacity-50"
            >
              <Send className="h-3 w-3" /> SEND
            </button>
          </div>
        </div>
      )}

      {/* Fullscreen Photo / Video Drop Viewer Modal */}
      {viewerDrop && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
          onClick={() => setViewerDrop(null)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-cyan-400/40 bg-slate-950 p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <div>
                <div className="font-mono text-xs font-bold text-cyan-300">{viewerDrop.handle}</div>
                <div className="text-[10px] text-slate-400">
                  📍 {viewerDrop.town}, {viewerDrop.state} · {formatAgo(viewerDrop.ts)}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setViewerDrop(null)}
                className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {viewerDrop.mediaUrl && viewerDrop.mediaType === "image" && (
              <img src={viewerDrop.mediaUrl} alt={viewerDrop.text} className="max-h-[60vh] w-full rounded-xl object-contain bg-black" />
            )}
            {viewerDrop.mediaUrl && viewerDrop.mediaType === "video" && (
              <video src={viewerDrop.mediaUrl} controls autoPlay playsInline className="max-h-[60vh] w-full rounded-xl bg-black" />
            )}
            <p className="text-sm text-white">{viewerDrop.text}</p>
            <div className="flex items-center justify-between border-t border-white/10 pt-2">
              <div className="flex gap-1.5">
                {(["🔥", "💯", "⚡", "😂"] as const).map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => void reactToDrop(viewerDrop.id, em)}
                    className="rounded-lg bg-slate-800 px-2 py-1 text-xs hover:bg-slate-700"
                  >
                    {em} {viewerDrop.reactions[em] || 0}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => void verifyDrop(viewerDrop.id)}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-200"
              >
                <CheckCircle2 className="h-3.5 w-3.5" /> VERIFY GROUND TRUTH ({viewerDrop.verifies})
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
