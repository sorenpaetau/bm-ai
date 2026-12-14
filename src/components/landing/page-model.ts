import type { CSSProperties, ReactNode } from "react";
import { MailIcon } from "@/components/icons";
import type { BrandKit } from "@/lib/brand-kit";
import type { ActionButton, LandingContent, Section } from "@/lib/landing";
import { STORY_ID, WINERY_BOXES } from "@/lib/ai/winery";
import { pageStyleId, type PageStyleId } from "@/lib/page-styles";
import { buttonHref, safeUrl, sectionsToShow, tapNoun, type GenuineCheck } from "./helpers";
import { iconFor, isDrawing, landingThemeStyle } from "./parts";

// Everything a page style needs to draw a landing page, worked out once from LandingContent: which
// sections show, the quick buttons, the jump links, the "Genuine product" check, the brand's colours and
// the photos. The classic page (landing-view.tsx) and every picture-led style (./styles) use it, so they
// always show the same content and only the look differs.

export type LandingProps = {
  content: LandingContent;
  preview?: boolean;
  /** The product's slug; the live opt-in form needs it. */
  slug?: string;
  /** The tag the visitor tapped (from /t/[code]), stored with an opt-in. */
  tagCode?: string;
  /** "Today" for hiding past events; defaults to now. */
  now?: Date;
  /** The brand's market, e.g. "wine_spirits". Only changes small wording such as "this bottle". */
  vertical?: string;
  /** The "Genuine product" check for the tag the visitor tapped. The preview shows a sample. */
  genuine?: GenuineCheck;
};

export type Photo = { src: string; alt: string; source?: string };
type Icon = (p: { className?: string }) => ReactNode;
export type JumpLink = { href: string; label: string; Icon: Icon };
export type QuickButton = ActionButton & { href: string };

export type PageModel = {
  content: LandingContent;
  preview: boolean;
  slug?: string;
  tagCode?: string;
  vertical?: string;
  style: PageStyleId;
  /** The brand's colours and heading font as CSS variables (--lp-*). Put them on the page's outer element. */
  themeStyle: CSSProperties;
  check: GenuineCheck;
  /** "bottle", "product"... for small wording. */
  noun: string;
  brand: string;
  /** The brand's logo, if it uploaded one (in "Their own look", the logo copied from its website). */
  logo: string | null;
  /** The winery's own look (theme.brand), when the page is in "Their own look"; null otherwise. */
  brandKit: BrandKit | null;
  /** The main product picture (the bottle). */
  productImage: Photo | null;
  /**
   * True when the product picture stands on the page by itself rather than sitting in a frame: one of our
   * own drawings (SVG), or a bottle with a see-through background (hero.imageCutout).
   */
  productStandsFree: boolean;
  /** The wide photo of the place for behind the top of the page, if the page has one. */
  backdrop: Photo | null;
  /** The sections to show, in order (hidden and unreviewed ones already removed). */
  sections: Section[];
  /** The big quick buttons under the top ("Go to webstore", "Go to website"). */
  buttons: QuickButton[];
  /** The small "Contact us" link under them. */
  contact: QuickButton | null;
  /** One jump link per section, plus the sign-up box. */
  jumpLinks: JumpLink[];
  /** Every photo on the page, in page order, without repeats (for galleries and mosaics). */
  photos: Photo[];
  /**
   * The wine's essentials for the first screen (research, Dec 2026: 63% of shoppers never scroll past the
   * top, and grape, region and style are what they look for): Grape, Region, Vintage, Food pairing...
   * from the "The wine" box, only rows with a value, at most four.
   */
  keyFacts: Array<{ label: string; value: string }>;
  /** "Tastes like": the first few flavors from the "The wine" box. */
  tastes: string[];
  /** The short answer shown big in "The wine" box, e.g. "Napa Valley Cabernet Sauvignon". */
  wineLine: string;
};

/** Section ids of the winery's story, its photo wall and visiting it, on wine pages (src/lib/ai/winery.ts). */
export { GALLERY_ID, STORY_ID, VISIT_ID } from "@/lib/ai/winery";
/** The "The wine" box of a wine page. */
export const WINE_ID = WINERY_BOXES[0].id;

export function pageModel(props: LandingProps): PageModel {
  const { content, preview = false, slug, tagCode, now, vertical, genuine } = props;
  const { theme, hero } = content;
  const check: GenuineCheck =
    genuine ?? (preview ? { status: "verified", tagCode: "", scans: 1, firstScanAt: null, sample: true } : { status: "none" });
  const style = pageStyleId(theme);
  // A logo the winery set in the editor wins over the one copied from its website (it has no known tone,
  // so it is never put on a band).
  const ownLogo = safeUrl(theme.logoUrl);
  const kit = style === "house" ? (theme.brand ?? null) : null;
  const brandKit = kit && ownLogo ? { ...kit, logo: { url: ownLogo } } : kit;
  const visible = sectionsToShow(content.sections, { preview, now });
  const backdrop = style === "classic" ? null : backdropFor(content, visible);
  // The picture-led styles show the place photo big at the top, so it isn't repeated further down.
  const sections = backdrop ? withoutPhoto(visible, backdrop.src) : visible;
  const allButtons = content.buttons
    .map((b) => ({ ...b, href: buttonHref(b) }))
    .filter((b): b is QuickButton => b.href !== null);
  const productSrc = safeUrl(hero.imageUrl);
  const photos = sectionPhotos(sections);

  return {
    content,
    preview,
    slug,
    tagCode,
    vertical,
    style,
    themeStyle: landingThemeStyle(theme),
    check,
    noun: tapNoun(vertical),
    brand: hero.brand,
    logo: ownLogo ?? (brandKit ? safeUrl(brandKit.logo?.url) : null),
    brandKit,
    productImage: productSrc ? { src: productSrc, alt: hero.title, source: hero.imageSource } : null,
    productStandsFree: productSrc ? isDrawing(productSrc) || hero.imageCutout === true : false,
    backdrop,
    sections,
    // "Contact us" is a small link under the big buttons (Jens, Nov 16), not a third big button.
    buttons: allButtons.filter((b) => b.slot !== "contact"),
    contact: allButtons.find((b) => b.slot === "contact") ?? null,
    jumpLinks: [
      ...sections.map((s) => ({ href: `#s-${s.id}`, label: s.navLabel?.trim() || s.title, Icon: iconFor(s) })),
      ...(content.optin.enabled ? [{ href: "#register", label: content.optin.headline, Icon: MailIcon as Icon }] : []),
    ],
    photos,
    ...wineEssentials(sections),
  };
}

/** Rows of "The wine" box worth showing on the first screen, in this order. */
const KEY_FACT_ORDER = [/^grape|variet/i, /^region|appellation/i, /^vintage/i, /pairing/i, /^style/i];

function wineEssentials(sections: Section[]): Pick<PageModel, "keyFacts" | "tastes" | "wineLine"> {
  const wine = sections.find((s) => s.type === "topic" && s.id === WINE_ID);
  if (!wine || wine.type !== "topic") return { keyFacts: [], tastes: [], wineLine: "" };
  const rows = wine.items.filter((i) => i.value.trim());
  const keyFacts = KEY_FACT_ORDER.flatMap((re) => {
    const row = rows.find((r) => re.test(r.label));
    return row ? [{ label: row.label, value: row.value.trim() }] : [];
  }).slice(0, 4);
  return { keyFacts, tastes: wine.chips.slice(0, 4), wineLine: wine.answer.trim() };
}

/** The photos a section shows (its own, its parts', its people's), in order. */
export function photosOf(section: Section): Photo[] {
  const list: Array<{ url?: string; alt?: string; source?: string }> = [...(section.images ?? [])];
  if (section.type === "about") for (const part of section.parts) list.push(...part.images);
  if (section.type === "maker") for (const person of section.people) list.push({ url: person.imageUrl, alt: person.name });
  return list.flatMap((img) => {
    const src = safeUrl(img.url);
    return src ? [{ src, alt: img.alt ?? "", ...(img.source ? { source: img.source } : {}) }] : [];
  });
}

function sectionPhotos(sections: Section[]): Photo[] {
  const seen = new Set<string>();
  const out: Photo[] = [];
  for (const s of sections) {
    for (const p of photosOf(s)) {
      if (seen.has(p.src)) continue;
      seen.add(p.src);
      out.push(p);
    }
  }
  return out;
}

/**
 * The wide photo of the place: the page's own choice (hero.backdropUrl), or the picture of the winery
 * above its family of wines, or the first photo of the winery's story, of another About box, or of a
 * website tab.
 */
export function backdropFor(content: LandingContent, sections: Section[]): Photo | null {
  const own = safeUrl(content.hero.backdropUrl);
  if (own) return { src: own, alt: `${content.hero.brand}`, ...(content.hero.backdropSource ? { source: content.hero.backdropSource } : {}) };
  const order = (s: Section) =>
    s.type === "products" && s.display === "buttons" ? 0 : s.id === STORY_ID ? 1 : s.type === "about" ? 2 : s.type === "tab" ? 3 : 9;
  const candidates = sections.filter((s) => order(s) < 9).sort((a, b) => order(a) - order(b));
  for (const s of candidates) {
    const first = photosOf(s)[0];
    if (first) return first;
  }
  return null;
}

/** The sections without one photo (wherever it appears), so a photo shown at the top isn't repeated. */
function withoutPhoto(sections: Section[], src: string): Section[] {
  const keep = (img: { url: string }) => safeUrl(img.url) !== src;
  return sections.map((s): Section => {
    const out = s.images ? ({ ...s, images: s.images.filter(keep) } as Section) : s;
    if (out.type === "about") return { ...out, parts: out.parts.map((p) => ({ ...p, images: p.images.filter(keep) })) };
    return out;
  });
}
