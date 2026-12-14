import type { CSSProperties, ReactNode } from "react";
import { ArrowRightIcon, BedIcon, ClockIcon, CompassIcon, ForkIcon, PhoneIcon, PinIcon } from "@/components/icons";
import type { Section } from "@/lib/landing";
import { SITE_LINKS_ID } from "@/lib/ai/winery";
import { buttonHref, mapEmbedUrl, mapsUrl, safeUrl } from "../helpers";
import { MapCard } from "../map-card";
import { GALLERY_ID, WINE_ID } from "../page-model";
import { externalProps, Paragraphs, PhotoSuggestion, SectionBody } from "../parts";
import {
  bodyText,
  ChapterLink,
  display,
  displayMid,
  EsPhoto,
  eyebrowText,
  hairline,
  labelText,
  LinkColumns,
  ReviewBadge,
  serif,
  SubEyebrow,
  SwipeRow,
  TextLink,
  toPhotos,
  Videos,
} from "./estate-parts";

// The Estate style's sections, drawn as open "chapters" on the ivory page rather than boxed cards: a
// small uppercase eyebrow with a thin rule, a big serif heading, generous space, and photos large and
// edge to edge. The wine page's own boxes (the wine, the winery's story, its photos, its family of wines,
// its website links and visiting) each get their own treatment; anything else is drawn by the shared
// SectionBody inside the same chapter frame.

type Props = { section: Section; preview: boolean };

/** A small word over each heading. The section's short name when it differs from its title. */
const EYEBROWS: Record<Section["type"], string> = {
  facts: "At a glance",
  story: "Story",
  tasting: "Tasting notes",
  products: "The collection",
  offers: "Offers",
  memberships: "Membership",
  events: "Coming up",
  maker: "The makers",
  visit: "Visit",
  topic: "Good to know",
  about: "Our story",
  buy: "Where to buy",
  tab: "",
};

/** The eyebrow word, or "" (just the thin rule) when every candidate would only repeat the title. */
function eyebrowFor(section: Section): string {
  const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
  const nav = section.navLabel?.trim();
  if (nav && !same(nav, section.title)) return nav;
  const word = EYEBROWS[section.type];
  return word && !same(word, section.title) ? word : "";
}

/**
 * Shared blocks (SectionBody, the map) draw text in the brand's main colour. On Estate that colour is
 * swapped for its readable version (--es-head), so a pale brand colour still reads on the ivory page.
 */
const READABLE_PRIMARY = { "--lp-primary": "var(--es-head)", "--lp-on-primary": "#ffffff" } as CSSProperties;

export function EstateChapter({ section, preview }: Props) {
  if (section.type === "topic") return <TopicChapter section={section} preview={preview} />;
  if (section.type === "about") return <StoryChapter section={section} preview={preview} />;
  if (section.type === "story" && (section.display === "gallery" || section.id === GALLERY_ID))
    return <GalleryChapter section={section} preview={preview} />;
  if (section.type === "products" && section.display === "buttons")
    return section.id === SITE_LINKS_ID ? (
      <SiteLinksChapter section={section} preview={preview} />
    ) : (
      <FamilyChapter section={section} preview={preview} />
    );
  if (section.type === "visit") return <VisitChapter section={section} preview={preview} />;
  if (section.type === "tab") return <TabChapter section={section} preview={preview} />;
  return <GenericChapter section={section} preview={preview} />;
}

/** The frame every chapter shares: open space, a hairline between chapters, the editor's review ring. */
function Chapter({ section, preview, children, tone = "page" }: { section: Section; preview: boolean; children: ReactNode; tone?: "page" | "panel" }) {
  const needsReview = preview && section.aiGenerated && !section.reviewed;
  return (
    <section
      aria-labelledby={`s-${section.id}`}
      className={`relative py-14 ${tone === "panel" ? "bg-[var(--es-panel)]" : ""}`}
    >
      {needsReview && (
        <>
          {/* Drawn over the chapter so edge-to-edge photos don't hide it. */}
          <span aria-hidden="true" className="pointer-events-none absolute inset-0 z-20 ring-2 ring-amber-400 ring-inset" />
          <div className="px-6">
            <ReviewBadge />
          </div>
        </>
      )}
      {children}
    </section>
  );
}

/** The chapter's heading: a small eyebrow with a thin accent rule, then the big serif title. */
function ChapterHeading({
  id,
  eyebrow,
  title,
  eyebrowIsTitle = false,
  size = "text-[2.3rem]",
}: {
  id: string;
  eyebrow: string;
  title: string;
  /** True when the eyebrow is the section's own name (screen readers read it too). */
  eyebrowIsTitle?: boolean;
  size?: string;
}) {
  return (
    <h2 id={`s-${id}`} className="scroll-mt-24 px-6">
      <span
        aria-hidden={eyebrowIsTitle ? undefined : true}
        className={`reveal flex min-h-[1rem] items-center gap-3 ${eyebrowText} text-[var(--es-head)]`}
      >
        <span aria-hidden="true" className="h-px w-8 bg-[var(--lp-accent)]" />
        {eyebrow}
        {eyebrowIsTitle && <span className="sr-only">: </span>}
      </span>
      <span className={`reveal ${display} mt-3.5 block ${size} leading-[1.06] tracking-[-0.02em] text-[var(--es-ink)] [overflow-wrap:anywhere]`}>
        {title}
      </span>
    </h2>
  );
}

// ---------- The wine, and other topic boxes ----------

function TopicChapter({ section, preview }: Props & { section: Extract<Section, { type: "topic" }> }) {
  const isWine = section.id === WINE_ID;
  const answer = section.answer.trim();
  // The wine's box leads with its one-line description ("Hillside Cabernet from Napa Valley") as the big
  // heading, under its own name; other boxes keep their title and show the short answer as a lede.
  const big = isWine && answer ? answer : section.title;
  return (
    <Chapter section={section} preview={preview}>
      <ChapterHeading
        id={section.id}
        eyebrow={isWine && answer ? section.title : eyebrowFor(section)}
        eyebrowIsTitle={isWine && Boolean(answer)}
        title={big}
        size={big.length > 44 ? "text-[1.9rem]" : "text-[2.3rem]"}
      />
      {!isWine && answer && <p className={`${serif} mt-5 px-6 text-[1.3rem] leading-snug text-[var(--es-head)] italic`}>{answer}</p>}
      {section.body && (
        <div className="mt-6 space-y-4 px-6">
          <Paragraphs text={section.body} className={bodyText} />
        </div>
      )}
      {section.chips.length > 0 && (
        <div className="mt-8 px-6">
          <SubEyebrow>{isWine ? "Flavors & aromas" : "Highlights"}</SubEyebrow>
          <ul className="mt-3 flex flex-wrap gap-2">
            {section.chips.map((c, i) => (
              <li
                key={i}
                className="flex items-center gap-2 rounded-full bg-[var(--es-paper)] px-3.5 py-1.5 text-[14px] text-[var(--es-ink)] ring-1 ring-[var(--es-line)] ring-inset"
              >
                <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[var(--lp-accent)]" />
                {c}
              </li>
            ))}
          </ul>
        </div>
      )}
      {section.items.length > 0 && (
        <dl className={`mx-6 mt-9 border-t ${hairline}`}>
          {section.items.map((item, i) => (
            <div key={i} className={`grid grid-cols-[7.25rem_1fr] gap-4 border-b ${hairline} py-3.5`}>
              <dt className={`${labelText} pt-[3px]`}>{item.label}</dt>
              <dd className="text-[15.5px] leading-snug text-[var(--es-ink)]">{item.value}</dd>
            </div>
          ))}
        </dl>
      )}
      <SwipeRow photos={toPhotos(section.images)} preview={preview} className="mt-9" />
      <Videos videos={section.videos} />
      <ChapterLink link={section.link} />
    </Chapter>
  );
}

// ---------- The winery's story ----------

function StoryChapter({ section, preview }: Props & { section: Extract<Section, { type: "about" }> }) {
  return (
    <Chapter section={section} preview={preview}>
      <ChapterHeading id={section.id} eyebrow={eyebrowFor(section)} title={section.title} />
      {section.body && (
        <div className="mt-5 space-y-3 px-6">
          <Paragraphs text={section.body} className={`${serif} text-[1.25rem] leading-snug text-[var(--es-ink)]/75 italic`} />
        </div>
      )}
      <div className="mt-11 space-y-16">
        {section.parts.map((part, i) => (
          <StoryPart key={part.id} part={part} index={i} preview={preview} />
        ))}
      </div>
      <SwipeRow photos={toPhotos(section.images)} preview={preview} className="mt-12" />
      <Videos videos={section.videos} />
    </Chapter>
  );
}

/**
 * One part of the story: its photo large (alternating full width, bleeding off the right, bleeding off
 * the left), then its short heading and text, then any more photos and videos.
 */
function StoryPart({ part, index, preview }: { part: Extract<Section, { type: "about" }>["parts"][number]; index: number; preview: boolean }) {
  const [first, ...more] = toPhotos(part.images);
  const frame = ["aspect-[4/3]", "ml-6 aspect-[5/4] rounded-l-[1.4rem]", "mr-6 aspect-[5/4] rounded-r-[1.4rem]"][index % 3];
  return (
    <div className="reveal">
      {first && <EsPhoto photo={first} preview={preview} className={frame} />}
      {preview && !first && part.photoHint?.trim() && (
        <div className="px-6">
          <PhotoSuggestion hint={part.photoHint} />
        </div>
      )}
      <div className={`px-6 ${first || (preview && part.photoHint?.trim()) ? "mt-7" : ""}`}>
        {part.title.trim() && (
          <h3 className={`${displayMid} text-[1.7rem] leading-[1.12] tracking-[-0.015em] text-[var(--es-head)]`}>{part.title}</h3>
        )}
        <div className={`${part.title.trim() ? "mt-3" : ""} space-y-4`}>
          <Paragraphs text={part.body} className={bodyText} />
        </div>
        <TextLink link={part.link} />
      </div>
      <SwipeRow photos={more} preview={preview} aspect="aspect-[4/3]" className="mt-7" />
      <Videos videos={part.videos} className="mt-7" />
    </div>
  );
}

// ---------- The photo wall ----------

function GalleryChapter({ section, preview }: Props & { section: Extract<Section, { type: "story" }> }) {
  const photos = toPhotos(section.images);
  return (
    <Chapter section={section} preview={preview}>
      <ChapterHeading id={section.id} eyebrow={eyebrowFor(section)} title={section.title} />
      {section.body && (
        <div className="mt-5 space-y-4 px-6">
          <Paragraphs text={section.body} className={bodyText} />
        </div>
      )}
      <SwipeRow photos={photos} preview={preview} captions className="mt-9" />
      <Videos videos={section.videos} />
    </Chapter>
  );
}

// ---------- The family of wines, and the website's links ----------

function FamilyChapter({ section, preview }: Props & { section: Extract<Section, { type: "products" }> }) {
  const [cover, ...more] = toPhotos(section.images);
  const wines = section.items.flatMap((item) => {
    const href = safeUrl(item.url);
    return href && item.name.trim() ? [{ name: item.name.trim(), note: item.description?.trim(), href }] : [];
  });
  return (
    <Chapter section={section} preview={preview}>
      <ChapterHeading id={section.id} eyebrow={eyebrowFor(section)} title={section.title} />
      {cover && <EsPhoto photo={cover} preview={preview} className="reveal mt-9 aspect-[16/10]" />}
      <ul className={`mx-6 mt-7 border-t ${hairline}`}>
        {wines.map((w, i) => (
          <li key={i} className={`border-b ${hairline}`}>
            <a href={w.href} {...externalProps(w.href)} className="group flex min-h-[4rem] items-center justify-between gap-4 py-3.5">
              <span className="min-w-0">
                <span className={`${displayMid} block text-[1.3rem] leading-snug text-[var(--es-ink)]`}>{w.name}</span>
                {w.note && <span className="mt-0.5 block text-[13.5px] leading-snug text-[var(--es-muted)]">{w.note}</span>}
              </span>
              <span
                aria-hidden="true"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[var(--es-head)] ring-1 ring-[var(--es-line)] transition ring-inset group-hover:bg-[var(--es-paper)]"
              >
                <ArrowRightIcon className="h-4 w-4" />
              </span>
            </a>
          </li>
        ))}
      </ul>
      <SwipeRow photos={more} preview={preview} aspect="aspect-[4/3]" className="mt-9" />
      <Videos videos={section.videos} />
      <ChapterLink link={section.link} />
    </Chapter>
  );
}

function SiteLinksChapter({ section, preview }: Props & { section: Extract<Section, { type: "products" }> }) {
  const [cover, ...more] = toPhotos(section.images);
  const links = section.items.flatMap((item) => {
    const href = safeUrl(item.url);
    return href && item.name.trim() ? [{ label: item.name.trim(), href }] : [];
  });
  return (
    <Chapter section={section} preview={preview}>
      <ChapterHeading
        id={section.id}
        eyebrow={eyebrowFor(section)}
        title={section.title}
        size={section.title.length > 26 ? "text-[1.95rem]" : "text-[2.3rem]"}
      />
      {cover && <EsPhoto photo={cover} preview={preview} className="reveal mt-9 aspect-[16/10]" />}
      <LinkColumns links={links} className="mt-8" />
      <SwipeRow photos={more} preview={preview} aspect="aspect-[4/3]" className="mt-9" />
      <Videos videos={section.videos} />
      <ChapterLink link={section.link} />
    </Chapter>
  );
}

// ---------- Visiting ----------

const NEARBY = [
  ["stay", "Stay nearby", BedIcon],
  ["eat", "Eat nearby", ForkIcon],
  ["do", "More to see", CompassIcon],
] as const;

function VisitChapter({ section, preview }: Props & { section: Extract<Section, { type: "visit" }> }) {
  const phoneHref = section.phone ? buttonHref({ kind: "phone", url: section.phone }) : null;
  const groups = NEARBY.map(([kind, label, Icon]) => ({ label, Icon, items: section.nearby.filter((n) => n.kind === kind) })).filter(
    (g) => g.items.length > 0,
  );
  const links = section.links.flatMap((l) => {
    const href = safeUrl(l.url);
    return href ? [{ label: l.label, href }] : [];
  });
  // The visit opens with its picture (the tasting room or guests), across the whole screen.
  const [lead, ...more] = toPhotos(section.images);
  return (
    <Chapter section={section} preview={preview} tone="panel">
      <ChapterHeading id={section.id} eyebrow={eyebrowFor(section)} title={section.title} />
      {lead && <EsPhoto photo={lead} preview={preview} className="mt-7 aspect-[4/3]" />}
      {section.body && (
        <div className="mt-5 space-y-4 px-6">
          <Paragraphs text={section.body} className={bodyText} />
        </div>
      )}
      {section.address && section.map && (
        <div className="reveal mt-8 px-6" style={READABLE_PRIMARY}>
          <MapCard address={section.address} embedUrl={mapEmbedUrl(section.address)} directionsUrl={mapsUrl(section.address)} />
        </div>
      )}
      {(section.address || section.hours || phoneHref) && (
        <dl className={`mx-6 mt-7 border-t ${hairline}`}>
          {section.address && (
            <VisitRow Icon={PinIcon} label="Address">
              <span className="block">{section.address}</span>
              <a
                href={mapsUrl(section.address)}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-0.5 inline-flex min-h-11 items-center gap-1.5 text-[14.5px] font-medium text-[var(--es-head)]"
              >
                Get directions <ArrowRightIcon className="h-3.5 w-3.5" />
              </a>
            </VisitRow>
          )}
          {section.hours && (
            <VisitRow Icon={ClockIcon} label="Hours">
              {section.hours}
            </VisitRow>
          )}
          {section.phone && phoneHref && (
            <VisitRow Icon={PhoneIcon} label="Phone">
              <a href={phoneHref} className="inline-flex min-h-11 items-center font-medium text-[var(--es-head)]">
                {section.phone}
              </a>
            </VisitRow>
          )}
        </dl>
      )}

      {section.experiences.length > 0 && (
        <div className="mt-11 px-6">
          <SubEyebrow>Tastings &amp; tours</SubEyebrow>
          <ul className="mt-2">
            {section.experiences.map((exp, i) => {
              const href = safeUrl(exp.url);
              const inner = (
                <>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className={`${displayMid} text-[1.25rem] leading-snug text-[var(--es-ink)]`}>{exp.title}</span>
                      {exp.price && <span className="shrink-0 text-[14px] font-medium text-[var(--es-head)]">{exp.price}</span>}
                    </span>
                    {exp.body && <span className="mt-1 block text-[14.5px] leading-snug text-[var(--es-muted)]">{exp.body}</span>}
                    {href && (
                      <span className="mt-2 inline-flex items-center gap-1.5 text-[14px] font-medium text-[var(--es-head)]">
                        Book <ArrowRightIcon className="h-3.5 w-3.5 transition group-hover:translate-x-0.5 motion-reduce:transition-none" />
                      </span>
                    )}
                  </span>
                </>
              );
              return (
                <li key={i} className={`border-b ${hairline}`}>
                  {href ? (
                    <a href={href} {...externalProps(href)} className="group flex py-4">
                      {inner}
                    </a>
                  ) : (
                    <div className="flex py-4">{inner}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {groups.map(({ label, Icon, items }) => (
        <div key={label} className="mt-10 px-6">
          <SubEyebrow>{label}</SubEyebrow>
          <ul className="mt-1">
            {items.map((place, i) => {
              const href = safeUrl(place.url);
              const row = (
                <>
                  <Icon className="mt-0.5 h-[18px] w-[18px] shrink-0 text-[var(--es-head)]" />
                  <span className="min-w-0 flex-1 leading-snug">
                    <span className="block font-medium text-[var(--es-ink)]">{place.name}</span>
                    {place.note && <span className="block text-[13.5px] text-[var(--es-muted)]">{place.note}</span>}
                  </span>
                  {href && <ArrowRightIcon className="h-3.5 w-3.5 shrink-0 self-center text-[var(--es-head)]" />}
                </>
              );
              return (
                <li key={i} className={`border-b ${hairline}`}>
                  {href ? (
                    <a href={href} {...externalProps(href)} className="flex min-h-12 items-start gap-3.5 py-3">
                      {row}
                    </a>
                  ) : (
                    <div className="flex min-h-12 items-start gap-3.5 py-3">{row}</div>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ))}

      <LinkColumns links={links} className="mt-9" />
      <SwipeRow photos={more} preview={preview} aspect="aspect-[4/3]" className="mt-10" />
      <Videos videos={section.videos} />
    </Chapter>
  );
}

function VisitRow({ Icon, label, children }: { Icon: (p: { className?: string }) => ReactNode; label: string; children: ReactNode }) {
  return (
    <div className={`relative border-b ${hairline} py-3.5 pl-9`}>
      <dt className={labelText}>
        <Icon className="absolute top-[1.1rem] left-0 h-[18px] w-[18px] text-[var(--es-head)]" />
        {label}
      </dt>
      <dd className="mt-1 text-[16px] leading-snug text-[var(--es-ink)]">{children}</dd>
    </div>
  );
}

// ---------- A website tab ----------

function TabChapter({ section, preview }: Props & { section: Extract<Section, { type: "tab" }> }) {
  const [cover, ...more] = toPhotos(section.images);
  return (
    <Chapter section={section} preview={preview}>
      <ChapterHeading id={section.id} eyebrow={eyebrowFor(section)} title={section.title} />
      {cover && <EsPhoto photo={cover} preview={preview} className="reveal mt-9 aspect-[4/3]" />}
      {section.body && (
        <div className="mt-7 space-y-4 px-6">
          <Paragraphs text={section.body} className={bodyText} />
        </div>
      )}
      <SwipeRow photos={more} preview={preview} aspect="aspect-[4/3]" className="mt-8" />
      <Videos videos={section.videos} />
      <ChapterLink link={section.link} />
    </Chapter>
  );
}

// ---------- Everything else ----------

function GenericChapter({ section, preview }: Props) {
  return (
    <Chapter section={section} preview={preview}>
      <ChapterHeading id={section.id} eyebrow={eyebrowFor(section)} title={section.title} />
      <div className="mt-7 px-6" style={READABLE_PRIMARY}>
        <SectionBody section={section} preview={preview} />
      </div>
      <SwipeRow photos={toPhotos(section.images)} preview={preview} aspect="aspect-[4/3]" className="mt-9" />
      <Videos videos={section.videos} />
      {"link" in section && <ChapterLink link={section.link} />}
    </Chapter>
  );
}
