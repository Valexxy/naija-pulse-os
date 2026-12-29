import { NextRequest, NextResponse } from "next/server";
import {
  fetchNigeriaSectorFeeds,
  invalidateSectorCache,
  type SectorKind,
} from "@/lib/nigeria-sector-feeds";

export const dynamic = "force-dynamic";

/**
 * GET /api/sector-feeds?sector=ALL|GOV|NGO|PRIVATE&state=Lagos&q=...&refresh=1
 * Real-time open-source connector (rss-parser + cheerio + p-limit) across
 * Nigerian Government (.gov.ng, CBN, NCDC, NEMA, NIMC, INEC, State Govs),
 * NGOs (ReliefWeb, BudgIT, SERAP, Yiaga, UNICEF Nigeria), and Private Sector
 * (NGX, Nairametrics, BusinessDay, TechCabal, Banks & Telecoms).
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const rawSector = (searchParams.get("sector") || "ALL").toUpperCase();
  const sector: SectorKind | "ALL" =
    rawSector === "GOV" || rawSector === "NGO" || rawSector === "PRIVATE"
      ? rawSector
      : "ALL";
  const state = (searchParams.get("state") || "Nigeria").trim();
  const q = (searchParams.get("q") || "").trim();
  const refresh = searchParams.get("refresh") === "1";

  if (refresh) {
    invalidateSectorCache();
  }

  const data = await fetchNigeriaSectorFeeds({
    sector,
    state,
    query: q,
    refresh,
  });

  return NextResponse.json({
    ok: true,
    sector,
    state,
    engine: "rss-parser + cheerio + p-limit + reliefweb",
    ...data,
  });
}
