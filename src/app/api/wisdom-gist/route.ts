import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const state = (searchParams.get("state") || "Nigeria").replace(/\s+state$/i, "").trim();
  const town = searchParams.get("town") || state;
  const slot = searchParams.get("slot") || String(Math.floor(Date.now() / (1000 * 60 * 60 * 4)));

  const now = new Date();
  const sLower = state.toLowerCase();
  const localLang = /lagos|ogun|oyo|osun|ondo|ekiti/.test(sLower)
    ? "yoruba"
    : /anambra|enugu|imo|abia|ebonyi/.test(sLower)
      ? "igbo"
      : /kano|kaduna|katsina|sokoto|bauchi|borno/.test(sLower)
        ? "hausa"
        : "pidgin";

  const slotIdx = Math.abs(parseInt(slot, 10) || 0);

  const localPacks: Record<
    string,
    {
      proverb: { text: string; english: string; pidgin: string };
      wiseWords: { text: string; english: string; pidgin: string };
      quoteOfDay: { text: string; english: string; pidgin: string };
    }
  > = {
    igbo: {
      proverb: {
        text: `Onye nọ na ${town} anaghị ehi ụra mgbe ahịa na-ekpo ọkụ — ego dị n'aka ndị ma ihe!`,
        english: `In ${town}, nobody sleeps when the market is hot — smart moves pay the bills.`,
        pidgin: `Person wey dey ${town} no dey dull when market hot — sharp guys dey cash out!`,
      },
      wiseWords: {
        text: `Uche bụ akpa, onye ọ bụla na-ebu nke ya; jiri nke gị rụọ ọrụ na ${state}.`,
        english: `Wisdom is a personal bag everyone carries; put yours to work in ${state}.`,
        pidgin: `Sense na personal bag — use your own well for ${state} hustle!`,
      },
      quoteOfDay: {
        text: `Ọ bụghị ụzọ dị mkpụmkpụ na-ebute mmeri, kama njem nwere ntụziaka.`,
        english: `It is not the shortest road that wins, but the journey with clear direction.`,
        pidgin: `No be shortcut dey win race, na person wey sabi road well-well.`,
      },
    },
    yoruba: {
      proverb: {
        text: `Tí mọ́tò bá di lójú pópó ${town}, ọmọ tó gbọ́n á wá ọ̀nà míì!`,
        english: `When ${town} traffic jams, a smart person finds another route.`,
        pidgin: `If traffic hold for ${town}, sharp guy go find another lane!`,
      },
      wiseWords: {
        text: `Ọpọlọ ni wọ́n fi ń ṣe hustle ní ${state}, kì í ṣe ariwo.`,
        english: `Success in ${state} is driven by strategy, not noise.`,
        pidgin: `Na brain dem dey take run ${state} hustle, no be cho-cho-cho!`,
      },
      quoteOfDay: {
        text: `Ìrìnàjò tó dáa bẹ̀rẹ̀ pẹ̀lú ìgbésẹ̀ tó péye lónìí.`,
        english: `A great journey begins with one intentional step today.`,
        pidgin: `Better waka dey start with one correct step today.`,
      },
    },
    hausa: {
      proverb: {
        text: `Ko da cunkoson ${town} ya yi yawa, mai hankali yana samun hanyar riba!`,
        english: `Even when ${town} is crowded, the wise person still finds a profitable path.`,
        pidgin: `Even if ${town} full, person wey get sense still dey see way cash out!`,
      },
      wiseWords: {
        text: `Hakuri da dabara su ne mabudin nasara a ${state}.`,
        english: `Patience and strategy are the keys to winning in ${state}.`,
        pidgin: `Patience plus smart moves na key for ${state}.`,
      },
      quoteOfDay: {
        text: `Kowane babban gini yana farawa ne da dutse guda daya.`,
        english: `Every great building starts with a single stone laid right.`,
        pidgin: `Every big house dey start with one solid block.`,
      },
    },
    pidgin: {
      proverb: {
        text: `No matter how ${town} traffic tight, smart pikin still dey find shortcut reach destination.`,
        english: `No matter how tough things look in ${town}, smart minds always adapt.`,
        pidgin: `No matter how ${town} tight reach, sharp person go still find way!`,
      },
      wiseWords: {
        text: `Hustle wey get sense dey pay pass noise for ${state}.`,
        english: `Quiet, consistent strategy always beats loud hype in ${state}.`,
        pidgin: `Quiet smart hustle dey pay pass plenty cho-cho-cho for ${state}.`,
      },
      quoteOfDay: {
        text: `Small-small drop dey full bucket — no look down on today move.`,
        english: `Consistent daily progress builds massive results over time.`,
        pidgin: `Little by little bucket go full — today move still count.`,
      },
    },
  };

  const pack = localPacks[localLang] ?? localPacks.pidgin;

  let stateImage = "/icon.svg";
  try {
    const wRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(town + " " + state + " Nigeria")}&gsrlimit=6&prop=pageimages&piprop=thumbnail&pithumbsize=800&format=json`,
      { signal: AbortSignal.timeout(3500), next: { revalidate: 3600 } }
    );
    if (wRes.ok) {
      const wj = (await wRes.json()) as {
        query?: { pages?: Record<string, { thumbnail?: { source?: string } }> };
      };
      const thumbs = Object.values(wj.query?.pages ?? {})
        .map((p) => p.thumbnail?.source)
        .filter((u): u is string => typeof u === "string" && !/(map|locator|flag|coat_of_arms|diagram|\.svg)/i.test(u));
      if (thumbs[0]) stateImage = thumbs[0];
    }
  } catch {}

  const stateSpotlights: Record<string, Array<{ zone: string; title: string; detail: string }>> = {
    anambra: [
      { zone: "Onitsha", title: "West Africa's Trade Capital", detail: "Home to Onitsha Main Market & River Niger gateway linking East and West Nigeria." },
      { zone: "Nnewi", title: "Industrial & Auto-Tech Hub", detail: "Nigeria's indigenous manufacturing powerhouse for automotive parts, plastics & assembly." },
      { zone: "Awka", title: "Capital & Tech Knowledge City", detail: "Government seat, UNIZIK innovation corridor, blacksmithing heritage & modern estates." },
      { zone: "Ogbaru / Atani", title: "Riverine Agriculture & Logistics", detail: "Fertile Niger floodplain driving food supply, Harbour Industrial Layout & river trade." },
    ],
    lagos: [
      { zone: "Yaba / Ikeja", title: "Silicon Lagoon & Computer Village", detail: "Nigeria's largest tech startup cluster and electronics commerce hub." },
      { zone: "Victoria Island / Lekki", title: "Finance, Media & Coastal Lifestyle", detail: "Banking headquarters, Afrobeats studios, galleries and waterfront innovation." },
      { zone: "Apapa / Badagry", title: "Maritime Ports & Heritage Coast", detail: "West Africa's busiest port corridor and historic coastal tourism landmarks." },
    ],
  };

  const zones = stateSpotlights[sLower] ?? [
    { zone: town, title: `${town} Local Pulse`, detail: `Vibrant commercial and youth hub in ${state} State.` },
    { zone: `${state} Capital`, title: "Governance & Innovation", detail: `Administrative, educational, and digital commerce center of ${state}.` },
  ];
  const activeZone = zones[slotIdx % zones.length];

  return NextResponse.json({
    language: localLang,
    town,
    state,
    sections: {
      proverb: { label: "LOCAL PROVERB", ...pack.proverb },
      wiseWords: { label: "WISE WORDS", ...pack.wiseWords },
      quoteOfDay: { label: "QUOTE OF THE DAY", ...pack.quoteOfDay },
    },
    proverb: {
      id: `gz-p-${slot}`,
      language: localLang,
      text: pack.proverb.text,
      translation: pack.proverb.english,
      pidginTranslation: pack.proverb.pidgin,
      originator: `Gen-Z ${town} (${state})`,
      category: "wisdom",
      lastRefreshed: now.toISOString(),
    },
    fact: {
      id: `gz-f-${slot}`,
      title: `${state.toUpperCase()} STATE SPOTLIGHT · ${activeZone.zone.toUpperCase()}`,
      description: `${activeZone.title}: ${activeZone.detail}`,
      location: activeZone.zone,
      state,
      zones,
      category: "culture",
      imageUrl: stateImage,
      lastUpdated: now.toISOString(),
    },
  });
}
