"use client";

import { useEffect, useState } from "react";
import { MessageSquare, MapPin, Zap, ChevronDown, ChevronUp, Filter, ShieldCheck, AlertTriangle, Globe, Radio, Tv, Music, Share2, Heart, Repeat } from "lucide-react";
import { cn, generateId, calculateRelevance, formatDistance } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useUI } from "@/contexts";

interface Coordinate {
  lat: number;
  lng: number;
}

interface SocialPost {
  id: string;
  platform: "bluesky" | "mastodon" | "nostr" | "rss" | "web" | "bluesky-local" | "mastodon-local" | "nostr-local";
  author: { handle: string; displayName: string; verified: boolean; followers: number; avatar?: string };
  coordinate?: { lat: number; lng: number; placeName?: string; distanceKm?: number };
  content: string;
  media?: string[];
  engagement: { likes: number; reposts: number; replies: number; quotes?: number };
  publishedAt: string;
  language: string;
  sentiment: "positive" | "neutral" | "negative" | "mixed";
  tags: string[];
  isLocal: boolean;
  relevance?: { distanceKm: number; score: number; tier: string };
}

interface SocialPulseConfig {
  platform: string;
  query: string;
  radiusKm: number;
  posts: SocialPost[];
  sentiment: "positive" | "neutral" | "negative" | "mixed";
  velocity: number;
  lastFetched: string;
  error?: string;
}

interface LocalSocialPulseProps {
  userCoordinate: Coordinate;
  activeState?: string;
  activeTown?: string;
  onOpenReader?: (target: { title: string; source: string; url: string; subtitle?: string }) => void;
}

const PLATFORM_CONFIG = {
  bluesky: { name: "Open Microblog", color: "text-sky-400", icon: <Globe className="h-3 w-3" />, bg: "bg-sky-500/10 border-sky-500/20" },
  mastodon: { name: "Mastodon", color: "text-amber-400", icon: <Radio className="h-3 w-3" />, bg: "bg-amber-500/10 border-amber-500/20" },
  nostr: { name: "Nostr", color: "text-violet-400", icon: <Zap className="h-3 w-3" />, bg: "bg-violet-500/10 border-violet-500/20" },
  rss: { name: "Local RSS", color: "text-emerald-400", icon: <MessageSquare className="h-3 w-3" />, bg: "bg-emerald-500/10 border-emerald-500/20" },
  web: { name: "Web Search", color: "text-cyan-400", icon: <Tv className="h-3 w-3" />, bg: "bg-cyan-500/10 border-cyan-500/20" },
} as const;

const SENTIMENT_CONFIG = {
  positive: { label: "POSITIVE", color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30", icon: <Heart className="h-3 w-3" /> },
  neutral: { label: "NEUTRAL", color: "bg-slate-500/20 text-slate-400 border-slate-500/30", icon: <MessageSquare className="h-3 w-3" /> },
  negative: { label: "NEGATIVE", color: "bg-rose-500/20 text-rose-400 border-rose-500/30", icon: <AlertTriangle className="h-3 w-3" /> },
  mixed: { label: "MIXED", color: "bg-amber-500/20 text-amber-400 border-amber-500/30", icon: <Share2 className="h-3 w-3" /> },
} as const;

const TIER_LABELS = {
  hyperlocal: "📍 HYPERLOCAL",
  local: "🏘️ LOCAL",
  state: "🗺️ STATE",
  national: "🇳🇬 NATIONAL",
} as const;

export function LocalSocialPulse({ userCoordinate, activeState, activeTown, onOpenReader }: LocalSocialPulseProps) {
  const { lang } = useUI();
  const [pulseData, setPulseData] = useState<SocialPulseConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedPlatforms, setExpandedPlatforms] = useState<Set<string>>(new Set());
  const [filterSentiment, setFilterSentiment] = useState<string>("all");
  const [filterTier, setFilterTier] = useState<string>("all");
  const [showOnlyLocal, setShowOnlyLocal] = useState(true);
  const [searchQuery, setSearchQuery] = useState("");
  const [autoRefresh, setAutoRefresh] = useState(false);

  // Fetch local social pulse
  const fetchSocialPulse = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams({
        lat: userCoordinate.lat.toString(),
        lng: userCoordinate.lng.toString(),
        radius: "25", // 25km default radius
        state: activeState || "",
        town: activeTown || "",
        lang: lang === "PIDGIN" ? "pidgin" : "en",
      });
      
      const res = await fetch(`/api/local-social-pulse?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        setPulseData(data.pulseConfigs || []);
      }
    } catch (e) {
      console.error("Failed to fetch local social pulse:", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSocialPulse();
    if (autoRefresh) {
      const interval = setInterval(fetchSocialPulse, 120000); // 2 minutes
      return () => clearInterval(interval);
    }
  }, [userCoordinate, activeState, activeTown, lang, autoRefresh]);

  // Combine all posts with relevance scoring
  const allPosts = pulseData.flatMap((config) => 
    config.posts.map((post) => ({
      ...post,
      platformConfig: config.platform,
      sentiment: config.sentiment,
      velocity: config.velocity,
      relevance: post.coordinate 
        ? calculateRelevance(userCoordinate.lat, userCoordinate.lng, post.coordinate.lat, post.coordinate.lng, 50)
        : { distanceKm: 999, score: 0, tier: "national" },
    }))
  ).sort((a, b) => (b.relevance?.score ?? 0) - (a.relevance?.score ?? 0));

  const filteredPosts = allPosts.filter((post) => {
    if (filterSentiment !== "all" && post.sentiment !== filterSentiment) return false;
    if (filterTier !== "all" && post.relevance?.tier !== filterTier) return false;
    if (showOnlyLocal && !post.isLocal) return false;
    if (searchQuery && !post.content.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !post.author.handle.toLowerCase().includes(searchQuery.toLowerCase()) &&
        !post.tags.some(t => t.toLowerCase().includes(searchQuery.toLowerCase()))) return false;
    return true;
  });

  const togglePlatform = (platform: string) => {
    setExpandedPlatforms((prev) => {
      const next = new Set(prev);
      if (next.has(platform)) next.delete(platform);
      else next.add(platform);
      return next;
    });
  };

  const formatTimeAgo = (isoString: string) => {
    const target = new Date(isoString);
    const now = new Date();
    const diffMs = now.getTime() - target.getTime();
    const mins = Math.floor(diffMs / 60000);
    const hours = Math.floor(mins / 60);
    const days = Math.floor(hours / 24);
    if (days > 0) return `${days}d ago`;
    if (hours > 0) return `${hours}h ago`;
    return `${mins}m ago`;
  };

  const getPlatformConfig = (platform: string) => PLATFORM_CONFIG[platform as keyof typeof PLATFORM_CONFIG] || PLATFORM_CONFIG.web;

  if (loading && pulseData.length === 0) {
    return (
      <div className="bento-card rounded-2xl border-cyan-500/30 p-4">
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2 py-1 font-mono text-[10px] font-bold text-cyan-300">
            <Zap className="h-3.5 w-3.5 animate-pulse" />
            LOCAL SOCIAL PULSE
          </div>
          <span className="text-sm font-extrabold tracking-tight text-white">Loading neighborhood chatter...</span>
        </div>
        <div className="mt-4 h-32 flex items-center justify-center">
          <div className="text-slate-400 text-center">
            <MessageSquare className="h-12 w-12 mx-auto mb-2 opacity-30" />
            <p className="font-mono text-sm">Scanning decentralized microblogs & local feeds...</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bento-card rounded-2xl border-cyan-500/30 p-4 space-y-4">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2 py-1 font-mono text-[10px] font-bold text-cyan-300">
            <MessageSquare className="h-3.5 w-3.5" />
            NEIGHBORHOOD PULSE
          </div>
          <span className="text-sm font-extrabold tracking-tight text-white">
            {allPosts.length} POSTS • {pulseData.length} SOURCES
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            variant={autoRefresh ? "coordinate" : "ghost"}
            size="xs"
            onClick={() => setAutoRefresh(!autoRefresh)}
            className="gap-1"
          >
            <Zap className="h-3 w-3" />
            {autoRefresh ? "AUTO ON" : "AUTO REFRESH"}
          </Button>
          <Button variant="ghost" size="xs" onClick={fetchSocialPulse} className="gap-1">
            <Repeat className="h-3 w-3" />
            REFRESH
          </Button>
        </div>
      </div>

      {/* Coordinate Context Bar */}
      <div className="flex flex-wrap items-center gap-2 rounded-lg border border-cyan-500/20 bg-cyan-500/5 px-3 py-2">
        <MapPin className="h-3 w-3 text-cyan-400" />
        <span className="font-mono text-[10px] text-cyan-300">
          YOUR NODE: {userCoordinate.lat.toFixed(4)}, {userCoordinate.lng.toFixed(4)}
        </span>
        <span className="mx-1 h-3 w-px bg-cyan-500/20" />
        <span className="font-mono text-[10px] text-slate-400">
          RADIUS: 0.5km → 50km (hyperlocal → national)
        </span>
        <span className="mx-1 h-3 w-px bg-cyan-500/20" />
        <Badge variant="secondary" className="bg-cyan-500/10 text-cyan-300 border-cyan-500/20">
          {activeTown || "AUTO-DETECTED"} · {activeState || "AUTO"}
        </Badge>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search posts, handles, tags..."
          className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-mono text-[10px] text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
        />
        <select
          value={filterSentiment}
          onChange={(e) => setFilterSentiment(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-[10px] text-slate-300 focus:border-cyan-400 focus:outline-none"
        >
          <option value="all">ALL SENTIMENT</option>
          <option value="positive">😊 POSITIVE</option>
          <option value="neutral">😐 NEUTRAL</option>
          <option value="negative">😠 NEGATIVE</option>
          <option value="mixed">😕 MIXED</option>
        </select>
        <select
          value={filterTier}
          onChange={(e) => setFilterTier(e.target.value)}
          className="rounded-lg border border-slate-700 bg-slate-950 px-2 py-1.5 font-mono text-[10px] text-slate-300 focus:border-cyan-400 focus:outline-none"
        >
          <option value="all">ALL REACH</option>
          <option value="hyperlocal">📍 HYPERLOCAL (≤500m)</option>
          <option value="local">🏘️ LOCAL (≤5km)</option>
          <option value="state">🗺️ STATE (≤50km)</option>
          <option value="national">🇳🇬 NATIONAL</option>
        </select>
        <label className="inline-flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={showOnlyLocal}
            onChange={(e) => setShowOnlyLocal(e.target.checked)}
            className="rounded border-slate-600 text-cyan-500 focus:ring-cyan-500"
          />
          <span className="font-mono text-[10px] text-slate-300">LOCAL ONLY</span>
        </label>
      </div>

      {/* Platform Summary Cards */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
        {pulseData.map((config) => {
          const platformCfg = getPlatformConfig(config.platform);
          const localPosts = config.posts.filter((p) => p.isLocal).length;
          const isExpanded = expandedPlatforms.has(config.platform);
          return (
            <Button
              key={config.platform}
              variant="ghost"
              className={cn(
                "h-auto p-2 text-left gap-1.5 border transition-all",
                isExpanded ? "border-cyan-400/50 bg-cyan-500/10" : "border-slate-800/50 hover:border-cyan-400/30",
                platformCfg.bg
              )}
              onClick={() => togglePlatform(config.platform)}
            >
              <div className="flex items-center gap-1.5 w-full">
                <span className={platformCfg.color}>{platformCfg.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="font-mono text-[9px] font-bold text-white truncate">{platformCfg.name}</div>
                  <div className="flex items-center gap-1 text-[8px] text-slate-400">
                    <span>{config.posts.length} posts</span>
                    <span>·</span>
                    <span className="text-emerald-300">{localPosts} local</span>
                    <span>·</span>
                    <span className="text-amber-300">{config.velocity.toFixed(1)}/min</span>
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <Badge variant="secondary" className={cn("text-[8px]", SENTIMENT_CONFIG[config.sentiment].color)}>
                    {SENTIMENT_CONFIG[config.sentiment].icon}
                    {SENTIMENT_CONFIG[config.sentiment].label}
                  </Badge>
                  {isExpanded ? <ChevronUp className="h-3 w-3 text-cyan-300" /> : <ChevronDown className="h-3 w-3 text-slate-400" />}
                </div>
              </div>
            </Button>
          );
        })}
      </div>

      {/* Posts Feed */}
      {filteredPosts.length === 0 ? (
        <div className="text-center py-8 text-slate-400">
          <MessageSquare className="h-12 w-12 mx-auto mb-3 opacity-30" />
          <p className="font-mono text-sm">No posts match your filters</p>
          <p className="text-xs mt-1">Try adjusting sentiment, reach, or search query</p>
        </div>
      ) : (
        <ScrollArea className="max-h-[550px] pr-1">
          <div className="space-y-2">
            {filteredPosts.map((post, idx) => {
              const platformCfg = getPlatformConfig(post.platform);
              const tier = post.relevance?.tier || "national";
              const tierLabel = TIER_LABELS[tier as keyof typeof TIER_LABELS];
              const distance = post.relevance ? formatDistance(post.relevance.distanceKm * 1000) : "";
              
              return (
                <Card
                  key={post.id}
                  className={cn(
                    "border-slate-800/50 bg-slate-950/80 transition-all hover:border-cyan-500/30",
                    post.isLocal && "border-emerald-500/30 bg-emerald-500/5"
                  )}
                >
                  <CardContent className="p-3">
                    <div className="flex items-start gap-2">
                      {/* Avatar */}
                      <div className="relative shrink-0">
                        <div className="w-8 h-8 rounded-full bg-slate-800 flex items-center justify-center overflow-hidden">
                          {post.author.avatar ? (
                            <img src={post.author.avatar} alt={post.author.displayName} className="w-full h-full object-cover" />
                          ) : (
                            <span className="font-bold text-white text-[11px]">
                              {post.author.displayName.charAt(0).toUpperCase()}
                            </span>
                          )}
                        </div>
                        {post.author.verified && (
                          <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-sky-500 flex items-center justify-center">
                            <ShieldCheck className="h-2.5 w-2.5 text-white" />
                          </div>
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        {/* Header */}
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center gap-1.5 min-w-0 flex-1">
                            <span className="font-bold text-white truncate">{post.author.displayName}</span>
                            <span className="font-mono text-[9px] text-slate-400">@{post.author.handle}</span>
                            {post.author.followers > 10000 && (
                              <Badge variant="secondary" className="bg-amber-500/10 text-amber-300 border-amber-500/20 text-[8px]">
                                {post.author.followers >= 1000000 
                                  ? `${(post.author.followers / 1000000).toFixed(1)}M` 
                                  : `${(post.author.followers / 1000).toFixed(1)}K`} followers
                              </Badge>
                            )}
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <Badge variant="secondary" className={cn("text-[8px]", platformCfg.bg)}>
                              {platformCfg.icon}
                              {platformCfg.name}
                            </Badge>
                            <Badge variant="secondary" className={cn("text-[8px]", SENTIMENT_CONFIG[post.sentiment].color)}>
                              {SENTIMENT_CONFIG[post.sentiment].icon}
                              {SENTIMENT_CONFIG[post.sentiment].label}
                            </Badge>
                            <Badge variant="secondary" className={cn("text-[8px]", 
                              tier === "hyperlocal" && "bg-emerald-500/20 text-emerald-400 border-emerald-500/30",
                              tier === "local" && "bg-cyan-500/20 text-cyan-400 border-cyan-500/30",
                              tier === "state" && "bg-amber-500/20 text-amber-400 border-amber-500/30",
                              tier === "national" && "bg-slate-500/20 text-slate-400 border-slate-500/30"
                            )}>
                              {tierLabel}
                            </Badge>
                          </div>
                        </div>

                        {/* Content */}
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-100 whitespace-pre-wrap">{post.content}</p>

                        {/* Media */}
                        {post.media && post.media.length > 0 && (
                          <div className="mt-2 grid grid-cols-2 gap-1 max-w-xs">
                            {post.media.slice(0, 4).map((m, mi) => (
                              <div key={mi} className="aspect-square rounded-lg bg-slate-800 overflow-hidden">
                                {m.match(/\.(mp4|webm|mov)$/i) ? (
                                  <video src={m} className="w-full h-full object-cover" muted loop playsInline />
                                ) : (
                                  <img src={m} alt="" className="w-full h-full object-cover" />
                                )}
                              </div>
                            ))}
                          </div>
                        )}

                        {/* Tags */}
                        {post.tags.length > 0 && (
                          <div className="mt-1.5 flex flex-wrap gap-1">
                            {post.tags.slice(0, 5).map((tag) => (
                              <Badge key={tag} variant="secondary" className="bg-violet-500/10 text-violet-300 border-violet-500/20 text-[8px]">
                                #{tag}
                              </Badge>
                            ))}
                          </div>
                        )}

                        {/* Meta */}
                        <div className="mt-2 flex flex-wrap items-center gap-3 text-[10px] text-slate-400">
                          <span className="flex items-center gap-1">
                            <MapPin className="h-3 w-3" />
                            {post.coordinate?.placeName || (post.coordinate ? `${post.coordinate.lat.toFixed(3)},${post.coordinate.lng.toFixed(3)}` : "Unknown")}
                            {distance && ` · ${distance}`}
                          </span>
                          <span className="flex items-center gap-1">
                            <Heart className="h-3 w-3" /> {post.engagement.likes.toLocaleString()}
                          </span>
                          <span className="flex items-center gap-1">
                            <Repeat className="h-3 w-3" /> {post.engagement.reposts.toLocaleString()}
                          </span>
                          <span className="flex items-center gap-1">
                            <MessageSquare className="h-3 w-3" /> {post.engagement.replies.toLocaleString()}
                          </span>
                          <span className="font-mono">{formatTimeAgo(post.publishedAt)}</span>
                          <span className="font-mono">{post.language.toUpperCase()}</span>
                        </div>

                        {/* Actions */}
                        <div className="mt-2 flex items-center gap-1.5">
                          <Button
                            variant="ghost"
                            size="xs"
                            onClick={() => onOpenReader?.({
                              title: `${post.author.displayName} (@${post.author.handle}) on ${platformCfg.name}`,
                              source: platformCfg.name,
                              url: `https://${post.platform}.social/${post.author.handle}/post/${post.id}`,
                              subtitle: `${post.engagement.likes}♥ · ${post.engagement.reposts}↻ · ${tierLabel}`,
                            })}
                            className="text-cyan-400 hover:text-cyan-300"
                          >
                            <MessageSquare className="h-3 w-3" /> READ
                          </Button>
                          <Button variant="ghost" size="xs" className="text-slate-400 hover:text-white">
                            <Share2 className="h-3 w-3" /> SHARE
                          </Button>
                          <Button variant="ghost" size="xs" className="text-rose-400 hover:text-rose-300">
                            <Heart className="h-3 w-3" /> BOOST
                          </Button>
                        </div>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </ScrollArea>
      )}
    </div>
  );
}

export default LocalSocialPulse;