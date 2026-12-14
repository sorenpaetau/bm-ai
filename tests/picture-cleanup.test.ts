import assert from "node:assert/strict";
import { test } from "node:test";
import sharp from "sharp";
import { checkMask, failedCheck, isBottleShot, LIMITS } from "../src/lib/ai/bottle-cutout";
import { photoHash, preparePhoto, samePhoto, seeThroughBand } from "../src/lib/ai/picture-checks";

/** A mask (0 or 255 per pixel) with the given boxes switched on. */
function mask(w: number, h: number, boxes: Array<[number, number, number, number]>): Uint8Array {
  const m = new Uint8Array(w * h);
  for (const [x0, y0, x1, y1] of boxes) for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) m[y * w + x] = 255;
  return m;
}

test("a bottle standing alone on a plain background passes the cut-out checks", () => {
  // A tall body with a narrow neck, in the middle of a 100 x 100 photo.
  const c = checkMask(mask(100, 100, [[40, 40, 60, 92], [47, 10, 53, 40]]), 100, 100);
  assert.equal(failedCheck(c), null);
  assert.ok(c.tall > LIMITS.minTall);
  assert.ok(c.bodyFill > 0.85);
});

test("a scene, a photo it fills, two things or a wide object keep their original photo", () => {
  // A landscape that runs off both sides.
  assert.match(failedCheck(checkMask(mask(100, 100, [[0, 50, 100, 100]]), 100, 100)) ?? "", /scene|fills/);
  // Nearly the whole photo.
  assert.match(failedCheck(checkMask(mask(100, 100, [[5, 5, 95, 95]]), 100, 100)) ?? "", /fills/);
  // Two bottles side by side.
  assert.match(failedCheck(checkMask(mask(100, 100, [[20, 20, 32, 90], [60, 20, 72, 90]]), 100, 100)) ?? "", /more than one/);
  // A wide box.
  assert.match(failedCheck(checkMask(mask(100, 100, [[20, 40, 80, 70]]), 100, 100)) ?? "", /bottle-shaped/);
  // Nothing.
  assert.match(failedCheck(checkMask(mask(100, 100, []), 100, 100)) ?? "", /nothing/);
});

test("a bottle shot is told apart from a person standing in a photo", () => {
  const bottle = checkMask(mask(100, 100, [[45, 30, 55, 92], [48, 8, 52, 30]]), 100, 100);
  assert.equal(isBottleShot(bottle), true);
  // A person: legs apart leave the lower half far from solid.
  const person = checkMask(mask(100, 100, [[44, 8, 56, 20], [38, 20, 62, 55], [38, 55, 46, 92], [54, 55, 62, 92]]), 100, 100);
  assert.equal(isBottleShot(person), false);
});

test("faded or see-through edges are measured from the outside in", () => {
  assert.equal(seeThroughBand([0, 0.1, 0.3, 0.9, 1, 1]), 3);
  assert.equal(seeThroughBand([1, 1, 1]), 0);
  assert.equal(seeThroughBand([0, 0, 0]), 3);
});

/** A busy photo-like picture: smooth colour gradients plus noise. */
async function photo(w: number, h: number, seed = 1): Promise<Buffer> {
  const px = Buffer.alloc(w * h * 3);
  let r = seed;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      r = (r * 1103515245 + 12345) & 0x7fffffff;
      const n = r % 60;
      const i = (y * w + x) * 3;
      px[i] = (x * 200) / w + n;
      px[i + 1] = (y * 180) / h + n;
      px[i + 2] = ((x + y) * 120) / (w + h) + n;
    }
  return sharp(px, { raw: { width: w, height: h, channels: 3 } }).jpeg().toBuffer();
}

test("story photos that are too small, a thin banner or a flat graphic are skipped", async () => {
  assert.equal((await preparePhoto(await photo(300, 200), { bottleCheck: false })).ok, false);
  const banner = await preparePhoto(await photo(1600, 300), { bottleCheck: false });
  assert.ok(!banner.ok && /banner/.test(banner.reason));
  const flat = await sharp({ create: { width: 900, height: 600, channels: 3, background: "#7a2030" } }).png().toBuffer();
  const graphic = await preparePhoto(flat, { bottleCheck: false });
  assert.ok(!graphic.ok && /colours/.test(graphic.reason));
  const good = await preparePhoto(await photo(900, 600), { bottleCheck: false });
  assert.ok(good.ok && good.width === 900 && !good.trimmed);
});

test("a photo with a see-through fade at the bottom has the fade cut off and is put on white", async () => {
  const w = 900;
  const h = 700;
  const rgb = await sharp(await photo(w, h)).raw().toBuffer();
  const rgba = Buffer.alloc(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    const y = Math.floor(i / w);
    rgba[i * 4] = rgb[i * 3];
    rgba[i * 4 + 1] = rgb[i * 3 + 1];
    rgba[i * 4 + 2] = rgb[i * 3 + 2];
    rgba[i * 4 + 3] = y < 600 ? 255 : Math.max(0, 255 - (y - 600) * 6);
  }
  const png = await sharp(rgba, { raw: { width: w, height: h, channels: 4 } }).png().toBuffer();
  const out = await preparePhoto(png, { bottleCheck: false });
  assert.ok(out.ok && out.trimmed && out.height <= 610 && out.height >= 590);
  const meta = await sharp(out.bytes).metadata();
  assert.equal(meta.format, "jpeg");
});

test("the same photo saved twice is recognised, a different one is not", async () => {
  const a = await photo(800, 600, 1);
  const again = await sharp(a).resize(640).jpeg({ quality: 70 }).toBuffer();
  const other = await sharp(await photo(800, 600, 1)).flop().toBuffer();
  const [ha, hb, hc] = await Promise.all([photoHash(a), photoHash(again), photoHash(other)]);
  assert.ok(ha && hb && hc);
  assert.equal(samePhoto(ha, hb), true);
  assert.equal(samePhoto(ha, hc), false);
});
