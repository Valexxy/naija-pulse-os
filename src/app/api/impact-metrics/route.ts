import { NextResponse } from "next/server";
import { getIntelDb } from "@/lib/intel-db";
import { NIGERIA_STATES_LGAS } from "@/lib/nigeria-states-lgas";

export async function GET() {
  const totalStates = NIGERIA_STATES_LGAS.length;
  const totalLgas = NIGERIA_STATES_LGAS.reduce((acc, s) => acc + s.lgas.length, 0);

  let registeredUsers = 0;
  let verifiedClaims = 0;
  let marketPriceRecords = 0;
  let registeredBusinesses = 0;

  try {
    const db = getIntelDb();
    const uRow = db.prepare("SELECT COUNT(*) as c FROM users").get() as { c?: number } | undefined;
    const gRow = db.prepare("SELECT COUNT(*) as c FROM ground_truth_intel").get() as { c?: number } | undefined;
    const mRow = db.prepare("SELECT COUNT(*) as c FROM market_prices_intel").get() as { c?: number } | undefined;
    const bRow = db.prepare("SELECT COUNT(*) as c FROM businesses_directory").get() as { c?: number } | undefined;

    registeredUsers = Number(uRow?.c ?? 0);
    verifiedClaims = Number(gRow?.c ?? 0);
    marketPriceRecords = Number(mRow?.c ?? 0);
    registeredBusinesses = Number(bRow?.c ?? 0);
  } catch {
    // Fallback to zero counts if DB not yet initialized
  }

  return NextResponse.json({
    ok: true,
    auditedAt: new Date().toISOString(),
    coverage: {
      totalStates,
      totalLgas,
      languages: ["English", "Nigerian Pidgin", "Hausa", "Yoruba", "Igbo"],
    },
    traction: {
      registeredUsers,
      verifiedClaims,
      marketPriceRecords,
      registeredBusinesses,
    },
  });
}
