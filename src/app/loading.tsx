export default function GlobalLoading() {
  return (
    <div className="np-loader-shell relative min-h-screen flex items-center justify-center overflow-hidden px-4">
      {/* Ambient Liquid Glows */}
      <div className="pointer-events-none absolute -top-24 -left-24 h-80 w-80 rounded-full bg-emerald-500/20 blur-3xl animate-pulse" />
      <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-cyan-500/20 blur-3xl animate-pulse" />

      <div className="bento-card np-loader-card relative z-10 w-full max-w-md rounded-3xl border border-white/15 bg-slate-950/85 p-6 backdrop-blur-2xl shadow-2xl space-y-5">
        {/* Orbital Spatial Core + Kinetic Waveform */}
        <div className="flex items-center gap-4">
          <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
            <span className="absolute inset-0 rounded-full border-2 border-emerald-400/30 border-t-emerald-400 animate-spin" />
            <span
              className="absolute inset-1.5 rounded-full border-2 border-cyan-400/25 border-b-fuchsia-400 animate-spin"
              style={{ animationDirection: "reverse", animationDuration: "1.4s" }}
            />
            <span className="h-3.5 w-3.5 rounded-full bg-gradient-to-tr from-emerald-400 via-cyan-300 to-fuchsia-400 shadow-[0_0_16px_rgba(16,185,129,0.9)] animate-pulse" />
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/15 px-2.5 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-ping" />
                NAIJA PULSE OS
              </span>

              {/* Pure CSS Gen-Z Audio Waveform Bars */}
              <div className="flex items-end gap-0.5 h-4">
                <span className="np-wave-bar w-1 rounded-full bg-gradient-to-t from-emerald-400 to-cyan-400" style={{ animationDelay: "0ms" }} />
                <span className="np-wave-bar w-1 rounded-full bg-gradient-to-t from-emerald-400 to-cyan-400" style={{ animationDelay: "150ms" }} />
                <span className="np-wave-bar w-1 rounded-full bg-gradient-to-t from-emerald-400 to-cyan-400" style={{ animationDelay: "300ms" }} />
                <span className="np-wave-bar w-1 rounded-full bg-gradient-to-t from-emerald-400 to-cyan-400" style={{ animationDelay: "450ms" }} />
              </div>
            </div>

            <h2 className="font-sans text-sm sm:text-base font-extrabold tracking-tight text-white">
              Locking Live Street &amp; State Vibe...
            </h2>
          </div>
        </div>

        {/* Sliding Liquid Neon Progress Beam */}
        <div className="space-y-2">
          <div className="relative h-2.5 w-full overflow-hidden rounded-full bg-white/10 p-0.5">
            <div className="np-beam-slide h-full w-1/2 rounded-full bg-gradient-to-r from-emerald-400 via-cyan-400 to-fuchsia-500 shadow-[0_0_14px_rgba(34,211,238,0.75)]" />
          </div>
          <div className="flex items-center justify-between font-mono text-[10px] font-semibold text-slate-400">
            <span>⚡ 37 States · 774 LGAs</span>
            <span className="text-cyan-300">Streaming Live</span>
          </div>
        </div>

        {/* Floating Gen-Z Bento Preview Pills */}
        <div className="grid grid-cols-3 gap-2 pt-1">
          <div className="np-float-pill ios-squircle flex h-11 items-center justify-center border border-white/10 bg-white/5 font-mono text-[10px] font-bold text-slate-200">
            📍 Local
          </div>
          <div
            className="np-float-pill ios-squircle flex h-11 items-center justify-center border border-white/10 bg-white/5 font-mono text-[10px] font-bold text-slate-200"
            style={{ animationDelay: "180ms" }}
          >
            🧠 AI Twin
          </div>
          <div
            className="np-float-pill ios-squircle flex h-11 items-center justify-center border border-white/10 bg-white/5 font-mono text-[10px] font-bold text-slate-200"
            style={{ animationDelay: "360ms" }}
          >
            🎵 Vibe
          </div>
        </div>
      </div>
    </div>
  );
}
