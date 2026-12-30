"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function GlobalAppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("App ErrorBoundary caught:", error?.message || error);
    fetch("/api/telemetry", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        type: "error",
        name: "GlobalAppError",
        detail: error?.message || "Unknown client error",
      }),
    }).catch(() => {});
  }, [error]);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-2xl border border-rose-500/35 bg-slate-900/90 p-6 space-y-4 shadow-2xl">
        <div className="font-mono text-xs font-bold uppercase tracking-wider text-rose-300">
          Naija Pulse OS · Recovery Mode
        </div>
        <h2 className="font-sans text-lg font-bold text-white">
          Something interrupted this view
        </h2>
        <p className="font-sans text-xs leading-relaxed text-slate-300">
          {error?.message || "A temporary network or rendering error occurred. Your saved local data is safe."}
        </p>
        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-xl bg-emerald-400 px-4 py-2 font-mono text-xs font-bold text-slate-950 hover:bg-emerald-300 transition"
          >
            Try Again
          </button>
          <Link
            href="/offline"
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 font-mono text-xs font-bold text-slate-200 hover:bg-white/10 transition"
          >
            Open Offline Vault
          </Link>
        </div>
      </div>
    </div>
  );
}
