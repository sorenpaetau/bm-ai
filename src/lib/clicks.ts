import { sql } from "./db";
import { rangeStart, type DashboardFilter } from "./analytics";
import type { LandingContent } from "./landing";

// What shoppers tap on a live page: the buttons and links that take them to the brand's own website,
// such as Shop, Gift Sets or the wine club (Jens, Nov 26 2026: show wineries "the analytics for
// consumers clicking ... on the winery's website, such as Shop, Gift Sets, Memberships").
//
// Only taps on links the page itself shows are counted (the /api/click route checks), with the same
// random first-party visitor cookie as taps. No personal data.

export const CLICK_KINDS = ["shop", "gifts", "club", "visit", "find", "contact", "other"] as const;
export type ClickKind = (typeof CLICK_KINDS)[number];

/** Plain-English names for the dashboard. */
export const CLICK_KIND_LABELS: Record<ClickKind, string> = {
  shop: "Shop",
  gifts: "Gift sets",
  club: "Wine club and memberships",
  visit: "Visit and events",
  find: "Find it in a store",
  contact: "Contact",
  other: "Other links",
};

const KIND_WORDS: [ClickKind, RegExp][] = [
  ["contact", /\b(contact|call us|email us)\b|^(mailto|tel):/],
  ["gifts", /\bgift/],
  ["club", /\b(club|member|membership|belong|fellowship|allocation|society)\b/],
  ["find", /\b(locator|finder|find (our wines|near|locally|it)|where to buy|stores?)\b|find-our-wines|find-near|wine-finder|locally/],
  ["shop", /\b(shop|store|webstore|buy|order|wines? for sale|collections?|products?)\b/],
  ["visit", /\b(visit|tasting|tour|events?|reserve a|reservations?|experiences?|weddings?)\b/],
];

/** What a button leads to, from its label first and then its address. */
export function clickKind(label: string, url: string): ClickKind {
  const words = label.toLowerCase();
  for (const [kind, re] of KIND_WORDS) if (re.test(words)) return kind;
  let path = url.toLowerCase();
  try {
    const u = new URL(url);
    if (u.protocol === "mailto:" || u.protocol === "tel:") return "contact";
    path = u.pathname.replace(/[-_/]+/g, " ");
  } catch {
    // not a full address: match on what we have
  }
  for (const [kind, re] of KIND_WORDS) if (re.test(path)) return kind;
  return "other";
}

export type PageLink = { label: string; url: string };

const LINK_PROTOCOLS = ["http:", "https:", "mailto:", "tel:"];

/** True for an address a shopper can be sent to from the page (a web page, an email, a phone number). */
export function trackableUrl(url: string): boolean {
  try {
    return LINK_PROTOCOLS.includes(new URL(url).protocol);
  } catch {
    return false;
  }
}

/** The address a link on the page really opens (phone and email buttons may hold a bare number or address). */
function linkHref(url: string, kind: unknown): string {
  const u = url.trim();
  if (kind === "phone" && !u.startsWith("tel:")) return `tel:${u.replace(/[^\d+]/g, "")}`;
  if (kind === "email" && !u.startsWith("mailto:")) return `mailto:${u}`;
  return u;
}

/**
 * Every link a page shows a shopper, with the words on it (one entry per button, so two buttons to the
 * same page are both listed): the quick buttons, section links, shop
 * buttons, family-of-wines links and so on. Walks the whole content so new link fields are counted
 * without changes here. Pictures (/media/...) are not links and are skipped.
 */
export function contentLinks(content: LandingContent): PageLink[] {
  const out = new Map<string, PageLink>();
  const walk = (value: unknown) => {
    if (Array.isArray(value)) return value.forEach(walk);
    if (!value || typeof value !== "object") return;
    const obj = value as Record<string, unknown>;
    const url = typeof obj.url === "string" ? linkHref(obj.url, obj.kind) : "";
    if (trackableUrl(url)) {
      const label = ([obj.label, obj.name, obj.title].find((v): v is string => typeof v === "string" && v.trim() !== "") ?? "").trim();
      // Two buttons can lead to the same page ("Shop" and "Go to webstore"); each keeps its own words.
      if (!out.has(`${url}\n${label}`)) out.set(`${url}\n${label}`, { label, url });
    }
    for (const [key, child] of Object.entries(obj)) if (key !== "url") walk(child);
  };
  walk(content);
  return [...out.values()];
}

const squash = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

/**
 * The page's link a shopper tapped: one with that address, preferring the one whose words match the
 * words on the tapped button (several buttons can share an address). Null if the page has no such link.
 */
export function matchLink(links: PageLink[], url: string, tappedText = ""): PageLink | null {
  const same = links.filter((l) => l.url === url.trim());
  if (!same.length) return null;
  const text = squash(tappedText);
  const named = same.filter((l) => l.label && text.includes(squash(l.label)));
  return named.sort((a, b) => b.label.length - a.label.length)[0] ?? same[0];
}

/** Short name to store for a click: the words on the button, or the site and page it went to. */
export function clickLabel(link: PageLink): string {
  if (link.label) return link.label.slice(0, 80);
  try {
    const u = new URL(link.url);
    if (u.protocol === "mailto:" || u.protocol === "tel:") return "Contact";
    return (u.hostname.replace(/^www\./, "") + u.pathname.replace(/\/$/, "")).slice(0, 80);
  } catch {
    return link.url.slice(0, 80);
  }
}

export async function recordClick(click: {
  productId: string;
  companyId: string;
  tagCode: string | null;
  visitorId: string | null;
  link: PageLink;
  at?: Date;
}) {
  const label = clickLabel(click.link);
  await sql`
    INSERT INTO link_clicks (product_id, company_id, tag_code, visitor_id, label, url, kind, created_at)
    VALUES (${click.productId}, ${click.companyId}, ${click.tagCode}, ${click.visitorId}, ${label},
            ${click.link.url}, ${clickKind(label, click.link.url)}, ${click.at ?? new Date()})`;
}

// ---------------------------------------------------------------------------------------------
// Dashboard

export type ClickTotals = { kind: ClickKind; clicks: number; visitors: number }[];
export type TopButton = { label: string; kind: ClickKind; clicks: number };

function scope(f: DashboardFilter) {
  return f.productId ? sql`AND product_id = ${f.productId}` : sql``;
}

// Same days as the rest of the dashboard (whole days in the winery's time zone).
function since(days: number) {
  return sql`created_at >= ${rangeStart(days)}`;
}

/** Taps on the page's links by what they lead to, every kind listed (0 when none). */
export async function getClicksByKind(f: DashboardFilter): Promise<ClickTotals> {
  const rows = await sql<{ kind: string; clicks: number; visitors: number }[]>`
    SELECT kind, count(*)::int AS clicks, count(DISTINCT visitor_id)::int AS visitors
    FROM link_clicks
    WHERE company_id = ${f.companyId} AND ${since(f.days)} ${scope(f)}
    GROUP BY kind`;
  return CLICK_KINDS.map((kind) => {
    const row = rows.find((r) => r.kind === kind);
    return { kind, clicks: row?.clicks ?? 0, visitors: row?.visitors ?? 0 };
  });
}

/** The most-tapped buttons, by the words on them. */
export async function getTopButtons(f: DashboardFilter, limit = 8): Promise<TopButton[]> {
  const rows = await sql<{ label: string; kind: string; clicks: number }[]>`
    SELECT label, min(kind) AS kind, count(*)::int AS clicks
    FROM link_clicks
    WHERE company_id = ${f.companyId} AND ${since(f.days)} ${scope(f)}
    GROUP BY label
    ORDER BY clicks DESC, label
    LIMIT ${limit}`;
  return rows.map((r) => ({ ...r, kind: (CLICK_KINDS as readonly string[]).includes(r.kind) ? (r.kind as ClickKind) : "other" }));
}

/** True when the company's analytics hold made-up numbers to show how the dashboard works (winery tests). */
export async function hasSampleNumbers(companyId: string): Promise<boolean> {
  const [row] = await sql<{ sampleNumbers: boolean }[]>`SELECT sample_numbers FROM companies WHERE id = ${companyId}`;
  return row?.sampleNumbers ?? false;
}
