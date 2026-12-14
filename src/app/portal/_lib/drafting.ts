import "server-only";
import { cleanLinks } from "@/lib/ai/brief";
import { aiConfigured, DraftError, draftLandingContent, httpsPhotos, type PhotoLoader } from "@/lib/ai/draft";
import { sampleBottle, sampleWineryDraft } from "@/lib/ai/sample";
import { attachSitePhotos } from "@/lib/ai/site-photos";
import { starterContent, type DraftInput } from "@/lib/ai/template";
import type { CatalogWine } from "@/lib/ai/wine-catalog";
import { shortPage } from "@/lib/ai/winery";
import { randomCode, slugify } from "@/lib/codes";
import { sql } from "@/lib/db";
import type { LandingContent } from "@/lib/landing";
import { startingWineTheme, type PageStyleId } from "@/lib/page-styles";
import { readUpload, uploadIdFromUrl } from "@/lib/uploads";
import { copyPageForNextProduct } from "./copy";

// Writing page drafts, shared by the portal's Create a page and the admin's "Build all their wines"
// (B&M staff build every page, Jens Dec 13 2026). No "use server" here: these are helpers for actions
// and route handlers, never callable from the browser on their own.

/** Turns "caymus.com" into "https://caymus.com/". Returns null if it isn't a web address. */
export function websiteFrom(raw: string): string | null {
  const value = raw.trim();
  if (!value) return null;
  const [link] = cleanLinks([/^https?:\/\//i.test(value) ? value : `https://${value}`]);
  return link && /\.[a-z]{2,}/i.test(new URL(link).hostname) ? link : null;
}

export async function uniqueSlug(base: string) {
  let slug = base || randomCode(6).toLowerCase();
  for (let i = 0; i < 5; i++) {
    const [taken] = await sql`SELECT 1 FROM products WHERE slug = ${slug}`;
    if (!taken) return slug;
    slug = `${base}-${randomCode(4).toLowerCase()}`;
  }
  return `${base}-${randomCode(8).toLowerCase()}`;
}

/** An item code made from the product name, e.g. "CABERNET-SAUVIGNON-2023", for brands that skip it. */
export async function makeSku(companyId: string, name: string) {
  const base = slugify(name).toUpperCase().slice(0, 40) || randomCode(6);
  let sku = base;
  for (let i = 0; i < 5; i++) {
    const [taken] = await sql`SELECT 1 FROM products WHERE company_id = ${companyId} AND lower(sku) = ${sku.toLowerCase()}`;
    if (!taken) return sku;
    sku = `${base}-${randomCode(3)}`;
  }
  return `${base}-${randomCode(6)}`;
}

/** Lets the AI see the brand's uploaded photos (/media/<id>) as well as https ones. */
export const uploadedPhotos: PhotoLoader = async (url) => {
  const id = uploadIdFromUrl(url);
  if (!id) return httpsPhotos(url);
  const upload = await readUpload(id);
  return upload ? { mediaType: upload.mediaType, data: upload.bytes.toString("base64") } : null;
};

/** An AI draft, or the simple template when the AI is off, wasn't asked for, or couldn't finish. */
export async function draftFor(input: DraftInput, useAi: boolean): Promise<{ content: LandingContent; drafted: string }> {
  if (!aiConfigured()) return { content: starterContent(input), drafted: "ai-off" };
  if (!useAi) return { content: starterContent(input), drafted: "starter" };
  try {
    return { content: await draftLandingContent(input, { loadPhoto: uploadedPhotos }), drafted: "ai" };
  } catch (err) {
    if (!(err instanceof DraftError)) console.error("AI draft failed", err);
    return { content: starterContent(input), drafted: "ai-failed" };
  }
}

export type WineDraft = { name: string; content: LandingContent; drafted: string; pageUrl: string };

/**
 * One wine's page, written by the AI from that wine's own page on the winery's site, with its pictures
 * copied from the winery's own site. With the sample winery (while the AI is off), the Cabernet is the
 * full sample draft and every other wine is a copy of it with its own bottle.
 */
export async function draftWinePage(
  company: { id: string; name: string },
  userId: string,
  website: string,
  wine: CatalogWine,
  sample: boolean,
): Promise<WineDraft> {
  if (sample) {
    const base = sampleWineryDraft().content;
    if (/^cabernet sauvignon 2023$/i.test(wine.name)) return { name: `${wine.name} (sample)`, content: base, drafted: "sample", pageUrl: wine.pageUrl };
    const copy = copyPageForNextProduct(base, { productName: wine.name, description: "" });
    const bottle = sampleBottle(wine.name);
    if (bottle) copy.hero = { ...copy.hero, imageUrl: bottle, imageSource: shortPage(wine.pageUrl) };
    return { name: `${wine.name} (sample)`, content: copy, drafted: "sample-copy", pageUrl: wine.pageUrl };
  }
  const input: DraftInput = {
    companyName: company.name,
    vertical: "wine_spirits",
    productName: wine.name,
    description: "",
    website,
    winePage: wine.pageUrl,
    links: [],
  };
  const draft = await draftFor(input, true);
  const content = draft.drafted === "ai" ? await attachSitePhotos(draft.content, { companyId: company.id, userId, website }) : draft.content;
  return { name: wine.name, content, drafted: draft.drafted, pageUrl: wine.pageUrl };
}

/** The winery's look as read from its own website (companies.brand_kit: { kit, found }), or null. */
export async function savedLook(companyId: string): Promise<{ kit?: unknown; found?: unknown } | null> {
  const [row] = await sql<{ brandKit: { kit?: unknown; found?: unknown } | null }[]>`SELECT brand_kit FROM companies WHERE id = ${companyId}`;
  return row?.brandKit ?? null;
}

/**
 * Saves a wine draft as a new product (a draft page). Returns its id. The page starts in the style staff
 * picked, or by default in the winery's own look when we read a strong one, otherwise the Journal
 * (startingWineTheme in src/lib/page-styles.ts). Sample pages never get a real winery's look.
 */
export async function saveWinePage(company: { id: string; name: string }, website: string, page: WineDraft, style?: PageStyleId): Promise<string> {
  const look = page.drafted.startsWith("sample") ? null : await savedLook(company.id);
  const content: LandingContent = { ...page.content, theme: startingWineTheme(page.content.theme, look, style) };
  const sku = await makeSku(company.id, page.name);
  const slug = await uniqueSlug(slugify(`${company.name} ${page.name}`));
  const [row] = await sql<{ id: string }[]>`
    INSERT INTO products (company_id, sku, name, description, slug, content, brand_links, vertical)
    VALUES (${company.id}, ${sku}, ${page.name}, ${""}, ${slug}, ${sql.json(content)}, ${[website, page.pageUrl]}, 'wine_spirits')
    RETURNING id`;
  return row.id;
}
