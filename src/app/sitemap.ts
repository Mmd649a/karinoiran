import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const configured = process.env.PUBLIC_SITE_URL;
  if (!configured) return [];
  try {
    const origin = new URL(configured);
    if (origin.protocol !== "https:" || origin.hostname === "localhost" || origin.hostname.endsWith(".localhost")) return [];
    return [{ url: `${origin.origin}/`, changeFrequency: "weekly", priority: 1 }];
  } catch { return []; }
}
