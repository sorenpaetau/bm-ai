// The page styles a brand can pick from (Dec 2026: Jens wants picture-led wine pages that tell the
// winery's story, and a portfolio of looks for each winery to choose from). Every style shows the same
// LandingContent: the words, pictures, links and sign-up form stay the same, only the look changes, so a
// page can switch style at any time without losing anything. The design rules every style follows are
// in docs/page-design.md.
//
// Pure (no React, no database): the editor's picker, the private portfolio page and the landing page
// all read this list.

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
