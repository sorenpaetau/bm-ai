/* eslint-disable @next/next/no-img-element -- brand images live on arbitrary hosts; plain <img> keeps pages light. */
import type { CSSProperties } from "react";
import {
  CalendarIcon,
  CheckIcon,
  ForkIcon,
  GiftIcon,
  ListIcon,
  LogoMark,
  MailIcon,
  PhoneIcon,
  PinIcon,
  ShieldIcon,
  SparkIcon,
  WineIcon,
} from "@/components/icons";
import { NfcSticker } from "@/components/tap-art";
import { SITE } from "@/lib/site";
import { ClickTracker } from "../click-tracker";
import { readableInk, safeColor, scanSummary, shortDate } from "../helpers";
import { OptinForm } from "../optin-form";
import type { JumpLink, PageModel, QuickButton } from "../page-model";
import { buttonIcons, externalProps, Seal } from "../parts";
import { CHIPS, display, FromWebsite, PostcardSection, scrollMt, TINTS, warm } from "./postcard-sections";

// The Postcard page style (src/lib/page-styles.ts): bright and swipeable, for approachable everyday wines.
// A clean white page in bold, friendly type. Card 1 is a tall rounded photo card of the place with the
// bottle standing in it, the wine's name, region and price; right under it the essentials (grape, region,
// vintage, pairing, "tastes like") as chunky tiles and chips, so the first screen answers what shoppers
// look for (research, Dec 2026: 63% never scroll past the top). The page then flows down, with rows of
// cards to swipe inside it, and a sticky row of jump chips.
//
// Server component, CSS and inline SVG only. Colours come from the brand (--lp-*), plus a few tints and
// inks worked out from them (--pc-*, see postcardVars).

/**
 * The Postcard's own tints and inks, worked out from the brand's two colours so that a light brand
 * colour (cream, blush) and a dark one (wine, forest) both read well: a light colour needs a stronger
 * tint to show on white, and is darkened before it is used for text on white.
 */
function postcardVars(theme: PageModel["content"]["theme"]): CSSProperties {
  const lightPrimary = readableInk(safeColor(theme.primary, "#5b1a2b")) !== "#ffffff";
  const lightAccent = readableInk(safeColor(theme.accent, "#c9a227")) !== "#ffffff";
  return {
    // Postcard's type is its own: bold, friendly Inter, whatever heading font the brand picked for the
    // other styles. The shared blocks (fact tiles, clubs, events) follow it through this variable.
    "--lp-heading-font": "var(--font-inter)",
    "--pc-p-tint": `color-mix(in oklab, var(--lp-primary) ${lightPrimary ? 34 : 10}%, white)`,
    "--pc-a-tint": `color-mix(in oklab, var(--lp-accent) ${lightAccent ? 20 : 13}%, white)`,
    "--pc-p-deep": "color-mix(in oklab, var(--lp-primary) 70%, black)",
    "--pc-ink": lightPrimary ? "color-mix(in oklab, var(--lp-primary) 36%, #1c1917)" : "color-mix(in oklab, var(--lp-primary) 90%, black)",
  } as CSSProperties;
}

/** The swipe hint's nudge, and the heavy weight for the shared blocks' headings (they set no weight of their own). */
const STYLES =
  "@keyframes pc-nudge{0%,100%{transform:translateX(0)}50%{transform:translateX(3px)}}" +
  '.bm-postcard [class*="lp-heading-font"]{font-weight:760;letter-spacing:-0.025em}';

export function PostcardPage({ m }: { m: PageModel }) {
  const { content, preview, slug, tagCode } = m;
  return (
    <div style={{ ...m.themeStyle, ...postcardVars(content.theme) }} className="bm-postcard min-h-dvh bg-white text-ink sm:bg-[var(--lp-page)] sm:py-8">
      <style href="bm-postcard" precedence="medium">
        {STYLES}
      </style>
      {!preview && slug && <ClickTracker slug={slug} tagCode={tagCode} />}
      {preview && (
        <div className="sticky top-0 z-40 bg-amber-300 px-4 py-1.5 text-center text-xs font-semibold text-amber-950">
          Preview: this is how consumers will see the page
        </div>
      )}
      <main className="mx-auto max-w-xl overflow-clip bg-white pb-10 sm:rounded-[2.25rem] sm:shadow-[0_30px_80px_-30px_rgb(0_0_0/0.35)] sm:ring-1 sm:ring-black/5">
        <Hero m={m} />
        <Essentials m={m} />
        <QuickButtons m={m} />
        <Genuine m={m} />
        {m.jumpLinks.length > 1 && <JumpRow links={m.jumpLinks} preview={preview} />}

        <div className="mt-10 space-y-14">
          {m.sections.map((section) => (
            <PostcardSection key={section.id} section={section} preview={preview} shownAtTop={m.wineLine} />
          ))}
          {content.optin.enabled && <Register m={m} />}
        </div>

        <aside className="mx-3 mt-10 flex items-center gap-4 rounded-[28px] bg-[var(--pc-p-tint)] p-5">
          <NfcSticker className="h-16 w-16 shrink-0" label="TAP" />
          <p className="text-[15px] leading-snug text-ink/80">
            <span className="block text-[16px] font-extrabold tracking-[-0.02em] text-ink">Tap the sticker any time</span>
            Hold your phone to the round sticker on the product to come back to this page.
          </p>
        </aside>

        <footer className="mt-10 space-y-4 px-6 text-center text-xs text-muted">
          {content.disclaimer && <p>{content.disclaimer}</p>}
          <a
            href={SITE.url}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-3.5 font-medium text-ink/70 shadow-sm ring-1 ring-black/[0.07] transition hover:text-ink"
          >
            <LogoMark className="h-4 w-4 text-[#14213d]" />
            Powered by <span className="font-semibold text-ink">{SITE.name}</span>
          </a>
        </footer>
      </main>
    </div>
  );
}

/** Headline size by length, so a 60-character name still wraps into a tidy block. */
function titleSize(title: string) {
  if (title.length > 60) return "text-[1.8rem] leading-[1.02]";
  if (title.length > 40) return "text-[2.1rem] leading-[1]";
  if (title.length > 22) return "text-[2.5rem] leading-[0.98]";
  return "text-[2.85rem] leading-[0.96]";
}

/**
 * Card 1: a tall rounded photo card of the place with the bottle standing in its lower part, fading into
 * a block of the brand colour that carries the name, region, price and sizes. Without a photo of the
 * place, the card is the brand colour with a soft postmark pattern.
 */
function Hero({ m }: { m: PageModel }) {
  const { hero } = m.content;
  const photo = m.backdrop;
  const bottle = m.productImage;
  const title = hero.title.trim();
  const price = hero.price?.trim();
  const sizes = (hero.sizes ?? []).map((s) => s.trim()).filter(Boolean);
  const fromSite = m.preview ? [photo?.source, bottle?.source].filter(Boolean).length : 0;

  return (
    <header className="px-3 pt-3">
      <div className="relative isolate overflow-hidden rounded-[28px] bg-[var(--lp-primary)] text-[var(--lp-on-primary)] shadow-[0_24px_50px_-30px_rgb(0_0_0/0.6)]">
        {!photo && <HeroPattern brand={m.brand} />}
        {/* The stage: the photo of the place, with the bottle standing in it. */}
        <div className="relative">
          {photo && (
            <>
              <img
                src={photo.src}
                alt={photo.alt}
                fetchPriority="high"
                decoding="async"
                className="absolute inset-0 -z-20 h-full w-full object-cover object-[50%_60%]"
              />
              <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-10 h-32 bg-[linear-gradient(to_bottom,rgb(0_0_0/0.4),transparent)]" />
            </>
          )}
          <div className="flex min-h-[3.75rem] flex-wrap items-start gap-2 px-4 pt-4">
            {m.tagCode && (
              <p
                className={`inline-flex motion-safe:animate-rise items-center gap-2 rounded-full py-1 pr-3.5 pl-1 text-[12.5px] font-semibold ring-1 backdrop-blur-md ring-inset ${
                  photo
                    ? "bg-black/40 text-white ring-white/20"
                    : "bg-[var(--lp-on-primary)]/12 text-[var(--lp-on-primary)] ring-[var(--lp-on-primary)]/20"
                }`}
              >
                <NfcSticker className="h-6 w-6" label="" />
                You tapped the sticker on this {m.noun}
              </p>
            )}
            {fromSite > 0 && <FromWebsite many={fromSite > 1} />}
          </div>

          {bottle ? (
            <div className="relative z-10 -mb-4 flex h-[clamp(13rem,33svh,17.5rem)] motion-safe:animate-rise items-end justify-center px-8">
              <span aria-hidden="true" className="absolute bottom-2 left-1/2 h-5 w-28 -translate-x-1/2 rounded-[50%] bg-black/45 blur-md" />
              <img
                src={bottle.src}
                alt={bottle.alt}
                fetchPriority="high"
                className={
                  m.productStandsFree
                    ? "relative h-full w-auto max-w-full object-contain drop-shadow-[0_18px_22px_rgb(0_0_0/0.4)]"
                    : "relative h-full w-auto max-w-full rounded-[20px] object-contain shadow-[0_18px_36px_-12px_rgb(0_0_0/0.55)]"
                }
              />
            </div>
          ) : (
            <div aria-hidden="true" className={photo ? "h-52" : "h-28"} />
          )}
        </div>

        <div className={`relative px-5 pt-4 pb-5 ${photo ? "bg-[var(--lp-primary)]" : ""}`}>
          {photo && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-full -z-10 h-28 bg-[linear-gradient(to_top,var(--lp-primary),color-mix(in_oklab,var(--lp-primary)_60%,transparent)_40%,transparent)]"
            />
          )}
          <div className="motion-safe:animate-rise [animation-delay:80ms]">
            {m.logo ? (
              <img src={m.logo} alt={hero.brand} decoding="async" className="h-9 w-auto max-w-[11rem] object-contain object-left" />
            ) : (
              <p className="text-[12px] font-bold tracking-[0.2em] uppercase opacity-85">{hero.brand}</p>
            )}
            <h1 className={`mt-2 break-words font-black tracking-[-0.045em] ${titleSize(title)}`}>{title}</h1>
            {hero.subtitle?.trim() && (
              <p className="mt-3 flex items-center gap-1.5 text-[16px] font-semibold opacity-90">
                <PinIcon className="h-4 w-4 shrink-0" />
                {hero.subtitle}
              </p>
            )}
            {(price || sizes.length > 0) && (
              <div className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2.5">
                {price && (
                  <p className="flex items-center gap-2.5">
                    <span className="rounded-full bg-[var(--lp-accent)] px-4 py-1.5 text-[1.4rem] leading-tight font-extrabold tracking-[-0.02em] tabular-nums text-[var(--lp-on-accent)] shadow-[0_8px_18px_-10px_rgb(0_0_0/0.6)]">
                      {price}
                    </span>
                    <span className="max-w-[9.5rem] text-[12px] leading-tight font-medium opacity-85">
                      {hero.priceNote?.trim() || "Suggested retail price"}
                    </span>
                  </p>
                )}
                {sizes.length > 0 && (
                  <ul aria-label="Sizes" className="flex flex-wrap gap-1.5">
                    {sizes.map((size, i) => (
                      <li key={i} className="rounded-full px-3 py-1 text-[13px] font-bold ring-[1.5px] ring-[var(--lp-on-primary)]/40 ring-inset">
                        {size}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}

/** The no-photo card: soft light from the corners and a postmark with the brand's name, in its own colours. */
function HeroPattern({ brand }: { brand: string }) {
  const ring = brand.toUpperCase().slice(0, 34);
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10">
      <div className="absolute inset-0 bg-[radial-gradient(110%_65%_at_10%_0%,color-mix(in_oklab,var(--lp-primary)_70%,white),transparent_65%),radial-gradient(70%_45%_at_100%_18%,color-mix(in_oklab,var(--lp-accent)_32%,transparent),transparent_70%)]" />
      <svg viewBox="0 0 260 200" className="absolute -top-1 -right-6 h-48 w-[15.5rem] text-[var(--lp-on-primary)] opacity-[0.16]">
        <defs>
          <path id="pc-postmark" d="M170 100 m-52 0 a52 52 0 1 1 104 0 a52 52 0 1 1 -104 0" />
        </defs>
        <circle cx="170" cy="100" r="66" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="170" cy="100" r="40" fill="none" stroke="currentColor" strokeWidth="1.5" />
        <text fill="currentColor" fontFamily="ui-sans-serif, system-ui, sans-serif" fontSize="11" fontWeight="800" letterSpacing="3">
          <textPath href="#pc-postmark">{`${ring} · ${ring} · `}</textPath>
        </text>
        <g fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round">
          {[70, 88, 106, 124].map((y) => (
            <path key={y} d={`M0 ${y} q12 -9 24 0 t24 0 t24 0 t24 0`} />
          ))}
        </g>
      </svg>
      <div className="absolute inset-0 bg-[radial-gradient(currentColor_1px,transparent_1.6px)] bg-[length:16px_16px] text-[var(--lp-on-primary)] opacity-[0.08] [mask-image:linear-gradient(to_bottom,black,transparent_85%)]" />
    </div>
  );
}

const FACT_ICONS: Array<[RegExp, typeof WineIcon]> = [
  [/grape|variet/i, WineIcon],
  [/region|appellation/i, PinIcon],
  [/vintage/i, CalendarIcon],
  [/pairing/i, ForkIcon],
  [/style/i, SparkIcon],
];

/** Right under card 1: grape, region, vintage, pairing as chunky tiles, and what it tastes like. */
function Essentials({ m }: { m: PageModel }) {
  const { keyFacts, tastes, wineLine } = m;
  if (!keyFacts.length && !tastes.length && !wineLine) return null;
  // A checkerboard of the two tints: 1 and 4 primary, 2 and 3 accent.
  const tint = (i: number) => TINTS[i === 1 || i === 2 ? 1 : 0];
  return (
    <section aria-label="The essentials" className="px-3 pt-3">
      {wineLine && <p className={`px-2 pt-1.5 text-[1.2rem] leading-snug text-[var(--pc-ink)] ${display}`}>{wineLine}</p>}
      {keyFacts.length > 0 && (
        <dl className={`grid grid-cols-2 gap-2 ${wineLine ? "mt-2.5" : ""}`}>
          {keyFacts.map((fact, i) => {
            const Icon = FACT_ICONS.find(([re]) => re.test(fact.label))?.[1] ?? ListIcon;
            const wide = keyFacts.length % 2 === 1 && i === keyFacts.length - 1;
            return (
              <div key={fact.label} className={`flex flex-col gap-2 rounded-[22px] p-3.5 ${tint(i)} ${wide ? "col-span-2" : ""}`}>
                <dt className="flex items-center gap-2 text-[11.5px] font-bold tracking-[0.1em] text-muted uppercase">
                  <span
                    aria-hidden="true"
                    className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-[var(--lp-primary)] text-[var(--lp-on-primary)]"
                  >
                    <Icon className="h-3.5 w-3.5" />
                  </span>
                  {fact.label}
                </dt>
                <dd className="text-[15px] leading-snug font-bold tracking-[-0.01em] text-ink">{fact.value}</dd>
              </div>
            );
          })}
        </dl>
      )}
      {tastes.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-1.5 px-1">
          <p className={`mr-1 text-[18px] text-ink ${warm}`}>Tastes like</p>
          <ul className="contents">
            {tastes.map((taste, i) => (
              <li key={i} className={`rounded-full px-3.5 py-1.5 text-[14px] font-bold tracking-[-0.01em] ${CHIPS[i % CHIPS.length]}`}>
                {taste}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

/** The big quick buttons ("Go to webstore", "Go to website") and the small "Contact us" link. */
function QuickButtons({ m }: { m: PageModel }) {
  const { buttons, contact } = m;
  if (!buttons.length && !contact) return null;
  // Two short labels sit side by side; anything else stacks.
  const pair = buttons.length === 2 && buttons.every((b) => b.label.trim().length <= 15);
  return (
    <div className="px-3 pt-5">
      {buttons.length > 0 && (
        <div className={pair ? "grid grid-cols-2 gap-2" : "space-y-2"}>
          {buttons.map((button, i) => (
            <BigButton key={i} button={button} />
          ))}
        </div>
      )}
      {contact && (
        <p className="mt-3 text-center">
          <a
            href={contact.href}
            data-kind={contact.kind}
            {...externalProps(contact.href)}
            className="inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[14px] font-bold text-[var(--pc-ink)] ring-1 ring-black/10 transition ring-inset active:scale-[0.97]"
          >
            {contact.kind === "phone" ? <PhoneIcon className="h-4 w-4" /> : <MailIcon className="h-4 w-4" />}
            {contact.label.trim() || "Contact us"}
          </a>
        </p>
      )}
    </div>
  );
}

function BigButton({ button }: { button: QuickButton }) {
  const Icon = buttonIcons[button.kind];
  const look =
    button.style === "primary"
      ? "bg-[var(--lp-accent)] text-[var(--lp-on-accent)] shadow-[0_12px_24px_-14px_rgb(0_0_0/0.55)]"
      : "bg-[var(--pc-p-tint)] text-[var(--pc-ink)] ring-[1.5px] ring-[var(--lp-primary)]/25 ring-inset";
  return (
    <a
      href={button.href}
      data-kind={button.kind}
      {...externalProps(button.href)}
      className={`flex min-h-14 items-center justify-center gap-2 rounded-full px-4 py-3 text-center text-[15.5px] leading-tight font-bold tracking-[-0.01em] transition hover:brightness-105 active:scale-[0.98] ${look}`}
    >
      <Icon className="h-5 w-5 shrink-0" />
      {button.label}
    </a>
  );
}

/** The "Genuine product" check, as a crisp verified card (same words as the classic page). */
function Genuine({ m }: { m: PageModel }) {
  const { check, brand, noun } = m;
  if (check.status === "none") {
    return (
      <p className="reveal mx-3 mt-5 flex items-center gap-3 rounded-[22px] bg-[var(--pc-p-tint)] px-4 py-3.5 text-[13.5px] leading-snug text-ink/80">
        <ShieldIcon className="h-5 w-5 shrink-0 text-[var(--pc-ink)]" />
        <span>
          <span className="font-bold text-ink">Official {brand} page.</span> To check that your {noun} is genuine, tap the sticker on it.
        </span>
      </p>
    );
  }

  if (check.status === "unmatched") {
    return (
      <section aria-label="Genuine product check" className="mx-3 mt-5 flex gap-4 rounded-[28px] bg-amber-50 p-5 text-amber-950 ring-1 ring-amber-300">
        <ShieldIcon className="mt-0.5 h-7 w-7 shrink-0 text-amber-600" />
        <div>
          <h2 className="text-[17px] font-extrabold tracking-[-0.02em]">We couldn&apos;t confirm this {noun}</h2>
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
    <section
      aria-label="Genuine product certificate"
      className="reveal mx-3 mt-5 overflow-hidden rounded-[28px] bg-white shadow-[0_14px_34px_-22px_rgb(0_0_0/0.35)] ring-1 ring-black/[0.08]"
    >
      <div className="flex items-center gap-4 bg-[var(--pc-a-tint)] px-5 py-4">
        <Seal className="h-14 w-14 shrink-0" />
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[10.5px] font-bold tracking-[0.12em] text-[var(--pc-ink)] uppercase">
            <CheckIcon className="h-3.5 w-3.5" />
            Certificate of authenticity
          </p>
          <h2 className="mt-1.5 text-[1.3rem] leading-tight font-extrabold tracking-[-0.03em]">Genuine {brand} product</h2>
        </div>
      </div>
      <div className="px-5 pt-4 pb-5">
        <p className="text-[15px] leading-snug text-ink/80">
          You just tapped the sticker on this {noun}, and {SITE.logoName} confirmed it is registered to {brand}.
        </p>
        <dl className="mt-4 grid grid-cols-3 gap-2 text-center">
          {facts.map((f) => (
            <div key={f.label} className="rounded-[18px] bg-[var(--pc-p-tint)] px-2 py-3">
              <dt className="text-[10px] font-bold tracking-[0.1em] text-muted uppercase">{f.label}</dt>
              <dd className="mt-1 text-[13.5px] leading-tight font-bold text-ink">{f.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-3 text-[12.5px] leading-snug text-muted">
          Stickers can be copied, so check the history: if you bought this new but the sticker has been checked many times, ask the seller or
          contact {brand}.
        </p>
      </div>
    </section>
  );
}

/** A sticky row of jump chips: swipe it sideways, tap to jump. */
function JumpRow({ links, preview }: { links: JumpLink[]; preview: boolean }) {
  return (
    <nav
      aria-label="On this page"
      className={`sticky ${preview ? "top-7" : "top-0"} z-30 mt-6 border-b border-black/[0.06] bg-white/85 backdrop-blur-lg`}
    >
      <ul className="flex snap-x gap-2 overflow-x-auto scroll-px-3 py-2.5 pr-12 pl-3 [mask-image:linear-gradient(to_right,black_85%,transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {links.map(({ href, label, Icon }) => (
          <li key={href} className="shrink-0 snap-start">
            <a
              href={href}
              className="flex h-11 items-center gap-2 rounded-full bg-[var(--pc-p-tint)] pr-4 pl-1.5 text-[14px] font-bold whitespace-nowrap text-ink ring-1 ring-[var(--lp-primary)]/10 transition ring-inset active:scale-[0.96]"
            >
              <span className="grid h-8 w-8 place-items-center rounded-full bg-[var(--lp-primary)] text-[var(--lp-on-primary)]">
                <Icon className="h-4 w-4" />
              </span>
              {label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** The sign-up box: a bright card in the accent tint with a bold headline. The form is the shared one. */
function Register({ m }: { m: PageModel }) {
  const { optin } = m.content;
  return (
    <section
      id="register"
      aria-labelledby="pc-register"
      className={`reveal relative mx-3 ${scrollMt(m.preview)} overflow-hidden rounded-[28px] bg-[var(--pc-a-tint)] px-5 pt-6 pb-5`}
    >
      <svg aria-hidden="true" viewBox="0 0 120 120" className="absolute -top-8 -right-8 h-40 w-40 text-[var(--lp-accent)] opacity-35">
        <circle cx="60" cy="60" r="58" fill="currentColor" opacity="0.35" />
        <circle cx="60" cy="60" r="38" fill="currentColor" opacity="0.5" />
      </svg>
      <span className="relative grid h-12 w-12 place-items-center rounded-full bg-[var(--lp-accent)] text-[var(--lp-on-accent)] shadow-[0_10px_20px_-10px_rgb(0_0_0/0.5)]">
        <GiftIcon className="h-6 w-6" />
      </span>
      <h2 id="pc-register" className="relative mt-4 text-[2.05rem] leading-[1] font-black tracking-[-0.045em]">
        {optin.headline}
      </h2>
      <p className="relative mt-2.5 text-[16px] leading-snug text-ink/75">{optin.prompt}</p>
      <div className="relative mt-5 rounded-[22px] bg-white p-4 shadow-[0_1px_2px_rgb(0_0_0/0.05)]">
        <OptinForm optin={optin} slug={m.slug} tagCode={m.tagCode} preview={m.preview} />
      </div>
    </section>
  );
}
