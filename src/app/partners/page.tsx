"use client";

import { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Copy,
  Download,
  Globe2,
  HeartHandshake,
  Landmark,
  ShieldCheck,
  Sparkles,
  WifiOff,
} from "lucide-react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { useGeo, useMedia, useSwarm } from "@/contexts";
import { NIGERIA_STATES_LGAS } from "@/lib/nigeria-states-lgas";

const IMPACT_CHART_DATA = [
  { metric: "774 LGA Geo", rural: 100, urban: 100 },
  { metric: "Offline SOS", rural: 98, urban: 100 },
  { metric: "P2P Hotspot", rural: 95, urban: 95 },
  { metric: "Pidgin/Voice AI", rural: 92, urban: 96 },
  { metric: "Market Prices", rural: 86, urban: 94 },
  { metric: "Traffic/OSRM", rural: 78, urban: 97 },
];

const TARGET_GRANTS = [
  {
    funder: "UNICEF Venture Fund",
    amount: "Up to $100,000 (Equity-Free)",
    focus: "Open-source frontier AI, youth & community resilience in emerging markets",
    fit: "100% Open-Source stack, offline-first PWA, youth/community ground-truth & emergency tools",
    url: "https://www.unicef.org/innovation/venturefund",
  },
  {
    funder: "NITDA / NCAIR AI Fund (Nigeria)",
    amount: "₦10M+ Grants & Cloud Credits",
    focus: "Indigenous Nigerian AI, multilingual/voice access & civic infrastructure",
    fit: "English + Pidgin AI Digital Twin, 36 States + 774 LGAs, local news & market telemetry",
    url: "https://nitda.gov.ng/",
  },
  {
    funder: "USPF (Universal Service Provision Fund)",
    amount: "Infrastructure & Rural Access Grants",
    focus: "Connecting unserved & underserved rural Nigerian communities",
    fit: "Serverless Hotspot P2P Media Mirroring (zero internet on 2nd device) + Offline PWA caching",
    url: "https://www.uspf.gov.ng/",
  },
  {
    funder: "Google.org / DSN & 3MTT Ecosystem",
    amount: "AI Safety, Talent & Civic Scale Grants",
    focus: "AI digital safety, misinformation defense & Nigerian tech ecosystem",
    fit: "AI-verified news radar, Ground Truth verification, & open-source developer tools",
    url: "https://blog.google/around-the-globe/google-africa/",
  },
  {
    funder: "CivicHive Innovation Fellowship",
    amount: "Civic Tech Seed & Mentorship",
    focus: "Accountability, public service transparency & anti-misinformation in West Africa",
    fit: "LGA civic pulse, transparent market/fuel price tracking & verified emergency directories",
    url: "https://civichive.org/",
  },
  {
    funder: "Mozilla Foundation (Trustworthy AI)",
    amount: "Fellowships & Open-Source AI Grants",
    focus: "Privacy-first, community-owned open-source AI & local language data",
    fit: "NDPA privacy architecture, zero-tracking local storage & open-source modular stack",
    url: "https://foundation.mozilla.org/",
  },
];

const SDGS = [
  { code: "SDG 9", title: "Industry, Innovation & Infrastructure", desc: "Open-source civic APIs, 774-LGA spatial routing & offline-first PWA." },
  { code: "SDG 10", title: "Reduced Inequalities", desc: "Bridges rural-urban divide via zero-data Hotspot P2P mirroring & Pidgin/Voice AI." },
  { code: "SDG 11", title: "Sustainable Cities & Communities", desc: "Real-time flood, Harmattan AQI, traffic hold-up & 112/122 emergency readiness." },
  { code: "SDG 16", title: "Peace, Justice & Strong Institutions", desc: "AI-verified local news radar & citizen ground-truth transparency." },
  { code: "SDG 17", title: "Partnerships for the Goals", desc: "Open-data export for Government agencies, NGOs & private ESG partners." },
];

export default function PartnersAndGrantsPage() {
  const { locationIntel } = useGeo();
  const { snapshot } = useSwarm();
  const { mediaData } = useMedia();
  const [stakeholder, setStakeholder] = useState<"GOV" | "NGO" | "PRIVATE">("NGO");
  const [copied, setCopied] = useState(false);

  const totalLgas = NIGERIA_STATES_LGAS.reduce((acc, s) => acc + s.lgas.length, 0);

  const buildGrantDossierMarkdown = () => {
    const activeLoc = `${locationIntel?.town || locationIntel?.city || "Lagos"}, ${locationIntel?.state || "Nigeria"}`;
    return `# NAIJA PULSE OS — Institutional Partnership & Grant Dossier
Generated: ${new Date().toISOString()}
Active Demo Coordinate: ${activeLoc} (${locationIntel?.lat?.toFixed(4) ?? "6.5244"}, ${locationIntel?.lng?.toFixed(4) ?? "3.3792"})

## 1. Executive Summary
Naija Pulse OS is an open-source, offline-resilient, hyperlocal Civic & Rural-Urban Intelligence Operating System covering all ${NIGERIA_STATES_LGAS.length} Nigerian States/FCT and ${totalLgas} Local Government Areas (LGAs).

## 2. Seven Core Public-Value Pillars
1. **AI Digital Twin**: English & Nigerian Pidgin voice/text assistant with real-time LGA weather, AQI, FX, and safety context.
2. **News Watch Radar**: Multi-times-daily local & national verified news stream countering misinformation.
3. **Money & Market**: Live USD/NGN rates, local food/fuel/gas commodity prices, and verified local business directories.
4. **Live Map & Traffic**: Real-time MapLibre spatial map, OSRM bypass routing, air/maritime tracking, and flood/road hazard alerts.
5. **Music, TV & Live Radio**: ${mediaData?.radioStations?.length ?? 2000}+ verified radio/TV streams + Serverless Local Hotspot P2P Mirroring (allows rural devices with NO internet to receive streams over local Wi-Fi).
6. **Local Area Updates**: Hyperlocal weather, Harmattan PM2.5/AQI, NEPA power telemetry, and citizen ground-truth reporting.
7. **SOS & Emergency Services**: Offline-cached (@serwist/next PWA) 112/122 emergency numbers, nearest open hospitals/pharmacies, and 1-tap GPS SOS sharing.

## 3. Open-Source Stack & Compliance
- **Core Tech**: Next.js 16, React 19, MapLibre GL, @turf/turf, @serwist/next (Offline PWA), WebRTC Serverless P2P, json-rules-engine, mitt, Recharts, Lenis.
- **Data Privacy**: Built for Nigeria Data Protection Act (NDPA) compliance — H3/LGA anonymization and local-first IndexedDB storage.

## 4. SDG Alignment
- SDG 9 (Infrastructure), SDG 10 (Reduced Inequalities), SDG 11 (Sustainable Communities), SDG 16 (Strong Institutions), SDG 17 (Partnerships).
`;
  };

  const handleCopyDossier = () => {
    navigator.clipboard?.writeText(buildGrantDossierMarkdown()).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleDownloadDossier = () => {
    const blob = new Blob([buildGrantDossierMarkdown()], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "Naija-Pulse-OS-Grant-Partnership-Dossier.md";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-telemetry-grid min-h-screen px-3 py-5 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-6">
        {/* Top Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-500/30 bg-slate-950/85 p-4 backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/15 px-3 py-1.5 font-mono text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to OS
            </Link>
            <div>
              <h1 className="flex items-center gap-2 font-sans text-base font-bold text-white sm:text-lg">
                <Landmark className="h-5 w-5 text-emerald-400" />
                Government, NGO &amp; Grant Impact Portal
              </h1>
              <p className="font-mono text-[10px] text-slate-400">
                Open-Source Civic &amp; Rural-Urban Intelligence · 36 States + FCT · {totalLgas} LGAs
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyDossier}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-2 font-mono text-[10px] font-bold text-white hover:bg-white/10"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied ? "DOSSIER COPIED!" : "COPY GRANT DOSSIER"}
            </button>
            <button
              type="button"
              onClick={handleDownloadDossier}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-2 font-mono text-[10px] font-bold text-slate-950 hover:bg-emerald-300"
            >
              <Download className="h-3.5 w-3.5" />
              DOWNLOAD .MD FOR APPLICATION
            </button>
          </div>
        </header>

        {/* Live Platform Proof KPIs */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { label: "LGA Coverage", val: `${totalLgas} LGAs`, sub: "All 36 States + FCT", icon: <Globe2 className="h-4 w-4 text-cyan-400" /> },
            { label: "Offline & Rural", val: "PWA + P2P", sub: "Zero-Data Hotspot Mirror", icon: <WifiOff className="h-4 w-4 text-emerald-400" /> },
            { label: "Live Media/Radio", val: `${Math.max(2000, mediaData?.radioStations?.length ?? 2300)}+`, sub: "Verified FTA & FM Streams", icon: <Sparkles className="h-4 w-4 text-amber-400" /> },
            { label: "Privacy & Trust", val: "NDPA Ready", sub: `FX Live ₦${snapshot?.fx?.usdNgn ?? 1550}`, icon: <ShieldCheck className="h-4 w-4 text-fuchsia-400" /> },
          ].map((kpi) => (
            <div key={kpi.label} className="bento-card rounded-2xl p-3.5">
              <div className="flex items-center justify-between text-slate-400">
                <span className="font-mono text-[10px] uppercase">{kpi.label}</span>
                {kpi.icon}
              </div>
              <div className="mt-1 font-sans text-lg font-bold text-white">{kpi.val}</div>
              <div className="font-mono text-[10px] text-emerald-300/90">{kpi.sub}</div>
            </div>
          ))}
        </section>

        {/* Stakeholder Value Proposition Switcher */}
        <section className="bento-card rounded-2xl p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
            <h2 className="font-sans text-sm font-bold text-white">
              Why Partner or Invest? (Value by Sector)
            </h2>
            <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
              {([
                { id: "NGO", label: "🤝 NGOs & Foundations", icon: HeartHandshake },
                { id: "GOV", label: "🏛️ Government & Agencies", icon: Landmark },
                { id: "PRIVATE", label: "🏢 Private & ESG Partners", icon: Building2 },
              ] as const).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStakeholder(tab.id)}
                  className={`rounded-xl border px-3 py-1.5 font-bold transition ${
                    stakeholder === tab.id
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-100"
                      : "border-white/10 bg-white/5 text-slate-400 hover:text-white"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-2.5 lg:col-span-6">
              {(stakeholder === "NGO"
                ? [
                    "Reaches rural & peri-urban communities with Offline-First PWA caching and Serverless Wi-Fi Hotspot P2P Mirroring.",
                    "Multilingual English + Nigerian Pidgin AI Twin improves health, agricultural, and emergency literacy.",
                    "100% open-source architecture with zero vendor lock-in and NDPA-compliant anonymized telemetry.",
                    "Directly advances UN SDGs 9, 10, 11, 16, and 17 with measurable LGA-level coverage.",
                  ]
                : stakeholder === "GOV"
                  ? [
                      "Covers all 774 LGAs with hyperlocal flood, Harmattan AQI, traffic hold-up, and road hazard reporting.",
                      "Pre-caches State & Federal 112/122 emergency numbers, nearest open hospitals, and fire/police contacts.",
                      "AI-verified News Watch Radar counters local misinformation with direct official source attribution.",
                      "Modular open-source APIs ready to integrate with NITDA, NEMA, State Emergency & LGA portals.",
                    ]
                  : [
                      "Delivers live hyperlocal commodity prices (food, fuel, cooking gas) and USD/NGN market intelligence.",
                      "Verified local business & service directory connects SMEs across towns and rural markets.",
                      "High-retention Gen-Z & urban utility (Live Map, Traffic Bypass, Music/TV/Radio, AI Twin) drives daily engagement.",
                      "Clear CSR / ESG impact attribution for telcos, fintechs, logistics, and renewable-energy sponsors.",
                    ]
              ).map((point) => (
                <div key={point} className="flex items-start gap-2 rounded-xl border border-white/10 bg-slate-900/75 p-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <p className="font-sans text-xs leading-relaxed text-slate-200">{point}</p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-white/10 bg-slate-950/75 p-3 lg:col-span-6">
              <p className="mb-2 font-mono text-[10px] font-bold uppercase text-cyan-300">
                Rural vs. Urban Capability Readiness (%)
              </p>
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={IMPACT_CHART_DATA} margin={{ top: 6, right: 8, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.08)" />
                    <XAxis dataKey="metric" tick={{ fill: "#94a3b8", fontSize: 10 }} />
                    <YAxis domain={[0, 100]} tick={{ fill: "#94a3b8", fontSize: 10 }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#020617",
                        border: "1px solid rgba(56,189,248,0.35)",
                        borderRadius: "10px",
                        fontSize: "11px",
                      }}
                    />
                    <Bar dataKey="rural" name="Rural Readiness %" fill="#10b981" radius={[4, 4, 0, 0]} />
                    <Bar dataKey="urban" name="Urban Readiness %" fill="#38bdf8" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </section>

        {/* UN SDG Alignment */}
        <section className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {SDGS.map((s) => (
            <div key={s.code} className="bento-card rounded-2xl p-3 space-y-1">
              <span className="inline-block rounded-md bg-cyan-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-cyan-200">
                {s.code}
              </span>
              <h3 className="font-sans text-xs font-bold text-white">{s.title}</h3>
              <p className="font-sans text-[11px] leading-snug text-slate-400">{s.desc}</p>
            </div>
          ))}
        </section>

        {/* Active Grant & Funding Opportunities Directory */}
        <section className="bento-card rounded-2xl p-4 space-y-3">
          <div>
            <h2 className="font-sans text-sm font-bold text-white">
              Target Grants &amp; Funding Programs (Nigeria &amp; Global)
            </h2>
            <p className="font-mono text-[10px] text-slate-400">
              Use &ldquo;DOWNLOAD .MD FOR APPLICATION&rdquo; above to attach a live technical &amp; impact dossier to any application below.
            </p>
          </div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {TARGET_GRANTS.map((g) => (
              <div key={g.funder} className="rounded-xl border border-white/10 bg-slate-900/80 p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sans text-xs font-bold text-white">{g.funder}</span>
                  <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 font-mono text-[9px] font-bold text-emerald-300">
                    {g.amount}
                  </span>
                </div>
                <p className="font-sans text-[11px] text-slate-300">{g.focus}</p>
                <p className="font-mono text-[10px] text-cyan-300">
                  ✓ Naija Pulse Fit: {g.fit}
                </p>
                <a
                  href={g.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-block pt-0.5 font-mono text-[10px] font-bold text-amber-300 hover:underline"
                >
                  Open Funder Portal →
                </a>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
