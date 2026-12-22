import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export interface TrendingProduct {
  id: string;
  name: string;
  brand: string;
  description: string;
  image: string;
  category: string;
  rating: number;
  stock: number;
  usdPrice: number;
  ngnPrice: number;
  platformPrices: {
    localMarketNgn: number;
    jumiaEstNgn: number;
    kongaEstNgn: number;
    globalUsd: number;
  };
  region: "NIGERIA" | "AFRICA" | "GLOBAL";
  trendTag: string;
}

const DUMMY_CAT_MAP: Record<string, string> = {
  PHONES: "smartphones",
  LAPTOPS: "laptops",
  FASHION: "mens-shirts",
  BEAUTY: "beauty",
  HOME: "home-decoration",
  ACCESSORIES: "mobile-accessories",
};

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const region = (searchParams.get("region") ?? "NIGERIA").toUpperCase();
  const category = (searchParams.get("category") ?? "ALL").toUpperCase();
  const query = (searchParams.get("q") ?? "").trim();

  // Fetch live USD->NGN rate + open-source real product catalogs (DummyJSON + FakeStore)
  // Rotate catalog offset hourly so products don't stay static across days
  const hourSlot = Math.floor(Date.now() / 3_600_000) % 6;
  const dummyCat = DUMMY_CAT_MAP[category];
  const dummyUrl = query
    ? `https://dummyjson.com/products/search?q=${encodeURIComponent(query)}&limit=18`
    : dummyCat
      ? `https://dummyjson.com/products/category/${dummyCat}?limit=16`
      : `https://dummyjson.com/products?limit=18&skip=${hourSlot * 12}&sortBy=rating&order=desc`;

  const [fxRes, dummyRes, fakeRes] = await Promise.allSettled([
    fetch("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(3800), cache: "no-store" }),
    fetch(dummyUrl, { signal: AbortSignal.timeout(4500), cache: "no-store" }),
    fetch("https://fakestoreapi.com/products?limit=12", { signal: AbortSignal.timeout(4500), cache: "no-store" }),
  ]);

  let usdNgn = 1550;
  if (fxRes.status === "fulfilled" && fxRes.value.ok) {
    try {
      const fxj = (await fxRes.value.json()) as { rates?: { NGN?: number } };
      if (fxj.rates?.NGN) usdNgn = fxj.rates.NGN;
    } catch {
      // fallback
    }
  }

  const products: TrendingProduct[] = [];
  const regLabel = (region === "AFRICA" || region === "GLOBAL" ? region : "NIGERIA") as TrendingProduct["region"];

  if (dummyRes.status === "fulfilled" && dummyRes.value.ok) {
    try {
      const dj = (await dummyRes.value.json()) as {
        products?: Array<{
          id: number;
          title?: string;
          brand?: string;
          description?: string;
          thumbnail?: string;
          images?: string[];
          category?: string;
          rating?: number;
          stock?: number;
          price?: number;
        }>;
      };
      for (const p of dj.products ?? []) {
        if (!p.title || !p.price) continue;
        const usd = Number(p.price.toFixed(2));
        const baseNgn = Math.round(usd * usdNgn);
        products.push({
          id: `dj-${p.id}`,
          name: p.title,
          brand: p.brand || "Verified Brand",
          description: p.description || "High-demand consumer product.",
          image: p.thumbnail || p.images?.[0] || "",
          category: (p.category || "GENERAL").toUpperCase(),
          rating: Number((p.rating ?? 4.5).toFixed(1)),
          stock: p.stock ?? 25,
          usdPrice: usd,
          ngnPrice: baseNgn,
          platformPrices: {
            localMarketNgn: Math.round(baseNgn * 0.94),
            jumiaEstNgn: Math.round(baseNgn * 1.06),
            kongaEstNgn: Math.round(baseNgn * 1.04),
            globalUsd: usd,
          },
          region: regLabel,
          trendTag: (p.rating ?? 0) >= 4.5 ? "🔥 HIGH DEMAND" : "📈 TRENDING",
        });
      }
    } catch {
      // ignore
    }
  }

  if ((!query && (category === "ALL" || category === "FASHION" || category === "PHONES")) && fakeRes.status === "fulfilled" && fakeRes.value.ok) {
    try {
      const fj = (await fakeRes.value.json()) as Array<{
        id: number;
        title?: string;
        price?: number;
        description?: string;
        category?: string;
        image?: string;
        rating?: { rate?: number; count?: number };
      }>;
      for (const p of fj ?? []) {
        if (!p.title || !p.price) continue;
        const usd = Number(p.price.toFixed(2));
        const baseNgn = Math.round(usd * usdNgn);
        products.push({
          id: `fs-${p.id}`,
          name: p.title,
          brand: "Global Retail",
          description: p.description || "Popular trending item.",
          image: p.image || "",
          category: (p.category || "RETAIL").toUpperCase(),
          rating: Number((p.rating?.rate ?? 4.3).toFixed(1)),
          stock: p.rating?.count ?? 40,
          usdPrice: usd,
          ngnPrice: baseNgn,
          platformPrices: {
            localMarketNgn: Math.round(baseNgn * 0.92),
            jumiaEstNgn: Math.round(baseNgn * 1.07),
            kongaEstNgn: Math.round(baseNgn * 1.05),
            globalUsd: usd,
          },
          region: regLabel,
          trendTag: "🔥 VIRAL PICK",
        });
      }
    } catch {
      // ignore
    }
  }

  return NextResponse.json(
    {
      region: regLabel,
      category,
      usdNgn: Number(usdNgn.toFixed(2)),
      products: products.slice(0, 18),
    },
    {
      headers: { "Cache-Control": "no-store" },
    }
  );
}
