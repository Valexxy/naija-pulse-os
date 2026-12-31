import type { Metadata } from "next";
import Link from "next/link";
import { NIGERIA_37_STATES, stateToSlug } from "@/lib/nigeria-states";
import { getZoneForState, type GeoZone } from "@/lib/visitor-intel";

const ZONES: GeoZone[] = [
  "South-East",
  "South-West",
  "South-South",
  "North-Central",
  "North-West",
  "North-East",
];

export const metadata: Metadata = {
  title: "All 37 Nigerian States & FCT — Village, Town & City Encyclopedia | Naija Pulse OS",
  description:
    "Explore verified village market-day cycles, palace etiquette, town transit fares, DisCo power info, and live coordinate telemetry across all 36 Nigerian States and FCT Abuja.",
  alternates: { canonical: "/states" },
  openGraph: {
    title: "All 37 Nigerian States & FCT — Naija Pulse OS Encyclopedia",
    description:
      "Complete village & town visitor guides, live local news, and coordinate intelligence for all 37 Nigerian states.",
    url: "/states",
    type: "website",
  },
};

export default function StatesDirectoryPage() {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://naija-pulse-os.onrender.com";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Nigeria 37 States & FCT Encyclopedia",
    url: `${baseUrl}/states`,
    description:
      "Directory of all 36 Nigerian states and FCT Abuja with village market cycles, town transit, power, and live telemetry.",
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: baseUrl },
        { "@type": "ListItem", position: 2, name: "37 States", item: `${baseUrl}/states` },
      ],
    },
  };

  return (
    <div className="min-h-screen bg-[#020617] text-slate-100 px-4 py-8 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="bento-card rounded-3xl border border-emerald-500/30 bg-slate-950/85 p-6 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-bold text-emerald-300">
              36 STATES + FCT ABUJA · 774 LGAs
            </span>
            <Link
              href="/"
              className="rounded-xl border border-cyan-400/35 bg-cyan-500/15 px-3.5 py-1.5 font-mono text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 transition"
            >
              ← Live Mission Control
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            Nigeria 37-State Village &amp; Town Encyclopedia
          </h1>
          <p className="max-w-3xl font-sans text-sm sm:text-base text-slate-300">
            Open-source visitor survival guides for every state in Nigeria — covering rural market-day cycles,
            palace protocols, network &amp; POS coverage, urban transit fares, DisCo power supply, and live telemetry.
          </p>
        </header>

        <div className="space-y-8">
          {ZONES.map((zone) => {
            const states = NIGERIA_37_STATES.filter((s) => getZoneForState(s.name) === zone);
            return (
              <section key={zone} className="space-y-3">
                <div className="flex items-center justify-between border-b border-white/10 pb-2">
                  <h2 className="font-display text-lg sm:text-xl font-bold text-emerald-300">
                    {zone} Zone
                  </h2>
                  <span className="font-mono text-xs text-slate-400">{states.length} States</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {states.map((st) => {
                    const slug = stateToSlug(st.name);
                    return (
                      <Link
                        key={st.name}
                        href={`/states/${slug}`}
                        className="bento-card group rounded-2xl border border-white/12 bg-slate-950/75 p-4 hover:border-cyan-400/45 transition space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="font-display text-base font-extrabold text-white group-hover:text-cyan-200 transition">
                            {st.name}
                          </h3>
                          <span className="rounded-lg border border-emerald-400/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                            {st.capital}
                          </span>
                        </div>
                        <p className="font-mono text-[11px] text-slate-400">
                          {st.lat.toFixed(2)}°N, {st.lng.toFixed(2)}°E
                          {st.towns?.length ? ` · ${st.towns.slice(0, 3).join(", ")}` : ""}
                        </p>
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}
        </div>
      </div>
    </div>
  );
}
