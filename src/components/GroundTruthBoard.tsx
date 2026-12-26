"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { CheckCircle2, XCircle, AlertTriangle, HelpCircle, ThumbsUp, ThumbsDown, RotateCcw, Send } from "lucide-react";
import { useGeo, useAuth } from "@/contexts";
import { GroundTruthGameModal } from "./GroundTruthGameModal";
import { awardServerXp } from "@/lib/xp-engine";
import { playUiSuccess, playUiTap } from "@/lib/ui-sounds";

interface Claim {
  id: string;
  town: string;
  text: string;
  category: "shop-status" | "road" | "price" | "event" | "safety";
  priceNgn?: number;
  firstSeenMinsAgo: number;
  confirmations: number;
  denials: number;
  confidence: number;
  status: "verified" | "likely" | "disputed" | "unverified";
}

const CATEGORY_EMOJI: Record<Claim["category"], string> = {
  "shop-status": "🏪",
  road: "🛣️",
  price: "💰",
  event: "📣",
  safety: "🚨",
};

const STATUS_META: Record<Claim["status"], { icon: ReactNode; label: string; color: string }> = {
  verified: { icon: <CheckCircle2 className="h-3.5 w-3.5" />, label: "VERIFIED", color: "text-emerald-400" },
  likely: { icon: <HelpCircle className="h-3.5 w-3.5" />, label: "LIKELY", color: "text-sky-400" },
  disputed: { icon: <AlertTriangle className="h-3.5 w-3.5" />, label: "DISPUTED", color: "text-amber-400" },
  unverified: { icon: <HelpCircle className="h-3.5 w-3.5" />, label: "UNVERIFIED", color: "text-slate-500" },
};

/**
 * GroundTruthBoard — field-verified truth, trust-weighted.
 * Members confirm/deny claims from the ground; each distinct hourly alias
 * gets one vote, and confidence = confirms / (confirms + denies).
 * This is what makes the data MORE valuable than any single source —
 * businesses and agencies can later sponsor "verified" placement here.
 */
export function GroundTruthBoard() {
  const { locationIntel } = useGeo();
  const { user, setUser } = useAuth();
  const town = locationIntel?.town || locationIntel?.city || locationIntel?.state;
  const [claims, setClaims] = useState<Claim[]>([]);
  const [voted, setVoted] = useState<Set<string>>(new Set());
  const [voting, setVoting] = useState<string | null>(null);
  const [xpNotice, setXpNotice] = useState<string>("");
  const [newText, setNewText] = useState("");
  const [newCategory, setNewCategory] = useState<Claim["category"]>("road");
  const [submitting, setSubmitting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const getDeviceId = (): string => {
    if (typeof window === "undefined") return "np-server";
    let id = localStorage.getItem("np-device-id");
    if (!id) {
      id = `np-${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      localStorage.setItem("np-device-id", id);
    }
    return id;
  };

  const state = locationIntel?.state;

  const loadClaims = async (manual = false) => {
    if (manual) setRefreshing(true);
    try {
      const params = new URLSearchParams();
      if (town) params.set("town", town);
      if (state) params.set("state", state);
      params.set("lat", String(locationIntel?.lat ?? 6.1241));
      params.set("lng", String(locationIntel?.lng ?? 6.7748));
      const res = await fetch(`/api/ground-truth/claims?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setClaims(data.claims ?? []);
      }
    } catch {
      /* offline */
    } finally {
      if (manual) setRefreshing(false);
    }
  };

  useEffect(() => {
    void loadClaims(false);
    const t = setInterval(() => void loadClaims(false), 60_000);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [town, state, locationIntel?.lat, locationIntel?.lng]);

  const submitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    const txt = newText.trim();
    if (txt.length < 4 || submitting) return;
    setSubmitting(true);
    try {
      const res = await fetch("/api/ground-truth/claims", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: txt,
          category: newCategory,
          town: town || "Nigeria",
          state: state || town || "Nigeria",
          lat: locationIntel?.lat ?? 6.1241,
          lng: locationIntel?.lng ?? 6.7748,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; claim?: Claim };
      if (data.ok && data.claim) {
        playUiSuccess();
        setClaims((prev) => [data.claim!, ...prev]);
        setNewText("");
        if (user) {
          const xpRes = await awardServerXp(`gt_post:${data.claim.id}`, 15, { state, town });
          if (xpRes.user) setUser(xpRes.user);
          setXpNotice("+15 XP for reporting Ground Truth!");
        } else {
          setXpNotice("Ground Truth posted! Sign in at top to earn +15 XP.");
        }
      }
    } catch {
    } finally {
      setSubmitting(false);
    }
  };

  const vote = async (claim: Claim, v: "confirm" | "deny") => {
    if (voted.has(claim.id) || voting) return;
    playUiTap();
    setVoting(claim.id);
    try {
      const res = await fetch("/api/ground-truth/vote", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          claimId: claim.id,
          vote: v,
          deviceId: getDeviceId(),
          townLabel: claim.town || town,
          claimText: claim.text,
          category: claim.category,
          confirmations: claim.confirmations,
          denials: claim.denials,
        }),
      });
      const data = await res.json();
      if (data.ok && data.claim) {
        setClaims((cs) => cs.map((c) => (c.id === claim.id ? { ...c, ...data.claim } : c)));
        setVoted((s) => new Set(s).add(claim.id));
        if (user) {
          const xpRes = await awardServerXp(`claim:${claim.id}`, 10, { state, town });
          if (xpRes.user) {
            setUser(xpRes.user);
            if ((xpRes.awarded ?? 0) > 0) setXpNotice(`+${xpRes.awarded} XP saved!`);
          }
        } else {
          setXpNotice("Sign in at top to earn +10 XP per truth vote");
        }
      } else if (data.error) {
        setXpNotice(data.error);
      }
    } catch {
      /* ignore */
    } finally {
      setVoting(null);
    }
  };

  return (
    <section className="bento-card rounded-2xl border-amber-500/30 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-mono text-sm font-semibold uppercase tracking-wider text-amber-300">
          <AlertTriangle className="mr-1.5 inline h-4 w-4" />
          Ground Truth Board
        </h3>
        <div className="flex flex-wrap items-center gap-2">
          <GroundTruthGameModal
            intel={locationIntel}
            username={user?.username}
            onComplete={(xpEarned) => {
              if (xpEarned > 0) setXpNotice(`+${xpEarned} XP added to your account!`);
            }}
          />
          <button
            type="button"
            onClick={() => void loadClaims(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2 py-1 font-mono text-[9px] font-bold text-amber-200 hover:bg-amber-500/20"
          >
            <RotateCcw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "SYNC" : "REFRESH"}
          </button>
          <span className="text-[8px] text-slate-400">
            {town ? `${town} · ` : "All · "}trust-weighted
          </span>
        </div>
      </div>

      {xpNotice && (
        <p className="mt-1.5 font-mono text-[9px] font-bold text-emerald-300">
          {xpNotice}
        </p>
      )}

      <p className="mt-1.5 text-[9px] leading-relaxed text-slate-400">
        Real ground reports from members on the spot. Confirm what&apos;s true,
        dispute what&apos;s not — every voice is a rotating alias, one vote per hour.
      </p>

      {/* Post Live Ground Truth Claim */}
      <form onSubmit={(e) => void submitClaim(e)} className="mt-2.5 flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
        <select
          value={newCategory}
          onChange={(e) => setNewCategory(e.target.value as Claim["category"])}
          className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-amber-200"
        >
          <option value="road">🛣️ Road</option>
          <option value="shop-status">🏪 NEPA/Shop</option>
          <option value="price">💰 Fuel/Price</option>
          <option value="safety">🚨 Safety</option>
          <option value="event">📣 Event</option>
        </select>
        <input
          type="text"
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          placeholder={`Report live truth in ${town || "your area"}...`}
          className="min-w-[140px] flex-1 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
        />
        <button
          type="submit"
          disabled={submitting || newText.trim().length < 4}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-amber-400 px-2.5 py-1.5 font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-45"
        >
          <Send className="h-3 w-3" /> {submitting ? "..." : "REPORT"}
        </button>
      </form>

      <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-3">
        {claims.length === 0 && (
          <p className="col-span-full text-center text-xs text-slate-500 py-4">
            No claims here yet — be the first to report the ground truth.
          </p>
        )}
        {claims.slice(0, 6).map((c) => {
          const meta = STATUS_META[c.status];
          const total = c.confirmations + c.denials;
          const trustPct = Math.round(c.confidence * 100);
          return (
            <div
              key={c.id}
              className="group relative flex flex-col justify-between rounded-2xl border border-white/10 bg-gradient-to-br from-slate-900/90 via-slate-950/90 to-slate-900/70 p-3.5 shadow-lg transition-all duration-200 hover:border-amber-400/40 hover:shadow-amber-500/10"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-white/5 text-sm">
                      {CATEGORY_EMOJI[c.category]}
                    </span>
                    <span className={`inline-flex items-center gap-1 rounded-full bg-white/5 px-2 py-0.5 text-[10px] font-bold tracking-wide ${meta.color}`}>
                      {meta.icon}
                      {meta.label}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400">
                    {c.firstSeenMinsAgo}m ago
                  </span>
                </div>

                <p className="text-xs font-semibold leading-snug text-white">
                  {c.text}
                </p>

                {total > 0 && (
                  <div className="mt-2.5 space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono">
                      <span className="text-emerald-300">✅ {c.confirmations}</span>
                      <span className="text-slate-400">{trustPct}% trust</span>
                      <span className="text-rose-300">❌ {c.denials}</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-cyan-400 transition-all duration-300"
                        style={{ width: `${Math.max(8, trustPct)}%` }}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-white/5">
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => vote(c, "confirm")}
                    disabled={voted.has(c.id) || voting !== null}
                    className="flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 font-mono text-[10px] font-bold uppercase text-emerald-300 transition hover:bg-emerald-500/25 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <ThumbsUp className="h-3 w-3" /> True
                  </button>
                  <button
                    onClick={() => vote(c, "deny")}
                    disabled={voted.has(c.id) || voting !== null}
                    className="flex items-center gap-1 rounded-full border border-rose-500/40 bg-rose-500/15 px-3 py-1 font-mono text-[10px] font-bold uppercase text-rose-300 transition hover:bg-rose-500/25 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <XCircle className="h-3 w-3" /> Cap
                  </button>
                </div>
                {voted.has(c.id) && (
                  <span className="text-[10px] font-semibold text-emerald-400">Counted ✓</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
