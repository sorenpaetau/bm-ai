import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

// Search engines may index the public website; the portal, staff pages, hand-over links and the private
// five-winery test pages (real wineries that haven't signed up) stay out.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/portal", "/portal-preview", "/admin", "/welcome", "/winery-tests", "/api"] },
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
