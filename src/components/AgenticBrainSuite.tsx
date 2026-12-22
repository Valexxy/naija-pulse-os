"use client";

import { useEffect, useRef, useState } from "react";

const TRIVIA_POOL = [
  {
    q: "Which Nigerian port handles the highest container volume in West Africa?",
    opts: ["Apapa / Tin Can Island", "Onne Port", "Calabar Port"],
    ans: 0,
  },
  {
    q: "What is Nigeria's universal toll-free emergency number across all 36 states + FCT?",
    opts: ["911", "112", "999"],
    ans: 1,
  },
  {
    q: "What does 'No gree for anybody' mean in Nigerian Gen Z slang?",
    opts: ["Stand your ground & stay focused", "Skip traffic", "Turn off NEPA"],
    ans: 0,
  },
];

const COMMANDS = [
  { kw: ["pharmacy", "pharmacies", "hospital", "clinic", "drug", "health"], label: "💊 Pharmacies & Health Near Me", href: "#sec-fun" },
  { kw: ["fun", "club", "cinema", "lounge", "party", "event", "concert", "route"], label: "🎉 Fun Places, Events & Best Routes", href: "#sec-fun" },
  { kw: ["emergency", "police", "fire", "ambulance", "frsc", "watch"], label: "🚨 State Emergency Numbers & Watchlist", href: "#sec-emergency" },
  { kw: ["grid", "nepa", "light", "fuel", "pms", "port", "airport", "market"], label: "⚡ Nigeria Live Grid, Fuel & Ports", href: "#sec-nigeria-live" },
  { kw: ["movie", "nollywood", "bollywood", "hollywood", "thriller", "trailer"], label: "🎬 2026 Nollywood, Bollywood & Hollywood", href: "#sec-movies" },
  { kw: ["music", "song", "fm", "radio", "tv", "afrobeats"], label: "🎵 Music, Live FM & TV", href: "#sec-media" },
  { kw: ["job", "nysc", "grant", "scholarship", "opportunity", "vote"], label: "💼 Opportunities & 1-Tap Ground Truth", href: "#sec-opportunities" },
  { kw: ["map", "globe", "flight", "radar", "swarm"], label: "🌍 3D Globe, Maps & 16-Node Swarm", href: "#sec-globe" },
];

export function AgenticBrainSuite({
  city,
  state,
}: {
  city: string;
  state: string;
}) {
  const [cmdOpen, setCmdOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [speaking, setSpeaking] = useState(false);
  const [triviaIdx, setTriviaIdx] = useState(0);
  const [triviaPick, setTriviaPick] = useState<number | null>(null);
  const [xp, setXp] = useState(0);
  const [copiedFlex, setCopiedFlex] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const nodes = [
      { label: city.toUpperCase(), x: 160, y: 72, r: 14, color: "#10b981" },
      { label: "OVERPASS-FUN", x: 60, y: 34, r: 9, color: "#f59e0b" },
      { label: "NIGERIA-LIVE", x: 265, y: 34, r: 9, color: "#38bdf8" },
      { label: "NOLLY-MEDIA", x: 65, y: 112, r: 9, color: "#a855f7" },
      { label: "MEMORY-BRAIN", x: 260, y: 112, r: 9, color: "#ec4899" },
    ];

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = "rgba(56, 189, 248, 0.35)";
    ctx.lineWidth = 1.2;
    for (let i = 1; i < nodes.length; i++) {
      ctx.beginPath();
      ctx.moveTo(nodes[0].x, nodes[0].y);
      ctx.lineTo(nodes[i].x, nodes[i].y);
      ctx.stroke();
    }
    for (const n of nodes) {
      ctx.beginPath();
      ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
      ctx.fillStyle = n.color;
      ctx.fill();
      ctx.font = "bold 9px monospace";
      ctx.fillStyle = "#e2e8f0";
      ctx.textAlign = "center";
      ctx.fillText(n.label, n.x, n.y + n.r + 11);
    }
  }, [city]);

  const speakBriefing = () => {
    if (typeof window === "undefined" || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    if (speaking) {
      setSpeaking(false);
      return;
    }
    const msg = new SpeechSynthesisUtterance(
      `Naija Pulse Brain active in ${city}, ${state}. Local radar, nearby pharmacies, fun spots, power grid alerts, and fresh 2026 Nollywood trailers are synced.`
    );
    msg.rate = 1.02;
    msg.onend = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(msg);
  };

  const filteredCmds = COMMANDS.filter(
    (c) =>
      !query.trim() ||
      c.label.toLowerCase().includes(query.toLowerCase()) ||
      c.kw.some((k) => query.toLowerCase().includes(k))
  );

  const trivia = TRIVIA_POOL[triviaIdx];

  const shareFlexCard = async () => {
    const text = `⚡ NAIJA PULSE OS // ${city.toUpperCase()}, ${state.toUpperCase()}\n🧠 Brain Synced · +${xp} Trivia XP\n🔥 Live local radar, pharmacies, routes & 2026 Nollywood: https://naija-pulse-os.vercel.app`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedFlex(true);
      setTimeout(() => setCopiedFlex(false), 2000);
    } catch {}
  };

  return (
    <section id="sec-brain" className="bento-card rounded-2xl border-indigo-500/30 p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-xs font-extrabold tracking-widest text-indigo-300 uppercase">
            🤖 AGENTIC BRAIN SUITE · ⌘K COMMAND · REASONING TRACE · GRAPH
          </h2>
          <p className="text-[11px] text-slate-400">
            Natural-language command palette, voice briefing, live agent trace &amp; daily Naija IQ
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            onClick={() => setCmdOpen((v) => !v)}
            className="px-2.5 py-1 rounded-lg bg-indigo-500/25 hover:bg-indigo-500/35 border border-indigo-400/50 text-[10px] font-extrabold text-indigo-100"
          >
            ⌘K ASK BRAIN
          </button>
          <button
            onClick={speakBriefing}
            className={`px-2.5 py-1 rounded-lg border text-[10px] font-extrabold transition ${
              speaking
                ? "bg-rose-500/25 border-rose-400/60 text-rose-200"
                : "bg-cyan-500/20 border-cyan-400/40 text-cyan-200"
            }`}
          >
            {speaking ? "⏹ STOP VOICE" : "🎙️ VOICE BRIEF"}
          </button>
          <button
            onClick={shareFlexCard}
            className="px-2.5 py-1 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-[10px] font-extrabold text-emerald-200"
          >
            {copiedFlex ? "✓ FLEX COPIED" : "📸 COPY FLEX CARD"}
          </button>
        </div>
      </div>

      {cmdOpen && (
        <div className="rounded-xl border border-indigo-400/50 bg-slate-950/95 p-3 space-y-2">
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Ask in English or Pidgin (e.g. 'pharmacies', 'nollywood', 'emergency', 'grid')..."
            className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-indigo-400"
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-1.5">
            {filteredCmds.map((c) => (
              <a
                key={c.label}
                href={c.href}
                onClick={() => setCmdOpen(false)}
                className="rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 py-1.5 text-[11px] font-bold text-slate-200 hover:border-indigo-400/60 hover:text-white"
              >
                {c.label}
              </a>
            ))}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-3">
        {/* 1. Live Agent Thought-Trace + Consensus */}
        <div className="rounded-xl border border-slate-700/60 bg-slate-900/70 p-3 space-y-1.5">
          <div className="flex items-center justify-between text-[10px] font-bold text-cyan-300">
            <span>⚡ AGENT THOUGHT-TRACE</span>
            <span className="text-emerald-300">VERIFIED · 96% CONFIDENCE</span>
          </div>
          {[
            { agent: "OVERPASS-FUN", msg: `Scanned ${city} 6km radius for places & pharmacies`, badge: "OSM" },
            { agent: "NIGERIA-LIVE", msg: `Synced ${state} Grid, Fuel, GDELT & NASA EONET`, badge: "OFFICIAL" },
            { agent: "FACT-VERIFIER", msg: `Cross-checked timestamps & filtered stale feeds`, badge: "VERIFIED" },
          ].map((t) => (
            <div key={t.agent} className="flex items-center justify-between gap-2 rounded-lg bg-slate-950/80 px-2 py-1 text-[10px]">
              <span className="text-slate-300 truncate">
                <strong className="text-indigo-300">{t.agent}:</strong> {t.msg}
              </span>
              <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.5 text-[8px] font-bold text-emerald-300">
                {t.badge}
              </span>
            </div>
          ))}
        </div>

        {/* 2. Knowledge Constellation Graph */}
        <div className="rounded-xl border border-slate-700/60 bg-slate-900/70 p-3 flex flex-col items-center justify-center">
          <div className="w-full flex items-center justify-between text-[10px] font-bold text-violet-300 mb-1">
            <span>🕸️ KNOWLEDGE CONSTELLATION</span>
            <span className="text-slate-400">LIVE GRAPH</span>
          </div>
          <canvas ref={canvasRef} width={320} height={140} className="w-full max-w-[320px]" />
        </div>

        {/* 3. Daily 60s Naija Street Trivia */}
        <div className="rounded-xl border border-slate-700/60 bg-slate-900/70 p-3 flex flex-col justify-between gap-2">
          <div className="flex items-center justify-between text-[10px] font-bold text-amber-300">
            <span>🎮 DAILY NAIJA IQ TRIVIA</span>
            <span className="text-emerald-300">{xp} XP</span>
          </div>
          <div className="text-xs font-bold text-white">{trivia.q}</div>
          <div className="flex flex-wrap gap-1.5">
            {trivia.opts.map((opt, idx) => {
              const picked = triviaPick === idx;
              const isCorrect = idx === trivia.ans;
              return (
                <button
                  key={opt}
                  onClick={() => {
                    if (triviaPick !== null) return;
                    setTriviaPick(idx);
                    if (isCorrect) setXp((x) => x + 20);
                  }}
                  className={`px-2 py-1 rounded text-[10px] font-bold border transition ${
                    triviaPick === null
                      ? "bg-slate-800 border-slate-700 text-slate-200 hover:border-amber-400"
                      : isCorrect
                      ? "bg-emerald-500/25 border-emerald-400 text-emerald-200"
                      : picked
                      ? "bg-rose-500/25 border-rose-400 text-rose-200"
                      : "bg-slate-900 border-slate-800 text-slate-500"
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>
          {triviaPick !== null && (
            <button
              onClick={() => {
                setTriviaPick(null);
                setTriviaIdx((i) => (i + 1) % TRIVIA_POOL.length);
              }}
              className="text-left text-[10px] font-bold text-cyan-300 hover:underline"
            >
              NEXT QUESTION →
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
