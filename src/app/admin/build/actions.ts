"use server";

import { z } from "zod";
import { readBrandKit, type ReadBrand } from "@/lib/ai/brand-reader";
import { aiConfigured, DraftError, findWinesOnSite } from "@/lib/ai/draft";
import { SAMPLE_WINERY } from "@/lib/ai/sample";
import { SAMPLE_CATALOG, type CatalogWine } from "@/lib/ai/wine-catalog";
import { requireBmAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { websiteFrom } from "@/app/portal/_lib/drafting";

export type FoundWines = {
  error?: string;
  wines?: (CatalogWine & { builtId: string | null })[];
  website?: string;
  sample?: boolean;
  /** The winery's own look, read from its website alongside its wines (null: couldn't be read). */
  look?: ReadBrand | null;
};

/**
 * Step one of "Build all their wines": the AI reads the winery's own website and lists every wine on it,
 * marking the ones that already have a page. While the AI writer is off, the sample winery's wines are
 * listed instead so staff can try the flow.
 */
export async function findCompanyWines(companyId: string, rawWebsite: string, sample: boolean): Promise<FoundWines> {
  await requireBmAdmin();
  if (!z.uuid().safeParse(companyId).success) return { error: "That winery wasn't found." };
  const [company] = await sql<{ name: string; website: string | null; brandKit: unknown }[]>`
    SELECT name, website, brand_kit FROM companies WHERE id = ${companyId}`;
  if (!company) return { error: "That winery wasn't found." };

  let wines: CatalogWine[];
  let lookRead: ReadBrand | null | undefined;
  let website: string;
  if (sample) {
    if (aiConfigured()) return { error: "The sample is only for trying this while the AI writer is off." };
    wines = SAMPLE_CATALOG;
    website = SAMPLE_WINERY.website;
  } else {
    if (!aiConfigured()) return { error: "The AI writer isn't switched on yet (ANTHROPIC_API_KEY in Vercel). Try the sample winery." };
    const site = websiteFrom(rawWebsite) ?? (rawWebsite.trim() ? null : company.website);
    if (!site) return { error: "Type the winery's website, like caymus.com" };
    website = site;
    if (!company.website) await sql`UPDATE companies SET website = ${website} WHERE id = ${companyId}`;
    // Its look is read at the same time (a few seconds), the first time only; "Read their look again" redoes it.
    const look = company.brandKit ? null : readCompanyLook(companyId, website).catch(() => null);
    try {
      wines = await findWinesOnSite(company.name, website);
      if (look) lookRead = await look;
    } catch (err) {
      if (err instanceof DraftError) return { error: err.message };
      console.error("Finding wines failed", err);
      return { error: "We couldn't read that website just now. Try again in a minute." };
    }
    if (!wines.length) return { error: "The AI couldn't find a list of wines on that website." };
  }

  // Wines that already have a page (their page address is saved with the product): built before, skip them.
  const built = await sql<{ id: string; link: string }[]>`
    SELECT p.id, l AS link FROM products p, unnest(p.brand_links) l
    WHERE p.company_id = ${companyId} AND p.status <> 'archived' AND l IN ${sql(wines.map((w) => w.pageUrl))}`;
  const builtId = new Map(built.map((b) => [b.link, b.id]));
  return {
    wines: wines.map((w) => ({ ...w, builtId: builtId.get(w.pageUrl) ?? null })),
    website,
    sample,
    ...(lookRead !== undefined ? { look: lookRead } : {}),
  };
}

/** Reads (or reads again) the winery's own look from its website and keeps it with the company. */
async function readCompanyLook(companyId: string, website: string): Promise<ReadBrand | null> {
  const look = await readBrandKit({ website, companyId });
  if (look) await sql`UPDATE companies SET brand_kit = ${sql.json(look)} WHERE id = ${companyId}`;
  return look;
}

/** "Read their look again" on the staff builder (after the winery changes its site, or a first read failed). */
export async function rereadCompanyLook(companyId: string, rawWebsite: string): Promise<{ error?: string; look?: ReadBrand }> {
  await requireBmAdmin();
  if (!z.uuid().safeParse(companyId).success) return { error: "That winery wasn't found." };
  const [company] = await sql<{ website: string | null }[]>`SELECT website FROM companies WHERE id = ${companyId}`;
  if (!company) return { error: "That winery wasn't found." };
  const website = websiteFrom(rawWebsite) ?? company.website;
  if (!website) return { error: "Type the winery's website, like caymus.com" };
  const look = await readCompanyLook(companyId, website);
  return look ? { look } : { error: "We couldn't read their website's look just now. Try again in a minute." };
}
