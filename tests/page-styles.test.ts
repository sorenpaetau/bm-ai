import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PAGE_STYLE_IDS, PAGE_STYLES, pageStyle, pageStyleId, type PageStyleId } from "../src/lib/page-styles";
import { LandingContent, type Section } from "../src/lib/landing";
import { demoWineryContent } from "../src/lib/demo-winery";
import { DEMO_MARKETS } from "../src/lib/demo-markets";
import { sampleWineryDraft } from "../src/lib/ai/sample";
import { FAMILY_ID, GALLERY_ID, STORY_ID, VISIT_ID } from "../src/lib/ai/winery";
import { asShopperSees, TEST_PACKS, TEST_STYLES, testContent } from "../src/lib/winery-tests";

// The page styles (Dec 2026, docs/page-design.md): one content shape, five looks. Every style must draw
// every part of the page, with or without photos, in any brand colours, live or in the editor preview.

// The page's sign-up form imports a server action, which loads "server-only"; that refuses to load
// outside Next's server build, so it is stubbed here. The components are compiled with the classic JSX
// runtime (tsconfig "jsx": "preserve"), so React must be global.
const require = createRequire(import.meta.url);
require.cache[require.resolve("server-only")] = { exports: {} } as NodeJS.Module;
// next/font/google is filled in by Next's compiler; here every font loader gives empty class names.
const font = () => ({ className: "", variable: "", style: { fontFamily: "serif" } });
require.cache[require.resolve("next/font/google")] = { exports: new Proxy({}, { get: () => font }) } as NodeJS.Module;
(globalThis as { React?: typeof React }).React = React;

async function render(content: LandingContent, opts: { preview?: boolean; vertical?: string } = {}) {
  const { LandingView } = await import("../src/components/landing/landing-view");
  return renderToStaticMarkup(
    React.createElement(LandingView, {
      content,
      preview: opts.preview,
      slug: opts.preview ? undefined : "demo-page",
      vertical: opts.vertical ?? "wine_spirits",
      now: new Date("2026-12-14T12:00:00Z"),
    }),
  );
}

const decode = (html: string) =>
  html.replace(/&#x27;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

function inStyle(content: LandingContent, style: PageStyleId): LandingContent {
  return { ...content, theme: { ...content.theme, style } };
}

/** The page without a single picture: no bottle, no place photo, no section or story photos. */
function withoutPictures(content: LandingContent): LandingContent {
  return {
    ...content,
    theme: { ...content.theme, logoUrl: undefined },
    hero: { ...content.hero, imageUrl: undefined, imageSource: undefined, backdropUrl: undefined },
    sections: content.sections.map((s): Section => {
      const bare = { ...s, images: [], videos: [] } as Section;
      if (bare.type === "about") return { ...bare, parts: bare.parts.map((p) => ({ ...p, images: [], videos: [] })) };
      return bare;
    }),
  };
}

test("the list of styles matches the styles a page can have, and unknown styles fall back to Classic", () => {
  assert.deepEqual(PAGE_STYLES.map((s) => s.id), [...PAGE_STYLE_IDS]);
  for (const s of PAGE_STYLES) {
    assert.ok(s.name && s.tagline && s.bestFor, s.id);
    assert.equal(s.swatch.length, 3, s.id);
  }
  assert.equal(pageStyleId(undefined), "classic");
  assert.equal(pageStyleId({}), "classic");
  assert.equal(pageStyleId({ style: "neon" }), "classic");
  assert.equal(pageStyleId({ style: "cellar" }), "cellar");
  assert.equal(pageStyle("nope").id, "classic");
  const content = demoWineryContent();
  assert.equal(LandingContent.safeParse({ ...content, theme: { ...content.theme, style: "neon" } }).success, false);
  assert.equal(LandingContent.parse(inStyle(content, "journal")).theme.style, "journal");
});

test("every style draws the whole demo page: the wine first, every section with its jump link, the sign-up", async () => {
  const content = LandingContent.parse(demoWineryContent());
  for (const style of PAGE_STYLE_IDS) {
    const html = decode(await render(inStyle(content, style)));
    assert.ok(html.includes(content.hero.title), `${style}: wine name`);
    assert.ok(html.includes(content.hero.price!), `${style}: price`);
    assert.ok(html.includes("92% Cabernet Sauvignon"), `${style}: grape on the first screen`);
    for (const s of content.sections.filter((x) => x.visible)) {
      assert.ok(html.includes(`id="s-${s.id}"`), `${style}: ${s.id} can be jumped to`);
      assert.ok(html.includes(s.title), `${style}: ${s.id} title`);
    }
    assert.ok(html.includes('id="register"'), `${style}: sign-up`);
    assert.ok(html.includes(content.optin.headline), `${style}: sign-up headline`);
    for (const b of content.buttons) assert.ok(html.includes(b.label), `${style}: ${b.label} button`);
    // The story's words reach the page, chapter by chapter.
    const story = content.sections.find((s) => s.id === STORY_ID);
    assert.ok(story?.type === "about");
    for (const part of story.parts) assert.ok(html.includes(part.title), `${style}: chapter ${part.title}`);
  }
});

test("the wine comes before the winery's story in every style", async () => {
  const content = LandingContent.parse(demoWineryContent());
  for (const style of PAGE_STYLE_IDS) {
    const html = await render(inStyle(content, style));
    const order = ["wine", STORY_ID, GALLERY_ID, FAMILY_ID, VISIT_ID].map((id) => html.indexOf(`id="s-${id}"`));
    assert.deepEqual([...order].sort((a, b) => a - b), order, `${style}: ${order}`);
  }
});

test("every style still works with no pictures at all, pale brand colours, a long name and no price", async () => {
  const base = withoutPictures(LandingContent.parse(demoWineryContent()));
  const odd: LandingContent = {
    ...base,
    theme: { ...base.theme, primary: "#f4efe6", accent: "#fff6cc" },
    hero: { ...base.hero, title: "Reserve Old Vine Zinfandel Dry Creek Valley Estate Grown Single Block 2021", price: undefined, sizes: undefined },
  };
  for (const style of PAGE_STYLE_IDS) {
    const html = decode(await render(inStyle(odd, style)));
    assert.ok(html.includes(odd.hero.title), style);
    assert.ok(!html.includes("<img"), `${style}: no picture tags when the page has no pictures`);
    assert.ok(html.includes('id="register"'), style);
  }
});

test("in the editor preview every style marks AI sections 'needs review' and shows the preview banner", async () => {
  const { content } = sampleWineryDraft();
  for (const style of PAGE_STYLE_IDS) {
    const html = decode(await render(inStyle(content, style), { preview: true }));
    assert.match(html, /Preview/i, style);
    assert.match(html, /needs review/i, `${style}: needs-review marks`);
    for (const s of content.sections) {
      if (!s.visible) continue;
      // Empty boxes stay off the page; everything with content shows.
      if (s.id === VISIT_ID || s.id === STORY_ID || s.id === GALLERY_ID) assert.ok(html.includes(`id="s-${s.id}"`), `${style}: ${s.id}`);
    }
  }
});

test("the picture-led styles show the place photo once, at the top", async () => {
  const content = LandingContent.parse(demoWineryContent());
  const family = content.sections.find((s) => s.id === FAMILY_ID)!;
  const place = family.images?.[0]?.url;
  assert.ok(place, "the demo has a picture of the winery");
  const { pageModel } = await import("../src/components/landing/page-model");
  assert.equal(pageModel({ content: inStyle(content, "classic") }).backdrop, null, "Classic has no place photo at the top");
  for (const style of PAGE_STYLE_IDS.filter((s) => s !== "classic")) {
    const m = pageModel({ content: inStyle(content, style) });
    assert.equal(m.backdrop?.src, place, style);
    const below = m.sections.flatMap((s) => [...(s.images ?? []), ...(s.type === "about" ? s.parts.flatMap((p) => p.images) : [])]);
    assert.ok(!below.some((i) => i.url === place), `${style}: not repeated further down`);
    assert.deepEqual(m.keyFacts.map((f) => f.label), ["Grape", "Region", "Vintage", "Food pairing"]);
  }
  const own = pageModel({ content: { ...inStyle(content, "estate"), hero: { ...content.hero, backdropUrl: "/media/vineyard" } } });
  assert.equal(own.backdrop?.src, "/media/vineyard", "a place photo the page chose comes first");
});

test("the other markets' demo pages render in every style too, with every product's words, pictures or not", async () => {
  for (const market of DEMO_MARKETS) {
    const bare = withoutPictures(market.content);
    for (const content of [market.content, { ...bare, sections: bare.sections.map((s) => (s.type === "products" ? { ...s, items: s.items.map((i) => ({ ...i, imageUrl: undefined })) } : s)) }]) {
      for (const style of PAGE_STYLE_IDS) {
        const html = decode(await render(inStyle(content, style), { vertical: market.company.vertical }));
        assert.ok(html.includes(content.hero.title), `${market.company.name} in ${style}`);
        for (const s of content.sections) {
          if (s.type !== "products" || !s.visible) continue;
          for (const item of s.items) {
            if (item.name.trim()) assert.ok(html.includes(item.name.trim()), `${market.company.name} in ${style}: ${item.name}`);
            if (item.description?.trim()) assert.ok(html.includes(item.description.trim()), `${market.company.name} in ${style}: ${item.name}'s description`);
          }
        }
      }
    }
  }
});

test("each test winery's pages carry its story, photo wall and visit, in the style we picked for it", async () => {
  for (const pack of TEST_PACKS) {
    const content = testContent(pack, 0);
    assert.equal(content.theme.style, TEST_STYLES[pack.key], pack.key);
    const ids = content.sections.map((s) => s.id);
    for (const id of [STORY_ID, GALLERY_ID, VISIT_ID]) assert.ok(ids.includes(id), `${pack.key}: ${id}`);
    const story = content.sections.find((s) => s.id === STORY_ID)!;
    assert.ok(story.type === "about" && story.parts.length >= 2, pack.key);
    for (const part of story.parts) {
      const words = part.body.split(/\s+/).filter(Boolean).length;
      assert.ok(words >= 20 && words <= 75, `${pack.key}: "${part.title}" is ${words} words (aim for 40 to 60)`);
    }
    const html = decode(await render(asShopperSees(content)));
    for (const part of story.parts) assert.ok(html.includes(part.title), `${pack.key}: chapter ${part.title}`);
  }
});

test("every style shows every photo a story chapter has, however many the winery uploaded", async () => {
  const content = LandingContent.parse(demoWineryContent());
  const extra = Array.from({ length: 6 }, (_, i) => ({ url: `/media/chapter-photo-${i}`, alt: `Chapter photo ${i}` }));
  const many: LandingContent = {
    ...content,
    sections: content.sections.map((s): Section =>
      s.id === STORY_ID && s.type === "about" ? { ...s, parts: s.parts.map((p, i) => (i === 1 ? { ...p, images: [...p.images, ...extra] } : p)) } : s,
    ),
  };
  for (const style of PAGE_STYLE_IDS) {
    const html = await render(inStyle(many, style));
    for (const img of extra) assert.ok(html.includes(img.url), `${style}: ${img.url}`);
  }
});
