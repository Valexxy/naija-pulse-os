"use client";

import { useState } from "react";
import { motion } from "motion/react";
import { ArrowUp, Check, Copy, ExternalLink, MessageCircle, ShieldCheck, Sparkles } from "lucide-react";
import { PrivacyAndComplianceModal } from "./PrivacyAndComplianceModal";

export function Footer() {
  const [copied, setCopied] = useState(false);
  const [legalOpen, setLegalOpen] = useState<"privacy" | "ncc" | "security" | "public" | null>(null);
  const waNumber = "+2347061114753";
  const waDisplay = "+234 706 111 4753";
  const waHref =
    "https://wa.me/2347061114753?text=" +
    encodeURIComponent("Hi Valexxy! Reaching out from Naija Pulse OS 🇳🇬⚡");

  return (
    <motion.footer
      initial={{ opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="mx-auto mt-8 max-w-7xl rounded-2xl border border-cyan-500/30 bg-gradient-to-br from-slate-950 via-[#080d22] to-fuchsia-950/25 p-5 shadow-2xl"
    >
      <div className="grid grid-cols-1 gap-5 md:grid-cols-12 md:items-center">
        {/* Brand & Credit */}
        <div className="space-y-2 md:col-span-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-fuchsia-500 via-amber-400 to-cyan-400 px-3 py-1 font-mono text-[10px] font-extrabold text-slate-950 shadow-lg">
              <Sparkles className="h-3 w-3" /> DESIGNED BY VALEXXY
            </span>
            <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
              DEC 2026 EDITION
            </span>
          </div>
          <h4 className="font-mono text-sm font-extrabold tracking-wide text-white">
            NAIJA PULSE OS · Live Nigerian Gen-Z Intelligence &amp; Telemetry
          </h4>
          <p className="text-[11px] text-slate-400 leading-relaxed">
            Real-time local &amp; global intel, live road hold-up routing, Explorers &amp; Ground Truth drops,
            coordinate TV/Radio, music, cinema, and 24/7 XP arena.
          </p>
        </div>

        {/* Quick Links */}
        <div className="md:col-span-3 space-y-1.5 font-mono text-[10px]">
          <div className="text-[9px] font-bold uppercase tracking-widest text-cyan-300">
            QUICK NAVIGATION
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-slate-300">
            <a href="#sec-local" className="hover:text-cyan-300 transition">📍 Live Map</a>
            <a href="#sec-news" className="hover:text-cyan-300 transition">📰 News Radar</a>
            <a href="#sec-market-places" className="hover:text-cyan-300 transition">🛒 Market &amp; Biz</a>
            <a href="#sec-wisdom" className="hover:text-cyan-300 transition">🧠 Wisdom &amp; Gist</a>
            <a href="#sec-media" className="hover:text-cyan-300 transition">🎵 Media &amp; TV</a>
            <a href="#sec-swarm" className="hover:text-cyan-300 transition">🛰️ Swarm Mesh</a>
          </div>
        </div>

        {/* Direct WhatsApp Contact */}
        <div className="md:col-span-4 rounded-xl border border-emerald-500/35 bg-slate-900/80 p-3.5 space-y-2">
          <div className="flex items-center justify-between font-mono text-[9px] font-bold uppercase text-emerald-300">
            <span className="inline-flex items-center gap-1">
              <MessageCircle className="h-3.5 w-3.5" /> CONNECT WITH VALEXXY
            </span>
            <span className="text-slate-400">DIRECT LINE</span>
          </div>
          <div className="font-mono text-xs font-extrabold text-white">{waDisplay}</div>
          <div className="flex flex-wrap gap-2 font-mono text-[10px] font-bold">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-3 py-2 text-slate-950 hover:opacity-95 transition"
            >
              <MessageCircle className="h-3.5 w-3.5" />
              CHAT ON WHATSAPP
              <ExternalLink className="h-3 w-3" />
            </a>
            <button
              type="button"
              onClick={() => {
                if (typeof navigator !== "undefined" && navigator.clipboard) {
                  void navigator.clipboard.writeText(waNumber);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }
              }}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-950 px-2.5 py-2 text-slate-200 hover:border-cyan-400/50"
              title="Copy WhatsApp number"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              {copied ? "COPIED" : "COPY"}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Open-Source Stack & Back to Top */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 font-mono text-[9px] text-slate-500">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1 text-slate-400">
            <ShieldCheck className="h-3 w-3 text-emerald-400" />
            © {new Date().getFullYear()} Naija Pulse OS · Designed &amp; Engineered by{" "}
            <strong className="text-cyan-300">valexxy</strong>
          </span>
          <span className="hidden sm:inline text-slate-700">|</span>
          <span className="text-slate-500">
            Open-Source Stack: Next.js · MapLibre GL · Turf.js · OSRM · Motion · Sonner · HLS.js · Web Push
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setLegalOpen("privacy")}
            className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-emerald-300 hover:bg-emerald-500/20"
          >
            🔐 NDPA Privacy &amp; Data
          </button>
          <button
            type="button"
            onClick={() => setLegalOpen("ncc")}
            className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-2 py-1 text-amber-300 hover:bg-amber-500/20"
          >
            📡 NCC Compliance
          </button>
          <button
            type="button"
            onClick={() => setLegalOpen("security")}
            className="rounded-lg border border-fuchsia-500/30 bg-fuchsia-500/10 px-2 py-1 text-fuchsia-300 hover:bg-fuchsia-500/20"
          >
            🛡️ Security Shield
          </button>
          <button
            type="button"
            onClick={() => setLegalOpen("public")}
            className="rounded-lg border border-cyan-500/30 bg-cyan-500/10 px-2 py-1 text-cyan-300 hover:bg-cyan-500/20"
          >
            🌍 Public Content
          </button>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1 font-bold text-cyan-300 hover:border-cyan-400/50"
          >
            <ArrowUp className="h-3 w-3" /> TOP
          </button>
        </div>
      </div>

      <PrivacyAndComplianceModal
        open={legalOpen !== null}
        initialTab={legalOpen ?? "privacy"}
        onClose={() => setLegalOpen(null)}
      />
    </motion.footer>
  );
}
