"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import useEmblaCarousel from "embla-carousel-react";
import confetti from "canvas-confetti";
import {
  ArrowsClockwise,
  CalendarHeart,
  CalendarPlus,
  CaretLeft,
  CaretRight,
  Check,
  Copy,
  DownloadSimple,
  ArrowSquareOut,
  Fire,
  Heart,
  MagicWand,
  MapPinLine,
  Sparkle,
  StarFour,
  X,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { useGeo } from "@/contexts";
import { addScheduledItem } from "@/lib/scheduler-engine";
import { ShareCardButton } from "./SocialShareCard";
import type { ReaderTarget } from "./InAppReaderModal";

interface TownGistItem {
  id: string;
  title: string;
  summary: string;
  imageUrl?: string;
  source: string;
  url: string;
  tag: "EVENT" | "GIST" | "FASHION" | "CAMPUS";
  location: string;
  pubDate: string;
}

interface UpcomingSocialEvent {
  id: string;
  title: string;
  summary: string;
  imageUrl?: string;
  channel: "IG / TikTok" | "X / Twitter" | "Tix / Eventbrite" | "YouTube" | "Reddit NG" | "Culture Press";
  source: string;
  url: string;
  location: string;
  dateHint: string;
}

const FIT_OCCASIONS = [
  {
    id: "owambe",
    label: "💃 Owambe / Wedding",
    outfit: "Corseted lace/aso-ebi midi or satin slip with statement gele/fascinator & block heels.",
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
    id: "concert",
    label: "🎤 Concert / Rave",
    outfit: "Metallic mesh top or cargo mini skirt, chunky boots, tinted sunnies & micro bag.",
    beauty: "Glitter inner-corner highlight, matte transfer-proof lip & braids/sleek bun.",
    caption: "Outside all night — bass loud, makeup unbothered 🔥🪩",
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
  {
    id: "beach",
    label: "🌴 Beach / Resort",
    outfit: "Breezy crochet cover-up over bright swimwear, straw tote & strappy sandals.",
    beauty: "Water-resistant SPF, shimmer body oil & waterproof mascara.",
    caption: "Salt air, golden hour & zero stress 🌊✨",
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

const GIRLS_POLLS = [
  {
    id: "weekend",
    question: "Ideal Nigerian weekend move?",
    options: ["🥂 Brunch & Aesthetic Photos", "🎤 Concert / Pop-Up Market", "🛁 Cozy Skincare & Series"],
  },
  {
    id: "glow",
    question: "Non-negotiable Harmattan / Sun glow essential?",
    options: ["💧 Lip Oil + Shea Butter", "☀️ SPF 50 + Setting Mist", "🌸 Vanilla-Oud Perfume Layer"],
  },
];

const STATE_FILTERS = ["ALL", "MY_STATE", "Lagos", "Abuja", "Port Harcourt", "Anambra", "Enugu", "Ibadan", "Calabar"];

export function TownGistAndGlowHub({ onOpenReader }: { onOpenReader?: (t: ReaderTarget) => void }) {
  const { locationIntel } = useGeo();
  const town = locationIntel?.town || locationIntel?.city || "Nigeria";
  const state = (locationIntel?.state || "Nigeria").replace(/\s+state$/i, "").trim();
  const tempC = locationIntel?.weather?.temperatureC ?? 31;

  const [tab, setTab] = useState<"GISTS" | "UPCOMING" | "GLOW" | "AURA">("GISTS");
  const [sectionCollapsed, setSectionCollapsed] = useState(false);
  const [showAllGists, setShowAllGists] = useState(false);
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [stateFilter, setStateFilter] = useState<string>("ALL");
  const [socialChannel, setSocialChannel] = useState<string>("ALL");
  const [gists, setGists] = useState<TownGistItem[]>([]);
  const [upcomingEvents, setUpcomingEvents] = useState<UpcomingSocialEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [reactions, setReactions] = useState<Record<string, Record<string, number>>>({});
  const [selectedEvent, setSelectedEvent] = useState<TownGistItem | null>(null);
  const [selectedFit, setSelectedFit] = useState(FIT_OCCASIONS[0]);
  const [aiFitTip, setAiFitTip] = useState<string>("");
  const [aiFitBusy, setAiFitBusy] = useState(false);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [auraIdx, setAuraIdx] = useState(0);
  const [crushName1, setCrushName1] = useState("");
  const [crushName2, setCrushName2] = useState("");
  const [vibeScore, setVibeScore] = useState<{ pct: number; note: string } | null>(null);
  const [pollVotes, setPollVotes] = useState<Record<string, number[]>>({
    weekend: [48, 34, 29],
    glow: [52, 41, 38],
  });
  const [showPostEvent, setShowPostEvent] = useState(false);
  const [evTitle, setEvTitle] = useState("");
  const [evVenue, setEvVenue] = useState("");
  const [evLink, setEvLink] = useState("");
  const [userVoted, setUserVoted] = useState<Record<string, number>>({});
  const [clipUrl, setClipUrl] = useState("");
  const [clipAudioOnly, setClipAudioOnly] = useState(false);
  const [clipBusy, setClipBusy] = useState(false);
  const [clipResult, setClipResult] = useState<{ url: string; filename: string } | null>(null);

  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true, align: "start" });
  const scrollPrev = useCallback(() => emblaApi?.scrollPrev(), [emblaApi]);
  const scrollNext = useCallback(() => emblaApi?.scrollNext(), [emblaApi]);

  const extractClip = async (e: React.FormEvent) => {
    e.preventDefault();
    const target = clipUrl.trim();
    if (!target || clipBusy) return;
    setClipBusy(true);
    setClipResult(null);
    try {
      const res = await fetch("/api/cobalt-media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: target, audioOnly: clipAudioOnly }),
      });
      const d = (await res.json()) as { ok?: boolean; mediaUrl?: string; filename?: string; error?: string };
      if (d.ok && d.mediaUrl) {
        setClipResult({ url: d.mediaUrl, filename: d.filename || "naija-pulse-clip" });
        toast.success("Clip ready to save!");
      } else {
        toast.error(d.error || "Could not extract clip");
      }
    } catch {
      toast.error("Failed to reach Cobalt extractor");
    } finally {
      setClipBusy(false);
    }
  };

  const fetchGists = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/town-gists?town=${encodeURIComponent(town)}&state=${encodeURIComponent(state)}`);
      if (res.ok) {
        const d = (await res.json()) as {
          ok?: boolean;
          items?: TownGistItem[];
          upcomingEvents?: UpcomingSocialEvent[];
        };
        if (d.ok && Array.isArray(d.items)) setGists(d.items);
        if (d.ok && Array.isArray(d.upcomingEvents)) setUpcomingEvents(d.upcomingEvents);
      }
    } catch {}
    setLoading(false);
  };

  useEffect(() => {
    void fetchGists();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [town, state]);

  const filteredGists = useMemo(() => {
    if (stateFilter === "ALL") return gists;
    if (stateFilter === "MY_STATE") {
      const stL = state.toLowerCase();
      const twL = town.toLowerCase();
      const local = gists.filter(
        (g) => g.location.toLowerCase().includes(stL) || g.title.toLowerCase().includes(stL) || g.title.toLowerCase().includes(twL)
      );
      return local.length > 0 ? local : gists;
    }
    const fL = stateFilter.toLowerCase();
    return gists.filter(
      (g) => g.location.toLowerCase().includes(fL) || g.title.toLowerCase().includes(fL) || g.summary.toLowerCase().includes(fL)
    );
  }, [gists, stateFilter, state, town]);

  const posterEvents = useMemo(
    () => filteredGists.filter((g) => Boolean(g.imageUrl)).slice(0, 10),
    [filteredGists]
  );

  const react = (id: string, emoji: string) => {
    setReactions((prev) => ({
      ...prev,
      [id]: { ...(prev[id] || {}), [emoji]: ((prev[id] || {})[emoji] || 0) + 1 },
    }));
  };

  const downloadEventIcs = (ev: TownGistItem) => {
    const start = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
    const ics = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//NaijaPulseOS//Events//EN",
      "BEGIN:VEVENT",
      `UID:${ev.id}@naijapulse.local`,
      `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(start)}`,
      `DTEND:${fmt(new Date(start.getTime() + 2 * 3600 * 1000))}`,
      `SUMMARY:${ev.title.replace(/[\r\n]/g, " ")}`,
      `LOCATION:${ev.location}, Nigeria`,
      `DESCRIPTION:${ev.summary.replace(/[\r\n]/g, " ")} (${ev.url})`,
      "END:VEVENT",
      "END:VCALENDAR",
    ].join("\r\n");
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `event-${ev.location.toLowerCase().replace(/\W+/g, "-")}.ics`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success("Saved event reminder (.ics + Smart Alarm)");
    void addScheduledItem({
      title: ev.title,
      kind: "EVENT",
      dateIso: start.toISOString().slice(0, 10),
      time: "18:00",
      repeat: "ONCE",
      locationTag: `${ev.location}, Nigeria`,
      aiReason: `Event from ${ev.source}`,
      soundEnabled: true,
    });
  };

  const askAiStylist = async (occasion: string) => {
    if (aiFitBusy) return;
    setAiFitBusy(true);
    try {
      const res = await fetch("/api/ai-brain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ground_truth",
          state,
          city: town,
          question: `Give a short, stylish 2-sentence Nigerian Gen-Z girl outfit & skincare glow tip for "${occasion}" in ${town}, ${state} at ${tempC}°C weather.`,
          answer: occasion,
        }),
      });
      if (res.ok) {
        const d = (await res.json()) as { verdict?: string; reply?: string };
        const tip = d.verdict || d.reply;
        if (tip) setAiFitTip(tip);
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

  const votePoll = (pollId: string, optionIdx: number) => {
    if (userVoted[pollId] !== undefined) return;
    setUserVoted((prev) => ({ ...prev, [pollId]: optionIdx }));
    setPollVotes((prev) => {
      const arr = [...(prev[pollId] || [1, 1, 1])];
      arr[optionIdx] = (arr[optionIdx] || 0) + 1;
      return { ...prev, [pollId]: arr };
    });
    try {
      confetti({ particleCount: 18, spread: 45, origin: { y: 0.75 } });
    } catch {}
  };

  const aura = AURA_CARDS[auraIdx % AURA_CARDS.length];

  return (
    <section
      id="sec-gists"
      className="bento-card min-w-0 rounded-2xl border-pink-400/25 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="inline-flex h-2 w-2 shrink-0 animate-ping rounded-full bg-pink-400" />
          <h3 className="truncate font-sans text-sm font-semibold tracking-tight text-white">
            Culture, Nigerian Events &amp; Glow Studio · {town}
          </h3>
        </div>
        <div className="flex flex-wrap items-center gap-1.5 font-sans text-xs">
          <button
            type="button"
            onClick={() => setTab("GISTS")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 font-medium transition ${
              tab === "GISTS" ? "bg-pink-500/25 text-pink-200 ring-1 ring-pink-400/50" : "bg-white/5 text-zinc-300 hover:text-white"
            }`}
          >
            <Fire weight="duotone" className="h-3.5 w-3.5 text-pink-400" /> Events &amp; Posters
          </button>
          <button
            type="button"
            onClick={() => setTab("UPCOMING")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 font-medium transition ${
              tab === "UPCOMING" ? "bg-amber-500/25 text-amber-200 ring-1 ring-amber-400/50" : "bg-white/5 text-zinc-300 hover:text-white"
            }`}
          >
            <CalendarHeart weight="duotone" className="h-3.5 w-3.5 text-amber-400" /> Upcoming ({upcomingEvents.length})
          </button>
          <button
            type="button"
            onClick={() => setTab("GLOW")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 font-medium transition ${
              tab === "GLOW" ? "bg-fuchsia-500/25 text-fuchsia-200 ring-1 ring-fuchsia-400/50" : "bg-white/5 text-zinc-300 hover:text-white"
            }`}
          >
            <Sparkle weight="duotone" className="h-3.5 w-3.5 text-fuchsia-400" /> Fit Check &amp; Glow
          </button>
          <button
            type="button"
            onClick={() => setTab("AURA")}
            className={`inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 font-medium transition ${
              tab === "AURA" ? "bg-rose-500/25 text-rose-200 ring-1 ring-rose-400/50" : "bg-white/5 text-zinc-300 hover:text-white"
            }`}
          >
            <StarFour weight="duotone" className="h-3.5 w-3.5 text-rose-400" /> Aura &amp; Girls Tea
          </button>
        </div>
      </div>

      {tab === "GISTS" && (
        <div className="space-y-3">
          {/* Nigeria-Wide State / City Event Filter */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {STATE_FILTERS.map((sf) => (
                <button
                  key={sf}
                  type="button"
                  onClick={() => setStateFilter(sf)}
                  className={`rounded-lg px-2 py-1 font-mono text-[10px] font-bold transition ${
                    stateFilter === sf
                      ? "bg-pink-500 text-white"
                      : "border border-white/10 bg-white/5 text-zinc-300 hover:text-white"
                  }`}
                >
                  {sf === "ALL" ? "🇳🇬 All Nigeria" : sf === "MY_STATE" ? `📍 ${state}` : sf}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void fetchGists()}
              className="inline-flex items-center gap-1 rounded-xl border border-pink-400/35 bg-pink-500/10 px-2.5 py-1 font-sans text-[11px] font-medium text-pink-200 hover:bg-pink-500/25"
            >
              <ArrowsClockwise weight="bold" className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
            </button>
          </div>

          {/* Swipeable Event Posters Carousel (Embla) */}
          {posterEvents.length > 0 && (
            <div className="relative">
              <div className="mb-1.5 flex items-center justify-between">
                <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold uppercase text-pink-300">
                  <CalendarHeart weight="duotone" className="h-3.5 w-3.5" />
                  Featured Event Posters &amp; Red Carpet ({posterEvents.length})
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={scrollPrev}
                    className="rounded-lg border border-white/10 bg-white/5 p-1 text-zinc-300 hover:text-white"
                    aria-label="Previous event poster"
                  >
                    <CaretLeft weight="bold" className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={scrollNext}
                    className="rounded-lg border border-white/10 bg-white/5 p-1 text-zinc-300 hover:text-white"
                    aria-label="Next event poster"
                  >
                    <CaretRight weight="bold" className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div ref={emblaRef} className="overflow-hidden">
                <div className="flex gap-2.5">
                  {posterEvents.map((ev) => (
                    <div
                      key={`poster-${ev.id}`}
                      onClick={() => setSelectedEvent(ev)}
                      className="min-w-[240px] sm:min-w-[270px] flex-shrink-0 cursor-pointer overflow-hidden rounded-xl border border-white/15 bg-zinc-950/80 hover:border-pink-400/60 transition group"
                    >
                      <div className="relative h-32 w-full overflow-hidden bg-zinc-900">
                        <img
                          src={ev.imageUrl}
                          alt={ev.title}
                          loading="lazy"
                          className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent" />
                        <div className="absolute left-2 top-2 flex items-center gap-1">
                          <span className="rounded-full bg-pink-500/90 px-2 py-0.5 font-mono text-[9px] font-bold text-white">
                            {ev.tag}
                          </span>
                          <span className="rounded-full bg-black/70 px-2 py-0.5 font-mono text-[9px] text-cyan-200">
                            {ev.location}
                          </span>
                        </div>
                        <p className="absolute bottom-2 left-2 right-2 line-clamp-2 font-sans text-xs font-semibold text-white">
                          {ev.title}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Event & Gist Cards Grid (4-Col Bento, Initial 4, Scrollable) */}
          <div className="max-h-[440px] overflow-y-auto pr-1 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            {filteredGists.length === 0 ? (
              <div className="col-span-full rounded-xl border border-white/10 bg-zinc-950/70 p-4 text-center font-sans text-xs text-zinc-400">
                {loading
                  ? `Scanning Nigerian events, posters & tea around ${town}...`
                  : `No events matched this state filter — try "All Nigeria" or tap Refresh!`}
              </div>
            ) : (
              (showAllGists ? filteredGists : filteredGists.slice(0, 4)).map((g) => {
                const r = reactions[g.id] || {};
                return (
                  <div
                    key={g.id}
                    className="min-w-0 flex flex-col justify-between rounded-xl border border-white/10 bg-zinc-950/80 p-3 hover:border-pink-400/45 transition"
                  >
                    <div className="flex gap-2.5">
                      {g.imageUrl && (
                        <img
                          src={g.imageUrl}
                          alt={g.title}
                          loading="lazy"
                          onClick={() => setSelectedEvent(g)}
                          className="h-16 w-16 shrink-0 cursor-pointer rounded-lg border border-white/10 object-cover"
                        />
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2 font-mono text-[9px]">
                          <span className="inline-flex items-center gap-1 rounded bg-pink-500/20 px-1.5 py-0.5 font-bold text-pink-200">
                            {g.tag} · {g.location}
                          </span>
                          <span className="text-zinc-400 truncate">
                            {g.source} · {g.pubDate}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedEvent(g)}
                          className="mt-1 text-left font-sans text-xs font-semibold text-white hover:text-pink-200 line-clamp-2"
                        >
                          {g.title}
                        </button>
                        <p className="mt-1 font-sans text-[11px] text-zinc-400 line-clamp-2">
                          {g.summary}
                        </p>
                      </div>
                    </div>

                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/5 pt-2 font-mono text-[10px]">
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
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedEvent(g)}
                          className="text-[10px] font-bold text-pink-300 hover:underline"
                        >
                          FULL DETAILS →
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
          {filteredGists.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllGists((v) => !v)}
              className="w-full rounded-xl border border-white/10 bg-white/5 py-1.5 font-sans text-xs font-medium text-pink-200 hover:bg-white/10 transition"
            >
              {showAllGists ? "Show Initial 4" : `Show All (${filteredGists.length})`}
            </button>
          )}
        </div>
      )}

      {tab === "UPCOMING" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1">
              {[
                { id: "ALL", label: "🌐 All Social Channels" },
                { id: "IG / TikTok", label: "🎬 Short Video" },
                { id: "X / Twitter", label: "⚡ Microblog" },
                { id: "Tix / Eventbrite", label: "🎟️ Ticketing" },
                { id: "YouTube", label: "📺 Video Stream" },
                { id: "Reddit NG", label: "💬 Community" },
              ].map((ch) => (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => setSocialChannel(ch.id)}
                  className={`rounded-lg px-2 py-1 font-mono text-[10px] font-bold transition ${
                    socialChannel === ch.id
                      ? "bg-amber-500 text-slate-950"
                      : "border border-white/10 bg-white/5 text-zinc-300 hover:text-white"
                  }`}
                >
                  {ch.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void fetchGists()}
              className="inline-flex items-center gap-1 rounded-xl border border-amber-400/35 bg-amber-500/10 px-2.5 py-1 font-sans text-[11px] font-medium text-amber-200 hover:bg-amber-500/25"
            >
              <ArrowsClockwise weight="bold" className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Sync Social
            </button>
          </div>

          <div className="max-h-[440px] overflow-y-auto pr-1 grid grid-cols-1 gap-2.5 sm:grid-cols-2 xl:grid-cols-4">
            {(showAllUpcoming
              ? upcomingEvents.filter((e) => socialChannel === "ALL" || e.channel === socialChannel)
              : upcomingEvents.filter((e) => socialChannel === "ALL" || e.channel === socialChannel).slice(0, 4)
            ).map((ev) => (
                <div
                  key={ev.id}
                  className="flex flex-col justify-between rounded-xl border border-amber-400/25 bg-zinc-950/80 p-3 hover:border-amber-400/60 transition"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[9px]">
                      <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-bold text-amber-200">
                        {ev.channel}
                      </span>
                      <span className="text-cyan-300">
                        📍 {ev.location} · {ev.dateHint}
                      </span>
                    </div>
                    <h4 className="font-sans text-xs font-semibold text-white line-clamp-2">
                      {ev.title}
                    </h4>
                    <p className="font-sans text-[11px] text-zinc-400 line-clamp-2">
                      {ev.summary}
                    </p>
                  </div>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 font-mono text-[9px]">
                    <span className="text-zinc-400 truncate">Source: {ev.source}</span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          downloadEventIcs({
                            id: ev.id,
                            title: ev.title,
                            summary: ev.summary,
                            source: ev.source,
                            url: ev.url,
                            tag: "EVENT",
                            location: ev.location,
                            pubDate: ev.dateHint,
                          })
                        }
                        className="inline-flex items-center gap-1 rounded border border-cyan-400/40 bg-cyan-500/15 px-2 py-0.5 font-bold text-cyan-200 hover:bg-cyan-500/25"
                      >
                        <CalendarPlus weight="duotone" className="h-3 w-3" /> REMIND
                      </button>
                      <a
                        href={ev.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 rounded bg-amber-500 px-2 py-0.5 font-bold text-slate-950 hover:bg-amber-400"
                      >
                        <ArrowSquareOut weight="bold" className="h-3 w-3" /> OPEN
                      </a>
                    </div>
                  </div>
                </div>
              ))}
          </div>
          {upcomingEvents.filter((e) => socialChannel === "ALL" || e.channel === socialChannel).length > 4 && (
            <button
              type="button"
              onClick={() => setShowAllUpcoming((v) => !v)}
              className="w-full rounded-xl border border-white/10 bg-white/5 py-1.5 font-sans text-xs font-medium text-amber-200 hover:bg-white/10 transition"
            >
              {showAllUpcoming ? "Show Initial 4" : "Show All Upcoming Events"}
            </button>
          )}
        </div>
      )}

      {tab === "GLOW" && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5 font-sans text-xs">
            {FIT_OCCASIONS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => {
                  setSelectedFit(f);
                  setAiFitTip("");
                  setCopiedCaption(false);
                }}
                className={`rounded-xl px-3 py-1.5 font-medium transition ${
                  selectedFit.id === f.id
                    ? "bg-fuchsia-500/25 text-fuchsia-200 ring-1 ring-fuchsia-400/50"
                    : "border border-white/10 bg-white/5 text-zinc-300 hover:text-white"
                }`}
              >
                {f.label}
              </button>
            ))}
            <button
              type="button"
              disabled={aiFitBusy}
              onClick={() => void askAiStylist(selectedFit.label)}
              className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-fuchsia-500 px-3 py-1.5 font-sans text-xs font-semibold text-white hover:brightness-110 disabled:opacity-50"
            >
              <MagicWand weight="duotone" className="h-3.5 w-3.5" />{" "}
              {aiFitBusy ? "Styling..." : `AI Stylist (${tempC}°C)`}
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 font-sans text-xs">
            <div className="rounded-xl border border-pink-400/25 bg-zinc-950/80 p-3">
              <div className="font-mono text-[10px] font-bold uppercase text-pink-300">👗 Outfit Formula</div>
              <p className="mt-1.5 text-zinc-200 leading-relaxed">{selectedFit.outfit}</p>
            </div>
            <div className="rounded-xl border border-fuchsia-400/25 bg-zinc-950/80 p-3">
              <div className="font-mono text-[10px] font-bold uppercase text-fuchsia-300">✨ Beauty &amp; Glow</div>
              <p className="mt-1.5 text-zinc-200 leading-relaxed">{selectedFit.beauty}</p>
            </div>
            <div className="rounded-xl border border-amber-400/25 bg-zinc-950/80 p-3 flex flex-col justify-between">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase text-amber-300">📸 IG / TikTok Caption</div>
                <p className="mt-1.5 text-amber-100 leading-relaxed">&ldquo;{selectedFit.caption}&rdquo;</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(selectedFit.caption);
                  setCopiedCaption(true);
                  toast.success("Caption copied!");
                  setTimeout(() => setCopiedCaption(false), 1600);
                }}
                className="mt-2 inline-flex w-fit items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/15 px-2 py-1 font-mono text-[10px] font-bold text-amber-200"
              >
                {copiedCaption ? <Check weight="bold" className="h-3 w-3" /> : <Copy weight="duotone" className="h-3 w-3" />}
                {copiedCaption ? "COPIED" : "COPY CAPTION"}
              </button>
            </div>
          </div>

          {aiFitTip && (
            <div className="rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/10 p-3 font-sans text-xs text-fuchsia-100">
              <span className="font-semibold text-pink-300">✨ AI Stylist ({town} {tempC}°C): </span>
              {aiFitTip}
            </div>
          )}
        </div>
      )}

      {tab === "AURA" && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-rose-400/30 bg-zinc-950/80 p-3.5 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[10px] font-extrabold text-rose-300">{aura.badge}</span>
                <button
                  type="button"
                  onClick={() => {
                    setAuraIdx((i) => i + 1);
                    try {
                      confetti({ particleCount: 25, spread: 50, origin: { y: 0.7 } });
                    } catch {}
                  }}
                  className="rounded-lg bg-rose-500/20 px-2.5 py-1 font-mono text-[10px] font-bold text-rose-200 hover:bg-rose-500/35"
                >
                  ✨ DRAW NEW AURA
                </button>
              </div>
              <div className="font-sans text-sm font-semibold text-white">{aura.color}</div>
              <p className="font-sans text-xs text-zinc-300">{aura.vibe}</p>
              <div className="rounded-lg bg-white/5 px-2.5 py-2 font-sans text-xs text-pink-200">
                &ldquo;{aura.affirmation}&rdquo; · <span className="text-amber-300">Peak Hour: {aura.luckyTime}</span>
              </div>
            </div>

            <form onSubmit={runVibeMatch} className="rounded-xl border border-pink-400/30 bg-zinc-950/80 p-3.5 space-y-2.5">
              <div className="flex items-center gap-1.5 font-mono text-[10px] font-extrabold text-pink-300">
                <Heart weight="duotone" className="h-3.5 w-3.5 text-rose-400" />
                BESTIE / CRUSH VIBE CHECK
              </div>
              <div className="flex flex-wrap gap-1.5">
                <input
                  type="text"
                  value={crushName1}
                  onChange={(e) => setCrushName1(e.target.value)}
                  placeholder="Your name..."
                  className="min-w-[110px] flex-1 rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 font-sans text-xs text-white placeholder:text-zinc-500 focus:border-pink-400 focus:outline-none"
                />
                <input
                  type="text"
                  value={crushName2}
                  onChange={(e) => setCrushName2(e.target.value)}
                  placeholder="Bestie / Crush name..."
                  className="min-w-[110px] flex-1 rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 font-sans text-xs text-white placeholder:text-zinc-500 focus:border-pink-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-pink-500 px-3 py-1.5 font-mono text-[10px] font-bold text-white hover:bg-pink-400"
                >
                  CHECK %
                </button>
              </div>
              {vibeScore && (
                <div className="rounded-lg border border-pink-400/35 bg-pink-500/15 px-3 py-2 font-sans text-xs text-pink-100">
                  <strong className="text-sm text-amber-200">{vibeScore.pct}% Match</strong> — {vibeScore.note}
                </div>
              )}
            </form>
          </div>

          {/* Interactive Girls Spill-the-Tea Polls */}
          <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
            {GIRLS_POLLS.map((poll) => {
              const counts = pollVotes[poll.id] || [1, 1, 1];
              const total = counts.reduce((a, b) => a + b, 0);
              const picked = userVoted[poll.id];
              return (
                <div key={poll.id} className="rounded-xl border border-pink-400/20 bg-zinc-950/75 p-3 space-y-2">
                  <p className="font-sans text-xs font-semibold text-white">{poll.question}</p>
                  <div className="space-y-1.5">
                    {poll.options.map((opt, idx) => {
                      const pct = Math.round(((counts[idx] || 0) / Math.max(1, total)) * 100);
                      const isPicked = picked === idx;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => votePoll(poll.id, idx)}
                          className={`relative w-full overflow-hidden rounded-lg border px-2.5 py-1.5 text-left font-sans text-xs transition ${
                            isPicked
                              ? "border-pink-400/60 bg-pink-500/15 text-white"
                              : "border-white/10 bg-white/5 text-zinc-200 hover:border-pink-400/40"
                          }`}
                        >
                          {picked !== undefined && (
                            <span
                              className="absolute inset-y-0 left-0 bg-pink-500/20 transition-all duration-500"
                              style={{ width: `${pct}%` }}
                            />
                          )}
                          <span className="relative flex items-center justify-between gap-2">
                            <span>{opt}</span>
                            {picked !== undefined && (
                              <span className="font-mono text-[10px] font-bold text-pink-300">{pct}%</span>
                            )}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Cobalt Viral Clip & Audio Saver */}
      <form
        onSubmit={(e) => void extractClip(e)}
        className="flex flex-wrap items-center gap-1.5 rounded-xl border border-pink-400/25 bg-zinc-950/75 p-2.5 font-mono text-[10px]"
      >
        <span className="font-bold text-pink-300 shrink-0">🎬 SAVE SOCIAL CLIP:</span>
        <input
          type="url"
          value={clipUrl}
          onChange={(e) => setClipUrl(e.target.value)}
          placeholder="Paste any social video or clip link..."
          className="min-w-[160px] flex-1 rounded-lg border border-white/10 bg-zinc-900 px-2.5 py-1.5 text-white placeholder:text-zinc-500 focus:border-pink-400 focus:outline-none"
        />
        <label className="inline-flex items-center gap-1 text-zinc-300 cursor-pointer shrink-0 px-1">
          <input
            type="checkbox"
            checked={clipAudioOnly}
            onChange={(e) => setClipAudioOnly(e.target.checked)}
            className="accent-pink-500"
          />
          MP3
        </label>
        <button
          type="submit"
          disabled={clipBusy || !clipUrl.trim()}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-pink-500 px-3 py-1.5 font-bold text-white hover:bg-pink-400 disabled:opacity-45"
        >
          <DownloadSimple weight="bold" className="h-3.5 w-3.5" /> {clipBusy ? "EXTRACTING..." : "GET CLIP"}
        </button>
        {clipResult && (
          <a
            href={clipResult.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-emerald-400/50 bg-emerald-500/20 px-2.5 py-1.5 font-bold text-emerald-200 hover:bg-emerald-500/35"
          >
            ⬇ DOWNLOAD READY
          </a>
        )}
      </form>

      {/* Event Full Details & Poster Modal */}
      {selectedEvent &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="fixed inset-0 z-[1150] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
            onClick={() => setSelectedEvent(null)}
          >
            <div
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-pink-400/40 bg-zinc-950 p-5 shadow-2xl space-y-3"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[10px]">
                  <span className="rounded-full bg-pink-500/25 px-2.5 py-0.5 font-bold text-pink-200">
                    {selectedEvent.tag}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-0.5 text-cyan-200">
                    <MapPinLine weight="duotone" className="h-3 w-3" /> {selectedEvent.location}, Nigeria
                  </span>
                  <span className="text-zinc-400">{selectedEvent.pubDate}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedEvent(null)}
                  className="rounded-lg bg-white/10 p-1.5 text-zinc-300 hover:text-white"
                >
                  <X weight="bold" className="h-4 w-4" />
                </button>
              </div>

              {selectedEvent.imageUrl && (
                <div className="overflow-hidden rounded-xl border border-white/10">
                  <img
                    src={selectedEvent.imageUrl}
                    alt={selectedEvent.title}
                    className="max-h-64 w-full object-cover"
                  />
                </div>
              )}

              <h4 className="font-sans text-base font-bold text-white leading-snug">
                {selectedEvent.title}
              </h4>

              <p className="font-sans text-xs leading-relaxed text-zinc-300">
                {selectedEvent.summary}
              </p>

              <p className="font-mono text-[10px] text-zinc-400">
                Source: <strong className="text-pink-300">{selectedEvent.source}</strong>
              </p>

              <div className="flex flex-wrap items-center gap-2 border-t border-white/10 pt-3">
                <button
                  type="button"
                  onClick={() => downloadEventIcs(selectedEvent)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-2 font-mono text-[10px] font-bold text-cyan-200 hover:bg-cyan-500/25"
                >
                  <CalendarPlus weight="duotone" className="h-3.5 w-3.5" /> SAVE TO CALENDAR (.ICS)
                </button>

                <ShareCardButton
                  compact
                  payload={{
                    badge: `${selectedEvent.tag} · ${selectedEvent.location}`,
                    title: selectedEvent.title,
                    body: selectedEvent.summary,
                    location: `${selectedEvent.location}, Nigeria`,
                    imageUrl: selectedEvent.imageUrl,
                  }}
                />

                {onOpenReader && (
                  <button
                    type="button"
                    onClick={() => {
                      onOpenReader({
                        title: selectedEvent.title,
                        url: selectedEvent.url,
                        source: selectedEvent.source,
                        subtitle: selectedEvent.summary,
                      });
                      setSelectedEvent(null);
                    }}
                    className="rounded-xl border border-white/15 bg-white/5 px-3 py-2 font-mono text-[10px] font-bold text-zinc-200 hover:bg-white/10"
                  >
                    READ IN-APP
                  </button>
                )}

                <a
                  href={selectedEvent.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ml-auto inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-pink-500 to-fuchsia-500 px-3.5 py-2 font-mono text-[10px] font-bold text-white hover:brightness-110"
                >
                  <ArrowSquareOut weight="bold" className="h-3.5 w-3.5" /> OPEN EVENT / TICKETS
                </a>
              </div>
            </div>
          </div>,
          document.body
        )}
    </section>
  );
}
