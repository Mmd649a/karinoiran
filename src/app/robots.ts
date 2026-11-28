import type { MetadataRoute } from "next";

function publicSiteOrigin(): string | null {
  const configured = process.env.PUBLIC_SITE_URL;
  if (!configured) return null;
  try {
    const url = new URL(configured);
    if (url.protocol !== "https:" || url.hostname === "localhost" || url.hostname.endsWith(".localhost")) return null;
    return url.origin;
  } catch { return null; }
}

export default function robots(): MetadataRoute.Robots {
  const origin = publicSiteOrigin();
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/account", "/my-projects", "/my-offers", "/admin", "/support", "/payment", "/projects/*/delivery"] },
    ...(origin ? { sitemap: `${origin}/sitemap.xml` } : {}),
  };
}
