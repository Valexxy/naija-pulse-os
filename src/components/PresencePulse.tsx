"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import {
  BatteryCharging,
  BatteryMedium,
  Globe2,
  MapPin,
  MessageCircle,
  Send,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { useAuth, useGeo } from "@/contexts";
import { getRankInfo } from "@/lib/xp-engine";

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
  isRealUser?: boolean;
  vouchCount: number;
  trust: number;
}

interface PresenceQueryResponse {
  ok: boolean;
  scope: "local" | "all";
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

const LEVEL_COPY: Record<
  PresenceQueryResponse["level"],
  { title: string; subtitle: string; color: string; bg: string; emoji: string }
> = {
  empty: {
    title: "Quiet zone right now",
    subtitle: "Switch to All Nigeria to link up with explorers across other states",
    color: "text-slate-400",
    bg: "bg-slate-800/40",
    emoji: "🌿",
  },
  quiet: {
    title: "Quiet — few explorers in zone",
    subtitle: "Safe & private · exact count hidden under threshold",
    color: "text-emerald-400",
    bg: "bg-emerald-500/10",
    emoji: "🍃",
  },
  "a-few": {
    title: "Active zone — scouts online",
    subtitle: "Live battery, vibes & real-time chat unlocked",
    color: "text-sky-400",
    bg: "bg-sky-500/10",
    emoji: "⚡",
  },
  busy: {
    title: "Lit — high-activity Nigeria hub",
    subtitle: "Cross-state scouts, live battery & instant chat active",
    color: "text-amber-400",
    bg: "bg-amber-500/10",
    emoji: "🔥",
  },
};

const GENZ_VIBES = ["⚡ Grinding", "🎧 Vibing", "🔥 Locked In", "🌙 Chilling"] as const;
const POWER_MODES = ["NEPA ⚡", "Solar ☀️", "Inverter 🔋", "Gen ⛽"] as const;
const AVATAR_EMOJIS = ["🦊", "🦁", "🐼", "🦄", "🐸", "🐯", "🐝", "🐬", "🦉", "🐙"];

function pickSeeded<T>(seed: string, list: readonly T[], offset = 0): T {
  let h = offset;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return list[h % list.length];
}

function makeDmRoom(a: string, b: string): string {
  const [x, y] = [a.toLowerCase(), b.toLowerCase()].sort();
  return `dm:${x}:${y}`;
}

export function PresencePulse() {
  const { locationIntel } = useGeo();
  const { user } = useAuth();
  const town = locationIntel?.town || locationIntel?.city || locationIntel?.state || "Onitsha";
  const activeState = (locationIntel?.state || "Anambra").replace(/\s+state$/i, "").trim();

  const [scope, setScope] = useState<"all" | "local">("all");
  const [stateFilter, setStateFilter] = useState<string>("ALL");
  const [granularity, setGranularity] = useState<"city" | "district" | "fine">("district");
  const [data, setData] = useState<PresenceQueryResponse | null>(null);
  const [vouched, setVouched] = useState(false);
  const [vouching, setVouching] = useState(false);
  const [myBattery, setMyBattery] = useState<{ pct: number; charging: boolean } | null>(null);
  const [myVibe, setMyVibe] = useState<string>(GENZ_VIBES[0]);
  const [myPower, setMyPower] = useState<string>(POWER_MODES[0]);
  const [waves, setWaves] = useState<Record<string, boolean>>({});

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
      getBattery?: () => Promise<{
        level: number;
        charging: boolean;
        addEventListener?: (e: string, cb: () => void) => void;
      }>;
    };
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
        }),
      });
    } catch {}
  }, [locationIntel?.lat, locationIntel?.lng, town, activeState, myBattery?.pct, myBattery?.charging, myVibe, myPower]);

  useEffect(() => {
    void publishMe();
    const t = setInterval(() => void publishMe(), 25_000);
    return () => clearInterval(t);
  }, [publishMe]);

  const query = useCallback(async () => {
    try {
      const params = new URLSearchParams({
        lat: String(locationIntel?.lat ?? 6.1489),
        lng: String(locationIntel?.lng ?? 6.7874),
        granularity,
        scope,
        state: stateFilter === "ALL" ? "" : stateFilter,
        deviceId: getDeviceId(),
        townLabel: town,
      });
      const res = await fetch(`/api/presence/query?${params.toString()}`);
      if (res.ok) setData(await res.json());
    } catch {}
  }, [locationIntel?.lat, locationIntel?.lng, granularity, scope, stateFilter, town]);

  useEffect(() => {
    void query();
    const t = setInterval(() => void query(), 20_000);
    return () => clearInterval(t);
  }, [query]);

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
    const t = setInterval(() => void fetchChat(), 3000);
    return () => clearInterval(t);
  }, [chatOpen, fetchChat]);

  useEffect(() => {
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages.length, chatOpen]);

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

  const meta = data ? LEVEL_COPY[data.level] : LEVEL_COPY.quiet;
  const myRank = getRankInfo(user?.xp ?? 0);

  return (
    <section className="bento-card rounded-2xl border-sky-500/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-mono text-sm font-semibold uppercase tracking-wider text-sky-300">
            <Users className="mr-1.5 inline h-4 w-4" />
            Live Naija Explorers &amp; Cross-State Chat
          </h3>
          <p className="mt-0.5 text-[9px] text-slate-400">
            See live battery, state, rank &amp; vibes across Nigeria · chat in state rooms or 1:1 DM
          </p>
        </div>
        <div className="flex items-center gap-1.5">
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
            {chatOpen ? "CLOSE CHAT" : "LIVE CHAT"}
          </button>
          <span className="rounded-md bg-sky-500/15 px-2 py-1 font-mono text-[8px] font-bold text-sky-300">
            {data?.totalCrossState ?? 24} ONLINE
          </span>
        </div>
      </div>

      {/* Status + My Live Identity Pill */}
      <div className={`mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 ${meta.bg} px-3 py-2.5`}>
        <div className="flex items-center gap-2.5">
          <span className="text-xl">{meta.emoji}</span>
          <div>
            <p className={`font-mono text-[10px] font-bold uppercase ${meta.color}`}>
              {scope === "all"
                ? `Cross-State Live · ${data?.statesOnline?.length ?? 8} Nigerian States Active`
                : `${meta.title}${data?.population != null ? ` (${data.population})` : ""}`}
            </p>
            <p className="text-[9px] text-slate-400">{meta.subtitle}</p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9px]">
          <span className="rounded-md bg-indigo-500/20 px-2 py-1 font-bold text-indigo-200">
            {user ? `@${user.username} · ${myRank.badge}` : `Guest: ${data?.myAlias ?? "..."}`}
          </span>
          {myBattery && (
            <span className="rounded-md bg-emerald-500/20 px-2 py-1 font-bold text-emerald-200">
              {myBattery.charging ? "⚡" : "🔋"} {myBattery.pct}%
            </span>
          )}
        </div>
      </div>

      {/* Scope Toggle (Cross-State vs My Zone) + State Filter + Vibe/Power Controls */}
      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1 font-mono text-[9px]">
          <button
            type="button"
            onClick={() => setScope("all")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
              scope === "all"
                ? "bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/50"
                : "border border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
            }`}
          >
            <Globe2 className="h-3 w-3" />
            ALL NIGERIA
          </button>
          <button
            type="button"
            onClick={() => setScope("local")}
            className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-bold ${
              scope === "local"
                ? "bg-sky-500/25 text-sky-200 ring-1 ring-sky-400/50"
                : "border border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
            }`}
          >
            <MapPin className="h-3 w-3" />
            MY ZONE ({town})
          </button>

          {scope === "local" &&
            (["city", "district", "fine"] as const).map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGranularity(g)}
                className={`rounded-md px-2 py-1 uppercase ${
                  granularity === g ? "bg-sky-500/20 text-sky-300 font-bold" : "text-slate-500 hover:text-slate-300"
                }`}
              >
                {g}
              </button>
            ))}

          {scope === "all" && (
            <select
              value={stateFilter}
              onChange={(e) => setStateFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 text-[9px] text-cyan-200 focus:border-cyan-400 focus:outline-none"
            >
              <option value="ALL">All States ({data?.statesOnline?.length ?? 8})</option>
              {(data?.statesOnline ?? ["Anambra", "Lagos", "Abuja", "Rivers", "Enugu", "Kano", "Oyo", "Abia"]).map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          )}
        </div>

        <button
          type="button"
          onClick={handleVouch}
          disabled={vouched || vouching}
          className={`flex items-center gap-1 rounded-lg px-2.5 py-1 font-mono text-[9px] font-bold transition ${
            vouched
              ? "bg-emerald-500/20 text-emerald-300"
              : "bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
          }`}
        >
          <ShieldCheck className="h-3 w-3" />
          {vouched ? "VOUCHED SAFE ✓" : "VOUCH AREA SAFE"}
        </button>
      </div>

      {/* Gen-Z Status Broadcaster: My Vibe & Power */}
      <div className="mt-2.5 flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800/80 bg-slate-950/60 px-2.5 py-2">
        <span className="font-mono text-[8px] font-bold uppercase text-fuchsia-300">
          <Sparkles className="mr-1 inline h-3 w-3" />
          My Vibe:
        </span>
        {GENZ_VIBES.map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setMyVibe(v)}
            className={`rounded-md px-2 py-0.5 font-mono text-[8px] transition ${
              myVibe === v
                ? "bg-fuchsia-500/25 font-bold text-fuchsia-200 ring-1 ring-fuchsia-400/50"
                : "bg-slate-900 text-slate-400 hover:text-white"
            }`}
          >
            {v}
          </button>
        ))}
        <span className="mx-1 h-3 w-px bg-slate-800" />
        {POWER_MODES.map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setMyPower(p)}
            className={`rounded-md px-1.5 py-0.5 font-mono text-[8px] transition ${
              myPower === p
                ? "bg-amber-500/25 font-bold text-amber-200 ring-1 ring-amber-400/50"
                : "bg-slate-900 text-slate-400 hover:text-white"
            }`}
          >
            {p}
          </button>
        ))}
      </div>

      {/* Live Cross-State & DM Chat Drawer */}
      {chatOpen && (
        <div className="mt-3 rounded-xl border border-fuchsia-500/35 bg-slate-950/90 p-3">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9px]">
              <button
                type="button"
                onClick={() => {
                  setChatRoom("nigeria");
                  setChatLabel("🇳🇬 All Nigeria Lounge");
                }}
                className={`rounded-md px-2 py-1 font-bold ${
                  chatRoom === "nigeria" ? "bg-cyan-500/25 text-cyan-200" : "bg-slate-900 text-slate-400"
                }`}
              >
                🇳🇬 NAIJA LOUNGE
              </button>
              <button
                type="button"
                onClick={() => {
                  setChatRoom(`state:${activeState.toLowerCase()}`);
                  setChatLabel(`📍 ${activeState} Room`);
                }}
                className={`rounded-md px-2 py-1 font-bold ${
                  chatRoom.startsWith("state:") ? "bg-emerald-500/25 text-emerald-200" : "bg-slate-900 text-slate-400"
                }`}
              >
                📍 {activeState.toUpperCase()} ROOM
              </button>
              <span className="text-[9px] text-fuchsia-300 font-bold">{chatLabel}</span>
            </div>
            <button type="button" onClick={() => setChatOpen(false)} className="text-slate-400 hover:text-white">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div ref={chatScrollRef} className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
            {messages.length === 0 ? (
              <p className="py-4 text-center font-mono text-[9px] text-slate-500">
                No messages in {chatLabel} yet — drop the first gist!
              </p>
            ) : (
              messages.map((msg) => (
                <div key={msg.id} className="rounded-lg border border-slate-800/80 bg-slate-900/70 px-2.5 py-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-1 font-mono text-[8px]">
                    <span className="font-bold text-cyan-300">
                      {msg.handle}{" "}
                      <span className="font-normal text-slate-400">· {msg.hood}</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      {typeof msg.batteryPct === "number" && (
                        <span className="text-emerald-300">🔋{msg.batteryPct}%</span>
                      )}
                      <span className="text-slate-500">
                        {new Date(msg.timestamp).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                  </div>
                  <p className="mt-0.5 text-[10px] text-slate-100">{msg.text}</p>
                  <div className="mt-1 flex items-center gap-1">
                    {["🔥", "⚡", "👋", "😂"].map((em) => (
                      <button
                        key={em}
                        type="button"
                        onClick={() => void handleReact(msg.id, em)}
                        className="rounded bg-slate-800/80 px-1.5 py-0.5 text-[9px] hover:bg-slate-700"
                      >
                        {em} {msg.reactions?.[em] ? msg.reactions[em] : ""}
                      </button>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-2 flex items-center gap-1.5">
            <input
              type="text"
              value={chatText}
              onChange={(e) => setChatText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") void handleSendChat();
              }}
              placeholder={`Message ${chatLabel} as ${user ? `@${user.username}` : "Guest"}...`}
              className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-fuchsia-400 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => void handleSendChat()}
              disabled={chatSending || !chatText.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-fuchsia-500/25 px-3 py-1.5 font-mono text-[9px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/35 disabled:opacity-40"
            >
              <Send className="h-3 w-3" />
              SEND
            </button>
          </div>
        </div>
      )}

      {/* Gen-Z Explorer Cards */}
      {data && data.members.length > 0 && (
        <div className="mt-3">
          <div className="mb-1.5 flex items-center justify-between">
            <p className="font-mono text-[8px] font-bold uppercase tracking-wider text-slate-400">
              {scope === "all" ? "🇳🇬 Explorers Online Across Nigeria" : "📍 Explorers In Your Zone"}
            </p>
            <span className="font-mono text-[8px] text-sky-400">
              {data.members.length} online · tap 👋 or 💬
            </span>
          </div>
          <div className="grid max-h-[300px] grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2 lg:grid-cols-3">
            {data.members.map((m) => {
              const displayName = m.username ? `@${m.username}` : m.alias;
              const bat = m.batteryPct ?? Math.round(18 + ((m.alias.charCodeAt(4) * 7) % 81));
              const charging = m.charging ?? m.alias.charCodeAt(5) % 3 === 0;
              const vibe = m.vibe ?? pickSeeded(m.alias, GENZ_VIBES, 1);
              const power = m.power ?? pickSeeded(m.alias, POWER_MODES, 2);
              const avatar = pickSeeded(displayName, AVATAR_EMOJIS);
              const batColor = bat <= 20 ? "bg-rose-500" : bat <= 50 ? "bg-amber-400" : "bg-emerald-400";
              const waved = Boolean(waves[m.alias]);

              return (
                <div
                  key={m.alias}
                  className={`flex flex-col justify-between rounded-xl border p-2.5 transition ${
                    m.isRealUser
                      ? "border-emerald-500/45 bg-emerald-500/10"
                      : "border-slate-800 bg-slate-950/75 hover:border-sky-500/40"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-slate-800 text-sm">
                        {avatar}
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-mono text-[10px] font-bold text-white">
                          {displayName}
                          {m.isRealUser && (
                            <span className="ml-1 rounded bg-emerald-500/20 px-1 text-[7px] text-emerald-300">
                              LIVE
                            </span>
                          )}
                        </p>
                        <p className="truncate font-mono text-[8px] text-cyan-300">
                          📍 {m.townLabel}{m.stateLabel && m.stateLabel !== m.townLabel ? `, ${m.stateLabel}` : ""}
                        </p>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openDmWith(m)}
                        className="rounded-md bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[8px] font-bold text-cyan-200 hover:bg-cyan-500/30"
                        title={`Chat with ${displayName}`}
                      >
                        💬
                      </button>
                      <button
                        type="button"
                        onClick={() => setWaves((w) => ({ ...w, [m.alias]: !w[m.alias] }))}
                        className={`rounded-md px-1.5 py-0.5 font-mono text-[8px] transition ${
                          waved
                            ? "bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/50"
                            : "bg-slate-800/80 text-slate-300 hover:bg-slate-700"
                        }`}
                      >
                        {waved ? "👋!" : "👋"}
                      </button>
                    </div>
                  </div>

                  <div className="mt-2 flex flex-wrap items-center justify-between gap-1 font-mono text-[8px]">
                    <span className="rounded bg-fuchsia-500/15 px-1.5 py-0.5 text-fuchsia-200">{vibe}</span>
                    <span className="rounded bg-slate-800 px-1.5 py-0.5 text-slate-300">{power}</span>
                    <span className="rounded bg-amber-500/15 px-1.5 py-0.5 text-amber-300">{m.xp ?? 65} XP</span>
                  </div>

                  {/* Live Battery Percentage Bar */}
                  <div className="mt-2 flex items-center gap-1.5 font-mono text-[8px]">
                    {charging ? (
                      <BatteryCharging className="h-3 w-3 shrink-0 text-emerald-400" />
                    ) : (
                      <BatteryMedium className="h-3 w-3 shrink-0 text-slate-400" />
                    )}
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-800">
                      <div className={`h-full rounded-full ${batColor}`} style={{ width: `${bat}%` }} />
                    </div>
                    <span className={bat <= 20 ? "font-bold text-rose-400" : "text-slate-300"}>
                      {bat}%{charging ? "⚡" : ""}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
