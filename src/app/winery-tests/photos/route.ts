import { z } from "zod";
import { sql } from "@/lib/db";
import { uploadIdFromUrl } from "@/lib/image-type";
import { canSeeTests, listTestPages } from "@/lib/winery-tests/access";

// The pictures on the five-winery test pages, small, with where each one sits on its page, so B&M staff
// (and the tools that check the pages) can look over every picture the builder chose in one go.
// Private like the test pages themselves: the key or a B&M staff login. Never indexed.
//
//   /winery-tests/photos?k=<key>&page=<page id>     every picture on one page
//   /winery-tests/photos?k=<key>&bottles=1           the bottle photo of every test page
//   &winery=<pack>  only that winery's pages      &size=<px>  longest side (default 480, at most 1200)
//   &content=1      also the page's content (to look at a page with its real pictures on a test machine)
//   &once=1         each picture's data only the first time it appears (pages share their story pictures)

export const dynamic = "force-dynamic";

type Found = { where: string; alt: string; uploadId: string };

/** Every stored picture in a page's content, with the place it sits ("hero.imageUrl", "sections.3.images.0"...). */
function picturesIn(value: unknown, path = "", out: Found[] = [], alt = ""): Found[] {
  if (typeof value === "string") {
    const id = uploadIdFromUrl(value);
    if (id) out.push({ where: path, alt, uploadId: id });
  } else if (Array.isArray(value)) {
    value.forEach((v, n) => picturesIn(v, `${path}.${n}`, out, alt));
  } else if (value && typeof value === "object") {
    const o = value as Record<string, unknown>;
    const here = typeof o.alt === "string" ? o.alt : typeof o.title === "string" ? o.title : typeof o.name === "string" ? o.name : alt;
    for (const [key, v] of Object.entries(o)) picturesIn(v, path ? `${path}.${key}` : key, out, here);
  }
  return out;
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const k = url.searchParams.get("k");
  if (!(await canSeeTests(k)).ok) return new Response("Not found", { status: 404 });
  const pageId = url.searchParams.get("page");
  const winery = url.searchParams.get("winery");
  const bottles = url.searchParams.get("bottles") === "1";
  const size = Math.min(1200, Math.max(64, Number(url.searchParams.get("size")) || 480));
  if (pageId && !z.uuid().safeParse(pageId).success) return new Response("Bad page", { status: 400 });

  const pages = (await listTestPages()).filter((p) => !pageId || p.id === pageId);
  const companyIds = winery
    ? new Set((await sql<{ id: string }[]>`SELECT id FROM companies WHERE test_pack = ${winery}`).map((c) => c.id))
    : null;

  const sharp = (await import("sharp")).default;
  const once = url.searchParams.get("once") === "1";
  const sent = new Set<string>();
  const result = [];
  for (const page of pages) {
    if (companyIds && !companyIds.has(page.companyId)) continue;
    const content = page.content as { hero?: { imageUrl?: string; title?: string } };
    const found = picturesIn(page.content).filter((f) => !bottles || f.where === "hero.imageUrl");
    const pictures = [];
    for (const f of found) {
      if (once && sent.has(f.uploadId)) {
        pictures.push({ ...f, sentAbove: true });
        continue;
      }
      sent.add(f.uploadId);
      const [row] = await sql<{ bytes: Buffer; contentType: string; width: number | null; height: number | null }[]>`
        SELECT bytes, content_type, width, height FROM uploads WHERE id = ${f.uploadId} AND company_id = ${page.companyId}`;
      if (!row) {
        pictures.push({ ...f, missing: true });
        continue;
      }
      const meta = await sharp(row.bytes).metadata();
      const small = sharp(row.bytes).resize({ width: size, height: size, fit: "inside", withoutEnlargement: true });
      const out = meta.hasAlpha ? await small.png().toBuffer() : await small.jpeg({ quality: 78 }).toBuffer();
      pictures.push({
        ...f,
        contentType: row.contentType,
        width: row.width ?? meta.width,
        height: row.height ?? meta.height,
        hasAlpha: Boolean(meta.hasAlpha),
        data: `data:${meta.hasAlpha ? "image/png" : "image/jpeg"};base64,${out.toString("base64")}`,
      });
    }
    result.push({
      pageId: page.id,
      name: page.name,
      sku: page.sku,
      title: content.hero?.title ?? page.name,
      ...(url.searchParams.get("content") === "1" ? { content: page.content } : {}),
      pictures,
    });
  }
  return Response.json(result, { headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}
