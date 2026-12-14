// The page styles a brand can pick from (Dec 2026: Jens wants picture-led wine pages that tell the
// winery's story, and a portfolio of looks for each winery to choose from). Every style shows the same
// LandingContent: the words, pictures, links and sign-up form stay the same, only the look changes, so a
// page can switch style at any time without losing anything. The design rules every style follows are
// in docs/page-design.md.
//
// Pure (no React, no database): the editor's picker, the private portfolio page and the landing page
// all read this list.

import { BrandKit } from "./brand-kit";
import type { LandingContent } from "./landing";

export const PAGE_STYLE_IDS = ["classic", "estate", "cellar", "journal", "postcard", "house"] as const;
export type PageStyleId = (typeof PAGE_STYLE_IDS)[number];

export type PageStyle = {
  id: PageStyleId;
  /** The name staff and brands see, e.g. "Estate". */
  name: string;
  /** One line on the look, for the picker. */
  tagline: string;
  /** Which brands it suits, in plain words. */
  bestFor: string;
  /** Two or three things a shopper notices first. */
  notice: string[];
  /** Swatches for the picker card: page background, text, highlight. */
  swatch: [string, string, string];
};

export const PAGE_STYLES: PageStyle[] = [
  {
    id: "classic",
    name: "Classic",
    tagline: "The bottle on the brand's own colour, with tidy white cards below.",
    bestFor: "Any wine, and every other market (clothing, beauty, electronics).",
    notice: ["Bottle first, on the brand colour", "Big jump buttons", "Clean white cards"],
    swatch: ["#f4f1ec", "#5b1a2b", "#c9a227"],
  },
  {
    id: "estate",
    name: "Estate",
    tagline: "Light and airy. A big photo of the vineyard across the top, the bottle in front, the story in large photos.",
    bestFor: "Family estates with a beautiful vineyard and a tasting room to visit.",
    notice: ["Full-width vineyard photo", "Story in chapters with large photos", "Soft, sunny colours"],
    swatch: ["#fbf8f2", "#2f3a2a", "#b08a4a"],
  },
  {
    id: "cellar",
    name: "Cellar",
    tagline: "Dark and dramatic, like a candle-lit barrel room. The bottle glows in the middle, with gold lines and big photos.",
    bestFor: "Premium and collectible wines, reserve bottlings, and spirits.",
    notice: ["Dark background, the bottle lit up", "Gold accents", "Cinematic photos"],
    swatch: ["#14100e", "#f3ebdd", "#c9a24a"],
  },
  {
    id: "journal",
    name: "Journal",
    tagline: "Reads like a wine magazine: large type, numbered chapters, photos with captions and a quote from the family.",
    bestFor: "Wineries with a long history or a strong founder and family story.",
    notice: ["Magazine-style headline", "Numbered chapters", "Photos with captions"],
    swatch: ["#f5f0e6", "#1d1a16", "#9b2f2a"],
  },
  {
    id: "postcard",
    name: "Postcard",
    tagline: "Bright and swipeable, like stories on a phone: full-screen photo cards and rows of pictures to swipe.",
    bestFor: "Approachable, everyday and younger-audience wines: rosé, sparkling, cans.",
    notice: ["Full-screen photo cards", "Swipe rows of pictures", "Bold, friendly type"],
    swatch: ["#ffffff", "#141414", "#ff6b4a"],
  },
  {
    id: "house",
    name: "Their own look",
    tagline: "The Journal layout in the winery's own colours, fonts, logo and button style, read from its website.",
    bestFor: "Every winery with a website it is proud of: the page feels like part of its own site, not ours.",
    notice: ["The winery's logo and colours", "Its own kind of type (free matches of its fonts)", "Its button and heading style"],
    swatch: ["#f7f5f0", "#2b2620", "#7a6a3a"],
  },
];

/** Styles that need a brand kit (theme.brand) to draw: "Their own look". Pickers only offer them with one. */
export const KIT_STYLES: readonly PageStyleId[] = ["house"];

export function isPageStyle(value: unknown): value is PageStyleId {
  return typeof value === "string" && (PAGE_STYLE_IDS as readonly string[]).includes(value);
}

/** The style a page uses: its own choice, or Classic. */
export function pageStyleId(theme: { style?: string } | undefined | null): PageStyleId {
  return isPageStyle(theme?.style) ? theme.style : "classic";
}

export function pageStyle(id: string | undefined | null): PageStyle {
  return PAGE_STYLES.find((s) => s.id === id) ?? PAGE_STYLES[0];
}

/* ------------------------------------------------- the look a new wine page starts in */

/** What the look reader found on a winery's own website (src/lib/ai/site-style.ts, plus its logo). */
export type LookFindings = { logo?: boolean; mark?: boolean; button?: boolean; headingFont?: boolean; bodyFont?: boolean };

/**
 * A winery look strong enough to build its pages in: its own logo, at least one of its own colours (accent
 * or button), and at least one of its own fonts were found on its website. With less than that, "Their own
 * look" would mostly be our guesses dressed up as theirs.
 */
export function strongLook(found: LookFindings | null | undefined): boolean {
  if (!found) return false;
  return found.logo === true && (found.mark === true || found.button === true) && (found.headingFont === true || found.bodyFont === true);
}

/**
 * The style a new wine page starts in (soren, Dec 14 2026): "Their own look" when we read a strong one from
 * the winery's website, otherwise the Journal. Staff can pick another for a batch, and the style can be
 * switched on any page in the editor.
 */
export function defaultWineStyle(found: LookFindings | null | undefined): "house" | "journal" {
  return strongLook(found) ? "house" : "journal";
}

/**
 * A new wine page's theme: the style staff picked, or the default above, with the winery's look attached
 * for "Their own look". `saved` is what companies.brand_kit holds ({ kit, found }); "Their own look" without
 * a usable kit becomes the Journal it is built on.
 */
export function startingWineTheme(
  theme: LandingContent["theme"],
  saved: { kit?: unknown; found?: unknown } | null | undefined,
  picked?: PageStyleId,
): LandingContent["theme"] {
  const kit = BrandKit.safeParse(saved?.kit);
  const found = kit.success && typeof saved?.found === "object" && saved.found ? (saved.found as LookFindings) : null;
  const style = picked ?? defaultWineStyle(found);
  if (style !== "house") return { ...theme, style };
  return kit.success ? { ...theme, style, brand: kit.data } : { ...theme, style: "journal" };
}
