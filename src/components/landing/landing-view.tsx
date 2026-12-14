/* eslint-disable @next/next/no-img-element -- brand images live on arbitrary hosts; plain <img> keeps pages light. */
import { GiftIcon, LogoMark, MailIcon, PhoneIcon } from "@/components/icons";
import { NfcSticker } from "@/components/tap-art";
import { SITE } from "@/lib/site";
import { isExternal } from "./helpers";
import { ClickTracker } from "./click-tracker";
import { OptinForm } from "./optin-form";
import { pageModel, type LandingProps } from "./page-model";
import { ActionLink, GenuineCard, heading, JumpNav, Ridges, SectionCard } from "./parts";
import { STYLE_PAGES } from "./styles";

export { landingThemeStyle, Ridges } from "./parts";
export type { LandingProps } from "./page-model";

// The consumer landing page, rendered from LandingContent. Used by the live page at /p/[slug] and by
// the portal editor's preview. It has no side effects: no age gate, tap logging or cookies here (on a
// live page, ClickTracker counts taps on links that leave it).
// With `preview`, the opt-in form is switched off and AI sections awaiting review are shown and badged.
//
// The page has a style (content.theme.style, src/lib/page-styles.ts). This file draws the Classic style;
// the picture-led styles (Estate, Cellar, Journal, Postcard) are in ./styles. All of them draw the same
// content from pageModel(), from the same building blocks (./parts), so only the look differs.
//
// Everything is themed from the brand's two colors (--lp-*), and decoration is CSS and inline SVG
// only, so the page stays fast on a phone over cellular.

export function LandingView(props: LandingProps) {
  const m = pageModel(props);
  const StylePage = m.style === "classic" ? null : STYLE_PAGES[m.style];
  if (StylePage) return <StylePage m={m} />;
  return <ClassicPage m={m} />;
}

function ClassicPage({ m }: { m: ReturnType<typeof pageModel> }) {
  const { content, preview, slug, tagCode, check, sections, buttons, contact, jumpLinks } = m;
  const { hero } = content;
  const heroImage = m.productImage?.src ?? null;
  const logo = m.logo;

  return (
    <div style={m.themeStyle} className="min-h-dvh bg-[var(--lp-page)] text-ink sm:py-8">
      {!preview && slug && <ClickTracker slug={slug} tagCode={tagCode} />}
      {preview && (
        <div className="sticky top-0 z-40 bg-amber-300 px-4 py-1.5 text-center text-xs font-semibold text-amber-950">
          Preview: this is how consumers will see the page
        </div>
      )}
      <main className="mx-auto max-w-xl overflow-hidden pb-12 sm:rounded-[2rem] sm:bg-[var(--lp-page)] sm:shadow-[0_30px_80px_-30px_rgb(0_0_0/0.35)] sm:ring-1 sm:ring-black/5">
        <header className="relative isolate overflow-hidden bg-[image:var(--lp-hero)] text-[var(--lp-on-primary)]">
          <Ridges />
          {tagCode && (
            <p className="flex animate-rise justify-center px-6 pt-5">
              <span className="inline-flex items-center gap-2 rounded-full bg-black/20 py-1 pr-3.5 pl-1 text-[12px] font-medium ring-1 ring-white/15 backdrop-blur-sm ring-inset">
                <NfcSticker className="h-6 w-6" label="" />
                You tapped the sticker on this {m.noun}
              </span>
            </p>
          )}
          <div className="flex animate-rise items-center justify-center px-6 pt-8">
            {logo ? (
              <img src={logo} alt={hero.brand} className="h-11 w-auto object-contain" />
            ) : (
              <p className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-[0.32em] text-[var(--lp-accent)]">
                <span aria-hidden="true" className="h-px w-7 bg-current opacity-70" />
                {hero.brand}
                <span aria-hidden="true" className="h-px w-7 bg-current opacity-70" />
              </p>
            )}
          </div>
          {heroImage &&
            (m.productStandsFree ? (
              <img
                src={heroImage}
                alt={hero.title}
                fetchPriority="high"
                className="relative mx-auto mt-6 max-h-[52vh] w-full animate-rise object-contain drop-shadow-[0_24px_30px_rgb(0_0_0/0.45)]"
              />
            ) : (
              // A brand's own photo: shown whole, with soft rounded corners. A cut-out product on a
              // see-through background still floats, because the corners only round the empty space.
              <img
                src={heroImage}
                alt={hero.title}
                fetchPriority="high"
                className="relative mx-auto mt-6 block h-auto max-h-[56vh] w-auto max-w-[calc(100%-2.5rem)] animate-rise rounded-[1.5rem] object-contain drop-shadow-[0_20px_24px_rgb(0_0_0/0.4)]"
              />
            ))}
          <div className={`animate-rise px-6 text-center [animation-delay:80ms] ${heroImage ? "pt-4 pb-24" : "pt-10 pb-24"}`}>
            <h1 className={`${heading} text-[2.75rem] leading-[1.02] tracking-[-0.02em] sm:text-6xl`}>{hero.title}</h1>
            {hero.subtitle && (
              <p className="mx-auto mt-5 inline-flex rounded-full bg-[var(--lp-on-primary)]/10 px-4 py-1.5 text-sm font-medium ring-1 ring-[var(--lp-on-primary)]/15 backdrop-blur-sm ring-inset">
                {hero.subtitle}
              </p>
            )}
            {hero.price?.trim() && (
              <p className="mt-5 flex flex-col items-center">
                <span className={`${heading} text-[2.1rem] leading-none text-[var(--lp-accent)]`}>{hero.price}</span>
                <span className="mt-2 text-[11px] font-semibold uppercase tracking-[0.2em] opacity-75">
                  {hero.priceNote?.trim() || "Suggested retail price"}
                </span>
              </p>
            )}
            {(hero.sizes ?? []).some((v) => v.trim()) && (
              <ul aria-label="Sizes" className="mt-4 flex flex-wrap justify-center gap-2">
                {(hero.sizes ?? [])
                  .filter((v) => v.trim())
                  .map((size, i) => (
                    <li key={i} className="rounded-full px-3 py-1 text-[13px] font-semibold ring-1 ring-[var(--lp-on-primary)]/35 ring-inset">
                      {size.trim()}
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </header>

        {buttons.length > 0 && (
          <div className="relative z-10 -mt-8 animate-rise space-y-3 px-5 [animation-delay:160ms]">
            {buttons.map((button, i) => (
              <ActionLink key={i} button={button} />
            ))}
          </div>
        )}
        {contact && (
          <p className={`relative z-10 animate-rise px-5 text-center [animation-delay:200ms] ${buttons.length ? "mt-4" : "-mt-6"}`}>
            <a
              href={contact.href}
              data-kind={contact.kind}
              {...(isExternal(contact.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className="inline-flex items-center gap-2 rounded-full bg-white px-4 py-2 text-[14px] font-semibold text-[var(--lp-primary)] shadow-sm ring-1 ring-black/[0.06] transition active:scale-[0.985]"
            >
              {contact.kind === "phone" ? <PhoneIcon className="h-4 w-4" /> : <MailIcon className="h-4 w-4" />}
              {contact.label.trim() || "Contact us"}
            </a>
          </p>
        )}

        <GenuineCard check={check} brand={hero.brand} noun={m.noun} />

        {jumpLinks.length > 2 && <JumpNav links={jumpLinks} />}

        <div className="mt-6 space-y-4 px-4 sm:px-5">
          {sections.map((section) => (
            <SectionCard key={section.id} section={section} preview={preview} />
          ))}

          {content.optin.enabled && (
            <section
              id="register"
              className="reveal relative scroll-mt-6 overflow-hidden rounded-[1.75rem] bg-white p-6 text-center shadow-[0_1px_2px_rgb(0_0_0/0.04),0_12px_32px_-12px_rgb(0_0_0/0.12)] ring-2 ring-[var(--lp-accent)] sm:p-8"
            >
              <div
                aria-hidden="true"
                className="absolute inset-x-0 top-0 h-28 bg-[radial-gradient(70%_100%_at_50%_0%,var(--lp-accent-soft),transparent)]"
              />
              <span className="relative mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--lp-accent)] text-[var(--lp-on-accent)] shadow-lg shadow-black/10">
                <GiftIcon className="h-6 w-6" />
              </span>
              <h2 className={`${heading} relative mt-4 text-[1.75rem] leading-tight tracking-[-0.01em]`}>{content.optin.headline}</h2>
              <p className="relative mx-auto mt-2 mb-6 max-w-sm text-muted">{content.optin.prompt}</p>
              <div className="relative text-left">
                <OptinForm optin={content.optin} slug={slug} tagCode={tagCode} preview={preview} />
              </div>
            </section>
          )}
        </div>

        <aside className="mx-4 mt-8 flex items-center gap-4 rounded-[1.75rem] bg-white p-5 shadow-[0_1px_2px_rgb(0_0_0/0.04),0_8px_24px_-12px_rgb(0_0_0/0.08)] ring-1 ring-black/[0.04] sm:mx-5">
          <NfcSticker className="h-16 w-16 shrink-0" label="TAP" />
          <p className="text-[15px] leading-snug text-ink/80">
            <span className="block font-semibold text-ink">Tap the sticker any time</span>
            Hold your phone to the round sticker on the product to come back to this page.
          </p>
        </aside>

        <footer className="mt-12 space-y-4 px-6 text-center text-xs text-muted">
          {content.disclaimer && <p>{content.disclaimer}</p>}
          <a
            href={SITE.url}
            className="inline-flex items-center gap-2 rounded-full bg-white px-3 py-1.5 font-medium text-ink/70 shadow-sm ring-1 ring-black/5 transition hover:text-ink"
          >
            <LogoMark className="h-4 w-4 text-[#14213d]" />
            Powered by <span className="font-semibold text-ink">{SITE.name}</span>
          </a>
        </footer>
      </main>
    </div>
  );
}
