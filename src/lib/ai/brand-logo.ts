import "server-only";
import { sql } from "../db";
import { mediaUrl } from "../image-type";
import { cleanSvg, findLogo } from "./site-logo";
import { safeFetch } from "./site-photos";
import { onSite, shortPage } from "./winery";

// Copies a winery's logo from its OWN website into our uploads, for "Their own look" (src/lib/brand-kit.ts).
// The same rules as every picture we copy (CLAUDE.md, Pictures): only from the winery's own site, stored
// with us (never hotlinked), marked with the page it came from, and approved by the winery at Publish.
// The logo is never redrawn or changed: an SVG logo is only turned into a picture of the same drawing.

export type CopiedLogo = { url: string; source: string; tone: "light" | "dark" };

type Where = {
  /** The page of the winery's site that shows the logo (usually its home page). */
  page: string;
  /** The logo's own address, when known; else it is looked for in the page. */
  url?: string;
  /** The page's HTML, when already fetched. */
  html?: string;
  /** The winery's own sites: the page and the logo must be on one of them. */
  ownSites: string[];
  companyId: string;
};

const ON_OWN_SITE = (url: string, sites: string[]) => sites.some((s) => onSite(url, s));

/** The logo copied and stored, or null. Never throws. */
export async function copySiteLogo(where: Where): Promise<CopiedLogo | null> {
  try {
    if (!ON_OWN_SITE(where.page, where.ownSites)) return null;
    let found: { kind: "svg"; svg: string } | { kind: "img"; url: string } | null = where.url ? { kind: "img", url: where.url } : null;
    if (!found && where.html) found = findLogo(where.html, where.page);
    else if (!found) {
      const page = await safeFetch(where.page, { maxBytes: 3 * 1024 * 1024, accept: "text/html", sameSiteAs: where.page });
      if (!page) return null;
      found = findLogo(page.bytes.toString("utf8"), page.url);
    }
    if (!found) return null;

    let bytes: Buffer | null = null;
    if (found.kind === "svg") {
      bytes = Buffer.from(found.svg, "utf8");
    } else {
      if (!ON_OWN_SITE(found.url, where.ownSites)) return null;
      const file = await safeFetch(found.url, { maxBytes: 2 * 1024 * 1024, accept: "image/svg+xml,image/png,image/webp,image/*;q=0.8" });
      bytes = file?.bytes ?? null;
    }
    if (!bytes) return null;
    const picture = await logoPicture(bytes);
    if (!picture) return null;
    const [row] = await sql<{ id: string }[]>`
      INSERT INTO uploads (company_id, content_type, bytes, size_bytes, width, height)
      VALUES (${where.companyId}, 'image/png', ${picture.bytes}, ${picture.bytes.length}, ${picture.width}, ${picture.height})
      RETURNING id`;
    return { url: mediaUrl(row.id), source: shortPage(where.page), tone: picture.tone };
  } catch (err) {
    console.warn(`Couldn't copy the logo from ${where.page}`, err);
    return null;
  }
}

/**
 * The logo as a PNG at most 900px wide (an SVG drawn at that size, after cleanSvg), with its see-through
 * background kept, and whether it is light (white, cream) or dark, from its own pixels.
 */
export async function logoPicture(bytes: Buffer): Promise<{ bytes: Buffer; width: number; height: number; tone: "light" | "dark" } | null> {
  const sharp = (await import("sharp")).default;
  const text = bytes.subarray(0, 600).toString("utf8");
  let input = bytes;
  let svg = false;
  if (/<svg\b/i.test(text) || /^\s*<\?xml/i.test(text)) {
    const clean = cleanSvg(bytes.toString("utf8").replace(/^\s*<\?xml[^>]*>\s*/i, ""));
    if (!clean) return null;
    input = Buffer.from(clean, "utf8");
    svg = true;
  }
  const image = sharp(input, { density: svg ? 300 : 72, limitInputPixels: 40_000_000 });
  const meta = await image.metadata();
  if (!meta.width || !meta.height) return null;
  const out = await image.resize({ width: 900, height: 400, fit: "inside", withoutEnlargement: !svg }).png().toBuffer({ resolveWithObject: true });
  if (out.info.width < 60 || out.info.height < 16) return null;
  const tone = await logoTone(out.data);
  if (!tone) return null;
  return { bytes: out.data, width: out.info.width, height: out.info.height, tone };
}

/** "light" or "dark" from the logo's visible pixels; null when nothing is visible. */
async function logoTone(png: Buffer): Promise<"light" | "dark" | null> {
  const sharp = (await import("sharp")).default;
  const { data, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  // A logo on a solid box (no see-through parts): its box is what shows, so a white box reads as dark ink
  // on light (fine on a light page) and a dark box as light.
  let opaque = true;
  for (let i = 3; i < data.length && opaque; i += info.channels * 7) opaque = data[i] > 250;
  if (opaque) {
    const at = (x: number, y: number) => {
      const i = (y * info.width + x) * info.channels;
      return 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    };
    const corners = (at(0, 0) + at(info.width - 1, 0) + at(0, info.height - 1) + at(info.width - 1, info.height - 1)) / 4;
    return corners > 160 ? "dark" : "light";
  }
  let sum = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += info.channels * 3) {
    const a = data[i + 3];
    if (a < 128) continue;
    sum += 0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2];
    count++;
  }
  if (count < 50) return null;
  return sum / count > 160 ? "light" : "dark";
}
