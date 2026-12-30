import Link from "next/link";

export const metadata = {
  title: "Terms & Conditions · Naija Pulse OS",
  description: "Terms of service, acceptable use, and public telemetry disclaimers for Naija Pulse OS.",
};

export default function TermsPage() {
  return (
    <main className="min-h-screen bg-[#020617] text-slate-200 px-4 py-10">
      <div className="mx-auto max-w-3xl rounded-3xl border border-white/10 bg-slate-900/80 p-6 sm:p-8 space-y-5 shadow-2xl">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div>
            <p className="font-mono text-[10px] font-bold uppercase tracking-widest text-emerald-300">
              Naija Pulse OS · Legal &amp; Compliance
            </p>
            <h1 className="mt-1 font-sans text-2xl font-extrabold text-white">
              Terms &amp; Conditions
            </h1>
          </div>
          <Link
            href="/"
            className="rounded-xl border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 font-mono text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 transition"
          >
            ← Back to OS
          </Link>
        </div>

        <section className="space-y-2 text-sm leading-relaxed text-slate-300">
          <h2 className="font-sans text-base font-bold text-white">1. Telemetry &amp; Informational Use</h2>
          <p>
            Naija Pulse OS aggregates live weather, air quality, FX rates, emergency numbers, and public news feeds for informational purposes. Always verify critical medical, financial, or emergency decisions directly with official Nigerian agencies (112 / 122).
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-300">
          <h2 className="font-sans text-base font-bold text-white">2. User Contributions &amp; Acceptable Use</h2>
          <p>
            Ground Truth reports, market prices, and comments must reflect accurate local observations. Automated spam, abusive submissions, or attempts to probe/proxy private network endpoints are blocked and rate-limited.
          </p>
        </section>

        <section className="space-y-2 text-sm leading-relaxed text-slate-300">
          <h2 className="font-sans text-base font-bold text-white">3. Account &amp; Data Control</h2>
          <p>
            You may sign out or permanently delete your account and synced XP data at any time from the Account modal. See our{" "}
            <Link href="/privacy" className="text-emerald-300 underline hover:text-emerald-200">
              Privacy Policy
            </Link>{" "}
            for NDPA &amp; GDPR details.
          </p>
        </section>
      </div>
    </main>
  );
}
