import { NextRequest, NextResponse } from "next/server";
import { createBoundedCache, resilientFetchText } from "@/lib/resilient-fetch";

const instCache = createBoundedCache<Record<string, unknown>>(60, 1800_000);

function yyyymmdd(daysAgo: number): string {
  const d = new Date(Date.now() - daysAgo * 86_400_000);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}${m}${day}`;
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat") || "6.5244");
  const lng = parseFloat(searchParams.get("lng") || "3.3792");
  const state = (searchParams.get("state") || "Nigeria").replace(/\s+state$/i, "").trim();

  const cacheKey = `${lat.toFixed(2)}:${lng.toFixed(2)}:${state.toLowerCase()}`;
  const hit = instCache.get(cacheKey);
  if (hit) return NextResponse.json(hit);

  const start = yyyymmdd(5);
  const end = yyyymmdd(2);

  const [rwReportsRaw, rwJobsRaw, wbGdpRaw, wbInfRaw, nasaRaw] = await Promise.allSettled([
    resilientFetchText(
      `https://api.reliefweb.int/v1/reports?appname=naija-pulse-os&filter[field]=country.name&filter[value]=Nigeria&limit=4&fields[include][]=title&fields[include][]=url&fields[include][]=date.created&fields[include][]=source.name`,
      undefined,
      4000,
      1
    ),
    resilientFetchText(
      `https://api.reliefweb.int/v1/jobs?appname=naija-pulse-os&filter[field]=country.name&filter[value]=Nigeria&limit=4&fields[include][]=title&fields[include][]=url&fields[include][]=source.name`,
      undefined,
      4000,
      1
    ),
    resilientFetchText(
      `https://api.worldbank.org/v2/country/NGA/indicator/NY.GDP.MKTP.KD.ZG?format=json&mrv=1`,
      undefined,
      3500,
      1
    ),
    resilientFetchText(
      `https://api.worldbank.org/v2/country/NGA/indicator/FP.CPI.TOTL.ZG?format=json&mrv=1`,
      undefined,
      3500,
      1
    ),
    resilientFetchText(
      `https://power.larc.nasa.gov/api/temporal/daily/point?parameters=ALLSKY_SFC_SW_DWN,T2M,PRECTOTCORR&community=AG&longitude=${lng}&latitude=${lat}&start=${start}&end=${end}&format=JSON`,
      undefined,
      4500,
      1
    ),
  ]);

  const reliefReports: Array<{ title: string; url: string; source: string; date: string }> = [];
  if (rwReportsRaw.status === "fulfilled") {
    try {
      const j = JSON.parse(rwReportsRaw.value) as {
        data?: Array<{ fields?: { title?: string; url?: string; date?: { created?: string }; source?: Array<{ name?: string }> } }>;
      };
      for (const item of j.data ?? []) {
        if (item.fields?.title && item.fields?.url) {
          reliefReports.push({
            title: item.fields.title,
            url: item.fields.url,
            source: item.fields.source?.[0]?.name || "UN ReliefWeb",
            date: (item.fields.date?.created || "").slice(0, 10),
          });
        }
      }
    } catch {}
  }

  const ngoJobs: Array<{ title: string; url: string; org: string }> = [];
  if (rwJobsRaw.status === "fulfilled") {
    try {
      const j = JSON.parse(rwJobsRaw.value) as {
        data?: Array<{ fields?: { title?: string; url?: string; source?: Array<{ name?: string }> } }>;
      };
      for (const item of j.data ?? []) {
        if (item.fields?.title && item.fields?.url) {
          ngoJobs.push({
            title: item.fields.title,
            url: item.fields.url,
            org: item.fields.source?.[0]?.name || "NGO Partner",
          });
        }
      }
    } catch {}
  }

  let gdpGrowthPct: number | null = null;
  let gdpYear = "";
  if (wbGdpRaw.status === "fulfilled") {
    try {
      const arr = JSON.parse(wbGdpRaw.value) as [unknown, Array<{ value?: number; date?: string }>];
      if (arr?.[1]?.[0]?.value != null) {
        gdpGrowthPct = Number(arr[1][0].value.toFixed(2));
        gdpYear = arr[1][0].date || "";
      }
    } catch {}
  }

  let inflationPct: number | null = null;
  let inflationYear = "";
  if (wbInfRaw.status === "fulfilled") {
    try {
      const arr = JSON.parse(wbInfRaw.value) as [unknown, Array<{ value?: number; date?: string }>];
      if (arr?.[1]?.[0]?.value != null) {
        inflationPct = Number(arr[1][0].value.toFixed(1));
        inflationYear = arr[1][0].date || "";
      }
    } catch {}
  }

  let nasaSolarKwh: number | null = null;
  let nasaTempC: number | null = null;
  let nasaRainMm: number | null = null;
  if (nasaRaw.status === "fulfilled") {
    try {
      const nj = JSON.parse(nasaRaw.value) as {
        properties?: {
          parameter?: {
            ALLSKY_SFC_SW_DWN?: Record<string, number>;
            T2M?: Record<string, number>;
            PRECTOTCORR?: Record<string, number>;
          };
        };
      };
      const p = nj.properties?.parameter;
      const validVal = (rec?: Record<string, number>) => {
        if (!rec) return null;
        const vals = Object.values(rec).filter((v) => typeof v === "number" && v > -900);
        return vals.length > 0 ? Number(vals[vals.length - 1].toFixed(2)) : null;
      };
      nasaSolarKwh = validVal(p?.ALLSKY_SFC_SW_DWN);
      nasaTempC = validVal(p?.T2M);
      nasaRainMm = validVal(p?.PRECTOTCORR);
    } catch {}
  }

  const payload = {
    state,
    reliefReports,
    ngoJobs,
    worldBank: { gdpGrowthPct, gdpYear, inflationPct, inflationYear },
    nasaPower: { solarKwhM2Day: nasaSolarKwh, tempC: nasaTempC, rainMmDay: nasaRainMm },
    updatedAt: new Date().toISOString(),
  };
  instCache.set(cacheKey, payload);
  return NextResponse.json(payload);
}
