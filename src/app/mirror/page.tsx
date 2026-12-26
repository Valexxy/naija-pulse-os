"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, Check, Copy, Wifi } from "lucide-react";
import { joinMirrorOffer } from "@/lib/p2p-mirror";

function MirrorReceiverInner() {
  const searchParams = useSearchParams();
  const initialOffer = searchParams?.get("offer") || "";
  const [offerInput, setOfferInput] = useState(initialOffer);
  const [answerCode, setAnswerCode] = useState("");
  const [connState, setConnState] = useState("idle");
  const [copied, setCopied] = useState(false);
  const [err, setErr] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const cleanupRef = useRef<(() => void) | null>(null);

  const connectOffer = async (code: string) => {
    if (!code.trim()) return;
    setErr("");
    try {
      cleanupRef.current?.();
      const session = await joinMirrorOffer(
        code.trim(),
        (stream) => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            void videoRef.current.play().catch(() => {});
          }
        },
        (st) => setConnState(st)
      );
      cleanupRef.current = session.close;
      setAnswerCode(session.answerCode);
    } catch (e: unknown) {
      setErr(e instanceof Error ? e.message : "Invalid offer code.");
    }
  };

  useEffect(() => {
    if (initialOffer) {
      void connectOffer(initialOffer);
    }
    return () => {
      cleanupRef.current?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialOffer]);

  return (
    <main className="min-h-screen bg-[#050814] p-4 text-white">
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex items-center justify-between">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-1.5 font-mono text-xs text-slate-200 hover:bg-white/10"
          >
            <ArrowLeft className="h-3.5 w-3.5" /> Back to OS
          </Link>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/35 bg-cyan-500/15 px-3 py-1 font-mono text-[10px] font-bold text-cyan-200">
            <Wifi className="h-3.5 w-3.5" />
            {connState === "connected" ? "🟢 LIVE P2P CONNECTED" : `STATUS: ${connState.toUpperCase()}`}
          </span>
        </div>

        <div className="rounded-2xl border border-white/10 bg-slate-900/80 p-4 space-y-3">
          <h1 className="font-sans text-base font-bold text-white">
            Naija Pulse OS · Offline Hotspot Mirror Receiver
          </h1>
          <p className="font-sans text-xs text-slate-400">
            Receive Live TV, FM Radio, or Music directly over local Wi-Fi / Hotspot without internet data.
          </p>

          <video
            ref={videoRef}
            controls
            autoPlay
            playsInline
            className="aspect-video w-full rounded-xl border border-cyan-500/30 bg-black"
          />

          {err && (
            <p className="rounded-lg border border-rose-500/40 bg-rose-500/15 p-2 font-mono text-[11px] text-rose-200">
              {err}
            </p>
          )}

          {answerCode && (
            <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 space-y-2">
              <p className="font-mono text-[11px] font-bold text-emerald-200">
                1. Copy this Answer Code and send it back to the Host device:
              </p>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(answerCode).catch(() => {});
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 font-mono text-xs font-bold text-slate-950 hover:bg-emerald-300"
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                {copied ? "ANSWER COPIED!" : "COPY ANSWER CODE"}
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void connectOffer(offerInput);
            }}
            className="flex gap-2 pt-1"
          >
            <input
              type="text"
              value={offerInput}
              onChange={(e) => setOfferInput(e.target.value)}
              placeholder="Paste NP-OFFER:... code here"
              className="flex-1 rounded-xl border border-white/15 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-xl bg-cyan-400 px-4 py-2 font-mono text-xs font-bold text-slate-950 hover:bg-cyan-300"
            >
              CONNECT
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}

export default function MirrorPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#050814] p-6 text-white font-mono text-xs">Loading Mirror Receiver...</div>}>
      <MirrorReceiverInner />
    </Suspense>
  );
}
