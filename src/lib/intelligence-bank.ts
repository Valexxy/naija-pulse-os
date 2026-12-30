export type AlertTopicKey = "news" | "sports" | "weather" | "market" | "civic" | "faith";

export interface LastInteractionItem {
  kind: "AI_ASK" | "SECTION" | "MEDIA" | "JOB" | "TRUTH";
  label: string;
  selector: string;
  at: number;
}

export interface IntelligenceBankState {
  lastDeck: string;
  lastTopic: string;
  lastTown: string;
  lastState: string;
  lastVisitAt: number;
  visitCount: number;
  interestCounts: Record<string, number>;
  alertTopics: Record<AlertTopicKey, boolean>;
  lastInteractions: LastInteractionItem[];
}

const BANK_KEY = "np_intelligence_bank_v1";

const DEFAULT_BANK: IntelligenceBankState = {
  lastDeck: "ALL",
  lastTopic: "",
  lastTown: "",
  lastState: "",
  lastVisitAt: 0,
  visitCount: 0,
  interestCounts: {},
  alertTopics: {
    news: true,
    sports: true,
    weather: true,
    market: true,
    civic: true,
    faith: true,
  },
  lastInteractions: [],
};

export function loadIntelligenceBank(): IntelligenceBankState {
  if (typeof window === "undefined") return DEFAULT_BANK;
  try {
    const raw = localStorage.getItem(BANK_KEY);
    if (!raw) return DEFAULT_BANK;
    const parsed = JSON.parse(raw) as Partial<IntelligenceBankState>;
    return {
      ...DEFAULT_BANK,
      ...parsed,
      alertTopics: { ...DEFAULT_BANK.alertTopics, ...(parsed.alertTopics ?? {}) },
      interestCounts: { ...(parsed.interestCounts ?? {}) },
    };
  } catch {
    return DEFAULT_BANK;
  }
}

export function saveIntelligenceBank(next: IntelligenceBankState) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(BANK_KEY, JSON.stringify(next));
  } catch {}
}

export function recordBankActivity(update: {
  deck?: string;
  topic?: string;
  town?: string;
  state?: string;
}) {
  const cur = loadIntelligenceBank();
  const nextCounts = { ...cur.interestCounts };
  if (update.deck && update.deck !== "ALL") {
    nextCounts[update.deck] = (nextCounts[update.deck] || 0) + 1;
  }
  const next: IntelligenceBankState = {
    ...cur,
    lastDeck: update.deck || cur.lastDeck,
    lastTopic: update.topic || cur.lastTopic,
    lastTown: update.town || cur.lastTown,
    lastState: update.state || cur.lastState,
    lastVisitAt: Date.now(),
    visitCount: cur.visitCount + 1,
    interestCounts: nextCounts,
  };
  saveIntelligenceBank(next);
  return next;
}

export function recordInteraction(item: Omit<LastInteractionItem, "at">): IntelligenceBankState {
  const cur = loadIntelligenceBank();
  const deduped = (cur.lastInteractions ?? []).filter(
    (x) => !(x.kind === item.kind && x.label === item.label)
  );
  const next: IntelligenceBankState = {
    ...cur,
    lastTopic: item.label,
    lastVisitAt: Date.now(),
    lastInteractions: [{ ...item, at: Date.now() }, ...deduped].slice(0, 5),
  };
  saveIntelligenceBank(next);
  return next;
}

export function toggleAlertTopic(topic: AlertTopicKey): IntelligenceBankState {
  const cur = loadIntelligenceBank();
  const next: IntelligenceBankState = {
    ...cur,
    alertTopics: {
      ...cur.alertTopics,
      [topic]: !cur.alertTopics[topic],
    },
  };
  saveIntelligenceBank(next);
  return next;
}

const DECK_LABELS: Record<string, { name: string; selector: string }> = {
  PA: { name: "AI Digital Twin & Planner", selector: "#sec-pa" },
  NEWS: { name: "News Watch Radar", selector: "#sec-news" },
  MARKET: { name: "Money, Market & Jobs", selector: "#sec-market" },
  MEDIA: { name: "Music, Live TV & Sports", selector: "#sec-media" },
  LOCAL: { name: "Local Area & State Showcase", selector: "#sec-local" },
  SOS: { name: "SOS & Emergency Hub", selector: "#sec-sos" },
};

const TAILORED_MOTIVATIONS: Record<string, string[]> = {
  MARKET: [
    "Consistency beats intensity — one smart price check and one bold client message today moves your hustle forward.",
    "Small margins compound into big empires. Keep your numbers sharp and your word solid today.",
  ],
  NEWS: [
    "Informed minds lead communities. Read deeply, verify facts, and turn today's insight into action.",
    "Awareness is your edge — use today's local updates to stay two steps ahead.",
  ],
  MEDIA: [
    "Protect your energy and celebrate your culture — great rhythm fuels great work.",
    "Every big dream started as a spark of inspiration. Keep creating and vibing with purpose.",
  ],
  PA: [
    "Clarity creates speed. Knock out your top task on the Day Planner first and the rest of the day flows.",
    "Your future self is built by what you finish today — one focused block at a time.",
  ],
  LOCAL: [
    "Stronger neighborhoods start with people who care about their street. Your voice counts today.",
    "Know your roots, verify your surroundings, and lift someone in your community today.",
  ],
};

export function getTailoredWelcomeAndMotivation(bank: IntelligenceBankState) {
  const topEntry = Object.entries(bank.interestCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "PA";
  const pool = TAILORED_MOTIVATIONS[topEntry] || TAILORED_MOTIVATIONS.PA;
  const dayIdx = Math.floor((Date.now() + 3_600_000) / 86_400_000);
  const motivation = pool[dayIdx % pool.length];

  const resumeMeta = DECK_LABELS[bank.lastDeck] || null;
  const lastInteraction = bank.lastInteractions?.[0] ?? null;
  const hasHistory =
    bank.visitCount > 1 || Boolean(lastInteraction) || Boolean(bank.lastTopic);

  const directSections = [
    { key: "PA", label: "AI Twin & Planner", selector: "#sec-pa", icon: "🧠" },
    { key: "LOCAL", label: "Local & Weather", selector: "#sec-local", icon: "📍" },
    { key: "MARKET", label: "Markets & Jobs", selector: "#sec-market", icon: "🌾" },
    { key: "NEWS", label: "News Radar", selector: "#sec-news", icon: "📰" },
    { key: "MEDIA", label: "Music & Live TV", selector: "#sec-media", icon: "🎵" },
    { key: "SOS", label: "SOS 112/122", selector: "#sec-sos", icon: "🚨" },
  ];

  return {
    topInterest: topEntry,
    motivation,
    hasHistory,
    lastInteraction,
    recentInteractions: (bank.lastInteractions ?? []).slice(0, 3),
    resumeLabel: lastInteraction?.label || bank.lastTopic || resumeMeta?.name || "Local Area",
    resumeSelector: lastInteraction?.selector || resumeMeta?.selector || "#sec-local",
    directSections,
  };
}
