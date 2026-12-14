import { z } from "zod";
import { BrandKit } from "./brand-kit";
import { PAGE_STYLE_IDS } from "./page-styles";

// The shape of a product landing page. Stored as JSON in products.content (draft) and
// products.published_content (live). The AI draft generator writes it, the portal editor edits it,
// and the public page at /p/[slug] renders it. Change it here and all three follow.
//
// Every section is generic enough for any vertical: a wine page uses "facts" for ABV and pairing,
// a cosmetics page uses it for ingredients. Vertical templates live in src/lib/ai/template.ts.

const provenance = {
  /** True when the AI wrote this section. The editor shows a "needs review" badge until reviewed. */
  aiGenerated: z.boolean().default(false),
  reviewed: z.boolean().default(false),
  /** Where AI-researched facts came from, shown to the manufacturer (not consumers). */
  sources: z.array(z.string()).default([]),
};

const image = z.object({
  url: z.string(),
  alt: z.string().default(""),
  /**
   * The page on the brand's OWN website this picture was copied from, when our AI took it from there
   * (Nov 20 2026: wine pages may use pictures from the winery's own site, never anyone else's). The
   * editor marks these "From your website" until the brand approves the page at Publish. Consumers
   * never see it. Empty for photos the brand uploaded itself.
   */
  source: z.string().optional(),
});
export type LandingImage = z.infer<typeof image>;

/**
 * A video the brand shares: a YouTube or Vimeo link. It shows as a picture with a play button and only
 * loads the player when tapped, so the page stays fast on a phone. Links we can't play are not shown.
 */
const video = z.object({ url: z.string(), title: z.string().default("") });
export type LandingVideo = z.infer<typeof video>;

const base = {
  id: z.string(),
  title: z.string(),
  /** Short name for the jump button under the big photo, e.g. "Taste". Falls back to the title. */
  navLabel: z.string().optional(),
  visible: z.boolean().default(true),
  /**
   * Photos the brand uploaded for this section, shown as a strip at the bottom of its card ("upload
   * pictures" under every topic). Brand-owned photos: uploaded by the brand, or (wine pages only) copied
   * by the AI from the brand's own website and marked with `source`.
   */
  images: z.array(image).optional(),
  /** Videos the brand shares for this section, shown under its photos. */
  videos: z.array(video).optional(),
  ...provenance,
};

/** An optional "see more" link at the bottom of a section, e.g. "Visit our webstore". */
const sectionLink = z.object({ label: z.string(), url: z.string() }).optional();

export const FactsSection = z.object({
  ...base,
  type: z.literal("facts"),
  items: z.array(
    z.object({
      label: z.string(),
      value: z.string(),
      /** Small print under the value, e.g. who gave the rating. */
      note: z.string().optional(),
      /** Highlighted facts are shown as big tiles at the top of the fact box (rating, price, alcohol). */
      highlight: z.boolean().optional(),
    }),
  ),
});

export const StorySection = z.object({
  ...base,
  type: z.literal("story"),
  body: z.string(),
  images: z.array(image).default([]),
  /**
   * "gallery": a wall of the brand's photos with a line or two of text (Dec 2026, picture-led wine pages:
   * life at the winery, the vineyard through the year). Default: a story with its photos underneath.
   */
  display: z.enum(["gallery"]).optional(),
  /**
   * Where the AI looks for a gallery's photos on the brand's own site, one entry per photo (see
   * TabSection.sitePhoto). Used once when the draft is written; never shown.
   */
  sitePhotos: z.array(z.object({ page: z.string(), suggested: z.string().optional(), alt: z.string().optional() })).optional(),
});

export const ProductsSection = z.object({
  ...base,
  type: z.literal("products"),
  items: z.array(
    z.object({
      name: z.string(),
      description: z.string().optional(),
      imageUrl: z.string().optional(),
      price: z.string().optional(),
      url: z.string().optional(),
    }),
  ),
  link: sectionLink,
  /**
   * "buttons": a box of plain link buttons, two across, under a dark title bar (Jens's version 6 wine
   * page, Nov 22 2026: "Wagner Family of Wines" and "Jump to Caymus Vineyards links"). Each button opens
   * that page on the brand's own website. The box's first picture (if any) shows across the top, e.g. a
   * view of the vineyard. Default "cards": product cards with a picture, description and price.
   */
  display: z.enum(["cards", "buttons"]).optional(),
  /** Where the AI looks for this box's picture on the brand's own site (see TabSection.sitePhoto). Never shown. */
  sitePhoto: z.object({ page: z.string(), suggested: z.string().optional(), alt: z.string().optional() }).optional(),
});

export const OffersSection = z.object({
  ...base,
  type: z.literal("offers"),
  items: z.array(
    z.object({ title: z.string(), description: z.string().optional(), price: z.string().optional(), url: z.string().optional() }),
  ),
  link: sectionLink,
});

export const EventsSection = z.object({
  ...base,
  type: z.literal("events"),
  items: z.array(
    z.object({
      title: z.string(),
      date: z.string(), // ISO date; events past this date are hidden automatically
      description: z.string().optional(),
      price: z.string().optional(),
      url: z.string().optional(),
    }),
  ),
});

/** Tasting notes: what it tastes like, how it feels, what it's made from and the year it was grown. */
export const TastingSection = z.object({
  ...base,
  type: z.literal("tasting"),
  body: z.string().default(""),
  /** Flavors and aromas shown as little chips, e.g. Blackberry, Cassis, Vanilla. */
  flavors: z.array(z.string()).default([]),
  /** 1 (low) to 5 (high), e.g. Body 5, Tannin 4, Acidity 3. */
  structure: z.array(z.object({ label: z.string(), level: z.number().min(0).max(5) })).default([]),
  /** The blend, e.g. Cabernet Sauvignon 92%, Merlot 8%. */
  blend: z.array(z.object({ name: z.string(), percent: z.number().min(0).max(100) })).default([]),
  vintage: z.object({ year: z.string().default(""), body: z.string().default("") }).optional(),
});

/** Membership or club tiers, e.g. Bronze, Silver and Gold wine clubs. */
export const MembershipsSection = z.object({
  ...base,
  type: z.literal("memberships"),
  body: z.string().optional(),
  tiers: z.array(
    z.object({
      name: z.string(),
      price: z.string().optional(),
      perks: z.array(z.string()).default([]),
      url: z.string().optional(),
      /** Shown with a "Most popular" ribbon. */
      featured: z.boolean().optional(),
    }),
  ),
  link: sectionLink,
});

/** Who makes it and how: the people (winemaker), the practices (farming, harvest) and the numbers. */
export const MakerSection = z.object({
  ...base,
  type: z.literal("maker"),
  body: z.string().optional(),
  people: z
    .array(z.object({ name: z.string(), role: z.string().optional(), body: z.string().optional(), imageUrl: z.string().optional() }))
    .default([]),
  items: z.array(z.object({ title: z.string(), body: z.string() })).default([]),
  stats: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
  images: z.array(image).default([]),
});

export const VisitSection = z.object({
  ...base,
  type: z.literal("visit"),
  /** Where the AI looks for a picture of the tasting room on the brand's own visit page (see TabSection.sitePhoto). Never shown. */
  sitePhoto: z.object({ page: z.string(), suggested: z.string().optional(), alt: z.string().optional() }).optional(),
  address: z.string(),
  hours: z.string().optional(),
  phone: z.string().optional(),
  body: z.string().optional(),
  /** Show a map of the address. It loads only when the visitor taps it, to keep the page fast. */
  map: z.boolean().default(true),
  /** Things to book on site: tastings, tours, weddings. */
  experiences: z
    .array(z.object({ title: z.string(), body: z.string().optional(), price: z.string().optional(), url: z.string().optional() }))
    .default([]),
  /** Nearby places to stay, eat or see. */
  nearby: z
    .array(
      z.object({
        name: z.string(),
        kind: z.enum(["stay", "eat", "do"]).default("do"),
        note: z.string().optional(),
        url: z.string().optional(),
      }),
    )
    .default([]),
  links: z.array(z.object({ label: z.string(), url: z.string() })).default([]),
});

/**
 * One "topic box": a single thing shoppers want to know, e.g. "Size & fit" or "Battery & charging".
 * The retail, cosmetics and electronics templates are built from about ten of these (Jens's
 * "Version 2" market docs), each with its own jump button under the big photo.
 */
export const TopicSection = z.object({
  ...base,
  type: z.literal("topic"),
  /** Which small picture to show, e.g. "ruler", "battery" (see TOPIC_ICONS in the landing view). */
  icon: z.string().optional(),
  /** The short answer, shown big, e.g. "100% cashmere" or "Up to 40 hours". */
  answer: z.string().default(""),
  body: z.string().default(""),
  /** Short label and value rows, e.g. Sizes: XS to XL. */
  items: z.array(z.object({ label: z.string(), value: z.string() })).default([]),
  /** Little chips, e.g. key ingredients or devices it works with. */
  chips: z.array(z.string()).default([]),
  link: sectionLink,
});

/**
 * "About the winery": a few short parts, each with its own photos and videos right under its text
 * (Jens, Nov 16: "the pictures and videos would be placed underneath each paragraph"). For example
 * "Our family", "Our wines and region", "The winery" and "The tasting room". Empty parts are skipped.
 */
export const AboutSection = z.object({
  ...base,
  type: z.literal("about"),
  body: z.string().default(""),
  parts: z
    .array(
      z.object({
        id: z.string(),
        title: z.string(),
        body: z.string().default(""),
        images: z.array(image).default([]),
        videos: z.array(video).default([]),
        /** Where the AI found this part's facts (the brand's own pages). Shown to the brand only. */
        sources: z.array(z.string()).default([]),
        /**
         * The picture the AI suggests for this part, e.g. "The family in the vineyard" (Jens, Nov 16: "AI will
         * suggest inserting pictures in the main body of the text"). Shown to the brand in the editor and in
         * the draft preview only; consumers never see it.
         */
        photoHint: z.string().optional(),
        /** "Join the wine club" and the like: a link to the brand's own page about this part. */
        link: sectionLink,
        /** Where the AI looks for this part's picture on the brand's own site (see TabSection.sitePhoto). Never shown. */
        sitePhoto: z.object({ page: z.string(), suggested: z.string().optional(), alt: z.string().optional() }).optional(),
      }),
    )
    .default([]),
});

/**
 * One tab of the winery's own website (Jens's final flow, Nov 18 2026): the page's jump buttons are the
 * winery's own menu tabs (Visit, Our Story, Wines, Shop, Wine Club, Gift Guide, Events, Recipes...).
 * Each card has one picture (the first of `images`), a few sentences and a button to that tab on the
 * winery's site.
 */
export const TabSection = z.object({
  ...base,
  type: z.literal("tab"),
  /** Which small picture the jump button shows, e.g. "pin" for Visit (TOPIC_ICONS in the landing view). */
  icon: z.string().optional(),
  body: z.string().default(""),
  /** The button to this tab on the winery's own website, e.g. "Join the Ridge Club". */
  link: sectionLink,
  /**
   * Where the AI looks for this tab's picture on the winery's site, and the picture address it saw
   * there, if any. Used once when the draft is written; never shown.
   */
  sitePhoto: z.object({ page: z.string(), suggested: z.string().optional(), alt: z.string().optional() }).optional(),
});

/** "Where to buy": one button per shop or app that sells it, e.g. Vivino or Total Wine & More. */
export const BuySection = z.object({
  ...base,
  type: z.literal("buy"),
  body: z.string().default(""),
  items: z.array(z.object({ name: z.string(), url: z.string().default(""), note: z.string().optional() })).default([]),
});

export const Section = z.discriminatedUnion("type", [
  FactsSection,
  StorySection,
  TastingSection,
  ProductsSection,
  OffersSection,
  MembershipsSection,
  EventsSection,
  MakerSection,
  VisitSection,
  TopicSection,
  AboutSection,
  BuySection,
  TabSection,
]);
export type Section = z.infer<typeof Section>;
export type SectionType = Section["type"];

export const ActionButton = z.object({
  label: z.string(),
  url: z.string(),
  style: z.enum(["primary", "secondary"]).default("primary"),
  /** "shopify" buttons are the Phase 1 Shopify redirect; analytics counts their clicks separately. */
  kind: z.enum(["link", "shopify", "phone", "email"]).default("link"),
  /**
   * The quick buttons under the big photo that every page has: "Go to webstore" and "Go to website", plus
   * a small "Contact us" link under them. The page builder fills these from its link fields. Other
   * buttons have no slot.
   */
  slot: z.enum(["webstore", "website", "contact"]).optional(),
});
export type ActionButton = z.infer<typeof ActionButton>;

export const LandingContent = z.object({
  theme: z
    .object({
      primary: z.string().default("#5b1a2b"),
      accent: z.string().default("#c9a227"),
      font: z.enum(["serif", "sans"]).default("serif"),
      logoUrl: z.string().optional(),
      /**
       * The page's look (src/lib/page-styles.ts): "classic" (the default), one of the picture-led styles
       * "estate", "cellar", "journal" and "postcard", or "house" (the winery's own look, from `brand`).
       * Only the look changes; the content stays the same.
       */
      style: z.enum(PAGE_STYLE_IDS).optional(),
      /**
       * The winery's own look, read from its own website: colours, fonts, heading and button style, logo
       * (src/lib/brand-kit.ts). The "house" style draws the page in it; other styles ignore it.
       */
      brand: BrandKit.optional(),
    })
    .default({ primary: "#5b1a2b", accent: "#c9a227", font: "serif" }),
  hero: z.object({
    brand: z.string(),
    title: z.string(),
    subtitle: z.string().optional(),
    imageUrl: z.string().optional(),
    /** Suggested retail price shown under the product name, e.g. "$280". */
    price: z.string().optional(),
    /** Small print next to the price. Defaults to "Suggested retail price". */
    priceNote: z.string().optional(),
    /** Bottle or pack sizes, shown as small chips under the name, e.g. ["750 ml", "1.5 L"] (version 6 wine page). */
    sizes: z.array(z.string()).optional(),
    /** The page on the brand's own website the main photo was copied from (see image.source). */
    imageSource: z.string().optional(),
    /**
     * True when the main photo has a see-through background (the bottle cut out of its photo, or already
     * so on the brand's website): the page then stands the bottle on its own. False when a cut-out was
     * tried and the photo was kept as it is (src/lib/ai/bottle-cutout.ts).
     */
    imageCutout: z.boolean().optional(),
    /** The main photo as it was copied, before its background was taken out, to switch back to it. */
    imageOriginalUrl: z.string().optional(),
    /** The cut-out version of the main photo (see imageCutout), to switch to it again. */
    imageCutoutUrl: z.string().optional(),
    /**
     * A wide photo of the place (the vineyard, the estate) that the picture-led styles show behind the top
     * of the page. Optional: without it they use the first photo of the winery's story or of the winery.
     */
    backdropUrl: z.string().optional(),
    /** The page on the brand's own website the backdrop was copied from (see image.source). */
    backdropSource: z.string().optional(),
    /** Where the AI looks for the bottle's picture on the winery's own site (see TabSection.sitePhoto). Never shown. */
    sitePhoto: z.object({ page: z.string(), suggested: z.string().optional() }).optional(),
  }),
  sections: z.array(Section).default([]),
  buttons: z.array(ActionButton).default([]),
  ageGate: z.object({ enabled: z.boolean(), minimumAge: z.number().default(21) }).default({ enabled: false, minimumAge: 21 }),
  disclaimer: z.string().optional(),
  optin: z
    .object({
      enabled: z.boolean().default(true),
      headline: z.string().default("Stay connected"),
      prompt: z.string().default("Register your product for news, offers and event invites."),
      consentText: z
        .string()
        .default("I agree to receive emails from this brand. I can unsubscribe at any time."),
      fields: z.array(z.enum(["email", "phone", "first_name"])).default(["first_name", "email"]),
    })
    .default({
      enabled: true,
      headline: "Stay connected",
      prompt: "Register your product for news, offers and event invites.",
      consentText: "I agree to receive emails from this brand. I can unsubscribe at any time.",
      fields: ["first_name", "email"],
    }),
});
export type LandingContent = z.infer<typeof LandingContent>;

export function parseLanding(json: unknown): LandingContent {
  return LandingContent.parse(json);
}
