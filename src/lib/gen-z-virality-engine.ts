"use client";

import { useEffect, useState, useMemo, useCallback } from "react";
import { LangMode } from "@/lib/types";

export interface ViralContentItem {
  id: string;
  type: "music" | "video" | "meme" | "thread" | "challenge" | "news" | "skit" | "dance" | "reaction" | "prediction";
  title: string;
  description: string;
  creator?: {
    handle: string;
    displayName: string;
    verified: boolean;
    followers: number;
    platform: string;
  };
  platform: "tiktok" | "instagram" | "x" | "youtube" | "spotify" | "audiomack" | "bluesky" | "threads" | "whatsapp";
  url: string;
  thumbnail?: string;
  previewUrl?: string;
  metrics: {
    views: number;
    likes: number;
    shares: number;
    comments: number;
    velocity: number; // views per hour
    viralityScore: number; // 0-100
  };
  tags: string[];
  location?: {
    city: string;
    state: string;
    country: string;
    coordinate?: { lat: number; lng: number };
  };
  language: "en" | "pidgin" | "mixed" | "yoruba" | "igbo" | "hausa";
  sentiment: "hype" | "controversial" | "wholesome" | "educational" | "funny" | "inspiring" | "shocking";
  publishedAt: string;
  isTrending: boolean;
  trendRank?: number;
  relatedContent?: string[]; // IDs of related content
}

export interface ViralTrend {
  id: string;
  hashtag: string;
  label: string;
  pidginLabel?: string;
  category: "music" | "dance" | "challenge" | "meme" | "news" | "culture" | "tech" | "sports" | "fashion" | "food";
  platform: string[];
  velocity: number; // posts per hour
  totalPosts: number;
  startTime: string;
  peakTime?: string;
  participants: number;
  topCreators: Array<{ handle: string; followers: number; posts: number }>;
  relatedSongs?: string[];
  relatedDances?: string[];
  memeTemplates?: string[];
  sentiment: "positive" | "negative" | "mixed" | "neutral";
  geographicSpread: Array<{ city: string; state: string; intensity: number }>;
  isLocal: boolean; // Nigeria-specific
  viralityPhase: "emerging" | "rising" | "peak" | "declining" | "dead";
  predictedLifespanHours: number;
}

export interface ViralityPrediction {
  contentId: string;
  currentScore: number;
  predictedPeakScore: number;
  timeToPeakHours: number;
  confidence: number;
  factors: Array<{ factor: string; impact: number; description: string }>;
  recommendedActions: string[];
  bestPostTime: string;
  optimalPlatforms: string[];
  suggestedHashtags: string[];
}

export interface GenZSignals {
  slangOfTheDay: Array<{ term: string; meaning: string; usage: string; origin: string; popularity: number }>;
  trendingAudio: Array<{ title: string; artist: string; platform: string; uses: number; trend: TrendPhase }>;
  trendingDances: Array<{ name: string; creator: string; difficulty: DifficultyLevel; tutorialUrl?: string }>;
  trendingFormats: Array<{ format: string; description: string; examples: string[] }>;
  culturalMoments: Array<{ event: string; date: string; relevance: number; contentIdeas: string[] }>;
  platformAlgorithm: Record<string, { bestTimes: string[]; contentTypes: string[]; hashtags: string[] }>;
}

// Helper types for trend audio and dances
type TrendPhase = "rising" | "stable" | "falling";
type DifficultyLevel = "easy" | "medium" | "hard";

const NIGERIAN_GEN_Z_SLANG = [
  { term: "azaman", meaning: "Someone who's street smart, sharp, or doing something clever", usage: "That guy na azaman, he don secure the bag", origin: "Street slang", popularity: 95 },
  { term: "o por", meaning: "It's plenty/abundant", usage: "Money o por for this account", origin: "Street slang", popularity: 90 },
  { term: "e choke", meaning: "It's overwhelming/impressive", usage: "This beat e choke!", origin: "Davido", popularity: 88 },
  { term: "no evidence", meaning: "No proof needed, it's obvious", usage: "She fine no evidence", origin: "Street slang", popularity: 85 },
  { term: "steeze", meaning: "Style with ease, effortless cool", usage: "Your fit got steeze", origin: "Fashion culture", popularity: 82 },
  { term: "drip", meaning: "Extremely stylish/fashionable", usage: "Outfit drip 100%", origin: "Hip-hop culture", popularity: 80 },
  { term: "villain arc", meaning: "Intentionally being 'bad' or unbothered", usage: "I'm in my villain arc this year", origin: "Anime/Twitter", popularity: 78 },
  { term: "main character energy", meaning: "Acting like the protagonist", usage: "She walked in with main character energy", origin: "TikTok", popularity: 75 },
  { term: "soft life", meaning: "Easy, luxurious, stress-free lifestyle", usage: "We chasing soft life 2024", origin: "Lifestyle", popularity: 88 },
  { term: "chase bag", meaning: "Pursue money/hustle aggressively", usage: "No time, we dey chase bag", origin: "Hustle culture", popularity: 92 },
  { term: "secure the bag", meaning: "Get the money/deal", usage: "Interview went well, secured the bag", origin: "Hustle culture", popularity: 90 },
  { term: "no gree for anybody", meaning: "Refuse to be intimidated", usage: "This year, no gree for anybody", origin: "2024 motto", popularity: 95 },
  { term: "azaman", meaning: "Sharp/smart person", usage: "Baba na azaman", origin: "Street", popularity: 85 },
  { term: "japa", meaning: "Relocate abroad", usage: "Everyone wan japa", origin: "Yoruba", popularity: 88 },
  { term: "sapa", meaning: "Broke/financial struggle", usage: "Sapa dey hold me tight", origin: "Street", popularity: 82 },
  { term: "wehdone sir/ma", meaning: "Sarcastic praise", usage: "Wehdone sir for the bad advice", origin: "Corporate satire", popularity: 75 },
  { term: "na who dey alive dey enjoy", meaning: "Only the living enjoy life", usage: "Make we enjoy while we dey", origin: "Street philosophy", popularity: 80 },
  { term: "gbas gbos", meaning: "Back and forth argument/clash", usage: "Twitter gbas gbos today", origin: "Sound effect", popularity: 72 },
  { term: "parri", meaning: "Dodge/avoid", usage: "I go parri that wahala", origin: "Football/Street", popularity: 70 },
  { term: "wahala", meaning: "Trouble/problem/drama", usage: "This relationship na wahala", origin: "Hausa/Pidgin", popularity: 85 },
  { term: "ginger", meaning: "Hype/energy/motivation", usage: "Give me small ginger", origin: "Street", popularity: 78 },
];

const TRENDING_AUDIO = [
  { title: "Tshwala Bam", artist: "TitoM & Yuppe ft. Burna Boy", platform: "TikTok", uses: 2_500_000, trend: "rising" },
  { title: "Water", artist: "Tybe ft. Travis Scott", platform: "TikTok", uses: 1_800_000, trend: "stable" },
  { title: "Different Pattern", artist: "Seyi Vibez", platform: "Audiomack", uses: 1_200_000, trend: "rising" },
  { title: "Cast", artist: "Shallipopi ft. Odumodublvck", platform: "Spotify", uses: 900_000, trend: "rising" },
  { title: "Ogechi Remix", artist: "Hycent ft. Davido", platform: "TikTok", uses: 3_200_000, trend: "rising" },
  { title: "Metro", artist: "Asake", platform: "Spotify", uses: 1_500_000, trend: "stable" },
  { title: "Lonely At The Top", artist: "Asake", platform: "YouTube", uses: 2_100_000, trend: "falling" },
  { title: "Omo Ope", artist: "Asake ft. Olamide", platform: "TikTok", uses: 1_800_000, trend: "stable" },
  { title: "Kwaku The Traveller", artist: "Black Sherif", platform: "TikTok", uses: 1_400_000, trend: "falling" },
  { title: "Sugarcane", artist: "Camidoh ft. King Promise", platform: "Instagram Reels", uses: 1_100_000, trend: "stable" },
];

const TRENDING_DANCES = [
  { name: "Tshwala Bam Dance", creator: "@tito_music", difficulty: "medium", tutorialUrl: "https://tiktok.com/@tito_music" },
  { name: "Water Challenge", creator: "@tybe", difficulty: "hard", tutorialUrl: "https://tiktok.com/@tybe" },
  { name: "Asake Legwork", creator: "@asakemusic", difficulty: "easy", tutorialUrl: "https://tiktok.com/@asakemusic" },
  { name: "Shallipopi Pluto Dance", creator: "@shallipopi", difficulty: "medium", tutorialUrl: "https://tiktok.com/@shallipopi" },
  { name: "Odumodublvck Flow", creator: "@odumodublvck", difficulty: "easy", tutorialUrl: "https://tiktok.com/@odumodublvck" },
];

const TRENDING_FORMATS = [
  { format: "POV: Naija Edition", description: "Point-of-view skits about Nigerian situations", examples: ["POV: Your Nigerian mom when you wake up late", "POV: Bolt driver asking for extra cash"] },
  { format: "Expectation vs Reality", description: "Contrasting ideal vs actual Nigerian experiences", examples: ["Expectation: Soft life | Reality: Sapa", "Expectation: Japa | Reality: Visa denial"] },
  { format: "Street Interview", description: "Random Nigerians giving hot takes", examples: ["What's your salary?", "Rate your ex 1-10"] },
  { format: "Day in the Life", description: "Vlogs of different Nigerian professions/lifestyles", examples: ["Day in life of a Lagos tech bro", "Day in life of a NYSC corper"] },
  { format: "Before/After Glow Up", description: "Transformation content", examples: ["NYSC camp vs after", "First salary vs 1 year later"] },
  { format: "Hot Take/Unpopular Opinion", description: "Controversial but relatable opinions", examples: ["Jollof rice is overrated", "NYSC is a waste of time"] },
  { format: "Tutorial/Hack", description: "Practical Nigerian life hacks", examples: ["How to beat Lagos traffic", "Cheapest way to japa"] },
  { format: "Reaction Video", description: "Reacting to viral content", examples: ["Reacting to old Nollywood", "Reacting to parents' WhatsApp"] },
  { format: "Duet/Stitch Chain", description: "Collaborative content chains", examples: ["Add a verse challenge", "Continue the story"] },
  { format: "Aesthetic Montage", description: "Visually pleasing lifestyle content", examples: ["Lagos sunset aesthetic", "Coffee shop hopping"] },
];

const CULTURAL_MOMENTS = [
  { event: "New Music Friday", date: "Every Friday", relevance: 100, contentIdeas: ["First listen reactions", "Album reviews", "Favorite track polls", "Lyrics breakdown"] },
  { event: "Detty December", date: "December 1-31", relevance: 95, contentIdeas: ["Event countdown", "Outfit planning", "Concert vlogs", "Hangover cures"] },
  { event: "Valentine's Day", date: "Feb 14", relevance: 85, contentIdeas: ["Single awareness", "Gift ideas", "Date spots", "Breakup stories"] },
  { event: "NYSC Camp", date: "3 batches yearly", relevance: 80, contentIdeas: ["Camp survival guide", "Platoon life", "Mami market", "Passing out parade"] },
  { event: "AFCON/World Cup", date: "Tournament periods", relevance: 90, contentIdeas: ["Match predictions", "Player ratings", "Celebration videos", "Heartbreak memes"] },
  { event: "Big Brother Naija", date: "Annual (Q2-Q3)", relevance: 88, contentIdeas: ["Housemate rankings", "Ship updates", "Eviction reactions", "Saturday party looks"] },
  { event: "Headies Awards", date: "Annual", relevance: 75, contentIdeas: ["Red carpet", "Predictions", "Snubs", "Performance highlights"] },
  { event: "Lagos Fashion Week", date: "Annual", relevance: 70, contentIdeas: ["Runway highlights", "Street style", "Designer spotlights", "Affordable dupes"] },
];

const PLATFORM_ALGORITHM = {
  tiktok: {
    bestTimes: ["6-9 AM", "12-2 PM", "7-10 PM (WAT)"],
    contentTypes: ["15-30s vertical video", "Trending audio", "Duets/Stitches", "POV skits", "Transitions"],
    hashtags: ["#fyp", "#foryou", "#nigeria", "#naija", "#afrobeats", "#tiktoknaija"],
  },
  instagram: {
    bestTimes: ["7-9 AM", "1-3 PM", "8-10 PM (WAT)"],
    contentTypes: ["Reels (15-90s)", "Carousel posts", "Stories (daily)", "Live sessions", "Guides"],
    hashtags: ["#naija", "#lagos", "#nigeria", "#afrobeats", "#naijafashion", "#naijalifestyle"],
  },
  x: {
    bestTimes: ["8-10 AM", "1-3 PM", "7-11 PM (WAT)"],
    contentTypes: ["Threads", "Hot takes", "Breaking news", "Spaces", "Polls", "Memes"],
    hashtags: ["#NaijaTwitter", "#Nigeria", "#Afrobeats", "#TechTwitter", "#Japa"],
  },
  youtube: {
    bestTimes: ["2-4 PM", "7-10 PM (WAT)"],
    contentTypes: ["Long-form (10-20min)", "Shorts (<60s)", "Live streams", "Premieres", "Playlists"],
    hashtags: ["#Naija", "#Nigeria", "#Afrobeats", "#Nollywood", "#Tech"],
  },
  bluesky: {
    bestTimes: ["9-11 AM", "2-4 PM", "8-10 PM (WAT)"],
    contentTypes: ["Thoughtful threads", "Link sharing", "Communities", "Custom feeds"],
    hashtags: ["#Nigeria", "#Naija", "#Afrobeats", "#Tech", "#Culture"],
  },
  threads: {
    bestTimes: ["8-10 AM", "1-3 PM", "7-9 PM (WAT)"],
    contentTypes: ["Text posts", "Carousel", "Reposts", "Replies", "Polls"],
    hashtags: ["#Naija", "#Nigeria", "#Afrobeats", "#Lifestyle"],
  },
};

export function calculateViralityScore(content: ViralContentItem): number {
  const { metrics, publishedAt } = content;
  const hoursSincePost = (Date.now() - new Date(publishedAt).getTime()) / (1000 * 60 * 60);
  
  if (hoursSincePost <= 0) return 0;
  
  // Base velocity score (views per hour normalized)
  const velocityScore = Math.min(metrics.velocity / 10000, 1) * 30;
  
  // Engagement rate score
  const totalEngagement = metrics.likes + metrics.shares + metrics.comments;
  const engagementRate = totalEngagement / Math.max(metrics.views, 1);
  const engagementScore = Math.min(engagementRate * 1000, 1) * 25;
  
  // Share velocity (virality indicator)
  const shareVelocity = metrics.shares / hoursSincePost;
  const shareScore = Math.min(shareVelocity / 100, 1) * 20;
  
  // Comment depth (conversation quality)
  const commentRatio = metrics.comments / Math.max(metrics.likes, 1);
  const commentScore = Math.min(commentRatio * 10, 1) * 15;
  
  // Recency bonus (newer content gets boost)
  const recencyBonus = hoursSincePost < 24 ? 10 : hoursSincePost < 48 ? 5 : 0;
  
  return Math.min(Math.round(velocityScore + engagementScore + shareScore + commentScore + recencyBonus), 100);
}

export function predictVirality(content: ViralContentItem, trends: ViralTrend[]): ViralityPrediction {
  const currentScore = calculateViralityScore(content);
  const hoursSincePost = (Date.now() - new Date(content.publishedAt).getTime()) / (1000 * 60 * 60);
  
  // Find related trends
  const relatedTrends = trends.filter(t => 
    content.tags.some(tag => t.hashtag.toLowerCase().includes(tag.toLowerCase()) || tag.toLowerCase().includes(t.hashtag.toLowerCase()))
  );
  
  const trendBoost = relatedTrends.reduce((sum, t) => sum + (t.velocity * 0.1), 0);
  const platformMultiplier = content.platform === "tiktok" ? 1.3 : content.platform === "instagram" ? 1.2 : content.platform === "x" ? 1.1 : 1.0;
  
  const predictedPeakScore = Math.min(Math.round(currentScore * platformMultiplier + trendBoost), 100);
  const timeToPeakHours = Math.max(1, Math.round(24 - hoursSincePost * 0.5));
  const confidence = Math.min(0.5 + (content.metrics.views / 100000) + (relatedTrends.length * 0.1), 0.95);
  
  const factors = [
    { factor: "Current Velocity", impact: content.metrics.velocity / 10000, description: `${content.metrics.velocity.toLocaleString()} views/hour` },
    { factor: "Engagement Rate", impact: engagementRate(content), description: `${(engagementRate(content) * 100).toFixed(1)}% engagement` },
    { factor: "Share Velocity", impact: content.metrics.shares / Math.max(hoursSincePost, 1) / 100, description: `${content.metrics.shares} shares in ${hoursSincePost.toFixed(1)}h` },
    { factor: "Trend Alignment", impact: trendBoost / 30, description: `Aligned with ${relatedTrends.length} trending topics` },
    { factor: "Platform Multiplier", impact: (platformMultiplier - 1) * 0.5, description: `${content.platform} boost: ${(platformMultiplier * 100).toFixed(0)}%` },
  ].filter(f => f.impact > 0);
  
  const recommendedActions = [];
  if (content.metrics.views < 10000) recommendedActions.push("Boost with paid promotion or cross-post to larger accounts");
  if (engagementRate(content) < 0.02) recommendedActions.push("Add call-to-action to drive comments/shares");
  if (relatedTrends.length === 0) recommendedActions.push("Add trending hashtags to join conversations");
  if (hoursSincePost > 48) recommendedActions.push("Create follow-up content to revive interest");
  if (content.platform !== "tiktok" && content.platform !== "instagram") recommendedActions.push("Cross-post to TikTok/Reels for algorithm boost");
  
  const now = new Date();
  const bestPostTime = new Date(now.getTime() + 2 * 60 * 60 * 1000).toISOString(); // 2 hours from now
  
  return {
    contentId: content.id,
    currentScore,
    predictedPeakScore,
    timeToPeakHours,
    confidence,
    factors,
    recommendedActions,
    bestPostTime,
    optimalPlatforms: ["tiktok", "instagram", "x"].filter(p => p !== content.platform),
    suggestedHashtags: relatedTrends.slice(0, 5).map(t => t.hashtag),
  };
}

function engagementRate(content: ViralContentItem): number {
  const totalEngagement = content.metrics.likes + content.metrics.shares + content.metrics.comments;
  return totalEngagement / Math.max(content.metrics.views, 1);
}

export function useGenZViralityEngine() {
  const [viralContent, setViralContent] = useState<ViralContentItem[]>([]);
  const [viralTrends, setViralTrends] = useState<ViralTrend[]>([]);
  const [predictions, setPredictions] = useState<Map<string, ViralityPrediction>>(new Map());
  const [genZSignals, setGenZSignals] = useState<GenZSignals>({
    slangOfTheDay: [],
    trendingAudio: [],
    trendingDances: [],
    trendingFormats: [],
    culturalMoments: [],
    platformAlgorithm: PLATFORM_ALGORITHM,
  });
  const [loading, setLoading] = useState(true);

  // Fetch viral content from API
  const fetchViralData = useCallback(async () => {
    setLoading(true);
    try {
      // In production, this would call /api/viral-intelligence
      // For now, generate mock data based on real patterns
      const mockContent = generateMockViralContent();
      const mockTrends = generateMockTrends();
      
      setViralContent(mockContent);
      setViralTrends(mockTrends);
      
      // Generate predictions for top content
      const predMap = new Map<string, ViralityPrediction>();
      for (const content of mockContent.slice(0, 10)) {
        predMap.set(content.id, predictVirality(content, mockTrends));
      }
      setPredictions(predMap);
      
      // Update Gen Z signals
      setGenZSignals({
        slangOfTheDay: NIGERIAN_GEN_Z_SLANG.sort(() => Math.random() - 0.5).slice(0, 10) as GenZSignals["slangOfTheDay"],
        trendingAudio: TRENDING_AUDIO.sort(() => Math.random() - 0.5).slice(0, 5) as GenZSignals["trendingAudio"],
        trendingDances: TRENDING_DANCES.sort(() => Math.random() - 0.5).slice(0, 3) as GenZSignals["trendingDances"],
        trendingFormats: TRENDING_FORMATS.sort(() => Math.random() - 0.5).slice(0, 5) as GenZSignals["trendingFormats"],
        culturalMoments: CULTURAL_MOMENTS.filter(m => m.relevance > 70).slice(0, 3) as GenZSignals["culturalMoments"],
        platformAlgorithm: PLATFORM_ALGORITHM,
      });
    } catch (e) {
      console.error("Failed to fetch viral data:", e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchViralData();
    const interval = setInterval(fetchViralData, 300000); // 5 minutes
    return () => clearInterval(interval);
  }, [fetchViralData]);

  // Get top trending content
  const topTrending = useMemo(() => 
    viralContent
      .filter(c => c.isTrending)
      .sort((a, b) => b.metrics.viralityScore - a.metrics.viralityScore)
      .slice(0, 20),
    [viralContent]
  );

  // Get content by type
  const contentByType = useMemo(() => {
    const grouped: Record<string, ViralContentItem[]> = {};
    for (const content of viralContent) {
      if (!grouped[content.type]) grouped[content.type] = [];
      grouped[content.type].push(content);
    }
    return grouped;
  }, [viralContent]);

  // Get local (Nigeria) trends
  const localTrends = useMemo(() => 
    viralTrends.filter(t => t.isLocal).sort((a, b) => b.velocity - a.velocity),
    [viralTrends]
  );

  // Get rising trends
  const risingTrends = useMemo(() => 
    viralTrends.filter(t => t.viralityPhase === "emerging" || t.viralityPhase === "rising")
      .sort((a, b) => b.velocity - a.velocity),
    [viralTrends]
  );

  return {
    viralContent,
    viralTrends,
    predictions,
    genZSignals,
    loading,
    topTrending,
    contentByType,
    localTrends,
    risingTrends,
    refresh: fetchViralData,
    getPrediction: (contentId: string) => predictions.get(contentId),
    calculateScore: calculateViralityScore,
    predict: predictVirality,
  };
}

function generateMockViralContent(): ViralContentItem[] {
  const types: ViralContentItem["type"][] = ["music", "video", "meme", "thread", "challenge", "news", "skit", "dance", "reaction", "prediction"];
  const platforms: ViralContentItem["platform"][] = ["tiktok", "instagram", "x", "youtube", "spotify", "audiomack", "bluesky", "threads"];
  const sentiments: ViralContentItem["sentiment"][] = ["hype", "controversial", "wholesome", "educational", "funny", "inspiring", "shocking"];
  const languages: ViralContentItem["language"][] = ["en", "pidgin", "mixed", "yoruba", "igbo", "hausa"];
  const cities = ["Lagos", "Abuja", "Port Harcourt", "Ibadan", "Kano", "Enugu", "Benin City", "Kaduna"];
  const states = ["Lagos", "FCT", "Rivers", "Oyo", "Kano", "Enugu", "Edo", "Kaduna"];
  
  const content: ViralContentItem[] = [];
  const now = Date.now();
  
  for (let i = 0; i < 50; i++) {
    const type = types[Math.floor(Math.random() * types.length)];
    const platform = platforms[Math.floor(Math.random() * platforms.length)];
    const hoursAgo = Math.random() * 72; // Up to 3 days old
    const views = Math.floor(Math.random() * 500000) + 1000;
    const velocity = views / Math.max(hoursAgo, 0.5);
    const viralityScore = Math.floor(Math.random() * 40) + 60;
    
    content.push({
      id: `viral-${now}-${i}`,
      type,
      title: generateTitle(type),
      description: generateDescription(type),
      creator: {
        handle: `@creator${i}`,
        displayName: `Creator ${i}`,
        verified: Math.random() > 0.7,
        followers: Math.floor(Math.random() * 500000) + 10000,
        platform,
      },
      platform,
      url: `https://${platform}.com/@creator${i}/post/${i}`,
      thumbnail: undefined,
      previewUrl: type === "music" ? `https://cdn.example.com/preview${i}.mp3` : undefined,
      metrics: {
        views,
        likes: Math.floor(views * (0.05 + Math.random() * 0.15)),
        shares: Math.floor(views * (0.01 + Math.random() * 0.05)),
        comments: Math.floor(views * (0.005 + Math.random() * 0.02)),
        velocity,
        viralityScore,
      },
      tags: generateTags(type),
      location: {
        city: cities[Math.floor(Math.random() * cities.length)],
        state: states[Math.floor(Math.random() * states.length)],
        country: "Nigeria",
      },
      language: languages[Math.floor(Math.random() * languages.length)],
      sentiment: sentiments[Math.floor(Math.random() * sentiments.length)],
      publishedAt: new Date(now - hoursAgo * 3600000).toISOString(),
      isTrending: viralityScore > 75,
      trendRank: viralityScore > 75 ? Math.floor(Math.random() * 20) + 1 : undefined,
    });
  }
  
  return content.sort((a, b) => b.metrics.viralityScore - a.metrics.viralityScore);
}

function generateMockTrends(): ViralTrend[] {
  const nigerianTrends = [
    { hashtag: "#TshwalaBamChallenge", label: "Tshwala Bam Dance Challenge", pidginLabel: "Tshwala Bam Dance Wahala", category: "dance" as const, velocity: 15000 },
    { hashtag: "#OgechiRemix", label: "Ogechi Remix by Hycent ft Davido", pidginLabel: "Ogechi Remix Don Land", category: "music" as const, velocity: 12000 },
    { hashtag: "#NoGreeForAnybody", label: "2024 Motto: No Gree For Anybody", pidginLabel: "2024 No Gree For Anybody", category: "culture" as const, velocity: 8000 },
    { hashtag: "#JapaDiaries", label: "Japa Journey Stories", pidginLabel: "Japa Diary", category: "culture" as const, velocity: 6000 },
    { hashtag: "#NaijaTech", label: "Nigerian Tech Ecosystem", pidginLabel: "Naija Tech Gist", category: "tech" as const, velocity: 4000 },
    { hashtag: "#AfrobeatsGlobal", label: "Afrobeats Taking Over", pidginLabel: "Afrobeats Dey Rule World", category: "music" as const, velocity: 7000 },
    { hashtag: "#LagosTraffic", label: "Lagos Traffic Chronicles", pidginLabel: "Lagos Traffic Wahala", category: "culture" as const, velocity: 5000 },
    { hashtag: "#SapaSurvival", label: "Surviving Sapa (Broke)", pidginLabel: "How To Survive Sapa", category: "culture" as const, velocity: 4500 },
    { hashtag: "#NYSCLife", label: "NYSC Camp Experiences", pidginLabel: "NYSC Camp Gist", category: "culture" as const, velocity: 3000 },
    { hashtag: "#NollywoodVibes", label: "Nollywood Movie Moments", pidginLabel: "Nollywood Scenes", category: "culture" as const, velocity: 3500 },
  ];
  
  const now = Date.now();
  const categoryType: ViralTrend["category"] = "music"; // Helper for type assertion
  return nigerianTrends.map((t, i) => ({
    id: `trend-${now}-${i}`,
    hashtag: t.hashtag,
    label: t.label,
    pidginLabel: t.pidginLabel,
    category: t.category as ViralTrend["category"],
    platform: ["tiktok", "instagram", "x"],
    velocity: t.velocity,
    totalPosts: Math.floor(t.velocity * (24 + Math.random() * 72)),
    startTime: new Date(now - (Math.random() * 14 + 1) * 86400000).toISOString(),
    peakTime: new Date(now + (Math.random() * 7 - 3) * 86400000).toISOString(),
    participants: Math.floor(t.velocity * (0.1 + Math.random() * 0.3)),
    topCreators: [
      { handle: `@topcreator${i}1`, followers: Math.floor(Math.random() * 1000000) + 100000, posts: Math.floor(Math.random() * 50) + 10 },
      { handle: `@topcreator${i}2`, followers: Math.floor(Math.random() * 500000) + 50000, posts: Math.floor(Math.random() * 30) + 5 },
    ],
    relatedSongs: (t.category as ViralTrend["category"]) === "music" ? ["Song 1", "Song 2"] : undefined,
    relatedDances: (t.category as ViralTrend["category"]) === "dance" ? ["Dance 1", "Dance 2"] : undefined,
    memeTemplates: (t.category as ViralTrend["category"]) === "meme" ? ["Template 1", "Template 2"] : undefined,
    sentiment: "positive" as const,
    geographicSpread: [
      { city: "Lagos", state: "Lagos", intensity: 0.4 },
      { city: "Abuja", state: "FCT", intensity: 0.2 },
      { city: "Port Harcourt", state: "Rivers", intensity: 0.15 },
      { city: "Ibadan", state: "Oyo", intensity: 0.1 },
      { city: "Kano", state: "Kano", intensity: 0.08 },
      { city: "Enugu", state: "Enugu", intensity: 0.07 },
    ],
    isLocal: true,
    viralityPhase: ["emerging", "rising", "peak", "declining"][Math.floor(Math.random() * 4)] as ViralTrend["viralityPhase"],
    predictedLifespanHours: Math.floor(Math.random() * 168) + 24,
  }));
}

function generateTitle(type: ViralContentItem["type"]): string {
  const titles: Record<string, string[]> = {
    music: ["New Asake Snippet Leaks 🔥", "Burna Boy Unreleased Verse", "Tems Teases New Album", "Rema's Next Hit Preview", "Odumodublvck x Shallipopi Collab"],
    video: ["POV: Lagos Danfo Driver", "My Japa Interview Experience", "NYSC Camp Day 1", "Tech Bro Morning Routine", "How I Beat Lagos Traffic"],
    meme: ["When NEPA Takes Light", "Nigerian Mom vs Gen Z", "Sapa Level 100", "Interview vs Reality", "Owe vs Alert"],
    thread: ["How I Made ₦5M in 6 Months", "The Truth About Japa", "Remote Work Secrets", "Crypto Lessons Learned", "NYSC Survival Guide"],
    challenge: ["Tshwala Bam Challenge", "Water Challenge Attempt", "Asake Legwork Tutorial", "Shallipopi Dance", "Odumodu Flow"],
    news: ["FG Announces New Policy", "Fuel Price Update", "ASUU Strike News", "Naira Gains Against Dollar", "New Minimum Wage"],
    skit: ["Nigerian Landlord Be Like", "When Bae Calls You Broke", "Area Boy Tax Collector", "Church Thanksgiving Testimony", "Market Woman Price"],
    dance: ["New Amapiano Routine", "Afrobeats Choreography", "Street Dance Cypher", "Couple Dance Challenge", "Group Formation"],
    reaction: ["Reacting to Old Nollywood", "Parents React to Slang", "First Time Hearing Asake", "Foreigner Tries Amala", "CEO Reacts to Intern"],
    prediction: ["2024 Afrobeats Predictions", "Next Big Artist", "Tech Trends Nigeria", "Japa Routes 2024", "Crypto Forecast"],
  };
  const arr = titles[type] || titles.music;
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateDescription(type: ViralContentItem["type"]): string {
  const descriptions: Record<string, string[]> = {
    music: ["Just heard this and it's 🔥🔥🔥", "Been waiting for this drop all year", "This snippet alone worth the wait", "Collab we didn't know we needed"],
    video: ["Wait for the ending 😭", "This is so accurate it hurts", "Tag someone who needs to see this", "Lagos life in 30 seconds"],
    meme: ["Me every single morning 😂", "No cap this is 100% facts", "Send to your Nigerian parents", "The accuracy is scary"],
    thread: ["Thread 🧵: Lessons learned", "Retweet for visibility", "Bookmark for later", "Part 2 coming soon"],
    challenge: ["Attempted the challenge 💀", "My knees still hurt", "Tag me in your attempt", "Who did it better?"],
    news: ["Breaking: Major development", "This changes everything", "Stay informed", "Full details in link"],
    skit: ["POV: Every Nigerian household", "The acting 😭😭😭", "Part 2 loading...", "Follow for more content"],
    dance: ["Choreography by @creator", "Song: [Artist - Title]", "DM for collabs", "Workshop coming soon"],
    reaction: ["Their faces 😭", "I can't stop laughing", "This generation is different", "Watch till the end"],
    prediction: ["Hot take: This will happen", "Mark this tweet", "Time will tell", "Disagree? Quote tweet me"],
  };
  const arr = descriptions[type] || descriptions.music;
  return arr[Math.floor(Math.random() * arr.length)];
}

function generateTags(type: ViralContentItem["type"]): string[] {
  const baseTags = ["naija", "nigeria", "afrobeats", "genz", "viral"];
  const typeTags: Record<string, string[]> = {
    music: ["newmusic", "afrobeats", "nigerianmusic", "spotify", "audiomack"],
    video: ["pov", "nigeriacontent", "lagos", "relatable", "skit"],
    meme: ["memes", "nigerianmemes", "funny", "relatable", "sapa"],
    thread: ["thread", "lessons", "advice", "experience", "guide"],
    challenge: ["challenge", "dance", "trending", "attempt", "tutorial"],
    news: ["breaking", "news", "nigeria", "updates", "politics"],
    skit: ["skit", "comedy", "nigeriancomedy", "acting", "pov"],
    dance: ["dance", "choreography", "amapiano", "afrobeats", "tutorial"],
    reaction: ["reaction", "firsttime", "funny", "genz", "parents"],
    prediction: ["prediction", "2024", "forecast", "hottake", "analysis"],
  };
  return [...baseTags, ...(typeTags[type] || [])].slice(0, 8);
}

export { NIGERIAN_GEN_Z_SLANG, TRENDING_AUDIO, TRENDING_DANCES, TRENDING_FORMATS, CULTURAL_MOMENTS, PLATFORM_ALGORITHM };