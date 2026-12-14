/* eslint-disable @next/next/no-img-element -- brand images live on arbitrary hosts; plain <img> keeps pages light. */
import type { CSSProperties, ReactNode } from "react";
import { ArrowRightIcon } from "@/components/icons";
import { safeUrl } from "../helpers";
import type { Photo } from "../page-model";
import { externalProps, VideoList } from "../parts";

// Small building blocks of the Estate style (./estate.tsx): its colours, type, photos and links. Kept
// here so the page and its chapters (./estate-chapters.tsx) share one look.

/**
 * Estate's colours, worked out from the brand's two colours. A warm ivory page with a little of the
 * brand in it, dark warm ink, and the brand colour for headings and small details.
 */
export const ESTATE_VARS = {
  "--es-page": "color-mix(in oklab, var(--lp-primary) 3%, #fcf8ef)",
  "--es-panel": "color-mix(in oklab, var(--lp-primary) 4.5%, #f4ede0)",
  "--es-paper": "color-mix(in oklab, var(--lp-primary) 1.5%, #fffdf8)",
  "--es-ink": "color-mix(in oklab, var(--lp-primary) 10%, #221d18)",
  "--es-muted": "color-mix(in oklab, var(--lp-primary) 8%, #675d53)",
  "--es-line": "color-mix(in oklab, #221d18 14%, transparent)",
} as CSSProperties;

/**
 * `--es-head`: the brand colour darkened just enough to read on ivory, so a pale brand colour (a light
 * sand) still gives readable headings while a dark one stays exactly itself. Browsers that can't work
 * that out get the brand colour mixed with ink instead. Static CSS (no brand values in it); put
 * `className="es-root"` on the element that carries ESTATE_VARS.
 */
export const ESTATE_CSS =
  ".es-root{--es-head:color-mix(in oklab,var(--lp-primary) 55%,#1d1915)}" +
  "@supports (color:oklch(from red min(l,0.42) c h)){.es-root{--es-head:oklch(from var(--lp-primary) min(l,0.42) c h)}}";

/** Fraunces for display type: its large optical size for big headings, a touch of softness. */
export const serif = "font-[family-name:var(--font-fraunces)]";
export const display = `${serif} [font-weight:380] [font-variation-settings:'opsz'_144,'SOFT'_30]`;
export const displayMid = `${serif} [font-weight:420] [font-variation-settings:'opsz'_72,'SOFT'_30]`;
export const eyebrowText = "text-[11px] font-semibold uppercase tracking-[0.28em]";
export const labelText = "text-[10.5px] font-semibold uppercase tracking-[0.2em] text-[var(--es-muted)]";
export const bodyText = "text-[16.5px] leading-[1.7] text-[var(--es-ink)]/85";
export const hairline = "border-[var(--es-line)]";

/** Brand photos with a working address, as Photos. */
export function toPhotos(images: Array<{ url: string; alt?: string; source?: string }> | undefined): Photo[] {
  return (images ?? []).flatMap((img) => {
    const src = safeUrl(img.url);
    return src ? [{ src, alt: img.alt ?? "", ...(img.source ? { source: img.source } : {}) }] : [];
  });
}

/** The editor preview's note on a picture our AI copied from the brand's own website. Never on a live page. */
export function SourceLabel({ className = "top-3 left-3" }: { className?: string }) {
  return (
    <span className={`absolute z-10 rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-semibold text-ink shadow-sm ${className}`}>
      Picture from your website · only you see this
    </span>
  );
}

export function ReviewBadge() {
  return (
    <p className="mb-4 inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">AI draft: needs review</p>
  );
}

/** One photo, cropped to its frame (pass the aspect and corners in className). Lazy-loaded. */
export function EsPhoto({ photo, preview, className = "" }: { photo: Photo; preview: boolean; className?: string }) {
  return (
    <div className={`relative overflow-hidden bg-[var(--es-panel)] ${className}`}>
      <img src={photo.src} alt={photo.alt} loading="lazy" decoding="async" className="h-full w-full object-cover" />
      {preview && photo.source && <SourceLabel />}
    </div>
  );
}

/**
 * A row of photos to swipe through, edge to edge, with a peek of the next one (research: people swipe by
 * instinct; never auto-advance). One photo shows on its own, full width.
 */
export function SwipeRow({
  photos,
  preview,
  captions = false,
  aspect = "aspect-[4/5]",
  className = "",
}: {
  photos: Photo[];
  preview: boolean;
  captions?: boolean;
  aspect?: string;
  className?: string;
}) {
  if (photos.length === 0) return null;
  if (photos.length === 1) {
    const [only] = photos;
    return (
      <figure className={`px-6 ${className}`}>
        <EsPhoto photo={only} preview={preview} className="aspect-[4/3] rounded-[1.1rem]" />
        {captions && only.alt && <figcaption className="mt-3 text-[13.5px] leading-snug text-[var(--es-muted)]">{only.alt}</figcaption>}
      </figure>
    );
  }
  return (
    // Focusable so the row can be scrolled with the keyboard too.
    <ul
      tabIndex={0}
      aria-label={`${photos.length} photos, swipe for more`}
      className={`flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 pb-1 [scrollbar-width:none] focus-visible:outline-offset-[-2px] [&::-webkit-scrollbar]:hidden ${className}`}
    >
      {photos.map((p, i) => (
        <li key={`${p.src}-${i}`} className="w-[78%] shrink-0 snap-start">
          <figure>
            <EsPhoto photo={p} preview={preview} className={`${aspect} rounded-[1.1rem]`} />
            {captions && p.alt && <figcaption className="mt-3 text-[13.5px] leading-snug text-[var(--es-muted)]">{p.alt}</figcaption>}
          </figure>
        </li>
      ))}
      <li aria-hidden="true" className="w-3 shrink-0" />
    </ul>
  );
}

export function Videos({ videos, className = "mt-8" }: { videos: Array<{ url: string; title: string }> | undefined; className?: string }) {
  if (!videos?.length) return null;
  return (
    <div className={`px-6 ${className}`}>
      <VideoList videos={videos} />
    </div>
  );
}

/** A section's "see more" link: a quiet outlined pill in the brand colour. */
export function ChapterLink({ link, className = "mt-8" }: { link?: { label: string; url: string }; className?: string }) {
  const href = safeUrl(link?.url);
  if (!link || !href || !link.label.trim()) return null;
  return (
    <div className={`px-6 ${className}`}>
      <a
        href={href}
        {...externalProps(href)}
        className="group inline-flex min-h-12 items-center gap-2.5 rounded-full border border-[color-mix(in_oklab,var(--es-head)_40%,transparent)] bg-[var(--es-paper)] px-5 text-[15px] font-medium text-[var(--es-head)] transition active:scale-[0.985]"
      >
        {link.label}
        <ArrowRightIcon className="h-4 w-4 transition group-hover:translate-x-0.5 motion-reduce:transition-none" />
      </a>
    </div>
  );
}

/** A lighter text link with an arrow, e.g. a story chapter's "Our story". */
export function TextLink({ link, className = "mt-4" }: { link?: { label: string; url: string }; className?: string }) {
  const href = safeUrl(link?.url);
  if (!link || !href || !link.label.trim()) return null;
  return (
    <a
      href={href}
      {...externalProps(href)}
      className={`group inline-flex min-h-11 items-center gap-2 text-[15px] font-medium text-[var(--es-head)] underline decoration-[color-mix(in_oklab,var(--lp-accent)_70%,transparent)] decoration-1 underline-offset-[6px] ${className}`}
    >
      {link.label}
      <ArrowRightIcon className="h-3.5 w-3.5 transition group-hover:translate-x-0.5 motion-reduce:transition-none" />
    </a>
  );
}

/** The small uppercase label with a thin rule that opens a block, e.g. "Tastings & tours". */
export function SubEyebrow({ children }: { children: ReactNode }) {
  return (
    <p className={`mb-1 flex items-center gap-3 ${eyebrowText} text-[var(--es-muted)]`}>
      {children}
      <span aria-hidden="true" className="h-px flex-1 bg-[var(--es-line)]" />
    </p>
  );
}

/** A tidy two-column list of text links with arrows (website links, "Plan your visit"). */
export function LinkColumns({ links, className = "" }: { links: Array<{ label: string; href: string }>; className?: string }) {
  if (links.length === 0) return null;
  return (
    <ul className={`mx-6 grid grid-cols-2 gap-x-6 ${className}`}>
      {links.map((l, i) => (
        <li key={i} className={`border-b ${hairline} ${i < 2 ? "border-t" : ""} ${links.length === 1 ? "col-span-2" : ""}`}>
          <a
            href={l.href}
            {...externalProps(l.href)}
            className="group flex min-h-[3.25rem] items-center justify-between gap-2 py-3 text-[15px] leading-snug font-medium text-[var(--es-ink)]"
          >
            <span>{l.label}</span>
            <ArrowRightIcon className="h-3.5 w-3.5 shrink-0 text-[var(--es-head)] transition group-hover:translate-x-0.5 motion-reduce:transition-none" />
          </a>
        </li>
      ))}
    </ul>
  );
}
