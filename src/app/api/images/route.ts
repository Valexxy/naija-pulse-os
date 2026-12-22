import { NextRequest, NextResponse } from "next/server";

interface ImageResult {
  url: string;
  alt: string;
  width: number;
  height: number;
  source: "unsplash" | "picsum" | "placeholder";
}

// In production, you could use Unsplash API (free tier: 50 requests/hour)
// For now, we use Picsum Photos (no API key needed) and Unsplash source

const MOCK_LOCATION_IMAGES: Record<string, string> = {
  Onitsha: "https://picsum.photos/seed/onitsha/800/450",
  Lagos: "https://picsum.photos/seed/lagos/800/450",
  Kano: "https://picsum.photos/seed/kano/800/450",
  Aba: "https://picsum.photos/seed/aba/800/450",
  Abuja: "https://picsum.photos/seed/abuja/800/450",
  "river-niger": "https://picsum.photos/seed/niger/800/450",
  "lagos-bridge": "https://picsum.photos/seed/bridge/800/450",
  "aba-market": "https://picsum.photos/seed/market/800/450",
};

// Fetch image from Picsum (random but seeded) or Unsplash source
const fetchImage = async (category: string, location?: string) => {
  // Try location-specific first
  if (location && MOCK_LOCATION_IMAGES[location]) {
    return {
      url: MOCK_LOCATION_IMAGES[location],
      alt: `${location} scene`,
      width: 800,
      height: 450,
      source: "picsum-seeded",
    };
  }

  // Category-based images
  const categoryImages: Record<string, string> = {
    history: "https://picsum.photos/seed/history/800/450",
    geography: "https://picsum.photos/seed/geo/800/450",
    culture: "https://picsum.photos/seed/culture/800/450",
    achievement: "https://picsum.photos/seed/success/800/450",
    wisdom: "https://picsum.photos/seed/wisdom/800/450",
  };

  const baseUrl = categoryImages[category] || categoryImages.wisdom;

  // Use Unsplash source format (no API key needed, rate limited)
  // const unsplashUrl = `https://source.unsplash.com/${category}/800x450`;

  return {
    url: baseUrl,
    alt: `${category} image for Nigeria`,
    width: 800,
    height: 450,
    source: "picsum",
  };
};

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const category = searchParams.get("category") || "wisdom";
  const location = searchParams.get("location") || "";

  try {
    const result = await fetchImage(category, location);

    // Add cache headers for performance
    return NextResponse.json({
      image: result.url,
      alt: result.alt,
      width: result.width,
      height: result.height,
      source: result.source,
    }, {
      headers: {
        "Cache-Control": "public, max-age=300, stale-while-revalidate=60",
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("Failed to fetch image:", error);

    // Fallback placeholder
    return NextResponse.json({
      image: "https://picsum.photos/seed/fallback/800/450?random=123",
      alt: "Nigeria content image",
      width: 800,
      height: 450,
      source: "fallback",
    });
  }
}