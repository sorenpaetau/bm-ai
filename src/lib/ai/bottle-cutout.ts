import { createHash } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, rename, rm, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

// Cuts the bottle out of a winery's own bottle photo, so it stands on the page by itself (soren, Dec 14:
// the bottle photos "look clunky with the background"). Only the background is taken away: the bottle,
// its label and its colours stay exactly as the winery photographed them. Nothing is drawn or made up.
//
// How: an open-source model that finds the main object in a photo (ISNet "general use", Apache 2.0, the
// one the rembg project ships), run on our own server with onnxruntime-node (MIT). No outside service
// sees the photo and there is no account or key. The model file (about 180 MB) is downloaded once per
// server from the rembg project's releases and checked against its fingerprint.
//
// Careful by design: the cut-out is checked (one clear object, not a scene, clean edges, bottle-shaped)
// and when any check fails the original photo is kept. Best effort and never throws.

const MODEL_URL = "https://github.com/danielgatis/rembg/releases/download/v0.0.0/isnet-general-use.onnx";
const MODEL_SHA256 = "60920e99c45464f2ba57bee2ad08c919a52bbf852739e96947fbb4358c0d964a";
const MODEL_SIZE = 1024; // the model reads the photo at 1024 x 1024
const OUT_MAX = 1600; // the stored cut-out is at most this tall or wide, like every stored photo

export type CutoutResult =
  | { ok: true; bytes: Buffer; width: number; height: number; how: "model" | "already-clear"; checks: MaskChecks }
  | { ok: false; reason: string; checks?: MaskChecks };

/** What the checks measured on the model's answer (all shares from 0 to 1). */
export type MaskChecks = {
  /** How much of the photo is the object. */
  area: number;
  /** How much of the top, left and right edges the object touches (a scene runs off the edges). */
  sides: number;
  /** How much of the bottom edge it touches (a bottle may stand on the bottom edge). */
  bottom: number;
  /** How much of the object's outline is unsure (neither clearly bottle nor clearly background). */
  unsure: number;
  /** How much of the object is in its biggest piece (several loose pieces = several things). */
  biggest: number;
  /** Height over width of the object. */
  tall: number;
  /** How solid the lower half of the object is (a bottle's body is a solid upright block; people aren't). */
  bodyFill: number;
};

/** The limits a cut-out must meet to be used. Kept here so tests and the photo check can show them. */
export const LIMITS = {
  minArea: 0.03,
  maxArea: 0.8,
  maxSides: 0.03,
  maxBottom: 0.6,
  maxUnsure: 0.12,
  minBiggest: 0.85,
  minTall: 1.15,
};

/** Checks a mask (one byte per pixel, 0 = background, 255 = object). Pure, for tests. */
export function checkMask(mask: Uint8Array, width: number, height: number): MaskChecks {
  let solid = 0;
  let edge = 0;
  let unsure = 0;
  let minX = width,
    minY = height,
    maxX = -1,
    maxY = -1;
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const v = mask[y * width + x];
      if (v > 20) edge++;
      if (v >= 40 && v <= 215) unsure++;
      if (v > 128) {
        solid++;
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  const on = (x: number, y: number) => mask[y * width + x] > 128;
  let top = 0,
    left = 0,
    right = 0,
    bottom = 0;
  for (let x = 0; x < width; x++) {
    if (on(x, 0)) top++;
    if (on(x, height - 1)) bottom++;
  }
  for (let y = 0; y < height; y++) {
    if (on(0, y)) left++;
    if (on(width - 1, y)) right++;
  }
  let body = 0;
  let bodyAll = 0;
  if (maxX >= minX)
    for (let y = Math.round(minY + (maxY - minY) * 0.45); y <= maxY; y++)
      for (let x = minX; x <= maxX; x++) {
        bodyAll++;
        if (mask[y * width + x] > 128) body++;
      }
  return {
    bodyFill: bodyAll ? body / bodyAll : 0,
    area: solid / (width * height),
    sides: Math.max(top / width, left / height, right / height),
    bottom: bottom / width,
    unsure: edge ? unsure / edge : 1,
    biggest: solid ? biggestPiece(mask, width, height) / solid : 0,
    tall: maxX >= minX ? (maxY - minY + 1) / (maxX - minX + 1) : 0,
  };
}

/** Why a mask fails the limits, or null when it passes. */
export function failedCheck(c: MaskChecks): string | null {
  if (c.area < LIMITS.minArea) return "found nothing clear to cut out";
  if (c.area > LIMITS.maxArea) return "the object fills the photo";
  if (c.sides > LIMITS.maxSides || c.bottom > LIMITS.maxBottom) return "it is a scene, not a bottle on a background";
  if (c.unsure > LIMITS.maxUnsure) return "the edges are unclear";
  if (c.biggest < LIMITS.minBiggest) return "more than one thing in the photo";
  if (c.tall < LIMITS.minTall) return "not bottle-shaped";
  return null;
}

/** Pixels in the biggest connected piece of the mask (4-neighbour flood fill). */
function biggestPiece(mask: Uint8Array, width: number, height: number): number {
  const seen = new Uint8Array(width * height);
  const stack = new Int32Array(width * height);
  let best = 0;
  for (let start = 0; start < width * height; start++) {
    if (seen[start] || mask[start] <= 128) continue;
    let size = 0;
    let top = 0;
    stack[top++] = start;
    seen[start] = 1;
    while (top) {
      const i = stack[--top];
      size++;
      const x = i % width;
      const near = [x > 0 ? i - 1 : -1, x < width - 1 ? i + 1 : -1, i - width, i + width];
      for (const n of near)
        if (n >= 0 && n < width * height && !seen[n] && mask[n] > 128) {
          seen[n] = 1;
          stack[top++] = n;
        }
    }
    if (size > best) best = size;
  }
  return best;
}

type Session = { run(feeds: Record<string, unknown>): Promise<Record<string, { data: Float32Array; dims: readonly number[] }>>; inputNames: readonly string[] };
let session: Promise<{ session: Session; Tensor: new (type: "float32", data: Float32Array, dims: number[]) => unknown } | null> | null = null;

/** The model, loaded once per server. Null when it can't be had here (no download, no runtime). */
function loadModel() {
  session ??= (async () => {
    try {
      const file = await modelFile();
      const ort = await import("onnxruntime-node");
      const s = await ort.InferenceSession.create(file, { executionProviders: ["cpu"], graphOptimizationLevel: "all" });
      return { session: s as unknown as Session, Tensor: ort.Tensor as never };
    } catch (err) {
      console.warn("The bottle cut-out model isn't available here; bottle photos keep their background.", err);
      session = null; // try again next time
      return null;
    }
  })();
  return session;
}

/** The model file on this server: CUTOUT_MODEL_PATH if set, else downloaded once into the temp folder. */
async function modelFile(): Promise<string> {
  if (process.env.CUTOUT_MODEL_PATH) return process.env.CUTOUT_MODEL_PATH;
  const dir = path.join(tmpdir(), "bm-cutout");
  const file = path.join(dir, "isnet-general-use.onnx");
  if ((await stat(file).catch(() => null))?.size) return file;
  await mkdir(dir, { recursive: true });
  const part = `${file}.${process.pid}.part`;
  const res = await fetch(process.env.CUTOUT_MODEL_URL || MODEL_URL, { redirect: "follow", signal: AbortSignal.timeout(120_000) });
  if (!res.ok || !res.body) throw new Error(`model download failed (${res.status})`);
  const hash = createHash("sha256");
  const body = Readable.fromWeb(res.body as never);
  body.on("data", (chunk: Buffer) => hash.update(chunk));
  await pipeline(body, createWriteStream(part));
  if (!process.env.CUTOUT_MODEL_URL && hash.digest("hex") !== MODEL_SHA256) {
    await rm(part, { force: true });
    throw new Error("the downloaded model isn't the expected file");
  }
  await rename(part, file);
  return file;
}

/**
 * The bottle on a see-through background, trimmed to the bottle, as a WebP; or why the original photo
 * should be kept. `bytes` is any photo sharp reads (JPEG, PNG, WebP).
 */
export async function cutOutBottle(bytes: Buffer): Promise<CutoutResult> {
  try {
    const sharp = (await import("sharp")).default;
    const base = sharp(bytes, { limitInputPixels: 60_000_000 }).rotate();
    const meta = await base.metadata();
    if (!meta.width || !meta.height) return { ok: false, reason: "not a photo" };

    // The photo, at most 1600px, as RGBA pixels.
    const { data: rgba, info } = await base
      .clone()
      .resize({ width: OUT_MAX, height: OUT_MAX, fit: "inside", withoutEnlargement: true })
      .ensureAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    const W = info.width;
    const H = info.height;

    // A photo that is already a cut-out (see-through all round): just trim it.
    if (meta.hasAlpha) {
      const alpha = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) alpha[i] = rgba[i * 4 + 3];
      const checks = checkMask(alpha, W, H);
      if (clearAllRound(alpha, W, H) && !failedCheck(checks)) {
        const out = await finish(sharp, rgba, W, H, alpha);
        return { ok: true, how: "already-clear", checks, ...out };
      }
    }

    const found = await mainSubject(sharp, bytes, W, H);
    if (!found) return { ok: false, reason: "the cut-out model isn't available" };
    const { small, checks } = found;
    const failed = failedCheck(checks);
    if (failed) return { ok: false, reason: failed, checks };

    // Back to the photo's own size, with the faint halo around the bottle taken away.
    const big = await sharp(Buffer.from(small), { raw: { width: MODEL_SIZE, height: MODEL_SIZE, channels: 1 } })
      .resize(W, H, { fit: "fill", kernel: "lanczos3" })
      .extractChannel(0)
      .raw()
      .toBuffer();
    const alpha = new Uint8Array(W * H);
    for (let i = 0; i < W * H; i++) alpha[i] = Math.max(0, Math.min(255, Math.round(((big[i] - 24) * 255) / (232 - 24))));

    // Edge pixels are part bottle, part background: take the background's colour out of them so no
    // white (or grey) fringe shows on a dark page.
    const bg = borderColour(rgba, W, H);
    for (let i = 0; i < W * H; i++) {
      const a = alpha[i] / 255;
      if (a <= 0.02 || a >= 0.98) continue;
      for (let c = 0; c < 3; c++) {
        const v = (rgba[i * 4 + c] - (1 - a) * bg[c]) / a;
        rgba[i * 4 + c] = Math.max(0, Math.min(255, Math.round(v)));
      }
    }
    const out = await finish(sharp, rgba, W, H, alpha);
    return { ok: true, how: "model", checks, ...out };
  } catch (err) {
    console.warn("Couldn't cut the bottle out of its photo", err);
    return { ok: false, reason: "the photo couldn't be read" };
  }
}

/**
 * The model's map of the photo's main subject (1024 x 1024, 0 = background, 255 = subject) and its
 * checks, measured in the photo's own proportions. Null when the model isn't available here.
 */
async function mainSubject(sharp: (typeof import("sharp"))["default"], bytes: Buffer, W: number, H: number) {
  const model = await loadModel();
  if (!model) return null;
  // What the model reads: the photo squeezed to 1024 x 1024 on white, each colour as (value / 255 - 0.5).
  const square = await sharp(bytes, { limitInputPixels: 60_000_000 })
    .rotate()
    .flatten({ background: "#ffffff" })
    .resize(MODEL_SIZE, MODEL_SIZE, { fit: "fill" })
    .removeAlpha()
    .raw()
    .toBuffer();
  const plane = MODEL_SIZE * MODEL_SIZE;
  const input = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    input[i] = square[i * 3] / 255 - 0.5;
    input[plane + i] = square[i * 3 + 1] / 255 - 0.5;
    input[2 * plane + i] = square[i * 3 + 2] / 255 - 0.5;
  }
  const tensor = new model.Tensor("float32", input, [1, 3, MODEL_SIZE, MODEL_SIZE]);
  const outputs = await model.session.run({ [model.session.inputNames[0]]: tensor });
  const pred = Object.values(outputs)[0].data;

  // The model's answer, stretched to 0..255 (its own scale varies from photo to photo).
  let lo = Infinity,
    hi = -Infinity;
  for (let i = 0; i < plane; i++) {
    if (pred[i] < lo) lo = pred[i];
    if (pred[i] > hi) hi = pred[i];
  }
  const small = new Uint8Array(plane);
  if (hi > lo) for (let i = 0; i < plane; i++) small[i] = Math.round(((pred[i] - lo) / (hi - lo)) * 255);
  // The model saw the photo squeezed into a square: measure the shape in the photo's own proportions.
  const squeezed = checkMask(small, MODEL_SIZE, MODEL_SIZE);
  return { small, checks: { ...squeezed, tall: (squeezed.tall * H) / W } };
}

/**
 * True when a photo is mainly a bottle shot (one bottle-shaped thing standing clear of the edges), which
 * the winery's story and photo wall shouldn't use: the page already shows the bottle. Null when the
 * model isn't available here. For photos of the place and its people (see picture-checks.ts).
 */
export async function looksLikeBottleShot(bytes: Buffer): Promise<boolean | null> {
  return (await subjectChecks(bytes)).bottle;
}

/** The main subject's checks and whether it is a bottle shot (both null without the model). */
export async function subjectChecks(bytes: Buffer): Promise<{ bottle: boolean | null; checks: MaskChecks | null }> {
  try {
    const sharp = (await import("sharp")).default;
    const meta = await sharp(bytes).rotate().metadata();
    const [W, H] = meta.autoOrient ? [meta.autoOrient.width, meta.autoOrient.height] : [meta.width ?? 1, meta.height ?? 1];
    const found = await mainSubject(sharp, bytes, W, H);
    if (!found) return { bottle: null, checks: null };
    return { bottle: isBottleShot(found.checks), checks: found.checks };
  } catch {
    return { bottle: null, checks: null };
  }
}

/** The checks of a bottle shot: one clear, tall, narrow thing that doesn't run off the sides. Pure, for tests. */
export function isBottleShot(c: MaskChecks): boolean {
  return c.area >= 0.015 && c.area <= 0.45 && c.sides <= 0.03 && c.biggest >= 0.8 && c.tall >= 2.2 && c.bodyFill >= 0.85 && c.unsure <= 0.25;
}

/** True when at least 90% of the photo's edge is see-through. */
function clearAllRound(alpha: Uint8Array, W: number, H: number): boolean {
  let clear = 0;
  let all = 0;
  for (let x = 0; x < W; x++) {
    all += 2;
    if (alpha[x] < 16) clear++;
    if (alpha[(H - 1) * W + x] < 16) clear++;
  }
  for (let y = 0; y < H; y++) {
    all += 2;
    if (alpha[y * W] < 16) clear++;
    if (alpha[y * W + W - 1] < 16) clear++;
  }
  return clear / all >= 0.9;
}

/** The typical colour of the photo's edge (the middle value of each colour), i.e. its background. */
function borderColour(rgba: Buffer, W: number, H: number): [number, number, number] {
  const values: number[][] = [[], [], []];
  const add = (i: number) => {
    for (let c = 0; c < 3; c++) values[c].push(rgba[i * 4 + c]);
  };
  for (let x = 0; x < W; x += 2) {
    add(x);
    add((H - 1) * W + x);
  }
  for (let y = 0; y < H; y += 2) {
    add(y * W);
    add(y * W + W - 1);
  }
  return values.map((v) => v.sort((a, b) => a - b)[v.length >> 1] ?? 255) as [number, number, number];
}

/** Puts the alpha in, trims to the bottle with a little air around it, and stores it as a WebP. */
async function finish(sharp: (typeof import("sharp"))["default"], rgba: Buffer, W: number, H: number, alpha: Uint8Array) {
  let minX = W,
    minY = H,
    maxX = -1,
    maxY = -1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = y * W + x;
      rgba[i * 4 + 3] = alpha[i];
      if (alpha[i] > 8) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  const pad = Math.round(Math.max(maxX - minX, maxY - minY) * 0.02);
  const left = Math.max(0, minX - pad);
  const top = Math.max(0, minY - pad);
  const width = Math.min(W, maxX + pad + 1) - left;
  const height = Math.min(H, maxY + pad + 1) - top;
  const { data, info } = await sharp(rgba, { raw: { width: W, height: H, channels: 4 } })
    .extract({ left, top, width, height })
    .webp({ quality: 88, alphaQuality: 100, effort: 5 })
    .toBuffer({ resolveWithObject: true });
  return { bytes: data, width: info.width, height: info.height };
}
