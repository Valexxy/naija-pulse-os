"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import {
  CalendarClock,
  ChevronDown,
  ChevronUp,
  MapPin,
  Radio,
  RefreshCw,
  Search,
  Sparkles,
  BookOpen,
} from "lucide-react";
import type { LiveSocialEvent, EventVenue } from "@/app/api/live-events/route";
import type { ReaderTarget } from "./InAppReaderModal";
import { ShareCardButton } from "./SocialShareCard";

interface LiveSocialEventsSectionProps {
  stateName: string;
  townName: string;
  lat: number;
  lng: number;
  onOpenReader?: (target: ReaderTarget) => void;
}

const FILTER_TABS = [
  { id: "ALL", label: "All Events" },
  { id: "LIVE NOW", label: "🔴 Live Now" },
  { id: "UPCOMING", label: "📅 Upcoming" },
  { id: "Concerts & Nightlife", label: "🎵 Concerts & Nightlife" },
  { id: "Culture & Festivals", label: "🎭 Culture & Festivals" },
  { id: "Tech & Campus", label: "💻 Tech & Campus" },
  { id: "Social & Comedy", label: "🥂 Social & Comedy" },
] as const;

const SAVED_EVENTS_KEY = "naija_pulse_saved_events_v1";

function buildGoogleCalendarUrl(ev: LiveSocialEvent): string {
  const startRaw = (ev.startDate || "").replace(/-/g, "");
  const endRaw = (ev.endDate || ev.startDate || "").replace(/-/g, "");
  const validStart = /^\d{8}$/.test(startRaw)
    ? startRaw
    : new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const validEnd = /^\d{8}$/.test(endRaw) ? endRaw : validStart;

  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: ev.title,
    dates: `${validStart}T180000/${validEnd}T235900`,
    ctz: "Africa/Lagos",
    details: `${ev.summary}\n\nEvent Link: ${ev.url}`,
    location: ev.locationLabel,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export function LiveSocialEventsSection({
  stateName,
  townName,
  lat,
  lng,
  onOpenReader,
}: LiveSocialEventsSectionProps) {
  const [events, setEvents] = useState<LiveSocialEvent[]>([]);
  const [venues, setVenues] = useState<EventVenue[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<string>("ALL");
  const [query, setQuery] = useState("");
  const [expanded, setExpanded] = useState(false);
  const [showVenues, setShowVenues] = useState(false);
  const [savedIds, setSavedIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SAVED_EVENTS_KEY);
      if (raw) setSavedIds(JSON.parse(raw) as Record<string, boolean>);
    } catch {}
  }, []);

  const effectiveState = stateName || "Lagos";
  const effectiveTown = townName || effectiveState;

  const loadEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/live-events?state=${encodeURIComponent(effectiveState)}&town=${encodeURIComponent(effectiveTown)}&lat=${lat}&lng=${lng}`
      );
      if (res.ok) {
        const data = (await res.json()) as {
          events?: LiveSocialEvent[];
          venues?: EventVenue[];
        };
        setEvents(Array.isArray(data.events) ? data.events : []);
        setVenues(Array.isArray(data.venues) ? data.venues : []);
      }
    } catch {
      // keep existing items on transient network error
    } finally {
      setLoading(false);
    }
  }, [effectiveState, effectiveTown, lat, lng]);

  useEffect(() => {
    void loadEvents();
  }, [loadEvents]);

  const filteredEvents = useMemo(() => {
    const q = query.trim().toLowerCase();
    return events.filter((e) => {
      if (activeFilter === "LIVE NOW" && e.status !== "LIVE NOW") return false;
      if (activeFilter === "UPCOMING" && e.status !== "UPCOMING") return false;
      if (
        activeFilter !== "ALL" &&
        activeFilter !== "LIVE NOW" &&
        activeFilter !== "UPCOMING" &&
        e.category !== activeFilter
      ) {
        return false;
      }
      if (!q) return true;
      return (
        e.title.toLowerCase().includes(q) ||
        e.summary.toLowerCase().includes(q) ||
        e.locationLabel.toLowerCase().includes(q) ||
        e.category.toLowerCase().includes(q)
      );
    });
  }, [events, activeFilter, query]);

  // Collapsible after 2 events by default
  const visibleEvents = expanded ? filteredEvents : filteredEvents.slice(0, 2);
  const liveCount = events.filter((e) => e.status === "LIVE NOW").length;
  const upcomingCount = events.filter((e) => e.status === "UPCOMING").length;

  const openEventDetails = (ev: LiveSocialEvent) => {
    onOpenReader?.({
      title: ev.title,
      source: ev.sourceLabel,
      url: ev.url,
      subtitle: `${ev.category} · ${ev.locationLabel}${typeof ev.distanceKm === "number" ? ` (${ev.distanceKm} km away)` : ""} · ${ev.dateLabel}`,
      fullContent: `${ev.summary}\n\nVenue & Location: ${ev.locationLabel}\nDate / Window: ${ev.dateLabel}\nCategory: ${ev.category}`,
      imageUrl: ev.imageUrl,
      images: ev.imageUrl ? [ev.imageUrl] : undefined,
    });
  };

  const handleRemindMe = async (ev: LiveSocialEvent) => {
    // 1. Persist saved reminder state
    setSavedIds((prev) => {
      const next = { ...prev, [ev.id]: true };
      try {
        localStorage.setItem(SAVED_EVENTS_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });

    // 2. Open Google Calendar with pre-filled WAT date, venue & link
    const gcalUrl = buildGoogleCalendarUrl(ev);
    if (typeof window !== "undefined") {
      window.open(gcalUrl, "_blank", "noopener,noreferrer");
    }

    // 3. Fire real Browser Notification + In-App Toast
    toast.success(`Reminder & Google Calendar ready: ${ev.title}`, {
      description: `${ev.dateLabel} · ${ev.locationLabel}`,
    });

    if (typeof window !== "undefined" && "Notification" in window) {
      try {
        const perm =
          Notification.permission === "default"
            ? await Notification.requestPermission()
            : Notification.permission;
        if (perm === "granted") {
          new Notification(`🎉 Event Reminder: ${ev.title}`, {
            body: `${ev.dateLabel} · ${ev.locationLabel}`,
            icon: ev.imageUrl || "/icon-192x192.png",
          });
        }
      } catch {}
    }
  };

  return (
    <section
      id="sec-live-events"
      className="bento-card rounded-2xl border-fuchsia-500/35 bg-gradient-to-br from-slate-950 via-[#12091f] to-fuchsia-950/20 p-4 shadow-2xl space-y-3"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="min-w-[220px] flex-1 space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="font-mono text-sm font-bold uppercase tracking-wider text-fuchsia-300 flex items-center gap-1.5">
              <Sparkles className="h-4 w-4 text-amber-300" />
              Live &amp; Upcoming Social Events
            </h3>
            <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-200">
              <Radio className="h-3 w-3 animate-pulse" /> {liveCount} LIVE · {upcomingCount} UPCOMING
            </span>
          </div>
          <p className="font-sans text-xs text-slate-300 leading-snug">
            Coordinate-ranked concerts, raves, festivals, comedy nights &amp; tech meetups around{" "}
            <span className="font-bold text-white">{effectiveTown}, {effectiveState}</span>{" "}
            <span className="font-mono text-[10px] text-cyan-300">
              ({lat.toFixed(2)}, {lng.toFixed(2)})
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <button
            type="button"
            onClick={() => void loadEvents()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-fuchsia-400/40 bg-fuchsia-500/15 px-3 py-1.5 font-mono text-[11px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/25 disabled:opacity-50 transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            {loading ? "Syncing..." : "Refresh"}
          </button>
          {venues.length > 0 && (
            <button
              type="button"
              onClick={() => setShowVenues((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 font-mono text-[11px] font-bold text-cyan-200 hover:bg-cyan-500/25 transition"
            >
              <MapPin className="h-3.5 w-3.5" />
              Nearby Venues ({venues.length})
            </button>
          )}
        </div>
      </div>

      {/* Filter Pills + Search */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          {FILTER_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveFilter(t.id)}
              className={`rounded-full px-2.5 py-1 font-mono text-[10px] font-bold transition ${
                activeFilter === t.id
                  ? "border border-fuchsia-400 bg-fuchsia-500/30 text-white"
                  : "border border-white/10 bg-white/5 text-slate-300 hover:border-fuchsia-400/40 hover:text-white"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative w-full sm:w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={`Search ${effectiveTown} events...`}
            className="w-full rounded-xl border border-white/15 bg-slate-900/80 py-1.5 pl-8 pr-3 font-mono text-[11px] text-white placeholder:text-slate-400 focus:border-fuchsia-400 focus:outline-none"
          />
        </div>
      </div>

      {/* Collapsible Nearby Event Venues */}
      {showVenues && venues.length > 0 && (
        <div className="rounded-xl border border-cyan-500/25 bg-slate-900/70 p-3 space-y-2">
          <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-300">
            📍 Nearby Event Venues &amp; Hangout Spots ({effectiveTown})
          </div>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {venues.map((v) => (
              <div
                key={v.id}
                className="rounded-lg border border-white/10 bg-slate-950/80 p-2 space-y-0.5"
              >
                <div className="font-sans text-xs font-bold text-white break-words">
                  {v.name}
                </div>
                <div className="font-mono text-[10px] text-cyan-300">
                  {v.category} · {v.distanceKm} km away
                </div>
                <div className="font-sans text-[10px] text-slate-400 break-words">
                  {v.address}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Events Grid (Collapsible after 2 events) */}
      {loading && events.length === 0 ? (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {[0, 1].map((i) => (
            <div
              key={i}
              className="h-28 animate-pulse rounded-xl border border-white/10 bg-white/5"
            />
          ))}
        </div>
      ) : visibleEvents.length === 0 ? (
        <div className="rounded-xl border border-white/10 bg-slate-900/60 p-4 text-center font-mono text-xs text-slate-300">
          No matching social events found for {effectiveTown}, {effectiveState}. Try clearing filters or refreshing.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-2.5 md:grid-cols-2">
          {visibleEvents.map((ev) => {
            const isLive = ev.status === "LIVE NOW";
            const isSaved = !!savedIds[ev.id];
            return (
              <article
                key={ev.id}
                className="flex flex-col justify-between gap-2.5 rounded-xl border border-white/12 bg-slate-900/75 p-3 transition hover:border-fuchsia-400/45"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-1.5 font-mono text-[10px]">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-bold ${
                          isLive
                            ? "border border-rose-400/50 bg-rose-500/20 text-rose-200"
                            : "border border-cyan-400/40 bg-cyan-500/15 text-cyan-200"
                        }`}
                      >
                        {isLive ? "● LIVE NOW" : `📅 ${ev.dateLabel}`}
                      </span>
                      <span className="rounded-full border border-fuchsia-400/30 bg-fuchsia-500/15 px-2 py-0.5 text-fuchsia-200 font-bold">
                        {ev.category}
                      </span>
                    </div>
                    {typeof ev.distanceKm === "number" && (
                      <span className="text-cyan-300 font-bold">
                        {ev.distanceKm} km
                      </span>
                    )}
                  </div>

                  <div
                    onClick={() => openEventDetails(ev)}
                    className="cursor-pointer space-y-2 group"
                  >
                    {ev.imageUrl && (
                      <div className="overflow-hidden rounded-xl border border-white/10 bg-black/45">
                        <img
                          src={ev.imageUrl}
                          alt={ev.title}
                          onError={(e) => {
                            e.currentTarget.style.display = "none";
                          }}
                          className="max-h-64 w-full object-contain"
                        />
                      </div>
                    )}
                    <div className="space-y-1">
                      <h4 className="break-words font-sans text-sm font-bold leading-snug text-white group-hover:text-fuchsia-200 transition">
                        {ev.title}
                      </h4>
                      <p className="break-words font-sans text-xs leading-relaxed text-slate-300">
                        {ev.summary}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9px]">
                    <span className="rounded-md border border-emerald-400/35 bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-200">
                      ✓ {ev.authenticityScore}% Authentic · {ev.sourceRefs.length} Refs
                    </span>
                    {ev.sourceRefs.map((ref, idx) => (
                      <a
                        key={`${ref.label}-${idx}`}
                        href={ref.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md border border-white/10 bg-white/5 px-1.5 py-0.5 text-slate-300 hover:border-cyan-400/50 hover:text-white transition"
                      >
                        {ref.label} ↗
                      </a>
                    ))}
                  </div>
                  {ev.socialSearchLinks && (
                    <div className="flex flex-wrap items-center gap-1.5 font-mono text-[9px]">
                      <span className="text-slate-400">Social Buzz:</span>
                      <a
                        href={ev.socialSearchLinks.x}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md border border-sky-400/30 bg-sky-500/10 px-1.5 py-0.5 text-sky-200 hover:bg-sky-500/20"
                      >
                        X Live ↗
                      </a>
                      <a
                        href={ev.socialSearchLinks.instagram}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md border border-pink-400/30 bg-pink-500/10 px-1.5 py-0.5 text-pink-200 hover:bg-pink-500/20"
                      >
                        IG Flyers ↗
                      </a>
                      <a
                        href={ev.socialSearchLinks.tiktok}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="rounded-md border border-fuchsia-400/30 bg-fuchsia-500/10 px-1.5 py-0.5 text-fuchsia-200 hover:bg-fuchsia-500/20"
                      >
                        TikTok Clips ↗
                      </a>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/10">
                  <span className="inline-flex items-center gap-1 font-mono text-[10px] text-emerald-300">
                    <MapPin className="h-3 w-3 shrink-0" /> {ev.locationLabel}
                  </span>

                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEventDetails(ev)}
                      className="inline-flex items-center gap-1 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2 py-1 font-mono text-[10px] font-bold text-emerald-200 hover:bg-emerald-500/30 transition"
                    >
                      <BookOpen className="h-3 w-3" /> DETAILS
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleRemindMe(ev)}
                      title="Add to Google Calendar & enable notification"
                      className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 font-mono text-[10px] font-bold transition ${
                        isSaved
                          ? "border-amber-400 bg-amber-500/25 text-amber-100"
                          : "border-white/15 bg-white/5 text-slate-200 hover:border-amber-400/50"
                      }`}
                    >
                      <CalendarClock className="h-3 w-3" />
                      {isSaved ? "SAVED · GCAL ✓" : "REMIND + GCAL"}
                    </button>
                    <ShareCardButton
                      compact
                      payload={{
                        badge: `${ev.status} · ${ev.locationLabel}`,
                        title: ev.title,
                        body: ev.summary,
                        imageUrl: ev.imageUrl,
                      }}
                    />
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Expand / Collapse after 2 events */}
      {filteredEvents.length > 2 && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="w-full flex items-center justify-center gap-1.5 rounded-xl border border-fuchsia-400/30 bg-fuchsia-500/10 py-2 font-mono text-[11px] font-bold text-fuchsia-200 hover:bg-fuchsia-500/20 transition"
        >
          {expanded ? (
            <>
              <ChevronUp className="h-3.5 w-3.5" /> COLLAPSE TO 2 EVENTS ▲
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5" /> VIEW ALL {filteredEvents.length} EVENTS ▼
            </>
          )}
        </button>
      )}
    </section>
  );
}
