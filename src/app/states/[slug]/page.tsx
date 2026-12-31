import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { findStateBySlug, NIGERIA_37_STATES, stateToSlug } from "@/lib/nigeria-states";
import { buildVisitorGuide, getZoneForState } from "@/lib/visitor-intel";

export function generateStaticParams() {
  return NIGERIA_37_STATES.map((s) => ({ slug: stateToSlug(s.name) }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const st = findStateBySlug(slug);
  if (!st) return { title: "State Not Found | Naija Pulse OS" };
  const zone = getZoneForState(st.name);
  const title = `${st.name} State (${st.capital}) — Village & Town Visitor Guide | Naija Pulse OS`;
  const description = `Complete ${st.name} State visitor guide (${zone}): rural market-day cycles, palace etiquette, POS & mobile network tips, ${st.capital} transit fares, DisCo power supply, and live telemetry.`;
  return {
    title,
    description,
    alternates: { canonical: `/states/${slug}` },
    openGraph: {
      title,
      description,
      url: `/states/${slug}`,
      type: "article",
      locale: "en_NG",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function StateDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const st = findStateBySlug(slug);
  if (!st) notFound();

  const guide = buildVisitorGuide(st.name, st.capital, st.capital);
  const sameZone = NIGERIA_37_STATES.filter(
    (other) => other.name !== st.name && getZoneForState(other.name) === guide.zone
  );
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://naija-pulse-os.onrender.com";

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Place",
    name: `${st.name} State, Nigeria`,
    description: `Village & town visitor survival guide, market cycles, and live telemetry for ${st.name} (${st.capital}).`,
    url: `${baseUrl}/states/${slug}`,
    geo: {
      "@type": "GeoCoordinates",
      latitude: st.lat,
      longitude: st.lng,
    },
    containedInPlace: {
      "@type": "Country",
      name: "Nigeria",
    },
  };

  const breadcrumbLd = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: baseUrl },
      { "@type": "ListItem", position: 2, name: "37 States", item: `${baseUrl}/states` },
      { "@type": "ListItem", position: 3, name: st.name, item: `${baseUrl}/states/${slug}` },
    ],
  };

  return (
    <div className="min-h-screen bg-[#020617] text-slate-100 px-4 py-8 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify([jsonLd, breadcrumbLd]) }}
      />
      <div className="mx-auto max-w-5xl space-y-6">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 font-mono text-xs text-slate-400">
          <Link href="/" className="hover:text-emerald-300 transition">Home</Link>
          <span>/</span>
          <Link href="/states" className="hover:text-emerald-300 transition">37 States</Link>
          <span>/</span>
          <span className="text-cyan-300 font-bold">{st.name}</span>
        </nav>

        <header className="bento-card rounded-3xl border border-emerald-500/35 bg-gradient-to-br from-slate-950/90 via-[#071a26]/90 to-emerald-950/25 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="rounded-full border border-emerald-400/35 bg-emerald-500/15 px-3 py-1 font-mono text-[11px] font-bold text-emerald-300">
              {guide.zone.toUpperCase()} · CAPITAL: {st.capital.toUpperCase()}
            </span>
            <Link
              href={`/?lat=${st.lat}&lng=${st.lng}`}
              className="rounded-xl border border-cyan-400/45 bg-cyan-500/20 px-4 py-2 font-mono text-xs font-bold text-cyan-100 hover:bg-cyan-500/30 transition"
            >
              Launch Live {st.name} Telemetry →
            </Link>
          </div>
          <h1 className="font-display text-2xl sm:text-4xl font-extrabold tracking-tight text-white">
            {st.name} State: Village &amp; Town Visitor Guide
          </h1>
          <p className="font-sans text-sm sm:text-base text-slate-300">
            Coordinates: {st.lat.toFixed(4)}°N, {st.lng.toFixed(4)}°E
            {st.towns?.length ? ` · Key Towns: ${st.towns.join(", ")}` : ""}
          </p>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <section className="bento-card rounded-3xl border border-emerald-500/25 bg-slate-950/80 p-5 space-y-3">
            <h2 className="font-display text-lg font-extrabold text-emerald-300">
              Village Visitor Essentials
            </h2>
            <ul className="space-y-2.5 font-sans text-xs sm:text-sm text-slate-200">
              <li><strong className="text-amber-300">Market Cycle:</strong> {guide.village.marketCycle}</li>
              <li><strong className="text-emerald-300">Palace &amp; Etiquette:</strong> {guide.village.palaceEtiquette}</li>
              <li><strong className="text-cyan-300">Network, POS &amp; Cash:</strong> {guide.village.telecomAndCash}</li>
              <li><strong className="text-fuchsia-300">Last-Mile Access:</strong> {guide.village.lastMileAccess}</li>
              <li><strong className="text-sky-300">Water &amp; PHC Clinic:</strong> {guide.village.waterAndHealth}</li>
            </ul>
          </section>

          <section className="bento-card rounded-3xl border border-cyan-500/25 bg-slate-950/80 p-5 space-y-3">
            <h2 className="font-display text-lg font-extrabold text-cyan-300">
              Town &amp; City Essentials ({st.capital})
            </h2>
            <ul className="space-y-2.5 font-sans text-xs sm:text-sm text-slate-200">
              <li><strong className="text-cyan-300">Transit &amp; Fares:</strong> {guide.town.transitAndFares}</li>
              <li><strong className="text-amber-300">Power &amp; Work Spots:</strong> {guide.town.powerAndWork}</li>
              <li><strong className="text-emerald-300">24/7 Health &amp; Banks:</strong> {guide.town.healthAndBanking}</li>
              <li><strong className="text-fuchsia-300">Food &amp; Lodging:</strong> {guide.town.foodAndLodging}</li>
              <li><strong className="text-rose-300">Traffic &amp; Advisories:</strong> {guide.town.advisoriesAndTraffic}</li>
            </ul>
          </section>
        </div>

        <section className="bento-card rounded-3xl border border-white/12 bg-slate-950/75 p-5 space-y-3">
          <h2 className="font-display text-base font-bold text-white">
            Explore Nearby {guide.zone} States
          </h2>
          <div className="flex flex-wrap gap-2">
            {sameZone.map((other) => (
              <Link
                key={other.name}
                href={`/states/${stateToSlug(other.name)}`}
                className="rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-xs text-slate-200 hover:border-cyan-400/50 hover:text-cyan-200 transition"
              >
                {other.name} ({other.capital})
              </Link>
            ))}
            <Link
              href="/states"
              className="rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3 py-1.5 font-mono text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 transition"
            >
              All 37 States →
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
