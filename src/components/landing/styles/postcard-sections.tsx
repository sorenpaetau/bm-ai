/* eslint-disable @next/next/no-img-element -- brand images live on arbitrary hosts; plain <img> keeps pages light. */
import type { ReactNode } from "react";
import { ArrowRightIcon, BedIcon, ClockIcon, CompassIcon, ForkIcon, PhoneIcon, PinIcon } from "@/components/icons";
import { SITE_LINKS_ID } from "@/lib/ai/winery";
import type { Section } from "@/lib/landing";
import { buttonHref, mapEmbedUrl, mapsUrl, safeUrl } from "../helpers";
import { MapCard } from "../map-card";
import { WINE_ID } from "../page-model";
import { externalProps, iconFor, Paragraphs, PhotoSuggestion, SectionBody, VideoList } from "../parts";

// The sections of the Postcard style (./postcard.tsx): a white page that flows top to bottom, with rows
// of cards to swipe inside it (story chapters, the photo wall, the family of wines, tastings). Rows show
// a peek of the next card, snap with CSS, never move on their own, and hold at most five cards.

type Pic = { src: string; alt: string; source?: string };
type Of<T extends Section["type"]> = Extract<Section, { type: T }>;

/** Big friendly headlines: Inter at a heavy weight with tight tracking. */
export const display = "font-sans font-extrabold tracking-[-0.035em]";
/** The page's one warm accent: Fraunces italic in its soft, rounded cut. */
export const warm = "font-[family-name:var(--font-fraunces)] italic [font-variation-settings:'SOFT'_100,'opsz'_36]";
/** Soft tints of the brand's two colours, alternated on cards and tiles. */
export const TINTS = ["bg-[var(--pc-p-tint)]", "bg-[var(--pc-a-tint)]"] as const;
/** Chips in turn: accent, primary tint, primary, accent tint. */
export const CHIPS = [
  "bg-[var(--lp-accent)] text-[var(--lp-on-accent)]",
  "bg-[var(--pc-p-tint)] text-ink ring-1 ring-inset ring-[var(--lp-primary)]/10",
  "bg-[var(--lp-primary)] text-[var(--lp-on-primary)]",
  "bg-[var(--pc-a-tint)] text-ink",
] as const;

/** A row of cards to swipe sideways. It runs to the screen edges; the first card lines up with the text. */
const ROW =
  "-mx-5 snap-x snap-mandatory scroll-px-5 overflow-x-auto overscroll-x-contain px-5 pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden";

/** Room for the sticky jump row (and the preview bar) above a heading the page jumps to. */
export function scrollMt(preview: boolean) {
  return preview ? "scroll-mt-[7.25rem]" : "scroll-mt-[5.5rem]";
}

export function pics(images: Array<{ url?: string; alt?: string; source?: string }> | undefined): Pic[] {
  return (images ?? []).flatMap((img) => {
    const src = safeUrl(img.url);
    return src ? [{ src, alt: img.alt ?? "", ...(img.source ? { source: img.source } : {}) }] : [];
  });
}

/** Rows of at most five (research: people stop after three or four cards). */
function rowsOf<T>(list: T[], size = 5): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

/** In the editor's preview only: marks a picture the AI copied from the brand's own website. */
export function FromWebsite({ className = "", many = false }: { className?: string; many?: boolean }) {
  return (
    <span className={`max-w-[calc(100%-1.5rem)] rounded-full bg-white/95 px-2.5 py-1 text-[11px] leading-tight font-semibold text-ink shadow-sm ${className}`}>
      {many ? "Pictures" : "Picture"} from your website · only you see this
    </span>
  );
}

function Count({ n, total, className = "" }: { n: number; total: number; className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`rounded-full bg-white/90 px-2.5 py-1 text-[12px] font-bold tabular-nums text-ink shadow-sm backdrop-blur-sm ${className}`}
    >
      {n} / {total}
    </span>
  );
}

/** "Swipe" with a little arrow that nudges a few times (CSS only, still with reduced motion). */
function SwipeHint() {
  return (
    <p
      aria-hidden="true"
      className="mb-1 flex shrink-0 items-center gap-1 rounded-full bg-[var(--pc-p-tint)] py-1.5 pr-2.5 pl-3 text-[12px] font-bold text-ink/80"
    >
      Swipe
      <ArrowRightIcon className="h-3.5 w-3.5 motion-safe:animate-[pc-nudge_1.3s_ease-in-out_4]" />
    </p>
  );
}

/** The section's frame. In the preview, AI-written sections still to be checked get an amber ring and badge. */
function Frame({ section, preview, children }: { section: Section; preview: boolean; children: ReactNode }) {
  const needsReview = preview && section.aiGenerated && !section.reviewed;
  return (
    <section
      aria-labelledby={`s-${section.id}`}
      className={`reveal ${needsReview ? "mx-2 overflow-hidden rounded-[30px] px-3 py-5 ring-2 ring-amber-400" : "px-5"}`}
    >
      {needsReview && (
        <p className="mb-3 inline-block rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-900">AI draft: needs review</p>
      )}
      {children}
    </section>
  );
}

function Heading({ section, preview, hint }: { section: Section; preview: boolean; hint?: ReactNode }) {
  const Icon = iconFor(section);
  return (
    <div className="flex items-end justify-between gap-3">
      <h2 id={`s-${section.id}`} className={`${scrollMt(preview)} flex min-w-0 items-center gap-3 text-[1.75rem] leading-[1.05] ${display}`}>
        <span
          aria-hidden="true"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--lp-primary)] text-[var(--lp-on-primary)]"
        >
          <Icon className="h-5 w-5" />
        </span>
        <span className="min-w-0 break-words">{section.title}</span>
      </h2>
      {hint}
    </div>
  );
}

/** A heading laid over a wide photo (the winery above its family of wines, a website tab). */
function CoverHeading({ section, cover, preview }: { section: Section; cover: Pic; preview: boolean }) {
  const Icon = iconFor(section);
  return (
    <div className="relative overflow-hidden rounded-[28px] bg-[var(--pc-p-deep)]">
      <img src={cover.src} alt={cover.alt} loading="lazy" decoding="async" className="aspect-[16/11] w-full object-cover" />
      {/* The heading covers the whole photo, so a jump to it shows the photo from the top. */}
      <h2
        id={`s-${section.id}`}
        className={`${scrollMt(preview)} absolute inset-0 flex items-end gap-3 bg-[linear-gradient(to_top,rgb(0_0_0/0.72),rgb(0_0_0/0.18)_48%,transparent_72%)] p-5 text-[1.7rem] leading-[1.05] text-white ${display}`}
      >
        <span
          aria-hidden="true"
          className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white/20 ring-1 ring-white/35 backdrop-blur-md ring-inset"
        >
          <Icon className="h-5 w-5" />
        </span>
        <span className="min-w-0 break-words">{section.title}</span>
      </h2>
      {preview && cover.source && <FromWebsite className="absolute top-3 left-3" />}
    </div>
  );
}

/** The brand's photos for a section: one wide photo, or a row to swipe. */
function PhotoRow({ images, preview, className = "" }: { images: Pic[]; preview: boolean; className?: string }) {
  if (images.length === 0) return null;
  if (images.length === 1) {
    const [img] = images;
    return (
      <div className={`relative ${className}`}>
        <img src={img.src} alt={img.alt} loading="lazy" decoding="async" className="aspect-[4/3] w-full rounded-[24px] bg-[var(--pc-p-tint)] object-cover" />
        {preview && img.source && <FromWebsite className="absolute top-3 left-3" />}
      </div>
    );
  }
  return (
    <div className={`space-y-3 ${className}`}>
      {rowsOf(images).map((row, r) => (
        <ul key={r} className={`${ROW} flex gap-3`}>
          {row.map((img, i) => (
            <li key={i} className="relative w-[80%] shrink-0 snap-start">
              <img src={img.src} alt={img.alt} loading="lazy" decoding="async" className="aspect-[5/4] w-full rounded-[24px] bg-[var(--pc-p-tint)] object-cover" />
              <Count n={r * 5 + i + 1} total={images.length} className="absolute top-3 right-3" />
              {preview && img.source && <FromWebsite className="absolute bottom-3 left-3" />}
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}

/** The big "see more" button at the bottom of a section. */
function BigLink({ link }: { link?: { label: string; url: string } }) {
  const href = safeUrl(link?.url);
  if (!link || !href || !link.label.trim()) return null;
  return (
    <a
      href={href}
      {...externalProps(href)}
      className="mt-5 flex min-h-14 w-full items-center justify-center gap-2 rounded-full bg-[var(--lp-primary)] px-6 py-3.5 text-center text-[16px] font-bold tracking-[-0.01em] text-[var(--lp-on-primary)] transition active:scale-[0.985]"
    >
      {link.label}
      <ArrowRightIcon className="h-5 w-5 shrink-0" />
    </a>
  );
}

/** A lighter pill link, e.g. a story chapter's "Our story". */
function PillLink({ link }: { link?: { label: string; url: string } }) {
  const href = safeUrl(link?.url);
  if (!link || !href || !link.label.trim()) return null;
  return (
    <a
      href={href}
      {...externalProps(href)}
      className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 text-[14px] font-bold text-[var(--pc-ink)] shadow-[0_1px_2px_rgb(0_0_0/0.06)] ring-1 ring-black/[0.08] transition ring-inset active:scale-[0.97]"
    >
      {link.label}
      <ArrowRightIcon className="h-4 w-4 shrink-0" />
    </a>
  );
}

function Body({ text, className = "mt-3" }: { text?: string; className?: string }) {
  if (!text?.trim()) return null;
  return (
    <div className={`space-y-3 ${className}`}>
      <Paragraphs text={text} className="text-[16.5px] leading-relaxed text-ink/80" />
    </div>
  );
}

// ---------------------------------------------------------------------------------------------------

/** `shownAtTop`: the wine's one-line summary the page already shows under card 1, not repeated in "The wine". */
export function PostcardSection({ section, preview, shownAtTop = "" }: { section: Section; preview: boolean; shownAtTop?: string }) {
  switch (section.type) {
    case "about":
      return <StoryChapters section={section} preview={preview} />;
    case "story":
      return section.display === "gallery" ? <Gallery section={section} preview={preview} /> : <StoryText section={section} preview={preview} />;
    case "topic":
      return <Topic section={section} preview={preview} hideAnswer={section.id === WINE_ID && section.answer.trim() === shownAtTop} />;
    case "products":
      if (section.display !== "buttons") return <Generic section={section} preview={preview} />;
      return section.id === SITE_LINKS_ID ? <LinkPills section={section} preview={preview} /> : <FamilyTiles section={section} preview={preview} />;
    case "visit":
      return <Visit section={section} preview={preview} />;
    case "tab":
      return <Tab section={section} preview={preview} />;
    default:
      return <Generic section={section} preview={preview} />;
  }
}

/** Every other section (facts, tasting, offers, clubs, events, maker, where to buy): the shared body in our frame. */
function Generic({ section, preview }: { section: Section; preview: boolean }) {
  return (
    <Frame section={section} preview={preview}>
      <Heading section={section} preview={preview} />
      <div className="mt-5">
        <SectionBody section={section} preview={preview} />
      </div>
      <PhotoRow images={pics(section.images)} preview={preview} className="mt-5" />
      <VideoList videos={section.videos ?? []} className="mt-5" />
      {"link" in section && <BigLink link={section.link} />}
    </Frame>
  );
}

/** A topic box, e.g. "The wine": the short answer big, the words, colourful flavour chips and clean label/value rows. */
function Topic({ section, preview, hideAnswer }: { section: Of<"topic">; preview: boolean; hideAnswer: boolean }) {
  return (
    <Frame section={section} preview={preview}>
      <Heading section={section} preview={preview} />
      {section.answer.trim() && !hideAnswer && (
        <p className={`mt-4 text-[1.45rem] leading-[1.12] text-[var(--pc-ink)] ${display}`}>{section.answer}</p>
      )}
      <Body text={section.body} />
      {section.chips.length > 0 && (
        <ul className="mt-5 flex flex-wrap gap-2">
          {section.chips.map((chip, i) => (
            <li key={i} className={`rounded-full px-4 py-2 text-[15px] font-bold tracking-[-0.01em] ${CHIPS[i % CHIPS.length]}`}>
              {chip}
            </li>
          ))}
        </ul>
      )}
      {section.items.length > 0 && (
        <dl className="mt-6 rounded-[24px] bg-[var(--pc-p-tint)] px-5 py-1.5">
          {section.items.map((row, i) => (
            <div key={i} className="grid grid-cols-[6.75rem_1fr] gap-3 border-t border-black/[0.07] py-3.5 first:border-t-0">
              <dt className="text-[13px] font-semibold leading-snug text-muted">{row.label}</dt>
              <dd className="text-[15px] font-bold leading-snug text-ink">{row.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <PhotoRow images={pics(section.images)} preview={preview} className="mt-5" />
      <VideoList videos={section.videos ?? []} className="mt-5" />
      <BigLink link={section.link} />
    </Frame>
  );
}

/** The winery's story in chapters: a row of tall photo cards, each with its title and a few lines. */
function StoryChapters({ section, preview }: { section: Of<"about">; preview: boolean }) {
  const parts = section.parts;
  return (
    <Frame section={section} preview={preview}>
      <Heading section={section} preview={preview} hint={parts.length > 1 ? <SwipeHint /> : null} />
      <Body text={section.body} />
      {rowsOf(parts).map((row, r) => (
        <ul key={r} className={`${ROW} mt-5 flex gap-3`}>
          {row.map((part, i) => {
            const n = r * 5 + i + 1;
            const [cover, ...more] = pics(part.images);
            const hint = preview && !cover && part.photoHint?.trim() ? part.photoHint : "";
            return (
              <li key={part.id} className={`${parts.length === 1 ? "w-full" : "w-[89%]"} shrink-0 snap-start`}>
                <article className={`flex h-full flex-col overflow-hidden rounded-[28px] ${TINTS[(n - 1) % 2]}`}>
                  {cover && (
                    <div className="relative">
                      <img
                        src={cover.src}
                        alt={cover.alt}
                        loading="lazy"
                        decoding="async"
                        className="aspect-[1/1] w-full bg-[var(--pc-p-tint)] object-cover"
                      />
                      {parts.length > 1 && <Count n={n} total={parts.length} className="absolute top-3 left-3" />}
                      {preview && cover.source && <FromWebsite className="absolute bottom-3 left-3" />}
                    </div>
                  )}
                  {hint && (
                    <div className="px-3 pt-3">
                      <PhotoSuggestion hint={hint} />
                    </div>
                  )}
                  <div className="flex flex-1 flex-col px-5 pt-4 pb-5">
                    {!cover && parts.length > 1 && <Count n={n} total={parts.length} className="mb-3 self-start" />}
                    {part.title.trim() && <h3 className="text-[1.35rem] leading-tight font-extrabold tracking-[-0.03em]">{part.title}</h3>}
                    <div className="mt-2 space-y-3">
                      <Paragraphs text={part.body} className="text-[15.5px] leading-relaxed text-ink/80" />
                    </div>
                    {more.length > 0 && (
                      <ul className="mt-4 grid grid-cols-3 gap-2">
                        {more.map((img, j) => (
                          <li key={j} className="relative min-w-0 flex-1">
                            <img src={img.src} alt={img.alt} loading="lazy" decoding="async" className="aspect-square w-full rounded-[16px] object-cover" />
                          </li>
                        ))}
                      </ul>
                    )}
                    <VideoList videos={part.videos} className="mt-4" />
                    {part.link && (
                      <div className="mt-auto pt-4">
                        <PillLink link={part.link} />
                      </div>
                    )}
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      ))}
      <PhotoRow images={pics(section.images)} preview={preview} className="mt-5" />
      <VideoList videos={section.videos ?? []} className="mt-5" />
    </Frame>
  );
}

/** The photo wall: a row of square photos to swipe, each with its caption. */
function Gallery({ section, preview }: { section: Of<"story">; preview: boolean }) {
  const photos = pics(section.images);
  return (
    <Frame section={section} preview={preview}>
      <Heading section={section} preview={preview} hint={photos.length > 1 ? <SwipeHint /> : null} />
      <Body text={section.body} />
      {rowsOf(photos).map((row, r) => (
        <ul key={r} className={`${ROW} mt-5 flex gap-3`}>
          {row.map((img, i) => (
            <li key={i} className={`${photos.length === 1 ? "w-full" : "w-[74%]"} shrink-0 snap-start`}>
              <figure>
                <div className="relative">
                  <img
                    src={img.src}
                    alt={img.alt}
                    loading="lazy"
                    decoding="async"
                    className="aspect-square w-full rounded-[28px] bg-[var(--pc-p-tint)] object-cover"
                  />
                  {photos.length > 1 && <Count n={r * 5 + i + 1} total={photos.length} className="absolute top-3 left-3" />}
                  {preview && img.source && <FromWebsite className="absolute bottom-3 left-3" />}
                </div>
                {img.alt.trim() && (
                  <figcaption aria-hidden="true" className="mt-2.5 px-1 text-[14px] leading-snug font-semibold text-ink/75">
                    {img.alt}
                  </figcaption>
                )}
              </figure>
            </li>
          ))}
        </ul>
      ))}
      <VideoList videos={section.videos ?? []} className="mt-5" />
    </Frame>
  );
}

function StoryText({ section, preview }: { section: Of<"story">; preview: boolean }) {
  return (
    <Frame section={section} preview={preview}>
      <Heading section={section} preview={preview} />
      <Body text={section.body} className="mt-4" />
      <PhotoRow images={pics(section.images)} preview={preview} className="mt-5" />
      <VideoList videos={section.videos ?? []} className="mt-5" />
    </Frame>
  );
}

function linkItems(section: Of<"products">) {
  return section.items.flatMap((item) => {
    const href = safeUrl(item.url);
    return href && item.name.trim() ? [{ label: item.name.trim(), href }] : [];
  });
}

/** The winery's family of wines: its picture with the title over it, then chunky tiles to swipe, each with an arrow. */
function FamilyTiles({ section, preview }: { section: Of<"products">; preview: boolean }) {
  const [cover, ...more] = pics(section.images);
  const items = linkItems(section);
  const twoRows = items.length > 5;
  return (
    <Frame section={section} preview={preview}>
      {cover ? (
        <CoverHeading section={section} cover={cover} preview={preview} />
      ) : (
        <Heading section={section} preview={preview} hint={items.length > 2 ? <SwipeHint /> : null} />
      )}
      <ul className={`${ROW} mt-3 ${twoRows ? "grid auto-cols-[44%] grid-flow-col grid-rows-2 gap-2.5" : "flex gap-2.5"}`}>
        {items.map((item, i) => (
          <li key={i} className={`${twoRows ? "" : items.length === 1 ? "w-full" : "w-[44%] shrink-0"} snap-start`}>
            <a
              href={item.href}
              {...externalProps(item.href)}
              className={`flex h-full flex-col justify-between gap-5 rounded-[24px] p-4 transition active:scale-[0.97] ${twoRows ? "min-h-[7rem]" : "min-h-[9.5rem]"} ${TINTS[(i + 1) % 2]}`}
            >
              <span className="text-[17px] leading-[1.15] font-extrabold tracking-[-0.025em] text-ink">{item.label}</span>
              <span className="grid h-10 w-10 place-items-center self-end rounded-full bg-[var(--lp-primary)] text-[var(--lp-on-primary)]">
                <ArrowRightIcon className="h-5 w-5" />
              </span>
            </a>
          </li>
        ))}
      </ul>
      <PhotoRow images={more} preview={preview} className="mt-4" />
      <VideoList videos={section.videos ?? []} className="mt-5" />
      <BigLink link={section.link} />
    </Frame>
  );
}

/** "Jump to <winery> links": a wrap of pill buttons into the winery's own website. */
function LinkPills({ section, preview }: { section: Of<"products">; preview: boolean }) {
  const [cover, ...more] = pics(section.images);
  return (
    <Frame section={section} preview={preview}>
      {cover ? <CoverHeading section={section} cover={cover} preview={preview} /> : <Heading section={section} preview={preview} />}
      <ul className="mt-4 flex flex-wrap gap-2">
        {linkItems(section).map((item, i) => (
          <li key={i}>
            <a
              href={item.href}
              {...externalProps(item.href)}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--pc-p-tint)] py-2.5 pr-3.5 pl-4 text-[15px] leading-tight font-bold tracking-[-0.01em] text-ink ring-1 ring-[var(--lp-primary)]/10 transition ring-inset active:scale-[0.97]"
            >
              {item.label}
              <ArrowRightIcon className="h-4 w-4 shrink-0 text-[var(--pc-ink)]" />
            </a>
          </li>
        ))}
      </ul>
      <PhotoRow images={more} preview={preview} className="mt-5" />
      <VideoList videos={section.videos ?? []} className="mt-5" />
      <BigLink link={section.link} />
    </Frame>
  );
}

/** Visiting: a card with the map, address, hours and phone; the tastings as small cards to swipe. */
function Visit({ section, preview }: { section: Of<"visit">; preview: boolean }) {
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
  const hasCard = Boolean(section.address || section.hours || phoneHref || section.body?.trim());
  const one = section.experiences.length === 1;
  // The visit opens with its picture (the tasting room or guests), the heading laid over it.
  const [cover, ...more] = pics(section.images);
  return (
    <Frame section={section} preview={preview}>
      {cover ? <CoverHeading section={section} cover={cover} preview={preview} /> : <Heading section={section} preview={preview} />}
      {hasCard && (
        <div className="mt-4 rounded-[28px] bg-[var(--pc-p-tint)] p-2">
          {section.address && section.map && (
            <MapCard address={section.address} embedUrl={mapEmbedUrl(section.address)} directionsUrl={mapsUrl(section.address)} />
          )}
          <div className="space-y-3.5 px-2 pt-2 pb-3">
            {section.address && (
              <a
                href={mapsUrl(section.address)}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 rounded-[20px] bg-white p-3 pr-4 shadow-[0_1px_2px_rgb(0_0_0/0.06)] transition active:scale-[0.985]"
              >
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-[var(--lp-primary)] text-[var(--lp-on-primary)]">
                  <PinIcon className="h-5 w-5" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[15px] leading-snug font-bold">{section.address}</span>
                  <span className="mt-0.5 inline-flex items-center gap-1 text-[13px] font-semibold text-[var(--pc-ink)]">
                    Get directions <ArrowRightIcon className="h-3.5 w-3.5" />
                  </span>
                </span>
              </a>
            )}
            {section.hours && (
              <p className="flex gap-2.5 px-1 text-[15px] leading-snug">
                <ClockIcon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[var(--pc-ink)]" />
                <span className="font-semibold text-ink/85">{section.hours}</span>
              </p>
            )}
            {phoneHref && (
              <a href={phoneHref} className="flex min-h-11 items-center gap-2.5 px-1 text-[15px] font-bold text-[var(--pc-ink)]">
                <PhoneIcon className="h-[18px] w-[18px] shrink-0" />
                {section.phone}
              </a>
            )}
            {section.body?.trim() && (
              <div className="space-y-3 px-1">
                <Paragraphs text={section.body} className="text-[15.5px] leading-relaxed text-ink/80" />
              </div>
            )}
          </div>
        </div>
      )}

      {section.experiences.length > 0 && (
        <>
          <h3 className="mt-6 text-[1.15rem] font-extrabold tracking-[-0.02em]">Tastings &amp; tours</h3>
          <ul className={`${ROW} mt-3 flex gap-2.5`}>
            {section.experiences.map((exp, i) => {
              const href = safeUrl(exp.url);
              return (
                <li key={i} className={`${one ? "w-full" : "w-[72%]"} shrink-0 snap-start`}>
                  <div className={`flex h-full flex-col rounded-[24px] p-4 ${TINTS[(i + 1) % 2]}`}>
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-[17px] leading-snug font-extrabold tracking-[-0.02em]">{exp.title}</p>
                      {exp.price && (
                        <span className="shrink-0 rounded-full bg-white px-2.5 py-1 text-[13px] font-bold text-[var(--pc-ink)]">{exp.price}</span>
                      )}
                    </div>
                    {exp.body && <p className="mt-1.5 text-[14.5px] leading-snug text-ink/75">{exp.body}</p>}
                    {href && (
                      <div className="mt-auto pt-4">
                        <a
                          href={href}
                          {...externalProps(href)}
                          className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--lp-primary)] px-4 text-[14px] font-bold text-[var(--lp-on-primary)] transition active:scale-[0.97]"
                        >
                          Book now <ArrowRightIcon className="h-4 w-4" />
                        </a>
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}

      {groups.map(({ label, Icon, items }) => (
        <div key={label} className="mt-6">
          <h3 className="text-[1.15rem] font-extrabold tracking-[-0.02em]">{label}</h3>
          <ul className="mt-2 divide-y divide-black/[0.06]">
            {items.map((place, i) => {
              const href = safeUrl(place.url);
              const row = (
                <>
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[var(--pc-a-tint)] text-[var(--pc-ink)]">
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="block font-bold">{place.name}</span>
                    {place.note && <span className="block text-[13px] text-muted">{place.note}</span>}
                  </span>
                  {href && <ArrowRightIcon className="h-4 w-4 shrink-0 text-[var(--pc-ink)]" />}
                </>
              );
              return (
                <li key={i}>
                  {href ? (
                    <a href={href} {...externalProps(href)} className="flex min-h-14 items-center gap-3.5 py-2">
                      {row}
                    </a>
                  ) : (
                    <div className="flex min-h-14 items-center gap-3.5 py-2">{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      {section.links.length > 0 && (
        <div className="mt-5 flex flex-wrap gap-2">
          {section.links.flatMap((l, i) => {
            const href = safeUrl(l.url);
            return href
              ? [
                  <a
                    key={i}
                    href={href}
                    {...externalProps(href)}
                    className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[var(--lp-primary)] px-4.5 text-[15px] font-bold text-[var(--lp-on-primary)] transition active:scale-[0.97]"
                  >
                    {l.label} <ArrowRightIcon className="h-4 w-4" />
                  </a>,
                ]
              : [];
          })}
        </div>
      )}
      <PhotoRow images={more} preview={preview} className="mt-5" />
      <VideoList videos={section.videos ?? []} className="mt-5" />
    </Frame>
  );
}

/** One tab of the winery's own website: its picture with the title over it, a few sentences and its button. */
function Tab({ section, preview }: { section: Of<"tab">; preview: boolean }) {
  const [cover, ...more] = pics(section.images);
  return (
    <Frame section={section} preview={preview}>
      {cover ? <CoverHeading section={section} cover={cover} preview={preview} /> : <Heading section={section} preview={preview} />}
      <Body text={section.body} className="mt-4" />
      <PhotoRow images={more} preview={preview} className="mt-5" />
      <VideoList videos={section.videos ?? []} className="mt-5" />
      <BigLink link={section.link} />
    </Frame>
  );
}
