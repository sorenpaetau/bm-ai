/* eslint-disable @next/next/no-img-element -- brand images live on arbitrary hosts; plain <img> keeps pages light. */
import { Fragment, type ReactNode } from "react";
import { ArrowRightIcon, ClockIcon, PhoneIcon, PinIcon } from "@/components/icons";
import { FAMILY_ID, SITE_LINKS_ID } from "@/lib/ai/winery";
import type { Section } from "@/lib/landing";
import { buttonHref, mapEmbedUrl, mapsUrl, safeUrl } from "../helpers";
import { MapCard } from "../map-card";
import { GALLERY_ID, STORY_ID, VISIT_ID, WINE_ID, type Photo } from "../page-model";
import { externalProps, LEVEL_WORDS, PhotoSuggestion, SectionBody, VideoList } from "../parts";
import { CAPTION, DISPLAY, Figure, FigureSet, KICKER, LABEL, Leader, Prose, ReadMore, SERIF, SmallLink, TITLE, WebsiteLabel } from "./journal-kit";

// The Journal style's chapters: every section of the page is a numbered chapter (a big chapter number in
// the brand colour, a small caps kicker, a serif heading and a thin rule), and the wine-page sections get
// their own magazine treatment: the winery's story as a photo essay with a pull quote, the gallery as an
// editorial spread, the family of wines as an index, the visit as an "If you go" box.

type Sec<T extends Section["type"]> = Extract<Section, { type: T }>;

export type ChapterProps = {
  section: Section;
  /** The chapter number, from 1. */
  n: number;
  preview: boolean;
  /** The section's own photos, minus any already printed higher up the page. */
  photos: Photo[];
  /** For the winery's story: each part's photos, minus any already printed. */
  partPhotos: Photo[][];
  /** The wine's short answer when the cover already prints it as the deck. */
  coverDeck: string;
  /** Labels of the wine's rows the spec box at the top already shows. */
  specLabels: string[];
};

export function JournalChapter(props: ChapterProps) {
  const { section } = props;
  switch (section.type) {
    case "about":
      return <StoryChapter {...props} section={section} />;
    case "story":
      return section.display === "gallery" ? <GalleryChapter {...props} section={section} /> : <PlainStoryChapter {...props} section={section} />;
    case "products":
      if (section.display === "buttons")
        return section.id === SITE_LINKS_ID ? <SiteLinksChapter {...props} section={section} /> : <IndexChapter {...props} section={section} />;
      return <ProductsChapter {...props} section={section} />;
    case "visit":
      return <VisitChapter {...props} section={section} />;
    case "topic":
      return <TopicChapter {...props} section={section} />;
    case "tab":
      return <TabChapter {...props} section={section} />;
    case "tasting":
      return <TastingChapter {...props} section={section} />;
    case "facts":
      return <FactsChapter {...props} section={section} />;
    default:
      return <PlainChapter {...props} />;
  }
}

/* ----------------------------------------------------------------- frame */

/** The department line over a chapter's heading, e.g. "The winery" over "The Ridgeline story". */
const ID_KICKERS: Record<string, string> = {
  [WINE_ID]: "In the glass",
  [STORY_ID]: "The winery",
  [GALLERY_ID]: "Pictures",
  [FAMILY_ID]: "More wines",
  [VISIT_ID]: "Travel",
  [SITE_LINKS_ID]: "Website",
};
const TYPE_KICKERS: Record<Section["type"], string> = {
  facts: "At a glance",
  story: "Story",
  tasting: "Tasting notes",
  products: "Shop",
  offers: "Offers",
  memberships: "Membership",
  events: "Calendar",
  maker: "The makers",
  visit: "Travel",
  topic: "Good to know",
  about: "The story",
  buy: "Where to buy",
  tab: "Website",
};

function kickerFor(section: Section): string {
  const title = section.title.trim().toLowerCase();
  const kicker = ID_KICKERS[section.id] ?? TYPE_KICKERS[section.type];
  if (kicker.toLowerCase() !== title) return kicker;
  const nav = section.navLabel?.trim() ?? "";
  return nav && nav.toLowerCase() !== title ? nav : "";
}

function Frame({ section, n, preview, children }: { section: Section; n: number; preview: boolean; children: ReactNode }) {
  const needsReview = preview && section.aiGenerated && !section.reviewed;
  const kicker = kickerFor(section);
  return (
    <section
      aria-labelledby={`s-${section.id}`}
      className={`reveal relative px-5 pt-14 sm:px-8 ${needsReview ? "mt-4 pb-8 ring-2 ring-amber-400 ring-inset" : ""}`}
    >
      {needsReview && (
        <p className="mb-4 inline-block rounded-full bg-amber-100 px-2.5 py-0.5 font-sans text-xs font-semibold text-amber-900">
          AI draft: needs review
        </p>
      )}
      <header className="flex items-start gap-4 border-t border-[color:var(--jr-ink)] pt-3">
        <span
          aria-hidden="true"
          className={`${DISPLAY} shrink-0 text-[4.4rem] leading-[0.82] font-light tracking-[-0.045em] text-[var(--jr-mark)] tabular-nums lining-nums`}
        >
          {String(n).padStart(2, "0")}
        </span>
        <div className="min-w-0 flex-1 pt-1.5">
          {kicker && <p className={KICKER}>{kicker}</p>}
          <h2
            id={`s-${section.id}`}
            className={`${TITLE} mt-1.5 scroll-mt-24 text-[1.8rem] leading-[1.08] tracking-[-0.012em] break-words text-[var(--jr-ink)]`}
          >
            {section.title}
          </h2>
        </div>
      </header>
      <div aria-hidden="true" className="mt-4 h-px bg-[var(--jr-rule)]" />
      <div className="mt-6">{children}</div>
    </section>
  );
}

/** Videos and the "see more" link every chapter may end with. */
function Tail({ section, photos, preview, link }: { section: Section; photos?: Photo[]; preview: boolean; link?: { label: string; url: string } }) {
  return (
    <>
      {photos && <FigureSet photos={photos} preview={preview} className="mt-8" />}
      <VideoList videos={section.videos ?? []} className="mt-6" />
      <ReadMore link={link} />
    </>
  );
}

/* ----------------------------------------------------------------- story */

function sentences(text: string): string[] {
  return text
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?]["”’)]?)\s+(?=["“‘(]?[A-Z0-9])/)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * One sentence of the story to print large between its parts, the way magazines pull a quote: a later
 * sentence of the first part, else the opening sentence of a later part (printed just before it).
 */
function pullQuote(parts: Sec<"about">["parts"]): { text: string; after: number } | null {
  if (parts.length < 2) return null;
  const fits = (s: string) => s.length >= 40 && s.length <= 170;
  // Set a little away from the words it repeats: after the second part when there are three or more.
  const later = sentences(parts[0].body).slice(1).filter(fits);
  if (later.length) return { text: later[later.length - 1], after: parts.length >= 3 ? 1 : 0 };
  for (let i = 1; i < parts.length; i++) {
    const s = sentences(parts[i].body).find(fits);
    if (s) return { text: s, after: i - 1 };
  }
  return null;
}

function PullQuote({ text }: { text: string }) {
  // A repeat of words already on the page, so screen readers skip it.
  return (
    <figure aria-hidden="true" className="relative mx-1 border-y border-[color:var(--jr-ink)] py-8 text-center">
      <span className={`${DISPLAY} block text-[4.25rem] leading-[0.5] text-[var(--jr-mark)]`}>&ldquo;</span>
      <p className={`${TITLE} jr-q mt-3 text-[1.55rem] leading-[1.25] font-light tracking-[-0.01em] text-[var(--jr-ink)] italic`}>{text}</p>
    </figure>
  );
}

/** The winery's story: a photo essay, one photo, heading and a few lines per part. */
function StoryChapter(props: ChapterProps & { section: Sec<"about"> }) {
  const { section, preview, photos, partPhotos } = props;
  const parts = section.parts;
  const quote = pullQuote(parts);
  return (
    <Frame {...props}>
      {section.body.trim() && (
        <div className="space-y-3">
          {section.body
            .split(/\n\s*\n/)
            .map((p) => p.trim())
            .filter(Boolean)
            .map((p, i) => (
              <p key={i} className={`${TITLE} jr-q text-[1.3rem] leading-[1.4] text-[var(--jr-ink)] italic`}>
                {p}
              </p>
            ))}
        </div>
      )}
      <FigureSet photos={photos} preview={preview} className="mt-8" />
      <div className={`space-y-14 ${section.body.trim() || photos.length ? "mt-10" : ""}`}>
        {parts.map((part, i) => (
          <Fragment key={part.id}>
            <StoryPart
              part={part}
              // Photos alternate by the photos printed so far, so the story's first photo is always the wide one.
              index={partPhotos.slice(0, i).filter((p) => p.length > 0).length}
              photos={partPhotos[i] ?? []}
              preview={preview}
              dropCap={i === 0}
            />
            {quote?.after === i && <PullQuote text={quote.text} />}
          </Fragment>
        ))}
      </div>
      <Tail section={section} preview={preview} />
    </Frame>
  );
}

function StoryPart({
  part,
  index,
  photos,
  preview,
  dropCap,
}: {
  part: Sec<"about">["parts"][number];
  index: number;
  photos: Photo[];
  preview: boolean;
  dropCap: boolean;
}) {
  const [lead, ...more] = photos;
  // Photos alternate: across the whole page, then set in from the right with a ruled frame behind it.
  const inset = index % 2 === 1;
  return (
    <div>
      {lead &&
        (inset ? (
          <figure className="mb-7 ml-auto w-[86%]">
            <div className="relative">
              <span aria-hidden="true" className="absolute -bottom-3 -left-3 h-full w-full border border-[color:var(--jr-mark)]" />
              <img
                src={lead.src}
                alt={lead.alt}
                loading="lazy"
                decoding="async"
                className="relative block aspect-[4/3] w-full bg-[var(--jr-deep)] object-cover"
              />
              {preview && lead.source && <WebsiteLabel />}
            </div>
            {lead.alt.trim() && <figcaption className={`mt-5 text-right ${CAPTION}`}>{lead.alt}</figcaption>}
          </figure>
        ) : (
          <Figure photo={lead} preview={preview} className="-mx-5 mb-7 sm:-mx-8" captionClassName="px-5 sm:px-8" />
        ))}
      {preview && part.images.length === 0 && part.photoHint?.trim() && (
        <div className="mb-6">
          <PhotoSuggestion hint={part.photoHint} />
        </div>
      )}
      {part.title.trim() && (
        <h3 className={`${TITLE} flex items-baseline gap-3 text-[1.45rem] leading-tight text-[var(--jr-ink)]`}>
          <span aria-hidden="true" className="h-[2px] w-6 shrink-0 translate-y-[-0.3em] bg-[var(--jr-mark)]" />
          {part.title}
        </h3>
      )}
      <Prose text={part.body} dropCap={dropCap} className="mt-3" />
      {more.length > 0 && (
        <div className="mt-6 grid grid-cols-2 gap-x-3 gap-y-5">
          {more.map((p) => (
            <Figure key={p.src} photo={p} preview={preview} ratio="aspect-square" captionClassName="text-[12.5px]" />
          ))}
        </div>
      )}
      <VideoList videos={part.videos} className="mt-5" />
      <SmallLink link={part.link} />
    </div>
  );
}

function PlainStoryChapter(props: ChapterProps & { section: Sec<"story"> }) {
  const { section, preview, photos } = props;
  return (
    <Frame {...props}>
      <Prose text={section.body} dropCap />
      <Tail section={section} photos={photos} preview={preview} />
    </Frame>
  );
}

/** The photo wall as an editorial spread: one large photo, then two small, repeating; all captioned. */
function GalleryChapter(props: ChapterProps & { section: Sec<"story"> }) {
  const { section, preview, photos } = props;
  const rows: Photo[][] = [];
  for (let i = 0; i < photos.length; ) {
    rows.push([photos[i]]);
    i += 1;
    const pair = photos.slice(i, i + 2);
    if (pair.length) rows.push(pair);
    i += pair.length;
  }
  return (
    <Frame {...props}>
      <Prose text={section.body} dropCap className="mb-8" />
      <div className="space-y-7">
        {rows.map((row, r) =>
          row.length === 1 ? (
            <Figure key={r} photo={row[0]} preview={preview} ratio={r === 0 ? "aspect-[4/3]" : "aspect-[16/10]"} />
          ) : (
            <div key={r} className="grid grid-cols-2 gap-x-3">
              {row.map((p, i) => (
                <Figure
                  key={p.src}
                  photo={p}
                  preview={preview}
                  ratio="aspect-[4/5]"
                  className={i === 1 ? "pt-8" : ""}
                  captionClassName="text-[12.5px]"
                />
              ))}
            </div>
          ),
        )}
      </div>
      <Tail section={section} preview={preview} />
    </Frame>
  );
}

/* -------------------------------------------------------------- products */

/** The family of wines (and any box of links): the winery's photo, then an index of names to tap. */
function IndexChapter(props: ChapterProps & { section: Sec<"products"> }) {
  const { section, preview, photos } = props;
  const [cover, ...more] = photos;
  return (
    <Frame {...props}>
      {cover && <Figure photo={cover} preview={preview} ratio="aspect-[16/9]" className="-mx-5 mb-7 sm:-mx-8" captionClassName="px-5 sm:px-8" />}
      <ul className={cover ? "border-t border-[color:var(--jr-ink)]" : "-mt-3"}>
        {section.items.map((item, i) => {
          const href = safeUrl(item.url);
          const row = (
            <>
              <span className="min-w-0">
                <span className={`${SERIF} block text-[1.2rem] leading-snug text-[var(--jr-ink)]`}>{item.name}</span>
                {item.description?.trim() && <span className={`${CAPTION} mt-0.5 block`}>{item.description}</span>}
              </span>
              <Leader />
              {item.price?.trim() && <span className="font-sans text-[14px] font-semibold text-[var(--jr-body)] tabular-nums">{item.price}</span>}
              {href && <ArrowRightIcon className="h-4 w-4 shrink-0 self-center text-[var(--jr-mark)]" />}
            </>
          );
          return (
            <li key={i} className="border-b border-[color:var(--jr-rule)]">
              {href ? (
                <a href={href} {...externalProps(href)} className="flex min-h-[3.25rem] items-baseline gap-2 py-3">
                  {row}
                </a>
              ) : (
                <div className="flex min-h-[3.25rem] items-baseline gap-2 py-3">{row}</div>
              )}
            </li>
          );
        })}
      </ul>
      <Tail section={section} photos={more} preview={preview} link={section.link} />
    </Frame>
  );
}

/** "Jump to ... links": two columns of small caps links into the winery's own site. */
function SiteLinksChapter(props: ChapterProps & { section: Sec<"products"> }) {
  const { section, preview, photos } = props;
  const [cover, ...more] = photos;
  const links = section.items.flatMap((item) => {
    const href = safeUrl(item.url);
    return href && item.name.trim() ? [{ label: item.name.trim(), href }] : [];
  });
  return (
    <Frame {...props}>
      {cover && <Figure photo={cover} preview={preview} ratio="aspect-[16/9]" className="-mx-5 mb-7 sm:-mx-8" captionClassName="px-5 sm:px-8" />}
      <ul className={`grid grid-cols-2 gap-x-5 ${cover ? "border-t border-[color:var(--jr-ink)]" : "-mt-3"}`}>
        {links.map((l, i) => (
          <li key={i} className="border-b border-[color:var(--jr-rule)]">
            <a
              href={l.href}
              {...externalProps(l.href)}
              className="flex min-h-12 items-center justify-between gap-2 py-2.5 font-sans text-[11.5px] leading-tight font-semibold tracking-[0.14em] text-[var(--jr-mark)] uppercase"
            >
              {l.label}
              <ArrowRightIcon className="h-3.5 w-3.5 shrink-0 opacity-80" />
            </a>
          </li>
        ))}
      </ul>
      <Tail section={section} photos={more} preview={preview} link={section.link} />
    </Frame>
  );
}

/** Product cards: bottles two across on a darker sheet of paper, or an index when there are no pictures. */
function ProductsChapter(props: ChapterProps & { section: Sec<"products"> }) {
  const { section, preview, photos } = props;
  const withImages = section.items.some((i) => safeUrl(i.imageUrl));
  if (!withImages) return <IndexChapter {...props} />;
  return (
    <Frame {...props}>
      <ul className="grid grid-cols-2 gap-x-4 gap-y-8">
        {section.items.map((item, i) => {
          const href = safeUrl(item.url);
          const image = safeUrl(item.imageUrl);
          const card = (
            <>
              <span className="flex aspect-[4/5] items-end justify-center bg-[var(--jr-deep)] px-3 pt-4">
                {image ? (
                  <img src={image} alt="" loading="lazy" decoding="async" className="h-[92%] w-full object-contain drop-shadow-[0_10px_10px_rgb(0_0_0/0.22)]" />
                ) : (
                  <span aria-hidden="true" className={`${DISPLAY} self-center text-5xl text-[var(--jr-mark)]`}>
                    {item.name.trim().charAt(0)}
                  </span>
                )}
              </span>
              <span className={`${SERIF} mt-3 block text-[1.08rem] leading-snug text-[var(--jr-ink)]`}>{item.name}</span>
              {item.description && <span className={`${CAPTION} mt-0.5 block`}>{item.description}</span>}
              {item.price && <span className="mt-1.5 block font-sans text-[14px] font-semibold text-[var(--jr-mark)] tabular-nums">{item.price}</span>}
            </>
          );
          return (
            <li key={i}>
              {href ? (
                <a href={href} {...externalProps(href)} className="block">
                  {card}
                </a>
              ) : (
                card
              )}
            </li>
          );
        })}
      </ul>
      <Tail section={section} photos={photos} preview={preview} link={section.link} />
    </Frame>
  );
}

/* ----------------------------------------------------------------- visit */

function InfoRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[4.75rem_minmax(0,1fr)] gap-x-3 border-b border-[color:var(--jr-rule)] py-3">
      <dt className={`${LABEL} pt-[0.3rem]`}>{label}</dt>
      <dd className={`${SERIF} text-[16px] leading-snug text-[var(--jr-ink)]`}>{children}</dd>
    </div>
  );
}

/** Visiting: a paragraph, the tap-to-load map, then an "If you go" box like a travel page's. */
function VisitChapter(props: ChapterProps & { section: Sec<"visit"> }) {
  const { section, preview, photos } = props;
  const phoneHref = section.phone ? buttonHref({ kind: "phone", url: section.phone }) : null;
  const groups = (
    [
      ["stay", "Stay"],
      ["eat", "Eat"],
      ["do", "Also see"],
    ] as const
  )
    .map(([kind, label]) => ({ label, items: section.nearby.filter((n) => n.kind === kind) }))
    .filter((g) => g.items.length > 0);
  const links = section.links.flatMap((l) => {
    const href = safeUrl(l.url);
    return href && l.label.trim() ? [{ label: l.label.trim(), href }] : [];
  });
  // The visit opens with its picture (the tasting room or guests), across the whole column.
  const [lead, ...more] = photos;
  return (
    <Frame {...props}>
      {lead && <Figure photo={lead} preview={preview} className="-mx-5 mb-7 sm:-mx-8" captionClassName="px-5 sm:px-8" />}
      <Prose text={section.body} dropCap />
      {section.address && section.map && (
        <div className="mt-7 [&>div]:rounded-none">
          <MapCard address={section.address} embedUrl={mapEmbedUrl(section.address)} directionsUrl={mapsUrl(section.address)} />
        </div>
      )}
      <div className="mt-7 border-t-[3px] border-double border-[color:var(--jr-ink)] pt-3">
        <p className={KICKER}>If you go</p>
        <dl className="mt-2 border-t border-[color:var(--jr-rule)]">
          {section.address && (
            <InfoRow label="Where">
              {section.address}
              <a
                href={mapsUrl(section.address)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-0.5 flex min-h-11 items-center gap-1.5 font-sans text-[14px] font-semibold text-[var(--jr-mark)]"
              >
                <PinIcon className="h-4 w-4" /> Get directions
              </a>
            </InfoRow>
          )}
          {section.hours && (
            <InfoRow label="When">
              <span className="flex gap-2">
                <ClockIcon className="mt-1 h-4 w-4 shrink-0 text-[var(--jr-mark)]" />
                {section.hours}
              </span>
            </InfoRow>
          )}
          {phoneHref && (
            <InfoRow label="Call">
              <a href={phoneHref} className="-my-2 flex min-h-11 items-center gap-2 font-sans text-[15px] font-semibold text-[var(--jr-mark)]">
                <PhoneIcon className="h-4 w-4" />
                {section.phone}
              </a>
            </InfoRow>
          )}
        </dl>

        {section.experiences.length > 0 && (
          <div className="mt-6">
            <p className={LABEL}>Tastings &amp; tours</p>
            <ul className="mt-1">
              {section.experiences.map((exp, i) => {
                const href = safeUrl(exp.url);
                return (
                  <li key={i} className="border-b border-[color:var(--jr-rule)] py-3.5">
                    <p className="flex items-baseline gap-2">
                      <span className={`${SERIF} text-[1.15rem] leading-snug text-[var(--jr-ink)]`}>{exp.title}</span>
                      {exp.price && (
                        <>
                          <Leader />
                          <span className="font-sans text-[14px] font-semibold text-[var(--jr-body)] tabular-nums">{exp.price}</span>
                        </>
                      )}
                    </p>
                    {exp.body && <p className={`${CAPTION} mt-1 text-[14.5px]`}>{exp.body}</p>}
                    {href && (
                      <a
                        href={href}
                        {...externalProps(href)}
                        className="-mb-2 inline-flex min-h-11 items-center gap-1.5 font-sans text-[14px] font-semibold text-[var(--jr-mark)]"
                      >
                        Book now <ArrowRightIcon className="h-4 w-4" />
                      </a>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        {groups.length > 0 && (
          <dl className="mt-6 border-t border-[color:var(--jr-rule)]">
            {groups.map(({ label, items }) => (
              <InfoRow key={label} label={label}>
                <ul className="space-y-2">
                  {items.map((place, i) => {
                    const href = safeUrl(place.url);
                    const text = (
                      <>
                        {place.name}
                        {place.note && <span className={`${CAPTION} block text-[13.5px]`}>{place.note}</span>}
                      </>
                    );
                    return (
                      <li key={i}>
                        {href ? (
                          <a href={href} {...externalProps(href)} className="flex min-h-11 flex-col justify-center underline decoration-[color:var(--jr-rule-strong)] underline-offset-4">
                            {text}
                          </a>
                        ) : (
                          text
                        )}
                      </li>
                    );
                  })}
                </ul>
              </InfoRow>
            ))}
          </dl>
        )}

        {links.length > 0 && (
          <ul className="mt-6 flex flex-wrap gap-2.5">
            {links.map((l, i) => (
              <li key={i}>
                <a
                  href={l.href}
                  {...externalProps(l.href)}
                  className="inline-flex min-h-11 items-center gap-2 border border-[color:var(--jr-ink)] px-4 font-sans text-[14px] font-semibold text-[var(--jr-ink)]"
                >
                  {l.label} <ArrowRightIcon className="h-3.5 w-3.5 text-[var(--jr-mark)]" />
                </a>
              </li>
            ))}
          </ul>
        )}
        <div aria-hidden="true" className="mt-6 h-px bg-[var(--jr-ink)]" />
      </div>
      <Tail section={section} photos={more.length > 0 ? more : undefined} preview={preview} />
    </Frame>
  );
}

/* ----------------------------------------------------------------- topic */

function Rows({ rows }: { rows: Array<{ label: string; value: string; note?: string }> }) {
  if (rows.length === 0) return null;
  return (
    <dl className="mt-7 border-t border-[color:var(--jr-ink)]">
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-[7rem_minmax(0,1fr)] gap-x-3 border-b border-[color:var(--jr-rule)] py-3">
          <dt className={`${LABEL} pt-[0.3rem]`}>{r.label}</dt>
          <dd className={`${SERIF} text-[16px] leading-snug text-[var(--jr-ink)]`}>
            {r.value}
            {r.note && <span className={`${CAPTION} mt-0.5 block text-[13px]`}>{r.note}</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** A list of words (flavours, ingredients): an italic index, two across, each with a small diamond. */
function WordLine({ label, words }: { label?: string; words: string[] }) {
  if (words.length === 0) return null;
  return (
    <div className="mt-7">
      {label && <p className={LABEL}>{label}</p>}
      <ul className={`${SERIF} mt-2 grid grid-cols-2 gap-x-4 gap-y-1.5 text-[1.12rem] leading-snug text-[var(--jr-ink)] italic`}>
        {words.map((w, i) => (
          <li key={i} className="flex items-baseline gap-2.5">
            <span aria-hidden="true" className="h-[5px] w-[5px] shrink-0 translate-y-[-0.2em] rotate-45 bg-[var(--jr-mark)]" />
            {w}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** "The wine" (and any topic box): the short answer, the text, its flavours and its facts. */
function TopicChapter(props: ChapterProps & { section: Sec<"topic"> }) {
  const { section, preview, photos, coverDeck, specLabels } = props;
  const isWine = section.id === WINE_ID;
  const answer = section.answer.trim();
  const showAnswer = answer && !(isWine && coverDeck === answer);
  // The spec box at the top of the page already shows the wine's key rows; the chapter adds the rest.
  const rows = isWine ? section.items.filter((r) => !specLabels.includes(r.label)) : section.items;
  return (
    <Frame {...props}>
      {showAnswer && <p className={`${SERIF} mb-5 text-[1.4rem] leading-snug text-[var(--jr-mark)] italic`}>{answer}</p>}
      <Prose text={section.body} dropCap />
      <WordLine label={isWine ? "Tastes like" : undefined} words={section.chips} />
      <Rows rows={rows} />
      <Tail section={section} photos={photos} preview={preview} link={section.link} />
    </Frame>
  );
}

/** One tab of the winery's website: its picture across the page, a few lines and the link. */
function TabChapter(props: ChapterProps & { section: Sec<"tab"> }) {
  const { section, preview, photos } = props;
  const [cover, ...more] = photos;
  return (
    <Frame {...props}>
      {cover && <Figure photo={cover} preview={preview} className="-mx-5 mb-7 sm:-mx-8" captionClassName="px-5 sm:px-8" />}
      <Prose text={section.body} dropCap />
      <Tail section={section} photos={more} preview={preview} link={section.link} />
    </Frame>
  );
}

/* --------------------------------------------------------------- tasting */

function TastingChapter(props: ChapterProps & { section: Sec<"tasting"> }) {
  const { section, preview, photos } = props;
  const total = section.blend.reduce((sum, b) => sum + b.percent, 0) || 1;
  return (
    <Frame {...props}>
      <Prose text={section.body} dropCap />
      <WordLine label="Flavors & aromas" words={section.flavors} />
      {section.structure.length > 0 && (
        <div className="mt-7">
          <p className={LABEL}>How it feels</p>
          <ul className="mt-1 border-t border-[color:var(--jr-ink)]">
            {section.structure.map((s, i) => {
              const level = Math.round(s.level);
              return (
                <li key={i} className="grid grid-cols-[6rem_1fr_auto] items-center gap-3 border-b border-[color:var(--jr-rule)] py-2.5">
                  <span className={`${SERIF} text-[16px] text-[var(--jr-ink)]`}>{s.label}</span>
                  <span className="flex gap-1.5" role="img" aria-label={`${s.label}: ${level} out of 5`}>
                    {[1, 2, 3, 4, 5].map((k) => (
                      <span
                        key={k}
                        className={`h-2.5 w-2.5 rotate-45 border border-[color:var(--jr-mark)] ${k <= level ? "bg-[var(--jr-mark)]" : ""}`}
                      />
                    ))}
                  </span>
                  <span className={`${CAPTION} text-[13px]`}>{LEVEL_WORDS[level] ?? ""}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
      {section.blend.length > 0 && (
        <div className="mt-7">
          <p className={LABEL}>The blend</p>
          <ul className="mt-1 border-t border-[color:var(--jr-ink)]">
            {section.blend.map((b, i) => (
              <li key={i} className="border-b border-[color:var(--jr-rule)] py-2.5">
                <p className="flex items-baseline gap-2">
                  <span className={`${SERIF} text-[16px] text-[var(--jr-ink)]`}>{b.name}</span>
                  <Leader />
                  <span className="font-sans text-[14px] font-semibold text-[var(--jr-ink)] tabular-nums">{b.percent}%</span>
                </p>
                <span aria-hidden="true" className="mt-1.5 block h-[3px] bg-[var(--jr-deep)]">
                  <span className="block h-full bg-[var(--jr-mark)]" style={{ width: `${(b.percent / total) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {section.vintage && (
        <div className="mt-8 border-y-[3px] border-double border-[color:var(--jr-ink)] py-5">
          <p className="flex items-baseline gap-3">
            {section.vintage.year && <span className={`${DISPLAY} text-[3rem] leading-none font-light text-[var(--jr-mark)]`}>{section.vintage.year}</span>}
            <span className={KICKER}>The vintage</span>
          </p>
          {section.vintage.body && <Prose text={section.vintage.body} className="mt-3" />}
        </div>
      )}
      <Tail section={section} photos={photos} preview={preview} />
    </Frame>
  );
}

/* ----------------------------------------------------------------- facts */

function FactsChapter(props: ChapterProps & { section: Sec<"facts"> }) {
  const { section, preview, photos } = props;
  const highlights = section.items.filter((i) => i.highlight);
  const rest = section.items.filter((i) => !i.highlight);
  return (
    <Frame {...props}>
      {highlights.length > 0 && (
        <dl
          className={`grid divide-x divide-[color:var(--jr-rule)] border-y border-[color:var(--jr-ink)] text-center ${
            highlights.length === 1 ? "grid-cols-1" : highlights.length === 2 || highlights.length === 4 ? "grid-cols-2" : "grid-cols-3"
          }`}
        >
          {highlights.map((item, i) => (
            <div key={i} className="flex flex-col px-2 py-4">
              <dt className={`${LABEL} order-2 mt-2`}>{item.label}</dt>
              <dd className={`${DISPLAY} order-1 text-[1.9rem] leading-none text-[var(--jr-mark)]`}>{item.value}</dd>
              {item.note && <dd className={`${CAPTION} order-3 mt-1 text-[12px]`}>{item.note}</dd>}
            </div>
          ))}
        </dl>
      )}
      <Rows rows={rest} />
      <Tail section={section} photos={photos} preview={preview} />
    </Frame>
  );
}

/* ----------------------------------------------------------------- other */

/**
 * Offers, memberships, events, the makers, where to buy: the shared section body inside a chapter,
 * printed in the Journal's colours. Any lead text is set here, in the serif with a drop cap.
 */
function PlainChapter(props: ChapterProps) {
  const { section, preview, photos } = props;
  let lead = "";
  let body: Section = section;
  if (section.type === "maker" || section.type === "memberships") {
    lead = section.body ?? "";
    body = { ...section, body: undefined };
  } else if (section.type === "buy") {
    lead = section.body;
    body = { ...section, body: "" };
  }
  const link = "link" in section ? section.link : undefined;
  return (
    <Frame {...props}>
      <Prose text={lead} dropCap className="mb-6" />
      <div className="font-sans text-[var(--jr-body)]">
        <SectionBody section={body} preview={preview} />
      </div>
      <Tail section={section} photos={photos} preview={preview} link={link} />
    </Frame>
  );
}
