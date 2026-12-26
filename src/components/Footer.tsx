"use client";

import { useState } from "react";
import { motion } from "motion/react";
import {
  ArrowSquareOut,
  ArrowUp,
  Brain,
  Check,
  Compass,
  Copy,
  GlobeHemisphereWest,
  MusicNotes,
  Newspaper,
  ShieldCheck,
  ShoppingBag,
  Sparkle,
  WhatsappLogo,
} from "@phosphor-icons/react";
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
      className="bento-card magic-border-beam mx-auto mt-8 max-w-7xl rounded-2xl p-5 sm:p-6 shadow-2xl"
    >
      <div className="grid grid-cols-1 gap-6 md:grid-cols-12 md:items-center">
        {/* Brand & Credit */}
        <div className="space-y-2.5 md:col-span-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-fuchsia-400 px-3 py-1 font-sans text-[11px] font-bold text-slate-950 shadow-md">
              <Sparkle weight="fill" className="h-3.5 w-3.5" /> Engineered by Valexxy
            </span>
            <span className="rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 font-mono text-[10px] font-semibold text-emerald-300">
              2026 Spatial OS
            </span>
          </div>
          <h4 className="font-sans text-base font-bold tracking-tight text-white">
            Naija Pulse OS — Live Nigerian Intelligence &amp; Telemetry
          </h4>
          <p className="font-sans text-xs text-zinc-400 leading-relaxed">
            Real-time local &amp; global intel, live road hold-up routing, Explorers &amp; Ground Truth drops,
            coordinate TV/Radio with Offline DVR, music, cinema, and 24/7 XP arena.
          </p>
        </div>

        {/* Quick Navigation */}
        <div className="md:col-span-3 space-y-2 font-sans text-xs">
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
            Quick Navigation
          </div>
          <div className="grid grid-cols-2 gap-2 text-zinc-300">
            <a href="#sec-local" className="inline-flex items-center gap-1.5 hover:text-cyan-300 transition">
              <Compass weight="duotone" className="h-3.5 w-3.5 text-emerald-400" /> Live Map
            </a>
            <a href="#sec-news" className="inline-flex items-center gap-1.5 hover:text-cyan-300 transition">
              <Newspaper weight="duotone" className="h-3.5 w-3.5 text-cyan-400" /> News Radar
            </a>
            <a href="#sec-market-places" className="inline-flex items-center gap-1.5 hover:text-cyan-300 transition">
              <ShoppingBag weight="duotone" className="h-3.5 w-3.5 text-amber-400" /> Market &amp; Biz
            </a>
            <a href="#sec-wisdom" className="inline-flex items-center gap-1.5 hover:text-cyan-300 transition">
              <Brain weight="duotone" className="h-3.5 w-3.5 text-violet-400" /> Wisdom &amp; Gist
            </a>
            <a href="#sec-media" className="inline-flex items-center gap-1.5 hover:text-cyan-300 transition">
              <MusicNotes weight="duotone" className="h-3.5 w-3.5 text-pink-400" /> Media &amp; TV
            </a>
            <a href="#sec-swarm" className="inline-flex items-center gap-1.5 hover:text-cyan-300 transition">
              <GlobeHemisphereWest weight="duotone" className="h-3.5 w-3.5 text-sky-400" /> Swarm Mesh
            </a>
          </div>
        </div>

        {/* Direct WhatsApp Contact */}
        <div className="md:col-span-4 rounded-2xl border border-emerald-500/30 bg-white/5 p-4 space-y-2.5">
          <div className="flex items-center justify-between font-sans text-xs font-semibold text-emerald-300">
            <span className="inline-flex items-center gap-1.5">
              <WhatsappLogo weight="duotone" className="h-4 w-4" /> Connect with Valexxy
            </span>
            <span className="font-mono text-[10px] text-zinc-400">Direct Line</span>
          </div>
          <div className="font-mono text-sm font-bold text-white">{waDisplay}</div>
          <div className="flex flex-wrap gap-2 font-sans text-xs font-semibold">
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 px-3 py-2 text-slate-950 hover:opacity-95 transition"
            >
              <WhatsappLogo weight="bold" className="h-4 w-4" />
              Chat on WhatsApp
              <ArrowSquareOut weight="bold" className="h-3.5 w-3.5" />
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
              className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-3 py-2 text-zinc-200 hover:border-cyan-400/50 transition"
              title="Copy WhatsApp number"
            >
              {copied ? <Check weight="bold" className="h-3.5 w-3.5 text-emerald-400" /> : <Copy weight="duotone" className="h-3.5 w-3.5" />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      </div>

      {/* Bottom Open-Source Stack, Legal & Back to Top */}
      <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 font-sans text-[11px] text-zinc-400">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck weight="duotone" className="h-4 w-4 text-emerald-400" />
            © {new Date().getFullYear()} Naija Pulse OS · Designed by{" "}
            <strong className="text-cyan-300">valexxy</strong>
          </span>
          <span className="hidden sm:inline text-zinc-700">·</span>
          <span className="text-zinc-500">
            Next.js · MapLibre GL · Media Chrome · Floating UI · Motion · Phosphor · HLS.js
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 font-sans text-[11px] font-medium">
          <button
            type="button"
            onClick={() => setLegalOpen("privacy")}
            className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1 text-emerald-300 hover:bg-emerald-500/20 transition"
          >
            NDPA &amp; GDPR
          </button>
          <button
            type="button"
            onClick={() => setLegalOpen("ncc")}
            className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-amber-300 hover:bg-amber-500/20 transition"
          >
            NCC &amp; DMCA
          </button>
          <button
            type="button"
            onClick={() => setLegalOpen("security")}
            className="rounded-xl border border-fuchsia-500/25 bg-fuchsia-500/10 px-2.5 py-1 text-fuchsia-300 hover:bg-fuchsia-500/20 transition"
          >
            Security Shield
          </button>
          <button
            type="button"
            onClick={() => setLegalOpen("public")}
            className="rounded-xl border border-cyan-500/25 bg-cyan-500/10 px-2.5 py-1 text-cyan-300 hover:bg-cyan-500/20 transition"
          >
            Verified Sources
          </button>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-white/5 px-2.5 py-1 font-semibold text-cyan-300 hover:bg-white/10 transition"
          >
            <ArrowUp weight="bold" className="h-3.5 w-3.5" /> Top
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
