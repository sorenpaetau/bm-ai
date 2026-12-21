import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FIRST_FREE_PAGE_YEAR,
  FREE_KIT,
  PAGE_LIFETIME_CENTS,
  TAG_QUOTE_FROM,
  formatCents,
  pageFeeForYear,
  pageYear,
  billableYears,
  quoteTags,
  tierFor,
} from "../src/lib/pricing";

test("tag tiers follow Jens's Dec 6 ladder and do not overlap", () => {
  assert.equal(tierFor(1).cents, 73);
  assert.equal(tierFor(49).cents, 73);
  assert.equal(tierFor(50).cents, 68);
  assert.equal(tierFor(100).cents, 63);
  assert.equal(tierFor(499).cents, 63);
  assert.equal(tierFor(500).cents, 58);
  assert.equal(tierFor(1_000).cents, 53);
  assert.equal(tierFor(4_999).cents, 53);
  assert.equal(tierFor(5_000).cents, 48);
  assert.equal(tierFor(9_999).cents, 48);
  assert.equal(tierFor(10_000).cents, 43);
  assert.equal(tierFor(1_000_000).cents, 43);
});

test("a two-wine order of 2,500 tags at $0.53", () => {
  const q = quoteTags([
    { label: "Cabernet Sauvignon 2023", quantity: 1_000, tagType: "standard" },
    { label: "Chardonnay 2023", quantity: 1_500, tagType: "standard" },
  ]);
  assert.equal(q.totalQuantity, 2_500);
  assert.equal(q.tierCents, 53);
  assert.equal(q.totalCents, 132_500);
  assert.equal(formatCents(q.totalCents), "$1,325");
  assert.equal(q.quoteOnly, false);
});

test("the whole order gets the combined tier", () => {
  const q = quoteTags([
    { label: "A", quantity: 300, tagType: "standard" },
    { label: "B", quantity: 250, tagType: "standard" },
  ]);
  assert.equal(q.tierCents, 58);
  assert.equal(q.totalCents, 550 * 58);
});

test("orders of 50,000 tags or more are quoted by us", () => {
  assert.equal(quoteTags([{ label: "A", quantity: TAG_QUOTE_FROM - 1, tagType: "standard" }]).quoteOnly, false);
  assert.equal(quoteTags([{ label: "A", quantity: TAG_QUOTE_FROM, tagType: "standard" }]).quoteOnly, true);
});

test("upcharges apply per line", () => {
  const q = quoteTags([{ label: "A", quantity: 100, tagType: "wet_inlay" }]);
  assert.equal(q.lines[0].unitCents, 78); // $0.63 + $0.15
});

test("empty quote", () => {
  assert.equal(quoteTags([{ label: "A", quantity: 0, tagType: "standard" }]).totalCents, 0);
});

test("page fees: $100, $50, $20, then free (agreed Dec 10 2026)", () => {
  assert.equal(pageFeeForYear(1), 10_000);
  assert.equal(pageFeeForYear(2), 5_000);
  assert.equal(pageFeeForYear(3), 2_000);
  assert.equal(pageFeeForYear(4), 0);
  assert.equal(pageFeeForYear(25), 0);
  assert.equal(FIRST_FREE_PAGE_YEAR, 4);
  assert.equal(PAGE_LIFETIME_CENTS, 17_000);
  assert.throws(() => pageFeeForYear(0));
});

test("a page's year counts from the day it first went live", () => {
  const live = new Date("2026-12-14T12:00:00Z");
  assert.equal(pageYear(live, new Date("2026-12-14T12:00:00Z")), 1);
  assert.equal(pageYear(live, new Date("2027-12-13T12:00:00Z")), 1);
  assert.equal(pageYear(live, new Date("2027-12-14T12:00:00Z")), 2);
  assert.equal(pageYear(live, new Date("2029-12-14T12:00:00Z")), 4);
  // A clock a little behind never gives year 0.
  assert.equal(pageYear(live, new Date("2026-12-13T12:00:00Z")), 1);
});

test("the free kit is 1 page and 5 stickers", () => {
  assert.deepEqual(
    { pages: FREE_KIT.pages, stickers: FREE_KIT.stickers, wetInlays: FREE_KIT.wetInlays, priceCents: FREE_KIT.priceCents },
    { pages: 1, stickers: 3, wetInlays: 2, priceCents: 0 },
  );
  assert.equal(FREE_KIT.tags, FREE_KIT.stickers + FREE_KIT.wetInlays);
});

test("billable years cover every paid year so far, so a missed year is still billed", () => {
  assert.deepEqual(billableYears(1), [1]);
  assert.deepEqual(billableYears(2), [1, 2]);
  assert.deepEqual(billableYears(3), [1, 2, 3]);
  assert.deepEqual(billableYears(7), [1, 2, 3]);
});
