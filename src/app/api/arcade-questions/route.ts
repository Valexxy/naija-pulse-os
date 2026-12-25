import { NextRequest, NextResponse } from "next/server";
import { callGroq } from "@/lib/agentic-ai";

export const dynamic = "force-dynamic";

export interface DynamicTriviaItem {
  id: string;
  q: string;
  options: string[];
  answerIdx: number;
  fact: string;
  tag: string;
}

export interface DynamicGistItem {
  id: string;
  claim: string;
  isTrue: boolean;
  region: string;
  explain: string;
}

const NIGERIA_TRIVIA_BANK: DynamicTriviaItem[] = [
  {
    id: "tr-onitsha-bridge",
    q: "Which river does the Second Niger Bridge cross between Anambra and Delta?",
    options: ["River Benue", "River Niger", "Ogun River", "Cross River"],
    answerIdx: 1,
    fact: "The Second Niger Bridge spans the River Niger, linking Asaba (Delta) and Onitsha/Obosi (Anambra).",
    tag: "ANAMBRA · INFRASTRUCTURE",
  },
  {
    id: "tr-nnewi-auto",
    q: "Which Nigerian industrial city is famous as the 'Japan of Africa' for auto & spare-parts manufacturing?",
    options: ["Nnewi", "Ilorin", "Jos", "Makurdi"],
    answerIdx: 0,
    fact: "Nnewi in Anambra State hosts Innoson Vehicle Manufacturing and West Africa's largest auto-parts clusters.",
    tag: "SOUTH-EAST · TECH",
  },
  {
    id: "tr-lagos-cable",
    q: "Which subsea internet cable landed in Lagos & Lekki to boost Nigerian fiber speeds?",
    options: ["2Africa & Equiano", "Starlink Fiber", "Trans-Sahara Wire", "Atlantic-1"],
    answerIdx: 0,
    fact: "Google's Equiano and Meta's 2Africa subsea cables land in Lagos, powering high-capacity Nigerian fiber.",
    tag: "LAGOS · CONNECTIVITY",
  },
  {
    id: "tr-abuja-rock",
    q: "Zuma Rock is a famous monolith located just north of Abuja in which state?",
    options: ["Kogi State", "Niger State", "Nasarawa State", "Kaduna State"],
    answerIdx: 1,
    fact: "Zuma Rock stands in Madalla, Niger State, right along the Abuja-Kaduna highway.",
    tag: "FCT · LANDMARK",
  },
  {
    id: "tr-kano-walls",
    q: "What is the historic name of Kano's ancient earthen city walls?",
    options: ["Kofar Mata", "Badala", "Gidan Rumfa", "Dala Hill"],
    answerIdx: 1,
    fact: "Badala (the Ancient Kano City Walls) date back centuries and surrounded the historic emirate.",
    tag: "KANO · HERITAGE",
  },
  {
    id: "tr-ph-gas",
    q: "Bonny Island in Rivers State is home to which major Nigerian energy facility?",
    options: ["NLNG Liquefied Natural Gas", "Kainji Hydro Dam", "Shiroro Turbine", "Egbin Coal Plant"],
    answerIdx: 0,
    fact: "Nigeria LNG (NLNG) on Bonny Island is one of Africa's largest LNG export complexes.",
    tag: "RIVERS · ENERGY",
  },
  {
    id: "tr-enugu-coal",
    q: "Why is Enugu famously nicknamed the 'Coal City'?",
    options: ["Coal was discovered at Udi Ridge in 1909", "It produces solar coal", "It has black beaches", "It was named after a volcano"],
    answerIdx: 0,
    fact: "Sub-bituminous coal was discovered at Udi Ridge near Enugu in 1909, sparking railway growth to Port Harcourt.",
    tag: "ENUGU · HISTORY",
  },
  {
    id: "tr-ibadan-first",
    q: "Which Nigerian city hosted Africa's first television station (WNTV) in 1959?",
    options: ["Lagos", "Ibadan", "Enugu", "Kaduna"],
    answerIdx: 1,
    fact: "Western Nigeria Television (WNTV) launched in Ibadan on October 31, 1959 — the first TV station in Africa.",
    tag: "OYO · MEDIA",
  },
  {
    id: "tr-ogbaru-river",
    q: "Ogbaru LGA (Atani) in Anambra is known primarily for what geographic feature?",
    options: ["Desert dunes", "Fertile River Niger floodplain & riverine farming", "Volcanic craters", "Alpine peaks"],
    answerIdx: 1,
    fact: "Ogbaru sits along the River Niger floodplain, famous for yam, rice, fish, and river-port logistics.",
    tag: "OGBARU · GEOGRAPHY",
  },
  {
    id: "tr-afrobeats-grammy",
    q: "Which Nigerian artist won the inaugural Grammy Award for Best African Music Performance in 2024?",
    options: ["Tyla", "Burna Boy", "Wizkid", "Rema"],
    answerIdx: 0,
    fact: "South Africa's Tyla won the 2024 inaugural category, while Burna Boy, Wizkid, Tems & Rema have all earned Grammy wins/nominations.",
    tag: "CULTURE · MUSIC",
  },
  {
    id: "tr-aba-leather",
    q: "Which market in Aba, Abia State is renowned across West Africa for handmade shoes and leather?",
    options: ["Ariaria International Market", "Balogun Market", "Wuse Market", "Sabon Gari Market"],
    answerIdx: 0,
    fact: "Ariaria International Market in Aba is a continental hub for indigenous footwear, garments, and leathercraft.",
    tag: "ABIA · COMMERCE",
  },
  {
    id: "tr-kainji-dam",
    q: "Nigeria's Kainji Hydroelectric Dam is built across which river?",
    options: ["River Ogun", "River Niger", "River Osun", "Imo River"],
    answerIdx: 1,
    fact: "Kainji Dam in Niger State impounds the River Niger to generate hydroelectricity and regulate downstream flow.",
    tag: "POWER · GRID",
  },
];

const NIGERIA_GIST_BANK: DynamicGistItem[] = [
  {
    id: "gs-1",
    claim: "Atani is the headquarters of Ogbaru Local Government Area in Anambra State.",
    isTrue: true,
    region: "ANAMBRA",
    explain: "Verified! Atani sits on the eastern bank of the River Niger as Ogbaru LGA's administrative HQ.",
  },
  {
    id: "gs-2",
    claim: "Third Mainland Bridge in Lagos is over 50 kilometers long.",
    isTrue: false,
    region: "LAGOS",
    explain: "Cap! Third Mainland Bridge is about 11.8 km long, not 50 km.",
  },
  {
    id: "gs-3",
    claim: "Dialing 112 works as Nigeria's toll-free emergency number even without airtime.",
    isTrue: true,
    region: "NIGERIA",
    explain: "True! NCC's 112 national emergency toll-free number works across Nigerian mobile networks.",
  },
  {
    id: "gs-4",
    claim: "Innoson Vehicle Manufacturing (IVM) assembly plant is located in Nnewi, Anambra.",
    isTrue: true,
    region: "ANAMBRA",
    explain: "Legit! IVM manufactures buses, SUVs, and trucks right in Nnewi.",
  },
  {
    id: "gs-5",
    claim: "CBN banned all Nigerian commercial banks from operating mobile apps in 2026.",
    isTrue: false,
    region: "FINANCE",
    explain: "Fake WhatsApp gist! Nigerian banks actively run mobile apps & NIP instant transfers.",
  },
  {
    id: "gs-6",
    claim: "Aba's Ariaria Market supplies locally crafted shoes across West and Central Africa.",
    isTrue: true,
    region: "ABIA",
    explain: "Verified! 'Aba-made' footwear from Ariaria is exported across ECOWAS.",
  },
  {
    id: "gs-7",
    claim: "Nigeria shares a direct land border with Ghana.",
    isTrue: false,
    region: "WEST AFRICA",
    explain: "Cap! Benin and Togo sit between Nigeria and Ghana along the coast.",
  },
  {
    id: "gs-8",
    claim: "Lagos Blue Line Rail runs electric passenger trains from Marina to Mile 2.",
    isTrue: true,
    region: "LAGOS",
    explain: "Verified! LAMATA's Blue Line connects Marina and Mile 2.",
  },
  {
    id: "gs-9",
    claim: "Oguta Lake is located in Imo State, not far from the Anambra/Delta border.",
    isTrue: true,
    region: "IMO",
    explain: "True! Oguta Lake is Imo State's largest natural lake.",
  },
  {
    id: "gs-10",
    claim: "Nigeria's national grid runs at 110V 60Hz like the United States.",
    isTrue: false,
    region: "POWER",
    explain: "Cap! Nigeria uses 230V / 50Hz mains power.",
  },
  {
    id: "gs-11",
    claim: "Port Harcourt's Bonny Island is a major hub for Nigeria's LNG exports.",
    isTrue: true,
    region: "RIVERS",
    explain: "Verified! NLNG operates its liquefaction trains on Bonny Island.",
  },
  {
    id: "gs-12",
    claim: "Abuja's Aso Rock is a 400-meter monolith on the edge of the city.",
    isTrue: true,
    region: "FCT",
    explain: "True! Aso Rock is a massive 400m granitic outcrop overlooking Abuja.",
  },
];

async function fetchNearbyWikiPlaces(lat: number, lng: number): Promise<string[]> {
  try {
    const url = `https://en.wikipedia.org/w/api.php?action=query&list=geosearch&gscoord=${lat}|${lng}&gsradius=10000&gslimit=8&format=json&origin=*`;
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 3500);
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    clearTimeout(t);
    if (!res.ok) return [];
    const data = (await res.json()) as { query?: { geosearch?: Array<{ title?: string }> } };
    return (data.query?.geosearch ?? []).map((g) => String(g.title ?? "")).filter(Boolean);
  } catch {
    return [];
  }
}

export async function GET(req: NextRequest) {
  const sp = req.nextUrl.searchParams;
  const lat = parseFloat(sp.get("lat") || "6.1241");
  const lng = parseFloat(sp.get("lng") || "6.7748");
  const town = (sp.get("town") || "Onitsha").trim();
  const state = (sp.get("state") || "Anambra").trim();
  const excludeRaw = sp.get("excludeIds") || "";
  const excludeSet = new Set(
    excludeRaw
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
  );

  const wikiPlaces = await fetchNearbyWikiPlaces(lat, lng);
  const seed = `${town}-${state}-${lat.toFixed(2)}-${lng.toFixed(2)}-${Date.now()}`;

  // Try live Groq AI generation for hyper-local coordinate-based Trivia + Gist Hunter questions
  let aiTrivia: DynamicTriviaItem[] = [];
  let aiGist: DynamicGistItem[] = [];

  try {
    const prompt = `You are Naija Pulse OS Game Master for Nigerian Gen-Z.
Coordinates: (${lat.toFixed(4)}, ${lng.toFixed(4)}) in ${town}, ${state}, Nigeria.
Nearby Wikipedia landmarks: ${wikiPlaces.length > 0 ? wikiPlaces.join(", ") : `${town}, ${state}`}.
Already seen IDs to avoid repeating themes: ${Array.from(excludeSet).slice(-12).join(", ") || "none"}.

Generate 3 fresh, fun, accurate multiple-choice trivia questions AND 3 fresh True/Cap (true/false) "Gist Hunter" street/culture/geography claims specifically tied to ${town}, ${state}, nearby landmarks, or Nigerian Gen-Z tech/music/finance.
Return ONLY valid JSON:
{
  "trivia": [
    { "q": "...", "options": ["A", "B", "C", "D"], "answerIdx": 0, "fact": "1-sentence explanation", "tag": "${state.toUpperCase()} · LOCAL" }
  ],
  "gist": [
    { "claim": "...", "isTrue": true, "region": "${state.toUpperCase()}", "explain": "1-sentence fun Nigerian explanation" }
  ]
}`;

    const raw = await callGroq(prompt, "Return strictly valid JSON only.", {
      model: "llama-3.1-8b-instant",
      temperature: 0.75,
      maxTokens: 900,
    });

    if (raw) {
      const cleaned = raw.replace(/```json|```/g, "").trim();
      const parsed = JSON.parse(cleaned) as {
        trivia?: Array<{ q?: string; options?: string[]; answerIdx?: number; fact?: string; tag?: string }>;
        gist?: Array<{ claim?: string; isTrue?: boolean; region?: string; explain?: string }>;
      };

      if (Array.isArray(parsed.trivia)) {
        aiTrivia = parsed.trivia
          .filter((t) => t.q && Array.isArray(t.options) && t.options.length === 4 && typeof t.answerIdx === "number")
          .map((t, i) => ({
            id: `ai-tr-${lat.toFixed(2)}-${lng.toFixed(2)}-${Date.now()}-${i}`,
            q: String(t.q),
            options: t.options!.map(String),
            answerIdx: Math.min(3, Math.max(0, Number(t.answerIdx))),
            fact: String(t.fact || `Verified for ${town}, ${state}.`),
            tag: String(t.tag || `${state.toUpperCase()} · AI LIVE`),
          }));
      }

      if (Array.isArray(parsed.gist)) {
        aiGist = parsed.gist
          .filter((g) => g.claim && typeof g.isTrue === "boolean")
          .map((g, i) => ({
            id: `ai-gs-${lat.toFixed(2)}-${lng.toFixed(2)}-${Date.now()}-${i}`,
            claim: String(g.claim),
            isTrue: Boolean(g.isTrue),
            region: String(g.region || state.toUpperCase()),
            explain: String(g.explain || `Verified street pulse for ${town}.`),
          }));
      }
    }
  } catch {
    // Fall back cleanly to coordinate-filtered + un-seen curated bank
  }

  // Filter out previously seen IDs from curated bank and prioritize regional matches
  const regionRegex = new RegExp(`${town}|${state}`, "i");
  const unseenTrivia = NIGERIA_TRIVIA_BANK.filter((t) => !excludeSet.has(t.id));
  const triviaPool = unseenTrivia.length > 0 ? unseenTrivia : NIGERIA_TRIVIA_BANK;
  const sortedTrivia = [...triviaPool].sort((a, b) => {
    const aLocal = regionRegex.test(a.q + a.tag) ? -1 : 0;
    const bLocal = regionRegex.test(b.q + b.tag) ? -1 : 0;
    return aLocal - bLocal || Math.random() - 0.5;
  });

  const unseenGist = NIGERIA_GIST_BANK.filter((g) => !excludeSet.has(g.id));
  const gistPool = unseenGist.length > 0 ? unseenGist : NIGERIA_GIST_BANK;
  const sortedGist = [...gistPool].sort((a, b) => {
    const aLocal = regionRegex.test(a.claim + a.region) ? -1 : 0;
    const bLocal = regionRegex.test(b.claim + b.region) ? -1 : 0;
    return aLocal - bLocal || Math.random() - 0.5;
  });

  // Also build a coordinate-personalized wiki question if Wikipedia geosearch found a landmark
  const wikiTrivia: DynamicTriviaItem[] =
    wikiPlaces.length > 0 && !excludeSet.has(`wiki-${wikiPlaces[0]}`)
      ? [
          {
            id: `wiki-${wikiPlaces[0]}`,
            q: `Which notable landmark or place is located within 10 km of your current coordinates (${lat.toFixed(3)}, ${lng.toFixed(3)})?`,
            options: [
              wikiPlaces[0],
              "Olumo Rock, Abeokuta",
              "Yankari Game Reserve, Bauchi",
              "Obudu Mountain Resort",
            ].sort(() => Math.random() - 0.5),
            answerIdx: -1, // computed below
            fact: `${wikiPlaces[0]} is geo-tagged near your current position in ${town}, ${state}.`,
            tag: `GPS · ${town.toUpperCase()}`,
          },
        ].map((item) => ({
          ...item,
          answerIdx: item.options.indexOf(wikiPlaces[0]),
        }))
      : [];

  return NextResponse.json({
    ok: true,
    seed,
    location: { town, state, lat, lng, wikiPlaces: wikiPlaces.slice(0, 4) },
    trivia: [...aiTrivia, ...wikiTrivia, ...sortedTrivia].slice(0, 8),
    gist: [...aiGist, ...sortedGist].slice(0, 8),
  });
}
