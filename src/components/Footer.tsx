"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import {
  ArrowUp,
  Check,
  Compass,
  Copy,
  MusicNotes,
  Newspaper,
  ShieldCheck,
  ShieldWarning,
  Sparkle,
  TrendUp,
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
      initial={{ opacity: 0, y: 8 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      className="bento-card mx-auto mt-4 mb-[max(4.5rem,calc(4.5rem+env(safe-area-inset-bottom)))] max-w-7xl rounded-2xl border border-emerald-400/25 bg-gradient-to-br from-[#07101f]/95 via-[#0a1b2a]/95 to-[#062920]/90 px-3.5 py-3.5 sm:px-5 shadow-[0_16px_48px_-12px_rgba(0,0,0,0.78)]"
    >
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {/* Compact Brand + Core 7 & Portal Links */}
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex items-center gap-2">
            <img
              src="/icon.svg"
              alt="Naija Pulse OS"
              className="h-6 w-6 rounded-lg shadow-[0_0_14px_rgba(16,185,129,0.45)]"
            />
            <span className="font-sans text-xs font-extrabold tracking-tight text-white">Naija Pulse OS</span>
            <span className="rounded-full border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[9px] font-semibold text-emerald-300">
              by Valexxy
            </span>
          </div>

          <nav aria-label="Footer Navigation" className="flex flex-wrap items-center gap-1.5 font-mono text-[10px] text-zinc-300">
            {([
              { id: "#sec-pa", deck: "PA", label: "Ask AI", Icon: Sparkle, color: "text-emerald-400" },
              { id: "#sec-news", deck: "NEWS", label: "News", Icon: Newspaper, color: "text-cyan-400" },
              { id: "#sec-market", deck: "MARKET", label: "Market", Icon: TrendUp, color: "text-emerald-300" },
              { id: "#sec-media", deck: "MEDIA", label: "Media", Icon: MusicNotes, color: "text-pink-400" },
              { id: "#sec-local", deck: "LOCAL", label: "Local", Icon: Compass, color: "text-sky-400" },
              { id: "#sec-sos", deck: "SOS", label: "SOS", Icon: ShieldWarning, color: "text-rose-400" },
            ] as const).map((item) => {
              const Icon = item.Icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    window.dispatchEvent(
                      new CustomEvent("np:switch-pillar", {
                        detail: { deck: item.deck, selector: item.id },
                      })
                    );
                  }}
                  className="inline-flex items-center gap-1 rounded-full border border-white/10 bg-white/5 px-2.5 py-1 hover:border-cyan-400/40 hover:bg-white/10 transition"
                >
                  <Icon weight="duotone" className={`h-3 w-3 ${item.color}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
            <Link href="/states" className="rounded-full border border-cyan-400/25 bg-cyan-500/10 px-2.5 py-1 text-cyan-300 hover:bg-cyan-500/20 transition">37 States</Link>
            <Link href="/partners" className="rounded-full border border-emerald-400/25 bg-emerald-500/10 px-2.5 py-1 text-emerald-300 hover:bg-emerald-500/20 transition">Grants</Link>
            <Link href="/labs" className="rounded-full border border-fuchsia-400/25 bg-fuchsia-500/10 px-2.5 py-1 text-fuchsia-300 hover:bg-fuchsia-500/20 transition">Labs</Link>
          </nav>
        </div>

        {/* Compact Direct Contact Pill */}
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <span className="text-zinc-400">{waDisplay}</span>
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-2.5 py-1 font-sans text-[11px] font-semibold text-slate-950 hover:bg-emerald-400 transition"
          >
            <WhatsappLogo weight="bold" className="h-3.5 w-3.5" />
            WhatsApp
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
            className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-zinc-200 hover:border-cyan-400/50 transition"
            title="Copy WhatsApp number"
          >
            {copied ? <Check weight="bold" className="h-3 w-3 text-emerald-400" /> : <Copy weight="duotone" className="h-3 w-3" />}
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </div>

      {/* Slim Compliance & Copyright Row */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-emerald-400/15 pt-2.5 font-mono text-[10px] text-slate-300">
        <span className="inline-flex items-center gap-1.5" suppressHydrationWarning>
          <ShieldCheck weight="duotone" className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
          <span>© {new Date().getFullYear()} Naija Pulse OS</span>
        </span>

        <div className="flex flex-wrap items-center gap-1.5">
          <Link href="/terms" className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-slate-200 hover:bg-white/10">
            Terms
          </Link>
          <Link href="/privacy" className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-emerald-200 hover:bg-white/10">
            Privacy
          </Link>
          <button type="button" onClick={() => setLegalOpen("privacy")} className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-emerald-300 hover:bg-white/10">
            NDPA &amp; GDPR
          </button>
          <button type="button" onClick={() => setLegalOpen("ncc")} className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-amber-300 hover:bg-white/10">
            NCC &amp; DMCA
          </button>
          <button type="button" onClick={() => setLegalOpen("security")} className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-fuchsia-300 hover:bg-white/10">
            Security
          </button>
          <button type="button" onClick={() => setLegalOpen("public")} className="rounded-md border border-white/10 bg-white/5 px-2 py-0.5 text-cyan-300 hover:bg-white/10">
            Sources
          </button>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="inline-flex items-center gap-1 rounded-md border border-white/15 bg-white/5 px-2 py-0.5 text-cyan-200 hover:bg-white/10"
          >
            <ArrowUp weight="bold" className="h-3 w-3" /> Top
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
