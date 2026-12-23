"use client";

import { CheckCircle2, Flame, Gamepad2, Lock, ShieldCheck, Trophy, X, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { LocationIntelData } from "./LocalFirstIntelCard";
import { useAuth } from "@/contexts";
import { awardServerXp } from "@/lib/xp-engine";

interface PollQuestion {
  id: string;
  category: string;
  question: string;
  options: Array<{ id: string; label: string; crowdKind: string }>;
}

export function GroundTruthGameModal({
  intel,
  username,
  onComplete,
}: {
  intel: LocationIntelData | null;
  username?: string;
  onComplete: (xpEarned: number, label: string, syncedTotalXp?: number) => void;
}) {
  const { user, setUser } = useAuth();
  const [open, setOpen] = useState(false);
  const [question, setQuestion] = useState<PollQuestion | null>(null);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [totalQuestions, setTotalQuestions] = useState(5);
  const [votes, setVotes] = useState<Record<string, number>>({});
  const [answeredLabel, setAnsweredLabel] = useState<string>("");
  const [authWarn, setAuthWarn] = useState(false);
  const [chargingDetected, setChargingDetected] = useState(false);

  const loadQuestion = async (idx: number, skipped = 0) => {
    try {
      const t = intel?.town || intel?.city || "";
      const s = intel?.state || "";
      const r = await fetch(
        `/api/community-poll?idx=${idx}&town=${encodeURIComponent(t)}&state=${encodeURIComponent(s)}`
      );
      if (!r.ok) return;
      const d = (await r.json()) as {
        question?: PollQuestion;
        votes?: Record<string, number>;
        currentIdx?: number;
        totalQuestions?: number;
      };
      if (d?.question) {
        const todayKey = new Date().toISOString().slice(0, 10);
        const answeredIds: string[] = JSON.parse(localStorage.getItem(`np_gt_answered_${todayKey}`) || "[]");
        const total = d.totalQuestions ?? 5;
        if (answeredIds.includes(d.question.id)) {
          if (skipped < total) {
            loadQuestion((idx + 1) % total, skipped + 1);
          } else {
            setOpen(false);
          }
          return;
        }
        setQuestion(d.question);
        setVotes(d.votes ?? {});
        setCurrentIdx(d.currentIdx ?? idx);
        setTotalQuestions(total);
        setAnsweredLabel("");
        setAuthWarn(false);
        setOpen(true);
      }
    } catch {}
  };

  // Do not auto-open on mount; user launches via button click
  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const nav = navigator as unknown as { getBattery?: () => Promise<{ charging: boolean }> };
      if (nav.getBattery) {
        void nav.getBattery().then((b) => setChargingDetected(Boolean(b?.charging)));
      }
    } catch {}
  }, []);

  if (!open || !question) return null;

  const handlePick = async (opt: { id: string; label: string; crowdKind: string }) => {
    if (answeredLabel) return;
    if (!user) {
      setAuthWarn(true);
      return;
    }
    setAnsweredLabel(opt.label);
    try {
      const res = await fetch("/api/community-poll", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questionId: question.id, optionId: opt.id }),
      });
      if (res.ok) {
        const d = (await res.json()) as { votes?: Record<string, number> };
        if (d.votes) setVotes(d.votes);
      }
      await fetch("/api/crowd-pulse", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: opt.crowdKind,
          message: `${question.category} Ground Truth: ${opt.label}`,
          town: intel?.town || intel?.city || "Nigeria",
          lga: intel?.lga || "",
          state: intel?.state || "Nigeria",
          lat: intel?.lat ?? 6.5244,
          lng: intel?.lng ?? 3.3792,
          deviceLat: intel?.lat,
          deviceLng: intel?.lng,
          reporterHandle: user.username || username || "@StreetScout",
        }),
      });
      const xpRes = await awardServerXp(`gt:${question.id}`, 25, {
        state: intel?.state,
        town: intel?.town || intel?.city,
      });
      if (xpRes.requiresAuth) {
        setAuthWarn(true);
        setAnsweredLabel("");
        return;
      }
      if (xpRes.user) {
        setUser(xpRes.user);
      }

      const todayKey = new Date().toISOString().slice(0, 10);
      const answeredIds: string[] = JSON.parse(localStorage.getItem(`np_gt_answered_${todayKey}`) || "[]");
      if (!answeredIds.includes(question.id)) {
        answeredIds.push(question.id);
        localStorage.setItem(`np_gt_answered_${todayKey}`, JSON.stringify(answeredIds));
      }
      onComplete(xpRes.awarded ?? 25, opt.label, xpRes.user?.xp);
    } catch {}
  };

  const handleNext = () => {
    const next = (currentIdx + 1) % totalQuestions;
    localStorage.setItem("np_gt_idx", String(next));
    loadQuestion(next);
  };

  if (!open || !question) {
    return (
      <button
        type="button"
        onClick={() => {
          const savedIdx = Number(localStorage.getItem("np_gt_idx") || "0") || 0;
          void loadQuestion(savedIdx);
        }}
        className="inline-flex items-center gap-1 rounded-lg border border-violet-500/40 bg-violet-500/20 px-2.5 py-1 font-mono text-[9px] font-bold text-violet-200 hover:bg-violet-500/35 transition"
      >
        <Gamepad2 className="h-3 w-3" />
        PLAY TRUTH GAME (+25 XP)
      </button>
    );
  }

  const totalVotes = Object.values(votes).reduce((a, b) => a + b, 0) || 1;

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-md">
      <div className="w-full max-w-md rounded-2xl border border-emerald-500/50 bg-slate-900 p-5 shadow-2xl">
        <div className="flex items-center justify-between font-mono text-[10px]">
          <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
            <Trophy className="h-4 w-4 text-amber-400" />
            DAILY GROUND-TRUTH MISSION
          </span>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-amber-500/20 px-2 py-0.5 font-bold text-amber-300">
              <Flame className="h-3 w-3" />
              +25 XP
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded p-0.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {chargingDetected && question.id === "power_source" && (
          <div className="mt-2.5 flex items-center gap-2 rounded-lg border border-amber-400/40 bg-amber-500/10 px-2.5 py-1.5 text-[10px] font-bold text-amber-200">
            <Zap className="h-3.5 w-3.5 shrink-0 text-amber-400" />
            Device plugged in &amp; charging — tell us if it&apos;s NEPA, Generator, or Solar!
          </div>
        )}

        <h3 className="mt-3 text-base font-bold text-white">{question.question}</h3>
        <p className="mt-1 font-mono text-[10px] text-cyan-300">
          Location: {intel?.town || intel?.city || "Nigeria"}, {intel?.state || "NG"} · Stored in SQLite Intelligence DB
        </p>

        <div className="mt-3 space-y-2">
          {question.options.map((opt) => {
            const pct = Math.round(((votes[opt.id] ?? 0) / totalVotes) * 100);
            const picked = answeredLabel === opt.label;
            return (
              <button
                key={opt.id}
                type="button"
                disabled={Boolean(answeredLabel)}
                onClick={() => handlePick(opt)}
                className={`relative w-full overflow-hidden rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                  picked
                    ? "border-emerald-400 bg-emerald-500/20 text-white"
                    : "border-slate-700 bg-slate-950/70 text-slate-200 hover:border-cyan-400/60"
                }`}
              >
                {answeredLabel && (
                  <span
                    className="absolute inset-y-0 left-0 bg-emerald-500/15 transition-all"
                    style={{ width: `${pct}%` }}
                  />
                )}
                <span className="relative flex items-center justify-between">
                  <span>{opt.label}</span>
                  {authWarn && (
            <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 font-mono text-[10px] text-amber-200">
              <span><Lock className="mr-1 inline h-3 w-3" />Sign in first to play &amp; save XP to your account!</span>
            </div>
          )}

          {answeredLabel ? (
                    <span className="font-mono text-[10px] text-emerald-300">{pct}%</span>
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400/70" />
                  )}
                </span>
              </button>
            );
          })}
        </div>

        {answeredLabel ? (
          <div className="mt-3 space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-950/35 p-3">
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-300">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              Confirmed &amp; Saved to Database! (+25 XP)
            </div>
            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={handleNext}
                className="rounded-lg bg-cyan-500/20 px-3 py-1.5 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/35"
              >
                NEXT QUESTION →
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg bg-emerald-500/25 px-3 py-1.5 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/40"
              >
                DONE ✓
              </button>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex items-center justify-between font-mono text-[10px] text-slate-400">
            <span>Question {currentIdx + 1} of {totalQuestions}</span>
            <button
              type="button"
              onClick={handleNext}
              className="text-cyan-300 hover:underline"
            >
              SKIP / DIFFERENT QUESTION →
            </button>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
