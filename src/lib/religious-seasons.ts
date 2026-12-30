import Holidays from "date-holidays";

export interface ReligiousSeasonInfo {
  badge: string;
  title: string;
  tradition: "CHRISTIAN" | "MUSLIM" | "TRADITIONAL" | "CIVIC";
  message: string;
  upcoming: Array<{ name: string; date: string; daysLeft: number; type: string }>;
}

function getHijriMonthDay(now: Date): { month: number; day: number; monthName: string } {
  try {
    const parts = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
      month: "numeric",
      day: "numeric",
      timeZone: "Africa/Lagos",
    }).formatToParts(now);
    const monthName = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
      month: "long",
      timeZone: "Africa/Lagos",
    }).format(now);
    const month = parseInt(parts.find((p) => p.type === "month")?.value || "1", 10);
    const day = parseInt(parts.find((p) => p.type === "day")?.value || "1", 10);
    return { month, day, monthName };
  } catch {
    return { month: 1, day: 1, monthName: "Hijri" };
  }
}

export function getActiveReligiousAndCulturalSeason(now = new Date()): ReligiousSeasonInfo {
  const hd = new Holidays("NG");
  const year = now.getFullYear();
  const allHolidays = [...hd.getHolidays(year), ...hd.getHolidays(year + 1)];

  const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const upcoming = allHolidays
    .map((h) => {
      const d = new Date(h.date);
      const dMid = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
      const daysLeft = Math.round((dMid - todayMidnight) / 86_400_000);
      return {
        name: h.name,
        date: d.toLocaleDateString("en-NG", { month: "short", day: "numeric" }),
        daysLeft,
        type: h.type || "public",
      };
    })
    .filter((h) => h.daysLeft >= 0 && h.daysLeft <= 120)
    .sort((a, b) => a.daysLeft - b.daysLeft)
    .slice(0, 4);

  // 1. Check exact holiday today or within 2 days
  const immediate = upcoming.find((u) => u.daysLeft <= 2);
  if (immediate) {
    const isMuslim = /eid|id el|maulud|ramadan|hijra/i.test(immediate.name);
    const isChristian = /christmas|boxing|easter|good friday/i.test(immediate.name);
    return {
      badge: isMuslim ? `🌙 ${immediate.name}` : isChristian ? `✝️ ${immediate.name}` : `🇳🇬 ${immediate.name}`,
      title: immediate.daysLeft === 0 ? `${immediate.name} Today` : `${immediate.name} in ${immediate.daysLeft}d`,
      tradition: isMuslim ? "MUSLIM" : isChristian ? "CHRISTIAN" : "CIVIC",
      message:
        immediate.daysLeft === 0
          ? `Happy ${immediate.name} across Nigeria! Check bank/market holiday hours and community events.`
          : `${immediate.name} arrives on ${immediate.date} — plan travel, family visits, and market shopping early.`,
      upcoming,
    };
  }

  // 2. Check Islamic Hijri Seasons (Ramadan, Dhul Hijjah, Shawwal, Maulid)
  const hijri = getHijriMonthDay(now);
  if (hijri.month === 9) {
    return {
      badge: `🌙 Ramadan Day ${hijri.day}`,
      title: `Ramadan Mubarak · Day ${hijri.day}`,
      tradition: "MUSLIM",
      message: `Blessed month of fasting, charity (Zakat), and evening Iftar peace across Nigeria.`,
      upcoming,
    };
  }
  if (hijri.month === 12 && hijri.day <= 13) {
    return {
      badge: `🕋 Dhul Hijjah · Day ${hijri.day}`,
      title: "Dhul Hijjah & Eid al-Adha Season",
      tradition: "MUSLIM",
      message: "Sacred days of Hajj, reflection, and Eid al-Adha sacrifice & hospitality.",
      upcoming,
    };
  }

  // 3. Check Christian Yuletide / Lent / Easter Seasons
  const m = now.getMonth() + 1;
  const d = now.getDate();
  if ((m === 12 && d >= 20) || (m === 1 && d <= 5)) {
    return {
      badge: "🎄 Yuletide & New Year Season",
      title: "Christmas Octave & New Year Crossover",
      tradition: "CHRISTIAN",
      message: "Season of thanksgiving, family homecomings, Detty December & crossover services across Nigeria.",
      upcoming,
    };
  }

  const easterObj = allHolidays.find((h) => /good friday/i.test(h.name));
  if (easterObj) {
    const gfDays = Math.round((new Date(easterObj.date).getTime() - todayMidnight) / 86_400_000);
    if (gfDays > 0 && gfDays <= 46) {
      return {
        badge: "✝️ Lenten & Easter Season",
        title: gfDays <= 7 ? "Holy Week" : "Season of Lent",
        tradition: "CHRISTIAN",
        message: "Time of reflection, fasting, charity, and preparation for Good Friday & Easter.",
        upcoming,
      };
    }
  }

  // 4. Nigerian Traditional & Cultural Seasons
  if (m >= 8 && m <= 10) {
    return {
      badge: "🌾 New Yam & Harvest Season",
      title: "Iri Ji / Ofala & Harvest Festivals",
      tradition: "TRADITIONAL",
      message: "Communities celebrate the new harvest, Ofala festivals, and cultural thanksgiving.",
      upcoming,
    };
  }

  return {
    badge: `🌙 ${hijri.monthName} · Harmony`,
    title: "Shared Faith & Civic Harmony",
    tradition: "CIVIC",
    message: upcoming[0]
      ? `Next national holiday: ${upcoming[0].name} (${upcoming[0].date}, in ${upcoming[0].daysLeft}d).`
      : "Peaceful civic & community rhythm across Nigeria.",
    upcoming,
  };
}
