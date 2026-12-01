import assert from "node:assert/strict";
import { test } from "node:test";
import { clickKind, clickLabel, contentLinks, matchLink } from "../src/lib/clicks";
import { LandingContent } from "../src/lib/landing";
import { asShopperSees, TEST_PACKS, testContent, testPictures, testWineName, withTestPictures } from "../src/lib/winery-tests";
import { ownSite } from "../src/lib/ai/winery";

test("clickKind sorts buttons the way Jens named them: Shop, Gift Sets, Memberships", () => {
  assert.equal(clickKind("Shop Caymus", "https://www.wagnerfamilyofwine.com/wine-shop/caymus/"), "shop");
  assert.equal(clickKind("Go to webstore", "https://x.com/"), "shop");
  assert.equal(clickKind("Gift Sets", "https://x.com/gift-sets/"), "gifts");
  assert.equal(clickKind("Holiday Gift Collection", "https://charleskrug.com/shop/2026-holiday-collection"), "gifts");
  assert.equal(clickKind("Belong: Membership", "https://charleskrug.com/belong"), "club");
  assert.equal(clickKind("Fellowship of the Frog", "https://www.frogsleap.com/fellowship-of-the-frog/"), "club");
  assert.equal(clickKind("Wine Club", "https://x.com/wine-club"), "club");
  assert.equal(clickKind("Plan a Visit", "https://x.com/visit-us/"), "visit");
  assert.equal(clickKind("Wine Locator", "https://www.wagnerfamilyofwine.com/find-our-wines/"), "find");
  assert.equal(clickKind("Contact us", "https://x.com/stay-in-touch/"), "contact");
  assert.equal(clickKind("", "mailto:hello@x.com"), "contact");
  assert.equal(clickKind("Our Story", "https://x.com/about"), "other");
  // No words on the button: the address decides.
  assert.equal(clickKind("", "https://x.com/pages/wine-club"), "club");
});

test("contentLinks lists every link a page shows, once, with its words", () => {
  const base = testContent(TEST_PACKS[0], 0);
  const content: typeof base = {
    ...base,
    buttons: [
      ...base.buttons,
      { label: "Call", url: "(707) 555-0100", kind: "phone", style: "secondary" },
      { label: "Bad", url: "javascript:alert(1)", kind: "link", style: "secondary" },
      { label: "Again", url: base.buttons[0].url, kind: "link", style: "secondary" },
    ],
  };
  const links = contentLinks(content);
  const urls = links.map((l) => l.url);
  const pairs = links.map((l) => `${l.url} ${l.label}`);
  assert.equal(new Set(pairs).size, pairs.length, "each button once");
  assert.ok(urls.includes("tel:7075550100"));
  assert.ok(!urls.some((u) => u.startsWith("javascript") || u.startsWith("/")));
  // The family of wines, the site links and the three quick buttons are all there, with their words.
  const pack = TEST_PACKS[0];
  for (const l of pack.shared.siteLinks) assert.ok(links.some((x) => x.url === l.url && x.label), l.label);
  for (const b of base.buttons) assert.ok(urls.includes(b.url));
  assert.equal(clickLabel({ label: "", url: "https://www.x.com/shop/" }), "x.com/shop");
});

test("every test page is a full version 6 wine page from the winery's own site", () => {
  let pages = 0;
  for (const pack of TEST_PACKS) {
    assert.ok(pack.catalog.length >= pack.wines.length, `${pack.key}: found at least as many wines as pages`);
    for (const [i, w] of pack.wines.entries()) {
      const content = testContent(pack, i);
      pages++;
      assert.ok(LandingContent.safeParse(content).success);
      assert.ok(content.hero.title.length > 3);
      assert.ok(content.hero.price, `${pack.key} ${i}: price`);
      assert.ok(content.ageGate.enabled, "age gate on for wine");
      const slots = content.buttons.map((b) => b.slot);
      assert.deepEqual(slots.sort(), ["contact", "website", "webstore"]);
      // Every link is on one of the winery's own sites, except its family of wines, which may point to
      // the sister wineries' sites exactly as the winery's own site lists them.
      const family = new Set(pack.shared.family.links.map((l) => l.url));
      for (const link of contentLinks(content))
        assert.ok(ownSite(link.url, pack.company) || family.has(link.url), `${pack.key}: ${link.url} not on its own site`);
      const pics = testPictures(pack, i);
      assert.ok(pics.bottle && pics.winery, `${pack.key} ${i}: both pictures`);
      assert.ok(ownSite(w.wine.pageUrl, pack.company));
      assert.match(testWineName(pack, i), /\b(19|20)\d{2}\b/);
      // AI parts wait for the winery's review; the shopper view shows them.
      assert.ok(content.sections.some((s) => s.aiGenerated && !s.reviewed));
      assert.ok(asShopperSees(content).sections.every((s) => s.reviewed));
    }
  }
  assert.equal(pages, 30);
});

test("withTestPictures puts the bottle up top and the winery above its family of wines", () => {
  const pack = TEST_PACKS[0];
  const content = withTestPictures(testContent(pack, 0), {
    bottle: { url: "/media/b", alt: "Bottle", source: "x.com/wine" },
    winery: { url: "/media/w", alt: "Winery", source: "x.com" },
  });
  assert.equal(content.hero.imageUrl, "/media/b");
  assert.equal(content.hero.imageSource, "x.com/wine");
  assert.equal(content.hero.sitePhoto, undefined);
  const family = content.sections.find((s) => s.id === "family");
  assert.ok(family && family.type === "products");
  assert.equal(family.images?.[0]?.url, "/media/w");
  assert.equal(family.sitePhoto, undefined);
});

test("clickKind reads shop addresses when the button's words don't say", () => {
  assert.equal(clickKind("All our wines", "https://robertmondaviwinery.com/collections/our-wines"), "shop");
  assert.equal(clickKind("", "https://x.com/products/e-gift-card"), "gifts");
});

test("a tap counts for the button the shopper pressed, even when two buttons share a page", () => {
  const pack = TEST_PACKS.find((p) => p.key === "mondavi")!;
  const links = contentLinks(testContent(pack, 0));
  const shopUrl = "https://robertmondaviwinery.com/collections/our-wines";
  const sharing = links.filter((l) => l.url === shopUrl);
  assert.ok(sharing.length >= 2, "several buttons lead to the shop");
  assert.equal(matchLink(links, shopUrl, "Go to webstore")?.label, "Go to webstore");
  assert.equal(matchLink(links, shopUrl, "Shop →")?.label, "Shop");
  assert.ok(matchLink(links, shopUrl, ""), "falls back to a link with that address");
  assert.equal(matchLink(links, "https://evil.example/", "Shop"), null);
});
