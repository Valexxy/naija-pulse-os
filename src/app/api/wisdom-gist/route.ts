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
      proverbs: Array<{ text: string; english: string; pidgin: string }>;
      wiseWords: Array<{ text: string; english: string; pidgin: string }>;
      quotes: Array<{ text: string; english: string; pidgin: string }>;
      gists: Array<{ text: string; english: string; pidgin: string }>;
    }
  > = {
    igbo: {
      proverbs: [
        {
          text: `Onye nọ na ${town} anaghị ehi ụra mgbe ahịa na-ekpo ọkụ — ma ọ bụghị ya, ndị ọzọ ga-ere ya n'ọnụ ala!`,
          english: `In ${town}, nobody naps when the market is hot — or competitors will price you out.`,
          pidgin: `Person wey dey ${town} no dey sleep when market hot — sharp guys go cash out!`,
        },
        {
          text: `Nkịta sị na ọ bụghị maka na ya na-agba ọsọ ka o ji atụ egwu, kama ka moto ${town} ghara ịkụ ya!`,
          english: `The dog says running fast isn't cowardice — it's avoiding ${town} bus drivers.`,
          pidgin: `Dog say no be fear make am dey run, na to dodge ${town} shuttle bus!`,
        },
        {
          text: `Onye na-ajụ ajụjụ ụzọ na ${state} anaghị efu — ọ bụ naanị na o nwere ike ịkwụ ụgwọ okada ugboro abụọ.`,
          english: `He who asks for directions in ${state} never gets lost — though okada might charge twice.`,
          pidgin: `Person wey dey ask road no dey lost, only say okada fit tax am small.`,
        },
        {
          text: `Ọ bụrụ na NEPA ebute ọkụ n'abalị na ${town}, onye nwere power bank zuru oke bụ eze!`,
          english: `When NEPA takes light at night in ${town}, whoever charged their power bank is royalty.`,
          pidgin: `If NEPA off light for ${town} tonight, anybody wey get full power bank na king!`,
        },
      ],
      wiseWords: [
        {
          text: `Uche bụ akpa, onye ọ bụla na-ebu nke ya; jiri nke gị rụọ ọrụ na ${state} tupu ị zụta shawarma.`,
          english: `Wisdom is a personal bag — secure your ${state} hustle before buying impulse shawarma.`,
          pidgin: `Sense na personal bag — lock in your ${state} alert before you buy shawarma!`,
        },
        {
          text: `Ego anaghị ebi n'aka onye na-enye "abeg" n'ime WhatsApp status kwa ụbọchị.`,
          english: `Money respects execution more than daily "God when" status updates.`,
          pidgin: `Alert no dey enter account for person wey dey post only 'God when' every morning.`,
        },
        {
          text: `Mgbe generator gị na-ada ụda dị ka helicopter, mara na oge eruola ịzụta inverter.`,
          english: `When your generator sounds like a helicopter, it's time to upgrade to solar.`,
          pidgin: `When your gen dey sound like plane wan take off, bro upgrade to solar abeg!`,
        },
      ],
      quotes: [
        {
          text: `Ọ bụghị ụzọ dị mkpụmkpụ na-ebute mmeri, kama njem nwere ntụziaka na data zuru oke.`,
          english: `It is not the shortest road that wins, but clear direction and reliable data.`,
          pidgin: `No be shortcut dey win race, na person wey sabi road + get strong network.`,
        },
        {
          text: `Onye gbalịrị taa na ${town} ga-eri ofe nsala echi n'enweghị nchekasị.`,
          english: `Whoever puts in smart work today in ${town} eats well tomorrow stress-free.`,
          pidgin: `Person wey lock in today for ${town} go chop soft life tomorrow.`,
        },
        {
          text: `Ọ bụrụ na ị nweghị ụlọ ahịa, ekwentị gị bụ ụlọ ahịa gị zuru ụwa ọnụ.`,
          english: `Even without a physical shop, your phone is a global storefront.`,
          pidgin: `Even if you no get shop, your phone na worldwide plaza!`,
        },
      ],
      gists: [
        {
          text: `Gist na ${town}: Ndị mmadụ na-akwụ ụgwọ POS dị elu karịa nri ha zụrụ — Gen Z na-asị "na transfer sure pass!"`,
          english: `${town} gist: POS charges almost cost more than the snack, so everyone's doing instant transfers.`,
          pidgin: `${town} gist: POS fee don cost pass meatpie, everybody just dey shout 'send account number!'`,
        },
        {
          text: `Akụkọ ọchị na ${state}: Otu nwa okorobịa jụrụ ma ahịa mepere n'elekere itoolu nke abalị — ndị nche chịrị ya ọchị!`,
          english: `Comedy in ${state}: Someone asked if Main Market is open at 9pm — even the night guards laughed!`,
          pidgin: `Laugh for ${state}: Person ask whether market open by 9pm — even night guard burst laugh!`,
        },
        {
          text: `Ihe na-eme na ${town}: Onye ọ bụla nwere 22% batrị na-agba ọsọ ịchọ ebe a na-akwụnye chaja tupu NEPA eburu ọkụ.`,
          english: `${town} vibe: Anyone at 22% battery is sprinting for a socket before light goes.`,
          pidgin: `${town} mood: Everybody wey phone dey 22% dey move like Olympic sprinter find socket!`,
        },
      ],
    },
    yoruba: {
      proverbs: [
        {
          text: `Tí mọ́tò bá di lójú pópó ${town}, ọmọ tó gbọ́n á wá ọ̀nà míì kó tó di alẹ́!`,
          english: `When ${town} traffic jams, a smart person finds a bypass before dark.`,
          pidgin: `If traffic hold for ${town}, sharp guy go find another lane sharp-sharp!`,
        },
        {
          text: `Ọmọ tí kò bá gba ìtọ́sọ́nà ní ${state} máa rí i pé Google Maps náà lè fi òun sínú kòtò.`,
          english: `He who ignores local advice in ${state} discovers Google Maps can lead into a puddle.`,
          pidgin: `Who no dey hear street update for ${state} go follow map enter pothole!`,
        },
        {
          text: `Eni tó bá ní power bank méjì ní ${town} kì í bẹ̀rù NEPA.`,
          english: `Whoever owns two charged power banks in ${town} never fears a blackout.`,
          pidgin: `Person wey get two full power bank for ${town} no dey fear NEPA at all!`,
        },
      ],
      wiseWords: [
        {
          text: `Ọpọlọ ni wọ́n fi ń ṣe hustle ní ${state}, kì í ṣe ariwo lórí WhatsApp.`,
          english: `Success in ${state} is driven by strategy, not loud WhatsApp broadcasts.`,
          pidgin: `Na brain dem dey take run ${state} hustle, no be cho-cho-cho!`,
        },
        {
          text: `Má ṣe jẹ́ kí data rẹ tán nígbà tí client fẹ́ sanwó!`,
          english: `Never let your data expire right when a client asks for your invoice.`,
          pidgin: `No let sub finish when client wan drop dollar alert o!`,
        },
      ],
      quotes: [
        {
          text: `Ìrìnàjò tó dáa bẹ̀rẹ̀ pẹ̀lú ìgbésẹ̀ tó péye lónìí.`,
          english: `A great journey begins with one intentional step today.`,
          pidgin: `Better waka dey start with one correct step today.`,
        },
        {
          text: `Bí o kò bá ní ṣọ́ọ̀bù, fóònù rẹ ni ọjà rẹ̀ káàkiri àgbáyé.`,
          english: `Without a physical shop, your smartphone is your worldwide storefront.`,
          pidgin: `Even without shop, your phone na global market!`,
        },
      ],
      gists: [
        {
          text: `Àríyá ${town}: Gbogbo èèyàn sọ pé "mo ti fẹ́ dé" nígbà tí wọ́n ṣì wà nínú aṣọ ilé!`,
          english: `${town} gist: Everyone says "I'm outside" while still choosing what shirt to wear.`,
          pidgin: `${town} gist: Person say 'I dey your gate' meanwhile e never even wear trouser!`,
        },
        {
          text: `Gist ní ${state}: Ẹni tó ra àmàlà pẹ̀lú ẹran méjì lónìí ti di olóyè ní ilé.`,
          english: `${state} gist: Anyone ordering amala with two meats today is officially a boss.`,
          pidgin: `${state} gist: Anybody wey buy swallow with two big meat today na billionaire!`,
        },
      ],
    },
    hausa: {
      proverbs: [
        {
          text: `Ko da cunkoson ${town} ya yi yawa, mai hankali yana samun hanyar riba!`,
          english: `Even when ${town} is crowded, the wise person still finds a profitable path.`,
          pidgin: `Even if ${town} full, person wey get sense still dey see way cash out!`,
        },
        {
          text: `Mai caji guda biyu a ${state} ba ya jin tsoron daukewar wuta.`,
          english: `He who has backup power in ${state} sleeps peacefully.`,
          pidgin: `Person wey get backup charger for ${state} no dey panic.`,
        },
      ],
      wiseWords: [
        {
          text: `Hakuri da dabara su ne mabudin nasara a ${state}.`,
          english: `Patience and smart strategy are the keys to winning in ${state}.`,
          pidgin: `Patience plus smart moves na key for ${state}.`,
        },
      ],
      quotes: [
        {
          text: `Kowane babban gini yana farawa ne da dutse guda daya.`,
          english: `Every great building starts with a single stone laid right.`,
          pidgin: `Every big house dey start with one solid block.`,
        },
      ],
      gists: [
        {
          text: `Labarin ${town}: Kowa yana neman shayi mai zafi da safe kafin a fara aiki.`,
          english: `${town} gist: Everyone's lining up for hot tea before morning hustle starts.`,
          pidgin: `${town} gist: Everybody dey find hot tea & bread before hustle start!`,
        },
      ],
    },
    pidgin: {
      proverbs: [
        {
          text: `No matter how ${town} traffic tight, smart pikin still dey find shortcut reach destination.`,
          english: `No matter how tough things look in ${town}, smart minds always adapt.`,
          pidgin: `No matter how ${town} tight reach, sharp person go still find way!`,
        },
        {
          text: `Person wey never test ${town} suya at night never understand soft life.`,
          english: `You haven't experienced ${town} until you've tried late-night suya.`,
          pidgin: `If you never chop ${town} suya for night, you dey miss!`,
        },
      ],
      wiseWords: [
        {
          text: `Hustle wey get sense dey pay pass noise for ${state}.`,
          english: `Quiet, consistent strategy always beats loud hype in ${state}.`,
          pidgin: `Quiet smart hustle dey pay pass plenty cho-cho-cho for ${state}.`,
        },
      ],
      quotes: [
        {
          text: `Small-small drop dey full bucket — no look down on today move.`,
          english: `Consistent daily progress builds massive results over time.`,
          pidgin: `Little by little bucket go full — today move still count.`,
        },
      ],
      gists: [
        {
          text: `${town} gist: Everybody dey claim "I dey work from home" until NEPA off light for 2pm!`,
          english: `${town} gist: Remote work looks easy until NEPA interrupts the Zoom call!`,
          pidgin: `${town} gist: Remote work sweet until NEPA off light mid-Zoom call!`,
        },
      ],
    },
  };

  const pack = localPacks[localLang] ?? localPacks.pidgin;
  const pick = <T,>(arr: T[], offset = 0): T => arr[(slotIdx + offset) % arr.length];

  // Fetch real, distinct cultural/city images from Wikipedia/Wikimedia (zero duplicates!)
  const imagePool: string[] = [];
  const seenImg = new Set<string>();
  try {
    const queries = [
      `${town} ${state} Nigeria`,
      `${state} Nigeria landmark culture market`,
    ];
    const results = await Promise.allSettled(
      queries.map((q) =>
        fetch(
          `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(q)}&gsrlimit=12&prop=pageimages&piprop=thumbnail&pithumbsize=800&format=json`,
          { signal: AbortSignal.timeout(3500), next: { revalidate: 1800 } }
        ).then((r) => (r.ok ? r.json() : null))
      )
    );
    for (const r of results) {
      if (r.status !== "fulfilled" || !r.value) continue;
      const wj = r.value as {
        query?: { pages?: Record<string, { thumbnail?: { source?: string } }> };
      };
      for (const p of Object.values(wj.query?.pages ?? {})) {
        const u = p.thumbnail?.source;
        if (
          typeof u === "string" &&
          !/(map|locator|flag|coat_of_arms|diagram|\.svg)/i.test(u) &&
          !seenImg.has(u)
        ) {
          seenImg.add(u);
          imagePool.push(u);
        }
      }
    }
  } catch {}

  const uniqueImg = (idx: number): string | undefined => {
    if (imagePool.length === 0) return undefined;
    if (idx < imagePool.length) return imagePool[(slotIdx + idx) % imagePool.length];
    return undefined; // Never duplicate the same photo across two cards!
  };
  const stateImage = imagePool[slotIdx % Math.max(1, imagePool.length)] || "/icon.svg";

  const stateSpotlights: Record<string, Array<{ zone: string; title: string; detail: string }>> = {
    anambra: [
      {
        zone: "Onitsha",
        title: "West Africa's Trade Capital",
        detail:
          "Home to Onitsha Main Market, Bridgehead, and Ochanja — a 24-hour commercial engine linking Eastern manufacturing with Lagos, Abuja, and West Africa. From electronics and textiles to riverine logistics across the Niger Bridge, Onitsha drives billions in daily trade and youth entrepreneurship.",
      },
      {
        zone: "Nnewi",
        title: "Industrial & Auto-Tech Hub",
        detail:
          "Known as the 'Japan of Africa', Nnewi is Nigeria's indigenous manufacturing powerhouse for automotive parts, motorcycles, cables, plastics, and industrial assembly. Young engineers and traders here turn local fabrication into nationwide supply chains.",
      },
      {
        zone: "Awka",
        title: "Capital & Tech Knowledge City",
        detail:
          "Seat of Anambra State governance, Nnamdi Azikiwe University (UNIZIK), and a fast-growing Gen-Z digital innovation corridor. Awka blends centuries-old blacksmithing heritage with modern estates, tech hubs, and vibrant campus nightlife.",
      },
      {
        zone: "Ogbaru / Atani",
        title: "Riverine Agriculture & Logistics",
        detail:
          "Stretching along the fertile River Niger floodplain, Ogbaru and Atani power Anambra's yam, rice, and fish supply while hosting Harbour Industrial Layout, Relief Market trade, and growing river-port logistics.",
      },
    ],
    lagos: [
      {
        zone: "Yaba / Ikeja",
        title: "Silicon Lagoon & Computer Village",
        detail:
          "Nigeria's largest tech startup cluster and hardware commerce hub. From fintech engineering studios in Yaba to phone, laptop, and gadget repair ecosystems in Ikeja Computer Village, this corridor powers Africa's digital economy.",
      },
      {
        zone: "Victoria Island / Lekki",
        title: "Finance, Media & Coastal Lifestyle",
        detail:
          "Banking headquarters, Afrobeats recording studios, art galleries, and coastal innovation hubs. VI and Lekki anchor global creative exports, fashion pop-ups, and 24/7 creator culture.",
      },
      {
        zone: "Apapa / Badagry",
        title: "Maritime Ports & Heritage Coast",
        detail:
          "West Africa's busiest maritime trade gateway paired with Badagry's centuries-old coastal history, coconut beaches, and heritage tourism trails.",
      },
    ],
  };

  let wikiSummary = "";
  try {
    const sumRes = await fetch(
      `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(`${town}, ${state}`)}`,
      { signal: AbortSignal.timeout(2500) }
    );
    if (sumRes.ok) {
      const sj = (await sumRes.json()) as { extract?: string };
      if (sj.extract && sj.extract.length > 60) wikiSummary = sj.extract.slice(0, 340);
    }
  } catch {}

  const rawZones = stateSpotlights[sLower] ?? [
    {
      zone: town,
      title: `${town} Local Pulse & Commerce`,
      detail:
        wikiSummary ||
        `${town} is a vibrant commercial, cultural, and youth hub in ${state} State — connecting local markets, digital creators, transport corridors, and community enterprise around the clock.`,
    },
    {
      zone: `${state} Capital`,
      title: "Governance, Culture & Innovation",
      detail: `Administrative, educational, and digital commerce center of ${state} State, driving regional trade, university talent, and emerging Gen-Z startups across Nigeria.`,
    },
  ];

  // Fetch live daily local headlines for town & state so Spotlight always carries today's fresh updates
  let liveSpotlightZones: Array<{ zone: string; title: string; detail: string }> = [];
  try {
    const rssQ = `${town} ${state} Nigeria`.trim();
    const rssRes = await fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(rssQ)}&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(3000), cache: "no-store" }
    );
    if (rssRes.ok) {
      const xml = await rssRes.text();
      const titles = [...xml.matchAll(/<item>[\s\S]*?<title>(?:<!\[CDATA\[)?([\s\S]*?)(?:\]\]>)?<\/title>/gi)]
        .map((m) => m[1].replace(/<[^>]+>/g, "").trim())
        .filter((t) => t.length > 12)
        .slice(0, 3);
      if (titles.length > 0) {
        liveSpotlightZones.push({
          zone: `Today in ${town}`,
          title: titles[0].slice(0, 72),
          detail: `Live ${new Date().toLocaleDateString("en-NG", { month: "short", day: "numeric" })} pulse: ${titles.join(" · ")}`,
        });
      }
    }
  } catch {}

  const mergedRawZones = [...liveSpotlightZones, ...rawZones];

  // Rotate zone order daily so Spotlight refreshes every day
  const dayOfYear = Math.floor((Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86_400_000);
  const rotatedZones = [
    ...liveSpotlightZones,
    ...rawZones.map((_, i) => rawZones[(i + dayOfYear) % rawZones.length]),
  ];
  void mergedRawZones;

  // Fetch exact unique Wikipedia/Wikimedia picture for EACH Spotlight zone
  const usedZoneUrls = new Set<string>();
  const zones = await Promise.all(
    rotatedZones.map(async (z, idx) => {
      let zoneImg = "";
      try {
        const searchQ = `${z.zone.split("/")[0].trim()} ${state} Nigeria`;
        const wRes = await fetch(
          `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(searchQ)}&gsrlimit=4&prop=pageimages&pithumbsize=900&format=json&origin=*`,
          { signal: AbortSignal.timeout(2500), cache: "no-store" }
        );
        if (wRes.ok) {
          const wj = (await wRes.json()) as {
            query?: { pages?: Record<string, { thumbnail?: { source?: string } }> };
          };
          const pages = Object.values(wj.query?.pages ?? {});
          for (const p of pages) {
            const src = p.thumbnail?.source;
            if (src && !usedZoneUrls.has(src) && !/flag|coat_of_arms|map|locator/i.test(src)) {
              zoneImg = src;
              usedZoneUrls.add(src);
              break;
            }
          }
        }
      } catch {}
      if (!zoneImg) {
        const fallback = uniqueImg(idx);
        if (fallback && !usedZoneUrls.has(fallback)) {
          zoneImg = fallback;
          usedZoneUrls.add(fallback);
        } else {
          zoneImg = stateImage;
        }
      }
      return { ...z, imageUrl: zoneImg };
    })
  );

  const activeZone = zones[slotIdx % zones.length];

  const selectedProverb = pick(pack.proverbs, 0);
  const selectedWise = pick(pack.wiseWords, 1);
  const selectedQuote = pick(pack.quotes, 2);
  let selectedGist = pick(pack.gists, 3);

  // State-unique AI-generated funny Gen-Z street gist (so every state is genuinely different!)
  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey) {
    try {
      const aiRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${groqKey}` },
        signal: AbortSignal.timeout(2200),
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          max_tokens: 180,
          temperature: 0.85,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'Return JSON {"text":"...","english":"...","pidgin":"..."} with a hilarious, relatable Dec 2026 Gen-Z street gist specific to the given Nigerian state and town in its local language/slang.',
            },
            {
              role: "user",
              content: `State: ${state}, Town: ${town}, Language: ${localLang}, Slot: ${slotIdx}`,
            },
          ],
        }),
      });
      if (aiRes.ok) {
        const aj = (await aiRes.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const raw = aj.choices?.[0]?.message?.content;
        if (raw) {
          const parsed = JSON.parse(raw) as { text?: string; english?: string; pidgin?: string };
          if (parsed.text && parsed.english && parsed.pidgin) {
            selectedGist = { text: parsed.text, english: parsed.english, pidgin: parsed.pidgin };
          }
        }
      }
    } catch {}
  }

  return NextResponse.json(
    {
      language: localLang,
      town,
      state,
      sections: {
        proverb: {
          label: "LOCAL PROVERB",
          imageUrl: uniqueImg(0),
          ...selectedProverb,
        },
        wiseWords: {
          label: "WISE WORDS",
          imageUrl: uniqueImg(1),
          ...selectedWise,
        },
        quoteOfDay: {
          label: "QUOTE OF THE DAY",
          imageUrl: uniqueImg(2),
          ...selectedQuote,
        },
        trendingGist: {
          label: "TRENDING GIST 😂",
          imageUrl: uniqueImg(3),
          ...selectedGist,
        },
      },
      proverb: {
        id: `gz-p-${slot}`,
        language: localLang,
        text: selectedProverb.text,
        translation: selectedProverb.english,
        pidginTranslation: selectedProverb.pidgin,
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
        imageUrl: activeZone.imageUrl || stateImage,
        lastUpdated: now.toISOString(),
      },
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600",
      },
    }
  );
}
