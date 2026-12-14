/* eslint-disable @next/next/no-img-element -- brand images live on arbitrary hosts; plain <img> keeps pages light. */
import type { CSSProperties } from "react";
import { ArrowRightIcon, ShieldIcon } from "@/components/icons";
import type { LandingContent } from "@/lib/landing";
import { SITE } from "@/lib/site";
import { paragraphs, safeColor, safeUrl, scanSummary, shortDate, type GenuineCheck } from "../helpers";
import type { Photo } from "../page-model";
import { externalProps } from "../parts";

// The small pieces of the Journal style (./journal.tsx): its paper-and-ink colours, its type, photos with
// captions, drop-capped paragraphs, "read more" rows and the printed certificate. Everything is CSS and
// inline SVG, so the page stays fast on a phone.

/* ------------------------------------------------------------------ type */

// Each role reads a variable first, so "Their own look" (src/lib/brand-kit.ts) can set the winery's own
// fonts; without one, everything is Fraunces as before. `jr-h` marks headings for the winery's heading
// style (capitals, italic, weight) and `jr-btn` its buttons.
const HEAD_FONT = "font-[family-name:var(--jr-head-font,var(--font-fraunces))]";
const SERIF_FONT = "font-[family-name:var(--jr-serif-font,var(--font-fraunces))]";
const TEXT_FONT = "font-[family-name:var(--jr-text-font,var(--font-fraunces))]";

export const SERIF = SERIF_FONT;
/** Fraunces at its largest optical size: the sharp, high-contrast cut magazines use for cover lines. */
export const DISPLAY = `jr-h ${HEAD_FONT} [font-variation-settings:'opsz'_144]`;
/** Headings a size down: a little sturdier than the cover cut. */
export const TITLE = `jr-h ${HEAD_FONT} [font-variation-settings:'opsz'_72]`;
/** Small caps kickers in the brand colour. */
export const KICKER = "font-sans text-[11px] font-semibold uppercase leading-snug tracking-[0.2em] text-[var(--jr-mark)]";
/** Small caps labels in soft ink. */
export const LABEL = "font-sans text-[10.5px] font-semibold uppercase leading-snug tracking-[0.16em] text-[var(--jr-soft)]";
export const BODY = `${TEXT_FONT} text-[17px] leading-[1.65] text-[var(--jr-body)]`;
export const CAPTION = `${SERIF_FONT} text-[13.5px] italic leading-snug text-[var(--jr-soft)]`;
const DROP_CAP =
  "first-letter:float-left first-letter:mt-[0.34rem] first-letter:mr-2.5 first-letter:font-[family-name:var(--jr-head-font,var(--font-fraunces))] first-letter:text-[4.5rem] first-letter:leading-[0.72] first-letter:font-normal first-letter:text-[var(--jr-mark)] first-letter:[font-variation-settings:'opsz'_144]";

/* ---------------------------------------------------------------- colour */

type RGB = [number, number, number];
const PAPER: RGB = [245, 240, 230]; // #f5f0e6, warm uncoated paper
const INK: RGB = [29, 26, 22]; // #1d1a16, near-black ink
const WHITE: RGB = [255, 255, 255];
const BLACK: RGB = [0, 0, 0];

function rgb(hex: string): RGB {
  let h = hex.replace("#", "");
  if (h.length === 3) h = [...h].map((c) => c + c).join("");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB;
}
const hex = (c: RGB) => `#${c.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => v + (b[i] - v) * t) as RGB;
function luminance(c: RGB) {
  const [r, g, b] = c.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: RGB, b: RGB) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/**
 * The Journal's colours, worked out from the brand's two colours: paper nudged toward the primary,
 * near-black ink, and ONE brand colour ("mark") for small caps, rules, chapter numbers and drop caps.
 * The mark must read as small text on the paper: the primary when it does, else the accent, else the
 * primary darkened until it does. The shared --lp-* variables are pointed at the same colours, so the
 * shared blocks (sign-up form, map, sections drawn by SectionBody) print in the same two inks.
 */
export function journalPalette(theme: LandingContent["theme"]): CSSProperties {
  const primary = rgb(safeColor(theme.primary, "#5b1a2b"));
  const accent = rgb(safeColor(theme.accent, "#c9a227"));
  const paper = mix(PAPER, primary, 0.03);
  const ink = mix(INK, primary, 0.06);
  const readable = (c: RGB) => contrast(c, paper) >= 5;
  let mark = readable(primary) ? primary : readable(accent) ? accent : primary;
  for (let t = 0.1; !readable(mark) && t <= 1.01; t += 0.1) mark = mix(primary, ink, t);
  const onMark = contrast(paper, mark) >= 4.5 ? paper : WHITE;
  return {
    "--jr-paper": hex(paper),
    "--jr-card": hex(mix(paper, WHITE, 0.55)),
    "--jr-deep": hex(mix(paper, ink, 0.07)),
    "--jr-desk": hex(mix(paper, ink, 0.12)),
    "--jr-ink": hex(ink),
    "--jr-body": hex(mix(ink, paper, 0.1)),
    "--jr-soft": hex(mix(ink, paper, 0.3)),
    "--jr-rule": hex(mix(paper, ink, 0.2)),
    "--jr-rule-strong": hex(mix(paper, ink, 0.5)),
    "--jr-mark": hex(mark),
    "--jr-on-mark": hex(onMark),
    "--lp-primary": hex(mark),
    "--lp-on-primary": hex(onMark),
    "--lp-accent": hex(mark),
    "--lp-on-accent": hex(onMark),
    "--lp-accent-soft": `color-mix(in oklab, ${hex(mark)} 12%, transparent)`,
    "--lp-tint": hex(mix(paper, ink, 0.05)),
    "--lp-page": hex(paper),
    "--lp-hero": `linear-gradient(160deg, ${hex(mark)}, ${hex(mix(mark, BLACK, 0.35))})`,
    "--lp-heading-font": "var(--jr-head-font, var(--font-fraunces))",
  } as CSSProperties;
}

/* ---------------------------------------------------------------- photos */

/** A section's photos as Photos, skipping blank or unsafe addresses. */
export function photoList(images: Array<{ url: string; alt?: string; source?: string }> | undefined): Photo[] {
  return (images ?? []).flatMap((img) => {
    const src = safeUrl(img.url);
    return src ? [{ src, alt: img.alt ?? "", ...(img.source ? { source: img.source } : {}) }] : [];
  });
}

/** Marks a picture the AI copied from the brand's own website. Editor preview only. */
export function WebsiteLabel({ className = "absolute top-2.5 left-2.5" }: { className?: string }) {
  return (
    <span className={`${className} rounded-full bg-white/95 px-2.5 py-1 font-sans text-[11px] font-semibold text-ink shadow-sm`}>
      Picture from your website · only you see this
    </span>
  );
}

/** A photo with its alt text as an italic caption underneath, like a magazine plate. */
export function Figure({
  photo,
  preview,
  ratio = "aspect-[3/2]",
  className = "",
  captionClassName = "",
}: {
  photo: Photo;
  preview: boolean;
  ratio?: string;
  className?: string;
  captionClassName?: string;
}) {
  return (
    <figure className={className}>
      <div className="relative">
        <img
          src={photo.src}
          alt={photo.alt}
          loading="lazy"
          decoding="async"
          className={`block w-full bg-[var(--jr-deep)] object-cover ${ratio}`}
        />
        {preview && photo.source && <WebsiteLabel />}
      </div>
      {photo.alt.trim() && <figcaption className={`mt-2 ${CAPTION} ${captionClassName}`}>{photo.alt}</figcaption>}
    </figure>
  );
}

/** A section's own photos: the first across the column, the rest two across, each captioned. */
export function FigureSet({ photos, preview, className = "" }: { photos: Photo[]; preview: boolean; className?: string }) {
  if (photos.length === 0) return null;
  const [first, ...rest] = photos;
  return (
    <div className={className}>
      <Figure photo={first} preview={preview} />
      {rest.length > 0 && (
        <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5">
          {rest.map((p) => (
            <Figure key={p.src} photo={p} preview={preview} ratio="aspect-square" captionClassName="text-[12.5px]" />
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ text */

/** Paragraphs set in the serif. With dropCap, the first gets a drop cap (if it runs to three lines). */
export function Prose({ text, dropCap = false, className = "" }: { text?: string; dropCap?: boolean; className?: string }) {
  const list = paragraphs(text ?? "");
  if (list.length === 0) return null;
  return (
    <div className={`space-y-4 ${className}`}>
      {list.map((p, i) => (
        <p key={i} className={`${BODY} ${dropCap && i === 0 && p.length >= 120 ? `flow-root ${DROP_CAP}` : ""}`}>
          {p}
        </p>
      ))}
    </div>
  );
}

/** The dotted leader between a name and its arrow or price in an index list. */
export function Leader() {
  return <span aria-hidden="true" className="mb-[0.4em] min-w-5 flex-1 self-end border-b-[1.5px] border-dotted border-[color:var(--jr-rule-strong)]" />;
}

/** A section's "see more" link, as a ruled row across the column. */
export function ReadMore({ link, className = "mt-8" }: { link?: { label: string; url: string }; className?: string }) {
  const href = safeUrl(link?.url);
  if (!link || !href || !link.label.trim()) return null;
  return (
    <a
      href={href}
      {...externalProps(href)}
      className={`group flex min-h-12 items-center justify-between gap-4 border-y border-[color:var(--jr-ink)] py-3 font-sans text-[14.5px] font-semibold text-[var(--jr-mark)] ${className}`}
    >
      {link.label.trim()}
      <ArrowRightIcon className="h-4 w-4 shrink-0 transition group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </a>
  );
}

/** A lighter link inside a story part, e.g. "Our story". */
export function SmallLink({ link }: { link?: { label: string; url: string } }) {
  const href = safeUrl(link?.url);
  if (!link || !href || !link.label.trim()) return null;
  return (
    <a
      href={href}
      {...externalProps(href)}
      className="mt-2 inline-flex min-h-11 items-center gap-2 font-sans text-[14px] font-semibold text-[var(--jr-mark)] underline decoration-[color:var(--jr-rule-strong)] decoration-1 underline-offset-[5px]"
    >
      {link.label.trim()}
      <ArrowRightIcon className="h-3.5 w-3.5" />
    </a>
  );
}

/* ----------------------------------------------------------- certificate */

/**
 * The "Genuine product" check, printed on the paper: a small certificate with a rubber stamp when the
 * visitor tapped this product's own sticker, an amber warning when the sticker belongs to something
 * else, and a one-line note otherwise. Same words as the shared GenuineCard.
 */
export function Certificate({ check, brand, noun }: { check: GenuineCheck; brand: string; noun: string }) {
  if (check.status === "none") {
    return (
      <p className="mx-5 mt-8 flex items-center gap-3 border-y border-[color:var(--jr-rule)] py-3.5 font-sans text-[13px] leading-snug text-[var(--jr-body)] sm:mx-8">
        <ShieldIcon className="h-5 w-5 shrink-0 text-[var(--jr-mark)]" />
        <span>
          <span className="font-semibold text-[var(--jr-ink)]">Official {brand} page.</span> To check that your {noun} is genuine, tap the
          sticker on it.
        </span>
      </p>
    );
  }

  if (check.status === "unmatched") {
    return (
      <section aria-label="Genuine product check" className="mx-5 mt-8 border border-amber-400 bg-amber-50 p-1 text-amber-950 sm:mx-8">
        <div className="flex gap-4 border border-amber-300 px-4 py-4">
          <ShieldIcon className="mt-0.5 h-7 w-7 shrink-0 text-amber-700" />
          <div>
            <h2 className={`${TITLE} text-[1.25rem] leading-snug`}>We couldn&apos;t confirm this {noun}</h2>
            <p className="mt-1 font-sans text-[14px] leading-snug">
              The sticker you tapped isn&apos;t registered to this {noun}. If you bought it new, check with the seller or contact {brand}.
            </p>
          </div>
        </div>
      </section>
    );
  }

  const facts = [
    { label: "Sticker no.", value: check.sample ? "Shown on tap" : check.tagCode },
    { label: "First checked", value: check.firstScanAt ? shortDate(check.firstScanAt) : "Today" },
    { label: "History", value: scanSummary(check.scans) },
  ];
  return (
    <section
      aria-label="Genuine product certificate"
      className="reveal mx-5 mt-9 bg-[repeating-linear-gradient(135deg,color-mix(in_oklab,var(--jr-mark)_30%,transparent)_0_1px,transparent_1px_5px)] p-[7px] ring-1 ring-[color:var(--jr-mark)] ring-inset sm:mx-8"
    >
      <div className="relative bg-[var(--jr-card)] px-5 pt-5 pb-4 ring-1 ring-[color:var(--jr-rule-strong)]">
        <div className="flex items-center gap-4">
          <Stamp brand={brand} className="h-[5.25rem] w-[5.25rem] shrink-0 -rotate-[8deg] text-[var(--jr-mark)]" />
          <div className="min-w-0">
            <p className={KICKER}>Certificate of authenticity</p>
            <h2 className={`${TITLE} mt-1 text-[1.4rem] leading-[1.1] text-[var(--jr-ink)]`}>Genuine {brand} product</h2>
          </div>
        </div>
        <p className={`${SERIF} mt-4 text-[15.5px] leading-snug text-[var(--jr-body)]`}>
          You just tapped the sticker on this {noun}, and {SITE.logoName} confirmed it is registered to {brand}.
        </p>
        <dl className="mt-4 grid grid-cols-3 divide-x divide-[color:var(--jr-rule)] border-y border-[color:var(--jr-ink)] text-center">
          {facts.map((f) => (
            <div key={f.label} className="px-1.5 py-2.5">
              <dt className={`${LABEL} text-[9.5px]`}>{f.label}</dt>
              <dd className={`${SERIF} mt-1 text-[14px] leading-tight text-[var(--jr-ink)]`}>{f.value}</dd>
            </div>
          ))}
        </dl>
        <p className={`${CAPTION} mt-3 text-[13px]`}>
          Stickers can be copied, so check the history: if you bought this new but the sticker has been checked many times, ask the
          seller or contact {brand}.
        </p>
      </div>
    </section>
  );
}

/** A round rubber stamp: "Genuine · {brand} ·" around the rim and a check mark in the middle. */
function Stamp({ brand, className = "" }: { brand: string; className?: string }) {
  const name = brand.trim().toUpperCase();
  const ring = name.length <= 22 ? `GENUINE · ${name} · VERIFIED · ` : "GENUINE PRODUCT · VERIFIED · ";
  const fontSize = ring.length > 36 ? 7.2 : 8.4;
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label="Verified seal">
      <defs>
        <path id="jr-stamp-ring" d="M50 50 m-38 0 a38 38 0 1 1 76 0 a38 38 0 1 1 -76 0" />
      </defs>
      <circle cx="50" cy="50" r="47" fill="none" stroke="currentColor" strokeWidth="2" />
      <circle cx="50" cy="50" r="44" fill="none" stroke="currentColor" strokeWidth="0.6" />
      <circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" strokeWidth="0.8" />
      <text fill="currentColor" fontFamily="ui-sans-serif, system-ui, sans-serif" fontSize={fontSize} fontWeight="700" letterSpacing="0.6">
        <textPath href="#jr-stamp-ring" textLength="236" lengthAdjust="spacing">
          {ring}
        </textPath>
      </text>
      <path d="M38 51l8 8 16-17" fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
