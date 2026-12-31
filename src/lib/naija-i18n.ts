import type { LangMode } from "./types";

export const LANG_LABELS: Record<LangMode, { short: string; native: string; bcp47: string }> = {
  EN: { short: "EN", native: "English", bcp47: "en-NG" },
  PIDGIN: { short: "PIDGIN", native: "Naija Pidgin", bcp47: "en-NG" },
  HAUSA: { short: "HAUSA", native: "Hausa", bcp47: "ha-NG" },
  YORUBA: { short: "YORUBA", native: "Yorùbá", bcp47: "yo-NG" },
  IGBO: { short: "IGBO", native: "Igbo", bcp47: "ig-NG" },
};

export interface LocalizedStrings {
  greetingMorning: string;
  greetingAfternoon: string;
  greetingEvening: string;
  emergencyTitle: string;
  emergencyVoicePrefix: string;
  rainSafe: string;
  rainCarryUmbrella: string;
  roadSafe: string;
  prayerTimesTitle: string;
  mosquesTitle: string;
  churchesTitle: string;
  listenLabel: string;
  stopLabel: string;
  translateLabel: string;
  allPillars: string;
  askAiLabel: string;
  newsLabel: string;
  marketLabel: string;
  mediaLabel: string;
  localLabel: string;
  sosLabel: string;
  topAlertsLabel: string;
  shareVibeLabel: string;
  fullForecastLabel: string;
  signUpCta: string;
  signUpFreeBtn: string;
  welcomeBackLabel: string;
  continueLabel: string;
  dailyIntelLabel: string;
  moneyMarketTitle: string;
  askAiTitle: string;
  askAiSubtitle: string;
  askButtonLabel: string;
  commentLabel: string;
  commentsLabel: string;
  signInToComment: string;
}

const DICT: Record<LangMode, LocalizedStrings> = {
  EN: {
    greetingMorning: "Good morning",
    greetingAfternoon: "Good afternoon",
    greetingEvening: "Good evening",
    emergencyTitle: "24/7 Emergency & State Rapid Response",
    emergencyVoicePrefix: "Emergency numbers for your area: National Emergency 112, Road Safety 122.",
    rainSafe: "Clear road window right now.",
    rainCarryUmbrella: "Rain expected within 60 minutes — carry an umbrella and avoid flooded roads.",
    roadSafe: "Road safety status",
    prayerTimesTitle: "Local Prayer Times",
    mosquesTitle: "Nearby Mosques",
    churchesTitle: "Nearby Churches & Fellowships",
    listenLabel: "LISTEN",
    stopLabel: "STOP",
    translateLabel: "TRANSLATE",
    allPillars: "All Pillars",
    askAiLabel: "1. Ask AI",
    newsLabel: "2. News",
    marketLabel: "3. Market",
    mediaLabel: "4. Media",
    localLabel: "5. Local",
    sosLabel: "6. SOS",
    topAlertsLabel: "Top Alerts",
    shareVibeLabel: "Share Vibe",
    fullForecastLabel: "Full Forecast",
    signUpCta: "Sign up free in 10s — unlock Ask AI memory, comments & local alerts.",
    signUpFreeBtn: "Sign Up Free",
    welcomeBackLabel: "Welcome Back · Continuity & Daily Motivation",
    continueLabel: "Continue",
    dailyIntelLabel: "Quick Jump & Daily Intel",
    moneyMarketTitle: "Money & Market",
    askAiTitle: "ASK NAIJA AI · RESEARCH & PLANNER",
    askAiSubtitle: "Ask anything about your town, state or Nigeria — answers, photos, videos & planner",
    askButtonLabel: "Ask & Verify",
    commentLabel: "Comment",
    commentsLabel: "Comments",
    signInToComment: "View-Only · Sign in free to comment",
  },
  PIDGIN: {
    greetingMorning: "Morning o",
    greetingAfternoon: "Afternoon o",
    greetingEvening: "Evening o",
    emergencyTitle: "24/7 Emergency & Sharp Rescue Numbers",
    emergencyVoicePrefix: "Emergency number for your area: National Emergency 112, Road Safety 122.",
    rainSafe: "Road clear right now, no heavy rain.",
    rainCarryUmbrella: "Rain dey come inside 1 hour — carry umbrella dodge flooded junction!",
    roadSafe: "How road safe reach",
    prayerTimesTitle: "Local Prayer Time",
    mosquesTitle: "Mosque Wey Near You",
    churchesTitle: "Church Wey Near You",
    listenLabel: "HEAR AM",
    stopLabel: "STOP",
    translateLabel: "PIDGIN",
    allPillars: "All Sections",
    askAiLabel: "1. Ask AI",
    newsLabel: "2. Gist & News",
    marketLabel: "3. Market",
    mediaLabel: "4. Vibe & TV",
    localLabel: "5. Area Intel",
    sosLabel: "6. SOS",
    topAlertsLabel: "My Alerts",
    shareVibeLabel: "Share Vibe",
    fullForecastLabel: "Full Weather",
    signUpCta: "Sign up sharp sharp (10s) — unlock Ask AI memory, comments & area alerts.",
    signUpFreeBtn: "Sign Up Free",
    welcomeBackLabel: "Welcome Back · Where You Stop",
    continueLabel: "Continue",
    dailyIntelLabel: "Quick Jump & Daily Gist",
    moneyMarketTitle: "Aza & Market",
    askAiTitle: "ASK NAIJA AI · STREET RESEARCH",
    askAiSubtitle: "Ask anything about your area, state or Naija — sharp answers, photos & planner",
    askButtonLabel: "Ask & Check",
    commentLabel: "Drop Talk",
    commentsLabel: "Talks",
    signInToComment: "View-Only · Sign in free to drop talk",
  },
  HAUSA: {
    greetingMorning: "Barka da safiya",
    greetingAfternoon: "Barka da rana",
    greetingEvening: "Barka da yamma",
    emergencyTitle: "Lambobin Gaggawa na Awa 24/7",
    emergencyVoicePrefix: "Lambobin gaggawa a yankinku: Hukumar Gaggawa ta Kasa 112, Hukumar Kare Hadura 122.",
    rainSafe: "Hanya tana nan lafiya babu ruwan sama yanzu.",
    rainCarryUmbrella: "Ana sa ran ruwan sama nan da minti 60 — ku dauki laima ku guji wuraren da ke cika da ruwa.",
    roadSafe: "Yanayin tsaron hanya",
    prayerTimesTitle: "Lokutan Sallah na Yanki",
    mosquesTitle: "Masallatai da ke Kusa",
    churchesTitle: "Coci-coci da ke Kusa",
    listenLabel: "SAURARA",
    stopLabel: "TSAYA",
    translateLabel: "HAUSA",
    allPillars: "Duka Bangarori",
    askAiLabel: "1. Tambayi AI",
    newsLabel: "2. Labarai",
    marketLabel: "3. Kasuwa",
    mediaLabel: "4. Kiɗa & TV",
    localLabel: "5. Yankinmu",
    sosLabel: "6. Gaggawa",
    topAlertsLabel: "Faɗakarwa",
    shareVibeLabel: "Raba Labari",
    fullForecastLabel: "Cikakken Yanayi",
    signUpCta: "Yi rajista kyauta a daƙiƙa 10 — don yin sharhi da amfani da Tambayi AI.",
    signUpFreeBtn: "Yi Rajista",
    welcomeBackLabel: "Barka da Dawowa · Ci gaba",
    continueLabel: "Ci gaba",
    dailyIntelLabel: "Bayanin Yau",
    moneyMarketTitle: "Kuɗi da Kasuwa",
    askAiTitle: "TAMBAYI NAIJA AI · BINCIKE",
    askAiSubtitle: "Tambayi komai game da garinku, jiha ko Najeriya — amsa, hotuna da tsari",
    askButtonLabel: "Tambaya",
    commentLabel: "Sharhi",
    commentsLabel: "Sharhi",
    signInToComment: "Kallo Kawai · Shiga don yin sharhi",
  },
  YORUBA: {
    greetingMorning: "Ẹ káàárọ̀",
    greetingAfternoon: "Ẹ káàsán",
    greetingEvening: "Ẹ kú ìrọ̀lẹ́",
    emergencyTitle: "Àwọn Nọ́mbà Pàjáwìrì 24/7",
    emergencyVoicePrefix: "Nọ́mbà pàjáwìrì fún agbègbè rẹ: Pàjáwìrì Orílẹ̀-èdè 112, Ààbò Òpópónà 122.",
    rainSafe: "Ojú ọjọ́ mọ́ báyìí, kò sí òjò.",
    rainCarryUmbrella: "Òjò ń bọ̀ láàrin wákàtí kan — mú agbòòjò dání kí o sì yẹra fún ibi tí omi ń kún.",
    roadSafe: "Ipò ààbò ọ̀nà",
    prayerTimesTitle: "Àkókò Àdúrà Agbègbè",
    mosquesTitle: "Mọ́ṣáláṣí Nítòsí",
    churchesTitle: "Ṣọ́ọ̀ṣì Nítòsí",
    listenLabel: "GBỌ́",
    stopLabel: "DÚRÓ",
    translateLabel: "YORÙBÁ",
    allPillars: "Gbogbo Apá",
    askAiLabel: "1. Béèrè AI",
    newsLabel: "2. Ìròyìn",
    marketLabel: "3. Ọjà",
    mediaLabel: "4. Orin & TV",
    localLabel: "5. Agbègbè",
    sosLabel: "6. Pàjáwìrì",
    topAlertsLabel: "Ìkìlọ̀ Pàtàkì",
    shareVibeLabel: "Pín Ìròyìn",
    fullForecastLabel: "Ojú Ọjọ́ Kíkún",
    signUpCta: "Forúkọsílẹ̀ lọ́fẹ̀ẹ́ ní ìṣẹ́jú-àáyá 10 — láti sọ̀rọ̀ àti lo Béèrè AI.",
    signUpFreeBtn: "Forúkọsílẹ̀",
    welcomeBackLabel: "Káàbọ̀ Padà · Ìtẹ̀síwájú",
    continueLabel: "Tẹ̀síwájú",
    dailyIntelLabel: "Àkójọpọ̀ Òní",
    moneyMarketTitle: "Owó & Ọjà",
    askAiTitle: "BÉÈRÈ NAIJA AI · ÌWÁDÌÍ",
    askAiSubtitle: "Béèrè ohunkóhun nípa ìlú rẹ, ìpínlẹ̀ tàbí Nàìjíríà — ìdáhùn, àwòrán & ètò",
    askButtonLabel: "Béèrè",
    commentLabel: "Ọ̀rọ̀",
    commentsLabel: "Àwọn Ọ̀rọ̀",
    signInToComment: "Ìwòran Nìkan · Wọlé láti sọ̀rọ̀",
  },
  IGBO: {
    greetingMorning: "Ụtụtụ ọma",
    greetingAfternoon: "Ehihie ọma",
    greetingEvening: "Mgbede ọma",
    emergencyTitle: "Nọmba Mberede Awa 24/7",
    emergencyVoicePrefix: "Nọmba mberede maka mpaghara gị: Mberede Mba 112, Nchekwa Ụzọ 122.",
    rainSafe: "Ụzọ dị ọcha ugbu a, enweghị oke mmiri ozuzo.",
    rainCarryUmbrella: "Mmiri ozuzo na-abịa n'ime nkeji iri isii — buru nche anwụ ma zere ebe idei mmiri na-eju.",
    roadSafe: "Ọnọdụ nchekwa ụzọ",
    prayerTimesTitle: "Oge Ekpere Mpaghara",
    mosquesTitle: "Ụlọ Alakụba Dị Nso",
    churchesTitle: "Ụlọ Ụka Dị Nso",
    listenLabel: "GEE NTỊ",
    stopLabel: "KWỤSỊ",
    translateLabel: "IGBO",
    allPillars: "Akụkụ Niile",
    askAiLabel: "1. Jụọ AI",
    newsLabel: "2. Akụkọ",
    marketLabel: "3. Ahịa",
    mediaLabel: "4. Egwu & TV",
    localLabel: "5. Obodo",
    sosLabel: "6. Mberede",
    topAlertsLabel: "Ọkwa Dị Mkpa",
    shareVibeLabel: "Kesaa Akụkọ",
    fullForecastLabel: "Ihu Igwe Zuru Ezu",
    signUpCta: "Debanye aha n'efu n'ime sekọnd 10 — iji kwuo okwu ma jiri Jụọ AI.",
    signUpFreeBtn: "Debanye Aha",
    welcomeBackLabel: "Nnọọ Azụ · Nkwado Ụbọchị",
    continueLabel: "Gaa n'ihu",
    dailyIntelLabel: "Nkọwa Taa",
    moneyMarketTitle: "Ego & Ahịa",
    askAiTitle: "JỤỌ NAIJA AI · NCHỌCHA",
    askAiSubtitle: "Jụọ ihe ọ bụla gbasara obodo gị, steeti ma ọ bụ Naịjirịa — azịza, foto & atụmatụ",
    askButtonLabel: "Jụọ & Nyochaa",
    commentLabel: "Okwu",
    commentsLabel: "Okwu",
    signInToComment: "Nlele Naanị · Banye iji kwuo okwu",
  },
};

export function tStrings(lang: LangMode): LocalizedStrings {
  return DICT[lang] ?? DICT.EN;
}

export function getRegionalDialects(state: string): string[] {
  const s = (state || "").toLowerCase();
  if (/kano|katsina|sokoto|kebbi|zamfara|jigawa|kaduna/.test(s)) return ["Hausa", "Fulfulde", "English", "Pidgin"];
  if (/borno|yobe/.test(s)) return ["Kanuri", "Hausa", "Fulfulde", "English"];
  if (/adamawa|bauchi|gombe|taraba/.test(s)) return ["Hausa", "Fulfulde", "Jukun", "English"];
  if (/benue/.test(s)) return ["Tiv", "Idoma", "Igede", "Pidgin", "English"];
  if (/kogi/.test(s)) return ["Igala", "Ebira", "Yoruba (Okun)", "English"];
  if (/kwara/.test(s)) return ["Yoruba", "Nupe", "Bariba", "Hausa", "English"];
  if (/niger/.test(s)) return ["Nupe", "Gbagyi", "Hausa", "English"];
  if (/abuja|fct|nasarawa|plateau/.test(s)) return ["Gbagyi", "Hausa", "Berom", "Pidgin", "English"];
  if (/lagos|ogun|oyo|osun|ondo|ekiti/.test(s)) return ["Yoruba", "Pidgin", "Hausa", "Igbo", "English"];
  if (/anambra|enugu|imo|abia|ebonyi/.test(s)) return ["Igbo", "Pidgin", "English"];
  if (/edo/.test(s)) return ["Edo (Bini)", "Esan", "Pidgin", "English"];
  if (/delta/.test(s)) return ["Urhobo", "Isoko", "Ijaw", "Igbo (Anioma)", "Pidgin"];
  if (/rivers|bayelsa/.test(s)) return ["Ijaw", "Ikwerre", "Pidgin", "English"];
  if (/akwa ibom|cross river/.test(s)) return ["Ibibio", "Efik", "Annang", "Pidgin", "English"];
  return ["English", "Pidgin", "Hausa", "Yoruba", "Igbo"];
}
