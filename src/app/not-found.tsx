import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#020617] text-slate-100 flex items-center justify-center p-6">
      <div className="max-w-md w-full rounded-3xl border border-emerald-500/30 bg-slate-900/85 p-6 text-center space-y-4 shadow-2xl backdrop-blur-xl">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-500/15 border border-emerald-400/30">
          <img src="/icon.svg" alt="Naija Pulse OS" className="h-12 w-12 rounded-xl" />
        </div>
        <div className="font-mono text-xs font-bold uppercase tracking-widest text-emerald-300">
          404 · Route Not Found
        </div>
        <h1 className="font-sans text-2xl font-extrabold text-white">
          This coordinate is off the radar
        </h1>
        <p className="font-sans text-xs leading-relaxed text-slate-300">
          The page you requested does not exist or has moved. Jump back to live Nigerian coordinate intel or open the Offline Vault.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
          <Link
            href="/"
            className="rounded-xl bg-emerald-400 px-4 py-2 font-mono text-xs font-bold text-slate-950 hover:bg-emerald-300 transition"
          >
            Back to Live OS
          </Link>
          <Link
            href="/offline"
            className="rounded-xl border border-white/15 bg-white/5 px-4 py-2 font-mono text-xs font-bold text-slate-200 hover:bg-white/10 transition"
          >
            Offline Vault
          </Link>
        </div>
      </div>
    </div>
  );
}
