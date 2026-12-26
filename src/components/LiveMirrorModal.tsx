"use client";

import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { Check, Copy, Radio, Share2, Tv, Wifi, X } from "lucide-react";
import { toast } from "sonner";
import { createMirrorHost, joinMirrorOffer } from "@/lib/p2p-mirror";

interface LiveMirrorModalProps {
  open: boolean;
  onClose: () => void;
  mediaRef: React.RefObject<HTMLMediaElement | null>;
  mediaTitle: string;
  mediaKind: "tv" | "radio" | "music";
}

export function LiveMirrorModal({
  open,
  onClose,
  mediaRef,
  mediaTitle,
  mediaKind,
}: LiveMirrorModalProps) {
  const [tab, setTab] = useState<"HOST" | "JOIN">("HOST");
  const [offerCode, setOfferCode] = useState("");
  const [answerInput, setAnswerInput] = useState("");
  const [connState, setConnState] = useState<string>("idle");
  const [copied, setCopied] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const hostRef = useRef<Awaited<ReturnType<typeof createMirrorHost>> | null>(null);

  // Join tab states
  const [joinOfferInput, setJoinOfferInput] = useState("");
  const [joinAnswerCode, setJoinAnswerCode] = useState("");
  const joinVideoRef = useRef<HTMLVideoElement | null>(null);
  const joinCleanupRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (!open) {
      hostRef.current?.close();
      hostRef.current = null;
      joinCleanupRef.current?.();
      joinCleanupRef.current = null;
      setOfferCode("");
      setAnswerInput("");
      setConnState("idle");
      setErrorMsg("");
      return;
    }

    if (tab !== "HOST") return;
    const el = mediaRef.current;
    if (!el) {
      setErrorMsg("Start playing a TV channel, radio station, or song first.");
      return;
    }

    let cancelled = false;
    setConnState("preparing");
    setErrorMsg("");
    void createMirrorHost(el, (st) => setConnState(st))
      .then((session) => {
        if (cancelled) {
          session.close();
          return;
        }
        hostRef.current = session;
        setOfferCode(session.offerCode);
        setConnState("ready");
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setErrorMsg(err instanceof Error ? err.message : "Could not capture stream.");
          setConnState("error");
        }
      });

    return () => {
      cancelled = true;
    };
  }, [open, tab, mediaRef]);

  const receiverUrl =
    typeof window !== "undefined" && offerCode
      ? `${window.location.origin}/mirror?offer=${encodeURIComponent(offerCode)}`
      : "";

  const handleCopy = (val: string, label: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopied(true);
    toast.success(`${label} copied! Send via Bluetooth, WhatsApp, or Hotspot.`);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleConnectReceiver = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hostRef.current || !answerInput.trim()) return;
    setErrorMsg("");
    try {
      const ok = await hostRef.current.acceptAnswer(answerInput.trim());
      if (!ok) {
        setErrorMsg("Invalid Answer Code from receiving device.");
      } else {
        toast.success("Device paired! Mirroring live over local Wi-Fi/Hotspot.");
      }
    } catch {
      setErrorMsg("Failed to pair receiving device.");
    }
  };

  const handleJoinStream = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!joinOfferInput.trim()) return;
    setErrorMsg("");
    try {
      joinCleanupRef.current?.();
      const session = await joinMirrorOffer(
        joinOfferInput.trim(),
        (stream) => {
          if (joinVideoRef.current) {
            joinVideoRef.current.srcObject = stream;
            void joinVideoRef.current.play().catch(() => {});
          }
        },
        (st) => setConnState(st)
      );
      joinCleanupRef.current = session.close;
      setJoinAnswerCode(session.answerCode);
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : "Invalid Offer Code.");
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={(isOpen) => !isOpen && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-black/75 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-[95] max-h-[90vh] w-[94vw] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-cyan-500/40 bg-[#080d1a] p-4 shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-xl border border-cyan-400/40 bg-cyan-500/15 text-cyan-300">
                <Wifi className="h-4 w-4" />
              </div>
              <div>
                <Dialog.Title className="font-sans text-sm font-bold text-white">
                  Local Hotspot Live Mirror ({mediaKind.toUpperCase()})
                </Dialog.Title>
                <p className="font-mono text-[10px] text-cyan-300 truncate max-w-[260px]">
                  {mediaTitle || "Share live stream to a device without internet"}
                </p>
              </div>
            </div>
            <Dialog.Close asChild>
              <button
                type="button"
                className="rounded-lg border border-white/10 bg-white/5 p-1.5 text-slate-300 hover:text-white"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </Dialog.Close>
          </div>

          <div className="mt-3 flex gap-1.5 rounded-xl border border-white/10 bg-slate-950 p-1 font-mono text-[10px]">
            <button
              type="button"
              onClick={() => setTab("HOST")}
              className={`flex-1 rounded-lg py-1.5 font-bold transition ${
                tab === "HOST" ? "bg-cyan-500/25 text-cyan-100" : "text-slate-400 hover:text-white"
              }`}
            >
              📡 SHARE THIS STREAM
            </button>
            <button
              type="button"
              onClick={() => setTab("JOIN")}
              className={`flex-1 rounded-lg py-1.5 font-bold transition ${
                tab === "JOIN" ? "bg-emerald-500/25 text-emerald-100" : "text-slate-400 hover:text-white"
              }`}
            >
              📺 RECEIVE STREAM
            </button>
          </div>

          {errorMsg && (
            <p className="mt-3 rounded-xl border border-rose-500/40 bg-rose-500/15 p-2.5 font-mono text-[10px] text-rose-200">
              {errorMsg}
            </p>
          )}

          {tab === "HOST" ? (
            <div className="mt-3 space-y-3">
              <div className="rounded-xl border border-white/10 bg-slate-900/75 p-2.5 font-sans text-[11px] text-slate-300 space-y-1">
                <p className="font-bold text-cyan-200">How to mirror without internet on the 2nd device:</p>
                <p>1. Connect the 2nd device to your Phone Hotspot or local Wi-Fi.</p>
                <p>2. Copy the **Mirror Link** or **Offer Code** below and send via Bluetooth / Nearby Share.</p>
                <p>3. Paste the 2nd device&apos;s **Answer Code** below to start live P2P streaming.</p>
              </div>

              <div className="flex items-center justify-between font-mono text-[10px]">
                <span className="text-slate-400">P2P Status:</span>
                <span className={`font-bold uppercase ${connState === "connected" ? "text-emerald-300" : "text-amber-300"}`}>
                  {connState === "connected" ? "🟢 LIVE MIRRORING" : connState}
                </span>
              </div>

              {offerCode && (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopy(receiverUrl, "Mirror Link")}
                      className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-cyan-400 px-3 py-2 font-mono text-[10px] font-bold text-slate-950 hover:bg-cyan-300"
                    >
                      {copied ? <Check className="h-3.5 w-3.5" /> : <Share2 className="h-3.5 w-3.5" />}
                      COPY RECEIVER LINK
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCopy(offerCode, "Offer Code")}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 font-mono text-[10px] font-bold text-white hover:bg-white/10"
                    >
                      <Copy className="h-3.5 w-3.5" />
                      OFFER CODE
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleConnectReceiver} className="space-y-2 border-t border-white/10 pt-2.5">
                <label className="block font-mono text-[10px] font-bold text-slate-300">
                  Paste Answer Code from 2nd Device:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={answerInput}
                    onChange={(e) => setAnswerInput(e.target.value)}
                    placeholder="NP-ANSWER:..."
                    className="flex-1 rounded-xl border border-white/15 bg-slate-950 px-3 py-2 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={!offerCode || !answerInput.trim()}
                    className="rounded-xl bg-emerald-400 px-3.5 py-2 font-mono text-[10px] font-bold text-slate-950 hover:bg-emerald-300 disabled:opacity-50"
                  >
                    PAIR
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <form onSubmit={handleJoinStream} className="space-y-2">
                <label className="block font-mono text-[10px] font-bold text-slate-300">
                  Paste Offer Code from Host Device:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={joinOfferInput}
                    onChange={(e) => setJoinOfferInput(e.target.value)}
                    placeholder="NP-OFFER:..."
                    className="flex-1 rounded-xl border border-white/15 bg-slate-950 px-3 py-2 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="rounded-xl bg-emerald-400 px-3.5 py-2 font-mono text-[10px] font-bold text-slate-950 hover:bg-emerald-300"
                  >
                    JOIN
                  </button>
                </div>
              </form>

              {joinAnswerCode && (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-2.5 space-y-1.5">
                  <p className="font-mono text-[10px] font-bold text-emerald-200">
                    Send this Answer Code back to Host:
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopy(joinAnswerCode, "Answer Code")}
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-400 px-3 py-1.5 font-mono text-[10px] font-bold text-slate-950"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    COPY ANSWER CODE
                  </button>
                </div>
              )}

              <video
                ref={joinVideoRef}
                controls
                autoPlay
                playsInline
                className="aspect-video w-full rounded-xl border border-white/10 bg-black"
              />
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
