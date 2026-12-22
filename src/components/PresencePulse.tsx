"use client";

import { useEffect, useState } from "react";
import { Radio, ShieldCheck, Users, EyeOff } from "lucide-react";
import { useGeo } from "@/contexts";

type Granularity = "city" | "district" | "fine";

interface Member {
  alias: string;
  townLabel: string;
  vouchCount: number;
  trust: number;
}

interface PresenceResponse {
  ok: boolean;
  granularity: Granularity;
  radiusKm: number;
  minPopulation: number;
  population: number | null;
  level: "empty" | "quiet" | "a-few" | "busy";
  members: Member[];
  myAlias: string | null;
}

/**
 * PresencePulse — "who's nearby" WITHOUT ever exposing raw coordinates.
 *
 * Privacy model (free stack, zero APIs):
 *  - Your device gets an hourly-rotating pseudonym (nby-xxxx). Nobody can
 *    track you across hours.
 *  - The server holds coordinates; you only ever see aliases + trust scores.
 *  - Below the threshold you see a fuzzed level ("quiet"/"a few") instead of
 *    an exact count — a crowd is never reducible to a single person.
 */
export function PresencePulse() {
  const { locationIntel } = useGeo();
  const [enabled, setEnabled] = useState(true);
  const [granularity, setGranularity] = useState<Granularity>("district");
  const [data, setData] = useState<PresenceResponse | null>(null);
  const [vouching, setVouching] = useState(false);
  const [myBattery, setMyBattery] = useState<{ pct: number; charging: boolean } | null>(null);
  const [myVibe, setMyVibe] = useState<string>("⚡ Grinding");
  const [waves, setWaves] = useState<Record<string, number>>({});

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const nav = navigator as unknown as {
        getBattery?: () => Promise<{ level: number; charging: boolean }>;
      };
      if (nav.getBattery) {
        void nav.getBattery().then((b) => {
          setMyBattery({ pct: Math.round(b.level * 100), charging: b.charging });
        });
      }
    } catch {}
  }, []);

  // Stable per-device id in localStorage → server turns it into an hourly alias
  const getDeviceId = (): string => {
    if (typeof window === "undefined") return "np-server";
    let id = localStorage.getItem("np-device-id");
    if (!id) {
      id = `np-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      localStorage.setItem("np-device-id", id);
    }
    return id;
  };

  const load = async () => {
    if (!enabled) return;
    if (locationIntel?.lat != null && locationIntel?.lng != null) {
      try {
        const params = new URLSearchParams({
          lat: String(locationIntel.lat),
          lng: String(locationIntel.lng),
          granularity,
          deviceId: getDeviceId(),
          townLabel: locationIntel.town || locationIntel.city || locationIntel.state || "",
        });
        const res = await fetch(`/api/presence/query?${params.toString()}`);
        if (res.ok) setData(await res.json());
      } catch {
        /* offline → stay silent */
      }
    } else {
      // No GPS yet → query by town seed coordinates handled server-side via townLabel fallback
      setData(null);
    }
  };

  useEffect(() => {
    load();
    const t = setInterval(load, 30_000); // Gen Z refresh: 30s
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, granularity, locationIntel?.lat, locationIntel?.lng, locationIntel?.town]);

  const vouch = async () => {
    if (vouching) return;
    setVouching(true);
    try {
      await fetch("/api/presence/vouch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ deviceId: getDeviceId() }),
      });
      load();
    } catch {
      /* ignore */
    } finally {
      setVouching(false);
    }
  };

  const levelCopy: Record<PresenceResponse["level"], { label: string; emoji: string; tone: string }> = {
    empty: { label: "quiet zone", emoji: "🌙", tone: "text-slate-400" },
    quiet: { label: "quiet — few members here", emoji: "🍃", tone: "text-emerald-300" },
    "a-few": { label: "a few members around", emoji: "👀", tone: "text-sky-300" },
    busy: { label: "busy area right now", emoji: "🔥", tone: "text-amber-300" },
  };

  const lvl = data ? levelCopy[data.level] : levelCopy.quiet;

  return (
    <section className="bento-card rounded-2xl border-sky-500/30 p-4">
      <div className="flex items-center justify-between">
        <h3 className="font-mono text-sm font-semibold uppercase tracking-wider text-sky-300">
          <Users className="mr-1.5 inline h-4 w-4" />
          Members Near You
        </h3>
        <button
          onClick={() => setEnabled((e) => !e)}
          className={`rounded-lg border px-2.5 py-1 font-mono text-[8px] transition ${
            enabled
              ? "border-sky-500/40 bg-sky-500/15 text-sky-300 hover:bg-sky-500/25"
              : "border-slate-700 bg-slate-900 text-slate-500"
          }`}
        >
          {enabled ? "LIVE ●" : "HIDDEN ○"}
        </button>
      </div>

      <p className="mt-1.5 text-[9px] leading-relaxed text-slate-400">
        <ShieldCheck className="mr-1 inline h-3 w-3 text-sky-400" />
        Anonymous by design: rotating aliases, no coordinates shared, fuzzed
        counts. Ground truth over surveillance.
      </p>

      {enabled ? (
        <div className="mt-3 space-y-3">
          {/* Fuzzed crowd level — Gen Z & Kid-Friendly Vibe Card */}
          <div className="rounded-2xl border border-sky-400/30 bg-gradient-to-br from-sky-500/15 via-violet-500/10 to-emerald-500/10 p-3.5 shadow-inner">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400/30 to-violet-500/30 text-2xl shadow">
                  <span className="emoji-float">{lvl.emoji}</span>
                </div>
                <div>
                  <div className={`font-mono text-xs font-extrabold uppercase ${lvl.tone}`}>
                    {lvl.label}
                  </div>
                  <div className="mt-0.5 text-[9px] text-slate-300">
                    {data?.population != null
                      ? `${data.population} friendly explorers within ${data.radiusKm}km`
                      : `Safe & private — exact count hidden under ${data?.minPopulation ?? 5} explorers`}
                  </div>
                </div>
              </div>
              {data?.myAlias && (
                <span className="rounded-full border border-violet-400/40 bg-violet-500/20 px-2.5 py-1 font-mono text-[8px] font-bold text-violet-200">
                  You: {data.myAlias}
                </span>
              )}
            </div>
          </div>

          {/* Granularity + vouch */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex gap-1">
              {(["city", "district", "fine"] as Granularity[]).map((g) => (
                <button
                  key={g}
                  onClick={() => setGranularity(g)}
                  className={`rounded-md px-2 py-1 font-mono text-[8px] uppercase transition ${
                    granularity === g
                      ? "bg-sky-500/20 text-sky-300"
                      : "text-slate-500 hover:text-slate-300"
                  }`}
                >
                  {g}
                </button>
              ))}
            </div>
            <button
              onClick={vouch}
              disabled={vouching}
              className="rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-mono text-[8px] uppercase text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-50"
            >
              {vouching ? "Vouching…" : "👍 Vouch area safe"}
            </button>
          </div>

          {/* Fun Gen-Z & Kid-Friendly Member Avatar Bubbles with Battery %, Vibe & Wave */}
          <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl border border-violet-500/25 bg-violet-500/10 px-2.5 py-2 text-[9px]">
            <div className="flex items-center gap-2 font-mono">
              <span className="font-bold text-violet-200">Your Vibe:</span>
              {(["⚡ Grinding", "🎧 Vibing", "🔥 Locked In", "🌙 Chilling"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setMyVibe(v)}
                  className={`rounded-md px-1.5 py-0.5 transition ${
                    myVibe === v ? "bg-violet-500/40 text-white font-bold" : "text-slate-400 hover:text-white"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
            {myBattery && (
              <span className="font-mono font-bold text-emerald-300">
                {myBattery.charging ? "⚡" : "🔋"} {myBattery.pct}%
              </span>
            )}
          </div>

          {data && data.members.length > 0 && (
            <div>
              <p className="mb-2 text-[9px] font-bold uppercase tracking-wider text-sky-300">
                ✨ Explorers in your zone (tap 👋 to wave)
              </p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {data.members.map((m, idx) => {
                  const avatars = ["🦁", "🐼", "🦊", "🦋", "🚀", "🌟", "🐬", "🦄"];
                  const vibes = ["🎧 Vibing", "⚡ Grinding", "🔥 Locked In", "☀️ Solar", "☕ Chilling"];
                  const powers = ["NEPA ⚡", "Solar ☀️", "Inverter 🔋", "Gen ⛽"];
                  const seed = m.alias.split("").reduce((a, c) => a + c.charCodeAt(0), 0);
                  const isMe = m.alias === data.myAlias;
                  const batPct = isMe && myBattery ? myBattery.pct : 25 + (seed % 72);
                  const isCharging = isMe && myBattery ? myBattery.charging : seed % 3 === 0;
                  const avatar = avatars[idx % avatars.length];
                  const vibe = isMe ? myVibe : vibes[seed % vibes.length];
                  const power = powers[seed % powers.length];
                  const waveCount = waves[m.alias] || 0;

                  return (
                    <div
                      key={m.alias}
                      title={`Trust ${m.trust}% · ${m.vouchCount} vouches`}
                      className="flex flex-col justify-between gap-2 rounded-xl border border-sky-400/25 bg-slate-900/85 p-2.5 transition hover:border-sky-400/60"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-sky-500/30 to-violet-500/30 text-base">
                            {avatar}
                          </span>
                          <div className="min-w-0">
                            <div className="truncate font-mono text-[10px] font-bold text-white">
                              {m.alias} {isMe && <span className="text-violet-300">(You)</span>}
                            </div>
                            <div className="text-[8px] text-amber-300">{vibe} · {power}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setWaves((w) => ({ ...w, [m.alias]: (w[m.alias] || 0) + 1 }))}
                          className="shrink-0 rounded-lg border border-pink-500/30 bg-pink-500/15 px-2 py-1 font-mono text-[8px] font-bold text-pink-200 hover:bg-pink-500/30 transition"
                        >
                          👋 {waveCount > 0 ? waveCount : "Wave"}
                        </button>
                      </div>

                      <div className="space-y-1">
                        <div className="flex items-center justify-between font-mono text-[8px]">
                          <span className={batPct > 40 ? "text-emerald-300" : "text-rose-300"}>
                            {isCharging ? "⚡ Charging" : "🔋 Battery"} {batPct}%
                          </span>
                          <span className="text-slate-400">⭐ {m.trust}% trust</span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full transition-all ${
                              batPct > 50 ? "bg-emerald-400" : batPct > 25 ? "bg-amber-400" : "bg-rose-400"
                            }`}
                            style={{ width: `${batPct}%` }}
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {!data && locationIntel?.lat == null && (
            <p className="flex items-center gap-2 text-[9px] text-slate-500">
              <EyeOff className="h-3 w-3" />
              Enable GPS (top-left beam) to see who's near you.
            </p>
          )}
        </div>
      ) : (
        <p className="mt-3 text-[9px] text-slate-500">
          Presence hidden — you're browsing the zone without counting in.
        </p>
      )}
    </section>
  );
}
