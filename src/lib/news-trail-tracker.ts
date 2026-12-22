"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { LangMode } from "@/lib/types";

export interface NewsTrailNode {
  id: string;
  trailId: string;
  title: string;
  summary: string;
  fullContent?: string;
  source: string;
  sourceUrl: string;
  category: "politics" | "business" | "security" | "infrastructure" | "health" | "education" | "entertainment" | "sports" | "technology" | "environment";
  priority: "breaking" | "major" | "developing" | "followup" | "resolved" | "archived";
  publishedAt: string;
  updatedAt?: string;
  location: {
    coordinate: string;
    localArea: string;
    lga: string;
    state: string;
    country: string;
    lat?: number;
    lng?: number;
    radiusKm?: number;
  };
  entities: {
    people: string[];
    organizations: string[];
    locations: string[];
    keywords: string[];
  };
  sentiment: "positive" | "negative" | "neutral" | "mixed";
  impact: "local" | "state" | "national" | "international";
  verification: "unverified" | "cross-referenced" | "confirmed" | "disputed";
  relatedTrailIds: string[];
  previousNodeId?: string;
  nextNodeIds: string[];
  media: Array<{ type: "image" | "video" | "audio" | "document"; url: string; caption?: string }>;
  socialReactions: {
    platform: string;
    volume: number;
    sentiment: "positive" | "negative" | "mixed";
    topPosts: Array<{ handle: string; content: string; engagement: number }>;
  }[];
  aiAnalysis?: {
    summary: string;
    keyPoints: string[];
    implications: string[];
    predictions: string[];
    credibilityScore: number;
    biasAssessment: string;
  };
  userInteractions: {
    bookmarked: boolean;
    followed: boolean;
    notified: boolean;
    notes: string;
  };
}

export interface NewsTrail {
  id: string;
  title: string;
  pidginTitle?: string;
  description: string;
  category: NewsTrailNode["category"];
  status: "active" | "monitoring" | "resolved" | "archived";
  createdAt: string;
  updatedAt: string;
  nodes: NewsTrailNode[];
  anchor: {
    coordinate: string;
    localArea: string;
    lga: string;
    state: string;
    country: string;
    lat?: number;
    lng?: number;
    radiusKm?: number;
  };
  keywords: string[];
  totalUpdates: number;
  followers: number;
  velocity: number; // updates per day
  lastUpdateAt: string;
  importance: "critical" | "high" | "medium" | "low";
  tags: string[];
  language: "en" | "pidgin" | "mixed";
  geographicScope: "hyperlocal" | "local" | "state" | "national" | "international";
  aiInsights?: {
    narrative: string;
    keyPlayers: Array<{ name: string; role: string; stance: string }>;
    timeline: Array<{ date: string; event: string; significance: string }>;
    scenarios: Array<{ scenario: string; probability: number; impact: string }>;
    blindSpots: string[];
  };
  userPreferences: {
    notifyOnUpdate: boolean;
    notifyOnMajorUpdate: boolean;
    preferredLanguage: "en" | "pidgin";
    summaryDepth: "brief" | "detailed" | "comprehensive";
  };
}

export interface TrailSearchFilters {
  query?: string;
  category?: NewsTrailNode["category"] | "all";
  status?: NewsTrail["status"] | "all";
  state?: string;
  lga?: string;
  dateRange?: { start: string; end: string };
  importance?: NewsTrail["importance"] | "all";
  followedOnly?: boolean;
  minUpdates?: number;
}

export interface TrailNotification {
  id: string;
  trailId: string;
  trailTitle: string;
  nodeId: string;
  nodeTitle: string;
  type: "new_update" | "major_development" | "status_change" | "resolution" | "ai_insight";
  priority: "low" | "medium" | "high" | "critical";
  message: string;
  pidginMessage?: string;
  createdAt: string;
  read: boolean;
  actionUrl?: string;
}

const CATEGORY_CONFIG = {
  politics: { label: "POLITICS", color: "bg-rose-500/20 text-rose-400 border-rose-500/30", icon: "🏛️" },
  business: { label: "BUSINESS", color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30", icon: "💼" },
  security: { label: "SECURITY", color: "bg-red-500/20 text-red-400 border-red-500/30", icon: "🔒" },
  infrastructure: { label: "INFRASTRUCTURE", color: "bg-amber-500/20 text-amber-400 border-amber-500/30", icon: "🏗️" },
  health: { label: "HEALTH", color: "bg-green-500/20 text-green-400 border-green-500/30", icon: "🏥" },
  education: { label: "EDUCATION", color: "bg-blue-500/20 text-blue-400 border-blue-500/30", icon: "🎓" },
  entertainment: { label: "ENTERTAINMENT", color: "bg-fuchsia-500/20 text-fuchsia-400 border-fuchsia-500/30", icon: "🎬" },
  sports: { label: "SPORTS", color: "bg-orange-500/20 text-orange-400 border-orange-500/30", icon: "⚽" },
  technology: { label: "TECHNOLOGY", color: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30", icon: "💻" },
  environment: { label: "ENVIRONMENT", color: "bg-teal-500/20 text-teal-400 border-teal-500/30", icon: "🌍" },
} as const;

const PRIORITY_CONFIG = {
  breaking: { label: "BREAKING", color: "bg-rose-500/20 text-rose-400 border-rose-500/30 animate-pulse", urgency: 5 },
  major: { label: "MAJOR", color: "bg-amber-500/20 text-amber-400 border-amber-500/30", urgency: 4 },
  developing: { label: "DEVELOPING", color: "bg-cyan-500/20 text-cyan-400 border-cyan-500/30", urgency: 3 },
  followup: { label: "FOLLOW-UP", color: "bg-violet-500/20 text-violet-400 border-violet-500/30", urgency: 2 },
  resolved: { label: "RESOLVED", color: "bg-emerald-500/20 text-emerald-400 border-emerald-500/30", urgency: 1 },
  archived: { label: "ARCHIVED", color: "bg-slate-500/20 text-slate-400 border-slate-500/30", urgency: 0 },
} as const;

export function useNewsTrailTracker(userCoordinate?: { lat: number; lng: number }) {
  const [trails, setTrails] = useState<Map<string, NewsTrail>>(new Map());
  const [notifications, setNotifications] = useState<TrailNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState<TrailSearchFilters>({
    category: "all",
    status: "all",
    importance: "all",
  });

  // Load from localStorage on mount
  useEffect(() => {
    try {
      const storedTrails = localStorage.getItem("np_news_trails");
      const storedNotifications = localStorage.getItem("np_trail_notifications");
      if (storedTrails) {
        const parsed = JSON.parse(storedTrails);
        const trailMap = new Map<string, NewsTrail>();
        for (const [id, trail] of Object.entries(parsed)) {
          trailMap.set(id, trail as NewsTrail);
        }
        setTrails(trailMap);
      }
      if (storedNotifications) {
        setNotifications(JSON.parse(storedNotifications));
      }
    } catch (e) {
      console.error("Failed to load trails:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  // Persist to localStorage
  useEffect(() => {
    if (!loading) {
      try {
        const trailObj = Object.fromEntries(trails);
        localStorage.setItem("np_news_trails", JSON.stringify(trailObj));
        localStorage.setItem("np_trail_notifications", JSON.stringify(notifications));
      } catch (e) {
        console.error("Failed to save trails:", e);
      }
    }
  }, [trails, notifications, loading]);

  // Create a new trail
  const createTrail = useCallback((
    initialNode: Omit<NewsTrailNode, "id" | "trailId" | "previousNodeId" | "nextNodeIds" | "userInteractions">,
    preferences?: Partial<NewsTrail["userPreferences"]>
  ) => {
    const trailId = `trail-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const nodeId = `node-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    
    const node: NewsTrailNode = {
      ...initialNode,
      id: nodeId,
      trailId,
      nextNodeIds: [],
      userInteractions: {
        bookmarked: false,
        followed: true,
        notified: true,
        notes: "",
      },
    };

    const trail: NewsTrail = {
      id: trailId,
      title: initialNode.title,
      pidginTitle: initialNode.title, // Would be translated in production
      description: initialNode.summary,
      category: initialNode.category,
      status: "active",
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      nodes: [node],
      anchor: initialNode.location,
      keywords: initialNode.entities.keywords,
      totalUpdates: 1,
      followers: 1,
      velocity: 1,
      lastUpdateAt: initialNode.publishedAt,
      importance: initialNode.priority === "breaking" ? "critical" : initialNode.priority === "major" ? "high" : "medium",
      tags: [...initialNode.entities.keywords, initialNode.category],
      language: "en",
      geographicScope: initialNode.impact === "local" ? "hyperlocal" : initialNode.impact === "state" ? "local" : initialNode.impact === "national" ? "state" : "national",
      userPreferences: {
        notifyOnUpdate: true,
        notifyOnMajorUpdate: true,
        preferredLanguage: "en",
        summaryDepth: "detailed",
        ...preferences,
      },
    };

    setTrails(prev => {
      const next = new Map(prev);
      next.set(trailId, trail);
      return next;
    });

    // Create notification
    const notification: TrailNotification = {
      id: `notif-${Date.now()}`,
      trailId,
      trailTitle: trail.title,
      nodeId,
      nodeTitle: node.title,
      type: "new_update",
      priority: initialNode.priority === "breaking" ? "critical" : "high",
      message: `New trail started: ${initialNode.title}`,
      pidginMessage: `New gist start: ${initialNode.title}`,
      createdAt: new Date().toISOString(),
      read: false,
    };
    setNotifications(prev => [notification, ...prev]);

    return trailId;
  }, []);

  // Add update to existing trail
  const addTrailUpdate = useCallback((
    trailId: string,
    update: Omit<NewsTrailNode, "id" | "trailId" | "previousNodeId" | "nextNodeIds" | "userInteractions">
  ) => {
    setTrails(prev => {
      const trail = prev.get(trailId);
      if (!trail) return prev;

      const nodeId = `node-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const lastNode = trail.nodes[trail.nodes.length - 1];

      const node: NewsTrailNode = {
        ...update,
        id: nodeId,
        trailId,
        previousNodeId: lastNode.id,
        nextNodeIds: [],
        userInteractions: {
          bookmarked: false,
          followed: trail.userPreferences.notifyOnUpdate,
          notified: trail.userPreferences.notifyOnUpdate,
          notes: "",
        },
      };

      // Link to previous node
      lastNode.nextNodeIds.push(nodeId);

      const updatedTrail: NewsTrail = {
        ...trail,
        nodes: [...trail.nodes, node],
        updatedAt: new Date().toISOString(),
        totalUpdates: trail.totalUpdates + 1,
        velocity: calculateVelocity(trail.createdAt, trail.totalUpdates + 1),
        lastUpdateAt: update.publishedAt,
        importance: update.priority === "breaking" ? "critical" : 
                   update.priority === "major" ? "high" : trail.importance,
        tags: Array.from(new Set([...trail.tags, ...update.entities.keywords])),
        status: update.priority === "resolved" ? "resolved" : "active",
      };

      const next = new Map(prev);
      next.set(trailId, updatedTrail);

      // Create notification
      const notification: TrailNotification = {
        id: `notif-${Date.now()}`,
        trailId,
        trailTitle: trail.title,
        nodeId,
        nodeTitle: node.title,
        type: update.priority === "breaking" ? "major_development" : 
              update.priority === "resolved" ? "resolution" : "new_update",
        priority: update.priority === "breaking" ? "critical" : 
                  update.priority === "major" ? "high" : "medium",
        message: `Update on "${trail.title}": ${node.title}`,
        pidginMessage: `Update for "${trail.title}": ${node.title}`,
        createdAt: new Date().toISOString(),
        read: false,
      };
      setNotifications(prev => [notification, ...prev]);

      return next;
    });
  }, []);

  // Follow/unfollow trail
  const toggleFollow = useCallback((trailId: string) => {
    setTrails(prev => {
      const trail = prev.get(trailId);
      if (!trail) return prev;

      const followed = !trail.followers; // This is simplified - in reality check user
      const updatedTrail = {
        ...trail,
        followers: followed ? trail.followers + 1 : trail.followers - 1,
        userPreferences: { ...trail.userPreferences, notifyOnUpdate: followed },
      };

      const next = new Map(prev);
      next.set(trailId, updatedTrail);
      return next;
    });
  }, []);

  // Bookmark node
  const toggleBookmark = useCallback((trailId: string, nodeId: string) => {
    setTrails(prev => {
      const trail = prev.get(trailId);
      if (!trail) return prev;

      const updatedNodes = trail.nodes.map(node => 
        node.id === nodeId 
          ? { ...node, userInteractions: { ...node.userInteractions, bookmarked: !node.userInteractions.bookmarked } }
          : node
      );

      const next = new Map(prev);
      next.set(trailId, { ...trail, nodes: updatedNodes });
      return next;
    });
  }, []);

  // Add user note to node
  const addUserNote = useCallback((trailId: string, nodeId: string, note: string) => {
    setTrails(prev => {
      const trail = prev.get(trailId);
      if (!trail) return prev;

      const updatedNodes = trail.nodes.map(node => 
        node.id === nodeId 
          ? { ...node, userInteractions: { ...node.userInteractions, notes: note } }
          : node
      );

      const next = new Map(prev);
      next.set(trailId, { ...trail, nodes: updatedNodes });
      return next;
    });
  }, []);

  // Mark notification as read
  const markNotificationRead = useCallback((notificationId: string) => {
    setNotifications(prev => prev.map(n => n.id === notificationId ? { ...n, read: true } : n));
  }, []);

  // Mark all notifications read
  const markAllNotificationsRead = useCallback(() => {
    setNotifications(prev => prev.map(n => ({ ...n, read: true })));
  }, []);

  // Get filtered trails
  const filteredTrails = useMemo(() => {
    let result = Array.from(trails.values());

    if (filters.query) {
      const q = filters.query.toLowerCase();
      result = result.filter(t => 
        t.title.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        t.keywords.some(k => k.toLowerCase().includes(q)) ||
        t.nodes.some(n => n.title.toLowerCase().includes(q) || n.summary.toLowerCase().includes(q))
      );
    }

    if (filters.category && filters.category !== "all") {
      result = result.filter(t => t.category === filters.category);
    }

    if (filters.status && filters.status !== "all") {
      result = result.filter(t => t.status === filters.status);
    }

    if (filters.state) {
      result = result.filter(t => t.anchor.state.toLowerCase() === filters.state!.toLowerCase());
    }

    if (filters.lga) {
      result = result.filter(t => t.anchor.lga.toLowerCase() === filters.lga!.toLowerCase());
    }

    if (filters.importance && filters.importance !== "all") {
      result = result.filter(t => t.importance === filters.importance);
    }

    if (filters.followedOnly) {
      result = result.filter(t => t.followers > 0); // Simplified
    }

    if (filters.minUpdates) {
      result = result.filter(t => t.totalUpdates >= filters.minUpdates!);
    }

    if (filters.dateRange) {
      result = result.filter(t => 
        new Date(t.createdAt) >= new Date(filters.dateRange!.start) &&
        new Date(t.createdAt) <= new Date(filters.dateRange!.end)
      );
    }

    // Sort by relevance: followed > importance > recent update > velocity
    result.sort((a, b) => {
      const aFollowed = a.followers > 0 ? 1 : 0;
      const bFollowed = b.followers > 0 ? 1 : 0;
      if (aFollowed !== bFollowed) return bFollowed - aFollowed;

      const importanceOrder = { critical: 4, high: 3, medium: 2, low: 1 };
      const aImp = importanceOrder[a.importance];
      const bImp = importanceOrder[b.importance];
      if (aImp !== bImp) return bImp - aImp;

      return new Date(b.lastUpdateAt).getTime() - new Date(a.lastUpdateAt).getTime();
    });

    return result;
  }, [trails, filters]);

  // Get trail with full node details for display
  const getTrailWithNodes = useCallback((trailId: string) => {
    return trails.get(trailId);
  }, [trails]);

  // Get unread notification count
  const unreadCount = useMemo(() => 
    notifications.filter(n => !n.read).length,
    [notifications]
  );

  // Get recent notifications
  const recentNotifications = useMemo(() => 
    notifications.slice(0, 20),
    [notifications]
  );

  // Calculate distance from user for sorting
  const trailsWithDistance = useMemo(() => {
    if (!userCoordinate) return filteredTrails;
    
    return filteredTrails.map(trail => {
      // If trail doesn't have coordinates, assign a large distance
      if (trail.anchor.lat === undefined || trail.anchor.lng === undefined) {
        return { ...trail, distanceKm: 9999 };
      }
      
      const distance = calculateDistance(
        userCoordinate.lat,
        userCoordinate.lng,
        trail.anchor.lat,
        trail.anchor.lng
      );
      return { ...trail, distanceKm: distance };
    }).sort((a, b) => (a.distanceKm || 999) - (b.distanceKm || 999));
  }, [filteredTrails, userCoordinate]);

  return {
    trails: trailsWithDistance,
    allTrails: Array.from(trails.values()),
    filteredTrails: trailsWithDistance,
    notifications,
    recentNotifications,
    unreadCount,
    loading,
    filters,
    setFilters,
    createTrail,
    addTrailUpdate,
    toggleFollow,
    toggleBookmark,
    addUserNote,
    markNotificationRead,
    markAllNotificationsRead,
    getTrailWithNodes,
    refresh: () => {}, // Would fetch from API in production
  };
}

function calculateVelocity(createdAt: string, totalUpdates: number): number {
  const hoursSinceCreation = (Date.now() - new Date(createdAt).getTime()) / (1000 * 60 * 60);
  return hoursSinceCreation > 0 ? totalUpdates / (hoursSinceCreation / 24) : totalUpdates;
}

function calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) *
    Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function formatTimeAgo(isoString: string): string {
  const target = new Date(isoString);
  const now = new Date();
  const diffMs = now.getTime() - target.getTime();
  const mins = Math.floor(diffMs / 60000);
  const hours = Math.floor(mins / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days}d ago`;
  if (hours > 0) return `${hours}h ago`;
  return `${mins}m ago`;
}

export function getTrailTimeline(trail: NewsTrail): Array<{ node: NewsTrailNode; isFirst: boolean; isLast: boolean }> {
  return trail.nodes.map((node, idx) => ({
    node,
    isFirst: idx === 0,
    isLast: idx === trail.nodes.length - 1,
  }));
}

export function generateTrailSummary(trail: NewsTrail, depth: "brief" | "detailed" | "comprehensive" = "detailed"): string {
  const latestNode = trail.nodes[trail.nodes.length - 1];
  const firstNode = trail.nodes[0];
  
  let summary = `**${trail.title}**\n`;
  summary += `Category: ${CATEGORY_CONFIG[trail.category].label} | Status: ${trail.status.toUpperCase()} | Updates: ${trail.totalUpdates}\n`;
  summary += `Started: ${formatTimeAgo(trail.createdAt)} | Last Update: ${formatTimeAgo(trail.lastUpdateAt)}\n\n`;
  
  if (depth === "brief") {
    summary += `Latest: ${latestNode.title}\n${latestNode.summary}`;
    return summary;
  }
  
  summary += `**Origin:** ${firstNode.title}\n${firstNode.summary}\n\n`;
  
  if (depth === "detailed") {
    summary += `**Latest Development:** ${latestNode.title}\n${latestNode.summary}\n\n`;
    summary += `**Key Entities:** ${trail.nodes.flatMap(n => n.entities.people).filter((v, i, a) => a.indexOf(v) === i).slice(0, 5).join(", ")}\n`;
    summary += `**Keywords:** ${trail.keywords.slice(0, 8).join(", ")}`;
    return summary;
  }
  
  // Comprehensive
  summary += `**Full Timeline:**\n`;
  for (const node of trail.nodes) {
    summary += `\n${formatTimeAgo(node.publishedAt)} - [${PRIORITY_CONFIG[node.priority].label}] ${node.title}\n`;
    summary += `${node.summary}\n`;
  }
  
  if (trail.aiInsights) {
    summary += `\n\n**AI Analysis:**\n${trail.aiInsights.narrative}\n`;
    summary += `\n**Key Players:** ${trail.aiInsights.keyPlayers.map(p => `${p.name} (${p.role})`).join(", ")}\n`;
    summary += `\n**Scenarios:** ${trail.aiInsights.scenarios.map(s => `${s.scenario} (${s.probability * 100}%)`).join("; ")}`;
  }
  
  return summary;
}

export { CATEGORY_CONFIG, PRIORITY_CONFIG };