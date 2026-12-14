/* eslint-disable @next/next/no-img-element -- brand images live on arbitrary hosts; plain <img> keeps pages light. */
import type { ReactNode } from "react";
import {
  ArrowRightIcon,
  AwardIcon,
  BedIcon,
  CalendarIcon,
  ClockIcon,
  CompassIcon,
  ForkIcon,
  PhoneIcon,
  PinIcon,
  ShieldIcon,
} from "@/components/icons";
import { FAMILY_ID } from "@/lib/ai/winery";
import type { LandingImage, Section } from "@/lib/landing";
import { SITE } from "@/lib/site";
import { buttonHref, eventDateParts, mapEmbedUrl, mapsUrl, paragraphs, safeUrl, scanSummary, shortDate, type GenuineCheck } from "../helpers";
import { MapCard } from "../map-card";
import { GALLERY_ID, STORY_ID, VISIT_ID, WINE_ID, type JumpLink, type PageModel, type Photo } from "../page-model";
import { externalProps, heading, LEVEL_WORDS, PhotoSuggestion, Seal, SectionBody, VideoList } from "../parts";

// The building blocks of the Cellar style (./cellar.tsx): a dark, candle-lit page for red wines and
// premium bottles. Everything sits on the near-black page, separated by fine gold rules; no white cards.
// The shared parts (../parts) are drawn in their light-on-dark version by re-scoping the colour variables
// on the page (see CELLAR_SCOPE in ./cellar.tsx); the sections a wine page leans on most have their own
// renderers here.

/** Fraunces, whatever heading font the brand picked: the style's italics, captions and spec values. */
export const serif = "font-[family-name:var(--font-fraunces)]";
/** Small, widely tracked capitals for eyebrows and labels. */
export const caps = "text-[10.5px] font-semibold uppercase tracking-[0.26em]";

/** A thin rule with a tiny diamond: the only thing between two sections. */
export function Ornament({ className = "py-12" }: { className?: string }) {
  return (
    <div aria-hidden="true" className={`flex items-center justify-center gap-3 ${className}`}>
      <span className="h-px w-20 bg-[linear-gradient(to_left,var(--cl-line),transparent)]" />
      <span className="relative h-[7px] w-[7px] rotate-45 border border-[var(--cl-gold)]">
        <span className="absolute inset-[1.5px] bg-[var(--cl-gold)] opacity-70" />
      </span>
      <span className="h-px w-20 bg-[linear-gradient(to_right,var(--cl-line),transparent)]" />
    </div>
  );
}

/** A short gold rule with fading ends, used either side of small-caps labels. */
export function Rule({ side }: { side: "left" | "right" }) {
  return (
    <span
      aria-hidden="true"
      className={`h-px w-8 shrink-0 ${
        side === "left" ? "bg-[linear-gradient(to_left,var(--cl-line),transparent)]" : "bg-[linear-gradient(to_right,var(--cl-line),transparent)]"
      }`}
    />
  );
}

/** "Picture from your website": the brand sees where a copied picture came from. Preview only. */
export function SourceTag({ className = "top-3 left-3" }: { className?: string }) {
  return (
    <span className={`absolute z-20 rounded-full bg-amber-300 px-2.5 py-1 text-[11px] leading-tight font-semibold text-amber-950 shadow-sm ${className}`}>
      Picture from your website · only you see this
    </span>
  );
}

export function toPhotos(images: LandingImage[] | undefined): Photo[] {
  return (images ?? []).flatMap((img) => {
    const src = safeUrl(img.url);
    return src ? [{ src, alt: img.alt ?? "", ...(img.source ? { source: img.source } : {}) }] : [];
  });
}

/**
 * A photo across the full width of the page, fading into the dark at the bottom, with its caption (the
 * alt text) set over it in small italics. The caption is hidden from screen readers, which read the alt.
 */
export function Cinematic({
  photo,
  preview,
  aspect = "aspect-[4/5]",
}: {
  photo: Photo;
  preview: boolean;
  aspect?: "aspect-[4/5]" | "aspect-[1/1]" | "aspect-[4/3]" | "aspect-[3/2]";
}) {
  return (
    <figure className="relative overflow-hidden bg-[var(--cl-raise)]">
      <img src={photo.src} alt={photo.alt} loading="lazy" decoding="async" className={`block w-full object-cover ${aspect}`} />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,var(--cl-bg)_0%,color-mix(in_oklab,var(--cl-bg)_55%,transparent)_18%,transparent_48%),linear-gradient(to_bottom,color-mix(in_oklab,var(--cl-bg)_80%,transparent),transparent_24%)]"
      />
      {photo.alt.trim() && (
        <figcaption aria-hidden="true" className={`${serif} absolute right-6 bottom-4 left-6 text-right text-[13.5px] leading-snug text-[var(--cl-ivory)]/80 italic`}>
          {photo.alt}
        </figcaption>
      )}
      {preview && photo.source && <SourceTag />}
    </figure>
  );
}

/** A row of tall photos to swipe through, the next one peeking in from the right. Never moves by itself. */
export function SwipeRow({ photos, preview, label = "Photos" }: { photos: Photo[]; preview: boolean; label?: string }) {
  if (photos.length === 0) return null;
  if (photos.length === 1) return <Cinematic photo={photos[0]} preview={preview} aspect="aspect-[4/3]" />;
  return (
    <div>
      <div
        role="region"
        aria-label={label}
        tabIndex={0}
        className="flex snap-x snap-mandatory scroll-px-6 gap-3 overflow-x-auto px-6 pb-1 [scrollbar-width:none] focus-visible:outline-offset-[-2px] [&::-webkit-scrollbar]:hidden"
      >
        {photos.map((photo, i) => (
          <figure key={`${photo.src}-${i}`} className="relative w-[78%] shrink-0 snap-start overflow-hidden rounded-[3px] bg-[var(--cl-raise)] ring-1 ring-[var(--cl-hair)]">
            <img src={photo.src} alt={photo.alt} loading="lazy" decoding="async" className="block aspect-[3/4] w-full object-cover" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgb(0_0_0/0.72)_0%,rgb(0_0_0/0.25)_26%,transparent_50%)]"
            />
            {photo.alt.trim() && (
              <figcaption aria-hidden="true" className={`${serif} absolute right-4 bottom-3.5 left-4 text-[13.5px] leading-snug text-[var(--cl-ivory)]/90 italic`}>
                {photo.alt}
              </figcaption>
            )}
            {preview && photo.source && <SourceTag />}
          </figure>
        ))}
        <span aria-hidden="true" className="w-3 shrink-0" />
      </div>
      <p aria-hidden="true" className={`${caps} mt-4 flex items-center justify-center gap-3 text-[var(--cl-dim)]`}>
        <Rule side="left" />
        {photos.length} photographs · swipe
        <Rule side="right" />
      </p>
    </div>
  );
}

/** A section's own photos: one across the full width, or a row to swipe through. */
export function SectionPhotos({ photos, preview, className = "mt-8" }: { photos: Photo[]; preview: boolean; className?: string }) {
  if (photos.length === 0) return null;
  return (
    <div className={className}>
      {photos.length === 1 ? <Cinematic photo={photos[0]} preview={preview} aspect="aspect-[4/3]" /> : <SwipeRow photos={photos} preview={preview} />}
    </div>
  );
}

/** A section's "see more" link: an outlined button with a gold hairline. */
export function CellarLink({ link, className = "mx-6 mt-8" }: { link?: { label: string; url: string }; className?: string }) {
  const href = safeUrl(link?.url);
  if (!link || !href || !link.label.trim()) return null;
  return (
    <div className={className}>
      <a
        href={href}
        {...externalProps(href)}
        className="flex min-h-[3.25rem] w-full items-center justify-center gap-2.5 rounded-[3px] border border-[var(--cl-line)] px-5 py-3 text-center text-[15px] font-medium tracking-[0.01em] text-[var(--cl-ivory)] transition hover:border-[var(--cl-gold)] active:scale-[0.99]"
      >
        {link.label}
        <ArrowRightIcon className="h-4 w-4 shrink-0 text-[var(--cl-gold)]" />
      </a>
    </div>
  );
}

/** A story chapter's link to the brand's own page, e.g. "Our story": quieter than a section's button. */
function ChapterLink({ link }: { link?: { label: string; url: string } }) {
  const href = safeUrl(link?.url);
  if (!link || !href || !link.label.trim()) return null;
  return (
    <a
      href={href}
      {...externalProps(href)}
      className="group inline-flex min-h-11 items-center gap-2 text-[15px] font-medium text-[var(--cl-gold)]"
    >
      <span className="border-b border-[var(--cl-line)] pb-0.5 transition group-hover:border-[var(--cl-gold)]">{link.label}</span>
      <ArrowRightIcon className="h-4 w-4" />
    </a>
  );
}

/** A small-caps eyebrow over each section's heading, in the style's own words. */
function eyebrowFor(section: Section, brand: string): string {
  if (section.id === WINE_ID) return "In the glass";
  if (section.id === STORY_ID) return "The winery";
  if (section.id === GALLERY_ID) return "Photographs";
  if (section.id === VISIT_ID) return brand;
  if (section.id === FAMILY_ID) return "From the same cellar";
  if (section.type === "products" && section.display === "buttons") return "On our website";
  const byType: Record<Section["type"], string> = {
    facts: "At a glance",
    story: "The story",
    tasting: "Tasting notes",
    products: "From the cellar",
    offers: "Offers",
    memberships: "Membership",
    events: "Coming up",
    maker: "The makers",
    visit: "Visit",
    topic: "",
    about: "The story",
    buy: "Where to buy",
    tab: "",
  };
  return byType[section.type];
}

function SectionHead({ section, brand, className = "" }: { section: Section; brand: string; className?: string }) {
  const eyebrow = eyebrowFor(section, brand);
  const showEyebrow = eyebrow && !section.title.toLowerCase().includes(eyebrow.toLowerCase());
  return (
    <header className={`px-6 text-center ${className}`}>
      {showEyebrow && <p className={`${caps} text-[var(--cl-gold)]`}>{eyebrow}</p>}
      <h2
        id={`s-${section.id}-title`}
        className={`${heading} mt-3 text-[2rem] leading-[1.1] tracking-[-0.01em] break-words text-[var(--cl-ivory)] [font-variation-settings:'opsz'_96]`}
      >
        {section.title}
      </h2>
    </header>
  );
}

/**
 * One section of the page. Its id is the jump links' target; in the preview, AI sections waiting for the
 * brand's review get the amber badge and an amber outline.
 */
function Frame({ section, preview, children }: { section: Section; preview: boolean; children: ReactNode }) {
  const needsReview = preview && section.aiGenerated && !section.reviewed;
  return (
    <section
      id={`s-${section.id}`}
      aria-labelledby={`s-${section.id}-title`}
      className={`reveal relative scroll-mt-12 ${needsReview ? "rounded-md pt-4 pb-6 outline-2 -outline-offset-2 outline-amber-400" : ""}`}
    >
      {needsReview && (
        <p className="mb-5 text-center">
          <span className="inline-block rounded-full bg-amber-300 px-2.5 py-0.5 text-xs font-semibold text-amber-950">AI draft: needs review</span>
        </p>
      )}
      {children}
    </section>
  );
}

function Lede({ text, className = "mx-8 mt-5" }: { text: string; className?: string }) {
  if (!text.trim()) return null;
  return <p className={`${serif} text-center text-[1.2rem] leading-snug text-[var(--cl-text)] italic ${className}`}>{text}</p>;
}

function Body({ text, dropCap = false, className = "mx-6 mt-6" }: { text: string; dropCap?: boolean; className?: string }) {
  const list = paragraphs(text);
  if (list.length === 0) return null;
  return (
    <div className={`space-y-4 text-[16.5px] leading-[1.7] text-[var(--cl-text)] ${className}`}>
      {list.map((p, i) => (
        <p
          key={i}
          className={
            dropCap && i === 0 && p.length > 140
              ? "first-letter:float-left first-letter:mt-[0.3rem] first-letter:mr-2.5 first-letter:font-[family-name:var(--font-fraunces)] first-letter:text-[3.6rem] first-letter:leading-[0.72] first-letter:text-[var(--cl-gold)]"
              : ""
          }
        >
          {p}
        </p>
      ))}
    </div>
  );
}

/** Label and value rows with thin dividers: small-caps labels, serif values. */
export function SpecList({ rows, className = "" }: { rows: Array<{ label: string; value: ReactNode; italic?: boolean }>; className?: string }) {
  if (rows.length === 0) return null;
  return (
    <dl className={`border-t border-[var(--cl-line)] text-left ${className}`}>
      {rows.map((row, i) => (
        <div key={i} className="grid grid-cols-[6.75rem_1fr] items-baseline gap-4 border-b border-[var(--cl-hair)] py-3">
          <dt className="text-[10px] leading-tight font-semibold tracking-[0.2em] text-[var(--cl-dim)] uppercase">{row.label}</dt>
          <dd className={`${serif} text-[16px] leading-snug text-[var(--cl-ivory)] ${row.italic ? "italic" : ""}`}>{row.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Flavours set as one italic line, separated by small gold dots. */
function FlavourLine({ items, label }: { items: string[]; label: string }) {
  if (items.length === 0) return null;
  return (
    <div className="mx-6 mt-8 text-center">
      <p className={`${caps} text-[var(--cl-dim)]`}>{label}</p>
      {/* A dot after each flavour, not before, so no line starts with one. */}
      <ul className={`${serif} mt-3 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[1.15rem] leading-snug text-[var(--cl-ivory)] italic`}>
        {items.map((f, i) => (
          <li key={i} className="flex items-center gap-3 whitespace-nowrap">
            {f}
            {i < items.length - 1 && <span aria-hidden="true" className="h-1 w-1 rounded-full bg-[var(--cl-gold)] opacity-80" />}
          </li>
        ))}
      </ul>
    </div>
  );
}

const HONOUR = /award|medal|rating|points|score|accolade/i;

/** Awards and ratings, each on its own line with a small gold medal. */
function Honours({ rows }: { rows: Array<{ label: string; value: string }> }) {
  if (rows.length === 0) return null;
  return (
    <ul className="mx-6 mt-8 space-y-3">
      {rows.map((row, i) => (
        <li key={i} className="flex items-start gap-3.5 border-y border-[var(--cl-hair)] py-4">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--cl-line)] text-[var(--cl-gold)]">
            <AwardIcon className="h-5 w-5" />
          </span>
          <span className="min-w-0 pt-0.5">
            <span className="block text-[10px] font-semibold tracking-[0.2em] text-[var(--cl-dim)] uppercase">{row.label}</span>
            <span className={`${serif} mt-1 block text-[1.05rem] leading-snug text-[var(--cl-ivory)]`}>{row.value}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

/** The rest of a section: its photos, videos and "see more" link. */
function SectionExtras({ section, preview, photos = true }: { section: Section; preview: boolean; photos?: boolean }) {
  return (
    <>
      {photos && <SectionPhotos photos={toPhotos(section.images)} preview={preview} />}
      <VideoList videos={section.videos ?? []} className="mx-6 mt-8" />
      {"link" in section && <CellarLink link={section.link} />}
    </>
  );
}

/* ----------------------------------------------------------------------------------------------- */
/* Section renderers                                                                                */
/* ----------------------------------------------------------------------------------------------- */

/** "The wine" and any other topic box: the short answer, the description, flavours, awards and facts. */
function TopicSectionView({ section, m }: { section: Extract<Section, { type: "topic" }>; m: PageModel }) {
  const isWine = section.id === WINE_ID;
  // The first screen already shows the wine's essentials; here come the rest of its rows.
  const onTop = new Set(isWine ? m.keyFacts.map((f) => f.label) : []);
  const rows = section.items.filter((i) => i.value.trim() && !onTop.has(i.label));
  const honours = rows.filter((r) => HONOUR.test(r.label));
  const others = rows.filter((r) => !HONOUR.test(r.label));
  const answerOnTop = isWine && m.wineLine === section.answer.trim();
  return (
    <>
      <SectionHead section={section} brand={m.brand} />
      {!answerOnTop && <Lede text={section.answer} />}
      <Body text={section.body} dropCap />
      <FlavourLine items={section.chips} label={isWine ? "On the nose and palate" : "Highlights"} />
      <Honours rows={honours} />
      <SpecList rows={others.map((r) => ({ label: r.label, value: r.value }))} className="mx-6 mt-8" />
      <SectionExtras section={section} preview={m.preview} />
    </>
  );
}

/** The winery's story in chapters: each a full-width photo, then its heading and a few lines. */
function AboutSectionView({ section, m }: { section: Extract<Section, { type: "about" }>; m: PageModel }) {
  const { preview } = m;
  return (
    <>
      <SectionHead section={section} brand={m.brand} />
      <Lede text={section.body} />
      <div className="mt-10 space-y-16">
        {section.parts.map((part) => {
          const [first, ...more] = toPhotos(part.images);
          const hint = preview && !first && part.photoHint?.trim();
          return (
            <article key={part.id} aria-labelledby={`part-${section.id}-${part.id}`}>
              {first && <Cinematic photo={first} preview={preview} aspect="aspect-[1/1]" />}
              {hint && (
                // A light backing, so the suggestion box (light and partly see-through) reads as on a light page.
                <div className="mx-6 mb-6 rounded-2xl bg-amber-50">
                  <PhotoSuggestion hint={hint} />
                </div>
              )}
              <div className={`px-6 ${first ? "mt-1" : ""}`}>
                <span aria-hidden="true" className="block h-px w-10 bg-[var(--cl-gold)]" />
                {part.title.trim() && (
                  <h3
                    id={`part-${section.id}-${part.id}`}
                    className={`${heading} mt-4 text-[1.6rem] leading-tight tracking-[-0.005em] text-[var(--cl-ivory)]`}
                  >
                    {part.title}
                  </h3>
                )}
              </div>
              <Body text={part.body} className="mx-6 mt-3" />
              {more.length > 0 && (
                <div className="mt-6">
                  <SwipeRow photos={more} preview={preview} label={`More photos: ${part.title}`} />
                </div>
              )}
              <VideoList videos={part.videos} className="mx-6 mt-6" />
              {safeUrl(part.link?.url) && part.link?.label.trim() && (
                <div className="mx-6 mt-4">
                  <ChapterLink link={part.link} />
                </div>
              )}
            </article>
          );
        })}
      </div>
      <SectionExtras section={section} preview={preview} />
    </>
  );
}

/** A story: its text with a gold drop cap, or (display "gallery") a row of tall photos to swipe. */
function StorySectionView({ section, m }: { section: Extract<Section, { type: "story" }>; m: PageModel }) {
  const photos = toPhotos(section.images);
  if (section.display === "gallery") {
    return (
      <>
        <SectionHead section={section} brand={m.brand} />
        {section.body.trim() && <Body text={section.body} className="mx-8 mt-4 text-center" />}
        <div className="mt-8">
          <SwipeRow photos={photos} preview={m.preview} label={section.title} />
        </div>
        <SectionExtras section={section} preview={m.preview} photos={false} />
      </>
    );
  }
  return (
    <>
      <SectionHead section={section} brand={m.brand} />
      <Body text={section.body} dropCap />
      <SectionExtras section={section} preview={m.preview} />
    </>
  );
}

/**
 * A box of links into the brand's own site (wine pages): the winery's photo darkened with the box's
 * title over it, then the links. The family of wines is a list of names with gold hairlines; other boxes
 * (the "Jump to ... links") are two across.
 */
function LinkBoxView({ section, m }: { section: Extract<Section, { type: "products" }>; m: PageModel }) {
  const [cover, ...more] = toPhotos(section.images);
  const links = section.items.flatMap((item) => {
    const href = safeUrl(item.url);
    return href && item.name.trim() ? [{ label: item.name.trim(), href }] : [];
  });
  const list = section.id === FAMILY_ID;
  const eyebrow = eyebrowFor(section, m.brand);
  return (
    <>
      {cover ? (
        <div className="relative">
          <img src={cover.src} alt={cover.alt} loading="lazy" decoding="async" className="block aspect-[4/3] w-full object-cover" />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[linear-gradient(to_top,var(--cl-bg)_2%,color-mix(in_oklab,var(--cl-bg)_70%,transparent)_40%,color-mix(in_oklab,var(--cl-bg)_40%,transparent)_75%,color-mix(in_oklab,var(--cl-bg)_85%,transparent))]"
          />
          <header className="absolute inset-x-0 bottom-6 px-6 text-center">
            {eyebrow && <p className={`${caps} text-[var(--cl-gold)]`}>{eyebrow}</p>}
            <h2
              id={`s-${section.id}-title`}
              className={`${heading} mt-3 text-[2.1rem] leading-[1.08] tracking-[-0.01em] break-words text-[var(--cl-ivory)] [text-shadow:0_2px_18px_rgb(0_0_0/0.6)]`}
            >
              {section.title}
            </h2>
          </header>
          {m.preview && cover.source && <SourceTag />}
        </div>
      ) : (
        <SectionHead section={section} brand={m.brand} />
      )}
      {list ? (
        <ul className="mx-6 mt-6 border-t border-[var(--cl-line)]">
          {links.map((l, i) => (
            <li key={i} className="border-b border-[var(--cl-hair)]">
              <a href={l.href} {...externalProps(l.href)} className="group flex min-h-[3.5rem] items-center justify-between gap-4 py-3">
                <span className={`${serif} text-[1.2rem] leading-snug text-[var(--cl-ivory)]`}>{l.label}</span>
                <ArrowRightIcon className="h-4 w-4 shrink-0 text-[var(--cl-gold)] transition group-hover:translate-x-0.5" />
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <ul className="mx-6 mt-6 grid grid-cols-2 gap-x-5 border-t border-[var(--cl-line)]">
          {links.map((l, i) => (
            <li key={i} className="border-b border-[var(--cl-hair)]">
              <a
                href={l.href}
                {...externalProps(l.href)}
                className="group flex h-full min-h-[3.25rem] items-center justify-between gap-2 py-2.5 text-[15px] leading-snug text-[var(--cl-text)]"
              >
                {l.label}
                <ArrowRightIcon className="h-3.5 w-3.5 shrink-0 text-[var(--cl-gold)] opacity-80 transition group-hover:translate-x-0.5" />
              </a>
            </li>
          ))}
        </ul>
      )}
      {more.length > 0 && <SectionPhotos photos={more} preview={m.preview} />}
      <VideoList videos={section.videos ?? []} className="mx-6 mt-8" />
      <CellarLink link={section.link} />
    </>
  );
}

/** One tab of the winery's own site: its photo, a few lines and a button to the tab. */
function TabSectionView({ section, m }: { section: Extract<Section, { type: "tab" }>; m: PageModel }) {
  const [cover, ...more] = toPhotos(section.images);
  return (
    <>
      {cover && (
        <div className="mb-6">
          <Cinematic photo={cover} preview={m.preview} aspect="aspect-[4/3]" />
        </div>
      )}
      <SectionHead section={section} brand={m.brand} />
      <Body text={section.body} />
      {more.length > 0 && <SectionPhotos photos={more} preview={m.preview} />}
      <VideoList videos={section.videos ?? []} className="mx-6 mt-8" />
      <CellarLink link={section.link} />
    </>
  );
}

/** Address, map, hours and the things to book: calm, with the map that loads only when tapped. */
function VisitSectionView({ section, m }: { section: Extract<Section, { type: "visit" }>; m: PageModel }) {
  const phoneHref = section.phone ? buttonHref({ kind: "phone", url: section.phone }) : null;
  const groups = (
    [
      ["stay", "Stay nearby", BedIcon],
      ["eat", "Eat nearby", ForkIcon],
      ["do", "More to see", CompassIcon],
    ] as const
  )
    .map(([kind, label, Icon]) => ({ label, Icon, items: section.nearby.filter((n) => n.kind === kind) }))
    .filter((g) => g.items.length > 0);
  const links = section.links.flatMap((l) => {
    const href = safeUrl(l.url);
    return href && l.label.trim() ? [{ label: l.label, href }] : [];
  });
  return (
    <>
      <SectionHead section={section} brand={m.brand} />
      {section.body && <Body text={section.body} className="mx-6 mt-5 text-center" />}
      <SectionPhotos photos={toPhotos(section.images)} preview={m.preview} />
      <div className="mx-6 mt-8">
        {section.address && section.map && (
          // The map drawing, dimmed for the dark page (its roads are drawn in white).
          <div className="[&>div>svg]:opacity-40">
            <MapCard address={section.address} embedUrl={mapEmbedUrl(section.address)} directionsUrl={mapsUrl(section.address)} />
          </div>
        )}
        <ul className={`border-t border-[var(--cl-line)] ${section.address && section.map ? "mt-6" : ""}`}>
          {section.address && (
            <li className="border-b border-[var(--cl-hair)]">
              <a href={mapsUrl(section.address)} target="_blank" rel="noopener noreferrer" className="group flex items-start gap-4 py-4">
                <PinIcon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--cl-gold)]" />
                <span className="min-w-0 flex-1">
                  <span className={`${serif} block text-[1.08rem] leading-snug text-[var(--cl-ivory)]`}>{section.address}</span>
                  <span className="mt-1 inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--cl-gold)]">
                    Get directions <ArrowRightIcon className="h-3.5 w-3.5 transition group-hover:translate-x-0.5" />
                  </span>
                </span>
              </a>
            </li>
          )}
          {section.hours && (
            <li className="flex items-start gap-4 border-b border-[var(--cl-hair)] py-4">
              <ClockIcon className="mt-0.5 h-5 w-5 shrink-0 text-[var(--cl-gold)]" />
              <span className="text-[15.5px] leading-snug text-[var(--cl-text)]">{section.hours}</span>
            </li>
          )}
          {phoneHref && (
            <li className="border-b border-[var(--cl-hair)]">
              <a href={phoneHref} className="flex min-h-12 items-center gap-4 py-3 text-[15.5px] font-medium text-[var(--cl-ivory)]">
                <PhoneIcon className="h-5 w-5 shrink-0 text-[var(--cl-gold)]" />
                {section.phone}
              </a>
            </li>
          )}
        </ul>

        {section.experiences.length > 0 && (
          <div className="mt-10">
            <p className={`${caps} text-center text-[var(--cl-gold)]`}>Tastings &amp; tours</p>
            <ul className="mt-4 border-t border-[var(--cl-line)]">
              {section.experiences.map((exp, i) => {
                const href = safeUrl(exp.url);
                return (
                  <li key={i} className="border-b border-[var(--cl-hair)] py-4">
                    <div className="flex items-baseline justify-between gap-4">
                      <p className={`${serif} text-[1.15rem] leading-snug text-[var(--cl-ivory)]`}>{exp.title}</p>
                      {exp.price && <p className={`${serif} shrink-0 text-[1rem] text-[var(--cl-gold)] tabular-nums`}>{exp.price}</p>}
                    </div>
                    {exp.body && <p className="mt-1 text-[14.5px] leading-snug text-[var(--cl-dim)]">{exp.body}</p>}
                    {href && (
                      <a
                        href={href}
                        {...externalProps(href)}
                        className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-[var(--cl-gold)]"
                      >
                        Book now <ArrowRightIcon className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {groups.map(({ label, Icon, items }) => (
          <div key={label} className="mt-10">
            <p className={`${caps} text-center text-[var(--cl-gold)]`}>{label}</p>
            <ul className="mt-4 border-t border-[var(--cl-line)]">
              {items.map((place, i) => {
                const href = safeUrl(place.url);
                const row = (
                  <>
                    <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[var(--cl-gold)]" />
                    <span className="min-w-0 flex-1 leading-snug">
                      <span className="block text-[15.5px] text-[var(--cl-ivory)]">{place.name}</span>
                      {place.note && <span className="block text-[13.5px] text-[var(--cl-dim)]">{place.note}</span>}
                    </span>
                    {href && <ArrowRightIcon className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--cl-gold)]" />}
                  </>
                );
                return (
                  <li key={i} className="border-b border-[var(--cl-hair)]">
                    {href ? (
                      <a href={href} {...externalProps(href)} className="flex min-h-12 items-start gap-4 py-3">
                        {row}
                      </a>
                    ) : (
                      <div className="flex items-start gap-4 py-3">{row}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      {links.length > 0 && (
        <div className="mx-6 mt-8 space-y-3">
          {links.map((l, i) => (
            <CellarLink key={i} link={{ label: l.label, url: l.href }} className="" />
          ))}
        </div>
      )}
      <VideoList videos={section.videos ?? []} className="mx-6 mt-8" />
    </>
  );
}

/** Tasting notes: flavours, how it feels on fine five-step scales, the blend and the vintage. */
function TastingSectionView({ section, m }: { section: Extract<Section, { type: "tasting" }>; m: PageModel }) {
  const total = section.blend.reduce((sum, b) => sum + b.percent, 0) || 1;
  const shades = [
    "var(--cl-gold)",
    "color-mix(in oklab, var(--cl-gold) 55%, var(--cl-bg))",
    "color-mix(in oklab, var(--cl-ivory) 70%, var(--cl-bg))",
    "color-mix(in oklab, var(--cl-gold) 30%, var(--cl-bg))",
    "color-mix(in oklab, var(--cl-ivory) 40%, var(--cl-bg))",
  ];
  return (
    <>
      <SectionHead section={section} brand={m.brand} />
      <Body text={section.body} dropCap />
      <FlavourLine items={section.flavors} label="Flavours and aromas" />

      {section.structure.length > 0 && (
        <div className="mx-6 mt-10">
          <p className={`${caps} text-center text-[var(--cl-dim)]`}>How it feels</p>
          <ul className="mt-4 space-y-4">
            {section.structure.map((s, i) => {
              const level = Math.round(s.level);
              return (
                <li key={i} className="grid grid-cols-[5.5rem_1fr_6.5rem] items-center gap-3">
                  <span className={`${serif} text-[16px] text-[var(--cl-ivory)]`}>{s.label}</span>
                  <span className="flex items-center gap-1" role="img" aria-label={`${s.label}: ${level} out of 5`}>
                    {[1, 2, 3, 4, 5].map((n) => (
                      <span key={n} className={`h-[3px] flex-1 ${n <= level ? "bg-[var(--cl-gold)]" : "bg-[var(--cl-hair)]"}`} />
                    ))}
                  </span>
                  <span className="text-right text-[12.5px] text-[var(--cl-dim)]">{LEVEL_WORDS[level] ?? ""}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {section.blend.length > 0 && (
        <div className="mx-6 mt-10">
          <p className={`${caps} text-center text-[var(--cl-dim)]`}>The blend</p>
          <div className="mt-4 flex h-[5px] overflow-hidden" aria-hidden="true">
            {section.blend.map((b, i) => (
              <span key={i} style={{ width: `${(b.percent / total) * 100}%`, background: shades[i % shades.length] }} className="border-r border-[var(--cl-bg)] last:border-r-0" />
            ))}
          </div>
          <ul className="mt-3 border-t border-[var(--cl-hair)]">
            {section.blend.map((b, i) => (
              <li key={i} className="flex items-center gap-3 border-b border-[var(--cl-hair)] py-2.5 text-[15.5px] text-[var(--cl-text)]">
                <span aria-hidden="true" className="h-2.5 w-2.5 rotate-45" style={{ background: shades[i % shades.length] }} />
                <span className={`${serif} flex-1 text-[var(--cl-ivory)]`}>{b.name}</span>
                <span className="tabular-nums">{b.percent}%</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {section.vintage && (
        <div className="mx-6 mt-10 border border-[var(--cl-line)] p-1.5">
          <div className="border border-[var(--cl-hair)] bg-[image:radial-gradient(100%_80%_at_50%_0%,var(--cl-gold-soft),transparent_70%)] px-5 py-6 text-center">
            <p className={`${caps} text-[var(--cl-dim)]`}>The vintage</p>
            {section.vintage.year && <p className={`${serif} mt-2 text-[2.8rem] leading-none text-[var(--cl-gold)]`}>{section.vintage.year}</p>}
            {section.vintage.body && <Body text={section.vintage.body} className="mt-4 text-left text-[15.5px]" />}
          </div>
        </div>
      )}
      <SectionExtras section={section} preview={m.preview} />
    </>
  );
}

/** Key facts: the highlighted ones as large gold figures, the rest as a spec list. */
function FactsSectionView({ section, m }: { section: Extract<Section, { type: "facts" }>; m: PageModel }) {
  const highlights = section.items.filter((i) => i.highlight);
  const rest = section.items.filter((i) => !i.highlight);
  return (
    <>
      <SectionHead section={section} brand={m.brand} />
      {highlights.length > 0 && (
        <dl className={`mx-6 mt-8 grid divide-x divide-[var(--cl-hair)] border-y border-[var(--cl-line)] ${highlights.length >= 3 ? "grid-cols-3" : highlights.length === 2 ? "grid-cols-2" : "grid-cols-1"}`}>
          {highlights.map((item, i) => (
            <div key={i} className="flex flex-col items-center px-2 py-5 text-center">
              <dt className="order-2 mt-2 text-[10px] font-semibold tracking-[0.2em] text-[var(--cl-dim)] uppercase">{item.label}</dt>
              <dd className={`${serif} order-1 text-[1.7rem] leading-none text-[var(--cl-gold)]`}>{item.value}</dd>
              {item.note && <dd className="order-3 mt-1 text-[11.5px] leading-snug text-[var(--cl-dim)]">{item.note}</dd>}
            </div>
          ))}
        </dl>
      )}
      <SpecList
        rows={rest.map((i) => ({
          label: i.label,
          value: (
            <>
              {i.value}
              {i.note && <span className="mt-0.5 block font-sans text-[13px] text-[var(--cl-dim)]">{i.note}</span>}
            </>
          ),
        }))}
        className="mx-6 mt-8"
      />
      <SectionExtras section={section} preview={m.preview} />
    </>
  );
}

/** Events: a hairline date block, the title and the details. */
function EventsSectionView({ section, m }: { section: Extract<Section, { type: "events" }>; m: PageModel }) {
  return (
    <>
      <SectionHead section={section} brand={m.brand} />
      <ul className="mx-6 mt-8 border-t border-[var(--cl-line)]">
        {section.items.map((item, i) => {
          const date = eventDateParts(item.date);
          const href = safeUrl(item.url);
          return (
            <li key={i} className="flex gap-4 border-b border-[var(--cl-hair)] py-5">
              <div aria-hidden="true" className="flex h-[4.5rem] w-16 shrink-0 flex-col items-center justify-center border border-[var(--cl-line)]">
                <span className="text-[10px] font-semibold tracking-[0.2em] text-[var(--cl-gold)] uppercase">{date?.month ?? "TBA"}</span>
                <span className={`${serif} mt-1 text-[1.75rem] leading-none text-[var(--cl-ivory)]`}>{date?.day ?? "·"}</span>
              </div>
              <div className="min-w-0 flex-1">
                <p className={`${serif} text-[1.15rem] leading-snug text-[var(--cl-ivory)]`}>{item.title}</p>
                <p className="mt-1 flex items-center gap-1.5 text-[13.5px] text-[var(--cl-dim)]">
                  <CalendarIcon className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    {date?.label ?? item.date}
                    {item.price && <> · {item.price}</>}
                  </span>
                </p>
                {item.description && <p className="mt-1.5 text-[14.5px] leading-snug text-[var(--cl-text)]">{item.description}</p>}
                {href && (
                  <a href={href} {...externalProps(href)} className="mt-1 inline-flex min-h-11 items-center gap-1.5 text-[14px] font-medium text-[var(--cl-gold)]">
                    Details <ArrowRightIcon className="h-3.5 w-3.5" />
                  </a>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <SectionExtras section={section} preview={m.preview} />
    </>
  );
}

/** Everything else (products, offers, memberships, makers, where to buy): the shared body, drawn light on dark. */
function GenericSectionView({ section, m }: { section: Section; m: PageModel }) {
  return (
    <>
      <SectionHead section={section} brand={m.brand} />
      <div className="mt-8 px-6">
        <SectionBody section={section} preview={m.preview} />
      </div>
      <SectionExtras section={section} preview={m.preview} />
    </>
  );
}

export function CellarSection({ section, m }: { section: Section; m: PageModel }) {
  let body: ReactNode;
  switch (section.type) {
    case "topic":
      body = <TopicSectionView section={section} m={m} />;
      break;
    case "about":
      body = <AboutSectionView section={section} m={m} />;
      break;
    case "story":
      body = <StorySectionView section={section} m={m} />;
      break;
    case "tab":
      body = <TabSectionView section={section} m={m} />;
      break;
    case "visit":
      body = <VisitSectionView section={section} m={m} />;
      break;
    case "tasting":
      body = <TastingSectionView section={section} m={m} />;
      break;
    case "facts":
      body = <FactsSectionView section={section} m={m} />;
      break;
    case "events":
      body = <EventsSectionView section={section} m={m} />;
      break;
    case "products":
      body = section.display === "buttons" ? <LinkBoxView section={section} m={m} /> : <GenericSectionView section={section} m={m} />;
      break;
    default:
      body = <GenericSectionView section={section} m={m} />;
  }
  return (
    <Frame section={section} preview={m.preview}>
      {body}
    </Frame>
  );
}

/* ----------------------------------------------------------------------------------------------- */
/* Page furniture                                                                                   */
/* ----------------------------------------------------------------------------------------------- */

/** The "Genuine product" check, in the dark: a certificate with a gold seal and a double gold border. */
export function CellarGenuine({ check, brand, noun }: { check: GenuineCheck; brand: string; noun: string }) {
  if (check.status === "none") {
    return (
      <p className="reveal mx-6 mt-10 flex items-center gap-3.5 border-y border-[var(--cl-hair)] py-4 text-[13.5px] leading-snug text-[var(--cl-dim)]">
        <ShieldIcon className="h-5 w-5 shrink-0 text-[var(--cl-gold)]" />
        <span>
          <span className="font-semibold text-[var(--cl-ivory)]">Official {brand} page.</span> To check that your {noun} is genuine, tap the
          sticker on it.
        </span>
      </p>
    );
  }

  if (check.status === "unmatched") {
    return (
      <section
        aria-label="Genuine product check"
        className="mx-5 mt-10 flex gap-4 rounded-[4px] border border-amber-400/60 bg-amber-950/40 p-5 text-amber-50"
      >
        <ShieldIcon className="mt-0.5 h-7 w-7 shrink-0 text-amber-400" />
        <div>
          <h2 className="font-semibold text-amber-200">We couldn&apos;t confirm this {noun}</h2>
          <p className="mt-1 text-[14px] leading-snug">
            The sticker you tapped isn&apos;t registered to this {noun}. If you bought it new, check with the seller or contact {brand}.
          </p>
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
    <section aria-label="Genuine product certificate" className="reveal mx-5 mt-10 rounded-[4px] border border-[var(--cl-line)] p-1.5">
      <div className="rounded-[2px] border border-[var(--cl-hair)] bg-[var(--cl-raise)] bg-[image:radial-gradient(110%_70%_at_50%_0%,var(--cl-gold-soft),transparent_70%)] px-5 pt-6 pb-5 text-center">
        <Seal className="mx-auto h-16 w-16 drop-shadow-[0_6px_14px_rgb(0_0_0/0.5)]" />
        <p className={`${caps} mt-4 text-[var(--cl-gold)]`}>Certificate of authenticity</p>
        <h2 className={`${heading} mt-2 text-[1.5rem] leading-tight text-[var(--cl-ivory)]`}>Genuine {brand} product</h2>
        <p className="mx-auto mt-3 max-w-sm text-[15px] leading-snug text-[var(--cl-text)]">
          You just tapped the sticker on this {noun}, and {SITE.logoName} confirmed it is registered to {brand}.
        </p>
        <dl className="mt-5 grid grid-cols-3 divide-x divide-[var(--cl-hair)] border-y border-[var(--cl-hair)]">
          {facts.map((f) => (
            <div key={f.label} className="px-1.5 py-3">
              <dt className="text-[9.5px] font-semibold tracking-[0.16em] text-[var(--cl-dim)] uppercase">{f.label}</dt>
              <dd className={`${serif} mt-1 text-[14px] leading-tight text-[var(--cl-ivory)]`}>{f.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-left text-[12.5px] leading-snug text-[var(--cl-dim)]">
          Stickers can be copied, so check the history: if you bought this new but the sticker has been checked many times, ask the
          seller or contact {brand}.
        </p>
      </div>
    </section>
  );
}

/** "On this page": the jump links as a two-column list with gold hairlines, like a wine list. */
export function CellarJumpNav({ links }: { links: JumpLink[] }) {
  return (
    <nav aria-label="On this page" className="mx-6 mt-12">
      <p className={`${caps} flex items-center justify-center gap-3 text-[var(--cl-gold)]`}>
        <Rule side="left" />
        On this page
        <Rule side="right" />
      </p>
      <ul className="mt-4 grid grid-cols-2 gap-x-6">
        {links.map(({ href, label, Icon }) => (
          <li key={href} className="border-b border-[var(--cl-hair)]">
            <a href={href} className="group flex min-h-12 items-center gap-3 py-2.5 text-[var(--cl-ivory)]">
              <span className="text-[var(--cl-gold)]">
                <Icon className="h-4 w-4 shrink-0" />
              </span>
              <span className={`${serif} text-[16px] leading-tight`}>{label}</span>
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
