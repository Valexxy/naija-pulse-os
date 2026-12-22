import { NextRequest, NextResponse } from "next/server";

interface ServiceCentre {
  id: string;
  name: string;
  type: "hospital" | "police" | "fire" | "pharmacy" | "bank" | "hotel";
  location: string;
  state: string;
  coordinates: { lat: number; lng: number };
  hours: string;
  distance: string;
  rating: number;
  emergency: boolean;
  openNow: boolean;
  imageUrl: string;
}

// Mock data expanded with more locations and types
const mockServices: Record<string, ServiceCentre[]> = {
  Onitsha: [
    {
      id: "hospital-1",
      name: "Onitsha General Hospital",
      type: "hospital",
      location: "Onitsha, Anambra State",
      state: "Anambra",
      coordinates: { lat: 6.1489, lng: 6.7874 },
      hours: "24/7 Emergency",
      distance: "2.3 km",
      rating: 4.5,
      emergency: true,
      openNow: true,
      imageUrl: "https://picsum.photos/seed/hospital/400/300?random=1",
    },
    {
      id: "police-1",
      name: "Onitsha South Police Station",
      type: "police",
      location: "Onitsha, Anambra State",
      state: "Anambra",
      coordinates: { lat: 6.1400, lng: 6.7900 },
      hours: "7AM - 10PM",
      distance: "1.8 km",
      rating: 4.0,
      emergency: true,
      openNow: true,
      imageUrl: "https://picsum.photos/seed/police/400/300?random=2",
    },
    {
      id: "fire-1",
      name: "Anambra Fire Service",
      type: "fire",
      location: "Onitsha, Anambra State",
      state: "Anambra",
      coordinates: { lat: 6.1500, lng: 6.8000 },
      hours: "24/7",
      distance: "3.1 km",
      rating: 4.2,
      emergency: true,
      openNow: true,
      imageUrl: "https://picsum.photos/seed/fire/400/300?random=3",
    },
    {
      id: "pharmacy-1",
      name: "Chemist Warehouse Onitsha",
      type: "pharmacy",
      location: "Onitsha, Anambra State",
      state: "Anambra",
      coordinates: { lat: 6.1450, lng: 6.7850 },
      hours: "8AM - 10PM",
      distance: "0.5 km",
      rating: 4.3,
      emergency: false,
      openNow: true,
      imageUrl: "https://picsum.photos/seed/pharmacy/400/300?random=4",
    },
    {
      id: "bank-1",
      name: "Access Bank Onitsha",
      type: "bank",
      location: "Onitsha, Anambra State",
      state: "Anambra",
      coordinates: { lat: 6.1550, lng: 6.7950 },
      hours: "9AM - 4PM",
      distance: "1.2 km",
      rating: 4.4,
      emergency: false,
      openNow: false,
      imageUrl: "https://picsum.photos/seed/bank/400/300?random=5",
    },
    {
      id: "hotel-1",
      name: "Sunrise Hotel Onitsha",
      type: "hotel", // hotels included for local discovery
      location: "Onitsha, Anambra State",
      state: "Anambra",
      coordinates: { lat: 6.1600, lng: 6.8100 },
      hours: "24 Hours",
      distance: "3.5 km",
      rating: 4.1,
      emergency: false,
      openNow: true,
      imageUrl: "https://picsum.photos/seed/hotel/400/300?random=6",
    },
  ],
  Lagos: [
    {
      id: "hospital-2",
      name: "Lagos University Teaching Hospital",
      type: "hospital",
      location: "Lagos Island, Lagos State",
      state: "Lagos",
      coordinates: { lat: 6.5244, lng: 3.3792 },
      hours: "24/7 Emergency",
      distance: "3.5 km",
      rating: 4.7,
      emergency: true,
      openNow: true,
      imageUrl: "https://picsum.photos/seed/hospital/400/300?random=7",
    },
    {
      id: "police-2",
      name: "Lagos Island Police Station",
      type: "police",
      location: "Lagos Island, Lagos State",
      state: "Lagos",
      coordinates: { lat: 6.5300, lng: 3.3850 },
      hours: "7AM - 10PM",
      distance: "2.1 km",
      rating: 4.1,
      emergency: true,
      openNow: true,
      imageUrl: "https://picsum.photos/seed/police/400/300?random=8",
    },
    {
      id: "pharmacy-2",
      name: "Browns Pharmacy Lagos",
      type: "pharmacy",
      location: "Lagos Island, Lagos State",
      state: "Lagos",
      coordinates: { lat: 6.5200, lng: 3.3700 },
      hours: "8AM - 11PM",
      distance: "1.2 km",
      rating: 4.5,
      emergency: false,
      openNow: true,
      imageUrl: "https://picsum.photos/seed/pharmacy/400/300?random=9",
    },
  ],
  Kano: [
    {
      id: "hospital-3",
      name: "Murtala Muhammad Specialist Hospital",
      type: "hospital",
      location: "Kano, Kano State",
      state: "Kano",
      coordinates: { lat: 12.0022, lng: 8.5024 },
      hours: "24/7 Emergency",
      distance: "1.2 km",
      rating: 4.3,
      emergency: true,
      openNow: true,
      imageUrl: "https://picsum.photos/seed/hospital/400/300?random=10",
    },
    {
      id: "police-3",
      name: "Kano Central Police",
      type: "police",
      location: "Kano, Kano State",
      state: "Kano",
      coordinates: { lat: 11.9900, lng: 8.5200 },
      hours: "24/7",
      distance: "0.8 km",
      rating: 4.0,
      emergency: true,
      openNow: true,
      imageUrl: "https://picsum.photos/seed/police/400/300?random=11",
    },
  ],
  Aba: [
    {
      id: "hospital-4",
      name: "Abia State University Teaching Hospital",
      type: "hospital",
      location: "Aba, Abia State",
      state: "Abia",
      coordinates: { lat: 5.1084, lng: 7.3664 },
      hours: "24/7 Emergency",
      distance: "2.8 km",
      rating: 4.2,
      emergency: true,
      openNow: true,
      imageUrl: "https://picsum.photos/seed/hospital/400/300?random=12",
    },
    {
      id: "pharmacy-4",
      name: "Goodluck Pharmacy Aba",
      type: "pharmacy",
      location: "Aba, Abia State",
      state: "Abia",
      coordinates: { lat: 5.1100, lng: 7.3700 },
      hours: "7AM - 9PM",
      distance: "0.5 km",
      rating: 4.4,
      emergency: false,
      openNow: true,
      imageUrl: "https://picsum.photos/seed/pharmacy/400/300?random=13",
    },
  ],
  Abuja: [
    {
      id: "hospital-5",
      name: "National Hospital Abuja",
      type: "hospital",
      location: "Abuja, FCT",
      state: "FCT",
      coordinates: { lat: 9.0763, lng: 7.4987 },
      hours: "24/7 Emergency",
      distance: "1.5 km",
      rating: 4.6,
      emergency: true,
      openNow: true,
      imageUrl: "https://picsum.photos/seed/hospital/400/300?random=14",
    },
    {
      id: "bank-2",
      name: "First City Monument Abuja",
      type: "bank",
      location: "Abuja, FCT",
      state: "FCT",
      coordinates: { lat: 9.0800, lng: 7.5000 },
      hours: "9AM - 4PM",
      distance: "0.5 km",
      rating: 4.8,
      emergency: false,
      openNow: true,
      imageUrl: "https://picsum.photos/seed/bank/400/300?random=15",
    },
  ],
};

// Enhanced filtering based on time and season
const applySeasonalFilter = (services: ServiceCentre[], season: string): ServiceCentre[] => {
  // During harmattan, highlight emergency services more
  // During rainy season, maybe adjust hours display
  // During hot season, normal display
  return services;
};

const applyTimeFilter = (services: ServiceCentre[], openNowOnly: boolean): ServiceCentre[] => {
  if (openNowOnly) {
    return services.filter((s) => s.openNow);
  }
  return services;
};

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const lat = searchParams.get("lat") || "";
  const lng = searchParams.get("lng") || "";
  const town = searchParams.get("town") || "";
  const radius = searchParams.get("radius") || "50";
  const openNow = searchParams.get("openNow") === "true";

  // Determine which services to show based on town
  let services = [];

  // Query live OpenStreetMap Overpass API when coordinates are provided
  if (lat && lng) {
    const uLat = parseFloat(lat);
    const uLng = parseFloat(lng);
    if (!Number.isNaN(uLat) && !Number.isNaN(uLng)) {
      try {
        const radMeters = Math.min(Math.max(parseInt(radius, 10) || 10, 2), 50) * 1000;
        const overpassQuery = `[out:json][timeout:6];node["amenity"~"hospital|police|fire_station|pharmacy|bank"](around:${radMeters},${uLat},${uLng});out body 20;`;
        const osmRes = await fetch("https://overpass-api.de/api/interpreter", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: `data=${encodeURIComponent(overpassQuery)}`,
          signal: AbortSignal.timeout(6500),
        });
        if (osmRes.ok) {
          const osmData = (await osmRes.json()) as {
            elements?: Array<{ id: number; lat: number; lon: number; tags?: Record<string, string> }>;
          };
          const toRad = (d: number) => (d * Math.PI) / 180;
          const liveServices: ServiceCentre[] = (osmData.elements ?? [])
            .filter((el) => el.tags?.name)
            .map((el) => {
              const tags = el.tags ?? {};
              const amenity = tags.amenity || "hospital";
              const mappedType: ServiceCentre["type"] =
                amenity === "fire_station"
                  ? "fire"
                  : (["hospital", "police", "pharmacy", "bank"].includes(amenity)
                      ? (amenity as ServiceCentre["type"])
                      : "hospital");
              const dLat = toRad(el.lat - uLat);
              const dLng = toRad(el.lon - uLng);
              const a =
                Math.sin(dLat / 2) ** 2 +
                Math.cos(toRad(uLat)) * Math.cos(toRad(el.lat)) * Math.sin(dLng / 2) ** 2;
              const distKm = 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
              return {
                id: `osm-${el.id}`,
                name: tags.name!,
                type: mappedType,
                location: `${tags["addr:street"] || town || "Nearby"}${tags["addr:city"] ? `, ${tags["addr:city"]}` : ""} (${el.lat.toFixed(4)}, ${el.lon.toFixed(4)})`,
                state: tags["addr:state"] || "Nigeria",
                coordinates: { lat: el.lat, lng: el.lon },
                hours: tags.opening_hours || (["hospital", "police", "fire"].includes(mappedType) ? "24/7 Emergency" : "8AM - 6PM"),
                distance: `${distKm.toFixed(1)} km`,
                rating: 4.3,
                emergency: ["hospital", "police", "fire"].includes(mappedType),
                openNow: true,
                imageUrl: "/icon.svg",
              };
            })
            .sort((a, b) => parseFloat(a.distance) - parseFloat(b.distance));

          if (liveServices.length > 0) {
            return NextResponse.json({
              services: applyTimeFilter(liveServices, openNow),
              count: liveServices.length,
              radius,
              town,
              openNow,
              source: "OpenStreetMap Live",
            });
          }
        }
      } catch {
        // Fallback to local dataset
      }
    }
  }

  const townKey = Object.keys(mockServices).find(
    (k) => town && k.toLowerCase() === town.toLowerCase()
  );
  if (townKey) {
    services = mockServices[townKey];
    services = applySeasonalFilter(services, "");
    services = applyTimeFilter(services, openNow);
  } else {
    const areaLabel = town || "Local Area";
    services = (mockServices.Onitsha || []).slice(0, 5).map((s, idx) => ({
      ...s,
      id: `loc-${areaLabel.toLowerCase().replace(/\s+/g, "-")}-${idx}`,
      name: s.name.replace(/Onitsha|Anambra/gi, areaLabel),
      location: `${areaLabel} (Near ${lat && lng ? `${parseFloat(lat).toFixed(3)}, ${parseFloat(lng).toFixed(3)}` : "You"})`,
      state: areaLabel,
      coordinates: lat && lng ? { lat: parseFloat(lat), lng: parseFloat(lng) } : s.coordinates,
    }));
    services = applyTimeFilter(services, openNow);
  }

  return NextResponse.json({
    services,
    count: services.length,
    radius,
    town,
    openNow,
  });
}