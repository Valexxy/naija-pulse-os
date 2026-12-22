"use client";

import * as React from "react";
import { useState, useEffect, useCallback } from "react";
import { Bell, MapPin, Share2, Eye, AlertTriangle, Clock, Radio, Tv, Music, Globe, MessageSquare, Zap, ChevronDown, ChevronUp, Plus, Minus, Filter, BellOff, BellRing } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn, formatDistance, generateId, calculateRelevance } from "@/lib/utils";

interface Coordinate {
  lat: number;
  lng: number;
}

interface ExpectedNewsItem {
  id: string;
  title: string;
  description?: string;
  category: "politics" | "business" | "security" | "weather" | "entertainment" | "infrastructure" | "health" | "custom";
  expectedAt: string; // ISO timestamp
  anchor: {
    lat: number;
    lng: number;
    radiusKm: number;
    label: string;
    hierarchy: {
      coordinate: string;
      localArea: string;
      lga: string;
      state: string;
      country: string;
    };
  };
  keywords: string[];
  status: "scheduled" | "breaking" | "unfolding" | "resolved" | "cancelled";
  remindAt: string[]; // ["24h", "1h", "at_time"]
  notifyVia: ("push" | "sse" | "email" | "webhook")[];
  liveUpdates: LiveUpdate[];
  socialPulse?: SocialPulseSnapshot;
  createdAt: string;
  updatedAt: string;
}

interface LiveUpdate {
  id: string;
  timestamp: string;
  source: "official" | "social" | "radio" | "tv" | "witness" | "agent";
  sourceName: string;
  coordinate: { lat: number; lng: number };
  content: string;
  media?: { type: "image" | "video" | "audio"; url: string }[];
  verification: "unverified" | "cross-referenced" | "confirmed";
  agentAnalysis?: string;
}

interface SocialPulseSnapshot {
  platform: "bluesky" | "mastodon" | "nostr" | "rss" | "web";
  query: string;
  radiusKm: number;
  posts: SocialPost[];
  sentiment: "positive" | "neutral" | "negative" | "mixed";
  velocity: number; // posts/minute
  lastFetched: string;
}

interface SocialPost {
  id: string;
  platform: string;
  author: { handle: string; displayName: string; verified: boolean; followers: number };
  coordinate?: { lat: number; lng: number; placeName?: string };
  content: string;
  media?: string[];
  engagement: { likes: number; reposts: number; replies: number };
  publishedAt: string;
  language: string;
}

interface ExpectedNewsSectionProps {
  userCoordinate: Coordinate;
  onCoordinateChange?: (coord: Coordinate) => void;
}

const CATEGORY_ICONS: Record<string, React.ReactNode> = {
  politics: <Zap className="h-3 w-3" />,
  business: <Radio className="h-3 w-3" />,
  security: <AlertTriangle className="h-3 w-3" />,
  weather: <Globe className="h-3 w-3" />,
  entertainment: <Music className="h-3 w-3" />,
  infrastructure: <Tv className="h-3 w-3" />,
  health: <MessageSquare className="h-3 w-3" />,
  custom: <Plus className="h-3 w-3" />,
};

const CATEGORY_COLORS: Record<string, string> = {
  politics: "bg-rose-500/20 text-rose-400 border-rose-500/30",
  business: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
  security: "bg-red-500/20 text-red-400 border-red-500/30",
  weather: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
  entertainment: "bg-fuchsia-500/20 text-fuchsia-400 border-fuchsia-500/30",
  infrastructure: "bg-amber-500/20 text-amber-400 border-amber-500/30",
  health: "bg-green-500/20 text-green-400 border-green-500/30",
  custom: "bg-violet-500/20 text-violet-400 border-violet-500/30",
};

const STATUS_CONFIG: Record<string, { icon: React.ReactNode; label: string; className: string }> = {
  scheduled: { icon: <Clock className="h-3 w-3" />, label: "SCHEDULED", className: "bg-amber-500/20 text-amber-400 border-amber-500/30" },
  breaking: { icon: <Zap className="h-3 w-3" />, label: "BREAKING", className: "bg-rose-500/20 text-rose-400 border-rose-500/30 animate-pulse" },
  unfolding: { icon: <Radio className="h-3 w-3" />, label: "UNFOLDING", className: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30" },
  resolved: { icon: <BellRing className="h-3 w-3" />, label: "RESOLVED", className: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30" },
  cancelled: { icon: <BellOff className="h-3 w-3" />, label: "CANCELLED", className: "bg-slate-500/20 text-slate-400 border-slate-500/30" },
};

const SOURCE_ICONS: Record<string, React.ReactNode> = {
  official: <Globe className="h-3 w-3" />,
  social: <MessageSquare className="h-3 w-3" />,
  radio: <Radio className="h-3 w-3" />,
  tv: <Tv className="h-3 w-3" />,
  witness: <MapPin className="h-3 w-3" />,
  agent: <Zap className="h-3 w-3" />,
};

export function ExpectedNewsSection({ userCoordinate, onCoordinateChange }: ExpectedNewsSectionProps) {
  const [expectedNews, setExpectedNews] = useState<ExpectedNewsItem[]>([]);
  const [expandedIds, setExpandedIds] = useState<Set<string>>(new Set());
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newEventForm, setNewEventForm] = useState({
    title: "",
    description: "",
    category: "custom" as ExpectedNewsItem["category"],
    expectedAt: new Date(Date.now() + 3600000).toISOString().slice(0, 16),
    radiusKm: 1,
    keywords: "",
    remindAt: ["1h", "at_time"],
  });

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem("np_expected_news");
      if (stored) {
        const parsed = JSON.parse(stored);
        setExpectedNews(parsed);
      }
    } catch (e) {
      console.error("Failed to load expected news:", e);
    }
  }, []);

  // Persist to localStorage
  useEffect(() => {
    try {
      localStorage.setItem("np_expected_news", JSON.stringify(expectedNews));
    } catch (e) {
      console.error("Failed to save expected news:", e);
    }
  }, [expectedNews]);

  // Check for reminders
  useEffect(() => {
    const interval = setInterval(() => {
      const now = new Date();
      expectedNews.forEach((event) => {
        if (event.status !== "scheduled" && event.status !== "unfolding") return;
        const expectedTime = new Date(event.expectedAt);
        const diffMs = expectedTime.getTime() - now.getTime();
        const diffMins = diffMs / 60000;

        event.remindAt.forEach((reminder) => {
          let triggerMins: number;
          if (reminder === "at_time") triggerMins = 0;
          else if (reminder.endsWith("h")) triggerMins = parseInt(reminder) * 60;
          else if (reminder.endsWith("m")) triggerMins = parseInt(reminder);
          else return;

          if (Math.abs(diffMins - triggerMins) < 1) {
            // Trigger notification
            if (event.notifyVia.includes("push") && "Notification" in window && Notification.permission === "granted") {
              new Notification(`📅 ${event.title}`, {
                body: `Expected news event starting ${reminder === "at_time" ? "now" : `in ${reminder}`}`,
                tag: event.id,
              });
            }
            // Update status to unfolding if it's breaking time
            if (triggerMins <= 5 && event.status === "scheduled") {
              setExpectedNews((prev) =>
                prev.map((e) => (e.id === event.id ? { ...e, status: "unfolding" as const } : e))
              );
            }
          }
        });
      });
    }, 30000); // Check every 30 seconds

    return () => clearInterval(interval);
  }, [expectedNews]);

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const createEvent = () => {
    const event: ExpectedNewsItem = {
      id: generateId("news-"),
      title: newEventForm.title,
      description: newEventForm.description,
      category: newEventForm.category,
      expectedAt: newEventForm.expectedAt + ":00",
      anchor: {
        lat: userCoordinate.lat,
        lng: userCoordinate.lng,
        radiusKm: newEventForm.radiusKm,
        label: "Current Location",
        hierarchy: {
          coordinate: `${userCoordinate.lat.toFixed(4)}, ${userCoordinate.lng.toFixed(4)}`,
          localArea: "Current Area",
          lga: "Current LGA",
          state: "Current State",
          country: "Nigeria",
        },
      },
      keywords: newEventForm.keywords.split(",").map((k) => k.trim()).filter(Boolean),
      status: "scheduled",
      remindAt: newEventForm.remindAt,
      notifyVia: ["push", "sse"],
      liveUpdates: [],
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    setExpectedNews((prev) => [event, ...prev]);
    setShowCreateModal(false);
    setNewEventForm({
      title: "",
      description: "",
      category: "custom",
      expectedAt: new Date(Date.now() + 3600000).toISOString().slice(0, 16),
      radiusKm: 1,
      keywords: "",
      remindAt: ["1h", "at_time"],
    });
  };

  const addLiveUpdate = (eventId: string, update: Omit<LiveUpdate, "id" | "timestamp">) => {
    const newUpdate: LiveUpdate = {
      ...update,
      id: generateId("update-"),
      timestamp: new Date().toISOString(),
    };

    setExpectedNews((prev) =>
      prev.map((event) =>
        event.id === eventId
          ? {
              ...event,
              liveUpdates: [newUpdate, ...event.liveUpdates],
              status: "unfolding",
              updatedAt: new Date().toISOString(),
            }
          : event
      )
    );
  };

  const followEvent = (eventId: string) => {
    setExpectedNews((prev) =>
      prev.map((event) =>
        event.id === eventId ? { ...event, status: "unfolding" as const } : event
      )
    );
  };

  const filteredNews = expectedNews
    .filter((event) => {
      if (filterStatus !== "all" && event.status !== filterStatus) return false;
      if (filterCategory !== "all" && event.category !== filterCategory) return false;
      return true;
    })
    .sort((a, b) => new Date(a.expectedAt).getTime() - new Date(b.expectedAt).getTime());

  const getRelevance = (event: ExpectedNewsItem) => {
    return calculateRelevance(
      userCoordinate.lat,
      userCoordinate.lng,
      event.anchor.lat,
      event.anchor.lng,
      50
    );
  };

  const formatTimeUntil = (isoString: string) => {
    const target = new Date(isoString);
    const now = new Date();
    const diffMs = target.getTime() - now.getTime();

    if (diffMs <= 0) return "NOW";

    const mins = Math.floor(diffMs / 60000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);

    if (days > 0) return `${days}d ${hours % 24}h`;
    if (hours > 0) return `${hours}h ${mins % 60}m`;
    return `${mins}m`;
  };

  return (
    <div className="bento-card rounded-2xl border-emerald-500/30 p-4 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 font-mono text-[10px] font-bold text-emerald-300">
            <Bell className="h-3.5 w-3.5" />
            EXPECTED NEWS
          </div>
          <span className="text-sm font-extrabold tracking-tight text-white">
            {expectedNews.length} EVENT{expectedNews.length !== 1 ? "S" : ""} WATCHING
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Filters */}
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] text-slate-300 focus:border-emerald-400 focus:outline-none"
          >
            <option value="all">ALL STATUS</option>
            <option value="breaking">🔴 BREAKING</option>
            <option value="unfolding">📡 UNFOLDING</option>
            <option value="scheduled">🟡 SCHEDULED</option>
            <option value="resolved">🟢 RESOLVED</option>
            <option value="cancelled">⚪ CANCELLED</option>
          </select>

          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1 font-mono text-[10px] text-slate-300 focus:border-emerald-400 focus:outline-none"
          >
            <option value="all">ALL CATEGORIES</option>
            <option value="politics">POLITICS</option>
            <option value="business">BUSINESS</option>
            <option value="security">SECURITY</option>
            <option value="weather">WEATHER</option>
            <option value="entertainment">ENTERTAINMENT</option>
            <option value="infrastructure">INFRASTRUCTURE</option>
            <option value="health">HEALTH</option>
            <option value="custom">CUSTOM</option>
          </select>

          <Button
            variant="coordinate"
            size="sm"
            onClick={() => setShowCreateModal(true)}
            className="gap-1"
          >
            <Plus className="h-3 w-3" />
            ADD EVENT
          </Button>
        </div>
      </div>

      {/* Coordinate Context Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-emerald-500/20 bg-emerald-500/5 px-3 py-2">
        <MapPin className="h-3 w-3 text-emerald-400" />
        <span className="font-mono text-[10px] text-emerald-300">
          ANCHOR: {userCoordinate.lat.toFixed(4)}, {userCoordinate.lng.toFixed(4)}
        </span>
        <span className="mx-1 h-3 w-px bg-emerald-500/20" />
        <span className="font-mono text-[10px] text-slate-400">
          RADIUS: 0.5km → 50km (hyperlocal → national)
        </span>
        <span className="mx-1 h-3 w-px bg-emerald-500/20" />
        <Badge variant="hyperlocal">HYPERLOCAL FIRST</Badge>
      </div>

      {/* Events List */}
      {filteredNews.length === 0 ? (
        <div className="text-center py-8 text-slate-400">
          <Bell className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="font-mono text-sm">No expected news events</p>
          <p className="text-xs mt-1">Click "ADD EVENT" to start watching</p>
        </div>
      ) : (
        <ScrollArea className="max-h-[500px] pr-1">
          <div className="space-y-3">
            {filteredNews.map((event) => {
              const relevance = getRelevance(event);
              const isExpanded = expandedIds.has(event.id);
              const statusConfig = STATUS_CONFIG[event.status];
              const categoryColor = CATEGORY_COLORS[event.category];

              return (
                <Card
                  key={event.id}
                  className={cn(
                    "border-slate-800/50 bg-slate-950/80 transition-all",
                    event.status === "breaking" && "border-rose-500/50 ring-1 ring-rose-500/20",
                    event.status === "unfolding" && "border-cyan-500/50 ring-1 ring-cyan-500/20"
                  )}
                >
                  <CardContent className="p-3">
                    {/* Event Header */}
                    <div
                      className="flex items-start justify-between gap-2 cursor-pointer"
                      onClick={() => toggleExpand(event.id)}
                    >
                      <div className="flex items-center gap-2 min-w-0 flex-1">
                        <span
                          className={cn(
                            "inline-flex items-center justify-center rounded-full w-8 h-8 shrink-0 font-bold text-xs",
                            statusConfig.className
                          )}
                        >
                          {statusConfig.icon}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <h4 className="truncate font-bold text-white text-sm">{event.title}</h4>
                            <Badge variant={event.category as any} className={categoryColor}>
                              {CATEGORY_ICONS[event.category]}
                              {event.category.toUpperCase()}
                            </Badge>
                            <Badge variant={relevance.tier as any}>
                              {relevance.tier.toUpperCase()} {formatDistance(relevance.distanceKm * 1000)}
                            </Badge>
                          </div>

                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] text-slate-400">
                            <span className="flex items-center gap-1">
                              <Clock className="h-3 w-3" />
                              {formatTimeUntil(event.expectedAt)} • {new Date(event.expectedAt).toLocaleString("en-NG", { timeZone: "Africa/Lagos", hour: "2-digit", minute: "2-digit", hour12: true })} WAT
                            </span>
                            <span className="flex items-center gap-1">
                              <MapPin className="h-3 w-3" />
                              {event.anchor.label} ({event.anchor.hierarchy.localArea}, {event.anchor.hierarchy.lga}, {event.anchor.hierarchy.state})
                            </span>
                            {event.keywords.length > 0 && (
                              <span className="flex items-center gap-1">
                                <Filter className="h-3 w-3" />
                                {event.keywords.slice(0, 3).map((k) => (
                                  <Badge key={k} variant="secondary" className="text-[9px] px-1.5 py-0.5">
                                    {k}
                                  </Badge>
                                ))}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={(e) => { e.stopPropagation(); followEvent(event.id); }}
                          className="text-cyan-400 hover:text-cyan-300"
                          title="Follow Live"
                        >
                          <Radio className="h-3 w-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={(e) => { e.stopPropagation(); /* share logic */ }}
                          className="text-slate-400 hover:text-white"
                          title="Share"
                        >
                          <Share2 className="h-3 w-3" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="xs"
                          onClick={(e) => { e.stopPropagation(); toggleExpand(event.id); }}
                          className="text-slate-400 hover:text-white"
                          title={isExpanded ? "Collapse" : "Expand"}
                        >
                          {isExpanded ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                        </Button>
                      </div>
                    </div>

                    {/* Expanded Live Updates */}
                    {isExpanded && (
                      <div className="mt-3 space-y-2 border-t border-slate-800/50 pt-3">
                        {/* Add Live Update Form */}
                        <AddLiveUpdateForm
                          eventId={event.id}
                          onAdd={(update) => addLiveUpdate(event.id, update)}
                          userCoordinate={userCoordinate}
                        />

                        {/* Social Pulse */}
                        {event.socialPulse && event.socialPulse.posts.length > 0 && (
                          <div className="rounded-lg border border-cyan-500/20 bg-cyan-500/5 p-3">
                            <div className="flex items-center justify-between mb-2">
                              <span className="flex items-center gap-1 font-mono text-[10px] font-bold text-cyan-300">
                                <MessageSquare className="h-3 w-3" />
                                SOCIAL PULSE • {event.socialPulse.velocity.toFixed(1)} posts/min • {event.socialPulse.sentiment.toUpperCase()}
                              </span>
                              <Badge variant="info">{event.socialPulse.platform.toUpperCase()}</Badge>
                            </div>
                            <div className="space-y-1 max-h-40 overflow-y-auto">
                              {event.socialPulse.posts.slice(0, 5).map((post) => (
                                <div key={post.id} className="text-[10px] text-slate-300 p-1.5 rounded bg-slate-900/50">
                                  <span className="text-cyan-300 font-mono">@{post.author.handle}</span>
                                  <span className="mx-1">·</span>
                                  <span>{post.content.slice(0, 120)}</span>
                                  {post.coordinate && (
                                    <span className="ml-2 text-emerald-300">📍 {post.coordinate.placeName || `${post.coordinate.lat.toFixed(3)},${post.coordinate.lng.toFixed(3)}`}</span>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Live Updates Timeline */}
                        {event.liveUpdates.length > 0 ? (
                          <div className="space-y-2">
                            <div className="font-mono text-[10px] font-bold text-slate-300">LIVE UPDATES</div>
                            {event.liveUpdates.map((update) => (
                              <LiveUpdateCard key={update.id} update={update} />
                            ))}
                          </div>
                        ) : (
                          <div className="text-center py-4 text-slate-500 text-xs">
                            No live updates yet. Add the first update or wait for auto-capture.
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </ScrollArea>
      )}

      {/* Create Event Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <Card className="w-full max-w-md mx-4 border-emerald-500/30">
            <CardHeader>
              <CardTitle className="text-emerald-300">CREATE EXPECTED NEWS EVENT</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <label className="font-mono text-[10px] text-slate-400">TITLE</label>
                <input
                  type="text"
                  value={newEventForm.title}
                  onChange={(e) => setNewEventForm({ ...newEventForm, title: e.target.value })}
                  placeholder="e.g., Fuel Price Review Announcement"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="font-mono text-[10px] text-slate-400">DESCRIPTION</label>
                <textarea
                  value={newEventForm.description}
                  onChange={(e) => setNewEventForm({ ...newEventForm, description: e.target.value })}
                  placeholder="What are we expecting to happen?"
                  rows={3}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="font-mono text-[10px] text-slate-400">CATEGORY</label>
                <select
                  value={newEventForm.category}
                  onChange={(e) => setNewEventForm({ ...newEventForm, category: e.target.value as any })}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white focus:border-emerald-400 focus:outline-none"
                >
                  <option value="politics">POLITICS</option>
                  <option value="business">BUSINESS</option>
                  <option value="security">SECURITY</option>
                  <option value="weather">WEATHER</option>
                  <option value="entertainment">ENTERTAINMENT</option>
                  <option value="infrastructure">INFRASTRUCTURE</option>
                  <option value="health">HEALTH</option>
                  <option value="custom">CUSTOM</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-2">
                  <label className="font-mono text-[10px] text-slate-400">EXPECTED TIME (WAT)</label>
                  <input
                    type="datetime-local"
                    value={newEventForm.expectedAt}
                    onChange={(e) => setNewEventForm({ ...newEventForm, expectedAt: e.target.value })}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>
                <div className="space-y-2">
                  <label className="font-mono text-[10px] text-slate-400">RADIUS (km)</label>
                  <input
                    type="number"
                    min="0.1"
                    max="50"
                    step="0.1"
                    value={newEventForm.radiusKm}
                    onChange={(e) => setNewEventForm({ ...newEventForm, radiusKm: parseFloat(e.target.value) })}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white focus:border-emerald-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="font-mono text-[10px] text-slate-400">KEYWORDS (comma-separated)</label>
                <input
                  type="text"
                  value={newEventForm.keywords}
                  onChange={(e) => setNewEventForm({ ...newEventForm, keywords: e.target.value })}
                  placeholder="fuel price, NNPC, subsidy, pump price"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                />
              </div>

              <div className="space-y-2">
                <label className="font-mono text-[10px] text-slate-400">REMIND ME</label>
                <div className="flex flex-wrap gap-2">
                  {["24h", "6h", "1h", "30m", "at_time"].map((r) => (
                    <label key={r} className="inline-flex items-center gap-1 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={newEventForm.remindAt.includes(r)}
                        onChange={(e) =>
                          setNewEventForm({
                            ...newEventForm,
                            remindAt: e.target.checked
                              ? [...newEventForm.remindAt, r]
                              : newEventForm.remindAt.filter((x) => x !== r),
                          })
                        }
                        className="rounded border-slate-600 text-emerald-500 focus:ring-emerald-500"
                      />
                      <span className="font-mono text-[10px] text-slate-300">{r}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <Button variant="outline" onClick={() => setShowCreateModal(false)} className="flex-1">
                  CANCEL
                </Button>
                <Button variant="coordinate" onClick={createEvent} className="flex-1" disabled={!newEventForm.title}>
                  CREATE EVENT
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}

interface AddLiveUpdateFormProps {
  eventId: string;
  onAdd: (update: Omit<LiveUpdate, "id" | "timestamp">) => void;
  userCoordinate: Coordinate;
}

function AddLiveUpdateForm({ eventId, onAdd, userCoordinate }: AddLiveUpdateFormProps) {
  const [content, setContent] = useState("");
  const [source, setSource] = useState<LiveUpdate["source"]>("witness");
  const [sourceName, setSourceName] = useState("");

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;
    onAdd({
      source,
      sourceName: sourceName || source.toUpperCase(),
      coordinate: userCoordinate,
      content: content.trim(),
      verification: "unverified",
    });
    setContent("");
    setSourceName("");
  };

  return (
    <form onSubmit={handleSubmit} className="flex gap-2 p-2 rounded-lg border border-slate-800/50 bg-slate-900/50">
      <select
        value={source}
        onChange={(e) => setSource(e.target.value as any)}
        className="rounded border-slate-700 bg-slate-900 px-2 py-1 text-[10px] text-white focus:border-emerald-400 focus:outline-none"
      >
        <option value="witness">📍 WITNESS</option>
        <option value="social">💬 SOCIAL</option>
        <option value="radio">📻 RADIO</option>
        <option value="tv">📺 TV</option>
        <option value="official">🏛️ OFFICIAL</option>
        <option value="agent">🤖 AGENT</option>
      </select>
      <input
        type="text"
        value={sourceName}
        onChange={(e) => setSourceName(e.target.value)}
        placeholder="Source name (optional)"
        className="flex-1 rounded border-slate-700 bg-slate-900 px-2 py-1 text-[10px] text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
      />
      <input
        type="text"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        placeholder="What's happening right now?"
        className="flex-1 rounded border-slate-700 bg-slate-900 px-2 py-1 text-[10px] text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
      />
      <Button type="submit" size="xs" variant="coordinate" disabled={!content.trim()}>
        ADD
      </Button>
    </form>
  );
}

function LiveUpdateCard({ update }: { update: LiveUpdate }) {
  const sourceIcon = SOURCE_ICONS[update.source];
  const time = new Date(update.timestamp).toLocaleTimeString("en-NG", {
    timeZone: "Africa/Lagos",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });

  return (
    <div className="rounded-lg border border-slate-800/50 bg-slate-900/50 p-2">
      <div className="flex items-start gap-2">
        <div className="flex items-center justify-center w-6 h-6 rounded-full bg-slate-800 text-[10px]">
          {sourceIcon}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5 text-[10px]">
            <span className="font-bold text-white">{update.sourceName}</span>
            <span className="text-slate-400">{update.source.toUpperCase()}</span>
            <span className="text-slate-500">·</span>
            <span className="font-mono text-amber-300">{time}</span>
            {update.verification !== "unverified" && (
              <Badge variant={update.verification === "confirmed" ? "success" : "warning"} className="text-[9px]">
                {update.verification.toUpperCase()}
              </Badge>
            )}
          </div>
          <p className="mt-1 text-xs text-slate-200">{update.content}</p>
          {update.agentAnalysis && (
            <div className="mt-1.5 p-2 rounded bg-violet-500/10 border border-violet-500/20">
              <div className="flex items-center gap-1 text-[9px] text-violet-300 mb-1">
                <Zap className="h-3 w-3" />
                AGENT ANALYSIS
              </div>
              <p className="text-[10px] text-violet-100">{update.agentAnalysis}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default ExpectedNewsSection;