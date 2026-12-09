import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/seo";

export default function robots(): MetadataRoute.Robots {
  return {
    // /api/spotify/cutouts is the public cutout feed: it must be crawlable so
    // Spotify's crawlers/editors can read it. Everything else under /api/ stays
    // closed.
    rules: [{ userAgent: "*", allow: ["/", "/api/spotify/cutouts"], disallow: ["/admin", "/admin/", "/api/", "/dashboard", "/dashboard/", "/projects", "/projects/", "/briefs", "/briefs/", "/login"] }],
    sitemap: [`${SITE_URL}/sitemap.xml`, `${SITE_URL}/sitemap-releases.xml`],
  };
}
