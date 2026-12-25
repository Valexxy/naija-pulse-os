"use client";

import { useEffect, useState } from "react";
import confetti from "canvas-confetti";
import { CalendarHeart, Flame, Heart, RefreshCw, Sparkles, Stars, Wand2 } from "lucide-react";
import { useGeo } from "@/contexts";
import type { ReaderTarget } from "./InAppReaderModal";

interface TownGistItem {
  id: string;
  title: string;
  source: string;
  url: string;
  tag: "EVENT" | "GIST" | "FASHION" | "CAMPUS";
  pubDate: string;
}

const FIT_OCCASIONS = [
  {
    id: "owambe",
    label: "💃 Owambe / Wedding",
    outfit: "Corseted lace/aso-ebi midi or satin slip with statementgele/fascinator & block heels.",
    beauty: "Dewy bronze blush, waterproof setting spray (heat-proof!), and glossy nude lip.",
    caption: "Soft life on full display — came for the jollof, stayed for the photos ✨🥂",
  },
  {
    id: "brunch",
    label: "🥂 Brunch / Date Night",
    outfit: "Structured crop blazer + wide-leg linen trousers or sleek bodycon midi + mini bag.",
    beauty: "Vanilla-oud perfume layer, lip oil + winged liner, and sunlit highlighter.",
    caption: "Serving main character energy in town today 💅🏽✨",
  },
  {
    id: "techbabe",
    label: "💻 Tech / Campus Babe",
    outfit: "Oversized graphic tee or ribbed tank + baggy cargos + crisp sneakers & tote.",
    beauty: "SPF 50 + hydrating mist (beats Harmattan dryness!) + tinted lip balm.",
    caption: "Pretty, paid & shipping code on 4G hotspot 🚀💖",
  },
  {
    id: "softlife",
    label: "🛁 Soft-Life Self-Care",
    outfit: "Matching ribbed lounge set, claw clip, gold hoops & cozy slides.",
    beauty: "Shea + hyaluronic moisture lock, rosewater mist, and chilled cucumber eye mask.",
    caption: "Unbothered, moisturized, and minding my peace 🌸🕯️",
  },
];

const AURA_CARDS = [
  {
    color: "Rose Quartz Glow",
    badge: "💖 MAGNETIC AURA",
    vibe: "Good news, surprise alerts & soft compliments are drawn to you today.",
    luckyTime: "16:30 WAT",
    affirmation: "Everything I touch turns into ease, beauty, and abundance.",
  },
  {
    color: "Emerald Luxe",
    badge: "💸 ABUNDANCE ENERGY",
    vibe: "Money moves, client replies, and smart opportunities align in your favor.",
    luckyTime: "14:00 WAT",
    affirmation: "My ideas are valuable and my bag is secured.",
  },
  {
    color: "Sunset Amethyst",
    badge: "✨ MAIN CHARACTER",
    vibe: "High creativity, clean aesthetic, and zero tolerance for stress or bad vibes.",
    luckyTime: "19:15 WAT",
    affirmation: "I protect my peace and glow effortlessly everywhere I enter.",
  },
];

export function TownGistAndGlowHub({ onOpenReader }: { onOpenReader?: (t: ReaderTarget) => void }) {
  const { locationIntel } = useGeo();
  const town = locationIntel?.town || locationIntel?.city || "Atani";
  const state = (locationIntel?.state || "Anambra").replace(/\s+state$/i, "").trim();
  const tempC = locationIntel?.weather?.temperatureC ?? 31;

  const [tab, setTab] = useState<"GISTS" | "GLOW" | "AURA">("GISTS");
  const [gists, setGists] = useState<TownGistItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [reactions, setReactions] = useState<Record<string, Record<string, number>>>({});
  const [selectedFit, setSelectedFit] = useState(FIT_OCCASIONS[0]);
  const [aiFitTip, setAiFitTip] = useState<string>("");
  const [aiFitBusy, setAiFitBusy] = useState(false);
  const [auraIdx, setAuraIdx] = useState(0);
  const [crushName1, setCrushName1] = useState("");
  const [crushName2, setCrushName2] = useState("");
  const [vibeScore, setVibeScore] = useState<{ pct: number; note: string } | null>(null);

  const fetchGists = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/town-gists?town=${encodeURIComponent(town)}&state=${encodeURIComponent(state)}`);
      if (res.ok) {
        const d = (await res.json()) as { ok?: boolean; items?: TownGistItem[] };
        if (d.ok && Array.isArray(d.items)) setGists(d.items);
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    void fetchGists();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [town, state]);

  const react = (id: string, emoji: string) => {
    setReactions((prev) => ({
      ...prev,
      [id]: {
        ...(prev[id] || {}),
        [emoji]: ((prev[id] || {})[emoji] || 0) + 1,
      },
    }));
  };

  const askAiStylist = async (occasionLabel: string) => {
    setAiFitBusy(true);
    setAiFitTip("");
    try {
      const res = await fetch("/api/pa-stream", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          input: `Give a fun, stylish 2-line Nigerian Gen-Z outfit + skincare/perfume tip for "${occasionLabel}" in ${town}, ${state} (${tempC}°C). No markdown asterisks.`,
          city: town,
          state,
          tempC,
        }),
      });
      if (res.ok && res.body) {
        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buf = "";
        let txt = "";
        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += decoder.decode(value, { stream: true });
          const lines = buf.split("\n");
          buf = lines.pop() ?? "";
          for (const line of lines) {
            try {
              const obj = JSON.parse(line) as { t?: string };
              if (obj.t) {
                txt += obj.t;
                setAiFitTip(txt.replace(/\*\*/g, ""));
              }
            } catch {}
          }
        }
      }
    } catch {}
    setAiFitBusy(false);
  };

  const runVibeMatch = (e: React.FormEvent) => {
    e.preventDefault();
    const a = crushName1.trim();
    const b = crushName2.trim();
    if (!a || !b) return;
    let hash = 0;
    for (const ch of `${a.toLowerCase()}+${b.toLowerCase()}`) {
      hash = (hash * 31 + ch.charCodeAt(0)) % 101;
    }
    const pct = Math.max(58, hash);
    const note =
      pct >= 90
        ? "💍 Soulmate & soft-life energy — 100% power couple!"
        : pct >= 75
          ? "🔥 High chemistry — brunch & matching outfits loading!"
          : "✨ Cute vibe — keep the gist flowing!";
    setVibeScore({ pct, note });
    try {
      confetti({ particleCount: 35, spread: 60, origin: { y: 0.7 } });
    } catch {}
  };

  const aura = AURA_CARDS[auraIdx % AURA_CARDS.length];

  return (
    <section
      id="sec-gists"
      className="bento-card min-w-0 rounded-2xl border-pink-400/35 bg-gradient-to-br from-slate-950 via-fuchsia-950/20 to-rose-950/20 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-2 w-2 shrink-0 animate-ping rounded-full bg-pink-400" />
          <h3 className="truncate font-mono text-xs font-extrabold uppercase tracking-wider text-pink-300">
            HOTTEST GISTS, EVENTS &amp; GLOW-UP LOUNGE · {town.toUpperCase()}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
          <button
            type="button"
            onClick={() => setTab("GISTS")}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-bold transition ${
              tab === "GISTS" ? "bg-pink-500/25 text-pink-200 ring-1 ring-pink-400/50" : "bg-white/5 text-slate-300 hover:text-white"
            }`}
          >
            <Flame className="h-3 w-3" /> HOT GISTS &amp; EVENTS
          </button>
          <button
            type="button"
            onClick={() => setTab("GLOW")}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-bold transition ${
              tab === "GLOW" ? "bg-fuchsia-500/25 text-fuchsia-200 ring-1 ring-fuchsia-400/50" : "bg-white/5 text-slate-300 hover:text-white"
            }`}
          >
            <Sparkles className="h-3 w-3" /> FIT CHECK &amp; GLOW
          </button>
          <button
            type="button"
            onClick={() => setTab("AURA")}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1 font-bold transition ${
              tab === "AURA" ? "bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/50" : "bg-white/5 text-slate-300 hover:text-white"
            }`}
          >
            <Stars className="h-3 w-3" /> AURA &amp; VIBE MATCH
          </button>
        </div>
      </div>

      {tab === "GISTS" && (
        <div className="space-y-2.5">
          <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
            <span>
              <CalendarHeart className="mr-1 inline h-3.5 w-3.5 text-pink-400" />
              Live concerts, pop-ups, fashion &amp; trending town tea around {town}, {state}
            </span>
            <button
              type="button"
              onClick={() => void fetchGists()}
              className="inline-flex items-center gap-1 rounded-lg border border-pink-400/35 bg-pink-500/10 px-2 py-0.5 text-[9px] font-bold text-pink-200 hover:bg-pink-500/25"
            >
              <RefreshCw className={`h-3 w-3 ${loading ? "animate-spin" : ""}`} /> REFRESH
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {gists.length === 0 ? (
              <div className="col-span-full rounded-xl border border-white/10 bg-slate-950/70 p-4 text-center font-mono text-xs text-slate-400">
                {loading ? `Scanning hottest events & tea in ${town}...` : `No fresh local events found right now — tap REFRESH!`}
              </div>
            ) : (
              gists.slice(0, 6).map((g) => {
                const r = reactions[g.id] || {};
                return (
                  <div
                    key={g.id}
                    className="min-w-0 flex flex-col justify-between rounded-xl border border-white/10 bg-slate-950/80 p-3 hover:border-pink-400/45 transition"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 font-mono text-[9px]">
                        <span className="rounded bg-pink-500/20 px-1.5 py-0.5 font-bold text-pink-200">
                          {g.tag}
                        </span>
                        <span className="text-slate-400">{g.source} · {g.pubDate}</span>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenReader?.({
                            title: g.title,
                            url: g.url,
                            source: g.source,
                          })
                        }
                        className="mt-1.5 text-left text-xs font-bold text-white hover:text-pink-200 line-clamp-2"
                      >
                        {g.title}
                      </button>
                    </div>
                    <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/5 pt-2 font-mono text-[10px]">
                      <div className="flex items-center gap-1">
                        {["🔥", "💅", "👀", "❤️"].map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => react(g.id, em)}
                            className="rounded-md bg-white/5 px-1.5 py-0.5 text-[10px] hover:bg-pink-500/20 transition"
                          >
                            {em} {r[em] ? <span className="text-pink-200">{r[em]}</span> : ""}
                          </button>
                        ))}
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onOpenReader?.({
                            title: g.title,
                            url: g.url,
                            source: g.source,
                          })
                        }
                        className="text-[9px] font-bold text-pink-300 hover:underline"
                      >
                        READ TEA →
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {tab === "GLOW" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5 font-mono text-[10px]">
            {FIT_OCCASIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setSelectedFit(f);
                  setAiFitTip("");
                }}
                className={`rounded-xl px-3 py-1.5 font-bold transition ${
                  selectedFit.id === f.id
                    ? "bg-fuchsia-500/25 text-fuchsia-200 ring-1 ring-fuchsia-400/50"
                    : "border border-white/10 bg-white/5 text-slate-300 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
            <button
              type="button"
              disabled={aiFitBusy}
              onClick={() => void askAiStylist(selectedFit.label)}
              className="ml-auto inline-flex items-center gap-1 rounded-xl bg-gradient-to-r from-pink-500 to-fuchsia-500 px-3 py-1.5 font-bold text-white hover:brightness-110 disabled:opacity-50"
            >
              <Wand2 className="h-3.5 w-3.5" /> {aiFitBusy ? "STYLING..." : `AI STYLIST (${tempC}°C)`}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 font-mono text-[11px]">
            <div className="rounded-xl border border-pink-400/25 bg-slate-950/80 p-3">
              <div className="text-[9px] font-bold uppercase text-pink-300">👗 OUTFIT FORMULA</div>
              <p className="mt-1 text-slate-200 leading-relaxed">{selectedFit.outfit}</p>
            </div>
            <div className="rounded-xl border border-fuchsia-400/25 bg-slate-950/80 p-3">
              <div className="text-[9px] font-bold uppercase text-fuchsia-300">✨ BEAUTY &amp; GLOW</div>
              <p className="mt-1 text-slate-200 leading-relaxed">{selectedFit.beauty}</p>
            </div>
            <div className="rounded-xl border border-amber-400/25 bg-slate-950/80 p-3">
              <div className="text-[9px] font-bold uppercase text-amber-300">📸 IG / TIKTOK CAPTION</div>
              <p className="mt-1 text-amber-100 leading-relaxed">&ldquo;{selectedFit.caption}&rdquo;</p>
            </div>
          </div>

          {aiFitTip && (
            <div className="rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/10 p-3 font-mono text-[11px] text-fuchsia-100">
              <span className="font-bold text-pink-300">✨ AI Stylist ({town} {tempC}°C): </span>
              {aiFitTip}
            </div>
          )}
        </div>
      )}

      {tab === "AURA" && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div className="rounded-xl border border-rose-400/30 bg-slate-950/80 p-3.5 space-y-2 font-mono">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-extrabold text-rose-300">{aura.badge}</span>
              <button
                type="button"
                onClick={() => {
                  setAuraIdx((i) => i + 1);
                  try {
                    confetti({ particleCount: 25, spread: 50, origin: { y: 0.7 } });
                  } catch {}
                }}
                className="rounded-lg bg-rose-500/20 px-2 py-1 text-[9px] font-bold text-rose-200 hover:bg-rose-500/35"
              >
                ✨ DRAW NEW AURA
              </button>
            </div>
            <div className="text-sm font-extrabold text-white">{aura.color}</div>
            <p className="text-[11px] text-slate-300">{aura.vibe}</p>
            <div className="rounded-lg bg-white/5 px-2.5 py-2 text-[10px] text-pink-200">
              &ldquo;{aura.affirmation}&rdquo; · <span className="text-amber-300">Peak Hour: {aura.luckyTime}</span>
            </div>
          </div>

          <form onSubmit={runVibeMatch} className="rounded-xl border border-pink-400/30 bg-slate-950/80 p-3.5 space-y-2.5 font-mono">
            <div className="flex items-center gap-1.5 text-[10px] font-extrabold text-pink-300">
              <Heart className="h-3.5 w-3.5 text-rose-400" />
              BESTIE / CRUSH VIBE CHECK
            </div>
            <div className="flex flex-wrap gap-1.5">
              <input
                type="text"
                value={crushName1}
                onChange={(e) => setCrushName1(e.target.value)}
                placeholder="Your name..."
                className="min-w-[110px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
              />
              <input
                type="text"
                value={crushName2}
                onChange={(e) => setCrushName2(e.target.value)}
                placeholder="Bestie / Crush name..."
                className="min-w-[110px] flex-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] text-white placeholder:text-slate-500 focus:border-pink-400 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-pink-500 px-3 py-1.5 text-[10px] font-bold text-white hover:bg-pink-400"
              >
                CHECK %
              </button>
            </div>
            {vibeScore && (
              <div className="rounded-lg border border-pink-400/35 bg-pink-500/15 px-3 py-2 text-[11px] text-pink-100">
                <strong className="text-sm text-amber-200">{vibeScore.pct}% Match</strong> — {vibeScore.note}
              </div>
            )}
          </form>
        </div>
      )}
    </section>
  );
}
