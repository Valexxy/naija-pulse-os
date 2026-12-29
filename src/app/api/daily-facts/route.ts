import { NextRequest, NextResponse } from "next/server";

interface DailyFact {
  id: string;
  title: string;
  description: string;
  location: string;
  state: string;
  category: "history" | "geography" | "culture" | "achievement";
  imageUrl: string;
  lastUpdated: string;
}

const MOCK_DAILY_FACTS: DailyFact[] = [
  {
    id: "f-1",
    title: "Lagos State Creation Day",
    description: "Lagos State was created on May 27, 1967, alongside other states during the state creation exercise of the Nigerian government under General Yakubu Gowon",
    location: "Lagos Island",
    state: "Lagos",
    category: "history",
    imageUrl: "/images/lagos-history.jpg",
    lastUpdated: new Date().toISOString(),
  },
  {
    id: "f-2",
    title: "Longest Bridge in West Africa",
    description: "The Third Mainland Bridge in Lagos is the longest bridge in Nigeria and one of the longest in West Africa, connecting Lagos Island to the mainland",
    location: "Lagos",
    state: "Lagos",
    category: "geography",
    imageUrl: "/images/third-mainland-bridge.jpg",
    lastUpdated: new Date().toISOString(),
  },
  {
    id: "f-3",
    title: "Oldest Market in Nigeria",
    description: "Ariaria International Market in Aba, Abia State, is one of the largest markets in West Africa, known for shoe and leather goods production",
    location: "Aba, Abia State",
    state: "Abia",
    category: "history",
    imageUrl: "/images/aria-market.jpg",
    lastUpdated: new Date().toISOString(),
  },
  {
    id: "f-4",
    title: "Nigerian Independence",
    description: "Nigeria gained independence from British colonial rule on October 1, 1960, becoming the first African country to gain independence in the 20th century",
    location: "Abuja",
    state: "FCT",
    category: "history",
    imageUrl: "/images/independence.jpg",
    lastUpdated: new Date().toISOString(),
  },
  {
    id: "f-5",
    title: "Afrobeat Legend",
    description: "Fela Anikulapo Kuti pioneered the Afrobeat music genre in the 1960s, using music as a tool for political activism and social commentary",
    location: "Lagos",
    state: "Lagos",
    category: "culture",
    imageUrl: "/images/fela.jpg",
    lastUpdated: new Date().toISOString(),
  },
  {
    id: "f-6",
    title: "Richest African",
    description: "Aliko Dangote, a Nigerian business magnate, is consistently ranked as Africa's richest person, known for the Dangote Group industries including cement, sugar, and salt",
    location: "Kano, Kano State",
    state: "Kano",
    category: "achievement",
    imageUrl: "/images/dangote.jpg",
    lastUpdated: new Date().toISOString(),
  },
];

// Town-specific facts for hyper-local content
const townFacts: Record<string, DailyFact[]> = {
  Onitsha: [
    {
      id: "town-1",
      title: "Onitsha Main Market - Largest in West Africa",
      description: "Onitsha Main Market is the largest market in West Africa by volume of commerce, serving as a major trading hub for Nigeria and neighboring countries. Located along the banks of the River Niger.",
      location: "Onitsha, Anambra State",
      state: "Anambra",
      category: "geography",
      imageUrl: "/images/onitsha-market.jpg",
      lastUpdated: new Date().toISOString(),
    },
    {
      id: "town-2",
      title: "River Niger Bridge",
      description: "The River Niger Bridge connecting Onitsha to Asaba is one of the most important river crossings in Nigeria, built in 1965. It spans the River Niger and is a lifeline for trade between the eastern and western regions.",
      location: "Onitsha River Niger",
      state: "Anambra",
      category: "history",
      imageUrl: "/images/river-niger-bridge.jpg",
      lastUpdated: new Date().toISOString(),
    },
  ],
  Lagos: [
    {
      id: "town-3",
      title: "Third Mainland Bridge",
      description: "The Third Mainland Bridge is the longest bridge in Nigeria, connecting Lagos Island to the mainland. It spans approximately 11.8 km and is a critical transportation artery for Lagos State.",
      location: "Lagos Island to Mainland",
      state: "Lagos",
      category: "geography",
      imageUrl: "/images/third-mainland-bridge.jpg",
      lastUpdated: new Date().toISOString(),
    },
    {
      id: "town-4",
      title: "Lekki Toll Gate History",
      description: "Lekki Toll Gate was established in 1991 as part of the Lekki Free Trade Zone. It has become a significant landmark in Lagos, known for both its economic purpose and its role in recent political protests.",
      location: "Lekki, Lagos",
      state: "Lagos",
      category: "history",
      imageUrl: "/images/lekki-toll-gate.jpg",
      lastUpdated: new Date().toISOString(),
    },
  ],
  Kano: [
    {
      id: "town-5",
      title: "Kano City Walls",
      description: "The historic Kano City Walls were built between 11th and 16th centuries to protect the ancient city. They surrounded a metropolis that was once one of the largest cities in the world and served as a major hub on the trans-Saharan trade route.",
      location: "Kano Ancient City",
      state: "Kano",
      category: "history",
      imageUrl: "/images/kano-walls.jpg",
      lastUpdated: new Date().toISOString(),
    },
    {
      id: "town-6",
      title: "Kano Dye pits",
      description: "Traditional dye pits in Kano have been operating for over 700 years, producing the famous indigo blue textiles. The dye pits are a living heritage, where artisans use ancient techniques passed down through generations.",
      location: "Kano Dye Pits",
      state: "Kano",
      category: "culture",
      imageUrl: "/images/kano-dye-pits.jpg",
      lastUpdated: new Date().toISOString(),
    },
  ],
  Aba: [
    {
      id: "town-7",
      title: "Aba Shoe Manufacturing",
      description: "Aba is known as the 'Aba Shoe and Slipper City' of Nigeria, producing over 70% of the country's footwear. The city's manufacturing industry employs thousands of artisans and is a major economic driver for Abia State.",
      location: "Aba, Abia State",
      state: "Abia",
      category: "achievement",
      imageUrl: "/images/aba-shoes.jpg",
      lastUpdated: new Date().toISOString(),
    },
  ],
  Abuja: [
    {
      id: "town-8",
      title: "Abuja City Centre",
      description: "Abuja, Nigeria's federal capital, was purpose-built and officially declared the capital on December 12, 1991. The city was designed with a master plan that incorporates natural topography and features Aso Rock, a prominent landmark visible throughout the city.",
      location: "Abuja City Centre",
      state: "FCT",
      category: "history",
      imageUrl: "/images/abuja-city-centre.jpg",
      lastUpdated: new Date().toISOString(),
    },
  ],
};

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") || "all";
  const state = searchParams.get("state") || "all";
  const town = searchParams.get("town") || "";
  const timeOfDay = searchParams.get("time") || "";
  const season = searchParams.get("season") || "";

  let filtered = [...MOCK_DAILY_FACTS];

  // Case-insensitive lookup for hyper-local town facts
  if (town) {
    const townLower = town.toLowerCase();
    const townEntry = Object.entries(townFacts).find(
      ([k]) => k.toLowerCase() === townLower
    );
    if (townEntry) {
      filtered = townEntry[1];
    }
  }

  if (state !== "all") {
    const stateMatches = filtered.filter(
      (f) => f.state.toLowerCase() === state.toLowerCase()
    );
    if (stateMatches.length > 0) {
      filtered = stateMatches;
    } else {
      // Fetch live daily State Gist & History from Wikipedia for any Nigerian state
      try {
        const wikiRes = await fetch(
          `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(`${state} State Nigeria culture history`)}&srlimit=6&format=json`,
          { signal: AbortSignal.timeout(3500), next: { revalidate: 3600 } }
        );
        if (wikiRes.ok) {
          const wj = (await wikiRes.json()) as {
            query?: { search?: Array<{ pageid: number; title: string; snippet?: string }> };
          };
          const wikiFacts: DailyFact[] = (wj.query?.search ?? []).map((w, idx) => ({
            id: `wiki-state-${w.pageid}-${idx}`,
            title: w.title,
            description: (w.snippet || `${w.title} in ${state} State, Nigeria.`).replace(/<[^>]+>/g, "").trim(),
            location: town || `${state} State`,
            state,
            category: "history",
            imageUrl: "",
            lastUpdated: new Date().toISOString(),
          }));
          if (wikiFacts.length > 0) filtered = wikiFacts;
        }
      } catch {}
    }
  }

  if (category !== "all") {
    const catMatches = filtered.filter((f) => f.category === category);
    if (catMatches.length > 0) filtered = catMatches;
  }

  if (filtered.length === 0) {
    filtered = [...MOCK_DAILY_FACTS];
  }

  // Deterministic daily rotation so State Gist & Facts change every 24h
  const daySeed = Math.floor(Date.now() / 86_400_000);
  const dailyFact = {
    ...filtered[daySeed % filtered.length],
    lastUpdated: new Date().toISOString(),
  };

  return NextResponse.json({
    facts: [dailyFact],
    total: filtered.length,
    daySeed,
    category,
    state,
    town,
    timeOfDay,
    season,
  });
}