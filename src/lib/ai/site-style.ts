import { BrandKit, contrast, luminance, matchBrandFont, type BrandFontId } from "../brand-kit";

// Reads a winery's look (src/lib/brand-kit.ts) from its own home page and the stylesheets it links:
// the page and text colours, the accent, the main button, the fonts, and how it sets headings and buttons.
// soren (Dec 14 2026): build each winery's page "in their style, so it's still their style, not ours".
//
// Pure (no network): src/lib/ai/brand-reader.ts fetches the page and its stylesheets and calls this.
// It only reads plain CSS rules (body, h1/h2, a, buttons) and the CSS variables they use, so it is
// a good first guess, not a copy of the site; staff see what it found before they build with it.

/* ---------------------------------------------------------------- CSS rules */

export type CssRule = { selectors: string[]; decls: Record<string, string> };

/** Plain style rules, with @media / @supports / @layer blocks opened up. @font-face, @keyframes skipped. */
export function parseCss(css: string, max = 20_000): CssRule[] {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: CssRule[] = [];
  walk(text, 0, text.length, out, max);
  return out;
}

function walk(css: string, start: number, end: number, out: CssRule[], max: number) {
  let i = start;
  while (i < end && out.length < max) {
    const open = css.indexOf("{", i);
    if (open < 0 || open >= end) return;
    let prelude = css.slice(i, open);
    const semi = prelude.lastIndexOf(";");
    if (semi >= 0) prelude = prelude.slice(semi + 1);
    prelude = prelude.trim();
    const close = closingBrace(css, open, end);
    if (close < 0) return;
    if (prelude.startsWith("@")) {
      if (/^@(media|supports|layer|container|document)\b/i.test(prelude)) walk(css, open + 1, close, out, max);
    } else if (prelude) {
      const selectors = prelude
        .split(",")
        .map((s) => s.trim().replace(/\s+/g, " "))
        .filter(Boolean);
      out.push({ selectors, decls: parseDecls(css.slice(open + 1, close)) });
    }
    i = close + 1;
  }
}

function closingBrace(css: string, open: number, end: number): number {
  let depth = 0;
  let quote = "";
  for (let i = open; i < end; i++) {
    const ch = css[i];
    if (quote) {
      if (ch === quote && css[i - 1] !== "\\") quote = "";
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "{") depth++;
    else if (ch === "}" && --depth === 0) return i;
  }
  return -1;
}

/** "a: 1; b: url(x;y)" → { a: "1", b: "url(x;y)" }. Property names lower case, !important dropped. */
export function parseDecls(block: string): Record<string, string> {
  const decls: Record<string, string> = {};
  let depth = 0;
  let quote = "";
  let from = 0;
  const take = (to: number) => {
    const part = block.slice(from, to);
    const colon = part.indexOf(":");
    if (colon > 0) {
      const prop = part.slice(0, colon).trim();
      const value = part
        .slice(colon + 1)
        .replace(/!important/i, "")
        .trim();
      // Custom properties keep their case (--Brand-Red); everything else is lower case.
      if (prop && value) decls[prop.startsWith("--") ? prop : prop.toLowerCase()] = value;
    }
    from = to + 1;
  };
  for (let i = 0; i < block.length; i++) {
    const ch = block[i];
    if (quote) {
      if (ch === quote) quote = "";
    } else if (ch === '"' || ch === "'") quote = ch;
    else if (ch === "(") depth++;
    else if (ch === ")") depth = Math.max(0, depth - 1);
    else if (ch === ";" && depth === 0) take(i);
  }
  take(block.length);
  return decls;
}

/* ------------------------------------------------------------------ colours */

const NAMED: Record<string, string> = {
  white: "#ffffff",
  black: "#000000",
  ivory: "#fffff0",
  beige: "#f5f5dc",
  linen: "#faf0e6",
  navy: "#000080",
  maroon: "#800000",
  gold: "#ffd700",
};

/** The first solid colour in a CSS value, as #rrggbb, or null (none, transparent, or mostly see-through). */
export function cssColour(value: string | undefined): string | null {
  if (!value) return null;
  const v = value.toLowerCase();
  const re = /#([0-9a-f]{3,8})\b|rgba?\(([^)]*)\)|hsla?\(([^)]*)\)|\b(transparent|white|black|ivory|beige|linen|navy|maroon|gold)\b/g;
  for (const m of v.matchAll(re)) {
    if (m[1]) {
      const h = m[1];
      if (h.length === 3 || h.length === 4) {
        if (h.length === 4 && h[3] === "0") return null;
        return `#${h[0]}${h[0]}${h[1]}${h[1]}${h[2]}${h[2]}`;
      }
      if (h.length === 6) return `#${h}`;
      if (h.length === 8) return parseInt(h.slice(6), 16) < 128 ? null : `#${h.slice(0, 6)}`;
      continue;
    }
    if (m[2] !== undefined) {
      const parts = m[2].split(/[\s,/]+/).filter(Boolean);
      if (parts.length < 3) continue;
      const alpha = parts[3] === undefined ? 1 : parts[3].endsWith("%") ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]);
      if (alpha < 0.5) return null;
      const ch = parts.slice(0, 3).map((p) => (p.endsWith("%") ? (parseFloat(p) * 255) / 100 : parseFloat(p)));
      if (ch.some((n) => !Number.isFinite(n))) continue;
      return `#${ch.map((n) => Math.round(Math.min(255, Math.max(0, n))).toString(16).padStart(2, "0")).join("")}`;
    }
    if (m[3] !== undefined) {
      const parts = m[3].split(/[\s,/]+/).filter(Boolean);
      if (parts.length < 3) continue;
      const alpha = parts[3] === undefined ? 1 : parts[3].endsWith("%") ? parseFloat(parts[3]) / 100 : parseFloat(parts[3]);
      if (alpha < 0.5) return null;
      const [h, s, l] = [parseFloat(parts[0]), parseFloat(parts[1]) / 100, parseFloat(parts[2]) / 100];
      if (![h, s, l].every(Number.isFinite)) continue;
      return hslHex(h, s, l);
    }
    if (m[4] === "transparent") return null;
    if (m[4]) return NAMED[m[4]];
  }
  return null;
}

function hslHex(h: number, s: number, l: number): string {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return `#${[0, 8, 4].map((n) => Math.round(f(n) * 255).toString(16).padStart(2, "0")).join("")}`;
}

/** How colourful a colour is (0 grey, 1 pure). Greys and near-greys don't make an accent. */
export function chroma(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  return Math.max(r, g, b) - Math.min(r, g, b);
}

/** True for a colour with a real hue (a muted olive counts, a warm grey doesn't). */
export function isColourful(hex: string): boolean {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const max = Math.max(r, g, b);
  return chroma(hex) >= 0.08 && max > 0 && chroma(hex) / max >= 0.2 && !WORDPRESS_DEFAULTS.has(hex);
}

/** WordPress's built-in palette and button grey: on every WordPress site, chosen by no winery. */
const WORDPRESS_DEFAULTS = new Set(["#f78da7", "#cf2e2e", "#ff6900", "#fcb900", "#7bdcb5", "#00d084", "#8ed1fc", "#0693e3", "#abb8c3", "#9b51e0", "#32373c", "#007cba", "#7a00df"]);

/* ---------------------------------------------------------- reading a site */

/** Where each part of the kit came from, so staff can see what was read and what was guessed. */
export type StyleFindings = {
  page: boolean;
  ink: boolean;
  mark: boolean;
  button: boolean;
  headingFont: boolean;
  bodyFont: boolean;
};

export type SiteStyle = { kit: Omit<BrandKit, "logo">; found: StyleFindings };

type Scored = { value: string; score: number; order: number };

/**
 * The winery's look from its home page HTML and stylesheet texts (in the order the page loads them).
 * Always returns a kit; `found` says which parts were read rather than defaulted.
 */
export function readSiteStyle(html: string, sheets: string[], meta: { source?: string; readOn?: string } = {}): SiteStyle {
  const css = [...inlineStyles(html), ...sheets].join("\n");
  const rules = parseCss(css);
  const vars = cssVariables(rules);
  const value = (v: string | undefined) => (v ? resolveVars(v, vars) : undefined);

  const picks = new Map<string, Scored[]>();
  let order = 0;
  const vote = (key: string, v: string | null | undefined, score: number) => {
    if (v) (picks.get(key) ?? picks.set(key, []).get(key)!).push({ value: v, score, order: order++ });
  };

  for (const rule of rules) {
    for (const sel of rule.selectors) {
      const kind = selectorKind(sel);
      if (!kind) continue;
      const weight = kind.plain ? 3 : 1;
      const d = rule.decls;
      const bg = cssColour(value(d["background-color"])) ?? (d.background && !/url\(/.test(d.background) ? cssColour(value(d.background)) : null);
      const fg = cssColour(value(d.color));
      const family = value(d["font-family"]);
      if (kind.role === "page") {
        vote("page", bg, weight);
        vote("ink", fg, weight);
        vote("bodyFont", family, weight);
      } else if (kind.role === "heading") {
        vote("heading", fg, weight);
        vote("headingFont", family, weight);
        vote("headCase", (value(d["text-transform"]) ?? "").toLowerCase() || null, weight);
        vote("headStyle", (value(d["font-style"]) ?? "").toLowerCase() || null, weight);
        vote("headWeight", value(d["font-weight"]), weight);
      } else if (kind.role === "link") {
        vote("link", fg, weight);
      } else if (kind.role === "button") {
        const transparent = /^(transparent|none)$/i.test((value(d["background-color"]) ?? value(d.background) ?? "").trim());
        vote("buttonBg", bg && !WORDPRESS_DEFAULTS.has(bg) ? bg : null, weight);
        if (transparent) vote("buttonOutline", "yes", weight);
        else if (bg) vote("buttonOutline", "no", weight);
        vote("buttonFg", fg, weight);
        vote("buttonBorder", cssColour(value(d["border-color"])) ?? cssColour(value(d.border)), weight);
        vote("buttonRadius", value(d["border-radius"]), weight);
        vote("buttonCase", (value(d["text-transform"]) ?? "").toLowerCase() || null, weight);
      }
    }
  }
  // Theme variables named for their job (Shopify, Squarespace...): a fallback for each part. WordPress's
  // own variables (--wp-*, --wp--preset--*) are its default palette and editor colours, not the winery's.
  for (const [name, raw] of Object.entries(vars)) {
    const n = name.toLowerCase();
    if (n.startsWith("--wp-") || n.startsWith("--wp--")) continue;
    const v = resolveVars(raw, vars);
    if (/font.*(heading|header|display|title)|(heading|header|display|title).*font/.test(n)) vote("headingFont", v, 0.5);
    else if (/font.*(body|base|text|primary)|(body|base).*font/.test(n)) vote("bodyFont", v, 0.5);
    const c = cssColour(v);
    if (c && /(accent|brand|primary|highlight)/.test(n) && !/(text|bg|background|foreground)/.test(n)) vote("accent", c, 0.5);
    if (c && /^--(color-)?(background|page-(bg|background|color)|body-(bg|background)|site-background|bg)$/.test(n)) vote("page", c, 0.25);
  }

  const best = (key: string) => {
    const list = picks.get(key);
    if (!list?.length) return undefined;
    // Highest score; the later rule wins a tie, as in CSS.
    return list.reduce((a, b) => (b.score > a.score || (b.score === a.score && b.order > a.order) ? b : a)).value;
  };

  /* colours */
  const page = best("page") ?? "#ffffff";
  let ink = best("ink") ?? (luminance(page) < 0.18 ? "#eeeeee" : "#222222");
  if (contrast(ink, page) < 4.5) ink = luminance(page) < 0.18 ? "#eeeeee" : "#222222";
  const headingColour = best("heading");
  const heading = headingColour && contrast(headingColour, page) >= 3 ? headingColour : undefined;

  const outline = best("buttonOutline") === "yes";
  const buttonBg = best("buttonBg");
  const buttonBorder = best("buttonBorder");
  const colourful = (c?: string) => (c && isColourful(c) ? c : undefined);
  const link = best("link");
  const accentCandidates = [colourful(link), colourful(outline ? buttonBorder : buttonBg), colourful(best("accent")), colourful(heading)];
  const mark = accentCandidates.find(Boolean) ?? frequentColour(rules, vars) ?? heading ?? ink;

  let button = outline ? (buttonBorder ?? best("buttonFg") ?? mark) : (buttonBg ?? mark);
  if (contrast(button, page) < 1.5 && !outline) button = mark !== page ? mark : ink;
  let buttonText = outline ? page : (best("buttonFg") ?? "#ffffff");
  if (contrast(buttonText, button) < 3) buttonText = contrast("#ffffff", button) >= contrast("#111111", button) ? "#ffffff" : "#111111";

  /* fonts */
  const headingStack = best("headingFont");
  const bodyStack = best("bodyFont");
  const headingMatch = headingStack ? fontFromStack(headingStack) : null;
  const bodyMatch = bodyStack ? fontFromStack(bodyStack) : null;
  const body: BrandFontId = bodyMatch?.id ?? "inter";
  const headingFont: BrandFontId = headingMatch?.id ?? (bodyMatch ? body : "eb-garamond");

  /* headings and buttons */
  const headCase = best("headCase") === "uppercase" ? "upper" : "normal";
  const italic = best("headStyle") === "italic";
  const weight = fontWeight(best("headWeight"));
  const shape = buttonShape(best("buttonRadius"));
  const buttonCase = best("buttonCase") === "uppercase" ? "upper" : "normal";

  const kit = BrandKit.omit({ logo: true }).parse({
    ...(meta.source ? { source: meta.source } : {}),
    ...(meta.readOn ? { readOn: meta.readOn } : {}),
    colors: { page, ink, ...(heading && heading !== ink ? { heading } : {}), mark, button, buttonText },
    fonts: {
      heading: headingFont,
      body,
      ...(headingMatch?.name ? { siteHeading: headingMatch.name } : {}),
      ...(bodyMatch?.name ? { siteBody: bodyMatch.name } : {}),
    },
    headings: { case: headCase, italic, weight },
    buttons: { shape, style: outline ? "outline" : "solid", case: buttonCase },
  });
  return {
    kit,
    found: {
      page: Boolean(best("page")),
      ink: Boolean(best("ink")),
      mark: accentCandidates.some(Boolean),
      button: Boolean(buttonBg || (outline && buttonBorder)),
      headingFont: Boolean(headingMatch),
      bodyFont: Boolean(bodyMatch),
    },
  };
}

/** What a selector styles, judged by its last part: the page, a big heading, a link, or a button. */
function selectorKind(selector: string): { role: "page" | "heading" | "link" | "button"; plain: boolean } | null {
  // State and decoration rules (hover, focus, ::before...) don't show the resting look.
  if (/:(hover|focus|active|disabled|visited|focus-visible|focus-within|checked|not\()|::?(before|after|placeholder|selection|marker)/i.test(selector)) return null;
  const parts = selector.split(/\s*[\s>+~]\s*/).filter(Boolean);
  const last = parts.at(-1) ?? "";
  const plain = parts.length === 1;
  if (/^(html|body|:root)$/i.test(last) || /^(html|body)\.[\w-]+$/i.test(last)) return { role: "page", plain: plain || /^(html|body)$/i.test(parts[0] ?? "") };
  if (/^(h1|h2|\.h1|\.h2)$/i.test(last) || /^h[12](\.[\w-]+)?$/i.test(last)) return { role: "heading", plain };
  if (/^a$/i.test(last)) return { role: "link", plain };
  if (
    /^(button|\.btn|\.button|\.wp-block-button__link|\.wp-element-button|a\.btn|a\.button|input\[type=["']?submit["']?\]|button\[type=["']?submit["']?\])$/i.test(last) ||
    /^\.(btn|button)(--?(primary|solid|fill|filled|default))?$/i.test(last) ||
    /^(a|button)?\.(btn|button)(--?(primary|solid|fill|filled|default))?$/i.test(last)
  ) {
    return { role: "button", plain };
  }
  return null;
}

/**
 * CSS custom properties (--name: value). Ones set on :root, html or body win (the later one, as in CSS);
 * a name only set deeper in (a theme's ".color-scheme-1") takes its first definition, usually the default.
 */
export function cssVariables(rules: CssRule[]): Record<string, string> {
  const root: Record<string, string> = {};
  const other: Record<string, string> = {};
  for (const rule of rules) {
    const isRoot = rule.selectors.some((s) => /^(:root|html|body|\*)$/i.test(s) || /^(:root|html|body)[.:[\]\w-]*$/i.test(s));
    for (const [k, v] of Object.entries(rule.decls)) {
      if (!k.startsWith("--")) continue;
      if (isRoot) root[k] = v;
      else if (!(k in other)) other[k] = v;
    }
  }
  return { ...other, ...root };
}

/** var(--x, fallback) filled in from the variables (a few levels deep). */
export function resolveVars(value: string, vars: Record<string, string>, depth = 0): string {
  if (depth > 5 || !value.includes("var(")) return value;
  const next = value.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\)[^()]*)*))?\)/g, (_, name: string, fallback?: string) => vars[name] ?? fallback ?? "");
  return next === value ? value : resolveVars(next, vars, depth + 1);
}

/** The first font in a CSS font-family list that we can match; generic families decide serif or sans. */
export function fontFromStack(stack: string): { id: BrandFontId; name?: string } | null {
  const names = stack
    .split(",")
    .map((n) => n.trim().replace(/^["']|["']$/g, "").trim())
    .filter(Boolean);
  for (const name of names) {
    if (/^(serif|sans-serif|system-ui|-apple-system|blinkmacsystemfont|monospace|cursive|fantasy|inherit|initial|ui-serif|ui-sans-serif|var\()/i.test(name)) continue;
    const id = matchBrandFont(name);
    if (id) return { id, name: tidyFontName(name) };
  }
  const named = names.find((n) => !/^(serif|sans-serif|system-ui|-apple-system|blinkmacsystemfont|inherit|initial)$/i.test(n));
  if (names.some((n) => /^(serif|ui-serif)$/i.test(n))) return { id: "eb-garamond", ...(named ? { name: tidyFontName(named) } : {}) };
  if (names.some((n) => /^(sans-serif|system-ui|-apple-system|ui-sans-serif)$/i.test(n))) return { id: "inter", ...(named ? { name: tidyFontName(named) } : {}) };
  return null;
}

/** "garamond-premier-pro" → "Garamond Premier Pro". */
function tidyFontName(name: string): string {
  const spaced = name.replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  return spaced === spaced.toLowerCase() ? spaced.replace(/\b\w/g, (c) => c.toUpperCase()) : spaced;
}

function fontWeight(v: string | undefined): number {
  if (!v) return 400;
  const t = v.trim().toLowerCase();
  const n = t === "bold" || t === "bolder" ? 700 : t === "normal" ? 400 : t === "lighter" ? 300 : parseInt(t, 10);
  if (!Number.isFinite(n)) return 400;
  return Math.min(700, Math.max(300, Math.round(n / 100) * 100));
}

/** A button's corners from its border-radius: square, a little round, fully round, or the leaf shape. */
export function buttonShape(radius: string | undefined): "square" | "soft" | "pill" | "leaf" {
  if (!radius) return "square";
  const parts = radius
    .split("/")[0]
    .trim()
    .split(/\s+/)
    .map((p) => {
      const n = parseFloat(p);
      if (!Number.isFinite(n)) return 0;
      if (p.endsWith("%")) return n >= 25 ? 999 : n * 2;
      if (p.endsWith("rem") || p.endsWith("em")) return n * 16;
      return n;
    });
  const [tl, tr = tl, br = tl, bl = tr] = parts;
  const corners = [tl, tr, br, bl];
  const round = (n: number) => n >= 16;
  if (parts.length > 1 && corners.some(round) && corners.some((n) => n < 2)) return round(tl) && round(bl) && !round(tr) && !round(br) ? "leaf" : "soft";
  const max = Math.max(...corners);
  if (max < 2) return "square";
  if (max >= 16) return "pill";
  return "soft";
}

/** The most used colourful colour across the site's rules (an accent when nothing names one). */
function frequentColour(rules: CssRule[], vars: Record<string, string>): string | undefined {
  const count = new Map<string, number>();
  for (const rule of rules) {
    for (const prop of ["color", "background-color", "border-color"]) {
      const c = cssColour(rule.decls[prop] ? resolveVars(rule.decls[prop], vars) : undefined);
      if (c && isColourful(c)) count.set(c, (count.get(c) ?? 0) + rule.selectors.length);
    }
  }
  let top: string | undefined;
  for (const [c, n] of count) if (!top || n > count.get(top)!) top = c;
  return top;
}

/* -------------------------------------------------------------- the page */

/**
 * The text of the page's own <style> blocks, leaving out the ones WordPress adds for its block editor
 * (its default palette: pale pink, vivid cyan... and a dark grey round button no winery picked).
 */
export function inlineStyles(html: string): string[] {
  return [...html.matchAll(/<style\b([^>]*)>([\s\S]*?)<\/style>/gi)]
    .filter((m) => !/\bid\s*=\s*["']?(global-styles|wp-|classic-theme-styles|core-block-supports|block-style-variation)/i.test(m[1]))
    .map((m) => m[2])
    .slice(0, 20);
}

/** Libraries and font services whose stylesheets say nothing about the winery's own look. */
const NOT_THEIR_LOOK = /\/wp-content\/plugins\/|fonts\.googleapis\.com|use\.typekit\.net|fonts\.com|font-?awesome|cdnjs\.cloudflare\.com|jsdelivr\.net|unpkg\.com|bootstrap(\.min)?\.css|slick|swiper|flickity|aos(\.min)?\.css|animate(\.min)?\.css|recaptcha|cookie|onetrust|klaviyo|gtranslate|wp-includes\/css\/dist\/block-library|dashicons|elementor\/assets\/lib/i;

/**
 * The stylesheets the page links, the site's own ones first, at most `max`. Font services and common
 * libraries are left out (they'd vote for Bootstrap's blue, not the winery's).
 */
export function stylesheetLinks(html: string, pageUrl: string, max = 6): string[] {
  const host = hostOf(pageUrl);
  const links: string[] = [];
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const tag = m[0];
    if (!/\brel\s*=\s*["']?[^"'>]*\bstylesheet\b/i.test(tag) && !/\bas\s*=\s*["']?style\b/i.test(tag)) continue;
    const href = /\bhref\s*=\s*(?:"([^"]+)"|'([^']+)'|([^\s>]+))/i.exec(tag);
    const raw = (href?.[1] ?? href?.[2] ?? href?.[3] ?? "").replace(/&amp;/g, "&");
    if (!raw) continue;
    let url: URL;
    try {
      url = new URL(raw, pageUrl);
    } catch {
      continue;
    }
    if (!/^https?:$/.test(url.protocol) || NOT_THEIR_LOOK.test(url.href)) continue;
    if (!links.includes(url.href)) links.push(url.href);
  }
  // The site's own theme sheets first (style.css, theme, main, base...), then its other own sheets, then CDNs.
  const themeish = (l: string) => /\/(style|styles|theme|main|base|global|app|site|custom|screen)[\w.-]*\.css/i.test(new URL(l).pathname);
  const own = links.filter((l) => sameSite(hostOf(l), host));
  const other = links.filter((l) => !sameSite(hostOf(l), host));
  return [...own.filter(themeish), ...own.filter((l) => !themeish(l)), ...other].slice(0, max);
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
const sameSite = (a: string, b: string) => Boolean(a && b) && (a === b || a.endsWith(`.${b}`) || b.endsWith(`.${a}`));
