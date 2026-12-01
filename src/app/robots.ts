import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

// Search engines may index the public website; the portal, staff pages and hand-over links stay out.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/portal", "/portal-preview", "/admin", "/welcome", "/api"] },
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
