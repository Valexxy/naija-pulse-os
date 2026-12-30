import { type NigeriaGeoZone } from "./cultural-harmony-engine";
import { getRegionalMarketDay } from "./daily-life-intelligence";

export type GreetingPeriod = "morning" | "afternoon" | "evening" | "work_hustle";

export interface StateGreetingProfile {
  state: string;
  capital: string;
  zone: NigeriaGeoZone;
  slogan: string;
  languages: string[];
  greetings: {
    morning: { local: string; englishPidgin: string };
    afternoon: { local: string; englishPidgin: string };
    evening: { local: string; englishPidgin: string };
    workHustle: { local: string; englishPidgin: string };
  };
  cityPrideLine: string;
}

export interface MomentTrigger {
  id: "jumuah" | "sunday" | "harmattan" | "rainy" | "peak_sun" | "hustle" | "market_day";
  badge: string;
  title: string;
  message: string;
}

export interface DailyVibeCardData {
  state: string;
  town: string;
  slogan: string;
  zone: NigeriaGeoZone;
  period: GreetingPeriod;
  localGreeting: string;
  englishPidginGreeting: string;
  workHustleSalute: string;
  cityPrideLine: string;
  weatherSummary?: string;
  moments: MomentTrigger[];
  whatsappShareText: string;
}

export const NIGERIA_37_GREETINGS: Record<string, StateGreetingProfile> = {
  Abia: {
    state: "Abia",
    capital: "Umuahia",
    zone: "SE",
    slogan: "God's Own State",
    languages: ["Igbo", "Pidgin", "English"],
    greetings: {
      morning: { local: "Ụtụtụ ọma!", englishPidgin: "Good morning! May today open doors for you." },
      afternoon: { local: "Ehihie ọma!", englishPidgin: "Good afternoon! Hope the day is moving smooth." },
      evening: { local: "Mgbede ọma!", englishPidgin: "Good evening! Time to unwind and recharge." },
      workHustle: { local: "Jisie ike!", englishPidgin: "Well done with today's hustle — Aba & Umuahia energy!" },
    },
    cityPrideLine: "Enterprise, craftsmanship & unstoppable community spirit.",
  },
  Adamawa: {
    state: "Adamawa",
    capital: "Yola",
    zone: "NE",
    slogan: "Land of Beauty",
    languages: ["Fulfulde", "Hausa", "English"],
    greetings: {
      morning: { local: "Jam waali · Ina kwana!", englishPidgin: "Good morning! Wishing you a peaceful sunrise." },
      afternoon: { local: "Jam nyalli · Barka da rana!", englishPidgin: "Good afternoon! Stay cool and steady today." },
      evening: { local: "Jam hiiri · Barka da yamma!", englishPidgin: "Good evening! Calm skies and restful night ahead." },
      workHustle: { local: "Useko e golle · Sannu da aiki!", englishPidgin: "Well done with today's hustle — steady progress!" },
    },
    cityPrideLine: "Rolling highlands, Benue river breeze & warm hospitality.",
  },
  "Akwa Ibom": {
    state: "Akwa Ibom",
    capital: "Uyo",
    zone: "SS",
    slogan: "Land of Promise",
    languages: ["Ibibio", "Annang", "Oron", "Pidgin"],
    greetings: {
      morning: { local: "Emesiere!", englishPidgin: "Good morning! Fresh grace and clean streets today." },
      afternoon: { local: "Idara · Mmekọm!", englishPidgin: "Good afternoon! Wishing you joy in the mid-day flow." },
      evening: { local: "Idara mbubreyo!", englishPidgin: "Good evening! Peaceful breeze from Uyo to Eket." },
      workHustle: { local: "Sọsọñọ ke utom!", englishPidgin: "Well done with today's hustle — Land of Promise pride!" },
    },
    cityPrideLine: "Serene avenues, coastal warmth & rich culinary heritage.",
  },
  Anambra: {
    state: "Anambra",
    capital: "Awka",
    zone: "SE",
    slogan: "Light of the Nation",
    languages: ["Igbo", "Pidgin", "English"],
    greetings: {
      morning: { local: "Ụtụtụ ọma · I bọọla chi?", englishPidgin: "Good morning! Shine bright today." },
      afternoon: { local: "Ndewo · Ehihie ọma!", englishPidgin: "Good afternoon! Keep the momentum strong." },
      evening: { local: "Mgbede ọma!", englishPidgin: "Good evening! Rest well after a productive day." },
      workHustle: { local: "Jisie ike · Daalụ ọrụ!", englishPidgin: "Well done with today's hustle — Light of the Nation grit!" },
    },
    cityPrideLine: "Innovation, trade leadership & resilient hometown pride.",
  },
  Bauchi: {
    state: "Bauchi",
    capital: "Bauchi",
    zone: "NE",
    slogan: "Pearl of Tourism",
    languages: ["Hausa", "Fulfulde", "English"],
    greetings: {
      morning: { local: "Ina kwana · Barka da safiya!", englishPidgin: "Good morning! Clear skies and calm energy." },
      afternoon: { local: "Barka da rana!", englishPidgin: "Good afternoon! Wishing you ease in every errand." },
      evening: { local: "Barka da yamma!", englishPidgin: "Good evening! Peaceful dusk across the savannah." },
      workHustle: { local: "Sannu da aiki!", englishPidgin: "Well done with today's hustle — keep going strong!" },
    },
    cityPrideLine: "Yankari wonders, savannah calm & open-hearted welcome.",
  },
  Bayelsa: {
    state: "Bayelsa",
    capital: "Yenagoa",
    zone: "SS",
    slogan: "Glory of All Lands",
    languages: ["Ijaw (Izon)", "Pidgin", "English"],
    greetings: {
      morning: { local: "Iba · Morning o!", englishPidgin: "Good morning! Calm waters and a bright day ahead." },
      afternoon: { local: "Mọọ · Afternoon o!", englishPidgin: "Good afternoon! Hope your day is flowing smooth." },
      evening: { local: "Do · Evening o!", englishPidgin: "Good evening! Cool river breeze for your rest." },
      workHustle: { local: "Mọọ ke buo · Well done!", englishPidgin: "Well done with today's hustle — steady & strong!" },
    },
    cityPrideLine: "Creekside resilience, lush greenery & riverine warmth.",
  },
  Benue: {
    state: "Benue",
    capital: "Makurdi",
    zone: "NC",
    slogan: "Food Basket of the Nation",
    languages: ["Tiv", "Idoma", "Igede", "English"],
    greetings: {
      morning: { local: "Msugh u sha · Onyo!", englishPidgin: "Good morning! Fresh harvest energy today." },
      afternoon: { local: "Msugh u iyange!", englishPidgin: "Good afternoon! Hope the sun is treating you kindly." },
      evening: { local: "Msugh u aikie!", englishPidgin: "Good evening! Peaceful rest by the Benue river." },
      workHustle: { local: "Msugh tom · Well done!", englishPidgin: "Well done with today's hustle — feeding & building the nation!" },
    },
    cityPrideLine: "Fertile valleys, cultural rhythm & generous community spirit.",
  },
  Borno: {
    state: "Borno",
    capital: "Maiduguri",
    zone: "NE",
    slogan: "Home of Peace",
    languages: ["Kanuri", "Hausa", "English"],
    greetings: {
      morning: { local: "Kəlewa · Barka da safiya!", englishPidgin: "Good morning! Peace and strength to your household." },
      afternoon: { local: "Wushe · Barka da rana!", englishPidgin: "Good afternoon! Wishing you a steady, calm day." },
      evening: { local: "Kəlewa · Barka da yamma!", englishPidgin: "Good evening! Cool Sahel breeze and quiet rest." },
      workHustle: { local: "Wushe · Sannu da aiki!", englishPidgin: "Well done with today's hustle — resilient Home of Peace!" },
    },
    cityPrideLine: "Centuries of Kanem-Borno scholarship, courage & warmth.",
  },
  "Cross River": {
    state: "Cross River",
    capital: "Calabar",
    zone: "SS",
    slogan: "The People's Paradise",
    languages: ["Efik", "Ejagham", "Bekwarra", "Pidgin"],
    greetings: {
      morning: { local: "Emesiere!", englishPidgin: "Good morning! Bright emerald skies over Paradise." },
      afternoon: { local: "Idara · Mmekọm!", englishPidgin: "Good afternoon! Good vibes from Calabar to Obudu." },
      evening: { local: "Idara mbubreyo!", englishPidgin: "Good evening! Relax and enjoy the coastal calm." },
      workHustle: { local: "Sọsọñọ ke utom!", englishPidgin: "Well done with today's hustle — keep shining!" },
    },
    cityPrideLine: "Carnival spirit, rainforest canopy & legendary hospitality.",
  },
  Delta: {
    state: "Delta",
    capital: "Asaba",
    zone: "SS",
    slogan: "The Big Heart",
    languages: ["Urhobo", "Igbo (Anioma)", "Ijaw", "Itsekiri", "Isoko", "Pidgin"],
    greetings: {
      morning: { local: "Mìgwo · Ụtụtụ ọma!", englishPidgin: "Good morning! Big Heart energy, no dulling today." },
      afternoon: { local: "Wado · Ndewo!", englishPidgin: "Good afternoon! Warri to Asaba, hope say everywhere stew." },
      evening: { local: "Do · Mgbede ọma!", englishPidgin: "Good evening! Time to cool down and unwind." },
      workHustle: { local: "Wado · Jisie ike!", englishPidgin: "Well done with today's hustle — Delta no dey carry last!" },
    },
    cityPrideLine: "Vibrant humor, Niger Delta grit & big-hearted unity.",
  },
  Ebonyi: {
    state: "Ebonyi",
    capital: "Abakaliki",
    zone: "SE",
    slogan: "Salt of the Nation",
    languages: ["Igbo", "Pidgin", "English"],
    greetings: {
      morning: { local: "Ụtụtụ ọma!", englishPidgin: "Good morning! Pure salt and bright prospects today." },
      afternoon: { local: "Ehihie ọma · Ndewo!", englishPidgin: "Good afternoon! Wishing you fruitful progress." },
      evening: { local: "Mgbede ọma!", englishPidgin: "Good evening! Peaceful night across Abakaliki." },
      workHustle: { local: "Jisie ike · Daalụ ọrụ!", englishPidgin: "Well done with today's hustle — Salt of the Nation!" },
    },
    cityPrideLine: "Golden rice fields, clean roads & hardworking pride.",
  },
  Edo: {
    state: "Edo",
    capital: "Benin City",
    zone: "SS",
    slogan: "Heartbeat of the Nation",
    languages: ["Edo (Bini)", "Esan", "Afemai", "Pidgin"],
    greetings: {
      morning: { local: "Ọb'ọwie!", englishPidgin: "Good morning! Royal strength and clear paths today." },
      afternoon: { local: "Ọb'ọvan!", englishPidgin: "Good afternoon! Steady heartbeat across Benin & Ekpoma." },
      evening: { local: "Ọb'ọta!", englishPidgin: "Good evening! Rest easy and recharge." },
      workHustle: { local: "Kóyo · Well done!", englishPidgin: "Well done with today's hustle — Heartbeat pride!" },
    },
    cityPrideLine: "Timeless bronze heritage, royal culture & creative energy.",
  },
  Ekiti: {
    state: "Ekiti",
    capital: "Ado-Ekiti",
    zone: "SW",
    slogan: "Land of Honour and Integrity",
    languages: ["Yorùbá (Ekiti)", "English"],
    greetings: {
      morning: { local: "Ẹ káàárọ̀!", englishPidgin: "Good morning! Cool hills and sharp minds today." },
      afternoon: { local: "Ẹ káàsán!", englishPidgin: "Good afternoon! Wishing you honour in every step." },
      evening: { local: "Ẹ kúùrọ̀lẹ́!", englishPidgin: "Good evening! Peaceful hills and warm rest." },
      workHustle: { local: "Ẹ kú iṣẹ́!", englishPidgin: "Well done with today's hustle — Fountain of Knowledge!" },
    },
    cityPrideLine: "Rolling green hills, scholarship & Omoluabi integrity.",
  },
  Enugu: {
    state: "Enugu",
    capital: "Enugu",
    zone: "SE",
    slogan: "Coal City State",
    languages: ["Igbo", "Pidgin", "English"],
    greetings: {
      morning: { local: "Ụtụtụ ọma!", englishPidgin: "Good morning! Cool Coal City breeze to start your day." },
      afternoon: { local: "Ehihie ọma · Ndewo!", englishPidgin: "Good afternoon! Smooth flow from Nsukka to 042." },
      evening: { local: "Mgbede ọma!", englishPidgin: "Good evening! Calm hills and peaceful vibes." },
      workHustle: { local: "Jisie ike!", englishPidgin: "Well done with today's hustle — 042 keeps moving!" },
    },
    cityPrideLine: "042 serenity, academic heritage & warm Eastern hospitality.",
  },
  "FCT Abuja": {
    state: "FCT Abuja",
    capital: "Abuja",
    zone: "NC",
    slogan: "Centre of Unity",
    languages: ["Gbagyi", "Hausa", "Yorùbá", "Igbo", "Pidgin", "English"],
    greetings: {
      morning: { local: "Gba · Barka da safiya · Ẹ káàárọ̀ · Ụtụtụ ọma!", englishPidgin: "Good morning! Every tongue, one peaceful capital." },
      afternoon: { local: "Barka da rana · Ẹ káàsán · Ndewo!", englishPidgin: "Good afternoon! Smooth traffic and clear wins today." },
      evening: { local: "Barka da yamma · Ẹ kúùrọ̀lẹ́ · Mgbede ọma!", englishPidgin: "Good evening! Aso Rock dusk and calm rest." },
      workHustle: { local: "Sannu da aiki · Ẹ kú iṣẹ́ · Jisie ike!", englishPidgin: "Well done with today's hustle — Centre of Unity!" },
    },
    cityPrideLine: "Where every Nigerian tongue meets in civic harmony.",
  },
  Gombe: {
    state: "Gombe",
    capital: "Gombe",
    zone: "NE",
    slogan: "Jewel in the Savannah",
    languages: ["Hausa", "Fulfulde", "Tangale", "English"],
    greetings: {
      morning: { local: "Ina kwana · Jam waali!", englishPidgin: "Good morning! Bright savannah sunrise today." },
      afternoon: { local: "Barka da rana · Jam nyalli!", englishPidgin: "Good afternoon! Keep moving with ease." },
      evening: { local: "Barka da yamma · Jam hiiri!", englishPidgin: "Good evening! Quiet hills and restful night." },
      workHustle: { local: "Sannu da aiki · Useko e golle!", englishPidgin: "Well done with today's hustle — Jewel in the Savannah!" },
    },
    cityPrideLine: "Peaceful crossroads of commerce & savannah warmth.",
  },
  Imo: {
    state: "Imo",
    capital: "Owerri",
    zone: "SE",
    slogan: "Eastern Heartland",
    languages: ["Igbo", "Pidgin", "English"],
    greetings: {
      morning: { local: "Ụtụtụ ọma!", englishPidgin: "Good morning! Owerri to Orlu, may today favour you." },
      afternoon: { local: "Ehihie ọma · Ndewo!", englishPidgin: "Good afternoon! Keep the Heartland energy alive." },
      evening: { local: "Mgbede ọma!", englishPidgin: "Good evening! Enjoy the warmth of home." },
      workHustle: { local: "Jisie ike · Daalụ ọrụ!", englishPidgin: "Well done with today's hustle — Heartland strong!" },
    },
    cityPrideLine: "Vibrant hospitality, culture & unbreakable hometown bond.",
  },
  Jigawa: {
    state: "Jigawa",
    capital: "Dutse",
    zone: "NW",
    slogan: "The New World",
    languages: ["Hausa", "Fulfulde", "Kanuri", "English"],
    greetings: {
      morning: { local: "Ina kwana · Barka da safiya!", englishPidgin: "Good morning! Fresh dawn across Dutse." },
      afternoon: { local: "Barka da rana!", englishPidgin: "Good afternoon! Calm focus through the afternoon." },
      evening: { local: "Barka da yamma!", englishPidgin: "Good evening! Cool evening air and peace." },
      workHustle: { local: "Sannu da aiki!", englishPidgin: "Well done with today's hustle — steady and purposeful!" },
    },
    cityPrideLine: "Scenic rock outcrops, agrarian pride & serene living.",
  },
  Kaduna: {
    state: "Kaduna",
    capital: "Kaduna",
    zone: "NW",
    slogan: "Centre of Learning",
    languages: ["Hausa", "Gbagyi", "Adara", "English", "Pidgin"],
    greetings: {
      morning: { local: "Ina kwana · Barka da safiya!", englishPidgin: "Good morning! Sharp focus from Zaria to Kafanchan." },
      afternoon: { local: "Barka da rana!", englishPidgin: "Good afternoon! Hope your day is productive." },
      evening: { local: "Barka da yamma!", englishPidgin: "Good evening! Cool Kaduna breeze for your rest." },
      workHustle: { local: "Sannu da aiki!", englishPidgin: "Well done with today's hustle — Centre of Learning!" },
    },
    cityPrideLine: "Historic scholarship, diverse communities & northern poise.",
  },
  Kano: {
    state: "Kano",
    capital: "Kano",
    zone: "NW",
    slogan: "Centre of Commerce",
    languages: ["Hausa", "English", "Pidgin"],
    greetings: {
      morning: { local: "Ina kwana · Barka da safiya!", englishPidgin: "Good morning! Markets opening, blessings on your trade." },
      afternoon: { local: "Barka da rana!", englishPidgin: "Good afternoon! Steady commerce and smooth deals." },
      evening: { local: "Barka da yamma!", englishPidgin: "Good evening! Time to rest after a full day." },
      workHustle: { local: "Sannu da aiki!", englishPidgin: "Well done with today's hustle — Kano never slows down!" },
    },
    cityPrideLine: "Ancient city walls, legendary trade & generous Arewa spirit.",
  },
  Katsina: {
    state: "Katsina",
    capital: "Katsina",
    zone: "NW",
    slogan: "Home of Hospitality",
    languages: ["Hausa", "Fulfulde", "English"],
    greetings: {
      morning: { local: "Ina kwana · Barka da safiya!", englishPidgin: "Good morning! Warm hospitality from dawn." },
      afternoon: { local: "Barka da rana!", englishPidgin: "Good afternoon! Wishing you a gentle afternoon." },
      evening: { local: "Barka da yamma!", englishPidgin: "Good evening! Peaceful Sahel twilight." },
      workHustle: { local: "Sannu da aiki!", englishPidgin: "Well done with today's hustle — Home of Hospitality!" },
    },
    cityPrideLine: "Deep heritage, polite warmth & resilient northern pride.",
  },
  Kebbi: {
    state: "Kebbi",
    capital: "Birnin Kebbi",
    zone: "NW",
    slogan: "Land of Equity",
    languages: ["Hausa", "Fulfulde", "Zarma", "English"],
    greetings: {
      morning: { local: "Ina kwana · Barka da safiya!", englishPidgin: "Good morning! Calm river plains and fair skies." },
      afternoon: { local: "Barka da rana!", englishPidgin: "Good afternoon! Wishing you ease and fairness today." },
      evening: { local: "Barka da yamma!", englishPidgin: "Good evening! Rest well by the Rima valley." },
      workHustle: { local: "Sannu da aiki!", englishPidgin: "Well done with today's hustle — Land of Equity!" },
    },
    cityPrideLine: "Argungu heritage, fertile rice plains & quiet dignity.",
  },
  Kogi: {
    state: "Kogi",
    capital: "Lokoja",
    zone: "NC",
    slogan: "The Confluence State",
    languages: ["Igala", "Ebira", "Yorùbá (Okun)", "English"],
    greetings: {
      morning: { local: "Agba · Ẹ káàárọ̀!", englishPidgin: "Good morning! Where Niger and Benue meet in peace." },
      afternoon: { local: "Ẹ káàsán · Onyi!", englishPidgin: "Good afternoon! Smooth flow across the Confluence." },
      evening: { local: "Ẹ kúùrọ̀lẹ́!", englishPidgin: "Good evening! Cool river wind from Mount Patti." },
      workHustle: { local: "Ẹ kú iṣẹ́ · Well done!", englishPidgin: "Well done with today's hustle — Confluence strength!" },
    },
    cityPrideLine: "Two mighty rivers, three rich cultures & central unity.",
  },
  Kwara: {
    state: "Kwara",
    capital: "Ilorin",
    zone: "NC",
    slogan: "State of Harmony",
    languages: ["Yorùbá", "Nupe", "Bariba", "Hausa", "English"],
    greetings: {
      morning: { local: "Ẹ káàárọ̀ · Kubo!", englishPidgin: "Good morning! Calm harmony across Ilorin and Offa." },
      afternoon: { local: "Ẹ káàsán!", englishPidgin: "Good afternoon! Peaceful pace through the day." },
      evening: { local: "Ẹ kúùrọ̀lẹ́!", englishPidgin: "Good evening! Gentle night and warm rest." },
      workHustle: { local: "Ẹ kú iṣẹ́ · Sannu da aiki!", englishPidgin: "Well done with today's hustle — State of Harmony!" },
    },
    cityPrideLine: "Interfaith harmony, craftsmanship & gentle northern-southern bridge.",
  },
  Lagos: {
    state: "Lagos",
    capital: "Ikeja",
    zone: "SW",
    slogan: "Centre of Excellence",
    languages: ["Yorùbá", "Pidgin", "English"],
    greetings: {
      morning: { local: "Ẹ káàárọ̀ · Morning o!", englishPidgin: "Good morning! Beat the traffic, win the day." },
      afternoon: { local: "Ẹ káàsán · Afternoon o!", englishPidgin: "Good afternoon! Eko o ni baje — keep pushing!" },
      evening: { local: "Ẹ kúùrọ̀lẹ́ · Evening o!", englishPidgin: "Good evening! Lagoon breeze and safe commute home." },
      workHustle: { local: "Ẹ kú iṣẹ́ · No dulling!", englishPidgin: "Well done with today's hustle — Lagos excellence!" },
    },
    cityPrideLine: "Ocean breeze, unstoppable hustle & Africa's creative heartbeat.",
  },
  Nasarawa: {
    state: "Nasarawa",
    capital: "Lafia",
    zone: "NC",
    slogan: "Home of Solid Minerals",
    languages: ["Hausa", "Eggon", "Alago", "Tiv", "English"],
    greetings: {
      morning: { local: "Ina kwana · Barka da safiya!", englishPidgin: "Good morning! Solid ground and clear skies today." },
      afternoon: { local: "Barka da rana!", englishPidgin: "Good afternoon! Smooth progress from Lafia to Keffi." },
      evening: { local: "Barka da yamma!", englishPidgin: "Good evening! Peaceful dusk and good rest." },
      workHustle: { local: "Sannu da aiki!", englishPidgin: "Well done with today's hustle — steady and grounded!" },
    },
    cityPrideLine: "Mineral wealth, serene hills & welcoming Middle Belt spirit.",
  },
  Niger: {
    state: "Niger",
    capital: "Minna",
    zone: "NC",
    slogan: "The Power State",
    languages: ["Nupe", "Gbagyi", "Hausa", "English"],
    greetings: {
      morning: { local: "Kubo · Barka da safiya!", englishPidgin: "Good morning! High energy across the Power State." },
      afternoon: { local: "Barka da rana!", englishPidgin: "Good afternoon! Wishing you steady power and ease." },
      evening: { local: "Barka da yamma!", englishPidgin: "Good evening! Calm night from Minna to Bida." },
      workHustle: { local: "Sannu da aiki!", englishPidgin: "Well done with today's hustle — Power State pride!" },
    },
    cityPrideLine: "Hydro dams, Gurara falls & Nupe-Gbagyi craftsmanship.",
  },
  Ogun: {
    state: "Ogun",
    capital: "Abeokuta",
    zone: "SW",
    slogan: "Gateway State",
    languages: ["Yorùbá", "Pidgin", "English"],
    greetings: {
      morning: { local: "Ẹ káàárọ̀!", englishPidgin: "Good morning! Olumo Rock strength for your day." },
      afternoon: { local: "Ẹ káàsán!", englishPidgin: "Good afternoon! Smooth flow from Abeokuta to Sagamu." },
      evening: { local: "Ẹ kúùrọ̀lẹ́!", englishPidgin: "Good evening! Rest well after a solid day." },
      workHustle: { local: "Ẹ kú iṣẹ́!", englishPidgin: "Well done with today's hustle — Gateway industrial pride!" },
    },
    cityPrideLine: "Ancient rocks, industrial grit & proud Yoruba heritage.",
  },
  Ondo: {
    state: "Ondo",
    capital: "Akure",
    zone: "SW",
    slogan: "Sunshine State",
    languages: ["Yorùbá", "Ijaw", "English"],
    greetings: {
      morning: { local: "Ẹ káàárọ̀!", englishPidgin: "Good morning! Bright Sunshine State energy today." },
      afternoon: { local: "Ẹ káàsán!", englishPidgin: "Good afternoon! Warm rays and fruitful work." },
      evening: { local: "Ẹ kúùrọ̀lẹ́!", englishPidgin: "Good evening! Calm Idanre hills at dusk." },
      workHustle: { local: "Ẹ kú iṣẹ́!", englishPidgin: "Well done with today's hustle — keep shining!" },
    },
    cityPrideLine: "Cocoa groves, Idanre peaks & coastal-forest harmony.",
  },
  Osun: {
    state: "Osun",
    capital: "Osogbo",
    zone: "SW",
    slogan: "State of the Living Spring",
    languages: ["Yorùbá", "English"],
    greetings: {
      morning: { local: "Ẹ káàárọ̀!", englishPidgin: "Good morning! Fresh springs and peaceful steps." },
      afternoon: { local: "Ẹ káàsán!", englishPidgin: "Good afternoon! Warmth from Ife to Osogbo." },
      evening: { local: "Ẹ kúùrọ̀lẹ́!", englishPidgin: "Good evening! Quiet groves and restful night." },
      workHustle: { local: "Ẹ kú iṣẹ́!", englishPidgin: "Well done with today's hustle — Omoluabi pride!" },
    },
    cityPrideLine: "Cradle of culture, sacred groves & gentle living.",
  },
  Oyo: {
    state: "Oyo",
    capital: "Ibadan",
    zone: "SW",
    slogan: "Pace-Setter State",
    languages: ["Yorùbá", "English", "Pidgin"],
    greetings: {
      morning: { local: "Ẹ káàárọ̀!", englishPidgin: "Good morning! Seven hills waking up strong." },
      afternoon: { local: "Ẹ káàsán!", englishPidgin: "Good afternoon! Setting the pace in Ibadan & Ogbomoso." },
      evening: { local: "Ẹ kúùrọ̀lẹ́!", englishPidgin: "Good evening! Cool brown-roof sunset and rest." },
      workHustle: { local: "Ẹ kú iṣẹ́!", englishPidgin: "Well done with today's hustle — Pace-Setter energy!" },
    },
    cityPrideLine: "Historic firsts, warm community & iconic Ibadan calm.",
  },
  Plateau: {
    state: "Plateau",
    capital: "Jos",
    zone: "NC",
    slogan: "Home of Peace and Tourism",
    languages: ["Berom", "Hausa", "English", "Pidgin"],
    greetings: {
      morning: { local: "Shou · Barka da safiya!", englishPidgin: "Good morning! Crisp Jos chill and bright skies." },
      afternoon: { local: "Barka da rana!", englishPidgin: "Good afternoon! Cool highland breeze all day." },
      evening: { local: "Barka da yamma!", englishPidgin: "Good evening! Grab a light sweater and rest easy." },
      workHustle: { local: "Sannu da aiki!", englishPidgin: "Well done with today's hustle — J-Town pride!" },
    },
    cityPrideLine: "Cool highland air, scenic rocks & creative J-Town soul.",
  },
  Rivers: {
    state: "Rivers",
    capital: "Port Harcourt",
    zone: "SS",
    slogan: "Treasure Base of the Nation",
    languages: ["Ikwerre", "Ijaw", "Ogoni", "Pidgin", "English"],
    greetings: {
      morning: { local: "Ndewo · Mọọ · Morning o!", englishPidgin: "Good morning! Pitakwa Garden City looking sharp." },
      afternoon: { local: "Afternoon o · How body?", englishPidgin: "Good afternoon! Smooth moves across PH today." },
      evening: { local: "Evening o · Do!", englishPidgin: "Good evening! Cool coastal breeze for your unwind." },
      workHustle: { local: "Jisie ike · Well done!", englishPidgin: "Well done with today's hustle — Treasure Base!" },
    },
    cityPrideLine: "Garden City energy, coastal trade & bold Niger Delta pride.",
  },
  Sokoto: {
    state: "Sokoto",
    capital: "Sokoto",
    zone: "NW",
    slogan: "Seat of the Caliphate",
    languages: ["Hausa", "Fulfulde", "English"],
    greetings: {
      morning: { local: "Ina kwana · Barka da safiya!", englishPidgin: "Good morning! Peace and clarity from sunrise." },
      afternoon: { local: "Barka da rana!", englishPidgin: "Good afternoon! Calm focus through the midday sun." },
      evening: { local: "Barka da yamma!", englishPidgin: "Good evening! Gentle evening breeze and rest." },
      workHustle: { local: "Sannu da aiki!", englishPidgin: "Well done with today's hustle — dignified & steady!" },
    },
    cityPrideLine: "Deep scholarship, timeless heritage & calm northern dignity.",
  },
  Taraba: {
    state: "Taraba",
    capital: "Jalingo",
    zone: "NE",
    slogan: "Nature's Gift to the Nation",
    languages: ["Hausa", "Fulfulde", "Jukun", "Mambilla", "English"],
    greetings: {
      morning: { local: "Ina kwana · Jam waali!", englishPidgin: "Good morning! Misty Mambilla & green valleys." },
      afternoon: { local: "Barka da rana · Jam nyalli!", englishPidgin: "Good afternoon! Smooth flow across Jalingo." },
      evening: { local: "Barka da yamma · Jam hiiri!", englishPidgin: "Good evening! Peaceful highlands at dusk." },
      workHustle: { local: "Sannu da aiki · Useko!", englishPidgin: "Well done with today's hustle — Nature's Gift!" },
    },
    cityPrideLine: "Mambilla highlands, lush valleys & serene natural beauty.",
  },
  Yobe: {
    state: "Yobe",
    capital: "Damaturu",
    zone: "NE",
    slogan: "Pride of the Sahel",
    languages: ["Kanuri", "Hausa", "Fulfulde", "English"],
    greetings: {
      morning: { local: "Kəlewa · Barka da safiya!", englishPidgin: "Good morning! Golden Sahel dawn and calm." },
      afternoon: { local: "Wushe · Barka da rana!", englishPidgin: "Good afternoon! Steady strength through the day." },
      evening: { local: "Kəlewa · Barka da yamma!", englishPidgin: "Good evening! Cool Sahel night ahead." },
      workHustle: { local: "Wushe · Sannu da aiki!", englishPidgin: "Well done with today's hustle — Pride of the Sahel!" },
    },
    cityPrideLine: "Golden dunes, oasis resilience & quiet Sahel grace.",
  },
  Zamfara: {
    state: "Zamfara",
    capital: "Gusau",
    zone: "NW",
    slogan: "Farming is Our Pride",
    languages: ["Hausa", "Fulfulde", "English"],
    greetings: {
      morning: { local: "Ina kwana · Barka da safiya!", englishPidgin: "Good morning! Early risers, fruitful day ahead." },
      afternoon: { local: "Barka da rana!", englishPidgin: "Good afternoon! Wishing you steady progress." },
      evening: { local: "Barka da yamma!", englishPidgin: "Good evening! Peaceful rest across Gusau." },
      workHustle: { local: "Sannu da aiki!", englishPidgin: "Well done with today's hustle — Farming is Our Pride!" },
    },
    cityPrideLine: "Rich farmlands, hardworking hands & warm community bonds.",
  },
};

function resolveStateProfile(stateRaw: string): StateGreetingProfile {
  const clean = (stateRaw || "").replace(/\s+state$/i, "").trim().toLowerCase();
  if (/abuja|fct/i.test(clean)) return NIGERIA_37_GREETINGS["FCT Abuja"];
  const hit = Object.values(NIGERIA_37_GREETINGS).find(
    (p) => p.state.toLowerCase() === clean || p.capital.toLowerCase() === clean
  );
  return hit || NIGERIA_37_GREETINGS["FCT Abuja"];
}

export function getGreetingPeriod(date = new Date()): GreetingPeriod {
  const hr = parseInt(
    date.toLocaleString("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", hour12: false }),
    10
  );
  if (hr >= 4 && hr < 12) return "morning";
  if (hr >= 12 && hr < 17) return "afternoon";
  return "evening";
}

export function getMomentTriggers(stateRaw: string, date = new Date()): MomentTrigger[] {
  const profile = resolveStateProfile(stateRaw);
  const triggers: MomentTrigger[] = [];

  const lagosWeekday = date.toLocaleString("en-US", { timeZone: "Africa/Lagos", weekday: "short" });
  const lagosMonth = date.getMonth(); // 0-11
  const lagosHr = parseInt(
    date.toLocaleString("en-GB", { timeZone: "Africa/Lagos", hour: "2-digit", hour12: false }),
    10
  );

  if (/fri/i.test(lagosWeekday)) {
    triggers.push({
      id: "jumuah",
      badge: "🕌 Jumu'ah Mubarak",
      title: "Peaceful Friday",
      message: "Jumu'ah Mubarak & peaceful Friday ahead — safe roads and calm prayers.",
    });
  } else if (/sun/i.test(lagosWeekday)) {
    triggers.push({
      id: "sunday",
      badge: "⛪ Happy Sunday",
      title: "Sunday Fellowship",
      message: "Happy Sunday & peaceful week ahead — joy and rest to your household.",
    });
  } else if (lagosHr >= 9 && lagosHr <= 17) {
    triggers.push({
      id: "hustle",
      badge: `💪 ${profile.greetings.workHustle.local}`,
      title: "Worker Salute",
      message: profile.greetings.workHustle.englishPidgin,
    });
  }

  if (lagosMonth === 11 || lagosMonth === 0 || lagosMonth === 1) {
    triggers.push({
      id: "harmattan",
      badge: "🌬️ Harmattan Care",
      title: "Dry Air & Mist",
      message: "Sip water often, keep shea butter/lip balm handy, and watch early-morning mist.",
    });
  } else if (lagosMonth >= 4 && lagosMonth <= 9) {
    triggers.push({
      id: "rainy",
      badge: "☔ Rainy-Season Care",
      title: "Umbrella & Flood Watch",
      message: "Pack an umbrella and check street flood alerts before heading out.",
    });
  } else {
    triggers.push({
      id: "peak_sun",
      badge: "☀️ Sun Hydration",
      title: "Stay Hydrated",
      message: "Peak sun transition — drink plenty of water and pace midday errands.",
    });
  }

  const marketInfo = getRegionalMarketDay(profile.state, date);
  triggers.push({
    id: "market_day",
    badge: `🧺 ${marketInfo.label}`,
    title: marketInfo.zoneName,
    message: `Today in ${profile.state} is ${marketInfo.label} (${marketInfo.zoneName}).`,
  });

  return triggers;
}

export function buildDailyVibeCard(params: {
  state: string;
  town?: string;
  weatherSummary?: string;
  date?: Date;
}): DailyVibeCardData {
  const profile = resolveStateProfile(params.state);
  const period = getGreetingPeriod(params.date);
  const slot =
    period === "morning"
      ? profile.greetings.morning
      : period === "afternoon"
      ? profile.greetings.afternoon
      : profile.greetings.evening;
  const townLabel = (params.town || profile.capital).trim();
  const moments = getMomentTriggers(profile.state, params.date);
  const wxPart = params.weatherSummary ? ` · ${params.weatherSummary}` : "";
  const momentLine = moments[0] ? `\n${moments[0].badge}: ${moments[0].message}` : "";

  return {
    state: profile.state,
    town: townLabel,
    slogan: profile.slogan,
    zone: profile.zone,
    period,
    localGreeting: slot.local,
    englishPidginGreeting: slot.englishPidgin,
    workHustleSalute: profile.greetings.workHustle.local,
    cityPrideLine: profile.cityPrideLine,
    weatherSummary: params.weatherSummary,
    moments,
    whatsappShareText: `${slot.local}\n📍 ${townLabel}, ${profile.state} (${profile.slogan})${wxPart}\n✨ ${profile.cityPrideLine}${momentLine}\n— Sent from Naija Pulse OS`,
  };
}
