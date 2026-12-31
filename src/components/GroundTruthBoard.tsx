"use client";

import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import { motion, AnimatePresence } from "motion/react";
import NumberFlow from "@number-flow/react";
import confetti from "canvas-confetti";
import { CheckCircle2, XCircle, AlertTriangle, HelpCircle, ThumbsUp, RotateCcw, Download, Flame, Sparkles } from "lucide-react";
import { useGeo, useAuth } from "@/contexts";
import { GroundTruthGameModal } from "./GroundTruthGameModal";
import { SpeakButton } from "./SpeakButton";
import { awardServerXp } from "@/lib/xp-engine";
import { playUiSuccess, playUiTap } from "@/lib/ui-sounds";
import { pulseBus } from "@/lib/pulse-event-bus";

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
  sourcePlatform?: string;
  sourceUrl?: string;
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
  const [expanded, setExpanded] = useState(false);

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
    const onUpdated = () => void loadClaims(false);
    pulseBus.on("ground-truth:updated", onUpdated);
    return () => {
      clearInterval(t);
      pulseBus.off("ground-truth:updated", onUpdated);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [town, state, locationIntel?.lat, locationIntel?.lng]);

  const submitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      setXpNotice("Sign in required to submit Ground Truth reports.");
      pulseBus.emit("auth:open", {});
      return;
    }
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
    if (!user) {
      setXpNotice("Sign in required to vote on Ground Truth.");
      pulseBus.emit("auth:open", {});
      return;
    }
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
        try {
          confetti({ particleCount: 26, spread: 55, origin: { y: 0.72 } });
        } catch {}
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
    <section className="bento-card min-w-0 overflow-hidden rounded-2xl border border-amber-500/35 bg-gradient-to-br from-slate-950/95 via-[#130f06]/90 to-slate-950/95 p-3.5 sm:p-4 shadow-2xl">
      <div className="flex flex-wrap items-center justify-between gap-2 min-w-0">
        <div className="flex flex-wrap items-center gap-2 min-w-0">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border border-amber-400/40 bg-amber-500/15">
            <motion.span
              animate={{ scale: [1, 1.3, 1], opacity: [0.75, 1, 0.75] }}
              transition={{ duration: 1.6, repeat: Infinity }}
              className="h-2 w-2 rounded-full bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.9)]"
            />
          </span>
          <h3 className="font-mono text-xs sm:text-sm font-extrabold uppercase tracking-wider text-amber-300">
            Ground Truth Board
          </h3>
          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-200">
            <Sparkles className="h-2.5 w-2.5" /> +10 XP / VOTE
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 max-w-full">
          <GroundTruthGameModal
            intel={locationIntel}
            username={user?.username}
            onComplete={(xpEarned) => {
              if (xpEarned > 0) setXpNotice(`+${xpEarned} XP added to your account!`);
            }}
          />
          <motion.button
            type="button"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => void loadClaims(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2 py-1 font-mono text-[9px] font-bold text-amber-200 hover:bg-amber-500/20"
          >
            <RotateCcw className={`h-3 w-3 ${refreshing ? "animate-spin" : ""}`} />
            {refreshing ? "SYNC" : "REFRESH"}
          </motion.button>
          <span className="font-mono text-[10px] text-slate-400 whitespace-nowrap">
            {town ? `${town} · ` : "All · "}{claims.length} claims
          </span>
          <motion.button
            type="button"
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.92 }}
            onClick={() => setExpanded((e) => !e)}
            className="rounded-lg border border-white/15 bg-white/5 px-2.5 py-1 font-mono text-[10px] font-bold text-slate-200 hover:bg-white/10 transition"
          >
            {expanded ? "Top 2 ▲" : `Show All (${claims.length}) ▼`}
          </motion.button>
        </div>
      </div>

      <AnimatePresence>
        {xpNotice && (
          <motion.p
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-1 font-mono text-[10px] font-bold text-emerald-200"
          >
            <Flame className="h-3 w-3 text-emerald-300" /> {xpNotice}
          </motion.p>
        )}
      </AnimatePresence>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="min-w-0 flex-1 text-[10px] leading-relaxed text-slate-400">
          Tap <span className="text-emerald-300 font-bold">REAL</span> or <span className="text-rose-300 font-bold">CAP</span> to verify live {town || "local"} telemetry &amp; earn XP.
        </p>
        <a
          href={`/api/civic-intel?state=${encodeURIComponent(locationIntel?.state || "Nigeria")}&lga=${encodeURIComponent(locationIntel?.lga || "")}&town=${encodeURIComponent(town || "")}&lat=${locationIntel?.lat ?? 6.5244}&lng=${locationIntel?.lng ?? 3.3792}&format=csv`}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2 py-1 font-mono text-[9px] font-bold text-emerald-200 hover:bg-emerald-500/30"
          title="Download NDPA-compliant Civic & Rural Intelligence CSV for Gov/NGO"
        >
          <Download className="h-3 w-3" /> CIVIC CSV
        </a>
      </div>

      <div className={`mt-3 grid grid-cols-1 md:grid-cols-2 gap-3 ${expanded ? "max-h-[440px] overflow-y-auto pr-1" : ""}`}>
        {claims.length === 0 && (
          <p className="col-span-full text-center text-xs text-slate-500 py-4">
            No claims here yet — be the first to report the ground truth.
          </p>
        )}
        {(() => {
          const seen = new Set<string>();
          return claims
            .filter((c) => {
              if (/pinterest|unmatch traffic|traffic to your blog|crypto signal/i.test(c.text || "")) return false;
              const norm = (c.text || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
              if (!norm || seen.has(norm)) return false;
              seen.add(norm);
              return true;
            })
            .sort((a, b) => (b.confirmations + b.confidence * 10) - (a.confirmations + a.confidence * 10))
            .slice(0, expanded ? 8 : 2);
        })()
          .map((c, idx) => {
          const meta = STATUS_META[c.status];
          const total = c.confirmations + c.denials;
          const trustPct = Math.round(c.confidence * 100);
          const mins = typeof c.firstSeenMinsAgo === "number" && Number.isFinite(c.firstSeenMinsAgo) ? c.firstSeenMinsAgo : 1;
          const ageStr = mins < 1 ? "<1m ago" : mins < 60 ? `${mins}m ago` : mins < 1440 ? `${Math.round(mins / 60)}h ago` : `${Math.round(mins / 1440)}d ago`;
          const isVoted = voted.has(c.id);
          const glowClass =
            c.status === "verified"
              ? "border-emerald-400/30 hover:border-emerald-400/60 hover:shadow-[0_8px_28px_rgba(16,185,129,0.16)]"
              : c.status === "disputed"
                ? "border-amber-400/35 hover:border-amber-400/65 hover:shadow-[0_8px_28px_rgba(245,158,11,0.18)]"
                : "border-cyan-400/25 hover:border-cyan-400/55 hover:shadow-[0_8px_28px_rgba(34,211,238,0.15)]";
          return (
            <motion.div
              key={c.id}
              initial={{ opacity: 0, y: 12, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.25, delay: Math.min(idx * 0.05, 0.25), ease: [0.22, 1, 0.36, 1] }}
              whileHover={{ y: -3, scale: 1.01 }}
              className={`group relative flex flex-col justify-between rounded-2xl border bg-gradient-to-br from-slate-900/95 via-slate-950/95 to-slate-900/80 p-3.5 shadow-lg transition-colors ${glowClass}`}
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <motion.span
                      whileHover={{ rotate: [0, -10, 10, 0] }}
                      transition={{ duration: 0.35 }}
                      className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-sm shadow-inner"
                    >
                      {CATEGORY_EMOJI[c.category]}
                    </motion.span>
                    <span className={`inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-0.5 text-[10px] font-bold tracking-wide ${meta.color}`}>
                      {meta.icon}
                      {meta.label}
                    </span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400 shrink-0">
                    {ageStr}
                  </span>
                </div>

                <p className="text-xs font-semibold leading-snug text-white break-words">
                  {c.text}
                </p>

                {c.sourceUrl && (
                  <a
                    href={c.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1.5 inline-flex items-center gap-1 font-mono text-[9px] font-bold text-cyan-300 hover:underline"
                  >
                    Verify on {c.sourcePlatform || "Source"} ↗
                  </a>
                )}

                {total > 0 && (
                  <div className="mt-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[10px] font-mono tabular-nums">
                      <span className="text-emerald-300 font-bold">
                        🔥 <NumberFlow value={c.confirmations} />
                      </span>
                      <span className="text-cyan-200 font-bold">
                        <NumberFlow value={trustPct} />% trust
                      </span>
                      <span className="text-rose-300 font-bold">
                        🚫 <NumberFlow value={c.denials} />
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800/90 p-0.5">
                      <motion.div
                        initial={{ width: "0%" }}
                        animate={{ width: `${Math.max(10, trustPct)}%` }}
                        transition={{ type: "spring", stiffness: 180, damping: 22 }}
                        className={`h-full rounded-full ${
                          trustPct >= 75
                            ? "bg-gradient-to-r from-emerald-400 via-teal-300 to-cyan-400"
                            : trustPct >= 45
                              ? "bg-gradient-to-r from-amber-400 to-yellow-300"
                              : "bg-gradient-to-r from-rose-500 to-orange-400"
                        }`}
                      />
                    </div>
                  </div>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-white/10">
                <div className="flex flex-wrap items-center gap-1.5">
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.88 }}
                    onClick={() => vote(c, "confirm")}
                    disabled={isVoted || voting !== null}
                    className="inline-flex items-center gap-1 rounded-full border border-emerald-400/50 bg-emerald-500/20 px-3 py-1 font-mono text-[10px] font-extrabold uppercase text-emerald-200 shadow-[0_0_12px_rgba(16,185,129,0.2)] transition hover:bg-emerald-500/35 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <ThumbsUp className="h-3 w-3" /> Real
                  </motion.button>
                  <motion.button
                    type="button"
                    whileHover={{ scale: 1.05 }}
                    whileTap={{ scale: 0.88 }}
                    onClick={() => vote(c, "deny")}
                    disabled={isVoted || voting !== null}
                    className="inline-flex items-center gap-1 rounded-full border border-rose-400/50 bg-rose-500/20 px-3 py-1 font-mono text-[10px] font-extrabold uppercase text-rose-200 shadow-[0_0_12px_rgba(244,63,94,0.18)] transition hover:bg-rose-500/35 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <XCircle className="h-3 w-3" /> Cap
                  </motion.button>
                  <SpeakButton text={c.text} compact />
                </div>
                {isVoted && (
                  <motion.span
                    initial={{ scale: 0.8, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300"
                  >
                    Voted ✓
                  </motion.span>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
