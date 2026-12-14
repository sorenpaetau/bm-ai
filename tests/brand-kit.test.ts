import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { BrandKit, brandPalette, contrast, isDarkKit, matchBrandFont } from "../src/lib/brand-kit";
import { cleanSvg, findLogo } from "../src/lib/ai/site-logo";
import { buttonShape, cssColour, fontFromStack, parseCss, readSiteStyle, resolveVars, stylesheetLinks } from "../src/lib/ai/site-style";
import { LandingContent } from "../src/lib/landing";
import { demoWineryContent } from "../src/lib/demo-winery";
import { defaultWineStyle, KIT_STYLES, pageStyleId, startingWineTheme, strongLook } from "../src/lib/page-styles";
import { knownLogo, packBrandKit, TEST_PACKS, testContent } from "../src/lib/winery-tests";
import { shortPage } from "../src/lib/ai/winery";
import { carryOverBrandMedia } from "../src/lib/ai/brand-media";

// "Their own look" (Dec 2026, soren: build each winery's page "in their style, so it's still their style,
// not ours"): a winery's colours, fonts, headings, buttons and logo, read from its own website.

const require = createRequire(import.meta.url);
require.cache[require.resolve("server-only")] = { exports: {} } as NodeJS.Module;
const font = () => ({ className: "", variable: "", style: { fontFamily: "serif" } });
require.cache[require.resolve("next/font/google")] = { exports: new Proxy({}, { get: () => font }) } as NodeJS.Module;
(globalThis as { React?: typeof React }).React = React;

const KIT: BrandKit = BrandKit.parse({
  colors: { page: "#fcfaf3", ink: "#282828", mark: "#656a4c", button: "#656a4c", buttonText: "#ffffff" },
  fonts: { heading: "palatino", body: "palatino", siteHeading: "Palatino Linotype" },
  headings: { italic: true },
  buttons: { shape: "soft", style: "outline", case: "upper" },
  logo: { url: "/media/00000000-0000-4000-8000-000000000001", source: "frogsleap.com", tone: "dark" },
});

test("a website's font names map to the same free font, or the closest one", () => {
  assert.equal(matchBrandFont("garamond-premier-pro"), "eb-garamond");
  assert.equal(matchBrandFont("Ivy Mode"), "playfair");
  assert.equal(matchBrandFont("neuzeit-grotesk"), "albert-sans");
  assert.equal(matchBrandFont("Radley"), "radley");
  assert.equal(matchBrandFont("palatino-linotype"), "palatino");
  assert.equal(matchBrandFont("Some Grotesk"), "albert-sans");
  assert.equal(matchBrandFont("Zqxw"), null);
  assert.deepEqual(fontFromStack('"palatino-linotype", Palatino, serif'), { id: "palatino", name: "Palatino Linotype" });
  assert.equal(fontFromStack("Zqxw, serif")?.id, "eb-garamond", "unknown serif → a Garamond");
  assert.equal(fontFromStack("Zqxw, sans-serif")?.id, "inter", "unknown sans → Inter");
});

test("the kit's colours always read: accent and buttons are moved only as far as needed", () => {
  const pale = BrandKit.parse({ ...KIT, colors: { ...KIT.colors, mark: "#f2ecd0", button: "#f2ecd0", buttonText: "#f9f9f9" } });
  const vars = brandPalette(pale);
  assert.ok(contrast(vars["--jr-mark"], pale.colors.page) >= 4.5, "small accent text reads on the page");
  assert.ok(contrast(vars["--jr-on-btn"], vars["--jr-btn"]) >= 3, "button text reads on the button");
  // The winery's own colour is kept when it already reads.
  assert.equal(brandPalette(KIT)["--jr-mark"], KIT.colors.mark);
  assert.equal(isDarkKit(BrandKit.parse({ ...KIT, colors: { ...KIT.colors, page: "#161616", ink: "#ebe4d8" } })), true);
  assert.equal(isDarkKit(KIT), false);
});

test("a kit only holds hex colours and fixed words, so nothing from a website can inject CSS", () => {
  assert.equal(BrandKit.safeParse({ ...KIT, colors: { ...KIT.colors, page: "red;}body{display:none" } }).success, false);
  assert.equal(BrandKit.safeParse({ ...KIT, fonts: { ...KIT.fonts, heading: "Comic Sans" } }).success, false);
  assert.equal(BrandKit.safeParse({ ...KIT, buttons: { ...KIT.buttons, shape: "blob" } }).success, false);
});

test("the logo is found in the page header, and an SVG logo is cleaned before it is drawn", () => {
  const svgPage = `<header><a class="header__logo" href="/"><svg viewBox="0 0 10 10"><path d="M0 0h10v10z"/></svg></a></header>`;
  const svg = findLogo(svgPage, "https://winery.example/");
  assert.equal(svg?.kind, "svg");
  const imgPage = `<div class="site-logo"><img src="/wp-content/uploads/logo.svg" alt="Winery"></div>`;
  assert.deepEqual(findLogo(imgPage, "https://winery.example/"), { kind: "img", url: "https://winery.example/wp-content/uploads/logo.svg" });
  assert.equal(findLogo("<main><img src='/bottle.png'></main>", "https://winery.example/"), null);

  const dirty = `<svg onload="alert(1)"><script>alert(1)</script><a href="https://evil.example"><path d="M0 0"/></a><image href="https://evil.example/x.png"/><style>@import url(https://evil.example/x.css); .a{fill:url(https://evil.example/p)}</style></svg>`;
  const clean = cleanSvg(dirty) ?? "";
  assert.ok(clean.startsWith("<svg"), clean);
  for (const bad of ["onload", "<script", "evil.example", "@import"]) assert.ok(!clean.includes(bad), `${bad} removed`);
  assert.equal(cleanSvg('<!DOCTYPE svg [<!ENTITY x "y">]><svg/>'), null, "entities refused");
  // Gradients, masks and clips inside the drawing stay, quoted or not; outside addresses go.
  const fills = cleanSvg(`<svg><rect fill="url('#g')"/><rect fill='url("#h")'/><rect fill="url(#i)"/><rect fill="url('https://evil.example/y')"/></svg>`) ?? "";
  for (const kept of ["url('#g')", 'url("#h")', "url(#i)"]) assert.ok(fills.includes(kept), `${kept} kept`);
  assert.ok(!fills.includes("evil.example"));
});

test("CSS is read rule by rule, through @media blocks, with variables filled in", () => {
  const rules = parseCss(`/* c */ @font-face{font-family:X;src:url(a;b)} @media (min-width:1px){ body{color:#111} } a{color:red;background:url("x;y.png")}`);
  assert.deepEqual(rules.map((r) => r.selectors), [["body"], ["a"]]);
  assert.equal(rules[1].decls.background, 'url("x;y.png")');
  assert.equal(resolveVars("var(--a, #fff)", { "--a": "var(--b)", "--b": "#123456" }), "#123456");
  assert.equal(resolveVars("var(--missing, #abcdef)", {}), "#abcdef");
  assert.equal(cssColour("#abc"), "#aabbcc");
  assert.equal(cssColour("rgb(18 18 18)"), "#121212");
  assert.equal(cssColour("rgba(0,0,0,.2)"), null, "see-through isn't a colour");
  assert.equal(cssColour("transparent"), null);
  assert.equal(cssColour("1px solid #656A4C"), "#656a4c");
  assert.equal(buttonShape("0"), "square");
  assert.equal(buttonShape("4px"), "soft");
  assert.equal(buttonShape("999px"), "pill");
  assert.equal(buttonShape("50%"), "pill");
  assert.equal(buttonShape("30px 0 0 30px"), "leaf");
});

test("a WordPress winery's look is read from its theme, not from WordPress's own default palette", () => {
  const html = `<html><head>
    <style id="global-styles-inline-css">:root{--wp--preset--color--pale-pink:#f78da7;--wp-editor-canvas-background:#ddd}
      .wp-block-button__link{background-color:#32373c;border-radius:9999px;color:#fff}</style>
    <link rel="stylesheet" href="/wp-content/plugins/instagram-feed/css/sbi-styles.min.css">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Lato">
    <link rel='stylesheet' href='/wp-content/themes/winery/style.css?ver=2'>
  </head><body></body></html>`;
  assert.deepEqual(stylesheetLinks(html, "https://www.winery.example/"), ["https://www.winery.example/wp-content/themes/winery/style.css?ver=2"]);
  const theme = `
    body{font-family:"palatino-linotype",Palatino,serif;color:#282828;background-color:#fcfaf3}
    h1,.h1,h2{font-family:"palatino-linotype",Palatino,serif;font-weight:400;font-style:italic;color:#656a4c}
    a{color:#656a4c} a:hover{color:#ff0000}
    .btn{background:transparent;border:1px solid #656a4c;border-radius:0;text-transform:uppercase}`;
  const { kit, found } = readSiteStyle(html, [theme], { source: "https://www.winery.example/", readOn: "2026-12-14" });
  assert.equal(kit.colors.page, "#fcfaf3");
  assert.equal(kit.colors.ink, "#282828");
  assert.equal(kit.colors.mark, "#656a4c", "the theme's olive, not WordPress's pink");
  assert.equal(kit.colors.button, "#656a4c");
  assert.equal(kit.fonts.heading, "palatino");
  assert.equal(kit.fonts.siteHeading, "Palatino Linotype");
  assert.equal(kit.headings.italic, true);
  assert.deepEqual(kit.buttons, { shape: "square", style: "outline", case: "upper" });
  assert.equal(kit.readOn, "2026-12-14");
  assert.deepEqual(found, { page: true, ink: true, mark: true, button: true, headingFont: true, bodyFont: true });
});

test("a Shopify-style site's look is read through its theme variables", () => {
  const html = `<style>:root{--font-body-family:Assistant,sans-serif;--font-heading-family:"Merriweather",serif}
    .color-scheme-1{--color-background:#ffffff;--color-foreground:rgb(34 34 34);--color-button:#942a28}
    body{color:var(--color-foreground);background:var(--color-background);font-family:var(--font-body-family)}
    h1,.h1,h2{font-family:var(--font-heading-family);text-transform:uppercase;font-weight:700}
    .button{background-color:var(--color-button);color:#fff;border-radius:40px}</style>`;
  const { kit } = readSiteStyle(html, []);
  assert.equal(kit.colors.page, "#ffffff");
  assert.equal(kit.colors.ink, "#222222");
  assert.equal(kit.colors.button, "#942a28");
  assert.equal(kit.colors.mark, "#942a28");
  assert.equal(kit.fonts.body, "assistant");
  assert.equal(kit.fonts.heading, "merriweather");
  assert.deepEqual(kit.headings, { case: "upper", italic: false, weight: 700 });
  assert.equal(kit.buttons.shape, "pill");
});

test("a site with no readable style still gets a plain, readable kit, marked as guessed", () => {
  const { kit, found } = readSiteStyle("<html><body>Hello</body></html>", []);
  assert.ok(contrast(kit.colors.ink, kit.colors.page) >= 4.5);
  assert.equal(found.page, false);
  assert.equal(found.headingFont, false);
});

test("'Their own look' draws the page in the winery's colours, fonts and logo", async () => {
  const { LandingView } = await import("../src/components/landing/landing-view");
  const content = LandingContent.parse(demoWineryContent());
  const html = renderToStaticMarkup(
    React.createElement(LandingView, {
      content: { ...content, theme: { ...content.theme, style: "house", brand: KIT } },
      slug: "demo-page",
      vertical: "wine_spirits",
      now: new Date("2026-12-14T12:00:00Z"),
    }),
  );
  assert.ok(html.includes("jr-brand"), "brand look switched on");
  assert.ok(html.includes("--jr-paper:#fcfaf3"), "their page colour");
  assert.ok(html.includes(KIT.logo!.url), "their logo");
  assert.ok(html.includes(".jr-brand .jr-btn"), "their button style");
  assert.ok(html.includes(content.hero.title));
  // A logo the winery set in the editor replaces the copied one (and is never put on a band).
  const own = renderToStaticMarkup(
    React.createElement(LandingView, {
      content: { ...content, theme: { ...content.theme, style: "house", brand: KIT, logoUrl: "/media/00000000-0000-4000-8000-000000000002" } },
      slug: "demo-page",
      vertical: "wine_spirits",
    }),
  );
  assert.ok(own.includes("/media/00000000-0000-4000-8000-000000000002"));
  assert.ok(!own.includes(KIT.logo!.url), "the copied logo gives way");
  // Without a kit the same style is simply the Journal.
  const plain = renderToStaticMarkup(
    React.createElement(LandingView, { content: { ...content, theme: { ...content.theme, style: "house" } }, slug: "demo-page", vertical: "wine_spirits" }),
  );
  assert.ok(!plain.includes("jr-brand"));
  assert.equal(pageStyleId({ style: "house" }), "house");
  assert.deepEqual(KIT_STYLES, ["house"]);
});

test("every test winery carries its own look, and its logo is copied only once", () => {
  for (const pack of TEST_PACKS) {
    assert.ok(pack.look, `${pack.key}: has a look`);
    const content = testContent(pack, 0);
    assert.ok(content.theme.brand, `${pack.key}: its pages carry the look`);
    assert.ok(BrandKit.safeParse(content.theme.brand).success);
    const logo = { url: "/media/x", source: shortPage(pack.look!.logo.page), tone: "dark" as const };
    assert.deepEqual(packBrandKit(pack, logo)?.logo, logo);
    assert.deepEqual(knownLogo(pack, [{ ...content, theme: { ...content.theme, brand: { ...content.theme.brand, logo } } }]), logo);
    assert.equal(knownLogo(pack, [content]), null, `${pack.key}: no logo yet`);
  }
});

test("an AI redraft keeps the page's look: its style and the winery's own colours, fonts and logo", () => {
  const base = LandingContent.parse(demoWineryContent());
  const current: LandingContent = { ...base, theme: { ...base.theme, style: "house", brand: KIT } };
  const fresh: LandingContent = { ...base, theme: { ...base.theme, style: undefined, brand: undefined } };
  const carried = carryOverBrandMedia(current, fresh);
  assert.equal(carried.theme.style, "house");
  assert.deepEqual(carried.theme.brand, KIT);
});

test("a new wine page starts in the winery's own look when we read a strong one, otherwise the Journal", () => {
  const all = { page: true, ink: true, mark: true, button: true, headingFont: true, bodyFont: true, logo: true };
  assert.equal(strongLook(all), true);
  // Their logo, one of their colours and one of their fonts are enough.
  assert.equal(strongLook({ logo: true, button: true, bodyFont: true }), true);
  // Without any one of the three, "their own look" would mostly be our guesses.
  assert.equal(strongLook({ ...all, logo: false }), false);
  assert.equal(strongLook({ ...all, mark: false, button: false }), false);
  assert.equal(strongLook({ ...all, headingFont: false, bodyFont: false }), false);
  assert.equal(strongLook(null), false);
  assert.equal(defaultWineStyle(all), "house");
  assert.equal(defaultWineStyle({ ...all, logo: false }), "journal");
  assert.equal(defaultWineStyle(undefined), "journal");

  const theme = demoWineryContent().theme;
  // A strong look: their own look, with the kit attached.
  const strong = startingWineTheme(theme, { kit: KIT, found: all });
  assert.equal(strong.style, "house");
  assert.deepEqual(strong.brand, KIT);
  // A weak look, no look, or a kit that isn't a kit: the Journal, with nothing of theirs attached.
  for (const saved of [{ kit: KIT, found: { ...all, logo: false } }, null, { kit: { colors: "red" }, found: all }]) {
    const t = startingWineTheme(theme, saved);
    assert.equal(t.style, "journal");
    assert.equal(t.brand, undefined);
  }
  // What staff picked wins; "their own look" without a usable kit becomes the Journal it is built on.
  assert.equal(startingWineTheme(theme, { kit: KIT, found: all }, "estate").style, "estate");
  assert.equal(startingWineTheme(theme, { kit: KIT, found: { ...all, logo: false } }, "house").style, "house");
  assert.equal(startingWineTheme(theme, null, "house").style, "journal");
  // The rest of the page's theme is kept, and the result is a valid page.
  assert.equal(strong.primary, theme.primary);
  assert.equal(strong.font, theme.font);
  assert.ok(LandingContent.safeParse({ ...demoWineryContent(), theme: strong }).success);
});
