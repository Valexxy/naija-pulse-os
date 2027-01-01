"use client";

import {
  Bookmark,
  Clapperboard,
  Film,
  Flame,
  Maximize2,
  Play,
  Search,
  Share2,
  Sparkles,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { ReaderTarget } from "./InAppReaderModal";

interface MovieItem {
  id: string;
  title: string;
  category?: "nigerian" | "hollywood" | "bollywood" | "chinese";
  genre: string;
  isThriller?: boolean;
  isUpcoming?: boolean;
  isFullMovie?: boolean;
  durationMin?: number;
  cover: string;
  trailerUrl: string;
  youtubeId?: string;
  embedUrl?: string;
  summary: string;
  releaseDate: string;
  url: string;
}

export function GenZEntertainmentHub({
  onOpenReader,
}: {
  onOpenReader: (target: ReaderTarget) => void;
}) {
  const [tab, setTab] = useState<
    "all" | "full" | "nigerian" | "hollywood" | "bollywood" | "chinese" | "thriller" | "saved"
  >("all");
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [data, setData] = useState<{ movies: MovieItem[] }>({ movies: [] });
  const [activeTrailer, setActiveTrailer] = useState<MovieItem | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);

  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem("np_saved_movies") || "[]");
      if (Array.isArray(s)) setSavedIds(s);
    } catch {}
  }, []);

  useEffect(() => {
    const q = query.trim();
    const timer = setTimeout(() => {
      setSearching(true);
      fetch(q ? `/api/entertainment?q=${encodeURIComponent(q)}` : "/api/entertainment")
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) setData(d);
        })
        .catch(() => {})
        .finally(() => setSearching(false));
    }, q ? 350 : 0);
    return () => clearTimeout(timer);
  }, [query]);

  const haptic = () => {
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate?.(12);
    }
  };

  const toggleSave = (id: string) => {
    haptic();
    setSavedIds((prev) => {
      const next = prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id];
      try {
        localStorage.setItem("np_saved_movies", JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const shareMovie = async (m: MovieItem) => {
    haptic();
    const shareData = {
      title: m.title,
      text: `Watch ${m.title} (${m.genre}) on Naija Pulse OS`,
      url: m.url || window.location.href,
    };
    if (typeof navigator !== "undefined" && navigator.share) {
      await navigator.share(shareData).catch(() => {});
    } else if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(`${m.title} — ${shareData.url}`).catch(() => {});
    }
  };

  const filteredMovies = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = data.movies.filter((m) => {
      if (tab === "saved" && !savedIds.includes(m.id)) return false;
      if (tab === "full" && !m.isFullMovie && !/full\s*movie|feature\s*film/i.test(`${m.genre} ${m.title}`)) return false;
      if (tab === "nigerian" && m.category !== "nigerian") return false;
      if (tab === "hollywood" && m.category !== "hollywood") return false;
      if (tab === "bollywood" && m.category !== "bollywood") return false;
      if (tab === "chinese" && m.category !== "chinese") return false;
      if (
        tab === "thriller" &&
        !m.isUpcoming &&
        !m.isThriller &&
        !/thriller|upcoming|trailer/i.test(`${m.genre} ${m.title}`)
      ) {
        return false;
      }
      if (q) {
        return (
          m.title.toLowerCase().includes(q) ||
          m.genre.toLowerCase().includes(q) ||
          m.summary.toLowerCase().includes(q)
        );
      }
      return true;
    });
    // THRILLERS tab: upcoming films first, then verified thrillers
    if (tab === "thriller") {
      return [...list].sort((a, b) => Number(b.isUpcoming ?? false) - Number(a.isUpcoming ?? false));
    }
    return list;
  }, [data.movies, tab, query, savedIds]);

  const spotlight = filteredMovies[0] ?? null;
  const rest = filteredMovies.slice(1, 9);

  return (
    <section id="sec-movies" className="bento-card rounded-2xl border-violet-500/30 p-4 space-y-3">
      {/* Header & Search */}
      <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-xs font-bold text-violet-300 uppercase">
            <Clapperboard className="h-4 w-4 text-amber-400" />
            NOLLYWOOD · HOLLYWOOD · BOLLYWOOD · CHINESE &amp; THRILLERS
            <span className="inline-flex items-center gap-1 rounded-full bg-fuchsia-500/20 px-2 py-0.5 text-[9px] text-fuchsia-200">
              <Sparkles className="h-2.5 w-2.5" /> {new Date().getFullYear()} FRESH DROPS &amp; UPCOMING
            </span>
          </div>
          <p className="text-[11px] text-slate-400">
            Recent Nigerian, Hollywood, Bollywood &amp; Chinese movies + upcoming thrillers &amp; trailers in-app
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searching ? "Searching worldwide..." : "Search full movies & thrillers..."}
              className="w-40 rounded-xl border border-slate-800 bg-slate-950/90 py-1 pl-7 pr-2.5 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-violet-400 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap rounded-xl border border-slate-800 bg-slate-950 p-1 font-mono text-[10px]">
            {[
              { id: "all", label: `ALL ${new Date().getFullYear()}+` },
              { id: "full", label: "🎬 FULL MOVIES" },
              { id: "nigerian", label: "🇳🇬 NIGERIAN" },
              { id: "hollywood", label: "🎬 HOLLYWOOD" },
              { id: "bollywood", label: "🇮🇳 BOLLYWOOD" },
              { id: "chinese", label: "🇨🇳 CHINESE" },
              { id: "thriller", label: "🔥 THRILLERS" },
              { id: "saved", label: `SAVED (${savedIds.length})` },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  haptic();
                  setTab(t.id as typeof tab);
                }}
                className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold transition ${
                  tab === t.id
                    ? "bg-gradient-to-r from-violet-500/35 to-fuchsia-500/30 text-white ring-1 ring-violet-400/50"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                <Film className="h-3 w-3" />
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* In-App Theater Player */}
      {activeTrailer && (activeTrailer.trailerUrl || activeTrailer.youtubeId || activeTrailer.embedUrl) && (
        <div className="overflow-hidden rounded-2xl border border-violet-500/50 bg-black shadow-2xl">
          {activeTrailer.youtubeId || activeTrailer.embedUrl ? (
            <iframe
              id="nolly-iframe-player"
              src={
                activeTrailer.embedUrl ||
                `https://www.youtube.com/embed/${activeTrailer.youtubeId}?autoplay=1`
              }
              title={activeTrailer.title}
              allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
              allowFullScreen
              className="aspect-video max-h-72 w-full"
            />
          ) : (
            <video
              id="nolly-trailer-video"
              src={activeTrailer.trailerUrl}
              controls
              autoPlay
              playsInline
              className="aspect-video max-h-72 w-full object-contain"
            />
          )}
          <div className="flex items-center justify-between bg-slate-950/95 px-3 py-2 font-mono text-[10px]">
            <span className="truncate font-bold text-violet-200">
              🎬 NOW STREAMING: {activeTrailer.title}
            </span>
            <div className="flex shrink-0 items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  const v = document.getElementById("nolly-trailer-video") as HTMLVideoElement | null;
                  v?.requestPictureInPicture?.().catch(() => {});
                }}
                className="rounded border border-cyan-500/40 bg-cyan-500/15 px-2 py-0.5 text-cyan-200 hover:bg-cyan-500/30"
              >
                PIP
              </button>
              <button
                type="button"
                onClick={() => {
                  const el =
                    document.getElementById("nolly-trailer-video") ||
                    document.getElementById("nolly-iframe-player");
                  el?.requestFullscreen?.().catch(() => {});
                }}
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-slate-200 hover:text-white"
              >
                <Maximize2 className="h-3 w-3" /> FULL
              </button>
              <button
                type="button"
                onClick={() => setActiveTrailer(null)}
                className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/15 px-2 py-0.5 text-rose-200 hover:bg-rose-500/30"
              >
                <X className="h-3 w-3" /> CLOSE
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Featured Spotlight Hero Banner */}
      {spotlight && (
        <div className="group relative overflow-hidden rounded-2xl border border-violet-500/35 bg-slate-950 p-4">
          {spotlight.cover && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={spotlight.cover}
              alt=""
              className="pointer-events-none absolute inset-0 h-full w-full scale-110 object-cover opacity-20 blur-xl transition duration-500 group-hover:scale-125"
            />
          )}
          <div className="relative z-10 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3.5 min-w-0">
              {spotlight.cover && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={spotlight.cover}
                  alt={spotlight.title}
                  className="h-24 w-18 shrink-0 rounded-xl border border-white/15 object-cover shadow-lg"
                />
              )}
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9px]">
                  <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/25 px-2 py-0.5 font-bold text-amber-300">
                    <Flame className="h-2.5 w-2.5" /> SPOTLIGHT DROP
                  </span>
                  <span className="rounded bg-violet-500/25 px-1.5 py-0.5 font-bold text-violet-200">
                    {spotlight.genre}
                  </span>
                  <span className="text-slate-400">{spotlight.releaseDate}</span>
                </div>
                <h3 className="truncate text-base font-extrabold text-white">{spotlight.title}</h3>
                <p className="line-clamp-2 max-w-2xl text-xs text-slate-300">{spotlight.summary}</p>
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {spotlight.trailerUrl || spotlight.youtubeId || spotlight.embedUrl ? (
                <button
                  type="button"
                  onClick={() => {
                    haptic();
                    setActiveTrailer(spotlight);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 px-3.5 py-2 font-mono text-[10px] font-extrabold text-white shadow-lg transition hover:brightness-110"
                >
                  <Play className="h-3.5 w-3.5 fill-current" /> WATCH NOW
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() =>
                    onOpenReader({ title: spotlight.title, source: spotlight.genre, url: spotlight.url })
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500/25 px-3.5 py-2 font-mono text-[10px] font-extrabold text-cyan-100"
                >
                  OPEN DETAILS
                </button>
              )}
              <button
                type="button"
                onClick={() => toggleSave(spotlight.id)}
                className={`rounded-xl border p-2 transition ${
                  savedIds.includes(spotlight.id)
                    ? "border-amber-400/60 bg-amber-500/20 text-amber-300"
                    : "border-slate-700 bg-slate-900/80 text-slate-300 hover:text-white"
                }`}
                title="Save to Watchlist"
              >
                <Bookmark className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => shareMovie(spotlight)}
                className="rounded-xl border border-slate-700 bg-slate-900/80 p-2 text-slate-300 hover:border-cyan-400 hover:text-cyan-200"
                title="Share"
              >
                <Share2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Responsive Snap-Scroll Carousel (Mobile) + Bento Grid (Desktop) */}
      <div className="flex gap-2.5 overflow-x-auto pb-1 snap-x snap-mandatory md:grid md:grid-cols-4 md:overflow-visible">
        {rest.map((m) => {
          const isSaved = savedIds.includes(m.id);
          return (
            <div
              key={m.id}
              className="group min-w-[235px] snap-start md:min-w-0 flex flex-col justify-between rounded-2xl border border-slate-800/90 bg-slate-950/85 p-3 transition duration-300 hover:-translate-y-1 hover:border-violet-400/55"
            >
              <div>
                <div className="flex gap-2.5">
                  {m.cover && (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={m.cover}
                      alt={m.title}
                      className="h-16 w-12 shrink-0 rounded-lg object-cover transition duration-300 group-hover:scale-105"
                    />
                  )}
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-xs font-bold text-white group-hover:text-violet-200">
                      {m.title}
                    </div>
                    <div className="mt-0.5 font-mono text-[9px] text-cyan-300">
                      {m.genre} · {m.releaseDate}
                    </div>
                    <div className="mt-0.5 flex flex-wrap gap-1">
                      {m.isFullMovie && (
                        <span className="rounded bg-violet-500/30 px-1 py-0.5 font-mono text-[8px] font-bold text-violet-200">
                          🎬 FULL MOVIE{m.durationMin ? ` (${m.durationMin}m)` : ""}
                        </span>
                      )}
                      {m.isUpcoming && (
                        <span className="rounded bg-emerald-500/25 px-1 py-0.5 font-mono text-[8px] font-bold text-emerald-300">UPCOMING</span>
                      )}
                      {m.isThriller && (
                        <span className="rounded bg-rose-500/25 px-1 py-0.5 font-mono text-[8px] font-bold text-rose-300">THRILLER</span>
                      )}
                    </div>
                    <p className="mt-1 line-clamp-2 text-[10px] leading-snug text-slate-400">
                      {m.summary}
                    </p>
                  </div>
                </div>
              </div>

              <div className="mt-2.5 flex items-center gap-1.5">
                {m.trailerUrl || m.youtubeId || m.embedUrl ? (
                  <button
                    type="button"
                    onClick={() => {
                      haptic();
                      setActiveTrailer(m);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-violet-500/20 py-1.5 font-mono text-[9px] font-bold text-violet-200 transition hover:bg-violet-500/35"
                  >
                    <Play className="h-3 w-3" />
                    WATCH
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onOpenReader({ title: m.title, source: m.genre, url: m.url })}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-xl bg-cyan-500/15 py-1.5 font-mono text-[9px] font-bold text-cyan-200 hover:bg-cyan-500/30"
                  >
                    READ / WATCH
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => toggleSave(m.id)}
                  className={`rounded-xl border p-1.5 transition ${
                    isSaved
                      ? "border-amber-400/60 bg-amber-500/20 text-amber-300"
                      : "border-slate-800 bg-slate-900 text-slate-400 hover:text-white"
                  }`}
                  title="Bookmark"
                >
                  <Bookmark className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  onClick={() => shareMovie(m)}
                  className="rounded-xl border border-slate-800 bg-slate-900 p-1.5 text-slate-400 hover:text-cyan-300"
                  title="Share"
                >
                  <Share2 className="h-3 w-3" />
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
