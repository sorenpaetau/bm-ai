import { z } from "zod";
import { addFindingNotes, checkDraft } from "../ai/checks";
import { buildDraftContent, type DraftInput } from "../ai/template";
import { AiWineryDraft, onSite, ownSite, webLink } from "../ai/winery";
import type { LandingContent, Section } from "../landing";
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
  }),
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
  return addFindingNotes(content, checkDraft(content, input));
}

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
