import type { MetadataRoute } from "next";
import { NIGERIA_37_STATES, stateToSlug } from "@/lib/nigeria-states";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://naija-pulse-os.onrender.com";
  const now = new Date();

  const coreRoutes: MetadataRoute.Sitemap = [
    { url: `${baseUrl}/`, lastModified: now, changeFrequency: "hourly", priority: 1 },
    { url: `${baseUrl}/states`, lastModified: now, changeFrequency: "daily", priority: 0.95 },
    { url: `${baseUrl}/dashboard`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${baseUrl}/labs`, lastModified: now, changeFrequency: "daily", priority: 0.8 },
    { url: `${baseUrl}/partners`, lastModified: now, changeFrequency: "weekly", priority: 0.7 },
    { url: `${baseUrl}/offline`, lastModified: now, changeFrequency: "weekly", priority: 0.6 },
    { url: `${baseUrl}/privacy`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
    { url: `${baseUrl}/terms`, lastModified: now, changeFrequency: "monthly", priority: 0.5 },
  ];

  const stateRoutes: MetadataRoute.Sitemap = NIGERIA_37_STATES.map((st) => ({
    url: `${baseUrl}/states/${stateToSlug(st.name)}`,
    lastModified: now,
    changeFrequency: "daily",
    priority: 0.85,
  }));

  return [...coreRoutes, ...stateRoutes];
}
