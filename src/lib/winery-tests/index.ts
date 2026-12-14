import { z } from "zod";
import { addFindingNotes, checkDraft } from "../ai/checks";
import { buildDraftContent, type DraftInput } from "../ai/template";
import { AiWineryDraft, FAMILY_ID, onSite, ownSite, shortPage, STORY_ID, webLink } from "../ai/winery";
import { BrandKit } from "../brand-kit";
import { LandingContent, type Section } from "../landing";
import type { PageStyleId } from "../page-styles";
import caymus from "./caymus.json";
import charlesKrug from "./charles-krug.json";
import frogsLeap from "./frogs-leap.json";
import mondavi from "./mondavi.json";
import rombauer from "./rombauer.json";

// Jens's five-winery test (email Nov 28 2026: "Can we perhaps run a test on 5 wineries to see how the
// landing pages look like? Say Caymus Vineyards, Rombauer, Charles Krug, Mondavi"), and his Nov 27 idea:
// "AI could go out and gather all tabs/links and pictures and arrange them in the fields of the
// template... for ALL the winery's products in one sitting."
//
// Each JSON file is the AI's answer for one winery, in exactly the shapes the live AI writer returns:
// the wines it found on the winery's site ("Find my wines", AiWineList) and one version 6 page draft per
// wine (AiWineryDraft), the parts every page of a winery shares written once. They were written on the
// free test bench (a Claude agent following WINERY_SYSTEM, reading each winery's OWN website on Dec 1
// 2026), because the live site has no AI key yet. Nothing in them comes from anywhere but the winery's
// own site: no reviews, no discounts (sale prices are left out, the regular price is used), ratings only
// where the site lists them for that exact wine and vintage.
//
// These are real wineries that have not signed up, so their pages are never published: they are drafts
// in accounts B&M started for them (started_by_bm), shown only on the private /winery-tests page and to
// B&M staff. The fifth winery, Frog's Leap, was our pick: a family-owned winery the size of a typical
// B&M customer.
//
// Pure (no database): scripts/winery-tests.ts stores them, the test pages and the unit tests read them.

const Link = z.object({ label: z.string(), url: z.string() });

export const TestPack = z.object({
  /** Short id, also stored on the company (companies.test_pack). */
  key: z.string().regex(/^[a-z0-9-]+$/),
  company: z.object({
    name: z.string(),
    website: z.string(),
    ownSites: z.array(z.string()),
    city: z.string(),
    state: z.string(),
  }),
  /** The day the winery's website was read. */
  readOn: z.string(),
  /** Every wine the AI found on the winery's site (AiWineList). */
  catalog: z.array(z.object({ name: z.string(), pageUrl: z.string() })),
  /** What every page of this winery shares: its picture, family of wines, site links, shop and contact. */
  shared: z.object({
    winery: AiWineryDraft.shape.winery,
    family: z.object({ title: z.string(), links: z.array(Link) }),
    siteLinks: z.array(Link),
    shopUrl: z.string(),
    contactUrl: z.string(),
    optin: AiWineryDraft.shape.optin,
    /**
     * The winery's story in short chapters, more photos of the place and its people, and visiting it
     * (Dec 14 2026, for the picture-led page styles), read from the winery's own website on that day.
     */
    story: AiWineryDraft.shape.story,
    photos: AiWineryDraft.shape.photos,
    visit: AiWineryDraft.shape.visit,
  }),
  /**
   * The winery's own look (Dec 14 2026, for "Their own look"), read from its home page that day: its
   * colours, the free matches of its fonts, how it sets headings and buttons, and where its logo is (the
   * logo's address, or the page that draws it). The deploy copies the logo from the winery's own site.
   */
  look: z
    .object({
      kit: BrandKit.omit({ logo: true }),
      logo: z.object({ page: z.string(), url: z.string().optional() }),
    })
    .optional(),
  /** One page per drafted wine: the top of the page and its "The wine" box. */
  wines: z.array(z.object({ subtitle: z.string(), wine: AiWineryDraft.shape.wine })),
});
export type TestPack = z.infer<typeof TestPack>;

export const TEST_PACKS: TestPack[] = [caymus, rombauer, charlesKrug, mondavi, frogsLeap].map((p) => TestPack.parse(p));

export function testPack(key: string): TestPack | undefined {
  return TEST_PACKS.find((p) => p.key === key);
}

/** Item code of the n-th drafted wine of a pack, so re-running the build finds the page it made before. */
export function testSku(index: number): string {
  return `BM-TEST-${index + 1}`;
}

/** The wine's name as the winery's site lists it (from "Find my wines"), falling back to the draft's. */
export function testWineName(pack: TestPack, index: number): string {
  const w = pack.wines[index].wine;
  const vintage = w.items.find((i) => i.label === "Vintage")?.value ?? "";
  const name = pack.catalog.find((c) => c.pageUrl === w.pageUrl)?.name ?? w.answer;
  // Some sites list the wine without its vintage; the page name gets it, like the winery's other pages.
  return /\b(19|20)\d{2}\b/.test(name) || !vintage ? name : `${vintage} ${name}`;
}

export function testInput(pack: TestPack, index: number): DraftInput {
  return {
    companyName: pack.company.name,
    vertical: "wine_spirits",
    productName: testWineName(pack, index),
    description: "",
    website: pack.company.website,
    ownSites: pack.company.ownSites,
    winePage: pack.wines[index].wine.pageUrl,
    links: [],
    today: pack.readOn,
  };
}

/** The full AI answer for one wine: its own part plus the parts the winery's pages share. */
export function testDraft(pack: TestPack, index: number): AiWineryDraft {
  const { subtitle, wine } = pack.wines[index];
  return AiWineryDraft.parse({ ...pack.shared, subtitle, wine });
}

/**
 * The draft page, built by the same page builder and rule checker the live AI writer uses: every AI part
 * "needs review" and carries the checker's notes, ready for the winery to check and approve.
 */
export function testContent(pack: TestPack, index: number): LandingContent {
  const input = testInput(pack, index);
  const content = buildDraftContent(testDraft(pack, index), input);
  content.theme.style = TEST_STYLES[pack.key];
  if (pack.look) content.theme.brand = { ...pack.look.kit };
  return addFindingNotes(content, checkDraft(content, input));
}

/**
 * The page style each test winery's pages start in (Dec 2026 style portfolio). soren liked Journal and
 * Estate best (Dec 14), so: Napa's first winery and Robert Mondavi's founder story in the magazine-like
 * Journal, Rombauer and Frog's Leap in Estate, and Caymus's dark, premium Cabernet in Cellar. The private
 * style portfolio shows every winery in every style. Untouched test pages follow a change here on deploy.
 */
export const TEST_STYLES: Record<string, PageStyleId> = {
  caymus: "cellar",
  rombauer: "estate",
  "charles-krug": "journal",
  mondavi: "journal",
  "frogs-leap": "estate",
};

/**
 * The two pictures to copy from the winery's own site for one page: the bottle (from the wine's page)
 * and the winery (from the page that shows it). Both pages must be on the winery's own sites; the
 * picture addresses are the ones those pages show (often on the site's image service).
 */
export function testPictures(pack: TestPack, index: number): { bottle?: SitePicture; winery?: SitePicture } {
  const input = testInput(pack, index);
  const w = pack.wines[index].wine;
  const pick = (url: string, page: string, alt: string): SitePicture | undefined =>
    webLink(url) && webLink(page) && ownSite(page, input) ? { url, page, alt } : undefined;
  return {
    bottle: pick(w.photoUrl, w.pageUrl, testWineName(pack, index)),
    winery: pick(pack.shared.winery.photoUrl, pack.shared.winery.pageUrl, pack.shared.winery.photoAlt),
  };
}
export type SitePicture = { url: string; page: string; alt: string };

/** Which own site of the winery a page is on, as "caymus.com", for the "From your website" note. */
export function siteName(pack: TestPack, url: string): string {
  const site = [pack.company.website, ...pack.company.ownSites].find((s) => onSite(url, s)) ?? url;
  try {
    return new URL(site).hostname.replace(/^www\./, "");
  } catch {
    return site;
  }
}

/**
 * The page as a shopper would see it once the winery approved it: every part shown without the
 * "needs review" badges and the checker's notes. Only for the private test pages; the stored draft stays
 * "needs review" for the winery.
 */
export function asShopperSees(content: LandingContent): LandingContent {
  return {
    ...content,
    sections: content.sections.map((s): Section => ({ ...s, reviewed: true })),
  };
}

/**
 * The winery's own look with its copied logo, for every page of the pack; null for packs without one.
 * `logo` is the stored copy (an earlier deploy's, or a fresh one), or null when it couldn't be copied.
 */
export function packBrandKit(pack: TestPack, logo: BrandKit["logo"] | null): BrandKit | null {
  if (!pack.look) return null;
  return BrandKit.parse({ ...pack.look.kit, ...(logo ? { logo } : {}) });
}

/** A logo an earlier deploy copied for this pack (any of its pages), so it is copied only once. */
export function knownLogo(pack: TestPack, contents: unknown[]): BrandKit["logo"] | null {
  if (!pack.look) return null;
  const page = shortPage(pack.look.logo.page);
  for (const raw of contents) {
    const parsed = LandingContent.safeParse(raw);
    const logo = parsed.success ? parsed.data.theme.brand?.logo : undefined;
    if (logo && logo.source === page) return logo;
  }
  return null;
}

/** How many wines each winery's site lists, and how many got a page, for the summary line. */
export function testSummary() {
  return TEST_PACKS.map((p) => ({ key: p.key, name: p.company.name, found: p.catalog.length, drafted: p.wines.length }));
}

export type StoredPicture = { url: string; alt: string; source: string };

/**
 * The draft with its copied pictures in place: the bottle as the main photo, the winery above its
 * family of wines. "Where to look" notes are removed once a picture is in, as attachSitePhotos does.
 */
export function withTestPictures(content: LandingContent, pics: { bottle?: StoredPicture | null; winery?: StoredPicture | null }): LandingContent {
  const { bottle, winery } = pics;
  return {
    ...content,
    hero: bottle ? { ...content.hero, imageUrl: bottle.url, imageSource: bottle.source, sitePhoto: undefined } : content.hero,
    sections: content.sections.map((s): Section => {
      if (!winery || s.type !== "products" || !s.sitePhoto) return s;
      return { ...s, sitePhoto: undefined, images: [winery, ...(s.images ?? [])] };
    }),
  };
}

// ------------------------------------------------------------------ The winery's story (Dec 14 2026)

/** One picture of a winery's story or photo wall to copy from its own site. */
export type PictureJob = { key: string; url: string; page: string; alt: string };

/** How a copied picture is found again on a later deploy: the page it came from and what it shows. */
export function pictureKey(source: string, alt: string): string {
  return `${source}|${alt}`;
}

/**
 * The story-chapter and photo-wall pictures a test page still needs, each on the winery's own site.
 * A winery's pages share them, so the same picture has the same key on every page.
 */
export function storyPictureJobs(pack: TestPack, content: LandingContent): PictureJob[] {
  const input = testInput(pack, 0);
  const jobs: PictureJob[] = [];
  const add = (photo: { page: string; suggested?: string; alt?: string } | undefined, fallbackAlt: string) => {
    if (!photo?.suggested || !webLink(photo.suggested) || !webLink(photo.page) || !ownSite(photo.page, input)) return;
    const alt = photo.alt || fallbackAlt;
    const key = pictureKey(shortPage(photo.page), alt);
    if (!jobs.some((j) => j.key === key)) jobs.push({ key, url: photo.suggested, page: photo.page, alt });
  };
  for (const s of content.sections) {
    if (s.type === "about") for (const part of s.parts) if (!part.images.length) add(part.sitePhoto, part.title);
    // The photo wall: every picture not on it yet, so one that failed last time is tried again.
    if (s.type === "story") for (const photo of missingWallPhotos(s)) add(photo, s.title);
    // The picture of the tasting room at the top of "Come visit".
    if (s.type === "visit" && !(s.images ?? []).length) add(s.sitePhoto, s.title);
  }
  return jobs;
}

/**
 * Every picture a page has or is still waiting for (story chapters, photo wall, "Come visit"), by key.
 * When a winery's pack changes its pictures (Dec 14 2026: captions fixed and bottle shots taken off
 * after looking at every photo), untouched test pages whose pictures differ are rebuilt.
 */
export function picturePlan(content: LandingContent): string[] {
  const keys = new Set<string>();
  const planned = (photo: { page: string; alt?: string } | undefined, fallbackAlt: string) => {
    if (photo) keys.add(pictureKey(shortPage(photo.page), photo.alt || fallbackAlt));
  };
  const have = (img: { alt: string; source?: string }) => {
    if (img.source) keys.add(pictureKey(img.source, img.alt));
  };
  for (const s of content.sections) {
    if (s.type === "about")
      for (const part of s.parts) {
        part.images.forEach(have);
        if (!part.images.length) planned(part.sitePhoto, part.title);
      }
    if (s.type === "story") {
      s.images.forEach(have);
      for (const photo of s.sitePhotos ?? []) planned(photo, s.title);
    }
    if (s.type === "visit") {
      (s.images ?? []).forEach(have);
      if (!(s.images ?? []).length) planned(s.sitePhoto, s.title);
    }
    if (s.id === FAMILY_ID && s.type === "products") {
      (s.images ?? []).forEach(have);
      if (!(s.images ?? []).length && s.sitePhoto) keys.add(pictureKey(shortPage(s.sitePhoto.page), s.sitePhoto.alt || s.title));
    }
  }
  return [...keys].sort();
}

type WallPhoto = NonNullable<Extract<Section, { type: "story" }>["sitePhotos"]>[number];

/** The photo-wall pictures still to copy: those whose page and description aren't among its pictures yet. */
function missingWallPhotos(s: Extract<Section, { type: "story" }>): WallPhoto[] {
  const have = new Set(s.images.map((i) => pictureKey(i.source ?? "", i.alt)));
  return (s.sitePhotos ?? []).filter((photo) => !have.has(pictureKey(shortPage(photo.page), photo.alt || s.title)));
}

/**
 * The page with the story and photo-wall pictures that have been copied put in place. A "where to look"
 * note stays only where a picture couldn't be copied yet, so the next deploy tries again.
 */
export function placeStoryPictures(content: LandingContent, copied: Map<string, StoredPicture | null>): LandingContent {
  const find = (photo: { page: string; alt?: string } | undefined, fallbackAlt: string) =>
    photo ? (copied.get(pictureKey(shortPage(photo.page), photo.alt || fallbackAlt)) ?? null) : null;
  return {
    ...content,
    sections: content.sections.map((s): Section => {
      if (s.type === "about") {
        const parts = s.parts.map((part) => {
          if (part.images.length || !part.sitePhoto) return part;
          const pic = find(part.sitePhoto, part.title);
          return pic ? { ...part, images: [pic], sitePhoto: undefined } : part;
        });
        return { ...s, parts };
      }
      if (s.type === "visit" && s.sitePhoto && !(s.images ?? []).length) {
        const pic = find(s.sitePhoto, s.title);
        return pic ? { ...s, images: [pic], sitePhoto: undefined } : s;
      }
      if (s.type === "story" && s.sitePhotos?.length) {
        // Pictures copied this time join the ones already on the wall; the "where to look" notes stay
        // until every picture is in, so a deploy after a failed copy tries again.
        const missing = missingWallPhotos(s);
        const added = missing.map((photo) => find(photo, s.title)).filter((p): p is StoredPicture => Boolean(p));
        if (!added.length && missing.length) return s;
        return { ...s, images: [...s.images, ...added], sitePhotos: added.length === missing.length ? undefined : s.sitePhotos };
      }
      return s;
    }),
  };
}

/** Story and photo-wall pictures an earlier deploy already copied, from any of a winery's test pages. */
export function knownStoryPictures(contents: unknown[]): Map<string, StoredPicture> {
  const known = new Map<string, StoredPicture>();
  const keep = (img: { url: string; alt: string; source?: string }) => {
    if (img.source) known.set(pictureKey(img.source, img.alt), { url: img.url, alt: img.alt, source: img.source });
  };
  for (const raw of contents) {
    const parsed = LandingContent.safeParse(raw);
    if (!parsed.success) continue;
    for (const s of parsed.data.sections) {
      if (s.type === "about") s.parts.forEach((part) => part.images.forEach(keep));
      if (s.type === "story" || s.type === "visit") (s.images ?? []).forEach(keep);
    }
  }
  return known;
}

/** True when the winery's pack has a story the page doesn't show yet (pages made before Dec 14 2026). */
export function needsStory(pack: TestPack, content: LandingContent): boolean {
  return Boolean(pack.shared.story?.parts.length) && !content.sections.some((s) => s.id === STORY_ID);
}

/**
 * True when an untouched test page should be rebuilt from its winery's pack: it has no story yet, or
 * the pack now plans other pictures for it than the page has (see picturePlan).
 */
export function needsRebuild(pack: TestPack, index: number, content: LandingContent): boolean {
  if (needsStory(pack, content)) return true;
  return picturePlan(testContent(pack, index)).join("\n") !== picturePlan(content).join("\n");
}

/**
 * A test page nobody has edited, rebuilt with the winery's story, photo wall and visit, in its page
 * style. The bottle's and the winery's pictures it already had are kept, so they aren't copied again.
 */
export function rebuildWithStory(pack: TestPack, index: number, old: LandingContent): LandingContent {
  const fresh = testContent(pack, index);
  const oldFamily = old.sections.find((s) => s.id === FAMILY_ID);
  // The winery's picture is kept only while the pack still names the same one.
  const wanted = pictureKey(shortPage(pack.shared.winery.pageUrl), pack.shared.winery.photoAlt);
  const wineryPics = (oldFamily?.images ?? []).filter((i) => pictureKey(i.source ?? "", i.alt) === wanted);
  // The bottle, and its cut-out (hero-cutout.ts), stay as they were.
  const { imageUrl, imageSource, imageCutout, imageOriginalUrl, imageCutoutUrl } = old.hero;
  return {
    ...fresh,
    hero: imageUrl ? { ...fresh.hero, imageUrl, imageSource, imageCutout, imageOriginalUrl, imageCutoutUrl, sitePhoto: undefined } : fresh.hero,
    sections: fresh.sections.map((s): Section =>
      s.id === FAMILY_ID && s.type === "products" && wineryPics.length ? { ...s, images: wineryPics, sitePhoto: undefined } : s,
    ),
  };
}
