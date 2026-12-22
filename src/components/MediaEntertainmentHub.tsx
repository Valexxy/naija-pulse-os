"use client";

import Hls from "hls.js";
import {
  AlertCircle,
  Disc3,
  Globe,
  Loader2,
  Maximize2,
  Music2,
  Pause,
  Play,
  Radio,
  Search,
  Tv,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ReaderTarget } from "./InAppReaderModal";

interface RadioStation {
  id: string;
  name: string;
  url: string;
  tags: string;
  state: string;
  bitrate: number;
  scope: "NAIJA" | "INTL";
  country: string;
}

interface TvChannel {
  name: string;
  logo: string;
  group: string;
  url: string;
  scope: "NAIJA" | "INTL";
  country: string;
}

interface TopSong {
  id: string;
  title: string;
  artist: string;
  cover: string;
  previewUrl: string;
  link: string;
}

interface MediaPayload {
  radioStations: RadioStation[];
  tvChannels: TvChannel[];
  topSongs: TopSong[];
  everyday: {
    sports: Array<{ title: string; url: string }>;
    education: Array<{ title: string; url: string }>;
    entertainment: Array<{ title: string; url: string }>;
    tech: Array<{ title: string; url: string }>;
  };
}

export function MediaEntertainmentHub({
  onOpenReader,
  onNotify,
}: {
  onOpenReader: (target: ReaderTarget) => void;
  onNotify?: (title: string, body: string, accent: "violet" | "cyan" | "emerald") => void;
}) {
  const [data, setData] = useState<MediaPayload | null>(null);
  const [tab, setTab] = useState<"RADIO" | "TV" | "CHARTS" | "EVERYDAY">("RADIO");
  const [scopeFilter, setScopeFilter] = useState<"ALL" | "NAIJA" | "INTL">("ALL");

  const [activeRadio, setActiveRadio] = useState<RadioStation | null>(null);
  const [radioState, setRadioState] = useState<
    "IDLE" | "BUFFERING" | "ON_AIR" | "ERROR"
  >("IDLE");
  const [radioMuted, setRadioMuted] = useState(false);

  const [activeTv, setActiveTv] = useState<TvChannel | null>(null);
  const [tvState, setTvState] = useState<"IDLE" | "BUFFERING" | "LIVE" | "ERROR">(
    "IDLE"
  );

  const [playingPreviewId, setPlayingPreviewId] = useState<string | null>(null);
  const [everydayCat, setEverydayCat] = useState<
    "sports" | "education" | "entertainment" | "tech"
  >("sports");

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const radioProxyTriedRef = useRef(false);

  useEffect(() => {
    fetch("/api/media")
      .then((r) => r.json())
      .then((d: MediaPayload) => setData(d))
      .catch(() => {});
  }, []);

  const filteredRadio = useMemo(() => {
    const list = data?.radioStations ?? [];
    if (scopeFilter === "ALL") return list;
    return list.filter((s) => s.scope === scopeFilter);
  }, [data?.radioStations, scopeFilter]);

  const filteredTv = useMemo(() => {
    const list = data?.tvChannels ?? [];
    if (scopeFilter === "ALL") return list;
    return list.filter((c) => c.scope === scopeFilter);
  }, [data?.tvChannels, scopeFilter]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeTv) return;

    let hls: Hls | null = null;
    let triedProxy = false;
    setTvState("BUFFERING");

    const loadStream = (streamUrl: string) => {
      if (hls) {
        hls.destroy();
        hls = null;
      }

      if (Hls.isSupported() && streamUrl.includes(".m3u8")) {
        hls = new Hls({
          enableWorker: true,
          manifestLoadingTimeOut: 7000,
        });
        hls.loadSource(streamUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          video
            .play()
            .then(() => {
              setTvState("LIVE");
              onNotify?.("TV STREAM LIVE", `Now watching ${activeTv.name}`, "cyan");
            })
            .catch(() => setTvState("LIVE"));
        });
        hls.on(Hls.Events.ERROR, (_evt, errData) => {
          if (errData.fatal) {
            if (!triedProxy) {
              triedProxy = true;
              loadStream(
                `/api/stream-proxy?url=${encodeURIComponent(activeTv.url)}`
              );
            } else {
              setTvState("ERROR");
            }
          }
        });
      } else {
        video.src = streamUrl;
        video
          .play()
          .then(() => setTvState("LIVE"))
          .catch(() => {
            if (!triedProxy) {
              triedProxy = true;
              loadStream(
                `/api/stream-proxy?url=${encodeURIComponent(activeTv.url)}`
              );
            } else {
              setTvState("ERROR");
            }
          });
      }
    };

    loadStream(activeTv.url);

    return () => {
      if (hls) hls.destroy();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeTv]);

  const startRadioStream = (st: RadioStation, useProxy = false) => {
    const audio = audioRef.current;
    if (!audio) return;
    setPlayingPreviewId(null);
    setActiveRadio(st);
    setRadioState("BUFFERING");
    radioProxyTriedRef.current = useProxy;

    const src = useProxy
      ? `/api/stream-proxy?url=${encodeURIComponent(st.url)}`
      : st.url;

    audio.src = src;
    audio.load();
    audio
      .play()
      .then(() => {
        setRadioState("ON_AIR");
        onNotify?.("RADIO ON AIR", `Tuned into ${st.name} (${st.country})`, "violet");
      })
      .catch(() => {
        if (!useProxy) {
          startRadioStream(st, true);
        } else {
          setRadioState("ERROR");
        }
      });
  };

  const toggleRadio = (st: RadioStation) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (activeRadio?.id === st.id && radioState !== "ERROR") {
      audio.pause();
      setActiveRadio(null);
      setRadioState("IDLE");
      return;
    }
    startRadioStream(st, false);
  };

  const toggleSongPreview = (song: TopSong) => {
    const audio = audioRef.current;
    if (!audio || !song.previewUrl) return;
    if (playingPreviewId === song.id) {
      audio.pause();
      setPlayingPreviewId(null);
      return;
    }
    setActiveRadio(null);
    setRadioState("IDLE");
    audio.src = song.previewUrl;
    audio.play().catch(() => {});
    setPlayingPreviewId(song.id);
  };

  return (
    <div className="bento-card flex min-h-[470px] flex-col rounded-2xl p-3.5 sm:h-[500px] sm:p-4">
      <audio
        ref={audioRef}
        onPlaying={() => {
          if (activeRadio) setRadioState("ON_AIR");
        }}
        onWaiting={() => {
          if (activeRadio) setRadioState("BUFFERING");
        }}
        onError={() => {
          if (activeRadio && !radioProxyTriedRef.current) {
            startRadioStream(activeRadio, true);
          } else if (activeRadio) {
            setRadioState("ERROR");
          }
        }}
        className="hidden"
      />

      {/* Header + Tabs */}
      <div className="mb-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Music2 className="h-4 w-4 text-violet-400" />
            <span className="font-mono text-[11px] font-semibold tracking-wider text-violet-300 uppercase">
              NAIJA & GLOBAL TV, RADIO, CHARTS
            </span>
            <span className="rounded bg-slate-800/90 px-1.5 py-0.5 font-mono text-[8px] text-cyan-300">
              ENGINE: HLS.JS + RADIO-BROWSER
            </span>
          </div>
          <p className="text-[10px] text-slate-400">
            Nigeria + UK/US/Global broadcasts · Apple Music NG · Daily Search
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {(tab === "RADIO" || tab === "TV") && (
            <div className="flex rounded-lg border border-slate-800 bg-slate-950/90 p-0.5 font-mono text-[9px]">
              {(["ALL", "NAIJA", "INTL"] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setScopeFilter(sc)}
                  className={`rounded-md px-2 py-0.5 font-semibold transition ${
                    scopeFilter === sc
                      ? "bg-cyan-500/25 text-cyan-200"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {sc}
                </button>
              ))}
            </div>
          )}

          <div className="flex rounded-lg border border-slate-800 bg-slate-950 p-0.5 font-mono text-[9px]">
            {(
              [
                { id: "RADIO", label: "RADIO" },
                { id: "TV", label: "LIVE TV" },
                { id: "CHARTS", label: "CHARTS" },
                { id: "EVERYDAY", label: "SEARCH" },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`rounded-md px-2 py-1 font-semibold transition ${
                  tab === t.id
                    ? "bg-violet-500/25 text-violet-200"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* LIVE RADIO TAB (Mobile-First Deck) */}
      {tab === "RADIO" && (
        <div className="flex flex-1 flex-col min-h-0 space-y-2.5">
          <div className="rounded-2xl border border-violet-500/35 bg-gradient-to-r from-[#090e1c]/95 to-[#120d24]/90 p-3 shadow-inner">
            {activeRadio ? (
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/15">
                    {radioState === "BUFFERING" ? (
                      <Loader2 className="h-5 w-5 animate-spin text-amber-300" />
                    ) : radioState === "ERROR" ? (
                      <AlertCircle className="h-5 w-5 text-rose-400" />
                    ) : (
                      <Radio className="h-5 w-5 animate-pulse text-emerald-400" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="truncate font-mono text-xs font-bold text-white">
                        {activeRadio.name}
                      </span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.2 font-mono text-[8px] text-cyan-300">
                        {activeRadio.country}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.2 font-mono text-[8px] font-bold ${
                          radioState === "ON_AIR"
                            ? "bg-emerald-500/20 text-emerald-300"
                            : radioState === "BUFFERING"
                              ? "bg-amber-500/20 text-amber-300"
                              : "bg-rose-500/20 text-rose-300"
                        }`}
                      >
                        {radioState === "ON_AIR"
                          ? "ON AIR"
                          : radioState === "BUFFERING"
                            ? "TUNING..."
                            : "OFFLINE — TRY NEXT"}
                      </span>
                    </div>
                    <p className="truncate font-mono text-[9px] text-slate-400">
                      {activeRadio.state} · {activeRadio.bitrate}kbps · {activeRadio.tags}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 sm:justify-end">
                  {radioState === "ON_AIR" && (
                    <div className="flex h-5 items-end gap-0.5">
                      <span className="h-3 w-1 animate-bounce rounded-full bg-emerald-400" />
                      <span className="h-5 w-1 animate-pulse rounded-full bg-cyan-400" />
                      <span className="h-2.5 w-1 animate-bounce rounded-full bg-violet-400" />
                      <span className="h-4 w-1 animate-pulse rounded-full bg-emerald-400" />
                    </div>
                  )}
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        if (!audioRef.current) return;
                        audioRef.current.muted = !radioMuted;
                        setRadioMuted((m) => !m);
                      }}
                      className="rounded-xl border border-slate-700 bg-slate-900 p-2 text-slate-300 hover:text-white"
                      title="Mute / Unmute"
                    >
                      {radioMuted ? (
                        <VolumeX className="h-4 w-4 text-rose-400" />
                      ) : (
                        <Volume2 className="h-4 w-4 text-emerald-400" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleRadio(activeRadio)}
                      className="rounded-xl border border-rose-500/40 bg-rose-500/15 px-3 py-2 font-mono text-[10px] font-bold text-rose-300"
                    >
                      STOP
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex items-center justify-between font-mono text-[10px] text-slate-300">
                <span>📻 TAP ANY NIGERIAN OR GLOBAL STATION TO PLAY LIVE</span>
                <span className="text-violet-300">{filteredRadio.length} LIVE</span>
              </div>
            )}
          </div>

          <div className="grid flex-1 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {filteredRadio.map((st) => {
              const isPlaying = activeRadio?.id === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => toggleRadio(st)}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2.5 text-left transition ${
                    isPlaying
                      ? "border-emerald-400/60 bg-emerald-500/15"
                      : "border-slate-800/80 bg-slate-950/75 hover:border-violet-400/50"
                  }`}
                >
                  <div className="min-w-0 pr-2">
                    <div className="flex items-center gap-1.5">
                      {st.scope === "INTL" ? (
                        <Globe className="h-3 w-3 shrink-0 text-cyan-400" />
                      ) : (
                        <Radio className="h-3 w-3 shrink-0 text-emerald-400" />
                      )}
                      <span className="truncate text-xs font-semibold text-white">
                        {st.name}
                      </span>
                    </div>
                    <p className="truncate font-mono text-[9px] text-slate-400">
                      {st.country} · {st.state}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-900 px-2 py-1 font-mono text-[9px] text-emerald-300">
                    {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
                    {isPlaying ? "LIVE" : `${st.bitrate}k`}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* LIVE TV TAB (Cinema 16:9 Display) */}
      {tab === "TV" && (
        <div className="flex flex-1 flex-col min-h-0 space-y-2.5">
          <div className="relative overflow-hidden rounded-2xl border border-cyan-500/40 bg-black shadow-2xl">
            {activeTv ? (
              <>
                <div className="relative aspect-video max-h-56 w-full bg-black">
                  <video
                    ref={videoRef}
                    controls
                    playsInline
                    className="h-full w-full object-contain"
                  />
                  {tvState === "BUFFERING" && (
                    <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/65 font-mono text-xs text-cyan-300">
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      TUNING {activeTv.name.toUpperCase()}...
                    </div>
                  )}
                  {tvState === "ERROR" && (
                    <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 p-3 text-center">
                      <AlertCircle className="h-5 w-5 text-rose-400" />
                      <p className="mt-1 font-mono text-[11px] text-rose-200">
                        {activeTv.name} stream is offline or geo-restricted.
                      </p>
                      <p className="font-mono text-[9px] text-slate-400">
                        Pick another Nigerian or International channel below.
                      </p>
                    </div>
                  )}
                </div>
                <div className="flex items-center justify-between bg-slate-950/95 px-3 py-1.5 font-mono text-[10px]">
                  <span className="flex items-center gap-1.5 text-cyan-300">
                    <span className="h-1.5 w-1.5 animate-ping rounded-full bg-emerald-400" />
                    {activeTv.name} ({activeTv.country}) · {tvState}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => videoRef.current?.requestFullscreen?.()}
                      className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
                      title="Fullscreen"
                    >
                      <Maximize2 className="h-3 w-3" />
                      FULL
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveTv(null);
                        setTvState("IDLE");
                      }}
                      className="text-rose-300 hover:underline"
                    >
                      CLOSE
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex h-20 items-center justify-between px-4 font-mono text-[10px] text-slate-300">
                <span>📺 PICK A NIGERIAN OR GLOBAL TV CHANNEL BELOW</span>
                <span className="text-cyan-300">{filteredTv.length} CHANNELS</span>
              </div>
            )}
          </div>

          <div className="grid flex-1 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {filteredTv.map((ch, idx) => (
              <button
                key={`${ch.name}-${idx}`}
                type="button"
                onClick={() => setActiveTv(ch)}
                className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                  activeTv?.url === ch.url
                    ? "border-cyan-400/60 bg-cyan-500/15"
                    : "border-slate-800/80 bg-slate-950/75 hover:border-cyan-400/40"
                }`}
              >
                <div className="flex min-w-0 items-center gap-2 pr-2">
                  <Tv className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                  <div className="min-w-0">
                    <div className="truncate text-xs font-semibold text-white">
                      {ch.name}
                    </div>
                    <div className="truncate font-mono text-[9px] text-slate-400">
                      {ch.country} · {ch.group}
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded bg-slate-900 px-2 py-0.5 font-mono text-[9px] text-cyan-300">
                  {activeTv?.url === ch.url ? "LIVE" : "WATCH"}
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* TOP CHARTS TAB */}
      {tab === "CHARTS" && (
        <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
          {(data?.topSongs ?? []).map((song, idx) => {
            const playing = playingPreviewId === song.id;
            return (
              <div
                key={song.id}
                className="flex items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/75 px-2.5 py-2"
              >
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="w-4 font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                    #{idx + 1}
                  </span>
                  {song.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={song.cover}
                      alt={song.title}
                      className="h-8 w-8 rounded-md object-cover"
                    />
                  ) : (
                    <Disc3 className="h-8 w-8 text-violet-400" />
                  )}
                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        onOpenReader({
                          title: `${song.title} — ${song.artist}`,
                          source: "Apple Music NG Top Charts",
                          url: song.link,
                          subtitle: `Nigeria Top 12 Chart #${idx + 1}`,
                        })
                      }
                      className="block truncate text-left text-xs font-semibold text-white hover:text-violet-300"
                    >
                      {song.title}
                    </button>
                    <p className="truncate font-mono text-[10px] text-slate-400">
                      {song.artist}
                    </p>
                  </div>
                </div>
                {song.previewUrl && (
                  <button
                    type="button"
                    onClick={() => toggleSongPreview(song)}
                    className="shrink-0 rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-violet-300 hover:border-violet-400"
                    title="Play 30s preview"
                  >
                    {playing ? (
                      <Pause className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* EVERYDAY SEARCH TAB */}
      {tab === "EVERYDAY" && (
        <div className="flex flex-1 flex-col min-h-0">
          <div className="mb-2 flex flex-wrap gap-1">
            {(
              [
                { id: "sports", label: "⚽ SUPER EAGLES / EPL" },
                { id: "education", label: "🎓 JAMB / NYSC" },
                { id: "entertainment", label: "🎬 NOLLYWOOD" },
                { id: "tech", label: "💻 AI & TECH" },
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setEverydayCat(c.id)}
                className={`rounded-md px-2 py-1 font-mono text-[9px] font-semibold transition ${
                  everydayCat === c.id
                    ? "bg-amber-500/20 text-amber-200 ring-1 ring-amber-400/50"
                    : "bg-slate-900 text-slate-400 hover:text-white"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          <div className="flex-1 space-y-1.5 overflow-y-auto pr-1">
            {(data?.everyday[everydayCat] ?? []).map((item, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() =>
                  onOpenReader({
                    title: item.title,
                    source: `Nigeria Search (${everydayCat.toUpperCase()})`,
                    url: item.url,
                  })
                }
                className="flex w-full items-start gap-2 rounded-xl border border-slate-800/80 bg-slate-950/75 p-2.5 text-left text-xs text-slate-100 hover:border-amber-400/50"
              >
                <Search className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                <span>{item.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
