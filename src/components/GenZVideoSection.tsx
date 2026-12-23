"use client";

import Hls from "hls.js";
import { AlertCircle, Film, Loader2, Maximize2, Search, Tv, Upload } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ReaderTarget } from "./InAppReaderModal";
import { scanDeviceMediaFolder } from "@/lib/device-media-scan";
import { activateLockScreenMedia, setLockScreenPlaybackState } from "@/lib/media-session-lock";

export interface TvChannelItem {
  name: string;
  logo: string;
  group: string;
  url: string;
  externalUrl?: string;
  isLocalState?: boolean;
  scope: "NAIJA" | "INTL";
  country: string;
}

export function GenZVideoSection({
  tvChannels,
  nollywoodFeed,
  activeState,
  activeTown,
  onOpenReader,
  onNotify,
}: {
  tvChannels: TvChannelItem[];
  nollywoodFeed: Array<{ title: string; url: string }>;
  activeState?: string;
  activeTown?: string;
  onOpenReader: (target: ReaderTarget) => void;
  onNotify?: (title: string, body: string, accent: "cyan") => void;
}) {
  const [scope, setScope] = useState<"ALL" | "LOCAL_TV" | "NAIJA" | "NEWS" | "SPORTS" | "MUSIC" | "MY_VIDEOS">("ALL");
  const [localStateTvs, setLocalStateTvs] = useState<TvChannelItem[]>([]);
  const [localVideos, setLocalVideos] = useState<TvChannelItem[]>([]);
  const [tvSearch, setTvSearch] = useState("");
  const [tvLimit, setTvLimit] = useState(20);
  const [activeTv, setActiveTv] = useState<TvChannelItem | null>(null);
  const [tvState, setTvState] = useState<"IDLE" | "BUFFERING" | "LIVE" | "ERROR">(
    "IDLE"
  );
  const [offlineUrls, setOfflineUrls] = useState<Record<string, boolean>>({});
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const t = activeTown || activeState || "Onitsha";
    const s = activeState || "Anambra";
    fetch(`/api/local-media?town=${encodeURIComponent(t)}&state=${encodeURIComponent(s)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((d: { tvStations?: TvChannelItem[] } | null) => {
        if (d?.tvStations?.length) setLocalStateTvs(d.tvStations);
        else setLocalStateTvs([]);
      })
      .catch(() => {});
  }, [activeTown, activeState]);

  const effectiveTv = useMemo(() => {
    const seen = new Set<string>();
    const merged: TvChannelItem[] = [];
    for (const c of [...localStateTvs, ...tvChannels]) {
      const key = c.url || c.externalUrl || c.name;
      if (!key || seen.has(key)) continue;
      seen.add(key);
      merged.push(c);
    }
    return merged;
  }, [localStateTvs, tvChannels]);

  const localTvCount = useMemo(() => {
    const stLower = (activeState ?? "").toLowerCase();
    const twLower = (activeTown ?? "").toLowerCase();
    return effectiveTv.filter((c) => {
      if (c.isLocalState) return true;
      const hay = `${c.name} ${c.group} ${c.country}`.toLowerCase();
      return (twLower && hay.includes(twLower)) || (stLower && hay.includes(stLower));
    }).length;
  }, [effectiveTv, activeState, activeTown]);

  const filteredTv = useMemo(() => {
    const q = tvSearch.trim().toLowerCase();
    if (scope === "MY_VIDEOS") {
      return q ? localVideos.filter((v) => v.name.toLowerCase().includes(q)) : localVideos;
    }
    const stLower = (activeState ?? "").toLowerCase();
    const twLower = (activeTown ?? "").toLowerCase();
    const isLocalMatch = (c: TvChannelItem) => {
      if (c.isLocalState) return true;
      const hay = `${c.name} ${c.group} ${c.country}`.toLowerCase();
      return Boolean((twLower && hay.includes(twLower)) || (stLower && hay.includes(stLower)));
    };
    const list = effectiveTv.filter((c) => {
      if (scope === "LOCAL_TV" && !isLocalMatch(c)) return false;
      if (scope === "NAIJA" && c.scope !== "NAIJA") return false;
      if (scope === "NEWS" && !/news/i.test(`${c.group} ${c.country} ${c.name}`)) return false;
      if (scope === "SPORTS" && !/sport|football|soccer|red bull/i.test(`${c.group} ${c.country} ${c.name}`)) return false;
      if (scope === "MUSIC" && !/music|trace|mtv|afro/i.test(`${c.group} ${c.country} ${c.name}`)) return false;
      if (q) {
        return (
          c.name.toLowerCase().includes(q) ||
          c.country.toLowerCase().includes(q) ||
          c.group.toLowerCase().includes(q)
        );
      }
      return true;
    });
    const score = (c: TvChannelItem) => {
      if (isLocalMatch(c)) return 3;
      if (c.scope === "NAIJA") return 2;
      return 1;
    };
    return [...list].sort((a, b) => score(b) - score(a));
  }, [effectiveTv, localVideos, scope, tvSearch, activeState, activeTown]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !activeTv) return;

    if (activeTv.externalUrl && !activeTv.url.includes(".m3u8")) {
      setTvState("LIVE");
      onOpenReader({
        title: activeTv.name,
        source: activeTv.group || "Local State TV",
        url: activeTv.externalUrl,
      });
      return;
    }

    let hls: Hls | null = null;
    let triedProxy = false;
    setTvState("BUFFERING");

    const loadStream = (streamUrl: string) => {
      if (hls) {
        hls.destroy();
        hls = null;
      }
      if (Hls.isSupported() && streamUrl.includes(".m3u8")) {
        hls = new Hls({ enableWorker: true, manifestLoadingTimeOut: 7000 });
        hls.loadSource(streamUrl);
        hls.attachMedia(video);
        hls.on(Hls.Events.MANIFEST_PARSED, () => {
          video
            .play()
            .then(() => {
              setTvState("LIVE");
              activateLockScreenMedia({
                title: activeTv.name,
                artist: activeTv.group || "Naija Pulse Live TV",
                album: "Naija Pulse OS · Lock-Screen Stream",
                artwork: activeTv.logo,
                onPlay: () => {
                  void video.play();
                  setLockScreenPlaybackState("playing");
                },
                onPause: () => {
                  video.pause();
                  setLockScreenPlaybackState("paused");
                },
              });
              onNotify?.("TV STREAM LIVE", `Now watching ${activeTv.name} · Lock-screen audio ready`, "cyan");
            })
            .catch(() => setTvState("LIVE"));
        });
        hls.on(Hls.Events.ERROR, (_e, err) => {
          if (err.fatal) {
            if (!triedProxy) {
              triedProxy = true;
              loadStream(`/api/stream-proxy?url=${encodeURIComponent(activeTv.url)}`);
            } else {
              setTvState("ERROR");
              setOfflineUrls((prev) => ({ ...prev, [activeTv.url]: true }));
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
              loadStream(`/api/stream-proxy?url=${encodeURIComponent(activeTv.url)}`);
            } else {
              setTvState("ERROR");
              setOfflineUrls((prev) => ({ ...prev, [activeTv.url]: true }));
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

  return (
    <div className="bento-card flex h-[470px] flex-col rounded-2xl p-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-1.5">
            <Tv className="h-4 w-4 text-cyan-400" />
            <span className="font-mono text-xs font-bold tracking-wider text-cyan-300 uppercase">
              LIVE TV & VIDEO STREAM
            </span>
            <span className="rounded bg-cyan-500/15 px-1.5 py-0.5 font-mono text-[8px] text-cyan-200">
              ENGINE: HLS.JS + IPTV-ORG
            </span>
          </div>
          <p className="text-[10px] text-slate-400">
            Nigerian + Global News TV & Nollywood/Viral Video Pulse
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2 top-1/2 h-3 w-3 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={tvSearch}
              onChange={(e) => {
                setTvSearch(e.target.value);
                setTvLimit(20);
              }}
              placeholder={`Search ${effectiveTv.length} TV channels...`}
              className="w-40 rounded-lg border border-slate-700 bg-slate-950 py-1 pl-7 pr-2 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <div className="flex flex-wrap rounded-lg border border-slate-800 bg-slate-950 p-0.5 font-mono text-[9px]">
            {(["ALL", "LOCAL_TV", "NAIJA", "NEWS", "SPORTS", "MUSIC", "MY_VIDEOS"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setScope(s);
                  setTvLimit(20);
                }}
                className={`rounded-md px-2 py-0.5 font-semibold ${
                  scope === s
                    ? "bg-cyan-500/25 text-cyan-200"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {s === "LOCAL_TV"
                  ? `📍 ${(activeTown || activeState || "LOCAL").toUpperCase()} (${localTvCount})`
                  : s === "MY_VIDEOS"
                  ? `MY VIDEOS (${localVideos.length})`
                  : s}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 16:9 Cinema TV Display */}
      <div className="relative overflow-hidden rounded-2xl border border-cyan-500/35 bg-black">
        {activeTv ? (
          <>
            <div className="relative aspect-video max-h-48 w-full bg-black">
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
                    {activeTv.name} stream offline — pick another channel below.
                  </p>
                </div>
              )}
            </div>
            <div className="flex items-center justify-between bg-slate-950 px-3 py-1 font-mono text-[10px]">
              <span className="text-cyan-300">
                📺 {activeTv.name} ({activeTv.country}) · {tvState}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => videoRef.current?.requestPictureInPicture?.().catch(() => {})}
                  className="inline-flex items-center gap-1 text-cyan-300 hover:text-white"
                  title="Pop out mini floating video"
                >
                  PIP
                </button>
                <button
                  type="button"
                  onClick={() => videoRef.current?.requestFullscreen?.()}
                  className="inline-flex items-center gap-1 text-slate-300 hover:text-white"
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
                  className="text-rose-300"
                >
                  CLOSE
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex h-16 items-center justify-between px-4 font-mono text-[10px] text-slate-300">
            <span>📺 SELECT A NIGERIAN OR GLOBAL TV CHANNEL TO WATCH LIVE</span>
            <span className="text-cyan-300">{filteredTv.length} CHANNELS</span>
          </div>
        )}
      </div>

      {scope === "MY_VIDEOS" && (
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              try {
                const scanned = await scanDeviceMediaFolder("video");
                if (scanned && scanned.length > 0) {
                  const added: TvChannelItem[] = scanned.map((f) => ({
                    name: f.name,
                    logo: "",
                    group: f.folder,
                    url: f.url,
                    scope: "NAIJA",
                    country: "DEVICE",
                  }));
                  setLocalVideos((prev) => [...added, ...prev]);
                  setActiveTv(added[0]);
                  onNotify?.("DEVICE VIDEOS SCANNED", `Found ${added.length} videos on device`, "cyan");
                }
              } catch {}
            }}
            className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3 py-2 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/25"
          >
            📁 SCAN DEVICE FOLDER
          </button>
          <label className="flex flex-1 cursor-pointer items-center justify-between rounded-xl border border-dashed border-cyan-500/40 bg-cyan-500/5 px-3 py-2 font-mono text-[10px] text-cyan-200 hover:bg-cyan-500/15">
            <span>Or pick MP4 / WebM / MOV files</span>
            <span className="inline-flex items-center gap-1 rounded bg-cyan-500/25 px-2 py-1 font-bold">
              <Upload className="h-3 w-3" />
              ADD VIDEOS
            </span>
            <input
              type="file"
              multiple
              accept="video/*"
              className="hidden"
              onChange={(e) => {
                const files = Array.from(e.target.files ?? []);
                if (files.length === 0) return;
                const added: TvChannelItem[] = files.map((f) => ({
                  name: f.name.replace(/\.[^.]+$/, ""),
                  logo: "",
                  group: "My Device Video",
                  url: URL.createObjectURL(f),
                  scope: "NAIJA",
                  country: "LOCAL",
                }));
                setLocalVideos((prev) => [...added, ...prev]);
                setActiveTv(added[0]);
              }}
            />
          </label>
        </div>
      )}

      {/* Channels + Nollywood Video Buzz (Paginated for 1,200+ channels) */}
      <div className="mt-2.5 grid flex-1 grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
        {filteredTv.slice(0, tvLimit).map((ch, idx) => (
          <button
            key={`${ch.name}-${idx}`}
            type="button"
            onClick={() => setActiveTv(ch)}
            className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-left transition ${
              activeTv?.url === ch.url
                ? "border-cyan-400/60 bg-cyan-500/15"
                : "border-slate-800/80 bg-slate-950/75 hover:border-cyan-400/40"
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0 pr-2">
              <img
                src={ch.logo || "/icon.svg"}
                alt={ch.name}
                loading="lazy"
                onError={(e) => {
                  (e.currentTarget as HTMLImageElement).src = "/icon.svg";
                }}
                className="h-8 w-8 shrink-0 rounded-lg border border-slate-700 bg-slate-900 object-cover"
              />
              <div className="min-w-0">
                <div className="truncate text-xs font-semibold text-white">
                  {ch.name}
                </div>
                <div className="truncate font-mono text-[9px] text-slate-400">
                  {ch.country} · {ch.group}
                </div>
              </div>
            </div>
            <span className={`shrink-0 rounded px-2 py-0.5 font-mono text-[9px] ${
              offlineUrls[ch.url]
                ? "bg-rose-500/20 text-rose-300"
                : activeTv?.url === ch.url && tvState === "LIVE"
                ? "bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-400/50"
                : "bg-slate-900 text-cyan-300"
            }`}>
              {offlineUrls[ch.url]
                ? "OFFLINE"
                : activeTv?.url === ch.url && tvState === "LIVE"
                ? "● LIVE"
                : activeTv?.url === ch.url && tvState === "BUFFERING"
                ? "LOADING..."
                : "WATCH"}
            </span>
          </button>
        ))}

      </div>
      {filteredTv.length > tvLimit && (
        <button
          type="button"
          onClick={() => setTvLimit((l) => l + 40)}
          className="mt-2 w-full rounded-xl border border-slate-800 bg-slate-950/90 py-1.5 font-mono text-[10px] font-bold text-cyan-300 transition hover:border-cyan-400/50"
        >
          LOAD MORE CHANNELS ({tvLimit} / {filteredTv.length}) ▼
        </button>
      )}
    </div>
  );
}
