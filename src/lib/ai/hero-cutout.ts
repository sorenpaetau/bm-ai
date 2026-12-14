import "server-only";
import { sql } from "../db";
import { MAX_PHOTOS_PER_COMPANY, mediaUrl, uploadIdFromUrl } from "../image-type";
import type { LandingContent } from "../landing";
import { cutOutBottle } from "./bottle-cutout";

// Stands a wine page's bottle on its own: the bottle photo (copied from the winery's own website or
// uploaded) is cut out of its background and stored as a new picture next to the original. The page
// keeps a link to the original (hero.imageOriginalUrl) so staff can switch back. See bottle-cutout.ts.

type Options = { companyId: string; productId?: string | null; userId?: string | null };

/**
 * The page with its bottle cut out of its photo, when that hasn't been tried yet (hero.imageCutout is
 * unset) and the photo is one of the company's stored pictures. Marks hero.imageCutout false when the
 * cut-out didn't pass its checks, so it isn't tried again. Leaves the page alone when the cut-out tool
 * isn't available here (it is tried again next time). Never throws.
 */
export async function cutOutHeroPhoto(content: LandingContent, opts: Options): Promise<{ content: LandingContent; note: string }> {
  const hero = content.hero;
  if (hero.imageCutout !== undefined) return { content, note: "already done" };
  const id = uploadIdFromUrl(hero.imageUrl);
  if (!id) return { content, note: "no stored bottle photo" };
  try {
    const [row] = await sql<{ bytes: Buffer }[]>`SELECT bytes FROM uploads WHERE id = ${id} AND company_id = ${opts.companyId}`;
    if (!row) return { content, note: "bottle photo not found" };
    const cut = await cutOutBottle(row.bytes);
    if (!cut.ok) {
      if (cut.reason === "the cut-out model isn't available") return { content, note: cut.reason };
      return { content: { ...content, hero: { ...hero, imageCutout: false } }, note: `kept the photo: ${cut.reason}` };
    }
    const [{ count }] = await sql<{ count: number }[]>`SELECT count(*)::int AS count FROM uploads WHERE company_id = ${opts.companyId}`;
    if (count >= MAX_PHOTOS_PER_COMPANY) return { content, note: "no room for another picture" };
    const [stored] = await sql<{ id: string }[]>`
      INSERT INTO uploads (company_id, product_id, uploaded_by, content_type, bytes, size_bytes, width, height)
      VALUES (${opts.companyId}, ${opts.productId ?? null}, ${opts.userId ?? null}, 'image/webp', ${cut.bytes}, ${cut.bytes.length}, ${cut.width}, ${cut.height})
      RETURNING id`;
    return {
      content: {
        ...content,
        hero: { ...hero, imageUrl: mediaUrl(stored.id), imageCutout: true, imageOriginalUrl: hero.imageUrl, imageCutoutUrl: mediaUrl(stored.id) },
      },
      note: cut.how === "already-clear" ? "already see-through, trimmed" : "cut out",
    };
  } catch (err) {
    console.warn("Couldn't cut the bottle out of its photo", err);
    return { content, note: "failed" };
  }
}
