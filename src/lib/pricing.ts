// All B&M prices. The marketing Pricing page, the portal tag order and the portal Billing page all
// use this file, so a price change here shows up everywhere.
//
// Two things are priced, and they are never on the same bill:
// - Landing pages: a fee per page per year, staged down to free (Jens and soren, Dec 7-10 2026).
// - Tags: a one-time price per tag, from Jens's Dec 6 2026 ladder. Tiers apply per ORDER, not per SKU:
//   an order of 300 + 250 tags prices all 550 at the 500-999 rate.

// ---------------------------------------------------------------- Landing pages

/**
 * What one landing page costs in each year it is live: year one, year two, year three. Every year after
 * that is free (`PAGE_FEE_AFTER_CENTS`). Agreed Dec 10 2026: $100, $50, $20, then free. Jens's Dec 13
 * plan mentions $125 a page; to change the price, change the first number here.
 */
export const PAGE_FEE_CENTS = [10_000, 5_000, 2_000] as const;
export const PAGE_FEE_AFTER_CENTS = 0;

/** The fee for a page in its `year`th year live (1 = the year it first goes live). */
export function pageFeeForYear(year: number): number {
  if (!Number.isInteger(year) || year < 1) throw new Error(`No page year ${year}`);
  return PAGE_FEE_CENTS[year - 1] ?? PAGE_FEE_AFTER_CENTS;
}

/** Every year up to `year` that has a fee, e.g. [1, 2, 3] for a page in its fifth year. */
export function billableYears(year: number): number[] {
  const years: number[] = [];
  for (let y = 1; y <= year; y++) if (pageFeeForYear(y) > 0) years.push(y);
  return years;
}

/** The first year a page costs nothing, e.g. 4. */
export const FIRST_FREE_PAGE_YEAR = PAGE_FEE_CENTS.length + 1;

/** What a page costs over its whole life, e.g. $170. */
export const PAGE_LIFETIME_CENTS = PAGE_FEE_CENTS.reduce((n, c) => n + c, 0);

/** Which year of its life a page is in, counted from the day it first went live. */
export function pageYear(liveSince: Date, now: Date = new Date()): number {
  const days = Math.floor((now.getTime() - liveSince.getTime()) / 86_400_000);
  return Math.max(1, Math.floor(days / 365) + 1);
}

/**
 * The free kit: one landing page for one of the winery's wines, built by B&M, plus 5 programmed tags to
 * try on their own bottles: 3 standard stickers for the outside of the bottle and 2 wet inlays to try
 * under the label (Jens, Dec 20 2026; it was 5 stickers in his Dec 13 plan). The free page costs nothing
 * in its first year; after that it follows the normal yearly fee.
 */
export const FREE_KIT = { pages: 1, stickers: 3, wetInlays: 2, tags: 5, priceCents: 0 } as const;

/** The free kit's tags in words, e.g. "3 stickers and 2 wet inlays". */
export const FREE_KIT_TAGS = `${FREE_KIT.stickers} stickers and ${FREE_KIT.wetInlays} wet inlays`;

// ---------------------------------------------------------------- Tags

export type TagType = "standard" | "custom_print" | "wet_inlay";

/** Jens's Dec 6 2026 tag ladder. Orders of `TAG_QUOTE_FROM` or more get a quote (see `quoteOnly`). */
export const TAG_TIERS = [
  { min: 1, max: 49, cents: 73 },
  { min: 50, max: 99, cents: 68 },
  { min: 100, max: 499, cents: 63 },
  { min: 500, max: 999, cents: 58 },
  { min: 1_000, max: 4_999, cents: 53 },
  { min: 5_000, max: 9_999, cents: 48 },
  { min: 10_000, max: Infinity, cents: 43 },
] as const;

/** From this many tags in one order, we quote a price ourselves (Jens: "50000 Request quote"). */
export const TAG_QUOTE_FROM = 50_000;

export const TAG_TYPES: Record<TagType, { label: string; description: string; upchargeCents: number }> = {
  standard: {
    label: "Standard sticker",
    description: "A programmed NFC sticker with the tap symbol, ready to put on the bottle.",
    upchargeCents: 0,
  },
  custom_print: {
    // PLACEHOLDER upcharge: confirm with the tag supplier before quoting real customers.
    label: "Custom-printed sticker",
    description: "Your artwork printed on the sticker. Requires an artwork upload.",
    upchargeCents: 5,
  },
  wet_inlay: {
    // PLACEHOLDER upcharge: confirm with the label printer partners (Resource Label, Cellotape).
    label: "Wet inlay (inside your label)",
    description: "A thin NFC tag that goes under or inside your own label. We send it to your label printer for your next bottling.",
    upchargeCents: 15,
  },
};

/** Card payments in US dollars top out just under $1M per payment. Bigger orders are invoiced. */
export const MAX_CARD_PAYMENT_CENTS = 99_999_999;

export function tierFor(totalQuantity: number) {
  const tier = TAG_TIERS.find((t) => totalQuantity >= t.min && totalQuantity <= t.max);
  if (!tier) throw new Error(`No tier for quantity ${totalQuantity}`);
  return tier;
}

export type QuoteLineInput = { label: string; quantity: number; tagType: TagType };
export type QuoteLine = QuoteLineInput & { unitCents: number; totalCents: number };
export type Quote = {
  lines: QuoteLine[];
  totalQuantity: number;
  tierCents: number;
  totalCents: number;
  /** True for orders big enough that we quote them ourselves: the total shown is the most they'd pay. */
  quoteOnly: boolean;
};

/** Tags only. Page fees are their own lines on the Billing checkout and never change the tag rate. */
export function quoteTags(inputs: QuoteLineInput[]): Quote {
  const lines = inputs.filter((l) => l.quantity > 0);
  const totalQuantity = lines.reduce((n, l) => n + l.quantity, 0);
  if (totalQuantity === 0) return { lines: [], totalQuantity: 0, tierCents: 0, totalCents: 0, quoteOnly: false };
  const tierCents = tierFor(totalQuantity).cents;
  const priced = lines.map((l) => {
    const unitCents = tierCents + TAG_TYPES[l.tagType].upchargeCents;
    return { ...l, unitCents, totalCents: unitCents * l.quantity };
  });
  return {
    lines: priced,
    totalQuantity,
    tierCents,
    totalCents: priced.reduce((n, l) => n + l.totalCents, 0),
    quoteOnly: totalQuantity >= TAG_QUOTE_FROM,
  };
}

export function formatCents(cents: number): string {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  });
}
