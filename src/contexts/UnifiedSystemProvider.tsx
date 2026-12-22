"use client";

import { createContext, useContext, useEffect, useState, ReactNode, useMemo, useCallback } from "react";
import { LangMode } from "@/lib/types";
import { 
  useTimeOfDayEngine, 
  TimeOfDayPeriod, 
  TimeOfDayConfig, 
  PeakTimeConfig,
  getSystemThemeCSS 
} from "@/lib/time-of-day-engine";
import { 
  useGenZViralityEngine, 
  ViralContentItem, 
  ViralTrend, 
  ViralityPrediction,
  GenZSignals 
} from "@/lib/gen-z-virality-engine";
import { 
  useNewsTrailTracker, 
  NewsTrail, 
  NewsTrailNode, 
  TrailNotification,
  TrailSearchFilters 
} from "@/lib/news-trail-tracker";

interface UnifiedSystemState {
  // Time of Day
  timeOfDay: {
    period: TimeOfDayPeriod;
    config: TimeOfDayConfig;
    activePeaks: PeakTimeConfig[];
    mergedBehavior: TimeOfDayConfig["systemBehavior"];
    theme: TimeOfDayConfig["theme"];
    sounds: TimeOfDayConfig["sounds"];
    genZSignals: TimeOfDayConfig["genZSignals"];
    colorPalette: string[];
    gradient: string;
    greeting: (lang: LangMode) => string;
  };
  
  // Gen Z Virality
  virality: {
    viralContent: ViralContentItem[];
    viralTrends: ViralTrend[];
    predictions: Map<string, ViralityPrediction>;
    genZSignals: GenZSignals;
    loading: boolean;
    topTrending: ViralContentItem[];
    contentByType: Record<string, ViralContentItem[]>;
    localTrends: ViralTrend[];
    risingTrends: ViralTrend[];
    refresh: () => void;
    getPrediction: (contentId: string) => ViralityPrediction | undefined;
    calculateScore: (content: ViralContentItem) => number;
    predict: (content: ViralContentItem, trends: ViralTrend[]) => ViralityPrediction;
  };
  
  // News Trail Tracking
  newsTrails: {
    trails: (NewsTrail & { distanceKm?: number })[];
    allTrails: NewsTrail[];
    filteredTrails: (NewsTrail & { distanceKm?: number })[];
    notifications: TrailNotification[];
    recentNotifications: TrailNotification[];
    unreadCount: number;
    loading: boolean;
    filters: TrailSearchFilters;
    setFilters: React.Dispatch<React.SetStateAction<TrailSearchFilters>>;
    createTrail: (node: Omit<NewsTrailNode, "id" | "trailId" | "previousNodeId" | "nextNodeIds" | "userInteractions">, prefs?: Partial<NewsTrail["userPreferences"]>) => string;
    addTrailUpdate: (trailId: string, update: Omit<NewsTrailNode, "id" | "trailId" | "previousNodeId" | "nextNodeIds" | "userInteractions">) => void;
    toggleFollow: (trailId: string) => void;
    toggleBookmark: (trailId: string, nodeId: string) => void;
    addUserNote: (trailId: string, nodeId: string, note: string) => void;
    markNotificationRead: (notificationId: string) => void;
    markAllNotificationsRead: () => void;
    getTrailWithNodes: (trailId: string) => NewsTrail | undefined;
  };
  
  // Cross-system intelligence
  intelligence: {
    // What content to prioritize RIGHT NOW based on time + virality + trails
    getPriorityContent: () => Array<{ type: "viral" | "trail" | "alert"; item: any; score: number; reason: string }>;
    // Get system-wide recommendations
    getRecommendations: () => Array<{ action: string; reason: string; priority: number }>;
    // Current system "mood"
    getSystemMood: () => { 
      mood: string; 
      pidginMood: string; 
      energy: "low" | "medium" | "high" | "critical";
      focus: string[];
    };
  };
}

const UnifiedSystemContext = createContext<UnifiedSystemState | null>(null);

export function UnifiedSystemProvider({ 
  children, 
  userCoordinate 
}: { 
  children: ReactNode; 
  userCoordinate?: { lat: number; lng: number };
}) {
  const timeOfDay = useTimeOfDayEngine();
  const virality = useGenZViralityEngine();
  const newsTrails = useNewsTrailTracker(userCoordinate);

  // Cross-system intelligence
  const intelligence = useMemo(() => {
    const { mergedBehavior, genZSignals: todSignals } = timeOfDay;
    const { topTrending, localTrends, risingTrends } = virality;
    const { trails, filteredTrails } = newsTrails;
    
    const getPriorityContent = () => {
      const results: Array<{ type: "viral" | "trail" | "alert"; item: any; score: number; reason: string }> = [];
      
      // Priority viral content
      for (const content of topTrending.slice(0, 5)) {
        const prediction = virality.getPrediction(content.id);
        const score = (prediction?.predictedPeakScore || content.metrics.viralityScore) * 0.8;
        results.push({
          type: "viral",
          item: content,
          score,
          reason: `Virality: ${content.metrics.viralityScore}/100, Predicted peak: ${prediction?.predictedPeakScore || "N/A"}`,
        });
      }
      
      // Priority trails (followed + critical importance + recent)
      for (const trail of filteredTrails.slice(0, 5)) {
        if (trail.followers > 0 || trail.importance === "critical") {
          const latestNode = trail.nodes[trail.nodes.length - 1];
          const urgency = { critical: 100, high: 80, medium: 60, low: 40 }[trail.importance];
          const recency = Math.max(0, 100 - (Date.now() - new Date(trail.lastUpdateAt).getTime()) / (1000 * 60 * 60) * 5);
          const score = (urgency + recency) / 2 * 0.9;
          results.push({
            type: "trail",
            item: { trail, latestNode },
            score,
            reason: `Trail: ${trail.importance} importance, ${trail.totalUpdates} updates, ${trail.followers} followers`,
          });
        }
      }
      
      // Breaking alerts from trails
      for (const trail of filteredTrails) {
        const latestNode = trail.nodes[trail.nodes.length - 1];
        if (latestNode.priority === "breaking") {
          results.push({
            type: "alert",
            item: { trail, node: latestNode },
            score: 100,
            reason: "BREAKING NEWS ALERT",
          });
        }
      }
      
      return results.sort((a, b) => b.score - a.score);
    };
    
    const getRecommendations = () => {
      const recs: Array<{ action: string; reason: string; priority: number }> = [];
      const hour = new Date().getHours();
      
      // Time-based recommendations
      if (mergedBehavior.viralityMode === "create") {
        recs.push({
          action: "Create content now - algorithm favors fresh posts",
          reason: `${timeOfDay.config.label} is prime creation time`,
          priority: 90,
        });
      }
      
      if (mergedBehavior.viralityMode === "boost") {
        recs.push({
          action: "Boost trending content - high engagement window",
          reason: `${timeOfDay.config.label} has peak engagement rates`,
          priority: 85,
        });
      }
      
      if (mergedBehavior.contentFocus.includes("traffic_updates")) {
        recs.push({
          action: "Check live traffic & transport fares",
          reason: "Morning commute peak - real-time updates critical",
          priority: 95,
        });
      }
      
      if (mergedBehavior.contentFocus.includes("food_spots")) {
        recs.push({
          action: "Explore lunch spots & market prices",
          reason: "Solar noon - food content trending",
          priority: 80,
        });
      }
      
      if (mergedBehavior.contentFocus.includes("live_music")) {
        recs.push({
          action: "Check new music releases & viral dances",
          reason: "Evening prime time - entertainment peak",
          priority: 95,
        });
      }
      
      // Virality-based recommendations
      for (const trend of risingTrends.slice(0, 3)) {
        recs.push({
          action: `Join "${trend.label}" trend early (${trend.velocity.toLocaleString()}/hr)`,
          reason: `Emerging trend in ${trend.viralityPhase} phase - early adopter advantage`,
          priority: 85,
        });
      }
      
      // Trail-based recommendations
      const criticalTrails = filteredTrails.filter(t => t.importance === "critical" && t.followers > 0);
      for (const trail of criticalTrails.slice(0, 2)) {
        recs.push({
          action: `Follow "${trail.title}" - critical developments unfolding`,
          reason: `${trail.totalUpdates} updates, ${trail.velocity.toFixed(1)}/day velocity`,
          priority: 90,
        });
      }
      
      return recs.sort((a, b) => b.priority - a.priority);
    };
    
    const getSystemMood = () => {
      const { period, config } = timeOfDay;
      const activePeakCount = timeOfDay.activePeaks.length;
      const criticalTrails = filteredTrails.filter(t => t.importance === "critical").length;
      const topVirality = topTrending[0]?.metrics.viralityScore || 0;
      
      let energy: "low" | "medium" | "high" | "critical" = "medium";
      let mood = "";
      let pidginMood = "";
      let focus = mergedBehavior.contentFocus;
      
      if (activePeakCount > 0 || criticalTrails > 0 || topVirality > 90) {
        energy = "critical";
        mood = "MAXIMUM ALERT - Major events unfolding";
        pidginMood = "FULL ALERT - Big tins dey happen!";
        focus = ["breaking_news", "live_updates", "critical_alerts", ...focus];
      } else if (mergedBehavior.notificationIntensity === "high" || topVirality > 75) {
        energy = "high";
        mood = "HIGH ENERGY - Viral content & trends active";
        pidginMood = "GINGER FULL GROUND - Viral vibes everywhere!";
        focus = ["trending_content", "viral_monitoring", "engagement_boost", ...focus];
      } else if (mergedBehavior.notificationIntensity === "normal") {
        energy = "medium";
        mood = "NORMAL OPERATIONS - Steady intelligence flow";
        pidginMood = "THINGS DEY FLOW - Normal intelligence";
      } else {
        energy = "low";
        mood = "QUIET HOURS - Deep intelligence mode";
        pidginMood = "QUIET MODE - Deep thinking time";
        focus = ["deep_research", "analysis", "planning", ...focus];
      }
      
      return { mood, pidginMood, energy, focus: [...new Set(focus)] };
    };
    
    return { getPriorityContent, getRecommendations, getSystemMood };
  }, [timeOfDay, virality, newsTrails]);

  // Apply theme CSS to document
  useEffect(() => {
    const styleId = "tod-theme-css";
    let styleEl = document.getElementById(styleId) as HTMLStyleElement;
    if (!styleEl) {
      styleEl = document.createElement("style");
      styleEl.id = styleId;
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = getSystemThemeCSS();
  }, [timeOfDay.config]);

  // Play ambient sound on period change (optional)
  useEffect(() => {
    if (timeOfDay.config.sounds.ambient && typeof window !== "undefined") {
      // Only play if user has interacted (browser policy)
      // This would be triggered by user action in practice
    }
  }, [timeOfDay.period]);

  const value: UnifiedSystemState = {
    timeOfDay,
    virality,
    newsTrails,
    intelligence,
  };

  return (
    <UnifiedSystemContext.Provider value={value}>
      {children}
    </UnifiedSystemContext.Provider>
  );
}

export function useUnifiedSystem() {
  const context = useContext(UnifiedSystemContext);
  if (!context) {
    throw new Error("useUnifiedSystem must be used within UnifiedSystemProvider");
  }
  return context;
}

// Hook for components that need just the theme
export function useTimeOfDayTheme() {
  const { timeOfDay } = useUnifiedSystem();
  return {
    theme: timeOfDay.theme,
    gradient: timeOfDay.gradient,
    colorPalette: timeOfDay.colorPalette,
    period: timeOfDay.period,
    config: timeOfDay.config,
  };
}

// Hook for components that need virality data
export function useViralityData() {
  const { virality } = useUnifiedSystem();
  return virality;
}

// Hook for components that need trail data
export function useTrailData() {
  const { newsTrails } = useUnifiedSystem();
  return newsTrails;
}

// Hook for intelligence
export function useSystemIntelligence() {
  const { intelligence } = useUnifiedSystem();
  return intelligence;
}