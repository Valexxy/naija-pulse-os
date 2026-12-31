import { NextResponse } from "next/server";
import { NIGERIA_37_STATES, stateToSlug } from "@/lib/nigeria-states";

export const dynamic = "force-dynamic";

export async function GET() {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://naija-pulse-os.onrender.com";
  const stateLinks = NIGERIA_37_STATES.map(
    (s) => `- [${s.name} (${s.capital})](${baseUrl}/states/${stateToSlug(s.name)})`
  ).join("\n");

  const body = `# Naija Pulse OS

> Open-source, real-time Nigerian intelligence platform covering all 36 States + FCT Abuja and 774 LGAs: village market-day cycles, town transit & power guides, live FX, weather/solar telemetry, local news, and multilingual AI Digital Twin (English, Nigerian Pidgin, Hausa, Yorùbá, Igbo).

## Key Pages
- [Home Mission Control](${baseUrl}/)
- [37-State Village & Town Directory](${baseUrl}/states)
- [Telemetry Dashboard](${baseUrl}/dashboard)
- [Labs & Studio](${baseUrl}/labs)
- [Partners & Grants](${baseUrl}/partners)

## State Encyclopedia & Visitor Guides
${stateLinks}
`;

  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
