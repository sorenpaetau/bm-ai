import type { MetadataRoute } from "next";
import { MARKETING_NAV, SITE } from "@/lib/site";

// The public marketing pages, so search engines find brandnmarketing.com quickly after launch.
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = [...MARKETING_NAV.map((n) => n.href), "/starter-kit", "/privacy", "/terms"];
  return paths.map((path) => ({ url: `${SITE.url}${path === "/" ? "" : path}`, changeFrequency: "monthly", priority: path === "/" ? 1 : 0.7 }));
}
