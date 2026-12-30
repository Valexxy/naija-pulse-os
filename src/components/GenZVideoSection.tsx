"use client";

import Hls from "hls.js";
import { get as idbGet, set as idbSet } from "idb-keyval";
import { AlertCircle, Circle, Download, ExternalLink, Film, Globe, Loader2, Maximize2, Pause, Play, RotateCcw, RotateCw, Search, SkipForward, Square, Trash2, Trophy, Tv, Upload, Volume2, VolumeX, Wifi, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ReaderTarget } from "./InAppReaderModal";
import { LiveMirrorModal } from "./LiveMirrorModal";
import { TvEpgStrip } from "./TvEpgStrip";
import { scanDeviceMediaFolder } from "@/lib/device-media-scan";
import { activateLockScreenMedia, releaseScreenWakeLock, requestScreenWakeLock, setLockScreenPlaybackState } from "@/lib/media-session-lock";
import { pulseBus } from "@/lib/pulse-event-bus";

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

const FOOTBALL_PLATFORMS: Record<
  string,
  Array<{ name: string; url: string; note: string }>
> = {
  "Nigeria & Africa": [
    { name: "SportyTV (Free-to-Air)", url: "https://sporty.com/", note: "Free-to-air EPL, Serie A & Intl fixtures" },
    { name: "FIFA+", url: "https://www.plus.fifa.com/", note: "Free global leagues, youth & women's" },
    { name: "CAF TV (Official YouTube)", url: "https://www.youtube.com/@CAF_Online", note: "African qualifiers & highlights" },
    { name: "Red Bull TV", url: "https://www.redbull.com/int-en/channels", note: "Free global motorsport & action sports" },
  ],
  "Global / Multi-Region": [
    { name: "DAZN", url: "https://www.dazn.com/", note: "European leagues & UEFA" },
    { name: "Prime Video Sports", url: "https://www.amazon.co.uk/gp/video/sports", note: "UCL & domestic (UK/DE/IT/FR)" },
    { name: "Apple TV (MLS)", url: "https://tv.apple.com/us/channel/mls/tvs.sbd.7000", note: "Every MLS match globally" },
    { name: "YouTube Official Sports", url: "https://www.youtube.com/channel/UCVDTKYExRDyv4k449OAkHqQ", note: "CazéTV, Serie A & club streams" },
  ],
  "UK & Ireland": [
    { name: "BBC iPlayer", url: "https://www.bbc.co.uk/iplayer", note: "Free FA Cup & highlights (UK)" },
    { name: "ITVX", url: "https://www.itv.com/", note: "Free FA Cup & internationals (UK)" },
    { name: "Channel 4 Sport", url: "https://www.channel4.com/categories/sport", note: "Free-to-air UK live sport" },
  ],
  "US & Canada": [
    { name: "Peacock", url: "https://www.peacocktv.com/sports/premier-league", note: "Premier League (US)" },
    { name: "Paramount+", url: "https://www.paramountplus.com/browse/sports/", note: "UCL, UEL, Serie A & EFL (US)" },
    { name: "ESPN+", url: "https://plus.espn.com/", note: "LaLiga, Bundesliga, FA Cup (US)" },
    { name: "Sportsnet+ / OneSoccer", url: "https://www.sportsnetplus.ca/", note: "Canada primary football" },
  ],
  "Europe & MENA": [
    { name: "beIN SPORTS CONNECT", url: "https://connect.beinsports.com/", note: "MENA & global rights" },
    { name: "TOD", url: "https://www.tod.tv/en/new-on-tod", note: "Middle East & North Africa" },
  ],
  "Asia-Pacific": [
    { name: "Disney+ Hotstar / JioCinema", url: "https://www.hotstar.com/", note: "India sports & leagues" },
    { name: "Stan / Optus / Kayo", url: "https://sport.optus.com.au/", note: "Australia live football" },
  ],
};

const TV_SUBSECTIONS: Record<string, Array<{ id: string; label: string }>> = {
  ALL: [
    { id: "ALL", label: "All Channels" },
    { id: "MOVIES_ALL", label: "🎬 Movies" },
    { id: "MBC_ALL", label: "🌟 MBC Network" },
    { id: "LIVE_NEWS", label: "📰 Live News" },
    { id: "LIVE_SPORTS", label: "⚽ Sports" },
  ],
  LOCAL_TV: [
    { id: "ALL", label: "All Local" },
    { id: "STATE_BROADCAST", label: "📍 State & Regional" },
    { id: "LOCAL_NEWS", label: "📰 Local News" },
  ],
  NAIJA: [
    { id: "ALL", label: "All Naija" },
    { id: "NAIJA_NTA", label: "🏛️ NTA & State TV" },
    { id: "NAIJA_LAGOS", label: "🏙️ Lagos / Abuja" },
    { id: "NAIJA_ENT", label: "🎭 Nollywood & Ent" },
  ],
  MOVIES: [
    { id: "ALL", label: "All Movie TV" },
    { id: "HOLLYWOOD", label: "🎬 Hollywood Blockbusters" },
    { id: "INDIAN", label: "🇮🇳 Indian / Bollywood" },
    { id: "KOREAN", label: "🇰🇷 Korean / K-Drama" },
    { id: "CHINESE", label: "🇨🇳 Chinese / Kung Fu" },
    { id: "NOLLYWOOD", label: "🇳🇬 Nollywood & Africa" },
  ],
  MBC: [
    { id: "ALL", label: "All MBC" },
    { id: "MBC_MOVIES", label: "🎬 MBC 2 / Max / Action / Bollywood" },
    { id: "MBC_DRAMA", label: "🎭 MBC Drama & Masr" },
    { id: "MBC_KIDS", label: "🌟 MBC 1 / 3 / 4 & Persia" },
  ],
  NEWS: [
    { id: "ALL", label: "All News" },
    { id: "NEWS_NG", label: "🇳🇬 Nigerian News" },
    { id: "NEWS_GLOBAL", label: "🌍 Global / UK / US" },
    { id: "NEWS_BIZ", label: "💼 Business & Tech" },
  ],
  SPORTS: [
    { id: "ALL", label: "All Sports" },
    { id: "SPORTS_FOOTBALL", label: "⚽ Football & Soccer" },
    { id: "SPORTS_COMBAT", label: "🥊 Combat & Racing" },
  ],
  MUSIC: [
    { id: "ALL", label: "All Music" },
    { id: "MUSIC_AFRO", label: "🇳🇬 Afrobeats & Urban" },
    { id: "MUSIC_GLOBAL", label: "🌍 Global Hits" },
  ],
  COMEDY: [
    { id: "ALL", label: "All Comedy" },
  ],
  DOCU: [
    { id: "ALL", label: "All Docu & Sci" },
    { id: "DOCU_ONLY", label: "🎥 Documentaries" },
    { id: "SCI_EDU", label: "🔬 Science & Edu" },
  ],
  KIDS: [
    { id: "ALL", label: "All Kids & Anime" },
    { id: "KIDS_ONLY", label: "🧸 Kids & Cartoons" },
    { id: "ANIME_ONLY", label: "⚡ Animation / Anime" },
  ],
  LIFESTYLE: [
    { id: "ALL", label: "All Lifestyle" },
    { id: "FOOD_ONLY", label: "🍲 Food & Cooking" },
    { id: "FASHION_TRAVEL", label: "✨ Fashion & Travel" },
  ],
  FAITH: [
    { id: "ALL", label: "All Faith & Gospel" },
  ],
};

const FAST_FTA_MOVIE_GUIDE: Array<{
  category: string;
  channels: Array<{ name: string; platform: string; lang: string; url: string }>;
}> = [
  {
    category: "🎬 Official Free Hollywood & Blockbuster FAST Platforms",
    channels: [
      { name: "Pluto TV Movies", platform: "Official FAST (Free Ad-Supported)", lang: "English Blockbusters", url: "https://pluto.tv/" },
      { name: "Plex Live TV & Movies", platform: "Official FAST (Global)", lang: "English Cinema & Action", url: "https://watch.plex.tv/" },
      { name: "Tubi Free Movies", platform: "Official FAST (Licensed)", lang: "Hollywood & Action", url: "https://tubitv.com/" },
      { name: "MBC 2 / MBC Max / MBC Action", platform: "Free-to-Air / Public HLS", lang: "English Audio + Subtitles", url: "https://shahid.mbc.net/" },
    ],
  },
  {
    category: "🇮🇳 Official Indian / Bollywood Free-to-Air",
    channels: [
      { name: "B4U Movies / B4U Kadak", platform: "Free-to-Air / IPTV-org HLS", lang: "Hindi / English Subtitles", url: "https://b4unetwork.com/" },
      { name: "MBC Bollywood", platform: "Free-to-Air / Public HLS", lang: "Bollywood Cinema", url: "https://shahid.mbc.net/" },
      { name: "Rakuten TV Bollywood & Cinema", platform: "Official FAST (Free)", lang: "English / International", url: "https://www.rakuten.tv/" },
    ],
  },
  {
    category: "🇰🇷 Official Korean / K-Drama Free-to-Air",
    channels: [
      { name: "KBS World", platform: "South Korea Public Broadcaster", lang: "English Subtitled K-Drama", url: "https://www.kbsworld.co.kr/" },
      { name: "Arirang TV", platform: "South Korea Public FTA", lang: "100% English Korean Culture", url: "https://www.arirang.com/" },
      { name: "Rakuten Viki (Free Tier)", platform: "Official Licensed K-Drama", lang: "English Subtitled", url: "https://www.viki.com/" },
    ],
  },
  {
    category: "🇨🇳 Official Chinese & Martial Arts Free-to-Air",
    channels: [
      { name: "CCTV-6 / Chinese Cinema FTA", platform: "Public Broadcast / IPTV-org HLS", lang: "Chinese Cinema & Action", url: "https://tv.cctv.com/" },
      { name: "Pluto TV Martial Arts", platform: "Official FAST (Free)", lang: "English Dubbed Kung Fu", url: "https://pluto.tv/" },
      { name: "CGTN Documentary", platform: "Public Broadcaster FTA", lang: "100% English Culture & History", url: "https://www.cgtn.com/" },
    ],
  },
];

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
  const [scope, setScope] = useState<"ALL" | "LOCAL_TV" | "NAIJA" | "MOVIES" | "MBC" | "NEWS" | "SPORTS" | "MUSIC" | "COMEDY" | "DOCU" | "KIDS" | "LIFESTYLE" | "FAITH" | "MY_VIDEOS">("ALL");
  const [subScope, setSubScope] = useState<string>("ALL");
  const [countryFilter, setCountryFilter] = useState<string>("ALL");
  const [showFootballPlatforms, setShowFootballPlatforms] = useState(false);
  const [showDigitalBoxGuide, setShowDigitalBoxGuide] = useState(false);
  const [footballRegion, setFootballRegion] = useState<string>("Nigeria & Africa");
  const [localStateTvs, setLocalStateTvs] = useState<TvChannelItem[]>([]);
  const [localVideos, setLocalVideos] = useState<TvChannelItem[]>([]);
  const [tvSearch, setTvSearch] = useState("");
  const [tvLimit, setTvLimit] = useState(6);
  const [activeTv, setActiveTv] = useState<TvChannelItem | null>(null);
  const [tvState, setTvState] = useState<"IDLE" | "BUFFERING" | "LIVE" | "ERROR">(
    "IDLE"
  );
  const [offlineUrls, setOfflineUrls] = useState<Record<string, boolean>>({});
  const [isPaused, setIsPaused] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(1);
  const [mirrorOpen, setMirrorOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [offlineClips, setOfflineClips] = useState<
    Array<{ id: string; name: string; country: string; durationSec: number; recordedAt: string; blob: Blob; url: string }>
  >([]);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recChunksRef = useRef<Blob[]>([]);
  const recTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    idbGet<Array<{ id: string; name: string; country: string; durationSec: number; recordedAt: string; blob: Blob }>>("np_offline_tv_dvr_v1")
      .then((saved) => {
        if (Array.isArray(saved) && saved.length > 0) {
          setOfflineClips(saved.map((c) => ({ ...c, url: URL.createObjectURL(c.blob) })));
        }
      })
      .catch(() => {});
  }, []);

  const stopDvrRecording = () => {
    if (recTimerRef.current) {
      clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const startDvrRecording = () => {
    const video = videoRef.current as (HTMLVideoElement & { captureStream?: () => MediaStream; mozCaptureStream?: () => MediaStream }) | null;
    if (!video || !activeTv) return;
    try {
      const stream = video.captureStream?.() ?? video.mozCaptureStream?.();
      if (!stream) {
        toast.error("Browser does not support live stream capture on this device.");
        return;
      }
      const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus")
        ? "video/webm;codecs=vp8,opus"
        : "video/webm";
      const rec = new MediaRecorder(stream, { mimeType: mime });
      recChunksRef.current = [];
      const startedAt = Date.now();
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) recChunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const blob = new Blob(recChunksRef.current, { type: mime });
        if (blob.size < 1024) {
          toast.error("Recording was empty — try playing via proxy or another channel.");
          return;
        }
        const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
        const clipMeta = {
          id: `dvr-${Date.now()}`,
          name: `${activeTv.name} (${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })})`,
          country: activeTv.country || "DVR",
          durationSec,
          recordedAt: new Date().toLocaleString(),
          blob,
        };
        const clipWithUrl = { ...clipMeta, url: URL.createObjectURL(blob) };
        setOfflineClips((prev) => {
          const next = [clipWithUrl, ...prev].slice(0, 15);
          void idbSet("np_offline_tv_dvr_v1", next.map(({ url: _u, ...rest }) => rest)).catch(() => {});
          return next;
        });
        toast.success(`Saved ${durationSec}s to Offline DVR Vault!`);
      };
      rec.start(1000);
      recorderRef.current = rec;
      setRecSeconds(0);
      setIsRecording(true);
      recTimerRef.current = setInterval(() => setRecSeconds((s) => s + 1), 1000);
      toast.success(`Recording ${activeTv.name} for offline viewing...`);
    } catch {
      toast.error("Broadcaster blocks direct browser capture (CORS) — try Pause/Buffer or another FTA channel.");
    }
  };

  const closeTv = () => {
    if (isRecording) stopDvrRecording();
    setActiveTv(null);
    setTvState("IDLE");
    setIsPaused(false);
  };

  const nextTvChannel = () => {
    if (filteredTv.length === 0) return;
    const curIdx = activeTv ? filteredTv.findIndex((c) => c.url === activeTv.url) : -1;
    for (let offset = 1; offset <= filteredTv.length; offset++) {
      const cand = filteredTv[(curIdx + offset) % filteredTv.length];
      if (!offlineUrls[cand.url]) {
        setActiveTv(cand);
        return;
      }
    }
    setActiveTv(filteredTv[(curIdx + 1) % filteredTv.length]);
  };

  const togglePausePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play();
      setIsPaused(false);
    } else {
      video.pause();
      setIsPaused(true);
    }
  };

  const downloadClipBlob = (blob: Blob, name: string) => {
    const u = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = u;
    a.download = `${name.replace(/[^a-z0-9-_]+/gi, "_")}.webm`;
    a.click();
    URL.revokeObjectURL(u);
  };

  const deleteOfflineClip = (id: string) => {
    setOfflineClips((prev) => {
      const next = prev.filter((c) => c.id !== id);
      void idbSet("np_offline_tv_dvr_v1", next.map(({ url: _u, ...rest }) => rest)).catch(() => {});
      return next;
    });
  };

  useEffect(() => {
    void import("media-chrome").catch(() => {});
  }, []);

  useEffect(() => {
    const t = activeTown || activeState || "Nigeria";
    const s = activeState || "Nigeria";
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
      const streamUrl = c.url || "";
      // Only include directly streamable TV channels (no web-link portals)
      if (!streamUrl || !/^https?:\/\//i.test(streamUrl)) continue;
      if (/youtube\.com\/@|absradioandtv\.com|\.html($|\?)/i.test(streamUrl)) continue;
      if (seen.has(streamUrl)) continue;
      seen.add(streamUrl);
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
      const offlineItems: TvChannelItem[] = offlineClips.map((c) => ({
        name: `${c.name} · ${c.durationSec}s`,
        logo: "",
        group: `Offline DVR · ${c.recordedAt}`,
        url: c.url,
        scope: "NAIJA",
        country: "OFFLINE",
      }));
      const combined = [...offlineItems, ...localVideos];
      return q ? combined.filter((v) => v.name.toLowerCase().includes(q)) : combined;
    }
    const stLower = (activeState ?? "").toLowerCase();
    const twLower = (activeTown ?? "").toLowerCase();
    const isLocalMatch = (c: TvChannelItem) => {
      if (c.isLocalState) return true;
      const hay = `${c.name} ${c.group} ${c.country}`.toLowerCase();
      return Boolean((twLower && hay.includes(twLower)) || (stLower && hay.includes(stLower)));
    };
    const list = effectiveTv.filter((c) => {
      const hay = `${c.name} ${c.group} ${c.country}`.toLowerCase();
      const isNewsCh = /\bnews\b|cnn|bbc|al jazeera|channels tv|arise|tvc news|ait|nta news|cnbc|bloomberg|ndtv|france 24|dw|sky news|euronews|nhk|cgtn/i.test(hay);
      const isMovieCh =
        (c.country === "MOVIES" ||
          /\b(movie|movies|cinema|film|nollywood|bollywood|b4u|zee cinema|mbc\s*2|mbc\s*max|mbc\s*action|mbc\s*bollywood|mbc\s*drama|kung\s*fu|martial|thriller|plex|pluto|rakuten|tubi|box\s*office|classic\s*cinema)\b/i.test(
            hay
          )) &&
        !isNewsCh;

      if (scope === "LOCAL_TV" && !isLocalMatch(c)) return false;
      if (scope === "NAIJA" && c.scope !== "NAIJA") return false;
      if (scope === "MOVIES" && !isMovieCh) return false;
      if (scope === "MBC" && !/\bmbc\b/i.test(`${c.name} ${c.group}`)) return false;
      if (scope === "NEWS" && !isNewsCh) return false;
      if (scope === "SPORTS" && !/\b(sport|sports|football|soccer|fifa|red bull|racing|motorsport|combat|boxing|mma|athletics)\b/i.test(hay)) return false;
      if (scope === "MUSIC" && (!/\b(music|trace|mtv|afro|vevo|hits|vh1)\b/i.test(hay) || isNewsCh)) return false;
      if (scope === "COMEDY" && !/\b(comedy|standup|laugh|humor|sitcom)\b/i.test(hay)) return false;
      if (scope === "DOCU" && !/\b(documentary|science|education|history|natgeo|discovery|nasa|earth|nature|space)\b/i.test(hay)) return false;
      if (scope === "KIDS" && !/\b(kids|animation|cartoon|anime|mbc\s*3|spacetoon|junior|toon)\b/i.test(hay)) return false;
      if (scope === "LIFESTYLE" && !/\b(lifestyle|cooking|food|kitchen|fashion|travel|home|garden)\b/i.test(hay)) return false;
      if (scope === "FAITH" && !/\b(religious|faith|gospel|church|dove|eternal|tbn|islam|quran|christian|catholic)\b/i.test(hay)) return false;

      if (subScope !== "ALL") {
        if (subScope === "MOVIES_ALL" && !isMovieCh) return false;
        if (subScope === "MBC_ALL" && !/\bmbc\b/i.test(hay)) return false;
        if (subScope === "LIVE_NEWS" && !isNewsCh) return false;
        if (subScope === "LIVE_SPORTS" && !/\b(sport|sports|football|soccer|fifa|red bull)\b/i.test(hay)) return false;
        if (subScope === "STATE_BROADCAST" && !c.isLocalState && !/\b(nta|abs|ebonyi|lagos|abuja|rivers|kano|ogun|oyo)\b/i.test(hay)) return false;
        if (subScope === "LOCAL_NEWS" && !isNewsCh) return false;
        if (subScope === "NAIJA_NTA" && !/\b(nta|state|broadcast|abs|ltv)\b/i.test(hay)) return false;
        if (subScope === "NAIJA_LAGOS" && !/\b(lagos|abuja|channels|tvc|arise|silverbird)\b/i.test(hay)) return false;
        if (subScope === "NAIJA_ENT" && !/\b(nollywood|africa|wazobia|iroko|movie|ent)\b/i.test(hay)) return false;
        if (
          subScope === "HOLLYWOOD" &&
          (!isMovieCh || /bollywood|india|hindi|tamil|telugu|b4u|zee|korea|k-drama|kdrama|kbs|arirang|china|kung|martial|nollywood|nigeria/i.test(hay))
        )
          return false;
        if (subScope === "INDIAN" && (!/\b(bollywood|india|hindi|tamil|telugu|b4u|zee|mbc\s*bollywood)\b/i.test(hay) || isNewsCh)) return false;
        if (subScope === "KOREAN" && (!/\b(korea|k-drama|kdrama|kbs|arirang|mbc\s*drama)\b/i.test(hay) || isNewsCh)) return false;
        if (subScope === "CHINESE" && (!/\b(china|hong kong|kung\s*fu|martial|sino|dragon|cctv-6|phoenix)\b/i.test(hay) || isNewsCh)) return false;
        if (subScope === "NOLLYWOOD" && (isNewsCh || (c.scope !== "NAIJA" && !/\b(nollywood|africa|ghana|kenya|south africa)\b/i.test(hay)))) return false;
        if (subScope === "MBC_MOVIES" && !/mbc\s*2|mbc\s*max|mbc\s*action|mbc\s*bollywood/i.test(hay)) return false;
        if (subScope === "MBC_DRAMA" && !/drama|masr|iraq/i.test(hay)) return false;
        if (subScope === "MBC_KIDS" && !/mbc\s*1|mbc\s*3|mbc\s*4|persia/i.test(hay)) return false;
        if (subScope === "NEWS_NG" && c.scope !== "NAIJA" && !/channels|tvc|arise|ait|nta/i.test(hay)) return false;
        if (subScope === "NEWS_GLOBAL" && !/bbc|cnn|sky|al jazeera|france|dw|euronews|nhk|cgtn/i.test(hay)) return false;
        if (subScope === "NEWS_BIZ" && !/bloomberg|cnbc|business|finance|tech/i.test(hay)) return false;
        if (subScope === "SPORTS_FOOTBALL" && !/football|soccer|fifa|laliga|premier/i.test(hay)) return false;
        if (subScope === "SPORTS_COMBAT" && !/ufc|mma|boxing|f1|motor|red bull|fight/i.test(hay)) return false;
        if (subScope === "MUSIC_AFRO" && c.scope !== "NAIJA" && !/afro|trace|hip|naija|mtv/i.test(hay)) return false;
        if (subScope === "MUSIC_GLOBAL" && !/mtv|vh1|vevo|kiss|capital|music/i.test(hay)) return false;
        if (subScope === "DOCU_ONLY" && !/documentary|history|natgeo|earth/i.test(hay)) return false;
        if (subScope === "SCI_EDU" && !/science|education|nasa|tech/i.test(hay)) return false;
        if (subScope === "KIDS_ONLY" && !/kids|cartoon|nick|mbc\s*3|spacetoon/i.test(hay)) return false;
        if (subScope === "ANIME_ONLY" && !/animation|anime/i.test(hay)) return false;
        if (subScope === "FOOD_ONLY" && !/cooking|food|kitchen/i.test(hay)) return false;
        if (subScope === "FASHION_TRAVEL" && !/fashion|travel|lifestyle|ftv/i.test(hay)) return false;
      }

      if (countryFilter !== "ALL") {
        const cf = countryFilter.toLowerCase();
        const hay = `${c.country} ${c.group} ${c.name}`.toLowerCase();
        if (cf === "ng" && c.scope !== "NAIJA" && !hay.includes("nigeria")) return false;
        else if (cf !== "ng" && !hay.includes(cf)) return false;
      }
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
  }, [effectiveTv, localVideos, offlineClips, scope, subScope, countryFilter, tvSearch, activeState, activeTown]);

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
        hls = new Hls({
          enableWorker: true,
          manifestLoadingTimeOut: 7000,
          maxBufferLength: 120,
          maxMaxBufferLength: 240,
        });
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
                onNext: nextTvChannel,
                onStop: closeTv,
                onSeekBackward: () => {
                  if (Number.isFinite(video.currentTime)) video.currentTime = Math.max(0, video.currentTime - 10);
                },
                onSeekForward: () => {
                  if (Number.isFinite(video.currentTime)) video.currentTime += 10;
                },
              });
              void requestScreenWakeLock();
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
              pulseBus.emit("ai:intelligence-trigger", {
                ruleId: `tv-offline-${activeTv.name}`,
                title: `📺 ${activeTv.name} Stream Offline`,
                body: `${activeTv.name} is currently offline. Tap to switch to the next working station.`,
                accent: "rose",
                actionLabel: "⏭️ Next Channel",
                onAction: nextTvChannel,
              });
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
              pulseBus.emit("ai:intelligence-trigger", {
                ruleId: `tv-offline-${activeTv.name}`,
                title: `📺 ${activeTv.name} Stream Offline`,
                body: `${activeTv.name} is currently offline. Tap to switch to the next working station.`,
                accent: "rose",
                actionLabel: "⏭️ Next Channel",
                onAction: nextTvChannel,
              });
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

  // Cross-Engine Trigger: tune TV directly when a match notification or AI trigger asks for a channel
  useEffect(() => {
    const handler = ({ channelName, matchName }: { channelName?: string; matchName?: string }) => {
      setScope("SPORTS");
      const q = (channelName || "").toLowerCase();
      const target =
        effectiveTv.find((c) => q && c.name.toLowerCase().includes(q) && !offlineUrls[c.url]) ||
        effectiveTv.find((c) => /sport|football|fifa|caf|espn|afrosport/i.test(`${c.name} ${c.group}`) && !offlineUrls[c.url]);
      if (target) {
        setActiveTv(target);
        toast.success(`Tuning ${target.name}${matchName ? ` for ${matchName}` : ""}...`);
      } else {
        setShowFootballPlatforms(true);
      }
    };
    pulseBus.on("tv:tune-channel", handler);
    return () => {
      pulseBus.off("tv:tune-channel", handler);
    };
  }, [effectiveTv, offlineUrls]);

  // Open Official Football Broadcasters Guide when a rights-restricted match notification is clicked
  useEffect(() => {
    const handler = ({ matchName, league }: { matchName?: string; league?: string }) => {
      setScope("SPORTS");
      setShowFootballPlatforms(true);
      if (matchName) {
        toast.info(`Official Broadcasters for ${matchName} (${league || "Football"})`);
      }
    };
    pulseBus.on("tv:open-football-guide", handler);
    return () => {
      pulseBus.off("tv:open-football-guide", handler);
    };
  }, []);

  // Broadcast TV state to PersistentMediaBar + manage Wake Lock
  useEffect(() => {
    if (activeTv) {
      pulseBus.emit("media:playback-state", {
        active: true,
        kind: "tv",
        title: activeTv.name,
        subtitle: `${activeTv.country} · ${isPaused ? "Paused" : tvState}`,
        isPaused,
        artwork: activeTv.logo,
      });
      if (!isPaused) void requestScreenWakeLock();
      else void releaseScreenWakeLock();
    } else {
      pulseBus.emit("media:playback-state", {
        active: false,
        kind: "tv",
        title: "",
        subtitle: "",
        isPaused: true,
      });
      void releaseScreenWakeLock();
    }
  }, [activeTv, isPaused, tvState]);

  // Respond to controls from PersistentMediaBar
  useEffect(() => {
    const handler = ({ kind, action }: { kind: "tv" | "radio" | "music"; action: string }) => {
      if (kind !== "tv") return;
      if (action === "toggle") togglePausePlay();
      if (action === "next") nextTvChannel();
      if (action === "close") closeTv();
    };
    pulseBus.on("media:control", handler);
    return () => {
      pulseBus.off("media:control", handler);
    };
  });

  return (
    <div className="bento-card space-y-2.5 rounded-2xl p-4">
      <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <Tv className="h-4 w-4 text-cyan-400" />
            <span className="font-sans text-sm font-semibold tracking-tight text-white">
              Live TV &amp; Offline DVR Cinema
            </span>
            <span className="rounded-full border border-cyan-500/25 bg-cyan-500/10 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
              Native Cinema · HLS.js
            </span>
          </div>
          <p className="font-sans text-xs text-zinc-400">
            Free-to-Air Nigerian, Movies, MBC &amp; Global Streams with Offline DVR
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
                setTvLimit(6);
              }}
              placeholder={`Search ${effectiveTv.length} TV channels...`}
              className="w-52 sm:w-60 rounded-lg border border-slate-700 bg-slate-950 py-1 pl-7 pr-2 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
            />
          </div>
          <select
            value={countryFilter}
            onChange={(e) => {
              setCountryFilter(e.target.value);
              setTvLimit(6);
            }}
            aria-label="Filter TV by Country"
            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] text-cyan-200 focus:border-cyan-400 focus:outline-none"
          >
            <option value="ALL">🌍 ALL COUNTRIES</option>
            <option value="ng">🇳🇬 NIGERIA</option>
            <option value="uk">🇬🇧 UK</option>
            <option value="usa">🇺🇸 USA</option>
            <option value="canada">🇨🇦 CANADA</option>
            <option value="ghana">🇬🇭 GHANA</option>
            <option value="south africa">🇿🇦 SOUTH AFRICA</option>
            <option value="kenya">🇰🇪 KENYA</option>
            <option value="uae">🇦🇪 UAE / MBC</option>
            <option value="saudi">🇸🇦 SAUDI / MBC</option>
            <option value="india">🇮🇳 INDIA / BOLLYWOOD</option>
            <option value="korea">🇰🇷 KOREA / K-DRAMA</option>
            <option value="china">🇨🇳 CHINA / KUNG FU</option>
            <option value="hong kong">🇭🇰 HONG KONG</option>
            <option value="movies">🎬 MOVIES</option>
          </select>
          <button
            type="button"
            onClick={() => setShowDigitalBoxGuide((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[9px] font-bold transition ${
              showDigitalBoxGuide
                ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
                : "border-amber-500/35 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20"
            }`}
          >
            <Film className="h-3 w-3" />
            LEGAL FAST &amp; FTA
          </button>
          <button
            type="button"
            onClick={() => setShowFootballPlatforms((v) => !v)}
            className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[9px] font-bold transition ${
              showFootballPlatforms
                ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                : "border-emerald-500/35 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20"
            }`}
          >
            <Trophy className="h-3 w-3" />
            OFFICIAL FOOTBALL
          </button>
          <div className="flex flex-wrap rounded-lg border border-slate-800 bg-slate-950 p-0.5 font-mono text-[9px]">
            {(["ALL", "LOCAL_TV", "NAIJA", "MOVIES", "MBC", "NEWS", "SPORTS", "MUSIC", "COMEDY", "DOCU", "KIDS", "LIFESTYLE", "FAITH", "MY_VIDEOS"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => {
                  setScope(s);
                  setSubScope("ALL");
                  setTvLimit(6);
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
                  ? `OFFLINE DVR (${offlineClips.length + localVideos.length})`
                  : s}
              </button>
            ))}
          </div>
          {TV_SUBSECTIONS[scope] && (
            <div className="flex flex-wrap items-center gap-1">
              {TV_SUBSECTIONS[scope].map((sub) => (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => {
                    setSubScope(sub.id);
                    setTvLimit(6);
                  }}
                  className={`rounded-md px-2 py-0.5 font-mono text-[9px] font-bold transition ${
                    subScope === sub.id
                      ? "bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/40"
                      : "border border-white/10 bg-white/5 text-slate-400 hover:text-white"
                  }`}
                >
                  {sub.label}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 16:9 Cinema TV Display (Top Quick Bar + Native Video + Full Bottom Control Deck) */}
      <div className="relative rounded-2xl border border-cyan-500/40 bg-black shadow-2xl">
        {activeTv ? (
          <>
            {/* Always-Visible Top Control Strip (Never Clipped on Any Screen) */}
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-t-2xl border-b border-white/10 bg-slate-950/95 px-3 py-2 font-mono text-[10px]">
              <div className="flex min-w-0 items-center gap-2">
                <span className={`h-2 w-2 shrink-0 rounded-full ${tvState === "LIVE" ? "bg-emerald-400 animate-pulse" : tvState === "ERROR" ? "bg-rose-400" : "bg-amber-400"}`} />
                <span className="truncate font-bold text-cyan-200">
                  {activeTv.name} ({activeTv.country})
                </span>
                <span className="hidden sm:inline rounded bg-white/10 px-1.5 py-0.5 text-[9px] text-slate-300">
                  {isPaused ? "PAUSED" : tvState}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={togglePausePlay}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/50 bg-cyan-500/20 px-2.5 py-1 font-bold text-cyan-100 hover:bg-cyan-500/35"
                >
                  {isPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                  {isPaused ? "PLAY" : "PAUSE"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (activeTv.country === "OFFLINE" || activeTv.url.startsWith("blob:") || /\.mp4(\?|$)/i.test(activeTv.url)) {
                      const a = document.createElement("a");
                      a.href = activeTv.url;
                      a.download = `${activeTv.name.replace(/[^a-z0-9]/gi, "_")}.mp4`;
                      document.body.appendChild(a);
                      a.click();
                      a.remove();
                      toast.success(`Downloading ${activeTv.name}...`);
                    } else if (isRecording) {
                      stopDvrRecording();
                    } else {
                      startDvrRecording();
                    }
                  }}
                  className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 font-bold transition ${
                    isRecording
                      ? "border-rose-400 bg-rose-500/30 text-rose-100 animate-pulse"
                      : "border-emerald-400/50 bg-emerald-500/20 text-emerald-100 hover:bg-emerald-500/35"
                  }`}
                  title="Download clip or record live stream offline"
                >
                  <Download className="h-3 w-3" />
                  {isRecording ? `STOP (${recSeconds}s)` : "DOWNLOAD"}
                </button>
                <button
                  type="button"
                  onClick={() => setMirrorOpen(true)}
                  className="inline-flex items-center gap-1 rounded-lg border border-fuchsia-400/50 bg-fuchsia-500/20 px-2.5 py-1 font-bold text-fuchsia-100 hover:bg-fuchsia-500/35"
                  title="Mirror Live TV to another device over local hotspot (no internet needed)"
                >
                  <Wifi className="h-3 w-3" /> MIRROR
                </button>
                <button
                  type="button"
                  onClick={nextTvChannel}
                  className="inline-flex items-center gap-1 rounded-lg border border-cyan-400/40 bg-slate-900 px-2.5 py-1 font-bold text-cyan-200 hover:bg-slate-800"
                  title="Next TV channel"
                >
                  <SkipForward className="h-3 w-3" /> NEXT
                </button>
                <button
                  type="button"
                  onClick={closeTv}
                  className="inline-flex items-center gap-1 rounded-lg border border-rose-500/50 bg-rose-500/20 px-2.5 py-1 font-bold text-rose-200 hover:bg-rose-500/35"
                  title="Close TV"
                >
                  <X className="h-3 w-3" /> CLOSE
                </button>
              </div>
            </div>

            <div className="relative min-h-[220px] sm:min-h-[280px] aspect-video w-full overflow-hidden bg-black">
              <video
                ref={videoRef}
                controls
                playsInline
                crossOrigin="anonymous"
                onPause={() => setIsPaused(true)}
                onPlay={() => setIsPaused(false)}
                onVolumeChange={(e) => {
                  setIsMuted(e.currentTarget.muted);
                  setVolume(e.currentTarget.volume);
                }}
                className="h-full w-full object-contain"
              />
              {tvState === "BUFFERING" && (
                <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/70 px-3 text-center font-mono text-xs text-cyan-300">
                  <Loader2 className="mr-2 h-4 w-4 shrink-0 animate-spin" />
                  <span className="truncate">TUNING {activeTv.name.toUpperCase()}...</span>
                </div>
              )}
              {tvState === "ERROR" && (
                <div className="absolute inset-0 z-20 flex flex-col items-center justify-center overflow-y-auto bg-slate-950/95 p-4 text-center space-y-2.5 backdrop-blur-sm">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-rose-500/40 bg-rose-500/15">
                    <AlertCircle className="h-5 w-5 text-rose-400" />
                  </div>
                  <p className="font-sans text-xs font-medium text-rose-100 max-w-xs">
                    {activeTv.name} stream is currently offline. Switch to the next station or close.
                  </p>
                  <div className="flex flex-wrap items-center justify-center gap-2 pt-0.5">
                    <button
                      type="button"
                      onClick={nextTvChannel}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-400 px-3.5 py-2 font-mono text-[11px] font-bold text-slate-950 shadow-lg hover:bg-cyan-300"
                    >
                      <SkipForward className="h-3.5 w-3.5" /> NEXT CHANNEL
                    </button>
                    <button
                      type="button"
                      onClick={closeTv}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-400/60 bg-rose-500/20 px-3.5 py-2 font-mono text-[11px] font-bold text-rose-100 hover:bg-rose-500/35"
                    >
                      <X className="h-3.5 w-3.5" /> CLOSE TV
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div className="flex flex-col gap-2 rounded-b-2xl border-t border-white/10 bg-slate-950 px-3 py-2.5 font-mono text-[10px]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const v = videoRef.current;
                      if (v && Number.isFinite(v.currentTime)) {
                        v.currentTime = Math.max(0, v.currentTime - 10);
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-slate-200 hover:bg-slate-800"
                    title="Seek back 10s"
                  >
                    <RotateCcw className="h-3 w-3" /> -10s
                  </button>
                  <button
                    type="button"
                    onClick={togglePausePlay}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/45 bg-cyan-500/15 px-2.5 py-1 font-bold text-cyan-200 hover:bg-cyan-500/25"
                  >
                    {isPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
                    {isPaused ? "PLAY" : "PAUSE"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const v = videoRef.current;
                      if (v && Number.isFinite(v.currentTime)) {
                        v.currentTime = v.currentTime + 10;
                      }
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-slate-200 hover:bg-slate-800"
                    title="Seek forward 10s"
                  >
                    <RotateCw className="h-3 w-3" /> +10s
                  </button>
                  {activeTv.country !== "OFFLINE" && (
                    <button
                      type="button"
                      onClick={isRecording ? stopDvrRecording : startDvrRecording}
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-bold transition ${
                        isRecording
                          ? "border-rose-400 bg-rose-500/25 text-rose-200 animate-pulse"
                          : "border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25"
                      }`}
                    >
                      {isRecording ? <Square className="h-2.5 w-2.5 fill-current" /> : <Circle className="h-2.5 w-2.5 fill-rose-500 text-rose-500" />}
                      {isRecording ? `SAVE (${recSeconds}s)` : "REC DVR"}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => videoRef.current?.requestPictureInPicture?.().catch(() => {})}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-cyan-300 hover:text-white"
                    title="Pop out mini floating video"
                  >
                    PIP
                  </button>
                  <button
                    type="button"
                    onClick={() => videoRef.current?.requestFullscreen?.()}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-slate-200 hover:text-white"
                  >
                    <Maximize2 className="h-3 w-3" />
                    FULL
                  </button>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      const v = videoRef.current;
                      if (!v) return;
                      v.muted = !v.muted;
                      setIsMuted(v.muted);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 p-1.5 text-slate-200 hover:text-white"
                    title={isMuted ? "Unmute" : "Mute"}
                  >
                    {isMuted || volume === 0 ? <VolumeX className="h-3.5 w-3.5 text-rose-400" /> : <Volume2 className="h-3.5 w-3.5 text-cyan-300" />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={isMuted ? 0 : volume}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      const v = videoRef.current;
                      if (v) {
                        v.volume = val;
                        v.muted = val === 0;
                      }
                      setVolume(val);
                      setIsMuted(val === 0);
                    }}
                    aria-label="TV volume"
                    className="h-1.5 w-16 sm:w-20 cursor-pointer accent-cyan-400"
                  />
                </div>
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

      {activeTv && (
        <div className="mt-2">
          <TvEpgStrip channelName={activeTv.name} groupName={activeTv.group} />
        </div>
      )}

      {showDigitalBoxGuide && (
        <div className="mt-2 rounded-xl border border-amber-500/35 bg-slate-950/90 p-2.5 max-h-44 overflow-y-auto space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[10px] font-bold text-amber-300">
              📺 100% LEGAL FREE-TO-AIR (FTA) &amp; LICENSED FAST MOVIE PLATFORMS
            </span>
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {FAST_FTA_MOVIE_GUIDE.map((grp) => (
              <div key={grp.category} className="rounded-lg border border-white/10 bg-white/5 p-2 space-y-1">
                <p className="font-mono text-[9px] font-bold text-amber-200">{grp.category}</p>
                {grp.channels.map((ch) => (
                  <a
                    key={ch.name}
                    href={ch.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center justify-between gap-2 rounded px-1.5 py-1 hover:bg-white/10 transition"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-sans text-[11px] font-semibold text-white">{ch.name}</p>
                      <p className="truncate font-mono text-[8px] text-slate-400">{ch.platform} · {ch.lang}</p>
                    </div>
                    <ExternalLink className="h-3 w-3 shrink-0 text-amber-300" />
                  </a>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {showFootballPlatforms && (
        <div className="mt-2 rounded-xl border border-emerald-500/35 bg-slate-950/90 p-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-emerald-300">
              <Globe className="h-3.5 w-3.5" />
              OFFICIAL LICENSED LIVE FOOTBALL PLATFORMS (GEO-LICENSED BY TERRITORY)
            </span>
            <div className="flex flex-wrap gap-1">
              {Object.keys(FOOTBALL_PLATFORMS).map((reg) => (
                <button
                  key={reg}
                  type="button"
                  onClick={() => setFootballRegion(reg)}
                  className={`rounded px-2 py-0.5 font-mono text-[9px] font-bold transition ${
                    footballRegion === reg
                      ? "bg-emerald-500 text-slate-950"
                      : "bg-slate-900 text-slate-300 hover:text-white"
                  }`}
                >
                  {reg}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 md:grid-cols-3 max-h-32 overflow-y-auto pr-1">
            {(FOOTBALL_PLATFORMS[footballRegion] ?? []).map((p) => (
              <a
                key={p.name}
                href={p.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 hover:border-emerald-400/50 hover:bg-emerald-500/10 transition"
              >
                <div className="min-w-0">
                  <p className="truncate font-sans text-[11px] font-semibold text-white">{p.name}</p>
                  <p className="truncate font-mono text-[9px] text-slate-400">{p.note}</p>
                </div>
                <ExternalLink className="h-3 w-3 shrink-0 text-emerald-400" />
              </a>
            ))}
          </div>
        </div>
      )}

      {scope === "MY_VIDEOS" && (
        <div className="mt-2 space-y-2">
          {offlineClips.length > 0 && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/5 p-2 space-y-1.5">
              <p className="font-mono text-[9px] font-bold text-emerald-300">
                💾 SAVED OFFLINE DVR RECORDINGS ({offlineClips.length} — PLAYS WITHOUT INTERNET)
              </p>
              <div className="flex flex-wrap gap-1.5">
                {offlineClips.map((c) => (
                  <div
                    key={c.id}
                    className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-slate-950/80 px-2 py-1 font-mono text-[9px]"
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setActiveTv({
                          name: c.name,
                          logo: "",
                          group: "Offline DVR",
                          url: c.url,
                          scope: "NAIJA",
                          country: "OFFLINE",
                        })
                      }
                      className="text-emerald-200 hover:underline font-bold"
                    >
                      ▶ {c.name} ({c.durationSec}s)
                    </button>
                    <button
                      type="button"
                      onClick={() => downloadClipBlob(c.blob, c.name)}
                      className="text-cyan-300 hover:text-white"
                      title="Download WebM video"
                    >
                      <Download className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteOfflineClip(c.id)}
                      className="text-rose-400 hover:text-rose-300"
                      title="Delete offline recording"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2">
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
        </div>
      )}

      {/* Channels + Nollywood Video Buzz (Paginated for 1,200+ channels) */}
      <div className="mt-2.5 grid max-h-[380px] grid-cols-1 gap-1.5 overflow-y-auto pr-1 sm:grid-cols-2">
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
      {(filteredTv.length > tvLimit || tvLimit > 6) && (
        <div className="mt-2 flex flex-wrap gap-2">
          {filteredTv.length > tvLimit && (
            <button
              type="button"
              onClick={() => setTvLimit((l) => l + 20)}
              className="flex-1 rounded-xl border border-slate-800 bg-slate-950/90 py-1.5 font-mono text-[10px] font-bold text-cyan-300 transition hover:border-cyan-400/50"
            >
              LOAD MORE CHANNELS ({Math.min(tvLimit, filteredTv.length)} / {filteredTv.length}) ▼
            </button>
          )}
          {tvLimit > 6 && (
            <button
              type="button"
              onClick={() => setTvLimit(6)}
              className="rounded-xl border border-slate-700 bg-slate-900/90 px-3 py-1.5 font-mono text-[10px] font-bold text-slate-300 transition hover:border-cyan-400/50 hover:text-white"
            >
              COLLAPSE TO 6 ▲
            </button>
          )}
        </div>
      )}
      <LiveMirrorModal
        open={mirrorOpen}
        onClose={() => setMirrorOpen(false)}
        mediaRef={videoRef}
        mediaTitle={activeTv?.name || "Live TV"}
        mediaKind="tv"
      />
    </div>
  );
}
