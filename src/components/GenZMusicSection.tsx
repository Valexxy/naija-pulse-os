"use client";

import {
  AlertCircle,
  ArrowLeft,
  Disc3,
  Download,
  Globe,
  ListMusic,
  Loader2,
  Music2,
  Pause,
  Play,
  Radio,
  Repeat,
  Search,
  SkipBack,
  SkipForward,
  Sparkles,
  Upload,
  Volume2,
  VolumeX,
  Wifi,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ReaderTarget } from "./InAppReaderModal";
import { LiveMirrorModal } from "./LiveMirrorModal";
import { scanDeviceMediaFolder } from "@/lib/device-media-scan";
import { activateLockScreenMedia, setLockScreenPlaybackState } from "@/lib/media-session-lock";
import { pulseBus } from "@/lib/pulse-event-bus";

export interface RadioStationItem {
  id: string;
  name: string;
  url: string;
  tags: string;
  state: string;
  bitrate: number;
  scope: "NAIJA" | "INTL";
  country: string;
}

export interface TopSongItem {
  id: string;
  title: string;
  artist: string;
  cover: string;
  previewUrl: string;
  link: string;
}

interface DynamicTrack {
  id: string;
  title: string;
  artist: string;
  cover: string;
  previewUrl: string;
  source: string;
  genreTag: string;
  releaseDate?: string;
  link: string;
}

interface DynamicPlaylist {
  id: string;
  title: string;
  creator: string;
  trackCount: number;
  cover: string;
  source: string;
  url: string;
}

const COUNTRIES = [
  { id: "ng", label: "🇳🇬 Nigeria" },
  { id: "gh", label: "🇬🇭 Ghana" },
  { id: "za", label: "🇿🇦 South Africa" },
  { id: "ke", label: "🇰🇪 Kenya" },
  { id: "gb", label: "🇬🇧 UK" },
  { id: "us", label: "🇺🇸 USA" },
  { id: "ca", label: "🇨🇦 Canada" },
  { id: "fr", label: "🇫🇷 France" },
  { id: "de", label: "🇩🇪 Germany" },
  { id: "br", label: "🇧🇷 Brazil" },
  { id: "jm", label: "🇯🇲 Jamaica" },
  { id: "in", label: "🇮🇳 India" },
  { id: "jp", label: "🇯🇵 Japan" },
  { id: "kr", label: "🇰🇷 South Korea" },
  { id: "au", label: "🇦🇺 Australia" },
  { id: "global", label: "🌍 Global" },
] as const;

const GENRES = [
  "ALL",
  "AFROBEATS",
  "AMAPIANO",
  "HIP-HOP",
  "RNB",
  "ELECTRONIC",
  "GOSPEL",
] as const;

export function GenZMusicSection({
  radioStations,
  topSongs,
  activeState,
  activeTown,
  onNotify,
}: {
  radioStations: RadioStationItem[];
  topSongs: TopSongItem[];
  activeState?: string;
  activeTown?: string;
  onOpenReader: (target: ReaderTarget) => void;
  onNotify?: (title: string, body: string, accent: "violet" | "emerald") => void;
}) {
  const [view, setView] = useState<"TRACKS" | "NEW_SONGS" | "PLAYLISTS" | "LOCAL" | "RADIO">("NEW_SONGS");
  const [localTracks, setLocalTracks] = useState<DynamicTrack[]>([]);
  const [localSearch, setLocalSearch] = useState("");
  const [country, setCountry] = useState<string>("ng");
  const [genre, setGenre] = useState<string>("ALL");
  const [searchInput, setSearchInput] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [radioScope, setRadioScope] = useState<"ALL" | "NAIJA" | "INTL" | "LOCAL">("ALL");
  const [radioCategory, setRadioCategory] = useState<string>("ALL");
  const [radioSearch, setRadioSearch] = useState("");
  const [radioLimit, setRadioLimit] = useState(6);
  const [fallbackRadio, setFallbackRadio] = useState<RadioStationItem[]>([]);
  const [localStateRadios, setLocalStateRadios] = useState<RadioStationItem[]>([]);
  const [globalRadio, setGlobalRadio] = useState<RadioStationItem[]>([]);
  const [globalRadioTotal, setGlobalRadioTotal] = useState<number>(40000);

  const [tracks, setTracks] = useState<DynamicTrack[]>([]);
  const [playlists, setPlaylists] = useState<DynamicPlaylist[]>([]);
  const [activePlaylist, setActivePlaylist] = useState<DynamicPlaylist | null>(null);
  const [playlistTracks, setPlaylistTracks] = useState<DynamicTrack[]>([]);
  const [loadingMusic, setLoadingMusic] = useState(false);
  const [loadingMoreMusic, setLoadingMoreMusic] = useState(false);
  const [musicOffset, setMusicOffset] = useState(0);
  const [totalCatalog, setTotalCatalog] = useState(10500);
  const [showAllMusic, setShowAllMusic] = useState(false);

  const [activeRadio, setActiveRadio] = useState<RadioStationItem | null>(null);
  const [radioState, setRadioState] = useState<
    "IDLE" | "BUFFERING" | "ON_AIR" | "ERROR"
  >("IDLE");
  const [radioMuted, setRadioMuted] = useState(false);
  const [radioPaused, setRadioPaused] = useState(false);
  const [audioVolume, setAudioVolume] = useState(1);
  const [mirrorOpen, setMirrorOpen] = useState(false);

  const [playingTrack, setPlayingTrack] = useState<DynamicTrack | null>(null);
  const [fullYoutubeId, setFullYoutubeId] = useState<string | null>(null);
  const [trackPlaying, setTrackPlaying] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const proxyTriedRef = useRef(false);

  useEffect(() => {
    if (radioStations.length > 0) return;
    fetch("/api/media")
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { radioStations?: RadioStationItem[] } | null) => {
        if (d?.radioStations?.length) setFallbackRadio(d.radioStations);
      })
      .catch(() => {});
  }, [radioStations.length]);

  useEffect(() => {
    const t = activeTown || activeState || "Nigeria";
    const s = activeState || "Nigeria";
    fetch(`/api/local-media?town=${encodeURIComponent(t)}&state=${encodeURIComponent(s)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { radioStations?: RadioStationItem[] } | null) => {
        if (d?.radioStations?.length) setLocalStateRadios(d.radioStations);
        else setLocalStateRadios([]);
      })
      .catch(() => {});
  }, [activeTown, activeState]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const q = radioSearch.trim();
      const sc = radioScope === "NAIJA" ? "NAIJA" : "ALL";
      fetch(`/api/radio-global?q=${encodeURIComponent(q)}&scope=${sc}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { ok?: boolean; stations?: RadioStationItem[]; totalDirectory?: number } | null) => {
          if (d?.ok && Array.isArray(d.stations)) setGlobalRadio(d.stations);
          if (typeof d?.totalDirectory === "number") setGlobalRadioTotal(d.totalDirectory);
        })
        .catch(() => {});
    }, 320);
    return () => clearTimeout(timer);
  }, [radioSearch, radioScope]);

  useEffect(() => {
    const timer = setTimeout(() => {
      const q = radioSearch.trim();
      const sc = radioScope === "NAIJA" ? "NAIJA" : "ALL";
      fetch(`/api/radio-global?q=${encodeURIComponent(q)}&scope=${sc}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { ok?: boolean; stations?: RadioStationItem[] } | null) => {
          if (d?.ok && Array.isArray(d.stations)) setGlobalRadio(d.stations);
        })
        .catch(() => {});
    }, 320);
    return () => clearTimeout(timer);
  }, [radioSearch, radioScope]);

  useEffect(() => {
    setLoadingMusic(true);
    setActivePlaylist(null);
    setMusicOffset(0);
    const mode = view === "NEW_SONGS" ? "new" : "charts";
    fetch(
      `/api/music?country=${encodeURIComponent(country)}&genre=${encodeURIComponent(
        genre
      )}&mode=${mode}&limit=50&offset=0&q=${encodeURIComponent(activeSearch)}`
    )
      .then((r) => r.json())
      .then((d: { tracks?: DynamicTrack[]; playlists?: DynamicPlaylist[]; totalCatalog?: number }) => {
        if (typeof d.totalCatalog === "number") setTotalCatalog(d.totalCatalog);
        const fetched = d.tracks ?? [];
        if (fetched.length > 0) {
          setTracks(fetched);
        } else if (topSongs.length > 0) {
          setTracks(
            topSongs.map((s, idx) => ({
              id: `top-${idx}`,
              title: s.title,
              artist: s.artist,
              cover: "/icon.svg",
              previewUrl: "",
              durationSec: 180,
              source: "audius",
              link: "#",
              genreTag: "Afrobeats",
            }))
          );
        }
        setPlaylists(d.playlists ?? []);
      })
      .catch(() => {})
      .finally(() => setLoadingMusic(false));
  }, [country, genre, view, activeSearch]);

  const loadMoreSongs = async () => {
    if (loadingMoreMusic) return;
    setLoadingMoreMusic(true);
    const nextOffset = musicOffset + 50;
    const mode = view === "NEW_SONGS" ? "new" : "charts";
    try {
      const res = await fetch(
        `/api/music?country=${encodeURIComponent(country)}&genre=${encodeURIComponent(
          genre
        )}&mode=${mode}&limit=50&offset=${nextOffset}&q=${encodeURIComponent(activeSearch)}`
      );
      if (res.ok) {
        const d = (await res.json()) as { tracks?: DynamicTrack[] };
        const more = d.tracks ?? [];
        if (more.length > 0) {
          setMusicOffset(nextOffset);
          setTracks((prev) => {
            const seen = new Set(prev.map((t) => `${t.title.toLowerCase()}-${t.artist.toLowerCase()}`));
            const uniqueNew = more.filter((t) => !seen.has(`${t.title.toLowerCase()}-${t.artist.toLowerCase()}`));
            return [...prev, ...uniqueNew];
          });
          setShowAllMusic(true);
        }
      }
    } finally {
      setLoadingMoreMusic(false);
    }
  };

  const openPlaylist = async (pl: DynamicPlaylist) => {
    setActivePlaylist(pl);
    setLoadingMusic(true);
    try {
      const res = await fetch(
        `/api/music/playlist?id=${encodeURIComponent(pl.id)}&source=${encodeURIComponent(
          pl.source
        )}`
      );
      if (res.ok) {
        const d = (await res.json()) as { tracks?: DynamicTrack[] };
        setPlaylistTracks(d.tracks ?? []);
      }
    } finally {
      setLoadingMusic(false);
    }
  };

  const displayTracks: DynamicTrack[] = useMemo(() => {
    if (activePlaylist && view === "PLAYLISTS") return playlistTracks;
    if (tracks.length > 0) return tracks;
    return topSongs.map((s) => ({
      ...s,
      source: "Audius Open",
      genreTag: "Nigeria",
      releaseDate: "Dec 2026",
    }));
  }, [activePlaylist, view, playlistTracks, tracks, topSongs]);

  const effectiveRadio = useMemo(() => {
    const base = radioStations.length > 0 ? radioStations : fallbackRadio;
    const seen = new Set<string>();
    const merged: RadioStationItem[] = [];
    for (const r of [...localStateRadios, ...base, ...globalRadio]) {
      if (!r.url || !/^https?:\/\//i.test(r.url)) continue;
      if (/youtube\.com\/@|absradioandtv\.com|\.html($|\?)/i.test(r.url)) continue;
      if (seen.has(r.url)) continue;
      seen.add(r.url);
      merged.push(r);
    }
    return merged;
  }, [localStateRadios, radioStations, fallbackRadio, globalRadio]);

  const localRadioCount = useMemo(() => {
    const stLower = (activeState ?? "").toLowerCase();
    const twLower = (activeTown ?? "").toLowerCase();
    return effectiveRadio.filter((r) => {
      if (r.id.startsWith("rg-")) return true;
      return (
        (twLower && (r.name.toLowerCase().includes(twLower) || r.state.toLowerCase().includes(twLower))) ||
        (stLower && (r.state.toLowerCase().includes(stLower) || r.name.toLowerCase().includes(stLower)))
      );
    }).length;
  }, [effectiveRadio, activeState, activeTown]);

  const filteredRadio = useMemo(() => {
    const q = radioSearch.trim().toLowerCase();
    const stLower = (activeState ?? "").toLowerCase();
    const twLower = (activeTown ?? "").toLowerCase();
    const scoreRadio = (r: RadioStationItem) => {
      if (
        r.id.startsWith("rg-") ||
        (twLower && (r.name.toLowerCase().includes(twLower) || r.state.toLowerCase().includes(twLower))) ||
        (stLower && (r.state.toLowerCase().includes(stLower) || r.name.toLowerCase().includes(stLower)))
      ) {
        return 3;
      }
      if (r.scope === "NAIJA") return 2;
      return 1;
    };
    const list = effectiveRadio.filter((r) => {
      if (radioScope === "LOCAL") {
        if (scoreRadio(r) !== 3) return false;
      } else if (radioScope !== "ALL" && r.scope !== radioScope) {
        return false;
      }
      if (radioCategory !== "ALL") {
        const hay = `${r.name} ${r.tags}`.toLowerCase();
        const catMap: Record<string, RegExp> = {
          AFROBEATS: /afrobeat|afropop|naija|lagos|abuja|wazobia|cool|urban/,
          NEWS: /news|talk|bbc|rfi|cnn|info|politics/,
          SPORTS: /sport|football|soccer|brila|espn|talksport/,
          GOSPEL: /gospel|christian|worship|faith|church|praise/,
          HIPHOP: /hiphop|hip-hop|rap|trap|rnb/,
          JAZZ: /jazz|chill|lounge|soul|smooth/,
          REGGAE: /reggae|dancehall|dub/,
        };
        const rx = catMap[radioCategory];
        if (rx && !rx.test(hay)) return false;
      }
      if (q) {
        return (
          r.name.toLowerCase().includes(q) ||
          r.country.toLowerCase().includes(q) ||
          r.state.toLowerCase().includes(q) ||
          r.tags.toLowerCase().includes(q)
        );
      }
      return true;
    });
    return [...list].sort((a, b) => scoreRadio(b) - scoreRadio(a));
  }, [effectiveRadio, radioScope, radioSearch, activeState, activeTown]);

  const startRadio = (st: RadioStationItem, useProxy = false) => {
    const audio = audioRef.current;
    if (!audio) return;
    setPlayingTrack(null);
    setTrackPlaying(false);
    setActiveRadio(st);
    setRadioState("BUFFERING");
    proxyTriedRef.current = useProxy;
    audio.src = useProxy
      ? `/api/stream-proxy?url=${encodeURIComponent(st.url)}`
      : st.url;
    audio.load();
    audio
      .play()
      .then(() => {
        setRadioState("ON_AIR");
        activateLockScreenMedia({
          title: st.name,
          artist: `${st.state || st.country} Live FM Radio`,
          album: "Naija Pulse OS · Lock-Screen Radio",
          onPlay: () => {
            void audio.play();
            setLockScreenPlaybackState("playing");
          },
          onPause: () => {
            audio.pause();
            setLockScreenPlaybackState("paused");
          },
          onStop: () => {
            audio.pause();
            setActiveRadio(null);
            setRadioState("IDLE");
            setLockScreenPlaybackState("none");
          },
        });
        onNotify?.("RADIO ON AIR", `Tuned into ${st.name} (${st.country}) · Lock-screen play ready`, "violet");
      })
      .catch(() => {
        if (!useProxy) startRadio(st, true);
        else setRadioState("ERROR");
      });
  };

  const toggleRadio = (st: RadioStationItem) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (activeRadio?.id === st.id && radioState !== "ERROR") {
      audio.pause();
      setActiveRadio(null);
      setRadioState("IDLE");
      return;
    }
    startRadio(st, false);
  };

  const toggleTrack = async (t: DynamicTrack, useProxy = false) => {
    const audio = audioRef.current;
    if (!audio) return;
    if (playingTrack?.id === t.id && trackPlaying && !useProxy) {
      audio.pause();
      setTrackPlaying(false);
      setFullYoutubeId(null);
      return;
    }
    setActiveRadio(null);
    setRadioState("IDLE");
    setPlayingTrack(t);
    setFullYoutubeId(null);
    setTrackTime(0);
    setTrackDuration(0);

    let streamSrc = t.previewUrl;
    // Always upgrade 30s Deezer/preview tracks to full-length Audius MP3 or full YouTube stream
    if (t.source !== "Audius Open" && !t.previewUrl.startsWith("blob:")) {
      try {
        const fullRes = await fetch(`/api/music?resolveFull=1&q=${encodeURIComponent(`${t.artist} ${t.title}`)}`);
        if (fullRes.ok) {
          const d = (await fullRes.json()) as { ok?: boolean; fullStreamUrl?: string | null; youtubeId?: string | null };
          if (d.fullStreamUrl) {
            streamSrc = d.fullStreamUrl;
          } else if (d.youtubeId) {
            audio.pause();
            setFullYoutubeId(d.youtubeId);
            setTrackPlaying(true);
            onNotify?.("FULL TRACK READY", `${t.title} — ${t.artist} (Complete Song)`, "emerald");
            return;
          }
        }
      } catch {}
    }

    if (!streamSrc) {
      // Fallback to YouTube embed if no direct audio URL is available
      try {
        const ytRes = await fetch(`/api/music?resolveFull=1&q=${encodeURIComponent(`${t.artist} ${t.title}`)}`);
        const d = ytRes.ok ? ((await ytRes.json()) as { ok?: boolean; youtubeId?: string | null }) : null;
        if (d?.ok && d.youtubeId) {
          setFullYoutubeId(d.youtubeId);
          setTrackPlaying(true);
          return;
        }
      } catch {}
      onNotify?.("STREAM UNAVAILABLE", `Could not load audio for ${t.title}`, "violet");
      return;
    }

    audio.src = useProxy
      ? `/api/stream-proxy?url=${encodeURIComponent(streamSrc)}`
      : streamSrc;
    audio.load();
    if (typeof navigator !== "undefined" && "vibrate" in navigator) {
      navigator.vibrate?.(12);
    }
    audio
      .play()
      .then(() => {
        setTrackPlaying(true);
        if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
          navigator.mediaSession.metadata = new MediaMetadata({
            title: t.title,
            artist: t.artist,
            album: "Verified Track · Naija Pulse OS",
            artwork: t.cover ? [{ src: t.cover, sizes: "256x256", type: "image/jpeg" }] : [],
          });
        }
        onNotify?.("NOW SPINNING", `${t.title} — ${t.artist} (Verified Track)`, "emerald");
      })
      .catch(() => {
        if (!useProxy) {
          void toggleTrack({ ...t, previewUrl: streamSrc }, true);
        }
      });
  };

  const [trackTime, setTrackTime] = useState(0);
  const [trackDuration, setTrackDuration] = useState(0);
  const [trackMuted, setTrackMuted] = useState(false);
  const [trackLoop, setTrackLoop] = useState(false);

  const fmtSec = (s: number) => {
    if (!Number.isFinite(s) || s < 0) return "0:00";
    const m = Math.floor(s / 60);
    const r = Math.floor(s % 60);
    return `${m}:${r.toString().padStart(2, "0")}`;
  };

  const skipTrack = (dir: -1 | 1) => {
    if (!playingTrack || displayTracks.length === 0) return;
    const idx = displayTracks.findIndex((x) => x.id === playingTrack.id);
    const nextIdx = (idx + dir + displayTracks.length) % displayTracks.length;
    toggleTrack(displayTracks[nextIdx]);
  };

  // Broadcast active Music/Radio state to PersistentMediaBar + Lock-Screen MediaSession
  useEffect(() => {
    if (playingTrack) {
      pulseBus.emit("media:playback-state", {
        active: true,
        kind: "music",
        title: playingTrack.title,
        subtitle: `${playingTrack.artist} · Verified Track`,
        isPaused: !trackPlaying,
        artwork: playingTrack.cover,
      });
      setLockScreenPlaybackState(trackPlaying ? "playing" : "paused");
    } else if (activeRadio) {
      pulseBus.emit("media:playback-state", {
        active: true,
        kind: "radio",
        title: activeRadio.name,
        subtitle: `${activeRadio.country} · ${activeRadio.state} · ${radioPaused ? "Paused" : radioState}`,
        isPaused: radioPaused,
      });
      setLockScreenPlaybackState(radioPaused ? "paused" : "playing");
    }
  }, [playingTrack, trackPlaying, activeRadio, radioPaused, radioState]);

  // Handle controls from PersistentMediaBar
  useEffect(() => {
    const handler = ({ kind, action }: { kind: "tv" | "radio" | "music"; action: string }) => {
      if (kind === "music" && playingTrack) {
        if (action === "toggle") toggleTrack(playingTrack);
        if (action === "next") skipTrack(1);
        if (action === "prev") skipTrack(-1);
        if (action === "close") {
          if (audioRef.current) {
            audioRef.current.pause();
            audioRef.current.removeAttribute("src");
            audioRef.current.load();
          }
          setPlayingTrack(null);
          setTrackPlaying(false);
          pulseBus.emit("media:playback-state", { active: false, kind: "music", title: "", subtitle: "", isPaused: true });
        }
      } else if (kind === "radio" && activeRadio) {
        if (action === "toggle") {
          const el = audioRef.current;
          if (el) {
            if (el.paused) {
              el.play().catch(() => {});
              setRadioPaused(false);
            } else {
              el.pause();
              setRadioPaused(true);
            }
          }
        }
        if (action === "next" && filteredRadio.length > 0) {
          const idx = filteredRadio.findIndex((r) => r.id === activeRadio.id);
          const next = filteredRadio[(idx + 1) % filteredRadio.length];
          if (next) {
            setRadioPaused(false);
            toggleRadio(next);
          }
        }
        if (action === "prev" && filteredRadio.length > 0) {
          const idx = filteredRadio.findIndex((r) => r.id === activeRadio.id);
          const prev = filteredRadio[(idx - 1 + filteredRadio.length) % filteredRadio.length];
          if (prev) {
            setRadioPaused(false);
            toggleRadio(prev);
          }
        }
        if (action === "close") {
          setRadioPaused(false);
          toggleRadio(activeRadio);
          pulseBus.emit("media:playback-state", { active: false, kind: "radio", title: "", subtitle: "", isPaused: true });
        }
      }
    };
    pulseBus.on("media:control", handler);
    return () => {
      pulseBus.off("media:control", handler);
    };
  });

  return (
    <div className="bento-card flex flex-col rounded-2xl p-4">
      {fullYoutubeId && playingTrack && (
        <div className="mb-3 rounded-xl border border-emerald-400/40 bg-slate-950/90 p-2 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="rounded bg-emerald-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-emerald-300 shrink-0">
              FULL TRACK
            </span>
            <span className="truncate font-mono text-[11px] text-white">
              {playingTrack.artist} — {playingTrack.title}
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <iframe
              key={fullYoutubeId}
              width="200"
              height="44"
              src={`https://www.youtube.com/embed/${fullYoutubeId}?autoplay=1&enablejsapi=1`}
              title={`${playingTrack.artist} - ${playingTrack.title}`}
              allow="autoplay; encrypted-media"
              className="rounded-lg border border-white/10"
            />
            <button
              type="button"
              onClick={() => {
                setFullYoutubeId(null);
                setTrackPlaying(false);
              }}
              className="rounded-lg border border-white/15 px-2 py-1 font-mono text-[10px] text-slate-300 hover:text-white"
            >
              ✕
            </button>
          </div>
        </div>
      )}

      <audio
        ref={audioRef}
        suppressHydrationWarning
        crossOrigin="anonymous"
        loop={trackLoop}
        muted={trackMuted}
        onLoadedMetadata={() => setTrackDuration(audioRef.current?.duration || 0)}
        onTimeUpdate={() => setTrackTime(audioRef.current?.currentTime || 0)}
        onPlaying={() => {
          if (activeRadio) setRadioState("ON_AIR");
          if (playingTrack) setTrackPlaying(true);
        }}
        onWaiting={() => activeRadio && setRadioState("BUFFERING")}
        onEnded={() => {
          if (!trackLoop && playingTrack) skipTrack(1);
          else setTrackPlaying(false);
        }}
        onError={() => {
          if (activeRadio && !proxyTriedRef.current) startRadio(activeRadio, true);
          else if (activeRadio) setRadioState("ERROR");
          else if (playingTrack && !audioRef.current?.src.includes("/api/stream-proxy")) {
            toggleTrack(playingTrack, true);
          }
        }}
        className="hidden"
      />

      {playingTrack && (
        <div className="mb-3 rounded-xl border border-fuchsia-500/40 bg-slate-950/90 p-2.5 shadow-lg">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex min-w-0 items-center gap-2.5">
              {playingTrack.cover ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={playingTrack.cover} alt={playingTrack.title} className="h-10 w-10 shrink-0 rounded-lg object-cover" />
              ) : (
                <Disc3 className={`h-10 w-10 shrink-0 text-fuchsia-400 ${trackPlaying ? "animate-spin" : ""}`} />
              )}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span className="truncate text-xs font-bold text-white">{playingTrack.title}</span>
                  {playingTrack.releaseDate && (
                    <span className="shrink-0 rounded bg-emerald-500/20 px-1.5 py-0.2 font-mono text-[8px] font-bold text-emerald-300">
                      {playingTrack.releaseDate}
                    </span>
                  )}
                </div>
                <p className="truncate font-mono text-[9px] text-slate-400">
                  {playingTrack.artist} · <span className="text-fuchsia-300">Verified Track</span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button type="button" onClick={() => skipTrack(-1)} className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-300 hover:text-white" title="Previous track">
                <SkipBack className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => toggleTrack(playingTrack)} className="rounded-lg border border-fuchsia-400/60 bg-fuchsia-500/25 p-1.5 text-white hover:bg-fuchsia-500/40" title="Play / Pause">
                {trackPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              </button>
              <button type="button" onClick={() => skipTrack(1)} className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-300 hover:text-white" title="Next track">
                <SkipForward className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => setTrackLoop((l) => !l)} className={`rounded-lg border p-1.5 ${trackLoop ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-300" : "border-slate-800 bg-slate-900 text-slate-400"}`} title="Repeat">
                <Repeat className="h-3.5 w-3.5" />
              </button>
              <button type="button" onClick={() => setTrackMuted((m) => !m)} className="rounded-lg border border-slate-800 bg-slate-900 p-1.5 text-slate-300 hover:text-white" title="Mute">
                {trackMuted || audioVolume === 0 ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={trackMuted ? 0 : audioVolume}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (audioRef.current) {
                    audioRef.current.volume = val;
                    audioRef.current.muted = val === 0;
                  }
                  setAudioVolume(val);
                  setTrackMuted(val === 0);
                }}
                aria-label="Music volume"
                className="h-1.5 w-14 sm:w-20 cursor-pointer accent-fuchsia-400"
              />
              <button
                type="button"
                onClick={() => setMirrorOpen(true)}
                className="rounded-lg border border-cyan-500/45 bg-cyan-500/20 p-1.5 text-cyan-200 hover:bg-cyan-500/35"
                title="Mirror song to another device over local hotspot"
              >
                <Wifi className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  if (audioRef.current) {
                    audioRef.current.pause();
                    audioRef.current.removeAttribute("src");
                    audioRef.current.load();
                  }
                  setPlayingTrack(null);
                  setTrackPlaying(false);
                }}
                className="rounded-lg border border-rose-500/40 bg-rose-500/15 p-1.5 text-rose-300 hover:bg-rose-500/30"
                title="Close player"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="mt-2 flex items-center gap-2 font-mono text-[9px] text-slate-400 tabular-nums">
            <span>{fmtSec(trackTime)}</span>
            <input
              type="range"
              min={0}
              max={trackDuration || 100}
              value={Math.min(trackTime, trackDuration || 100)}
              onChange={(e) => {
                const v = Number(e.target.value);
                if (audioRef.current) audioRef.current.currentTime = v;
                setTrackTime(v);
              }}
              className="h-1.5 flex-1 cursor-pointer accent-fuchsia-400"
            />
            <span>{fmtSec(trackDuration)}</span>
          </div>
        </div>
      )}

      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex flex-wrap items-center gap-1.5">
            <Music2 className="h-4 w-4 text-fuchsia-400" />
            <span className="font-mono text-xs font-bold tracking-wider text-fuchsia-300 uppercase">
              GLOBAL & NAIJA MUSIC + FM
            </span>
            <span
              suppressHydrationWarning
              className="rounded bg-fuchsia-500/15 px-1.5 py-0.5 font-mono text-[8px] text-fuchsia-200"
            >
              {new Intl.NumberFormat("en-US").format(totalCatalog)}+ SONGS · FULL TRACKS + LIVE FM
            </span>
          </div>
          <p className="text-[10px] text-slate-400">
            Tap any track or playlist to play immediately · Verified live FM stations
          </p>
        </div>

        <div className="flex flex-wrap rounded-lg border border-slate-800 bg-slate-950 p-0.5 font-mono text-[9px]">
          <button
            type="button"
            onClick={() => {
              setActivePlaylist(null);
              setView("TRACKS");
            }}
            className={`rounded-md px-2 py-1 font-bold ${
              view === "TRACKS"
                ? "bg-fuchsia-500/25 text-fuchsia-200"
                : "text-slate-400 hover:text-white"
            }`}
          >
            WORLD CHARTS
          </button>
          <button
            type="button"
            onClick={() => {
              setActivePlaylist(null);
              setView("NEW_SONGS");
            }}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-bold ${
              view === "NEW_SONGS"
                ? "bg-amber-500/25 text-amber-200"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Sparkles className="h-3 w-3" />
            NEW SONGS
          </button>
          <button
            type="button"
            onClick={() => setView("PLAYLISTS")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-bold ${
              view === "PLAYLISTS"
                ? "bg-violet-500/25 text-violet-200"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <ListMusic className="h-3 w-3" />
            PLAYLISTS
          </button>
          <button
            type="button"
            onClick={() => setView("LOCAL")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-bold ${
              view === "LOCAL"
                ? "bg-cyan-500/25 text-cyan-200"
                : "text-slate-400 hover:text-white"
            }`}
          >
            <Upload className="h-3 w-3" />
            MY MUSIC ({localTracks.length})
          </button>
          <button
            type="button"
            onClick={() => setView("RADIO")}
            className={`rounded-md px-2 py-1 font-bold ${
              view === "RADIO"
                ? "bg-emerald-500/25 text-emerald-200"
                : "text-slate-400 hover:text-white"
            }`}
          >
            LIVE FM ({effectiveRadio.length} / {Math.floor(globalRadioTotal / 1000)}k+)
          </button>
        </div>
      </div>

      {/* Sticky Now-Playing Music Bar */}
      {playingTrack && view !== "RADIO" && (
        <div className="mb-2 flex items-center justify-between gap-2 rounded-xl border border-fuchsia-400/50 bg-fuchsia-500/10 px-3 py-1.5">
          <div className="flex min-w-0 items-center gap-2">
            {playingTrack.cover ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={playingTrack.cover}
                alt={playingTrack.title}
                className="h-7 w-7 rounded object-cover"
              />
            ) : (
              <Disc3 className="h-7 w-7 animate-spin text-fuchsia-400" />
            )}
            <div className="min-w-0">
              <div className="truncate font-mono text-[11px] font-bold text-white">
                {playingTrack.title}
              </div>
              <div className="truncate font-mono text-[9px] text-fuchsia-200">
                {playingTrack.artist} · Verified Track
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => toggleTrack(playingTrack)}
            className="shrink-0 rounded-lg border border-fuchsia-400/50 bg-slate-950 px-2.5 py-1 font-mono text-[9px] font-bold text-fuchsia-200"
          >
            {trackPlaying ? "PAUSE" : "PLAY"}
          </button>
        </div>
      )}

      {/* Country + Genre + Song Search Filter Bars */}
      {view !== "RADIO" ? (
        <div className="mb-2 space-y-1.5">
          <div className="flex flex-wrap items-center gap-1 font-mono text-[9px]">
            <div className="relative flex-1 min-w-[170px]">
              <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    setActiveSearch(searchInput.trim());
                    if (view === "PLAYLISTS") setView("TRACKS");
                  }
                }}
                placeholder="Search any song, artist or album..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1 pl-7 pr-2 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-fuchsia-400 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={() => {
                setActiveSearch(searchInput.trim());
                if (view === "PLAYLISTS") setView("TRACKS");
              }}
              className="rounded-lg border border-fuchsia-500/40 bg-fuchsia-500/15 px-2.5 py-1 font-bold text-fuchsia-200 hover:bg-fuchsia-500/25"
            >
              SEARCH
            </button>
            {activeSearch && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput("");
                  setActiveSearch("");
                }}
                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-slate-300 hover:text-white"
              >
                CLEAR
              </button>
            )}
            <select
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="rounded-lg border border-cyan-500/40 bg-slate-950 px-2 py-1 font-mono text-[9px] font-bold text-cyan-200 focus:border-cyan-400 focus:outline-none"
            >
              {COUNTRIES.map((c) => (
                <option key={`sel-${c.id}`} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-1 overflow-x-auto pb-0.5 font-mono text-[9px]">
            {COUNTRIES.slice(0, 8).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setCountry(c.id)}
                className={`shrink-0 rounded-md px-2 py-0.5 font-bold ${
                  country === c.id
                    ? "bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/50"
                    : "border border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
                }`}
              >
                {c.label}
              </button>
            ))}
          </div>

          {/* Nigerian Regional New-Release Filters (East, North, West, South) */}
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 font-mono text-[9px]">
            <span className="shrink-0 text-zinc-400 font-semibold">NG REGION:</span>
            {[
              { id: "", label: "All Nigeria" },
              { id: "Igbo Highlife Flavour Phyno", label: "East (Igbo/Highlife)" },
              { id: "Hausa Arewa Kannywood", label: "North (Arewa/Hausa)" },
              { id: "Yoruba Fuji Asake Wizkid", label: "West (Yoruba/Afrobeats)" },
              { id: "Port Harcourt Burna Boy Omah Lay", label: "South-South" },
            ].map((reg) => {
              const isAct = activeSearch === reg.id && country === "ng";
              return (
                <button
                  key={reg.label}
                  type="button"
                  onClick={() => {
                    setCountry("ng");
                    setSearchInput(reg.id);
                    setActiveSearch(reg.id);
                    setView("NEW_SONGS");
                  }}
                  className={`shrink-0 rounded-md px-2 py-0.5 font-bold transition ${
                    isAct
                      ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50"
                      : "border border-white/10 bg-white/5 text-zinc-300 hover:text-white"
                  }`}
                >
                  {reg.label}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1 overflow-x-auto pb-0.5 font-mono text-[9px]">
            {GENRES.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => setGenre(g)}
                className={`shrink-0 rounded-md px-2 py-0.5 font-bold ${
                  genre === g
                    ? "bg-fuchsia-500/25 text-fuchsia-200 ring-1 ring-fuchsia-400/50"
                    : "border border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
                }`}
              >
                {g}
              </button>
            ))}
            {loadingMusic && <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-fuchsia-300" />}
          </div>
        </div>
      ) : (
        <div className="mb-2 flex flex-wrap items-center gap-1.5 font-mono text-[9px]">
          {(["ALL", "LOCAL", "NAIJA", "INTL"] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setRadioScope(s);
                setRadioLimit(6);
              }}
              className={`rounded-md px-2 py-1 font-semibold ${
                radioScope === s
                  ? "bg-cyan-500/25 text-cyan-200 ring-1 ring-cyan-400/50"
                  : "border border-slate-800 bg-slate-950 text-slate-400 hover:text-white"
              }`}
            >
              {s === "LOCAL"
                ? `📍 ${(activeTown || activeState || "LOCAL").toUpperCase()} (${localRadioCount})`
                : s}
            </button>
          ))}
          <div className="relative flex-1 min-w-[150px]">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={radioSearch}
              onChange={(e) => {
                setRadioSearch(e.target.value);
                setRadioLimit(6);
              }}
              placeholder={`Search ${effectiveRadio.length} live FM stations...`}
              className="w-full rounded-lg border border-slate-700 bg-slate-950 py-1 pl-7 pr-2 text-[10px] text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
            />
          </div>
        </div>
      )}

      {/* TRACKS & NEW SONGS VIEW (Compact tiles with Play + Download!) */}
      {(view === "TRACKS" || view === "NEW_SONGS") && (
        <div className="space-y-2">
          <div className="grid max-h-[290px] grid-cols-1 content-start gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {(showAllMusic ? displayTracks : displayTracks.slice(0, 4)).map((t, idx) => {
              const playing = playingTrack?.id === t.id && trackPlaying;
              const downloadHref = t.previewUrl
                ? `/api/music/download?url=${encodeURIComponent(
                    t.previewUrl
                  )}&name=${encodeURIComponent(`${t.artist} - ${t.title}`)}`
                : "";
              return (
                <div
                  key={t.id}
                  onClick={() => toggleTrack(t)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => e.key === "Enter" && toggleTrack(t)}
                  className={`flex cursor-pointer items-center justify-between gap-2 rounded-xl border px-2.5 py-1.5 text-left transition ${
                    playing
                      ? "border-fuchsia-400/70 bg-fuchsia-500/15"
                      : "border-slate-800/80 bg-slate-950/75 hover:border-fuchsia-400/50"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="w-4 shrink-0 font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                      #{idx + 1}
                    </span>
                    {t.cover ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={t.cover}
                        alt={t.title}
                        className="h-9 w-9 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <Disc3 className="h-9 w-9 shrink-0 text-fuchsia-400" />
                    )}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">
                        {t.title}
                      </div>
                      <p className="truncate font-mono text-[9px] text-slate-400">
                        {t.artist} · <span className="text-cyan-300">Verified Track</span>
                        {t.releaseDate && (
                          <span className="ml-1 text-emerald-300">· {t.releaseDate}</span>
                        )}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    {downloadHref && (
                      <a
                        href={downloadHref}
                        onClick={(e) => e.stopPropagation()}
                        title={`Download ${t.title}`}
                        className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-emerald-300 hover:border-emerald-400"
                      >
                        <Download className="h-3 w-3" />
                      </a>
                    )}
                    <span className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-fuchsia-300">
                      {playing ? (
                        <Pause className="h-3 w-3 text-emerald-400" />
                      ) : (
                        <Play className="h-3 w-3" />
                      )}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
          {displayTracks.length > 4 && (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowAllMusic((s) => !s)}
                className="flex-1 whitespace-nowrap rounded-xl border border-slate-800 bg-slate-950/90 px-2.5 py-1.5 font-mono text-[10px] font-bold text-fuchsia-300 transition hover:border-fuchsia-400/50"
              >
                {showAllMusic
                  ? "Top 4 ▲"
                  : `All (${displayTracks.length}) ▼`}
              </button>
              <button
                type="button"
                disabled={loadingMoreMusic}
                onClick={() => void loadMoreSongs()}
                className="shrink-0 whitespace-nowrap rounded-xl border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 font-mono text-[10px] font-bold text-amber-200 transition hover:bg-amber-500/30 disabled:opacity-50"
              >
                {loadingMoreMusic ? "Loading..." : "+ Load More"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* PLAYLISTS VIEW (Click any playlist -> loads & plays its real tracks!) */}
      {view === "PLAYLISTS" && (
        <div className="flex flex-1 flex-col min-h-0 space-y-2">
          {activePlaylist ? (
            <>
              <div className="flex items-center justify-between rounded-xl border border-violet-400/40 bg-violet-500/10 px-3 py-1.5">
                <button
                  type="button"
                  onClick={() => setActivePlaylist(null)}
                  className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-violet-200 hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  BACK TO PLAYLISTS
                </button>
                <span className="truncate font-mono text-[10px] font-bold text-white">
                  {activePlaylist.title}
                </span>
              </div>
              <div className="grid flex-1 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
                {playlistTracks.map((t) => {
                  const playing = playingTrack?.id === t.id && trackPlaying;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => toggleTrack(t)}
                      className={`flex items-center justify-between gap-2 rounded-xl border p-2 text-left transition ${
                        playing
                          ? "border-fuchsia-400/70 bg-fuchsia-500/15"
                          : "border-slate-800/80 bg-slate-950/75 hover:border-fuchsia-400/50"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        {t.cover ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={t.cover} alt={t.title} className="h-9 w-9 rounded-lg object-cover" />
                        ) : (
                          <Disc3 className="h-9 w-9 text-violet-400" />
                        )}
                        <div className="min-w-0">
                          <div className="truncate text-xs font-bold text-white">{t.title}</div>
                          <div className="truncate font-mono text-[9px] text-slate-400">{t.artist}</div>
                        </div>
                      </div>
                      {playing ? (
                        <Pause className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <Play className="h-4 w-4 shrink-0 text-fuchsia-300" />
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          ) : (
            <div className="grid flex-1 grid-cols-1 gap-2 overflow-y-auto pr-1 sm:grid-cols-2">
              {playlists.slice(0, showAllMusic ? playlists.length : 4).map((pl) => (
                <button
                  key={pl.id}
                  type="button"
                  onClick={() => openPlaylist(pl)}
                  className="flex items-center gap-2.5 rounded-xl border border-slate-800/80 bg-slate-950/75 p-2.5 text-left transition hover:border-violet-400/60"
                >
                  {pl.cover ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={pl.cover}
                      alt={pl.title}
                      className="h-11 w-11 shrink-0 rounded-lg object-cover"
                    />
                  ) : (
                    <ListMusic className="h-11 w-11 shrink-0 text-violet-400" />
                  )}
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-white">
                      {pl.title}
                    </div>
                    <div className="truncate font-mono text-[9px] text-slate-400">
                      {pl.creator} · {pl.trackCount} tracks
                    </div>
                    <span className="mt-0.5 inline-block rounded bg-violet-500/15 px-1.5 py-0.2 font-mono text-[8px] text-violet-300">
                      Verified Playlist · OPEN & PLAY
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* LOCAL DEVICE MUSIC PLAYER */}
      {view === "LOCAL" && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  const scanned = await scanDeviceMediaFolder("audio");
                  if (scanned && scanned.length > 0) {
                    const added: DynamicTrack[] = scanned.map((f, i) => ({
                      id: `scan-${Date.now()}-${i}`,
                      title: f.name,
                      artist: `Folder: ${f.folder}`,
                      cover: "",
                      previewUrl: f.url,
                      source: "Local File",
                      genreTag: "DEVICE",
                      link: "",
                    }));
                    setLocalTracks((prev) => [...added, ...prev]);
                    onNotify?.("DEVICE SCAN COMPLETE", `Found ${added.length} songs on device`, "emerald");
                  }
                } catch {}
              }}
              className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25"
            >
              📁 SCAN DEVICE FOLDER
            </button>
            <label className="flex flex-1 cursor-pointer items-center justify-between rounded-xl border border-dashed border-cyan-500/40 bg-cyan-500/5 px-3 py-2 font-mono text-[10px] text-cyan-200 hover:bg-cyan-500/15">
              <span>Or pick MP3 / M4A / WAV files</span>
              <span className="inline-flex items-center gap-1 rounded bg-cyan-500/25 px-2.5 py-1 font-bold">
                <Upload className="h-3 w-3" />
                ADD SONGS
              </span>
              <input
                type="file"
                multiple
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  if (files.length === 0) return;
                  const added: DynamicTrack[] = files.map((f, idx) => ({
                    id: `local-${Date.now()}-${idx}`,
                    title: f.name.replace(/\.[^.]+$/, ""),
                    artist: "My Device",
                    cover: "",
                    previewUrl: URL.createObjectURL(f),
                    source: "Local File",
                    genreTag: "Local",
                    link: "",
                  }));
                  setLocalTracks((prev) => [...added, ...prev]);
                }}
              />
            </label>
          </div>
          {localTracks.length > 0 && (
            <input
              value={localSearch}
              onChange={(e) => setLocalSearch(e.target.value)}
              placeholder={`Search ${localTracks.length} songs on your device...`}
              className="w-full rounded-xl border border-slate-700/70 bg-slate-950/80 px-3 py-1.5 text-xs text-white placeholder-slate-500 outline-none focus:border-cyan-400"
            />
          )}
          <div className="grid max-h-[260px] grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {localTracks
              .filter((t) => !localSearch.trim() || `${t.title} ${t.artist}`.toLowerCase().includes(localSearch.toLowerCase()))
              .map((t, idx) => {
              const playing = playingTrack?.id === t.id && trackPlaying;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleTrack(t)}
                  className={`flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 text-left transition ${
                    playing
                      ? "border-cyan-400/70 bg-cyan-500/15"
                      : "border-slate-800/80 bg-slate-950/75 hover:border-cyan-400/50"
                  }`}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <span className="font-mono text-[10px] font-bold text-cyan-300">#{idx + 1}</span>
                    <div className="min-w-0">
                      <div className="truncate text-xs font-bold text-white">{t.title}</div>
                      <div className="font-mono text-[9px] text-slate-400">My Device Audio</div>
                    </div>
                  </div>
                  {playing ? (
                    <Pause className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <Play className="h-3.5 w-3.5 shrink-0 text-cyan-300" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* LIVE FM RADIO VIEW */}
      {view === "RADIO" && (
        <div className="flex flex-1 flex-col min-h-0 space-y-2">
          <div className="rounded-xl border border-emerald-500/35 bg-[#060a15] p-2.5">
            {activeRadio ? (
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
                <div className="flex min-w-0 items-center gap-2">
                  {radioState === "BUFFERING" ? (
                    <Loader2 className="h-4 w-4 shrink-0 animate-spin text-amber-300" />
                  ) : radioState === "ERROR" ? (
                    <AlertCircle className="h-4 w-4 shrink-0 text-rose-400" />
                  ) : (
                    <Radio className="h-4 w-4 shrink-0 animate-pulse text-emerald-400" />
                  )}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="truncate font-sans text-xs font-semibold text-white">
                        {activeRadio.name}
                      </span>
                      {radioState === "ON_AIR" && !radioPaused && (
                        <span className="inline-flex items-end gap-0.5 h-3" aria-hidden="true">
                          <span className="w-0.5 h-1.5 bg-emerald-400 animate-pulse rounded-full" />
                          <span className="w-0.5 h-3 bg-emerald-300 animate-bounce rounded-full" />
                          <span className="w-0.5 h-2 bg-cyan-400 animate-pulse rounded-full" />
                          <span className="w-0.5 h-2.5 bg-emerald-400 animate-bounce rounded-full" />
                        </span>
                      )}
                      <span className="font-mono text-[10px] text-emerald-300">
                        {radioPaused ? "Paused" : radioState === "ON_AIR" ? "Live" : radioState}
                      </span>
                    </div>
                    <p className="truncate font-sans text-[11px] text-zinc-400">
                      {activeRadio.country} · {activeRadio.state} · {activeRadio.bitrate}kbps
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (filteredRadio.length === 0) return;
                      const idx = filteredRadio.findIndex((r) => r.id === activeRadio.id);
                      const prev = filteredRadio[(idx - 1 + filteredRadio.length) % filteredRadio.length];
                      if (prev) {
                        setRadioPaused(false);
                        toggleRadio(prev);
                      }
                    }}
                    className="rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-300 hover:text-white"
                    title="Previous radio station"
                  >
                    <SkipBack className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const el = audioRef.current;
                      if (!el) return;
                      if (el.paused) {
                        el.play().catch(() => {});
                        setRadioPaused(false);
                      } else {
                        el.pause();
                        setRadioPaused(true);
                      }
                    }}
                    className="rounded-lg border border-emerald-400/60 bg-emerald-500/20 p-1.5 text-emerald-200 hover:bg-emerald-500/35"
                    title={radioPaused ? "Play radio" : "Pause radio"}
                  >
                    {radioPaused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (filteredRadio.length === 0) return;
                      const idx = filteredRadio.findIndex((r) => r.id === activeRadio.id);
                      const next = filteredRadio[(idx + 1) % filteredRadio.length];
                      if (next) {
                        setRadioPaused(false);
                        toggleRadio(next);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2 py-1 font-mono text-[9px] font-bold text-cyan-200 hover:bg-cyan-500/30"
                    title="Switch to next radio station"
                  >
                    <SkipForward className="h-3 w-3" /> NEXT
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (!audioRef.current) return;
                      audioRef.current.muted = !radioMuted;
                      setRadioMuted((m) => !m);
                    }}
                    className="rounded-lg border border-slate-700 bg-slate-900 p-1.5"
                    title={radioMuted ? "Unmute" : "Mute"}
                  >
                    {radioMuted || audioVolume === 0 ? (
                      <VolumeX className="h-3.5 w-3.5 text-rose-400" />
                    ) : (
                      <Volume2 className="h-3.5 w-3.5 text-emerald-400" />
                    )}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={radioMuted ? 0 : audioVolume}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      if (audioRef.current) {
                        audioRef.current.volume = val;
                        audioRef.current.muted = val === 0;
                      }
                      setAudioVolume(val);
                      setRadioMuted(val === 0);
                    }}
                    aria-label="Radio volume"
                    className="h-1.5 w-14 sm:w-20 cursor-pointer accent-emerald-400"
                  />
                  <button
                    type="button"
                    onClick={() => setMirrorOpen(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-500/45 bg-fuchsia-500/20 px-2 py-1 font-mono text-[9px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/35"
                    title="Mirror live radio to another device over local hotspot"
                  >
                    <Wifi className="h-3 w-3" /> MIRROR
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRadioPaused(false);
                      toggleRadio(activeRadio);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-2 py-1 font-mono text-[9px] font-bold text-rose-300 hover:bg-rose-500/30"
                  >
                    <X className="h-3 w-3" /> CLOSE
                  </button>
                </div>
              </div>
            ) : (
              <p className="font-mono text-[10px] text-slate-400">
                📻 ALL STATIONS PRE-VERIFIED LIVE — TAP TO LISTEN
              </p>
            )}
          </div>

          <div className="flex flex-wrap gap-1 font-mono text-[9px]">
            {[
              { id: "ALL", label: "All FM", tag: "" },
              { id: "AFROBEATS", label: "Afrobeats", tag: "afrobeats" },
              { id: "NEWS", label: "News & Talk", tag: "news" },
              { id: "SPORTS", label: "Sports", tag: "sports" },
              { id: "GOSPEL", label: "Gospel", tag: "gospel" },
              { id: "HIPHOP", label: "Hip-Hop", tag: "hiphop" },
              { id: "JAZZ", label: "Jazz & Chill", tag: "jazz" },
              { id: "REGGAE", label: "Reggae", tag: "reggae" },
            ].map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setRadioCategory(cat.id);
                  if (cat.tag) {
                    fetch(`/api/radio-global?tag=${encodeURIComponent(cat.tag)}`)
                      .then((r) => (r.ok ? r.json() : null))
                      .then((d: { ok?: boolean; stations?: RadioStationItem[] } | null) => {
                        if (d?.ok && Array.isArray(d.stations) && d.stations.length > 0) {
                          setGlobalRadio((prev) => {
                            const seen = new Set(prev.map((x) => x.url));
                            return [...prev, ...d.stations!.filter((x) => !seen.has(x.url))];
                          });
                        }
                      })
                      .catch(() => {});
                  }
                }}
                className={`rounded-md px-2 py-0.5 font-bold transition ${
                  radioCategory === cat.id
                    ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50"
                    : "border border-white/10 bg-white/5 text-slate-400 hover:text-white"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          <div className="grid max-h-[280px] grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
            {filteredRadio.slice(0, radioLimit).map((st) => {
              const playing = activeRadio?.id === st.id;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => toggleRadio(st)}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition ${
                    playing
                      ? "border-emerald-400/60 bg-emerald-500/15"
                      : "border-slate-800/80 bg-slate-950/75 hover:border-emerald-400/40"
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
                    <span className="font-mono text-[9px] text-slate-400">
                      {st.country} · {st.state}
                    </span>
                  </div>
                  <span className="shrink-0 rounded bg-slate-900 px-2 py-0.5 font-mono text-[9px] text-emerald-300">
                    {playing ? "LIVE" : `${st.bitrate}k`}
                  </span>
                </button>
              );
            })}
          </div>
          {(filteredRadio.length > radioLimit || radioLimit > 6) && (
            <div className="flex flex-wrap gap-2">
              {filteredRadio.length > radioLimit && (
                <button
                  type="button"
                  onClick={() => setRadioLimit((l) => l + 20)}
                  className="flex-1 rounded-xl border border-slate-800 bg-slate-950/90 py-1.5 font-mono text-[10px] font-bold text-emerald-300 hover:border-emerald-400/50"
                >
                  LOAD MORE STATIONS ({Math.min(radioLimit, filteredRadio.length)} / {filteredRadio.length}) ▼
                </button>
              )}
              {radioLimit > 6 && (
                <button
                  type="button"
                  onClick={() => setRadioLimit(6)}
                  className="rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-1.5 font-mono text-[10px] font-bold text-slate-300 hover:border-emerald-400/50 hover:text-white"
                >
                  COLLAPSE TO 6 ▲
                </button>
              )}
            </div>
          )}
        </div>
      )}
      <LiveMirrorModal
        open={mirrorOpen}
        onClose={() => setMirrorOpen(false)}
        mediaRef={audioRef}
        mediaTitle={playingTrack ? `${playingTrack.title} — ${playingTrack.artist}` : activeRadio?.name || "Audio Stream"}
        mediaKind={playingTrack ? "music" : "radio"}
      />
    </div>
  );
}
