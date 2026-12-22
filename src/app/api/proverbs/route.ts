import { NextRequest, NextResponse } from "next/server";

interface Proverb {
  id: string;
  language: "pidgin" | "igbo" | "yoruba" | "hausa" | "english";
  text: string;
  translation: string;
  originator: string; // proverbial source, community, or figure
  category: "wisdom" | "warning" | "humor" | "cultural";
  lastRefreshed: string;
}

const MOCK_PROVERBS: Proverb[] = [
  {
    id: "p-1",
    language: "pidgin",
    text: "Naija no be wire wey you cut, naija na wire wey you use tie wey you no go cut",
    translation: "Nothing in Nigeria is straightforward; things are often twisted or complex",
    originator: "Nigerian Proverb",
    category: "wisdom",
    lastRefreshed: new Date().toISOString(),
  },
  {
    id: "p-2",
    language: "igbo",
    text: "Onye mariri laa, ihe mere si ali",
    translation: "One who does not plan will not succeed",
    originator: "Igbo Proverb",
    category: "wisdom",
    lastRefreshed: new Date().toISOString(),
  },
  {
    id: "p-3",
    language: "yoruba",
    text: "Oro iwa ni aaye lon",
    translation: "Good character is the currency of the world",
    originator: "Yoruba Proverb",
    category: "wisdom",
    lastRefreshed: new Date().toISOString(),
  },
  {
    id: "p-4",
    language: "hausa",
    text: "Rahi ba da ragi, har yace ya fi",
    translation: "One who plans will not lack",
    originator: "Hausa Proverb",
    category: "wisdom",
    lastRefreshed: new Date().toISOString(),
  },
  {
    id: "p-5",
    language: "english",
    text: "What goes around comes around",
    translation: "Your actions will eventually come back to you",
    originator: "Universal Wisdom",
    category: "warning",
    lastRefreshed: new Date().toISOString(),
  },
  {
    id: "p-6",
    language: "pidgin",
    text: "Wetin night no fit see, morning go definitely see",
    translation: "What night cannot see, morning will definitely reveal",
    originator: "Nigerian Proverb",
    category: "humor",
    lastRefreshed: new Date().toISOString(),
  },
  {
    id: "p-7",
    language: "yoruba",
    text: "Oluwa lo ba gba mo, emi lo ba gba Iya mi",
    translation: "God picked me, mother picked me too",
    originator: "Yoruba Proverb",
    category: "wisdom",
    lastRefreshed: new Date().toISOString(),
  },
];

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const language = searchParams.get("language") || "all";
  const category = searchParams.get("category") || "all";
  const town = searchParams.get("town") || "";
  const timeOfDay = searchParams.get("time") || ""; // morning/afternoon/evening/night
  const season = searchParams.get("season") || ""; // harmattan/rainy/hot

  let filtered = [...MOCK_PROVERBS];

  // Filter by town/location for hyper-local proverbs
  if (town) {
    const townLower = town.toLowerCase();
    const townProverbs: Record<string, Proverb[]> = {
      Onitsha: [
        {
          id: "loc-1",
          language: "igbo",
          text: "Ihe weeche ebe aja, ihe mere riri na-akpaka",
          translation: "What the monkey doesn't see, it won't mock",
          originator: "Onitsha Proverb",
          category: "wisdom",
          lastRefreshed: new Date().toISOString(),
        },
      ],
      Lagos: [
        {
          id: "loc-2",
          language: "yoruba",
          text: "Omi omo ilera l'oba lowo",
          translation: "Clear water carries wealth",
          originator: "Lagos Proverb",
          category: "wisdom",
          lastRefreshed: new Date().toISOString(),
        },
      ],
      Kano: [
        {
          id: "loc-3",
          language: "hausa",
          text: "Shekaru ba da yawa, dawo ba yau",
          translation: "Wealth and poverty are two sides of the same coin",
          originator: "Kano Proverb",
          category: "wisdom",
          lastRefreshed: new Date().toISOString(),
        },
      ],
      Aba: [
        {
          id: "loc-4",
          language: "igbo",
          text: "Ogechi di ka chi ya",
          translation: "God determines one's fate",
          originator: "Aba Proverb",
          category: "wisdom",
          lastRefreshed: new Date().toISOString(),
        },
      ],
      Abuja: [
        {
          id: "loc-5",
          language: "english",
          text: "In the center of the nation",
          translation: "Federal capital position brings unique wisdom",
          originator: "Abuja Proverb",
          category: "cultural",
          lastRefreshed: new Date().toISOString(),
        },
      ],
    };

    if (townProverbs[townLower]) {
      filtered = townProverbs[townLower];
    } else {
      filtered = filtered.filter((p) => {
        const locationTerms = ["river", "market", "land", "sea", "hill"];
        return locationTerms.some((term) => p.text.toLowerCase().includes(term));
      });
    }
  }

  // Time-of-day filtering (optional flavor text)
  if (timeOfDay) {
    const timeLabels: Record<string, string> = {
      morning: "early",
      afternoon: "mid",
      evening: "late",
      night: "dark",
    };
    // Could add time-specific proverbs here in future
  }

  // Seasonal filtering (optional content adaptation)
  if (season) {
    const seasonLabels: Record<string, string> = {
      harmattan: "dry",
      rainy: "wet",
      hot: "warm",
    };
    // Could add season-specific content here in future
  }

  if (language !== "all") {
    filtered = filtered.filter((p) => p.language === language);
  }

  if (category !== "all") {
    filtered = filtered.filter((p) => p.category === category);
  }

  if (filtered.length === 0) {
    return NextResponse.json(
      { proverbs: [], total: 0 },
      { status: 200 }
    );
  }

  const shuffled = filtered.sort(() => 0.5 - Math.random());
  const randomProverb = shuffled[0];

  return NextResponse.json({
    proverbs: [randomProverb],
    total: filtered.length,
    language,
    category,
    town,
    timeOfDay,
    season,
  });
}