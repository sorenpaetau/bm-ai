import { looksLikeBottleShot } from "./bottle-cutout";

// Checks every picture copied from a winery's website for its story, photo wall, visit box and winery
// picture before it goes on a page (soren, Dec 14: "be a little more careful" choosing pictures). The AI
// picks pictures by their web address and description without seeing them, so we look at each one:
//
// - big enough to look sharp on a phone;
// - a photo, not a logo, icon or graphic (see-through parts, very few colours, a thin banner strip);
// - not a bottle shot (the page already shows the bottle): an open-source model finds the main subject;
// - faded or see-through edges, a common website effect, are cut off, and what's left is put on white.
//
// Pictures that fail are skipped and the next one the page offers is tried. Best effort, never throws.

/** Shortest long side for a story photo: phones show them up to about 400 points wide. */
export const MIN_PHOTO_SIDE = 480;

export type PreparedPhoto = { ok: true; bytes: Buffer; width: number; height: number; trimmed: boolean } | { ok: false; reason: string };

/** Rows (or columns) at an edge that are mostly see-through: how many to cut off. Pure, for tests. */
export function seeThroughBand(opaqueShare: number[], minShare = 0.5): number {
  let n = 0;
  while (n < opaqueShare.length && opaqueShare[n] < minShare) n++;
  return n;
}

/**
 * The photo, ready to copy: faded or see-through edges cut off, put on white, as a JPEG; or why it
 * shouldn't be used. `bottleCheck` false skips the bottle-shot check (it takes about a second).
 */
export async function preparePhoto(bytes: Buffer, opts: { bottleCheck?: boolean } = {}): Promise<PreparedPhoto> {
  try {
    const sharp = (await import("sharp")).default;
    const base = sharp(bytes, { limitInputPixels: 60_000_000 }).rotate();
    const meta = await base.metadata();
    let W = meta.autoOrient?.width ?? meta.width ?? 0;
    let H = meta.autoOrient?.height ?? meta.height ?? 0;
    if (!W || !H) return { ok: false, reason: "not a photo" };

    let image = base;
    let trimmed = false;
    if (meta.hasAlpha) {
      // See-through (or faded) bands at the edges: cut them off.
      const { data, info } = await base.clone().ensureAlpha().extractChannel(3).raw().toBuffer({ resolveWithObject: true });
      W = info.width;
      H = info.height;
      const solid = (v: number) => (v >= 250 ? 1 : 0);
      const rowShare = (y: number) => {
        let n = 0;
        for (let x = 0; x < W; x++) n += solid(data[y * W + x]);
        return n / W;
      };
      const colShare = (x: number) => {
        let n = 0;
        for (let y = 0; y < H; y++) n += solid(data[y * W + x]);
        return n / H;
      };
      const rows = Array.from({ length: H }, (_, y) => rowShare(y));
      const cols = Array.from({ length: W }, (_, x) => colShare(x));
      const top = seeThroughBand(rows);
      const bottom = seeThroughBand([...rows].reverse());
      const left = seeThroughBand(cols);
      const right = seeThroughBand([...cols].reverse());
      let box = { left, top, width: W - left - right, height: H - top - bottom };
      // A landscape whose sky was taken out (some sites layer their photos) would end up a thin strip:
      // keep it whole instead, with a plain white sky.
      if (box.width < W * 0.5 || box.height < H * 0.6 || box.width / box.height > 2.4) box = { left: 0, top: 0, width: W, height: H };
      // What's still see-through inside: a lot means a cut-out graphic or logo.
      let clear = 0;
      for (let y = box.top; y < box.top + box.height; y++) for (let x = box.left; x < box.left + box.width; x++) if (data[y * W + x] < 128) clear++;
      if (clear / (box.width * box.height) > 0.6) return { ok: false, reason: "a graphic with see-through parts, not a photo" };
      trimmed = box.width < W || box.height < H;
      image = sharp(await base.clone().extract(box).flatten({ background: "#ffffff" }).toBuffer());
      W = box.width;
      H = box.height;
    }

    if (Math.max(W, H) < MIN_PHOTO_SIDE) return { ok: false, reason: "too small to look sharp on a phone" };
    if (W / H > 3.2 || H / W > 2.2) return { ok: false, reason: "a banner strip, not a photo" };
    const out = await image.flatten({ background: "#ffffff" }).jpeg({ quality: 88 }).toBuffer();
    const stats = await sharp(out).stats();
    if (stats.entropy < 4) return { ok: false, reason: "too few colours: a graphic or logo, not a photo" };
    if (opts.bottleCheck !== false && (await looksLikeBottleShot(out)) === true) return { ok: false, reason: "a bottle shot" };
    return { ok: true, bytes: out, width: W, height: H, trimmed };
  } catch {
    return { ok: false, reason: "the picture couldn't be read" };
  }
}

/** A 64-bit fingerprint of how a picture looks (difference hash, as 64 "0"/"1"), to spot the same photo twice. */
export async function photoHash(bytes: Buffer): Promise<string | null> {
  try {
    const sharp = (await import("sharp")).default;
    const px = await sharp(bytes).rotate().flatten({ background: "#ffffff" }).greyscale().resize(9, 8, { fit: "fill" }).raw().toBuffer();
    let hash = "";
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) hash += px[y * 9 + x] > px[y * 9 + x + 1] ? "1" : "0";
    return hash;
  } catch {
    return null;
  }
}

/** True when two fingerprints are the same photo (resized, recompressed or slightly cropped). */
export function samePhoto(a: string, b: string): boolean {
  let bits = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) if (a[i] !== b[i]) bits++;
  return a.length === b.length && bits <= 6;
}
