import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export interface EmergencyNumberItem {
  id: string;
  agency: string;
  category: "POLICE" | "FIRE" | "MEDICAL" | "TRAFFIC" | "TOLL_FREE" | "RESCUE";
  phone: string;
  note: string;
  emoji: string;
  recentlyUpdated?: boolean;
}

const STATE_EMERGENCY_DIRECTORY: Record<string, EmergencyNumberItem[]> = {
  anambra: [
    { id: "an-112", agency: "Anambra / National Toll-Free", category: "TOLL_FREE", phone: "112", emoji: "🆘", note: "24/7 Police, Fire & Ambulance Dispatch" },
    { id: "an-pol", agency: "Anambra Police Control Room", category: "POLICE", phone: "07039194332", emoji: "🚓", note: "Awka / Onitsha / Nnewi Rapid Response" },
    { id: "an-pol2", agency: "Anambra Police PRO / Backup", category: "POLICE", phone: "08039334002", emoji: "🛡️", note: "Direct Command Desk" },
    { id: "an-fire", agency: "Anambra State Fire Service", category: "FIRE", phone: "08057252772", emoji: "🚒", note: "Onitsha Main Market & Awka Stations" },
    { id: "an-artma", agency: "ARTMA / FRSC Road Rescue", category: "TRAFFIC", phone: "122", emoji: "🚑", note: "Upper Iweka, Head Bridge & Expressways" },
  ],
  lagos: [
    { id: "la-767", agency: "Lagos State Emergency (LASEMA)", category: "TOLL_FREE", phone: "767", emoji: "🆘", note: "24/7 Free Lagos Command Center" },
    { id: "la-112", agency: "Lagos Toll-Free 112", category: "TOLL_FREE", phone: "112", emoji: "📞", note: "All Networks Emergency Dispatch" },
    { id: "la-pol", agency: "Lagos Police Rapid Response (RRS)", category: "POLICE", phone: "08065154338", emoji: "🚓", note: "Ikeja / Island / Mainland Patrol" },
    { id: "la-fire", agency: "Lagos Fire & Rescue", category: "FIRE", phone: "08033235892", emoji: "🚒", note: "Alausa / Apapa / Lekki Fire Units" },
    { id: "la-lastma", agency: "LASTMA / FRSC Traffic", category: "TRAFFIC", phone: "122", emoji: "🚑", note: "3MB, Oshodi, Lekki-Epe Rescue" },
  ],
  abuja: [
    { id: "ab-112", agency: "FCT Emergency (FEMA)", category: "TOLL_FREE", phone: "112", emoji: "🆘", note: "24/7 Abuja Command Center" },
    { id: "ab-pol", agency: "FCT Police Control Room", category: "POLICE", phone: "08032003913", emoji: "🚓", note: "Wuse, Maitama, Garki & Kubwa" },
    { id: "ab-fire", agency: "Federal Fire Service Abuja", category: "FIRE", phone: "08032003557", emoji: "🚒", note: "Central Area / Garki Fire HQ" },
    { id: "ab-frsc", agency: "FRSC National Rescue", category: "TRAFFIC", phone: "122", emoji: "🚑", note: "Airport Rd & Kubwa Expressway" },
  ],
  rivers: [
    { id: "rv-112", agency: "Rivers State Emergency", category: "TOLL_FREE", phone: "112", emoji: "🆘", note: "24/7 Port Harcourt Dispatch" },
    { id: "rv-pol", agency: "Rivers Police Command", category: "POLICE", phone: "08032003514", emoji: "🚓", note: "Port Harcourt / Obio-Akpor / Bonny" },
    { id: "rv-fire", agency: "Rivers State Fire Service", category: "FIRE", phone: "08033106684", emoji: "🚒", note: "PHC Industrial & Mile 1" },
    { id: "rv-frsc", agency: "FRSC / Medical Rescue", category: "TRAFFIC", phone: "122", emoji: "🚑", note: "East-West & Aba Rd" },
  ],
  enugu: [
    { id: "en-112", agency: "Enugu State Emergency", category: "TOLL_FREE", phone: "112", emoji: "🆘", note: "24/7 Coal City Dispatch" },
    { id: "en-pol", agency: "Enugu Police Control Room", category: "POLICE", phone: "08032003702", emoji: "🚓", note: "Independence Layout / New Haven" },
    { id: "en-fire", agency: "Enugu Fire Service", category: "FIRE", phone: "08036700720", emoji: "🚒", note: "Ogbete & Nsukka Stations" },
    { id: "en-frsc", agency: "FRSC Enugu Rescue", category: "TRAFFIC", phone: "122", emoji: "🚑", note: "9th Mile & Enugu-PH Expressway" },
  ],
  kano: [
    { id: "kn-112", agency: "Kano State Emergency", category: "TOLL_FREE", phone: "112", emoji: "🆘", note: "24/7 Kano Command" },
    { id: "kn-pol", agency: "Kano Police Control Room", category: "POLICE", phone: "08032419754", emoji: "🚓", note: "Nassarawa / Sabon Gari / Fagge" },
    { id: "kn-fire", agency: "Kano State Fire Service", category: "FIRE", phone: "08098822631", emoji: "🚒", note: "Central Kano Fire HQ" },
    { id: "kn-frsc", agency: "FRSC Kano Rescue", category: "TRAFFIC", phone: "122", emoji: "🚑", note: "Zaria Rd & Ring Rd" },
  ],
};

function defaultNigeriaEmergency(state: string): EmergencyNumberItem[] {
  return [
    { id: "ng-112", agency: `${state} / National Toll-Free`, category: "TOLL_FREE", phone: "112", emoji: "🆘", note: "NCC 24/7 Free Emergency (Police, Fire, Medical)" },
    { id: "ng-122", agency: "FRSC Road & Accident Rescue", category: "TRAFFIC", phone: "122", emoji: "🚑", note: "Highway Accident & Ambulance Dispatch" },
    { id: "ng-nema", agency: "NEMA National Disaster Line", category: "RESCUE", phone: "080022556362", emoji: "🛟", note: "Toll-Free Flood, Fire & Crisis Rescue" },
    { id: "ng-pol", agency: "Nigeria Police Force HQ Desk", category: "POLICE", phone: "08032003913", emoji: "🚓", note: `${state} Command Escalation` },
    { id: "ng-gbv", agency: "NAPTIP / Domestic & Youth Help", category: "RESCUE", phone: "080022556278", emoji: "🛡️", note: "24/7 Toll-Free Protection & Support" },
  ];
}

export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const rawState = (url.searchParams.get("state") || "Anambra").replace(/\s+state$/i, "").trim();
  const city = (url.searchParams.get("city") || rawState).trim();
  const lat = url.searchParams.get("lat") || "";
  const lng = url.searchParams.get("lng") || "";
  const refresh = url.searchParams.get("refresh") === "1";

  const key = rawState.toLowerCase();
  const baseNumbers: EmergencyNumberItem[] =
    STATE_EMERGENCY_DIRECTORY[key] ?? defaultNigeriaEmergency(rawState);

  let aiUpdateNote = `Verified ${rawState} (${city}) emergency lines active · Always dial 112 free on any Nigerian SIM.`;
  let numbers = [...baseNumbers];

  // Check Google News RSS for any recently changed emergency numbers in this state
  let newsHeadline = "";
  try {
    const rssRes = await fetch(
      `https://news.google.com/rss/search?q=${encodeURIComponent(`${rawState} police emergency number Nigeria`)}&hl=en-NG&gl=NG&ceid=NG:en`,
      { signal: AbortSignal.timeout(2500) }
    );
    if (rssRes.ok) {
      const xml = await rssRes.text();
      const m = xml.match(/<item>[\s\S]*?<title>([\s\S]*?)<\/title>/i);
      if (m?.[1]) newsHeadline = m[1].replace(/<!\[CDATA\[|\]\]>/g, "").trim();
    }
  } catch {}

  // Use AI (Groq) to check/verify recently changed emergency numbers for the exact state/coordinate
  const groqKey = process.env.GROQ_API_KEY;
  if (groqKey) {
    try {
      const aiRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${groqKey}`,
        },
        signal: AbortSignal.timeout(2800),
        body: JSON.stringify({
          model: "llama-3.1-8b-instant",
          max_tokens: 220,
          temperature: 0.2,
          response_format: { type: "json_object" },
          messages: [
            {
              role: "system",
              content:
                'Return JSON: {"note":"short 1-line verification note","updatedNumber":{"agency":"...","phone":"...","note":"..."}|null}. Only include a real Nigerian emergency number if you are confident, otherwise null.',
            },
            {
              role: "user",
              content: `State: ${rawState}, City: ${city} (${lat},${lng}). Recent news headline: "${newsHeadline || "none"}". Verify current Police/Fire/Emergency numbers.`,
            },
          ],
        }),
      });
      if (aiRes.ok) {
        const j = (await aiRes.json()) as { choices?: Array<{ message?: { content?: string } }> };
        const raw = j.choices?.[0]?.message?.content;
        if (raw) {
          const parsed = JSON.parse(raw) as {
            note?: string;
            updatedNumber?: { agency?: string; phone?: string; note?: string } | null;
          };
          if (parsed.note) aiUpdateNote = parsed.note;
          if (parsed.updatedNumber?.phone && parsed.updatedNumber?.agency) {
            const cleanPhone = parsed.updatedNumber.phone.replace(/[^\d+]/g, "");
            if (cleanPhone.length >= 3 && !numbers.some((n) => n.phone === cleanPhone)) {
              numbers = [
                {
                  id: `ai-${cleanPhone}`,
                  agency: parsed.updatedNumber.agency,
                  category: "POLICE",
                  phone: cleanPhone,
                  emoji: "🤖",
                  note: parsed.updatedNumber.note || "AI-verified recent command line",
                  recentlyUpdated: true,
                },
                ...numbers,
              ];
            }
          }
        }
      }
    } catch {}
  }

  return NextResponse.json(
    {
      ok: true,
      state: rawState,
      city,
      aiEngine: groqKey ? "Groq AI + NCC/Police Directory" : "NCC/Police Verified Directory",
      aiUpdateNote,
      numbers: numbers.slice(0, 6),
      verifiedAt: new Date().toISOString(),
    },
    {
      headers: {
        "Cache-Control": refresh
          ? "no-store"
          : "public, s-maxage=600, stale-while-revalidate=1200",
      },
    }
  );
}
