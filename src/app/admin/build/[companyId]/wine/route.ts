import { z } from "zod";
import { aiConfigured } from "@/lib/ai/draft";
import { SAMPLE_WINERY } from "@/lib/ai/sample";
import { onSite } from "@/lib/ai/winery";
import { getCurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { draftWinePage, saveWinePage, websiteFrom } from "@/app/portal/_lib/drafting";
import { BrandKit } from "@/lib/brand-kit";
import { PAGE_STYLE_IDS } from "@/lib/page-styles";

// Step two of "Build all their wines": writes ONE wine's page and saves it as a draft for the winery.
// The admin page calls this once per wine, a few at a time, so every wine gets its own time limit and
// a long list never runs into one request's limit (and one slow wine doesn't hold up the others).
// A route (not a server action) because the browser runs server actions one at a time.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
// Writing one AI draft takes about a minute; copying its pictures a little more.
export const maxDuration = 300;

const Body = z.object({
  name: z.string().trim().min(2).max(120),
  pageUrl: z.string().url().max(500),
  website: z.string().max(300),
  sample: z.boolean().default(false),
  /** The page style every page of this batch starts in (src/lib/page-styles.ts). */
  style: z.enum(PAGE_STYLE_IDS).optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ companyId: string }> }) {
  const user = await getCurrentUser();
  if (user?.role !== "bm_admin") return Response.json({ error: "B&M staff only." }, { status: 403 });
  // Only our own admin page may call this (the login cookie is also SameSite=Lax).
  const origin = req.headers.get("origin");
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  if (origin && host && new URL(origin).host !== host) return Response.json({ error: "Wrong origin." }, { status: 403 });

  const { companyId } = await params;
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!z.uuid().safeParse(companyId).success || !body.success) return Response.json({ error: "Bad request." }, { status: 400 });
  const [company] = await sql<{ id: string; name: string; brandKit: { kit?: unknown } | null }[]>`
    SELECT id, name, brand_kit FROM companies WHERE id = ${companyId}`;
  if (!company) return Response.json({ error: "That winery wasn't found." }, { status: 404 });

  const { name, pageUrl, sample } = body.data;
  const website = sample ? SAMPLE_WINERY.website : websiteFrom(body.data.website);
  if (!website || !onSite(pageUrl, website)) return Response.json({ error: "That wine's page isn't on the winery's own website." }, { status: 400 });
  if (sample === aiConfigured()) {
    return Response.json({ error: sample ? "The sample is only for while the AI writer is off." : "The AI writer isn't switched on yet." }, { status: 400 });
  }

  // Built already (e.g. a second click, or two tabs): send back the existing page.
  const [existing] = await sql<{ id: string }[]>`
    SELECT id FROM products WHERE company_id = ${companyId} AND status <> 'archived' AND ${pageUrl} = ANY(brand_links) LIMIT 1`;
  if (existing) return Response.json({ id: existing.id, drafted: "existing" });

  try {
    const page = await draftWinePage({ id: company.id, name: company.name }, user.id, website, { name, pageUrl }, sample);
    if (body.data.style) {
      // "Their own look" needs the winery's look, read when its wines were found; without it, the Journal.
      const kit = body.data.style === "house" ? BrandKit.safeParse(company.brandKit?.kit) : null;
      page.content.theme =
        body.data.style !== "house"
          ? { ...page.content.theme, style: body.data.style }
          : kit?.success
            ? { ...page.content.theme, style: "house", brand: kit.data }
            : { ...page.content.theme, style: "journal" };
    }
    const id = await saveWinePage({ id: company.id, name: company.name }, website, page);
    return Response.json({ id, drafted: page.drafted });
  } catch (err) {
    console.error(`Building the page for ${name} failed`, err);
    return Response.json({ error: "Something went wrong writing this page. Try it again." }, { status: 500 });
  }
}
