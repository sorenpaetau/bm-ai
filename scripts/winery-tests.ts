import { sql } from "../src/lib/db";
import { copySiteLogo } from "../src/lib/ai/brand-logo";
import { cutOutHeroPhoto } from "../src/lib/ai/hero-cutout";
import { copySitePicture } from "../src/lib/ai/site-photos";
import { FAMILY_ID, shortPage } from "../src/lib/ai/winery";
import { clickKind, clickLabel, contentLinks, type PageLink } from "../src/lib/clicks";
import { slugify } from "../src/lib/codes";
import { DEMO_COMPANY } from "../src/lib/demo";
import { preparePhoto } from "../src/lib/ai/picture-checks";
import { mediaUrl, uploadIdFromUrl } from "../src/lib/image-type";
import { LandingContent, type Section } from "../src/lib/landing";
import {
  knownLogo,
  knownStoryPictures,
  packBrandKit,
  needsRebuild,
  needsStory,
  pictureKey,
  placeStoryPictures,
  rebuildWithStory,
  storyPictureJobs,
  TEST_PACKS,
  TEST_STYLES,
  testContent,
  testPictures,
  testSku,
  testWineName,
  withTestPictures,
  type StoredPicture,
  type TestPack,
} from "../src/lib/winery-tests";

// Stores Jens's five-winery test (src/lib/winery-tests) in the database, on every deploy:
//
// - one account per winery, started by B&M (started_by_bm) and never verified, so nothing can go live;
// - one draft page per wine, built by the same page builder the live AI writer uses, with the bottle's
//   and the winery's pictures copied from the winery's OWN website into our storage;
// - the winery's own look (colours, fonts, logo copied from its own site) on every page, for the
//   "Their own look" style (Dec 14 2026);
// - made-up taps, button clicks and sign-ups (companies.sample_numbers) so the analytics page shows
//   what a winery would see. Sign-ups use example.com addresses.
//
// Safe to re-run: pages that already exist are left alone (a page that is still untouched and missed
// its pictures gets another try), and sample numbers are only added once. Never fails the deploy.

const TIME_CAP_MS = 150_000;
const started = Date.now();

async function main() {
  for (const pack of TEST_PACKS) {
    if (Date.now() - started > TIME_CAP_MS) {
      console.warn("winery tests: out of time, the rest is done on the next deploy");
      break;
    }
    try {
      await storePack(pack);
    } catch (err) {
      console.warn(`winery tests: ${pack.company.name} failed`, err);
    }
  }
  try {
    await seedDemoClicks();
  } catch (err) {
    console.warn("winery tests: demo clicks failed", err);
  }
}

async function storePack(pack: TestPack) {
  const c = pack.company;
  let [company] = await sql<{ id: string }[]>`SELECT id FROM companies WHERE test_pack = ${pack.key}`;
  if (!company) {
    [company] = await sql<{ id: string }[]>`
      INSERT INTO companies (name, vertical, city, state, website, started_by_bm, sample_numbers, test_pack)
      VALUES (${c.name}, 'wine_spirits', ${c.city}, ${c.state}, ${c.website}, true, true, ${pack.key})
      RETURNING id`;
  }
  const companyId = company.id;

  const existing = await sql<{ id: string; sku: string; content: unknown; untouched: boolean }[]>`
    SELECT id, sku, content, updated_at = created_at AS untouched FROM products
    WHERE company_id = ${companyId} AND sku LIKE 'BM-TEST-%'`;

  // The winery's own look and its logo, the same on every page: the logo is copied once.
  let logo = knownLogo(pack, existing.map((e) => e.content));
  if (!logo && pack.look) {
    const sites = [c.website, ...c.ownSites];
    logo = await copySiteLogo({ page: pack.look.logo.page, url: pack.look.logo.url, ownSites: sites, companyId });
    if (logo) console.log(`winery tests: ${c.name}: logo copied (${logo.tone})`);
  }
  const kit = packBrandKit(pack, logo);
  const withKit = (content: LandingContent): LandingContent =>
    kit && JSON.stringify(content.theme.brand) !== JSON.stringify(kit) ? { ...content, theme: { ...content.theme, brand: kit } } : content;

  // The winery's picture is the same on every page: copy it once and reuse it (one copy even when
  // three pages ask at once).
  const knownWinery = findWineryPicture(pack, existing.map((e) => e.content));
  let winery: Promise<StoredPicture | null> | null = knownWinery ? Promise.resolve(knownWinery) : null;
  const wineryPicture = (): Promise<StoredPicture | null> => {
    if (winery) return winery;
    const pic = testPictures(pack, 0).winery;
    winery = pic ? copySitePicture(pic.url, { companyId, page: pic.page, alt: pic.alt, check: true }) : Promise.resolve(null);
    return winery;
  };

  // The story's and the photo wall's pictures (Dec 14 2026) are shared by every page too: each is copied
  // once, and pictures an earlier deploy copied are found again by page and description.
  const storyCopies = new Map<string, Promise<StoredPicture | null>>(
    [...knownStoryPictures(existing.map((e) => e.content))].map(([key, pic]) => [key, Promise.resolve(pic)]),
  );
  let pictures = 0;
  const withStoryPictures = async (content: LandingContent): Promise<LandingContent> => {
    const jobs = storyPictureJobs(pack, content);
    if (!jobs.length) return content;
    const copied = new Map<string, StoredPicture | null>();
    for (const job of jobs) {
      let copy = storyCopies.get(job.key);
      if (!copy) {
        copy = copySitePicture(job.url, { companyId, page: job.page, alt: job.alt, check: true }).then((pic) => {
          if (pic) pictures++;
          return pic;
        });
        storyCopies.set(job.key, copy);
      }
      copied.set(job.key, await copy);
    }
    return placeStoryPictures(content, copied);
  };

  // Story pictures copied before Dec 14 2026 with see-through or faded edges (some sites layer their
  // photos): put on white with the faded edges cut off, once per picture (picture-checks.ts).
  const cleaned = new Map<string, Promise<string | null>>();
  const cleanOne = (url: string): Promise<string | null> => {
    const id = uploadIdFromUrl(url);
    if (!id) return Promise.resolve(null);
    let job = cleaned.get(id);
    if (!job) {
      job = (async () => {
        const [row] = await sql<{ bytes: Buffer; contentType: string }[]>`
          SELECT bytes, content_type FROM uploads WHERE id = ${id} AND company_id = ${companyId}`;
        if (!row || row.contentType === "image/jpeg") return null;
        const ready = await preparePhoto(row.bytes, { bottleCheck: false });
        if (!ready.ok) return null;
        const [stored] = await sql<{ id: string }[]>`
          INSERT INTO uploads (company_id, content_type, bytes, size_bytes, width, height)
          VALUES (${companyId}, 'image/jpeg', ${ready.bytes}, ${ready.bytes.length}, ${ready.width}, ${ready.height})
          RETURNING id`;
        pictures++;
        return mediaUrl(stored.id);
      })().catch(() => null);
      cleaned.set(id, job);
    }
    return job;
  };
  const cleanSeeThrough = async (content: LandingContent): Promise<LandingContent> => {
    const fix = async <T extends { url: string }>(imgs: T[]): Promise<T[]> =>
      Promise.all(imgs.map(async (img) => ((await cleanOne(img.url)) ? { ...img, url: (await cleanOne(img.url))! } : img)));
    const sections = await Promise.all(
      content.sections.map(async (s): Promise<Section> => {
        if (s.type === "about") return { ...s, parts: await Promise.all(s.parts.map(async (part) => ({ ...part, images: await fix(part.images) }))) };
        if (s.type === "story" || s.type === "visit" || s.id === FAMILY_ID) return { ...s, images: await fix(s.images ?? []) } as Section;
        return s;
      }),
    );
    return { ...content, sections };
  };

  let made = 0;
  let upgraded = 0;
  let restyledPages = 0;
  let cutouts = 0;
  await runLimited(
    pack.wines.map((_, i) => async () => {
      const sku = testSku(i);
      const before = existing.find((e) => e.sku === sku);
      const name = testWineName(pack, i);
      const pics = testPictures(pack, i);

      if (before) {
        // Only pages nobody has edited yet: they get the winery's story (pages made before Dec 14 2026)
        // and another try at any picture that couldn't be copied before.
        const parsed = LandingContent.safeParse(before.content);
        if (!before.untouched || !parsed.success) return;
        let content = parsed.data;
        // Rebuilt from the pack when it has no story yet, or the pack now plans other pictures for it.
        const story = needsStory(pack, content);
        const rebuilt = story || needsRebuild(pack, i, content);
        if (rebuilt) content = rebuildWithStory(pack, i, content);
        // The page style we suggest for this winery (TEST_STYLES), when it changes.
        const style = TEST_STYLES[pack.key];
        const restyled = Boolean(style) && content.theme.style !== style;
        if (restyled) content = { ...content, theme: { ...content.theme, style } };
        const needsBottle = !content.hero.imageUrl && pics.bottle;
        const needsWinery = content.sections.some((s) => s.type === "products" && s.sitePhoto);
        const bottle = needsBottle && pics.bottle ? await copyBottle(pics.bottle, companyId, before.id) : null;
        const wineryPic = needsWinery ? await wineryPicture() : null;
        pictures += Number(Boolean(bottle));
        if (bottle || wineryPic) content = withTestPictures(content, { bottle, winery: wineryPic });
        // Pictures copied before the picture checks with see-through or faded edges are cleaned once.
        const withStory = await cleanSeeThrough(await withStoryPictures(content));
        // The bottle cut out of its photo's background, once (Dec 14 2026).
        const cut = await cutOutHeroPhoto(withStory, { companyId, productId: before.id });
        const placed = withKit(cut.content);
        if (!rebuilt && !restyled && !bottle && !wineryPic && JSON.stringify(placed) === JSON.stringify(parsed.data)) return;
        upgraded += Number(rebuilt);
        restyledPages += Number(restyled);
        cutouts += Number(placed.hero.imageCutout === true && withStory.hero.imageCutout === undefined);
        // updated_at is left as it was, so the page still counts as untouched by people.
        await sql`UPDATE products SET content = ${sql.json(placed)} WHERE id = ${before.id}`;
        return;
      }

      const slug = await uniqueSlug(slugify(`${c.name} ${name}`));
      const draft = testContent(pack, i);
      const [row] = await sql<{ id: string }[]>`
        INSERT INTO products (company_id, sku, name, description, slug, content, brand_links, vertical)
        VALUES (${companyId}, ${sku}, ${name}, ${""}, ${slug}, ${sql.json(draft)}, ${[c.website, pack.wines[i].wine.pageUrl]}, 'wine_spirits')
        RETURNING id`;
      made++;
      const bottle = pics.bottle ? await copyBottle(pics.bottle, companyId, row.id) : null;
      const wineryPic = await wineryPicture();
      pictures += Number(Boolean(bottle));
      const withStory = await cleanSeeThrough(await withStoryPictures(withTestPictures(draft, { bottle, winery: wineryPic })));
      const cut = await cutOutHeroPhoto(withStory, { companyId, productId: row.id });
      const content = withKit(cut.content);
      cutouts += Number(content.hero.imageCutout === true);
      await sql`UPDATE products SET content = ${sql.json(content)} WHERE id = ${row.id}`;
    }),
    3,
  );
  if (!knownWinery && (await winery)) pictures++;

  await seedSampleNumbers(pack, companyId);
  console.log(
    `winery tests: ${c.name}: ${made} new pages, ${upgraded} pages given the winery's story, ${restyledPages} pages restyled, ${pictures} pictures copied, ${cutouts} bottles cut out`,
  );
}

function copyBottle(pic: { url: string; page: string; alt: string }, companyId: string, productId: string) {
  return copySitePicture(pic.url, { companyId, productId, page: pic.page, alt: pic.alt });
}

/** The winery picture an earlier run already copied, from any of the winery's test pages. */
function findWineryPicture(pack: TestPack, contents: unknown[]): StoredPicture | null {
  const wanted = pictureKey(shortPage(pack.shared.winery.pageUrl), pack.shared.winery.photoAlt);
  for (const raw of contents) {
    const parsed = LandingContent.safeParse(raw);
    if (!parsed.success) continue;
    for (const s of parsed.data.sections) {
      const img = s.type === "products" ? (s.images ?? []).find((i) => pictureKey(i.source ?? "", i.alt) === wanted) : undefined;
      if (img?.source) return { url: img.url, alt: img.alt, source: img.source };
    }
  }
  return null;
}

async function uniqueSlug(base: string): Promise<string> {
  const root = base || "wine";
  for (let n = 1; n < 50; n++) {
    const slug = n === 1 ? root : `${root}-${n}`;
    const [hit] = await sql`SELECT 1 FROM products WHERE slug = ${slug}`;
    if (!hit) return slug;
  }
  return `${root}-${Date.now().toString(36)}`;
}

async function runLimited(jobs: (() => Promise<void>)[], limit: number) {
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: limit }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        if (Date.now() - started > TIME_CAP_MS) return;
        await job().catch((err) => console.warn("winery tests: a page failed", err));
      }
    }),
  );
}

// ---------------------------------------------------------------------------------------------
// Sample numbers

/** Small, repeatable random numbers, so every deploy makes the same kind of picture. */
function random(seed: string) {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const CITIES: [string, string, number][] = [
  ["Napa", "CA", 14], ["St. Helena", "CA", 8], ["San Francisco", "CA", 12], ["Los Angeles", "CA", 10], ["Sacramento", "CA", 5],
  ["San Diego", "CA", 5], ["Seattle", "WA", 4], ["Dallas", "TX", 5], ["Chicago", "IL", 5], ["New York", "NY", 7],
  ["Miami", "FL", 3], ["Denver", "CO", 3], ["Phoenix", "AZ", 3], ["Atlanta", "GA", 3],
];
const FIRST_NAMES = ["Alex", "Sam", "Jordan", "Taylor", "Casey", "Morgan", "Jamie", "Riley", "Drew", "Avery", "Quinn", "Reese"];

function pick<T>(rand: () => number, items: T[], weight: (t: T) => number = () => 1): T {
  const total = items.reduce((n, t) => n + weight(t), 0);
  let r = rand() * total;
  for (const t of items) if ((r -= weight(t)) <= 0) return t;
  return items[items.length - 1];
}

/** How likely a shopper is to tap each kind of button, for made-up clicks. */
const KIND_WEIGHT: Record<string, number> = { shop: 10, gifts: 6, club: 5, visit: 3, find: 2, contact: 1, other: 1 };
/** Made-up clicks carry this in their visitor id; a new value replaces older made-up clicks on the next deploy. */
const SAMPLE_CLICKS = "sample3";

/** True when the company's made-up clicks are the current kind (older ones are removed so they're redone). */
async function sampleClicksCurrent(companyId: string): Promise<boolean> {
  const [current] = await sql`SELECT 1 FROM link_clicks WHERE company_id = ${companyId} AND visitor_id LIKE ${SAMPLE_CLICKS + "-%"} LIMIT 1`;
  if (current) return true;
  await sql`DELETE FROM link_clicks WHERE company_id = ${companyId} AND visitor_id LIKE 'sample%'`;
  return false;
}

async function seedSampleNumbers(pack: TestPack, companyId: string) {
  const [flag] = await sql<{ sampleNumbers: boolean }[]>`SELECT sample_numbers FROM companies WHERE id = ${companyId}`;
  if (!flag?.sampleNumbers) return;
  const [hasTaps] = await sql`SELECT 1 FROM taps WHERE company_id = ${companyId} LIMIT 1`;
  const clicksCurrent = await sampleClicksCurrent(companyId);
  if (hasTaps && clicksCurrent) return;
  const products = await sql<{ id: string; content: unknown }[]>`
    SELECT id, content FROM products WHERE company_id = ${companyId} AND sku LIKE 'BM-TEST-%' ORDER BY sku`;
  if (!products.length) return;
  await seedActivity({ seed: pack.key, companyId, products, days: 90, perDay: 9, clicksOnly: Boolean(hasTaps) });
}

/** Ridgeline Cellars (the fictional demo) gets made-up button clicks once, to match its made-up taps. */
async function seedDemoClicks() {
  const [company] = await sql<{ id: string }[]>`SELECT id FROM companies WHERE name = ${DEMO_COMPANY.name}`;
  if (!company) return;
  if (await sampleClicksCurrent(company.id)) return;
  const products = await sql<{ id: string; content: unknown }[]>`
    SELECT id, coalesce(published_content, content) AS content FROM products WHERE company_id = ${company.id} AND status = 'published'`;
  if (!products.length) return;
  await seedActivity({ seed: "ridgeline", companyId: company.id, products, days: 90, perDay: 6, clicksOnly: true });
}

async function seedActivity(o: {
  seed: string;
  companyId: string;
  products: { id: string; content: unknown }[];
  days: number;
  perDay: number;
  clicksOnly?: boolean;
}) {
  const rand = random(o.seed);
  const pages = o.products.map((p, i) => {
    const parsed = LandingContent.safeParse(p.content);
    const links = parsed.success ? contentLinks(parsed.data) : [];
    return { id: p.id, links, content: parsed.success ? parsed.data : null, weight: i === 0 ? 3 : 1 };
  });
  const taps: Record<string, unknown>[] = [];
  const clicks: Record<string, unknown>[] = [];
  const optins: Record<string, unknown>[] = [];
  const now = Date.now();
  let visitorNo = 0;

  for (let d = o.days - 1; d >= 0; d--) {
    // Gentle growth over the period, a little busier at weekends.
    const day = new Date(now - d * 86_400_000);
    const weekend = day.getDay() === 0 || day.getDay() === 6;
    const count = Math.round(o.perDay * (0.5 + (o.days - d) / o.days) * (weekend ? 1.4 : 1) * (0.7 + rand() * 0.6));
    for (let n = 0; n < count; n++) {
      const at = new Date(day.getTime() - Math.floor(rand() * 12 * 3_600_000));
      if (at.getTime() > now) continue;
      const page = pick(rand, pages, (p) => p.weight);
      const visitor = `sample-${o.seed}-${visitorNo++}`;
      const [city, region] = pick(rand, CITIES, (c) => c[2]);
      if (!o.clicksOnly) {
        const ios = rand() < 0.58;
        taps.push({
          tag_code: null,
          product_id: page.id,
          company_id: o.companyId,
          source: rand() < 0.8 ? "nfc" : "qr",
          visitor_id: visitor,
          device_type: rand() < 0.95 ? "mobile" : "tablet",
          os: ios ? "ios" : "android",
          country: "US",
          region,
          city,
          created_at: at,
        });
      }
      // About 4 in 10 shoppers tap a button on to the winery's website.
      if (page.links.length && rand() < 0.42) {
        // Pick what the shopper wanted first (shop, gift sets, club...), then one of the page's buttons for it.
        const kinds = [...new Set(page.links.map((l) => clickKind(clickLabel(l), l.url)))];
        const kind = pick(rand, kinds, (k) => KIND_WEIGHT[k] ?? 1);
        const link: PageLink = pick(rand, page.links.filter((l) => clickKind(clickLabel(l), l.url) === kind));
        const label = clickLabel(link);
        clicks.push({
          product_id: page.id,
          company_id: o.companyId,
          tag_code: null,
          visitor_id: `${SAMPLE_CLICKS}-${o.seed}-${visitorNo}`,
          label,
          url: link.url,
          kind: clickKind(label, link.url),
          created_at: new Date(at.getTime() + 40_000),
        });
      }
      if (!o.clicksOnly && page.content?.optin.enabled && rand() < 0.07) {
        const first = pick(rand, FIRST_NAMES);
        optins.push({
          product_id: page.id,
          company_id: o.companyId,
          email: `${first.toLowerCase()}.${visitorNo}@example.com`,
          phone: null,
          first_name: first,
          consent_text: page.content.optin.consentText,
          tag_code: null,
          visitor_id: visitor,
          created_at: new Date(at.getTime() + 90_000),
        });
      }
    }
  }

  for (let i = 0; i < taps.length; i += 500) await sql`INSERT INTO taps ${sql(taps.slice(i, i + 500))}`;
  for (let i = 0; i < clicks.length; i += 500) await sql`INSERT INTO link_clicks ${sql(clicks.slice(i, i + 500))}`;
  for (let i = 0; i < optins.length; i += 500) await sql`INSERT INTO optins ${sql(optins.slice(i, i + 500))}`;
  console.log(`winery tests: sample numbers for ${o.seed}: ${taps.length} taps, ${clicks.length} clicks, ${optins.length} sign-ups`);
}

const timer = setTimeout(() => {
  console.warn("winery tests: stopped at the time limit; the rest is done on the next deploy");
  process.exit(0);
}, TIME_CAP_MS + 20_000);

main()
  .catch((err) => console.warn("winery tests: skipped", err))
  .finally(async () => {
    clearTimeout(timer);
    await sql.end({ timeout: 5 }).catch(() => {});
    process.exit(0);
  });
