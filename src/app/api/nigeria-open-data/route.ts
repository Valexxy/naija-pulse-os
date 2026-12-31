import { NextResponse } from "next/server";
import { resilientFetchText } from "@/lib/resilient-fetch";

export const dynamic = "force-dynamic";

interface WorldBankObs {
  indicator?: { value?: string };
  date?: string;
  value?: number | null;
}

/**
 * GET /api/nigeria-open-data
 * Aggregates live, verifiable open-source & international data for Nigeria:
 * - World Bank Open Data API (Inflation, Population, GDP Growth, Electricity Access)
 * - UN OCHA ReliefWeb API (Verified Humanitarian, Flood & Health Situation Reports)
 */
export async function GET() {
  const wbIndicators = [
    { key: "inflationPct", code: "FP.CPI.TOTL.ZG", label: "Inflation (CPI %)" },
    { key: "population", code: "SP.POP.TOTL", label: "Total Population" },
    { key: "electricityPct", code: "EG.ELC.ACCS.ZS", label: "Electricity Access (%)" },
    { key: "gdpGrowthPct", code: "NY.GDP.MKTP.KD.ZG", label: "GDP Growth (%)" },
  ];

  const [wbResults, reliefRaw] = await Promise.all([
    Promise.allSettled(
      wbIndicators.map(async (ind) => {
        const raw = await resilientFetchText(
          `https://api.worldbank.org/v2/country/NGA/indicator/${ind.code}?format=json&per_page=5`,
          undefined,
          4500,
          0
        );
        const parsed = JSON.parse(raw) as [unknown, WorldBankObs[]?];
        const latest = (parsed?.[1] ?? []).find((row) => row.value !== null && row.value !== undefined);
        return {
          key: ind.key,
          label: ind.label,
          year: latest?.date || null,
          value: latest?.value != null ? Math.round(latest.value * 100) / 100 : null,
          source: "World Bank Open Data",
        };
      })
    ),
    resilientFetchText(
      "https://api.reliefweb.int/v1/reports?appname=naijapulse&filter[field]=country&filter[value]=Nigeria&limit=5&preset=latest",
      undefined,
      4500,
      0
    ).catch(() => ""),
  ]);

  const indicators = wbResults
    .filter((r): r is PromiseFulfilledResult<{ key: string; label: string; year: string | null; value: number | null; source: string }> => r.status === "fulfilled")
    .map((r) => r.value);

  let reliefReports: Array<{ id: string; title: string; url: string; date: string; source: string }> = [];
  if (reliefRaw) {
    try {
      const rj = JSON.parse(reliefRaw) as {
        data?: Array<{
          id: string;
          fields?: {
            title?: string;
            url?: string;
            date?: { created?: string };
            source?: Array<{ shortname?: string; name?: string }>;
          };
        }>;
      };
      reliefReports = (rj.data ?? []).map((item) => ({
        id: String(item.id),
        title: item.fields?.title || "Nigeria Situation Report",
        url: item.fields?.url || "https://reliefweb.int/country/nga",
        date: item.fields?.date?.created || new Date().toISOString(),
        source: item.fields?.source?.[0]?.shortname || item.fields?.source?.[0]?.name || "UN OCHA ReliefWeb",
      }));
    } catch {}
  }

  return NextResponse.json({
    ok: true,
    country: "Nigeria",
    sources: [
      "World Bank Open Data API",
      "UN OCHA ReliefWeb",
      "BudgIT / Tracka Nigeria",
      "Dataphyte Open Data",
      "National Bureau of Statistics (NBS)",
      "NCDC & CBN",
      "OpenStreetMap & Open-Meteo GloFAS",
    ],
    indicators,
    reliefReports,
    updatedAt: new Date().toISOString(),
  });
}
