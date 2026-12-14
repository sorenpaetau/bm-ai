import { z } from "zod";

// A winery's own look, read from its own website (Dec 2026, soren: "keep the design philosophy of the
// winery... so it's still their style, not ours"): its colours, its type, how it sets headings and buttons,
// and its logo. The "Their own look" page style (style "house", src/lib/page-styles.ts) draws the Journal
// layout in this kit, so the page reads like a page of the winery's own website.
//
// Pure (no React, no database). Every value is a hex colour or one of a few fixed words, and the page
// only ever uses them as CSS variable values, so nothing read from a website can inject CSS.
//
// Fonts: wineries mostly license their fonts for their own site only (Garamond Premier Pro, Ivy Mode,
// Neuzeit Grotesk...). We never copy font files. We use the same font when it is free on Google Fonts
// (Radley, Montserrat, Assistant, Merriweather), else the closest free match, and record what the site
// uses so staff can see the match (and a winery can send us a web licence for the real one).

/** The fonts a kit can use. Loaded by src/components/landing/styles/brand-fonts.ts, only where used. */
export const BRAND_FONT_IDS = [
  "eb-garamond",
  "cormorant",
  "playfair",
  "bodoni",
  "radley",
  "merriweather",
  "libre-baskerville",
  "lora",
  "palatino",
  "fraunces",
  "source-sans",
  "montserrat",
  "albert-sans",
  "assistant",
  "jost",
  "inter",
] as const;
export type BrandFontId = (typeof BRAND_FONT_IDS)[number];

export type BrandFont = {
  id: BrandFontId;
  /** The name staff see, e.g. "EB Garamond". */
  name: string;
  kind: "serif" | "sans";
  /** True when the font has its own italic (else browsers slant it, which looks cheap in big headings). */
  italic: boolean;
};

export const BRAND_FONTS: Record<BrandFontId, BrandFont> = {
  "eb-garamond": { id: "eb-garamond", name: "EB Garamond", kind: "serif", italic: true },
  cormorant: { id: "cormorant", name: "Cormorant Garamond", kind: "serif", italic: true },
  playfair: { id: "playfair", name: "Playfair Display", kind: "serif", italic: true },
  bodoni: { id: "bodoni", name: "Bodoni Moda", kind: "serif", italic: true },
  radley: { id: "radley", name: "Radley", kind: "serif", italic: true },
  merriweather: { id: "merriweather", name: "Merriweather", kind: "serif", italic: true },
  "libre-baskerville": { id: "libre-baskerville", name: "Libre Baskerville", kind: "serif", italic: true },
  lora: { id: "lora", name: "Lora", kind: "serif", italic: true },
  palatino: { id: "palatino", name: "Palatino (on the phone), EB Garamond elsewhere", kind: "serif", italic: true },
  fraunces: { id: "fraunces", name: "Fraunces", kind: "serif", italic: true },
  "source-sans": { id: "source-sans", name: "Source Sans 3", kind: "sans", italic: true },
  montserrat: { id: "montserrat", name: "Montserrat", kind: "sans", italic: true },
  "albert-sans": { id: "albert-sans", name: "Albert Sans", kind: "sans", italic: true },
  assistant: { id: "assistant", name: "Assistant", kind: "sans", italic: false },
  jost: { id: "jost", name: "Jost", kind: "sans", italic: true },
  inter: { id: "inter", name: "Inter", kind: "sans", italic: true },
};

/**
 * The free font closest to a font a website names, e.g. "Garamond-Premier-Pro" → EB Garamond. Same font
 * when it is free; else a match by family (Garamonds, Didones, geometric sans...); else serif or sans.
 * Null for a name we can't place (staff pick by eye).
 */
export function matchBrandFont(siteName: string): BrandFontId | null {
  const n = siteName.toLowerCase().replace(/["']/g, "").replace(/[-_]+/g, " ").trim();
  if (!n) return null;
  const rules: Array<[RegExp, BrandFontId]> = [
    [/cormorant/, "cormorant"],
    [/garamond|sabon|granjon|minion|adobe jenson|caslon|bembo/, "eb-garamond"],
    [/playfair|ivy ?mode|ivymode|canela|editorial new|gt super|chronicle display|freight big/, "playfair"],
    [/bodoni|didot|didone|moda/, "bodoni"],
    [/radley/, "radley"],
    [/merriweather/, "merriweather"],
    [/baskerville|mrs eaves/, "libre-baskerville"],
    [/lora|freight text|freight/, "lora"],
    [/palatino|book antiqua|pagella|aldus/, "palatino"],
    [/fraunces/, "fraunces"],
    [/source sans|myriad|frutiger|open sans|segoe|proxima|lato|nunito|work sans/, "source-sans"],
    [/montserrat|gotham|brandon|josefin/, "montserrat"],
    [/neuzeit|albert|din|founders|graphik|neue haas|helvetica|arial|aktiv/, "albert-sans"],
    [/assistant|heebo/, "assistant"],
    [/futura|jost|avenir|century gothic|brown|circular|gt walsheim|apercu/, "jost"],
    [/inter\b|system ui|sf pro|roboto/, "inter"],
  ];
  for (const [re, id] of rules) if (re.test(n)) return id;
  if (/serif|roman|times|georgia|book|text/.test(n) && !/sans/.test(n)) return "eb-garamond";
  if (/sans|grotesk|grotesque|gothic/.test(n)) return "albert-sans";
  return null;
}

const Hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, "a colour like #1d1a16");

export const BrandKit = z.object({
  /** The winery website the look was read from, e.g. "https://www.caymus.com/". */
  source: z.string().optional(),
  /** When it was read (YYYY-MM-DD). */
  readOn: z.string().optional(),
  colors: z.object({
    /** The page background. A dark one gives a dark page. */
    page: Hex,
    /** Text. */
    ink: Hex,
    /** Headings; the ink when not set. */
    heading: Hex.optional(),
    /** The one accent colour: small capitals, rules, chapter numbers, the drop cap. */
    mark: Hex,
    /** The main button, and its text. */
    button: Hex,
    buttonText: Hex,
    /** A band behind the logo, for a logo that doesn't show on the page colour (a white logo on cream). */
    band: Hex.optional(),
  }),
  fonts: z.object({
    heading: z.enum(BRAND_FONT_IDS),
    body: z.enum(BRAND_FONT_IDS),
    /** Captions, quotes and small serif touches; the heading font when not set. */
    accent: z.enum(BRAND_FONT_IDS).optional(),
    /** The fonts the winery's site names, for staff (we use the free matches above). */
    siteHeading: z.string().optional(),
    siteBody: z.string().optional(),
  }),
  headings: z
    .object({
      /** "upper" for sites that set headings in capitals (Charles Krug). */
      case: z.enum(["normal", "upper"]).default("normal"),
      italic: z.boolean().default(false),
      /** 300 (light) to 700 (bold). */
      weight: z.number().int().min(300).max(700).default(400),
    })
    .default({ case: "normal", italic: false, weight: 400 }),
  buttons: z
    .object({
      /** Square corners, a little rounding, fully round ends, or Rombauer's leaf (round on the left only). */
      shape: z.enum(["square", "soft", "pill", "leaf"]).default("square"),
      /** A filled main button, or an outline one. */
      style: z.enum(["solid", "outline"]).default("solid"),
      case: z.enum(["normal", "upper"]).default("normal"),
    })
    .default({ shape: "square", style: "solid", case: "normal" }),
  /** The winery's logo, copied from its own website into our uploads (never hotlinked). */
  logo: z
    .object({
      url: z.string(),
      /** The page of the winery's site it came from. */
      source: z.string().optional(),
      /** Light (white, cream) or dark, worked out from the logo's own pixels. */
      tone: z.enum(["light", "dark"]).optional(),
    })
    .optional(),
});
export type BrandKit = z.infer<typeof BrandKit>;

/* ------------------------------------------------------------- colour maths */

type RGB = [number, number, number];
function rgb(hex: string): RGB {
  const h = hex.replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
}
const toHex = (c: RGB) => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => v + (b[i] - v) * t) as RGB;
export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** True for a dark page (Charles Krug's black), which flips the page's shading. */
export function isDarkKit(kit: BrandKit): boolean {
  return luminance(kit.colors.page) < 0.18;
}

/**
 * The accent colour, adjusted only as far as needed to read as small text on the page: the winery's own
 * colour when it reads, else moved toward the ink until it does.
 */
function readableMark(kit: BrandKit): string {
  const { page, mark, ink } = kit.colors;
  let m = rgb(mark);
  for (let t = 0.1; contrast(toHex(m), page) < 4.5 && t <= 1.01; t += 0.1) m = mix(rgb(mark), rgb(ink), t);
  return toHex(m);
}

/**
 * The Journal's colour variables (--jr-*, see journal-kit.tsx) and the shared --lp-* ones, from the kit,
 * so the whole page and the shared blocks (sign-up form, map) print in the winery's own colours.
 */
export function brandPalette(kit: BrandKit): Record<string, string> {
  const { page, ink } = kit.colors;
  const dark = isDarkKit(kit);
  const p = rgb(page);
  const i = rgb(ink);
  const heading = kit.colors.heading && contrast(kit.colors.heading, page) >= 3 ? kit.colors.heading : ink;
  const mark = readableMark(kit);
  const button = kit.colors.button;
  const buttonText = contrast(kit.colors.buttonText, button) >= 3 ? kit.colors.buttonText : contrast("#ffffff", button) >= 3 ? "#ffffff" : "#111111";
  const onMark = contrast(page, mark) >= 4.5 ? page : dark ? "#111111" : "#ffffff";
  return {
    "--jr-paper": toHex(p),
    "--jr-card": toHex(dark ? mix(p, i, 0.06) : mix(p, [255, 255, 255], 0.55)),
    "--jr-deep": toHex(mix(p, i, dark ? 0.1 : 0.07)),
    "--jr-desk": toHex(mix(p, i, dark ? 0.04 : 0.12)),
    "--jr-ink": heading,
    "--jr-body": toHex(mix(i, p, 0.08)),
    "--jr-soft": toHex(mix(i, p, 0.32)),
    "--jr-rule": toHex(mix(p, i, 0.2)),
    "--jr-rule-strong": toHex(mix(p, i, 0.5)),
    "--jr-mark": mark,
    "--jr-on-mark": onMark,
    "--jr-btn": button,
    "--jr-on-btn": buttonText,
    "--lp-primary": button,
    "--lp-on-primary": buttonText,
    "--lp-accent": mark,
    "--lp-on-accent": onMark,
    "--lp-accent-soft": `color-mix(in oklab, ${mark} 14%, transparent)`,
    "--lp-tint": toHex(mix(p, i, 0.05)),
    "--lp-page": toHex(dark ? mix(p, i, 0.06) : p),
    "--lp-hero": `linear-gradient(160deg, ${button}, ${button})`,
    // The shared blocks use the site's ink, muted and white (globals.css); here they take the kit's colours.
    "--ink": toHex(i),
    "--muted": toHex(mix(i, p, 0.32)),
    "--color-white": toHex(dark ? mix(p, i, 0.1) : [255, 255, 255]),
  };
}

/** The CSS font stack for a kit font: the loaded font's variable, with a sensible fallback. */
export function fontStack(id: BrandFontId): string {
  if (id === "fraunces") return "var(--font-fraunces), Georgia, serif";
  if (id === "inter") return "var(--font-inter), system-ui, sans-serif";
  if (id === "palatino") return `Palatino, "Palatino Linotype", "Book Antiqua", var(--font-bk-eb-garamond), Georgia, serif`;
  const kind = BRAND_FONTS[id].kind;
  return `var(--font-bk-${id}), ${kind === "serif" ? "Georgia, serif" : "system-ui, sans-serif"}`;
}

/** The fonts a kit uses, to load. Palatino is the phone's own font, with EB Garamond where it's missing. */
export function kitFonts(kit: BrandKit): BrandFontId[] {
  const ids = new Set<BrandFontId>([kit.fonts.heading, kit.fonts.body, kit.fonts.accent ?? kit.fonts.heading]);
  if (ids.has("palatino")) ids.add("eb-garamond");
  return [...ids];
}

/** Rounded corners for each button shape (a CSS border-radius). */
const BUTTON_RADIUS: Record<BrandKit["buttons"]["shape"], string> = {
  square: "0px",
  soft: "4px",
  pill: "999px",
  leaf: "999px 0 0 999px",
};

/**
 * The type and button variables (--bk-*) the brand rules in BRAND_CSS read. Values are only fixed words,
 * numbers and font stacks from the list above.
 */
export function brandTypeVars(kit: BrandKit): Record<string, string> {
  const head = kit.fonts.heading;
  const accent = kit.fonts.accent ?? (BRAND_FONTS[head].kind === "serif" ? head : kit.fonts.body);
  const upper = kit.headings.case === "upper";
  return {
    "--jr-head-font": fontStack(head),
    "--jr-serif-font": fontStack(accent),
    "--jr-text-font": fontStack(kit.fonts.body),
    // Small labels and the form use Tailwind's font-sans, which reads --font-inter (globals.css).
    ...(kit.fonts.body === "inter" ? {} : { "--font-inter": fontStack(kit.fonts.body) }),
    "--bk-head-case": upper ? "uppercase" : "none",
    "--bk-head-style": kit.headings.italic && BRAND_FONTS[head].italic ? "italic" : "normal",
    "--bk-head-weight": String(kit.headings.weight),
    "--bk-head-track": upper ? "0.06em" : "-0.01em",
    "--bk-btn-r": BUTTON_RADIUS[kit.buttons.shape],
    "--bk-btn-case": kit.buttons.case === "upper" ? "uppercase" : "none",
    "--bk-btn-track": kit.buttons.case === "upper" ? "0.12em" : "0",
    "--bk-btn-size": kit.buttons.case === "upper" ? "13px" : "15px",
  };
}

/**
 * The rules that set the winery's type and buttons over the Journal's own. Not in a CSS layer on purpose:
 * plain rules win over Tailwind's (layered) classes, so the Journal's code stays as it is. Static: it only
 * reads the variables above. Scoped to the page's root (`.jr-brand`).
 */
export const BRAND_CSS = [
  ".jr-brand{font-family:var(--jr-text-font)}",
  ".jr-brand .jr-h{font-family:var(--jr-head-font);text-transform:var(--bk-head-case);font-style:var(--bk-head-style);font-weight:var(--bk-head-weight);letter-spacing:var(--bk-head-track);font-variation-settings:normal}",
  // Quotes and the lines under a chapter's title are sentences, not headings: in the winery's serif, in
  // italic, never in capitals.
  ".jr-brand .jr-h.jr-q{font-family:var(--jr-serif-font);text-transform:none;letter-spacing:normal;font-style:italic;font-weight:400}",
  ".jr-brand .jr-btn{border-radius:var(--bk-btn-r);text-transform:var(--bk-btn-case);letter-spacing:var(--bk-btn-track);font-size:var(--bk-btn-size)}",
  ".jr-brand #register button[type=submit]{border-radius:var(--bk-btn-r);text-transform:var(--bk-btn-case);letter-spacing:var(--bk-btn-track)}",
  ".jr-brand.jr-dark ::selection{background:var(--jr-mark);color:var(--jr-on-mark)}",
].join("");
