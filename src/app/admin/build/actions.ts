"use server";

import { z } from "zod";
import { aiConfigured, DraftError, findWinesOnSite } from "@/lib/ai/draft";
import { SAMPLE_WINERY } from "@/lib/ai/sample";
import { SAMPLE_CATALOG, type CatalogWine } from "@/lib/ai/wine-catalog";
import { requireBmAdmin } from "@/lib/auth";
import { sql } from "@/lib/db";
import { websiteFrom } from "@/app/portal/_lib/drafting";

export type FoundWines = { error?: string; wines?: (CatalogWine & { builtId: string | null })[]; website?: string; sample?: boolean };

/**
 * Step one of "Build all their wines": the AI reads the winery's own website and lists every wine on it,
 * marking the ones that already have a page. While the AI writer is off, the sample winery's wines are
 * listed instead so staff can try the flow.
 */
export async function findCompanyWines(companyId: string, rawWebsite: string, sample: boolean): Promise<FoundWines> {
  await requireBmAdmin();
  if (!z.uuid().safeParse(companyId).success) return { error: "That winery wasn't found." };
  const [company] = await sql<{ name: string; website: string | null }[]>`SELECT name, website FROM companies WHERE id = ${companyId}`;
  if (!company) return { error: "That winery wasn't found." };

  let wines: CatalogWine[];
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
    try {
      wines = await findWinesOnSite(company.name, website);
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
  return { wines: wines.map((w) => ({ ...w, builtId: builtId.get(w.pageUrl) ?? null })), website, sample };
}
