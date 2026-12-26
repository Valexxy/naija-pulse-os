"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Download, Lock, Scale, ShieldAlert, ShieldCheck, Trash2, X } from "lucide-react";

export function PrivacyAndComplianceModal({
  open,
  initialTab = "privacy",
  onClose,
}: {
  open: boolean;
  initialTab?: "privacy" | "ncc" | "security" | "public";
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"privacy" | "ncc" | "security" | "public">(initialTab);
  const [wiped, setWiped] = useState(false);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [initialTab, open]);

  if (!open || typeof document === "undefined") return null;

  const exportLocalData = () => {
    const dump: Record<string, unknown> = {};
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("np")) {
        dump[k] = localStorage.getItem(k);
      }
    }
    const blob = new Blob([JSON.stringify(dump, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `naija-pulse-my-data-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const wipeLocalData = () => {
    const keys: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && k.startsWith("np")) keys.push(k);
    }
    keys.forEach((k) => localStorage.removeItem(k));
    setWiped(true);
  };

  return createPortal(
    <div
      className="fixed inset-0 z-[1200] flex items-center justify-center bg-black/85 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-cyan-500/40 bg-[#070b1a] p-5 space-y-4 shadow-2xl font-mono text-xs"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2 text-cyan-300 font-extrabold">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>LEGALITY, NDPA PRIVACY, NCC &amp; SECURITY CENTER</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-800 p-1.5 text-slate-300 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-wrap gap-1.5 text-[10px]">
          {[
            { id: "privacy", label: "🔐 NDPA Privacy & My Data" },
            { id: "ncc", label: "📡 NCC & Emergency Compliance" },
            { id: "security", label: "🛡️ Security & Attack Shield" },
            { id: "public", label: "🌍 Public Content & Attribution" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`rounded-lg px-2.5 py-1.5 font-bold transition ${
                tab === t.id
                  ? "bg-cyan-500 text-slate-950"
                  : "border border-slate-700 bg-slate-900 text-slate-300 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {tab === "privacy" && (
          <div className="space-y-3 text-[11px] text-slate-200 leading-relaxed">
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
              <strong className="text-emerald-300">Nigeria Data Protection Act (NDPA 2023) &amp; Global GDPR Alignment:</strong>{" "}
              Naija Pulse OS never exposes your raw GPS coordinates to other users — proximity uses H3 hexagonal zones and rotating hourly pseudonyms unless you sign in and opt in. You retain full right of access, portability (JSON export), and erasure.
            </div>
            <p className="text-slate-300">
              You have full control over your browser-stored Day Planner, device ID, and preferences:
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={exportLocalData}
                className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/50 bg-cyan-500/15 px-3 py-2 font-bold text-cyan-200 hover:bg-cyan-500/25"
              >
                <Download className="h-3.5 w-3.5" /> EXPORT MY LOCAL DATA (JSON)
              </button>
              <button
                type="button"
                onClick={wipeLocalData}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/50 bg-rose-500/15 px-3 py-2 font-bold text-rose-200 hover:bg-rose-500/25"
              >
                <Trash2 className="h-3.5 w-3.5" /> {wiped ? "LOCAL DATA WIPED ✓" : "WIPE MY DEVICE DATA"}
              </button>
            </div>
          </div>
        )}

        {tab === "ncc" && (
          <div className="space-y-2.5 text-[11px] text-slate-200 leading-relaxed">
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 flex items-start gap-2">
              <Scale className="h-4 w-4 text-amber-300 shrink-0 mt-0.5" />
              <div>
                <strong className="text-amber-300">NCC Telecom, Nigerian Copyright Act 2022 &amp; DMCA Compliance:</strong>{" "}
                National toll-free emergency code <strong>112</strong> (NCC) and <strong>122</strong> (FRSC) are prioritized at the top of the platform alongside verified state Police/Fire lines. All news &amp; job listings carry explicit publisher attribution and direct original links under fair-dealing / Berne / DMCA standards.
              </div>
            </div>
            <p className="text-slate-300">
              All Radio, TV &amp; Media streams come exclusively from verified public/licensed directories (Radio Browser, IPTV-org, Audius, Deezer previews, Internet Archive, TMDB official trailers) — zero pirated or unauthorized rebroadcasts.
            </p>
          </div>
        )}

        {tab === "security" && (
          <div className="space-y-2.5 text-[11px] text-slate-200 leading-relaxed">
            <div className="rounded-xl border border-fuchsia-500/30 bg-fuchsia-500/10 p-3 flex items-start gap-2">
              <Lock className="h-4 w-4 text-fuchsia-300 shrink-0 mt-0.5" />
              <div>
                <strong className="text-fuchsia-300">Active Open-Source Defense Stack:</strong>
                <ul className="mt-1 list-disc pl-4 space-y-1 text-slate-300">
                  <li><strong>isomorphic-dompurify</strong>: Strips XSS &amp; malicious HTML from all comments, drops, and articles.</li>
                  <li><strong>validator</strong>: Prevents SSRF, internal IP probing, and unsafe `javascript:` URIs.</li>
                  <li><strong>Edge Middleware Shield</strong>: Blocks SQLi/path-traversal signatures + enforces OWASP security headers (`nosniff`, `SAMEORIGIN`, `Permissions-Policy`).</li>
                  <li><strong>Anti-Scam &amp; Rate Limiter</strong>: Screens BVN/PIN/OTP phishing &amp; throttles automated flood attacks.</li>
                </ul>
              </div>
            </div>
          </div>
        )}

        {tab === "public" && (
          <div className="space-y-2.5 text-[11px] text-slate-200 leading-relaxed">
            <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/10 p-3 flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 text-cyan-300 shrink-0 mt-0.5" />
              <div>
                <strong className="text-cyan-300">Verified Sources, Job Safety &amp; Global Legal Standards:</strong>
                <p className="mt-1 text-slate-300">
                  Geospatial &amp; routing powered by <strong>OpenStreetMap</strong>, <strong>OSRM</strong>, <strong>Turf.js</strong>, and <strong>H3-js</strong>. News articles are verified via <strong>Mozilla Readability</strong> with explicit publisher attribution and original links. Remote &amp; Nigerian job boards (<strong>RemoteOK</strong>, <strong>Remotive</strong>, <strong>Arbeitnow</strong>, verified Nigerian portals) include direct apply links &amp; Scam-Shield checks — never pay any fee to apply for a job. Media streams use <strong>Audius</strong>, <strong>Deezer</strong>, <strong>Internet Archive</strong>, and <strong>HLS.js</strong> in compliance with Nigerian Cybercrimes Act 2015/2024, Nigerian Copyright Act 2022, NDPA 2023, and GDPR/DMCA.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
