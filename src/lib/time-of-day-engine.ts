"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { LangMode } from "@/lib/types";

export type TimeOfDayPeriod = 
  | "pre_dawn"      // 4:00-5:59 - Deep quiet
  | "dawn"          // 6:00-7:59 - Early risers
  | "morning"       // 8:00-11:59 - Commute, hustle
  | "solar_noon"    // 12:00-13:59 - Peak sun
  | "afternoon"     // 14:00-16:59 - Work flow
  | "golden_hour"   // 17:00-18:59 - Transition
  | "evening"       // 19:00-21:59 - Entertainment
  | "prime_night"   // 22:00-23:59 - Social peak
  | "late_night"    // 00:00-01:59 - Deep flow
  | "owl_hours";    // 02:00-03:59 - Night owls

export interface TimeOfDayConfig {
  period: TimeOfDayPeriod;
  label: string;
  pidginLabel: string;
  emoji: string;
  theme: {
    primary: string;
    secondary: string;
    accent: string;
    background: string;
    cardBg: string;
    border: string;
    text: string;
    muted: string;
    glow: string;
  };
  sounds: {
    notification: string;
    ambient: string;
    greeting: string;
    transition: string;
  };
  greeting: {
    pidgin: string;
    english: string;
  };
  systemBehavior: {
    refreshInterval: number;      // How often to refresh feeds (ms)
    notificationIntensity: "low" | "normal" | "high" | "critical";
    contentFocus: string[];       // What content to prioritize
    aiPersonality: string;        // How AI should respond
    viralityMode: "monitor" | "boost" | "create" | "analyze";
    musicEnergy: "chill" | "groove" | "hype" | "deep";
    uiDensity: "minimal" | "normal" | "rich" | "max";
    specialFeatures: string[];
  };
  genZSignals: {
    trendingTopics: string[];
    slangOfTheHour: string[];
    contentFormats: string[];
    platforms: string[];
    hashtags: string[];
  };
  colorPalette: string[];
  gradient: string;
}

export interface PeakTimeConfig {
  id: string;
  name: string;
  pidginName: string;
  startHour: number;
  endHour: number;
  description: string;
  specialBehavior: Partial<TimeOfDayConfig["systemBehavior"]>;
}

const TIME_OF_DAY_CONFIGS: Record<TimeOfDayPeriod, TimeOfDayConfig> = {
  pre_dawn: {
    period: "pre_dawn",
    label: "PRE-DAWN (4-6AM)",
    pidginLabel: "BEFORE ROOSTER CROW",
    emoji: "🌑",
    theme: {
      primary: "bg-slate-950",
      secondary: "bg-slate-900",
      accent: "#6366f1", // Indigo
      background: "from-slate-950 via-slate-900 to-indigo-950/20",
      cardBg: "bg-slate-900/60",
      border: "border-indigo-500/30",
      text: "text-slate-100",
      muted: "text-slate-500",
      glow: "shadow-[0_0_30px_-10px_rgba(99,102,241,0.4)]",
    },
    sounds: {
      notification: "/sounds/pre-dawn-subtle.mp3",
      ambient: "/sounds/night-crickets.mp3",
      greeting: "/sounds/pre-dawn-whisper.mp3",
      transition: "/sounds/dawn-approach.mp3",
    },
    greeting: {
      pidgin: "Night owl never sleep! System dey run deep intelligence mode.",
      english: "Night owl mode active. Deep intelligence running while the world sleeps.",
    },
    systemBehavior: {
      refreshInterval: 300000, // 5 min
      notificationIntensity: "low",
      contentFocus: ["deep_research", "data_analysis", "trend_prediction", "system_health"],
      aiPersonality: "analytical, concise, predictive, whisper-quiet",
      viralityMode: "analyze",
      musicEnergy: "deep",
      uiDensity: "minimal",
      specialFeatures: ["night_research_mode", "predictive_intelligence", "silent_monitoring"],
    },
    genZSignals: {
      trendingTopics: ["late night thoughts", "dreams", "future planning", "crypto markets"],
      slangOfTheHour: ["no sleep gang", "grind never stops", "midnight oil", "owl life"],
      contentFormats: ["threads", "long-form analysis", "data visualizations"],
      platforms: ["X (threads)", "Bluesky", "Substack"],
      hashtags: ["#NightOwl", "#MidnightGrind", "#DeepDive", "#NoSleepGang"],
    },
    colorPalette: ["#6366f1", "#818cf8", "#a5b4fc", "#c7d2fe"],
    gradient: "from-slate-950 via-indigo-900/20 to-slate-950",
  },

  dawn: {
    period: "dawn",
    label: "DAWN (6-8AM)",
    pidginLabel: "ROOSTER TIME",
    emoji: "🌅",
    theme: {
      primary: "bg-slate-900",
      secondary: "bg-slate-800",
      accent: "#a855f7", // Purple
      background: "from-slate-950 via-purple-950/20 to-slate-900",
      cardBg: "bg-slate-850/50",
      border: "border-purple-500/30",
      text: "text-white",
      muted: "text-slate-400",
      glow: "shadow-[0_0_30px_-10px_rgba(168,85,247,0.4)]",
    },
    sounds: {
      notification: "/sounds/dawn-chime.mp3",
      ambient: "/sounds/morning-birds.mp3",
      greeting: "/sounds/dawn-wakeup.mp3",
      transition: "/sounds/sun-rising.mp3",
    },
    greeting: {
      pidgin: "Early bird don catch worm! Morning gist loading...",
      english: "Early bird catches the worm! Morning intelligence loading...",
    },
    systemBehavior: {
      refreshInterval: 120000, // 2 min
      notificationIntensity: "normal",
      contentFocus: ["breaking_news", "overnight_developments", "market_open", "weather_alerts"],
      aiPersonality: "energetic, informative, forward-looking",
      viralityMode: "monitor",
      musicEnergy: "chill",
      uiDensity: "normal",
      specialFeatures: ["overnight_catchup", "market_pre_open", "weather_briefing"],
    },
    genZSignals: {
      trendingTopics: ["morning routine", "outfit of the day", "breakfast", "commute vibes"],
      slangOfTheHour: ["rise and grind", "new day new me", "morning glory", "early bird"],
      contentFormats: ["stories", "quick updates", "photo dumps"],
      platforms: ["Instagram Stories", "TikTok", "WhatsApp Status"],
      hashtags: ["#MorningRoutine", "#OOTD", "#RiseAndGrind", "#NewDay"],
    },
    colorPalette: ["#a855f7", "#c084fc", "#d8b4fe", "#e9d5ff"],
    gradient: "from-slate-950 via-purple-900/20 to-slate-900",
  },

  morning: {
    period: "morning",
    label: "MORNING COMMUTE (8-12PM)",
    pidginLabel: "GO HARD OR GO HOME",
    emoji: "☀️",
    theme: {
      primary: "bg-amber-50/10",
      secondary: "bg-amber-100/15",
      accent: "#eab308", // Amber/Yellow
      background: "from-amber-50/10 via-yellow-50/10 to-orange-50/10",
      cardBg: "bg-amber-50/5",
      border: "border-amber-500/30",
      text: "text-slate-900",
      muted: "text-slate-600",
      glow: "shadow-[0_0_30px_-10px_rgba(234,179,8,0.4)]",
    },
    sounds: {
      notification: "/sounds/morning-bell.mp3",
      ambient: "/sounds/busy-street.mp3",
      greeting: "/sounds/morning-hustle.mp3",
      transition: "/sounds/traffic-building.mp3",
    },
    greeting: {
      pidgin: "Morning oh! Today go better, go chase your bag!",
      english: "Good morning! Today is yours to conquer - go get that bag!",
    },
    systemBehavior: {
      refreshInterval: 60000, // 1 min
      notificationIntensity: "high",
      contentFocus: ["traffic_updates", "fuel_prices", "transport_fares", "breaking_business", "job_alerts", "crypto_morning"],
      aiPersonality: "practical, hustle-focused, actionable, street-smart",
      viralityMode: "boost",
      musicEnergy: "groove",
      uiDensity: "rich",
      specialFeatures: ["commute_optimizer", "fare_calculator", "fuel_radar", "job_board", "market_movers"],
    },
    genZSignals: {
      trendingTopics: ["transport wahala", "fuel price", "hustle tips", "side hustle", "crypto dip"],
      slangOfTheHour: ["chase bag", "secure the bag", "no gree for anybody", "soft life loading", "grind mode"],
      contentFormats: ["reels", "carousels", "quick tips", "live updates"],
      platforms: ["TikTok", "X", "Instagram Reels", "WhatsApp Groups"],
      hashtags: ["#HustleHard", "#SecureTheBag", "#NaijaHustle", "#MorningGrind", "#SideHustle"],
    },
    colorPalette: ["#eab308", "#facc15", "#fef08a", "#fde68a"],
    gradient: "from-amber-50/10 via-yellow-50/10 to-orange-50/10",
  },

  solar_noon: {
    period: "solar_noon",
    label: "SOLAR NOON (12-2PM)",
    pidginLabel: "SUN FULL GROUND",
    emoji: "🔆",
    theme: {
      primary: "bg-emerald-50/15",
      secondary: "bg-emerald-100/20",
      accent: "#10b981", // Emerald
      background: "from-emerald-50/10 via-teal-50/10 to-emerald-50/10",
      cardBg: "bg-emerald-50/10",
      border: "border-emerald-500/30",
      text: "text-slate-900",
      muted: "text-slate-600",
      glow: "shadow-[0_0_30px_-10px_rgba(16,185,129,0.4)]",
    },
    sounds: {
      notification: "/sounds/cash-register.mp3",
      ambient: "/sounds/market-buzz.mp3",
      greeting: "/sounds/noon-energy.mp3",
      transition: "/sounds/afternoon-flow.mp3",
    },
    greeting: {
      pidgin: "Sun don full ground! Lunch time - food first, gist second.",
      english: "Sun at its peak! Lunch time - fuel up for the afternoon grind.",
    },
    systemBehavior: {
      refreshInterval: 90000, // 1.5 min
      notificationIntensity: "normal",
      contentFocus: ["market_prices", "food_spots", "lunch_deals", "crypto_midday", "trending_now"],
      aiPersonality: "upbeat, foodie, social, deal-hunter",
      viralityMode: "create",
      musicEnergy: "groove",
      uiDensity: "rich",
      specialFeatures: ["food_radar", "market_index", "lunch_spots", "quick_deals"],
    },
    genZSignals: {
      trendingTopics: ["lunch spots", "food porn", "amala politics", "jollof wars", "street food"],
      slangOfTheHour: ["chop life", "foodie", "belly full", "no evidence", "tummy happy"],
      contentFormats: ["food reels", "restaurant reviews", "price comparisons", "polls"],
      platforms: ["TikTok", "Instagram", "X", "Google Maps reviews"],
      hashtags: ["#ChopLife", "#FoodieNaija", "#LunchTime", "#AmalaPolitics", "#JollofWars"],
    },
    colorPalette: ["#10b981", "#34d399", "#6ee7b7", "#a7f3d0"],
    gradient: "from-emerald-50/10 via-teal-50/10 to-emerald-50/10",
  },

  afternoon: {
    period: "afternoon",
    label: "AFTERNOON FLOW (2-5PM)",
    pidginLabel: "WORK DEY GO ON",
    emoji: "📊",
    theme: {
      primary: "bg-sky-50/15",
      secondary: "bg-sky-100/20",
      accent: "#0ea5e9", // Sky blue
      background: "from-sky-50/10 via-cyan-50/10 to-blue-50/10",
      cardBg: "bg-sky-50/10",
      border: "border-sky-500/30",
      text: "text-slate-900",
      muted: "text-slate-600",
      glow: "shadow-[0_0_30px_-10px_rgba(14,165,233,0.4)]",
    },
    sounds: {
      notification: "/sounds/productivity-ping.mp3",
      ambient: "/sounds/office-ambience.mp3",
      greeting: "/sounds/afternoon-focus.mp3",
      transition: "/sounds/evening-approach.mp3",
    },
    greeting: {
      pidgin: "Afternoon boss! Work dey flow, progress dey show.",
      english: "Afternoon! Work is flowing, progress is showing.",
    },
    systemBehavior: {
      refreshInterval: 120000, // 2 min
      notificationIntensity: "normal",
      contentFocus: ["productivity", "tech_news", "remote_jobs", "skill_building", "investment"],
      aiPersonality: "focused, professional, growth-oriented, insightful",
      viralityMode: "monitor",
      musicEnergy: "chill",
      uiDensity: "normal",
      specialFeatures: ["deep_work_mode", "learning_path", "investment_tracker", "skill_radar"],
    },
    genZSignals: {
      trendingTopics: ["remote work", "tech skills", "AI tools", "investment", "career growth"],
      slangOfTheHour: ["level up", "skill acquisition", "portfolio building", "compound interest", "grind smart"],
      contentFormats: ["educational threads", "tool reviews", "case studies", "how-to"],
      platforms: ["LinkedIn", "X", "YouTube", "GitHub", "Medium"],
      hashtags: ["#LevelUp", "#TechTwitter", "#RemoteWork", "#SkillUp", "#BuildInPublic"],
    },
    colorPalette: ["#0ea5e9", "#38bdf8", "#7dd3fc", "#bafcff"],
    gradient: "from-sky-50/10 via-cyan-50/10 to-blue-50/10",
  },

  golden_hour: {
    period: "golden_hour",
    label: "GOLDEN HOUR (5-7PM)",
    pidginLabel: "SUN DEY SET, VIBES DEY RISE",
    emoji: "🌅",
    theme: {
      primary: "bg-orange-50/15",
      secondary: "bg-orange-100/20",
      accent: "#f97316", // Orange
      background: "from-orange-50/10 via-red-50/10 to-amber-50/10",
      cardBg: "bg-orange-50/10",
      border: "border-orange-500/30",
      text: "text-slate-900",
      muted: "text-slate-600",
      glow: "shadow-[0_0_30px_-10px_rgba(249,115,22,0.4)]",
    },
    sounds: {
      notification: "/sounds/golden-chime.mp3",
      ambient: "/sounds/sunset-vibes.mp3",
      greeting: "/sounds/transition-magic.mp3",
      transition: "/sounds/night-falling.mp3",
    },
    greeting: {
      pidgin: "Golden hour! Sun dey set but vibes dey rise. Entertainment mode activating...",
      english: "Golden hour! Sun setting but vibes rising. Entertainment mode activating...",
    },
    systemBehavior: {
      refreshInterval: 60000, // 1 min
      notificationIntensity: "high",
      contentFocus: ["entertainment", "music_releases", "events", "comedy", "sports", "tv_shows"],
      aiPersonality: "hyped, entertaining, culturally-aware, hype-man",
      viralityMode: "boost",
      musicEnergy: "hype",
      uiDensity: "rich",
      specialFeatures: ["event_radar", "new_music", "comedy_clips", "match_alerts", "tv_schedule"],
    },
    genZSignals: {
      trendingTopics: ["new music friday", "upcoming events", "comedy skits", "football matches", "reality TV"],
      slangOfTheHour: ["vibes only", "no dulling", "turn up", "soft life", "main character energy"],
      contentFormats: ["music clips", "event promos", "reaction videos", "predictions"],
      platforms: ["TikTok", "Instagram Reels", "YouTube Shorts", "X Spaces", "Spotify"],
      hashtags: ["#GoldenHour", "#VibesOnly", "#TurnUp", "#NewMusicFriday", "#MainCharacter"],
    },
    colorPalette: ["#f97316", "#fb923c", "#fdba74", "#fed7aa"],
    gradient: "from-orange-50/10 via-red-50/10 to-amber-50/10",
  },

  evening: {
    period: "evening",
    label: "PRIME EVENING (7-10PM)",
    pidginLabel: "NIGHT LIFE FULL ACTIVE",
    emoji: "🌃",
    theme: {
      primary: "bg-slate-950",
      secondary: "bg-slate-900",
      accent: "#ec4899", // Fuchsia/Pink
      background: "from-slate-950 via-fuchsia-950/20 to-slate-900",
      cardBg: "bg-slate-900/80",
      border: "border-fuchsia-500/40",
      text: "text-white",
      muted: "text-slate-400",
      glow: "shadow-[0_0_40px_-10px_rgba(236,72,153,0.5)]",
    },
    sounds: {
      notification: "/sounds/party-pop.mp3",
      ambient: "/sounds/afrobeats-ambience.mp3",
      greeting: "/sounds/evening-hype.mp3",
      transition: "/sounds/late-night-transition.mp3",
    },
    greeting: {
      pidgin: "Evening don land! Naija night life don start - music, gist, vibes non-stop!",
      english: "Evening has landed! Naija nightlife activated - music, gist, vibes non-stop!",
    },
    systemBehavior: {
      refreshInterval: 45000, // 45 sec
      notificationIntensity: "critical",
      contentFocus: ["live_music", "trending_videos", "social_media_fire", "celebrity_gist", "nightlife", "relationship_talk"],
      aiPersonality: "maximum hype, culturally fluent, meme-ready, community-focused",
      viralityMode: "create",
      musicEnergy: "hype",
      uiDensity: "max",
      specialFeatures: ["live_trending", "music_charts", "viral_clips", "gist_hub", "relationship_corner", "meme_factory"],
    },
    genZSignals: {
      trendingTopics: ["asake new song", "burna boy", "wizkid", "davido", "tiwa savage", "relationship wahala", "naija twitter gist"],
      slangOfTheHour: ["azaman", "o por", "e choke", "no evidence", "steeze", "drip", "main character", "villain arc"],
      contentFormats: ["music videos", "dance challenges", "reaction threads", "spaces", "live commentary"],
      platforms: ["TikTok", "X Spaces", "Instagram Live", "YouTube", "Spotify", "Audiomack"],
      hashtags: ["#NaijaNightLife", "#Afrobeats", "#Azaman", "#OPor", "#EChoke", "#Steeze", "#VillainArc"],
    },
    colorPalette: ["#ec4899", "#f472b6", "#fbcfe8", "#fda4af"],
    gradient: "from-slate-950 via-fuchsia-900/20 to-slate-900",
  },

  prime_night: {
    period: "prime_night",
    label: "PRIME NIGHT (10PM-12AM)",
    pidginLabel: "DEEP NIGHT GIST",
    emoji: "🌙",
    theme: {
      primary: "bg-slate-950",
      secondary: "bg-slate-900",
      accent: "#8b5cf6", // Purple
      background: "from-slate-950 via-purple-950/30 to-slate-900",
      cardBg: "bg-slate-900/90",
      border: "border-purple-500/40",
      text: "text-white",
      muted: "text-slate-400",
      glow: "shadow-[0_0_40px_-10px_rgba(139,92,246,0.5)]",
    },
    sounds: {
      notification: "/sounds/late-ping.mp3",
      ambient: "/sounds/lofi-afrobeats.mp3",
      greeting: "/sounds/deep-night.mp3",
      transition: "/sounds/owl-hours.mp3",
    },
    greeting: {
      pidgin: "Night don deep! Real gist dey happen now - no filter, pure truth.",
      english: "Night is deep! Real conversations happening now - no filter, pure truth.",
    },
    systemBehavior: {
      refreshInterval: 90000, // 1.5 min
      notificationIntensity: "normal",
      contentFocus: ["deep_discussions", "controversial_takes", "investigative", "whistleblowing", "philosophy", "planning"],
      aiPersonality: "thoughtful, unfiltered, analytical, honest, deep",
      viralityMode: "analyze",
      musicEnergy: "deep",
      uiDensity: "normal",
      specialFeatures: ["truth_mode", "deep_dive", "anonymous_tips", "investigative_threads", "planning_sessions"],
    },
    genZSignals: {
      trendingTopics: ["real talk", "exposés", "mental health", "relationships", "future plans", "side projects"],
      slangOfTheHour: ["real talk", "no cap", "facts only", "truth be told", "honestly", "lowkey", "highkey"],
      contentFormats: ["long threads", "voice notes", "anonymous confessions", "planning docs"],
      platforms: ["X", "Bluesky", "Nostr", "Reddit", "Whisper", "Telegram"],
      hashtags: ["#RealTalk", "#NoCap", "#FactsOnly", "#DeepNight", "#AnonymousGist"],
    },
    colorPalette: ["#8b5cf6", "#a78bfa", "#c4b5fd", "#ddd6fe"],
    gradient: "from-slate-950 via-purple-900/30 to-slate-900",
  },

  late_night: {
    period: "late_night",
    label: "LATE NIGHT (12-2AM)",
    pidginLabel: "OWL TERRITORY",
    emoji: "🦉",
    theme: {
      primary: "bg-slate-950",
      secondary: "bg-slate-900",
      accent: "#06b6d4", // Cyan
      background: "from-slate-950 via-cyan-950/20 to-slate-900",
      cardBg: "bg-slate-900/90",
      border: "border-cyan-500/30",
      text: "text-white",
      muted: "text-slate-500",
      glow: "shadow-[0_0_30px_-10px_rgba(6,182,212,0.4)]",
    },
    sounds: {
      notification: "/sounds/subtle-cyan.mp3",
      ambient: "/sounds/deep-ambient.mp3",
      greeting: "/sounds/owl-wisdom.mp3",
      transition: "/sounds/pre-dawn-approach.mp3",
    },
    greeting: {
      pidgin: "Only legends dey awake! Deep research mode - knowledge is power.",
      english: "Only legends are awake! Deep research mode - knowledge is power.",
    },
    systemBehavior: {
      refreshInterval: 180000, // 3 min
      notificationIntensity: "low",
      contentFocus: ["research", "learning", "documentation", "archiving", "strategy", "coding"],
      aiPersonality: "scholarly, precise, comprehensive, mentor-like",
      viralityMode: "analyze",
      musicEnergy: "deep",
      uiDensity: "minimal",
      specialFeatures: ["research_mode", "learning_paths", "documentation", "strategy_planning", "code_review"],
    },
    genZSignals: {
      trendingTopics: ["learning", "coding", "research", "documentation", "strategy", "portfolio"],
      slangOfTheHour: ["building in silence", "quiet grinding", "knowledge acquisition", "silent wins"],
      contentFormats: ["technical docs", "research papers", "code", "strategic plans"],
      platforms: ["GitHub", "Notion", "Obsidian", "VS Code", "Figma", "Linear"],
      hashtags: ["#BuildingInSilence", "#QuietGrind", "#LearnInPublic", "#Documentation", "#Strategy"],
    },
    colorPalette: ["#06b6d4", "#22d3ee", "#67e8f9", "#a5f3fc"],
    gradient: "from-slate-950 via-cyan-900/20 to-slate-900",
  },

  owl_hours: {
    period: "owl_hours",
    label: "OWL HOURS (2-4AM)",
    pidginLabel: "SPIRITUAL CODING",
    emoji: "🔮",
    theme: {
      primary: "bg-slate-950",
      secondary: "bg-slate-900",
      accent: "#d946ef", // Fuchsia-purple
      background: "from-slate-950 via-fuchsia-950/20 to-slate-950",
      cardBg: "bg-slate-900/95",
      border: "border-fuchsia-500/20",
      text: "text-white",
      muted: "text-slate-500",
      glow: "shadow-[0_0_20px_-10px_rgba(217,70,239,0.3)]",
    },
    sounds: {
      notification: "/sounds/ethereal.mp3",
      ambient: "/sounds/cosmic-ambience.mp3",
      greeting: "/sounds/spiritual-coding.mp3",
      transition: "/sounds/dawn-whisper.mp3",
    },
    greeting: {
      pidgin: "Spiritual coding hours. The universe dey download ideas to the chosen few.",
      english: "Spiritual coding hours. The universe downloads ideas to the chosen few.",
    },
    systemBehavior: {
      refreshInterval: 300000, // 5 min
      notificationIntensity: "low",
      contentFocus: ["creative_breakthrough", "visionary_thinking", "system_design", "innovation", "dreams"],
      aiPersonality: "visionary, mystical, innovative, boundary-pushing",
      viralityMode: "analyze",
      musicEnergy: "deep",
      uiDensity: "minimal",
      specialFeatures: ["vision_board", "idea_capture", "dream_journal", "breakthrough_log", "innovation_lab"],
    },
    genZSignals: {
      trendingTopics: ["vision", "innovation", "breakthrough", "ideas", "dreams", "future"],
      slangOfTheHour: ["downloaded", "channeled", "universe speaking", "divine inspiration", "flow state"],
      contentFormats: ["vision boards", "concept art", "system architectures", "manifestos"],
      platforms: ["Figma", "Notion", "Miro", "Obsidian", "Voice Memos"],
      hashtags: ["#Visionary", "#Breakthrough", "#DivineDownload", "#FlowState", "#InnovationLab"],
    },
    colorPalette: ["#d946ef", "#e879f9", "#f0abfc", "#f5d0fe"],
    gradient: "from-slate-950 via-fuchsia-900/20 to-slate-950",
  },
};

const PEAK_TIMES: PeakTimeConfig[] = [
  {
    id: "MORNING_RUSH",
    name: "MORNING RUSH HOUR",
    pidginName: "MORNING WAHALA",
    startHour: 7,
    endHour: 10,
    description: "Peak commute, traffic, transport fares, fuel checks",
    specialBehavior: {
      refreshInterval: 30000,
      notificationIntensity: "critical",
      contentFocus: ["traffic", "transport", "fuel", "fares", "weather", "breaking"],
      viralityMode: "boost",
      uiDensity: "max",
      specialFeatures: ["live_traffic", "fare_alerts", "fuel_radar", "alternative_routes", "commute_hacks"],
    },
  },
  {
    id: "LUNCH_BREAK",
    name: "LUNCH BREAK",
    pidginName: "FOOD O'CLOCK",
    startHour: 12,
    endHour: 14,
    description: "Food content, market prices, quick entertainment",
    specialBehavior: {
      refreshInterval: 45000,
      notificationIntensity: "high",
      contentFocus: ["food", "market_prices", "deals", "quick_entertainment"],
      viralityMode: "create",
      musicEnergy: "groove",
      specialFeatures: ["food_radar", "market_index", "lunch_deals", "quick_bites"],
    },
  },
  {
    id: "EVENING_PRIME",
    name: "EVENING PRIME TIME",
    pidginName: "NIGHT LIFE PEAK",
    startHour: 19,
    endHour: 22,
    description: "Maximum entertainment, music, social, viral content",
    specialBehavior: {
      refreshInterval: 30000,
      notificationIntensity: "critical",
      contentFocus: ["music", "entertainment", "viral", "celebrity", "events", "sports", "gist"],
      viralityMode: "create",
      musicEnergy: "hype",
      uiDensity: "max",
      specialFeatures: ["live_charts", "viral_radar", "event_alerts", "meme_factory", "gist_stream"],
    },
  },
  {
    id: "LATE_NIGHT_DEEP",
    name: "LATE NIGHT DEEP DIVE",
    pidginName: "MIDNIGHT INTELLIGENCE",
    startHour: 22,
    endHour: 2,
    description: "Deep analysis, research, planning, truth-telling",
    specialBehavior: {
      refreshInterval: 120000,
      notificationIntensity: "normal",
      contentFocus: ["analysis", "research", "investigative", "planning", "truth"],
      viralityMode: "analyze",
      musicEnergy: "deep",
      uiDensity: "normal",
      specialFeatures: ["truth_mode", "deep_research", "investigative", "strategy_lab"],
    },
  },
];

export function getCurrentPeriod(): TimeOfDayPeriod {
  const hour = new Date().getHours();
  if (hour >= 4 && hour < 6) return "pre_dawn";
  if (hour >= 6 && hour < 8) return "dawn";
  if (hour >= 8 && hour < 12) return "morning";
  if (hour >= 12 && hour < 14) return "solar_noon";
  if (hour >= 14 && hour < 17) return "afternoon";
  if (hour >= 17 && hour < 19) return "golden_hour";
  if (hour >= 19 && hour < 22) return "evening";
  if (hour >= 22 && hour < 24) return "prime_night";
  if (hour >= 0 && hour < 2) return "late_night";
  return "owl_hours";
}

export function getCurrentConfig(): TimeOfDayConfig {
  return TIME_OF_DAY_CONFIGS[getCurrentPeriod()];
}

export function getActivePeakTimes(): PeakTimeConfig[] {
  const hour = new Date().getHours();
  return PEAK_TIMES.filter((p) => hour >= p.startHour && hour < p.endHour);
}

export function isPeakTime(peakId: string): boolean {
  const hour = new Date().getHours();
  const peak = PEAK_TIMES.find((p) => p.id === peakId);
  return peak ? hour >= peak.startHour && hour < peak.endHour : false;
}

export function getTimeGreeting(lang: LangMode = "EN"): string {
  const config = getCurrentConfig();
  return lang === "PIDGIN" ? config.greeting.pidgin : config.greeting.english;
}

export function useTimeOfDayEngine() {
  const [currentPeriod, setCurrentPeriod] = useState<TimeOfDayPeriod>(() => {
    if (typeof window === "undefined") return "evening";
    return getCurrentPeriod();
  });
  const [activePeaks, setActivePeaks] = useState<PeakTimeConfig[]>(() => {
    if (typeof window === "undefined") return [];
    return getActivePeakTimes();
  });

  useEffect(() => {
    const updateTime = () => {
      setCurrentPeriod(getCurrentPeriod());
      setActivePeaks(getActivePeakTimes());
    };

    updateTime();
    const interval = setInterval(updateTime, 30000); // Check every 30 seconds

    return () => clearInterval(interval);
  }, []);

  const config = TIME_OF_DAY_CONFIGS[currentPeriod];
  const mergedBehavior = useMemo(() => {
    let behavior = { ...config.systemBehavior };
    for (const peak of activePeaks) {
      behavior = { ...behavior, ...peak.specialBehavior };
    }
    return behavior;
  }, [config.systemBehavior, activePeaks]);

  return {
    period: currentPeriod,
    config,
    activePeaks,
    mergedBehavior,
    greeting: getTimeGreeting,
    theme: config.theme,
    sounds: config.sounds,
    genZSignals: config.genZSignals,
    colorPalette: config.colorPalette,
    gradient: config.gradient,
  };
}

export function getSystemThemeCSS(): string {
  const config = getCurrentConfig();
  return `
    :root {
      --tod-primary: ${config.theme.primary};
      --tod-secondary: ${config.theme.secondary};
      --tod-accent: ${config.theme.accent};
      --tod-background: ${config.theme.background};
      --tod-card-bg: ${config.theme.cardBg};
      --tod-border: ${config.theme.border};
      --tod-text: ${config.theme.text};
      --tod-muted: ${config.theme.muted};
      --tod-glow: ${config.theme.glow};
    }
  `;
}

export { TIME_OF_DAY_CONFIGS, PEAK_TIMES };