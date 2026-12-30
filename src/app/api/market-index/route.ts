import { NextRequest, NextResponse } from "next/server";
import { getIntelDb } from "@/lib/intel-db";

export const dynamic = "force-dynamic";

export interface MarketPriceEntry {
  id: string;
  item: string;
  priceNgn: number;
  unit: string;
  town: string;
  state: string;
  updatedAt: string;
  ts: number;
}

const priceStore: MarketPriceEntry[] = [
  {
    id: "mp-1",
    item: "PMS Petrol",
    priceNgn: 1050,
    unit: "per litre",
    town: "Onitsha",
    state: "Anambra",
    updatedAt: new Date(Date.now() - 18 * 60_000).toISOString(),
    ts: Date.now() - 18 * 60_000,
  },
  {
    id: "mp-2",
    item: "Local Rice (50kg)",
    priceNgn: 82000,
    unit: "bag",
    town: "Ikeja",
    state: "Lagos",
    updatedAt: new Date(Date.now() - 42 * 60_000).toISOString(),
    ts: Date.now() - 42 * 60_000,
  },
  {
    id: "mp-3",
    item: "City Bus / Keke Drop",
    priceNgn: 300,
    unit: "short drop",
    town: "Wuse II",
    state: "FCT Abuja",
    updatedAt: new Date(Date.now() - 55 * 60_000).toISOString(),
    ts: Date.now() - 55 * 60_000,
  },
];

export async function GET() {
  let usdNgn: number | null = null;
  let gbpNgn: number | null = null;
  let eurNgn: number | null = null;

  try {
    const erKey = process.env.EXCHANGERATE_API_KEY;
    const fxUrl = erKey
      ? `https://v6.exchangerate-api.com/v6/${encodeURIComponent(erKey)}/latest/USD`
      : "https://open.er-api.com/v6/latest/USD";
    const res = await fetch(fxUrl, {
      signal: AbortSignal.timeout(4000),
    });
    if (res.ok) {
      const data = (await res.json()) as {
        rates?: { NGN?: number; GBP?: number; EUR?: number };
        conversion_rates?: { NGN?: number; GBP?: number; EUR?: number };
      };
      const r = data.conversion_rates || data.rates;
      const ngn = r?.NGN;
      const gbp = r?.GBP;
      const eur = r?.EUR;
      if (ngn) {
        usdNgn = Number(ngn.toFixed(2));
        if (gbp) gbpNgn = Number((ngn / gbp).toFixed(2));
        if (eur) eurNgn = Number((ngn / eur).toFixed(2));
      }
    }
  } catch {
    // ignore
  }

  const db = getIntelDb();
  const countRow = db.prepare("SELECT COUNT(*) as c FROM market_prices_intel").get() as { c: number };
  if (countRow.c === 0) {
    const ins = db.prepare(
      "INSERT OR IGNORE INTO market_prices_intel (id, item, price_ngn, unit, town, state, updated_at, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    );
    for (const p of priceStore) {
      ins.run(p.id, p.item, p.priceNgn, p.unit, p.town, p.state, p.updatedAt, p.ts);
    }
  }
  const rows = db
    .prepare("SELECT * FROM market_prices_intel ORDER BY ts DESC LIMIT 16")
    .all() as Array<{
    id: string;
    item: string;
    price_ngn: number;
    unit: string;
    town: string;
    state: string;
    updated_at: string;
    ts: number;
  }>;

  return NextResponse.json({
    fx: { usdNgn, gbpNgn, eurNgn },
    prices: rows.map((r) => ({
      id: r.id,
      item: r.item,
      priceNgn: r.price_ngn,
      unit: r.unit,
      town: r.town,
      state: r.state,
      updatedAt: r.updated_at,
      ts: r.ts,
    })),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as Partial<MarketPriceEntry>;
    if (!body.item?.trim() || typeof body.priceNgn !== "number" || body.priceNgn <= 0) {
      return NextResponse.json({ error: "Invalid price entry" }, { status: 400 });
    }
    const entry: MarketPriceEntry = {
      id: `mp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      item: body.item.trim().slice(0, 60),
      priceNgn: Math.round(body.priceNgn),
      unit: (body.unit ?? "unit").trim().slice(0, 24),
      town: (body.town ?? "Nigeria").trim(),
      state: (body.state ?? "Nigeria").trim(),
      updatedAt: new Date().toISOString(),
      ts: Date.now(),
    };
    const db = getIntelDb();
    db.prepare(
      "INSERT INTO market_prices_intel (id, item, price_ngn, unit, town, state, updated_at, ts) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
    ).run(entry.id, entry.item, entry.priceNgn, entry.unit, entry.town, entry.state, entry.updatedAt, entry.ts);
    return NextResponse.json({ ok: true, entry });
  } catch {
    return NextResponse.json({ error: "Bad JSON" }, { status: 400 });
  }
}
