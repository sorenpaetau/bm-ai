import "server-only";
import type { BrandKit } from "../brand-kit";
import { copySiteLogo } from "./brand-logo";
import { safeFetch } from "./site-photos";
import { readSiteStyle, stylesheetLinks, type StyleFindings } from "./site-style";

// Reads a winery's own look from its own website for "Their own look" (src/lib/brand-kit.ts): its home
// page, the stylesheets that page links (at most six), and its logo (copied into our uploads like every
// picture we take from a winery's own site). Takes a few seconds; never throws.

export type ReadBrand = { kit: BrandKit; found: StyleFindings & { logo: boolean } };

export async function readBrandKit(opts: { website: string; ownSites?: string[]; companyId: string }): Promise<ReadBrand | null> {
  try {
    const home = await safeFetch(opts.website, { maxBytes: 3 * 1024 * 1024, accept: "text/html", sameSiteAs: opts.website });
    if (!home) return null;
    const html = home.bytes.toString("utf8");
    const sheets = await Promise.all(
      stylesheetLinks(html, home.url).map(async (url) => {
        const file = await safeFetch(url, { maxBytes: 1024 * 1024, accept: "text/css,*/*;q=0.1" }).catch(() => null);
        return file?.bytes.toString("utf8") ?? "";
      }),
    );
    const { kit, found } = readSiteStyle(
      html,
      sheets.filter((css) => css && !/^\s*</.test(css)),
      { source: home.url, readOn: new Date().toISOString().slice(0, 10) },
    );
    const logo = await copySiteLogo({ page: home.url, html, ownSites: [opts.website, ...(opts.ownSites ?? [])], companyId: opts.companyId });
    return {
      kit: { ...kit, ...(logo ? { logo: { url: logo.url, source: logo.source, tone: logo.tone } } : {}) },
      found: { ...found, logo: Boolean(logo) },
    };
  } catch (err) {
    console.warn(`Couldn't read the look of ${opts.website}`, err);
    return null;
  }
}
