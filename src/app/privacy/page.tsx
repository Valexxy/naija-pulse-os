import Link from "next/link";
import { ArrowLeft, CheckCircle2, Lock, ShieldCheck } from "lucide-react";

export default function PrivacyAndGovernancePage() {
  return (
    <main className="bg-telemetry-grid min-h-screen px-4 py-6 text-slate-100">
      <div className="mx-auto max-w-4xl space-y-5">
        <header className="bento-card flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/15 text-emerald-300">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h1 className="font-sans text-base font-bold text-white">
                NDPA Privacy, Consent &amp; Civic Data Governance
              </h1>
              <p className="font-mono text-[10px] text-emerald-300">
                Built for Nigeria Data Protection Act (NDPA) Compliance &amp; Public-Interest Transparency
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Link
              href="/partners"
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/35 bg-cyan-500/15 px-3 py-1.5 font-mono text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
            >
              Grants &amp; Partners
            </Link>
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-xs font-bold text-slate-200 hover:bg-white/10"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Back to OS
            </Link>
          </div>
        </header>

        <section className="bento-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2 font-mono text-xs font-bold uppercase text-cyan-300">
            <Lock className="h-4 w-4" />
            <span>Core Data Protection Principles</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {[
              {
                title: "1. Local-First Storage",
                body: "Personal AI memories, Day Planner tasks, DVR recordings, and saved jobs are stored locally on the user's device (IndexedDB / localStorage) with persistent storage protection — never sold to third-party ad brokers.",
              },
              {
                title: "2. H3 / LGA Spatial Anonymization",
                body: "Civic telemetry exports (CSV for NGOs & Ministries) aggregate reports at the LGA or H3 cell level so individual citizens cannot be tracked or profiled.",
              },
              {
                title: "3. Explicit Opt-In Permissions",
                body: "GPS coordinates, Web Push notifications, and voice microphone access are strictly user-initiated and can be revoked anytime from browser or OS settings.",
              },
              {
                title: "4. Right to Erasure & Portability",
                body: "Signed-in users can delete individual AI Twin responses, clear history, remove personal memories, or export civic datasets in open CSV/JSON formats.",
              },
            ].map((item) => (
              <div key={item.title} className="rounded-xl border border-white/10 bg-slate-900/75 p-3.5 space-y-1.5">
                <div className="flex items-center gap-1.5 font-sans text-xs font-bold text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{item.title}</span>
                </div>
                <p className="font-sans text-xs leading-relaxed text-slate-300">{item.body}</p>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}
