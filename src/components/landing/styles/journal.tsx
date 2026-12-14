/* eslint-disable @next/next/no-img-element -- brand images live on arbitrary hosts; plain <img> keeps pages light. */
import type { CSSProperties, ReactNode } from "react";
import { ArrowRightIcon, LogoMark, MailIcon, PhoneIcon } from "@/components/icons";
import { NfcSticker } from "@/components/tap-art";
import { BRAND_CSS, brandPalette, brandTypeVars, contrast, isDarkKit, kitFonts, type BrandKit } from "@/lib/brand-kit";
import { SITE } from "@/lib/site";
import { ClickTracker } from "../click-tracker";
import { safeUrl } from "../helpers";
import { OptinForm } from "../optin-form";
import type { JumpLink, PageModel, Photo } from "../page-model";
import { externalProps } from "../parts";
import { brandFontClasses } from "./brand-fonts";
import { JournalChapter } from "./journal-chapters";
import { CAPTION, Certificate, DISPLAY, journalPalette, KICKER, LABEL, SERIF, TITLE, WebsiteLabel } from "./journal-kit";

// The Journal page style (src/lib/page-styles.ts): reads like a fine wine magazine, for wineries with a
// long history or a strong founder and family story. Warm paper, near-black ink and the brand's colour as
// the one printed colour; Fraunces throughout, Inter only for small labels and the form.
//
// Research (docs/page-design.md): most shoppers never scroll past the first screen, so the cover still
// carries the wine: the bottle, its name, a spec box with grape, region, vintage, pairing, taste and price.
// The winery's story follows as numbered chapters with captioned photos and a pull quote.
//
// "Their own look" (style "house") is this page in the winery's own look (m.brandKit, src/lib/brand-kit.ts):
// its colours, its kind of type, its heading and button style and its logo, so the page reads like part of
// its own website. The layout and the order (wine first, then the story) stay the Journal's.

export function JournalPage({ m }: { m: PageModel }) {
  const { content, preview, slug, tagCode } = m;

  // A magazine never prints the same photo twice: a photo already on the cover (or higher up the page) is
  // left out further down, so the cover photo of the place isn't repeated in the story.
  const seen = new Set<string>([m.backdrop?.src, m.productImage?.src].filter((s): s is string => Boolean(s)));
  const fresh = (images: Array<{ url: string; alt?: string; source?: string }> | undefined): Photo[] =>
    (images ?? []).flatMap((img) => {
      const src = safeUrl(img.url);
      if (!src || seen.has(src)) return [];
      seen.add(src);
      return [{ src, alt: img.alt ?? "", ...(img.source ? { source: img.source } : {}) }];
    });
  const chapters = m.sections.map((section, i) => ({
    section,
    n: i + 1,
    photos: fresh(section.images),
    partPhotos: section.type === "about" ? section.parts.map((p) => fresh(p.images)) : [],
  }));
  const specLabels = m.keyFacts.map((f) => f.label);
  const kit = m.brandKit;
  const look: CSSProperties = kit
    ? ({ ...m.themeStyle, ...brandPalette(kit), ...brandTypeVars(kit) } as CSSProperties)
    : { ...m.themeStyle, ...journalPalette(content.theme) };
  const kitClass = kit ? `jr-brand ${isDarkKit(kit) ? "jr-dark" : ""} ${brandFontClasses(kitFonts(kit))}` : "";

  return (
    <div style={look} className={`${kitClass} min-h-dvh bg-[var(--jr-paper)] text-[var(--jr-ink)] sm:bg-[var(--jr-desk)] sm:py-10`}>
      {kit && <style>{BRAND_CSS}</style>}
      {!preview && slug && <ClickTracker slug={slug} tagCode={tagCode} />}
      {preview && (
        <div className="sticky top-0 z-40 bg-amber-300 px-4 py-1.5 text-center font-sans text-xs font-semibold text-amber-950">
          Preview: this is how consumers will see the page
        </div>
      )}
      <main className="mx-auto max-w-xl overflow-hidden bg-[var(--jr-paper)] pb-12 sm:ring-1 sm:ring-[color:var(--jr-rule)]">
        <Cover m={m} />
        <SpecBox m={m} />
        <QuickButtons m={m} />
        <Certificate check={m.check} brand={m.brand} noun={m.noun} />
        {m.jumpLinks.length > 1 && <Contents links={m.jumpLinks} />}

        {chapters.map((c) => (
          <JournalChapter key={c.section.id} {...c} preview={preview} coverDeck={m.wineLine} specLabels={specLabels} />
        ))}

        {content.optin.enabled && (
          <section id="register" aria-labelledby="jr-register" className="reveal mx-5 mt-16 scroll-mt-20 sm:mx-8">
            <div className="border border-[color:var(--jr-ink)] p-[5px]">
              <div className="border border-[color:var(--jr-rule-strong)] bg-[var(--jr-card)] px-5 pt-7 pb-6 sm:px-7">
                <p aria-hidden="true" className="flex items-center justify-center gap-3 text-[var(--jr-mark)]">
                  <span className="h-px w-10 bg-current" />
                  <MailIcon className="h-5 w-5" />
                  <span className="h-px w-10 bg-current" />
                </p>
                <h2 id="jr-register" className={`${TITLE} mt-3 text-center text-[2rem] leading-[1.05] tracking-[-0.012em] text-[var(--jr-ink)]`}>
                  {content.optin.headline}
                </h2>
                <p className={`${SERIF} mx-auto mt-3 max-w-sm text-center text-[1.05rem] leading-snug text-[var(--jr-soft)] italic`}>
                  {content.optin.prompt}
                </p>
                <div className="mt-6 text-left [&_button]:rounded-[3px] [&_button]:bg-none [&_button]:shadow-none [&_input]:rounded-[3px] [&_label]:rounded-[3px]">
                  <OptinForm optin={content.optin} slug={slug} tagCode={tagCode} preview={preview} />
                </div>
              </div>
            </div>
          </section>
        )}

        <aside className="mx-5 mt-14 flex items-center gap-4 border-y border-[color:var(--jr-rule)] py-5 sm:mx-8">
          <NfcSticker className="h-14 w-14 shrink-0" label="TAP" />
          <p className="font-sans text-[14.5px] leading-snug text-[var(--jr-body)]">
            <span className={`${TITLE} mb-0.5 block text-[1.15rem] text-[var(--jr-ink)]`}>Tap the sticker any time</span>
            Hold your phone to the round sticker on the {m.noun} to come back to this page.
          </p>
        </aside>

        <footer className="mx-5 mt-10 text-center sm:mx-8">
          <div aria-hidden="true" className="h-[4px] border-y border-[color:var(--jr-ink)]" />
          {kit && m.logo ? (
            <BrandLogo m={m} kit={kit} className="mt-5 h-9" />
          ) : (
            <p className={`${DISPLAY} mt-5 text-[1.35rem] text-[var(--jr-ink)]`}>{m.brand}</p>
          )}
          {content.disclaimer && <p className={`${CAPTION} mx-auto mt-2 max-w-sm text-[13px]`}>{content.disclaimer}</p>}
          <a
            href={SITE.url}
            className="mt-5 inline-flex min-h-11 items-center gap-2 font-sans text-[12px] font-medium text-[var(--jr-soft)] transition hover:text-[var(--jr-ink)]"
          >
            <LogoMark className="h-4 w-4 text-[#14213d]" />
            Powered by <span className="font-semibold text-[var(--jr-ink)]">{SITE.name}</span>
          </a>
        </footer>
      </main>
    </div>
  );
}

/* ----------------------------------------------------------------- cover */

/** "Hillside estate above St. Helena, Napa Valley" → "Napa Valley", for the dateline. */
function shortPlace(region: string | undefined): string {
  const r = region?.trim() ?? "";
  if (r.length <= 28) return r;
  const tail = r.split(",").pop()?.trim() ?? "";
  return tail.length >= 3 && tail.length <= 28 ? tail : "";
}

/** The nameplate's size: the brand's name across the top, as large as fits one line on a phone. */
function nameplateSize(name: string): string {
  const n = name.trim().length;
  return n <= 10 ? "3.1rem" : n <= 14 ? "2.7rem" : n <= 18 ? "2.4rem" : n <= 24 ? "1.95rem" : n <= 32 ? "1.6rem" : "1.35rem";
}

/**
 * The cover line's size: large for a short name, smaller for a long one, and never so large that its
 * longest word overflows the column (next to the bottle, or across the page without one).
 */
function coverLineSize(title: string, beside: boolean, capitals = false): string {
  const n = title.trim().length;
  const longest = Math.max(1, ...title.split(/\s+/).map((w) => w.length));
  const byLength = beside
    ? n <= 14 ? 3.1 : n <= 26 ? 2.75 : n <= 40 ? 2.3 : n <= 60 ? 1.95 : 1.65
    : n <= 14 ? 4 : n <= 26 ? 3.4 : n <= 40 ? 2.9 : n <= 60 ? 2.45 : 2.1;
  // The column: the page (at most 36rem) less its margins, and less the bottle's column beside it.
  const column = beside ? "(min(100vw, 36rem) - 10.75rem)" : "(min(100vw, 36rem) - 2.5rem)";
  // Capitals are wider than lower case: about 0.72em a letter against 0.6em.
  const perLetter = capitals ? 0.74 : 0.6;
  const scale = capitals ? 0.86 : 1;
  return `min(${(byLength * scale).toFixed(2)}rem, calc(${column} / ${(longest * perLetter).toFixed(2)}))`;
}

function Cover({ m }: { m: PageModel }) {
  const { content, preview, tagCode, backdrop, productImage: bottle } = m;
  const { hero } = content;
  const vintage = m.keyFacts.find((f) => /^vintage/i.test(f.label))?.value.trim() ?? "";
  const place = hero.subtitle?.trim() || shortPlace(m.keyFacts.find((f) => /^region|appellation/i.test(f.label))?.value);
  const dateline = [place, vintage && !place.includes(vintage) ? `Vintage ${vintage}` : ""].filter(Boolean);
  const caption = backdrop && backdrop.alt.trim().toLowerCase() !== m.brand.trim().toLowerCase() ? backdrop.alt.trim() : "";
  // A drawing of a bottle floats up over the cover photo; a brand's own photo sits beside the headline.
  const overlap = Boolean(backdrop && bottle && m.productStandsFree);

  return (
    <header>
      {tagCode && (
        <p className="flex items-center justify-center gap-2 border-b border-[color:var(--jr-rule)] px-5 py-2 font-sans text-[12.5px] font-medium text-[var(--jr-body)]">
          <NfcSticker className="h-6 w-6 shrink-0" label="" />
          You tapped the sticker on this {m.noun}
        </p>
      )}

      {/* The nameplate: the brand, set like a magazine's title, a double rule and the dateline. */}
      {m.brandKit && m.logo && <LogoBand m={m} kit={m.brandKit} />}
      <div className="px-5 pt-5 text-center sm:px-8">
        {m.brandKit && m.logo ? null : m.logo ? (
          <img src={m.logo} alt={m.brand} decoding="async" className="mx-auto h-12 w-auto max-w-[75%] object-contain" />
        ) : (
          <p
            className={`${DISPLAY} leading-[1.02] font-semibold tracking-[-0.012em] text-balance text-[var(--jr-ink)]`}
            style={{ fontSize: nameplateSize(m.brand) }}
          >
            {m.brand}
          </p>
        )}
        <div aria-hidden="true" className={`${m.brandKit && m.logo ? "" : "mt-3"} h-[5px] border-y border-[color:var(--jr-ink)]`} />
        {dateline.length > 0 && (
          <p
            className={`flex flex-wrap gap-x-4 gap-y-0.5 py-2 font-sans text-[10.5px] font-semibold tracking-[0.2em] text-[var(--jr-soft)] uppercase ${
              dateline.length > 1 ? "justify-between" : "justify-center"
            }`}
          >
            {dateline.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </p>
        )}
        <div aria-hidden="true" className={`h-px bg-[var(--jr-ink)] ${dateline.length ? "" : "mt-1"}`} />
      </div>

      {backdrop && (
        <div className="relative mt-4">
          <img
            src={backdrop.src}
            alt={backdrop.alt}
            fetchPriority="high"
            className="block aspect-[16/9] w-full bg-[var(--jr-deep)] object-cover"
          />
          {preview && backdrop.source && <WebsiteLabel />}
        </div>
      )}

      <div className={`px-5 sm:px-8 ${bottle ? "grid grid-cols-[minmax(0,1fr)_7.25rem] gap-x-4" : ""}`}>
        {/* Without a cover photo, the cover line sits level with the middle of the bottle. */}
        <div className={`min-w-0 ${bottle && !backdrop ? "self-center pb-4" : ""}`}>
          {backdrop && (
            <p className="mt-2.5">
              {caption && <span className={`${CAPTION} block`}>{caption}</span>}
              <span className={`${LABEL} mt-1 block text-[9.5px]`}>From {m.brand}</span>
            </p>
          )}
          <h1
            className={`${DISPLAY} ${backdrop ? "mt-5" : "mt-8"} leading-[0.98] font-normal tracking-[-0.018em] break-words text-[var(--jr-ink)]`}
            style={{ fontSize: coverLineSize(hero.title, Boolean(bottle), m.brandKit?.headings.case === "upper") }}
          >
            {hero.title}
          </h1>
          {m.wineLine && <p className={`${SERIF} mt-2.5 text-[1.1rem] leading-snug text-[var(--jr-soft)] italic`}>{m.wineLine}</p>}
        </div>
        {bottle && (
          <div className={`relative ${overlap ? "-mt-28" : backdrop ? "mt-4" : "mt-6"}`}>
            <img
              src={bottle.src}
              alt={hero.title}
              fetchPriority="high"
              className={`mx-auto block h-auto max-h-[21rem] w-full object-contain ${
                m.productStandsFree ? "drop-shadow-[0_18px_16px_rgb(0_0_0/0.32)]" : "drop-shadow-[0_10px_14px_rgb(0_0_0/0.18)]"
              }`}
            />
            {preview && bottle.source && (
              <p className="mt-2 rounded-md bg-white/95 px-2 py-1 text-center font-sans text-[10.5px] leading-tight font-semibold text-ink shadow-sm">
                Picture from your website · only you see this
              </p>
            )}
          </div>
        )}
      </div>
    </header>
  );
}

/* ------------------------------------------------- the winery's own logo */

/**
 * Whether the winery's logo needs a band of colour behind it: a white or cream logo on a light page, or a
 * dark logo on a dark page, the way its own website shows it on a photo or a coloured header.
 */
function logoNeedsBand(kit: BrandKit): boolean {
  const tone = kit.logo?.tone;
  const dark = isDarkKit(kit);
  return (tone === "light" && !dark) || (tone === "dark" && dark);
}

function bandColour(kit: BrandKit): string {
  if (kit.colors.band) return kit.colors.band;
  const tone = kit.logo?.tone;
  // A light logo goes on the winery's own dark colour (its button or ink), a dark logo on cream.
  if (tone === "light") return contrast(kit.colors.button, "#ffffff") >= 3 ? kit.colors.button : kit.colors.ink;
  return "#f4efe6";
}

/** The masthead in "Their own look": the winery's logo, large, on the page or on a band of its colour. */
function LogoBand({ m, kit }: { m: PageModel; kit: BrandKit }) {
  const band = logoNeedsBand(kit);
  return (
    <div className={band ? "px-5 py-6 sm:px-8" : "px-5 pt-7 pb-4 sm:px-8"} style={band ? { background: bandColour(kit) } : undefined}>
      <img src={m.logo!} alt={m.brand} decoding="async" className="mx-auto block h-16 w-auto max-w-[78%] object-contain" />
    </div>
  );
}

/** The winery's logo where it shows on the page colour, else its name in the winery's heading type. */
function BrandLogo({ m, kit, className = "" }: { m: PageModel; kit: BrandKit; className?: string }) {
  if (logoNeedsBand(kit)) return <p className={`${DISPLAY} mt-5 text-[1.35rem] text-[var(--jr-ink)]`}>{m.brand}</p>;
  return <img src={m.logo!} alt={m.brand} decoding="async" className={`mx-auto block w-auto max-w-[60%] object-contain ${className}`} />;
}

/* -------------------------------------------------------------- spec box */

function SpecRow({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid grid-cols-[6.4rem_minmax(0,1fr)] gap-x-3 border-b border-[color:var(--jr-rule)] py-2.5 last:border-b-0">
      <dt className={`${LABEL} pt-[0.28rem]`}>{label}</dt>
      <dd className={`${SERIF} text-[15.5px] leading-snug text-[var(--jr-ink)]`}>{children}</dd>
    </div>
  );
}

/** The wine's essentials on the first screen: price, grape, region, vintage, pairing, taste, sizes. */
function SpecBox({ m }: { m: PageModel }) {
  const { hero } = m.content;
  const price = hero.price?.trim() ?? "";
  const sizes = (hero.sizes ?? []).map((s) => s.trim()).filter(Boolean);
  if (!price && m.keyFacts.length === 0 && m.tastes.length === 0 && sizes.length === 0) return null;
  return (
    <section aria-labelledby="jr-essentials" className="mx-5 mt-6 border-t-2 border-[color:var(--jr-ink)] sm:mx-8">
      <div className="flex items-end justify-between gap-4 border-b border-[color:var(--jr-ink)] py-2.5">
        <h2 id="jr-essentials" className={`${KICKER} shrink-0 pb-0.5 whitespace-nowrap`}>
          The essentials
        </h2>
        {price && (
          <p className="text-right">
            <span className={`${DISPLAY} block text-[1.95rem] leading-none tracking-[-0.02em] text-[var(--jr-ink)]`}>{price}</span>
            <span className={`${LABEL} mt-1.5 block text-[9.5px]`}>{hero.priceNote?.trim() || "Suggested retail price"}</span>
          </p>
        )}
      </div>
      <dl>
        {m.keyFacts.map((f) => (
          <SpecRow key={f.label} label={f.label}>
            {f.value}
          </SpecRow>
        ))}
        {m.tastes.length > 0 && (
          <SpecRow label="Tastes like">
            <span className="italic">{m.tastes.join(", ")}</span>
          </SpecRow>
        )}
        {sizes.length > 0 && <SpecRow label={sizes.length > 1 ? "Sizes" : "Size"}>{sizes.join(" · ")}</SpecRow>}
      </dl>
      <div aria-hidden="true" className="h-[5px] border-y border-[color:var(--jr-ink)]" />
    </section>
  );
}

/* --------------------------------------------------------- quick buttons */

function QuickButtons({ m }: { m: PageModel }) {
  const { buttons, contact } = m;
  if (buttons.length === 0 && !contact) return null;
  // Two buttons side by side when both labels fit on one line (spaced-out capitals take more room).
  const fits = m.brandKit?.buttons.case === "upper" ? 11 : 16;
  const twoUp = buttons.length === 2 && buttons.every((b) => b.label.trim().length <= fits);
  return (
    <div className="mx-5 mt-6 sm:mx-8">
      {buttons.length > 0 && (
        <div className={`grid gap-2.5 ${twoUp ? "grid-cols-2" : ""}`}>
          {buttons.map((b, i) => {
            const outline = b.style !== "primary" || m.brandKit?.buttons.style === "outline";
            return (
              <a
                key={i}
                href={b.href}
                data-kind={b.kind}
                {...externalProps(b.href)}
                className={`jr-btn flex min-h-[3.25rem] items-center justify-center gap-2 rounded-[3px] px-3 text-center font-sans text-[15px] leading-tight font-semibold transition active:scale-[0.985] motion-reduce:transition-none ${
                  outline
                    ? `ring-1 ring-inset hover:bg-[var(--jr-deep)] ${
                        b.style === "primary"
                          ? "text-[var(--jr-btn,var(--jr-ink))] ring-[color:var(--jr-btn,var(--jr-ink))] ring-[1.5px]"
                          : "text-[var(--jr-ink)] ring-[color:var(--jr-ink)]"
                      }`
                    : "bg-[var(--jr-btn,var(--jr-mark))] text-[var(--jr-on-btn,var(--jr-on-mark))] hover:brightness-110"
                }`}
              >
                {b.label}
                <ArrowRightIcon className="h-4 w-4 shrink-0" />
              </a>
            );
          })}
        </div>
      )}
      {contact && (
        <p className={`text-center ${buttons.length ? "mt-2" : ""}`}>
          <a
            href={contact.href}
            data-kind={contact.kind}
            {...externalProps(contact.href)}
            className="inline-flex min-h-11 items-center gap-2 px-2 font-sans text-[14px] font-semibold text-[var(--jr-ink)] underline decoration-[color:var(--jr-rule-strong)] decoration-1 underline-offset-[5px]"
          >
            {contact.kind === "phone" ? <PhoneIcon className="h-4 w-4 text-[var(--jr-mark)]" /> : <MailIcon className="h-4 w-4 text-[var(--jr-mark)]" />}
            {contact.label.trim() || "Contact us"}
          </a>
        </p>
      )}
    </div>
  );
}

/* -------------------------------------------------------------- contents */

/** "On this page": a numbered table of contents with dotted leaders, one row per chapter. */
function Contents({ links }: { links: JumpLink[] }) {
  return (
    <nav aria-label="On this page" className="mx-5 mt-12 sm:mx-8">
      <p className="flex items-center gap-3">
        <span className={KICKER}>On this page</span>
        <span aria-hidden="true" className="h-px flex-1 bg-[var(--jr-ink)]" />
      </p>
      <ol className="mt-1.5">
        {links.map(({ href, label }, i) => (
          <li key={href}>
            <a href={href} className="group flex min-h-11 items-baseline gap-3 border-b border-[color:var(--jr-rule)] py-2.5">
              <span className={`${DISPLAY} w-7 shrink-0 text-[1.05rem] text-[var(--jr-mark)] tabular-nums lining-nums italic`}>
                {href === "#register" ? (
                  <MailIcon className="inline h-4 w-4 translate-y-[1px]" />
                ) : (
                  String(i + 1).padStart(2, "0")
                )}
              </span>
              <span className={`${SERIF} min-w-0 text-[1.12rem] leading-snug text-[var(--jr-ink)]`}>{label}</span>
              <span aria-hidden="true" className="mb-[0.35em] min-w-4 flex-1 self-end border-b-[1.5px] border-dotted border-[color:var(--jr-rule-strong)]" />
              <ArrowRightIcon className="h-3.5 w-3.5 shrink-0 self-center rotate-90 text-[var(--jr-mark)] transition group-hover:translate-y-0.5 motion-reduce:transition-none" />
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}
