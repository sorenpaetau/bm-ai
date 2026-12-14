/* eslint-disable @next/next/no-img-element -- brand images live on arbitrary hosts; plain <img> keeps pages light. */
import { Fragment, type CSSProperties } from "react";
import { GiftIcon, LogoMark, MailIcon, PhoneIcon } from "@/components/icons";
import { NfcSticker } from "@/components/tap-art";
import { SITE } from "@/lib/site";
import { ClickTracker } from "../click-tracker";
import { isExternal } from "../helpers";
import { OptinForm } from "../optin-form";
import type { PageModel, QuickButton } from "../page-model";
import { buttonIcons, heading } from "../parts";
import { CellarGenuine, CellarJumpNav, CellarSection, Ornament, Rule, serif, SourceTag, SpecList } from "./cellar-parts";

// The Cellar page style (src/lib/page-styles.ts): dark and dramatic like a candle-lit barrel room, but
// quiet. For red wines and premium bottles (research, Dec 2026: dark looks lift reds only, and premium
// pages must stay restrained: muted colours, serif type, lots of space). The bottle stands in a soft
// pool of light on a near-black page warmed with the brand's colour; the brand's accent becomes fine
// gold hairlines. Same content as every other style (pageModel); only the look differs.
//
// Server component, CSS and inline SVG only, so it stays fast on a phone over cellular.

/**
 * The style's colours, worked out from the brand's two colours on the page's outer element (which also
 * carries m.themeStyle, so var(--lp-primary) and var(--lp-accent) are the brand's own here).
 */
const CELLAR_VARS = {
  "--cl-ivory": "#f3ebdd",
  "--cl-bg": "color-mix(in oklab, var(--lp-primary) 12%, #0c0908)",
  "--cl-deep": "color-mix(in oklab, var(--lp-primary) 7%, #050404)",
  "--cl-raise": "color-mix(in oklab, var(--lp-primary) 14%, #1b1512)",
  "--cl-text": "color-mix(in oklab, #f3ebdd 86%, var(--cl-bg))",
  "--cl-dim": "color-mix(in oklab, #f3ebdd 66%, var(--cl-bg))",
  "--cl-on-gold": "#17120f",
  "--cl-line": "color-mix(in oklab, var(--cl-gold) 42%, transparent)",
  "--cl-hair": "color-mix(in oklab, var(--cl-gold) 20%, transparent)",
  "--cl-gold-soft": "color-mix(in oklab, var(--cl-gold) 14%, transparent)",
  "--cl-glow": "color-mix(in oklab, var(--lp-primary) 50%, var(--cl-gold))",
} as CSSProperties;

/**
 * The brand's accent as a light "gold" that always reads on the dark page: the accent itself, lifted to
 * at least 76% lightness where the browser can (else mixed with ivory). A dark accent loses colour as
 * it is lifted, so a deep red becomes a dusty rose rather than a loud salmon. A class, not inline
 * style, so the @supports upgrade can apply.
 */
const GOLD =
  "[--cl-gold:color-mix(in_oklab,var(--lp-accent)_60%,#f3ebdd)] supports-[color:oklch(from_red_max(l,0.5)_calc(c*min(1,l/0.7))_h)]:[--cl-gold:oklch(from_var(--lp-accent)_max(l,0.76)_calc(min(c,0.13)*min(1,l/0.7))_h)]";

/**
 * Inside the page, the shared parts (../parts, the sign-up form, the map) read the brand colour
 * variables and the site's ink colours. Re-scoped here so they draw light on dark: "primary" text and
 * the accent become the lit gold, tints become faint ivory, and black hairlines become ivory ones.
 */
const CELLAR_SCOPE =
  "[--lp-primary:var(--cl-gold)] [--lp-on-primary:var(--cl-on-gold)] [--lp-accent:var(--cl-gold)] [--lp-on-accent:var(--cl-on-gold)] [--lp-accent-soft:var(--cl-gold-soft)] [--lp-tint:color-mix(in_oklab,var(--cl-ivory)_6%,transparent)] [--lp-page:var(--cl-bg)] [--lp-hero:linear-gradient(160deg,var(--cl-raise),var(--cl-bg))] [--ink:var(--cl-ivory)] [--muted:var(--cl-dim)] [--color-white:var(--cl-raise)] [--color-black:var(--cl-ivory)]";

export function CellarPage({ m }: { m: PageModel }) {
  const { content, preview, slug, tagCode, sections } = m;
  return (
    <div
      style={{ ...m.themeStyle, ...CELLAR_VARS }}
      className={`${GOLD} min-h-dvh bg-[var(--cl-deep)] text-[var(--cl-text)] sm:py-8`}
    >
      {!preview && slug && <ClickTracker slug={slug} tagCode={tagCode} />}
      {preview && (
        <div className="sticky top-0 z-40 bg-amber-300 px-4 py-1.5 text-center text-xs font-semibold text-amber-950">
          Preview: this is how consumers will see the page
        </div>
      )}
      <main
        className={`${CELLAR_SCOPE} relative mx-auto max-w-xl overflow-hidden bg-[var(--cl-bg)] pb-4 sm:rounded-[1.25rem] sm:shadow-[0_40px_120px_-40px_rgb(0_0_0/0.9)] sm:ring-1 sm:ring-[var(--cl-hair)]`}
      >
        <Hero m={m} />
        <Essentials m={m} />
        <QuickButtons m={m} />
        <CellarGenuine check={m.check} brand={m.brand} noun={m.noun} />
        {m.jumpLinks.length > 2 && <CellarJumpNav links={m.jumpLinks} />}

        {sections.map((section) => (
          <Fragment key={section.id}>
            <Ornament />
            <CellarSection section={section} m={m} />
          </Fragment>
        ))}

        {content.optin.enabled && (
          <>
            <Ornament />
            <Register m={m} />
          </>
        )}

        <aside className="mx-6 mt-14 flex items-center gap-4 border-y border-[var(--cl-hair)] py-5">
          <NfcSticker className="h-14 w-14 shrink-0" label="TAP" />
          <p className="text-[14.5px] leading-snug text-[var(--cl-dim)]">
            <span className={`${serif} mb-0.5 block text-[1.1rem] text-[var(--cl-ivory)]`}>Tap the sticker any time</span>
            Hold your phone to the round sticker on the {m.noun} to come back to this page.
          </p>
        </aside>

        <footer className="mt-10 space-y-4 px-6 pb-8 text-center text-[12px] leading-relaxed text-[var(--cl-dim)]">
          {content.disclaimer && <p>{content.disclaimer}</p>}
          <a
            href={SITE.url}
            className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[var(--cl-hair)] px-4 text-[var(--cl-dim)] transition hover:text-[var(--cl-ivory)]"
          >
            <LogoMark className="h-4 w-4 text-[#14213d]" />
            Powered by <span className="font-semibold text-[var(--cl-ivory)]">{SITE.name}</span>
          </a>
        </footer>
      </main>
    </div>
  );
}

/**
 * The first screen: the bottle spotlit in the middle of the dark, standing in a pool of light, with the
 * place's photo darkened far behind it; then the brand, the wine's name, region and price.
 */
function Hero({ m }: { m: PageModel }) {
  const { hero } = m.content;
  const product = m.productImage;
  const price = hero.price?.trim();
  const sizes = (hero.sizes ?? []).map((s) => s.trim()).filter(Boolean);
  const titleSize = hero.title.length > 56 ? "text-[1.85rem]" : hero.title.length > 30 ? "text-[2.2rem]" : "text-[2.55rem]";
  const { italic } = heroLines(m);
  const rise = "animate-rise motion-reduce:animate-none";

  return (
    // Not clipped here: the glows fade out past the header's edge (the page itself clips at the sides).
    <header className="relative isolate px-6 pt-5 text-center">
      {m.backdrop && (
        <div aria-hidden="true" className="absolute inset-x-0 top-0 -z-20 h-[33rem] overflow-hidden">
          <img
            src={m.backdrop.src}
            alt=""
            loading="lazy"
            decoding="async"
            className="h-full w-full scale-105 object-cover opacity-45 blur-[3px] brightness-50 saturate-[0.7] sepia-[0.2]"
          />
          <div className="absolute inset-0 bg-[linear-gradient(to_bottom,color-mix(in_oklab,var(--cl-bg)_55%,transparent)_0%,transparent_30%,color-mix(in_oklab,var(--cl-bg)_40%,transparent)_60%,var(--cl-bg)_100%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(75%_60%_at_50%_45%,transparent_30%,var(--cl-bg)_100%)]" />
        </div>
      )}
      {/* Beside the bottle, over the darkened place photo it belongs to. */}
      {m.preview && m.backdrop?.source && <SourceTag className="top-[14rem] left-3 max-w-[8rem]" />}

      {/* A faint cone of light from above, softened with a blur. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 -z-10 h-[30rem] blur-2xl">
        <div className="mx-auto h-full w-[22rem] bg-[linear-gradient(to_bottom,color-mix(in_oklab,var(--cl-ivory)_15%,transparent),transparent_80%)] [clip-path:polygon(40%_0,60%_0,100%_100%,0_100%)]" />
      </div>

      {m.tagCode && (
        <p className={`flex justify-center ${rise}`}>
          <span className="inline-flex items-center gap-2 rounded-full bg-black/30 py-1 pr-3.5 pl-1 text-[12px] font-medium text-[var(--cl-text)] ring-1 ring-[var(--cl-hair)] ring-inset">
            <NfcSticker className="h-6 w-6" label="" />
            You tapped the sticker on this {m.noun}
          </span>
        </p>
      )}

      <div className={`flex items-center justify-center ${m.tagCode ? "pt-5" : "pt-4"} ${rise}`}>
        {m.logo ? (
          // A fine ivory halo keeps a dark logo readable on the dark page; a light logo is unchanged.
          <img
            src={m.logo}
            alt={hero.brand}
            loading="lazy"
            decoding="async"
            className="h-10 w-auto max-w-[70%] object-contain [filter:drop-shadow(0_0_0.6px_rgb(243_235_221/0.95))_drop-shadow(0_0_10px_rgb(243_235_221/0.3))]"
          />
        ) : (
          <p
            className={`flex items-center gap-4 text-[11px] leading-relaxed font-semibold text-[var(--cl-gold)] uppercase ${
              hero.brand.length > 20 ? "tracking-[0.2em]" : "tracking-[0.38em]"
            }`}
          >
            <Rule side="left" />
            {/* Letter-spacing also follows the last letter; the negative margin keeps the name centred. */}
            <span className={`text-balance ${hero.brand.length > 20 ? "-mr-[0.2em]" : "-mr-[0.38em]"}`}>{hero.brand}</span>
            <Rule side="right" />
          </p>
        )}
      </div>

      {product ? (
        <div className={`relative mx-auto mt-6 w-fit ${rise}`}>
          {/* The glow behind the bottle and the pool of light it stands in. */}
          <span
            aria-hidden="true"
            className="absolute top-[46%] left-1/2 -z-10 h-[25rem] w-[25rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--cl-glow)_72%,transparent),color-mix(in_oklab,var(--cl-glow)_24%,transparent)_48%,transparent)]"
          />
          <span
            aria-hidden="true"
            className="absolute -bottom-4 left-1/2 -z-10 h-9 w-[17rem] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--cl-gold)_30%,transparent),transparent)]"
          />
          <span
            aria-hidden="true"
            className="absolute -bottom-1.5 left-1/2 h-3.5 w-[78%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgb(0_0_0/0.85),transparent)]"
          />
          {m.productStandsFree ? (
            <img
              src={product.src}
              alt={product.alt}
              fetchPriority="high"
              className="relative block h-[min(31vh,16rem)] w-auto object-contain [filter:drop-shadow(0_0_1px_rgb(255_238_214/0.45))_drop-shadow(0_24px_22px_rgb(0_0_0/0.6))]"
            />
          ) : (
            // A brand's own photo, never cropped: shown whole, softly rounded, lit from behind.
            <img
              src={product.src}
              alt={product.alt}
              fetchPriority="high"
              className="relative block h-auto max-h-[min(34vh,17.5rem)] w-auto max-w-[min(17rem,calc(100vw-4rem))] rounded-[6px] object-contain [filter:drop-shadow(0_24px_22px_rgb(0_0_0/0.6))]"
            />
          )}
          {m.preview && product.source && <SourceTag className="-bottom-9 left-1/2 w-max -translate-x-1/2" />}
        </div>
      ) : (
        <div aria-hidden="true" className="pointer-events-none absolute top-10 left-1/2 -z-10 h-[24rem] w-[24rem] -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklab,var(--cl-glow)_42%,transparent),color-mix(in_oklab,var(--cl-glow)_12%,transparent)_55%,transparent)]" />
      )}

      <div className={`${product ? (m.preview && product.source ? "mt-14" : "mt-8") : "mt-12"} ${rise} [animation-delay:80ms]`}>
        <h1
          className={`${heading} ${titleSize} mx-auto max-w-[22ch] leading-[1.04] tracking-[-0.015em] break-words text-[var(--cl-ivory)] [font-variation-settings:'opsz'_144]`}
        >
          {hero.title}
        </h1>
        {italic && <p className={`${serif} mx-auto mt-2.5 max-w-[26ch] text-[1.2rem] leading-snug text-[var(--cl-text)] italic`}>{italic}</p>}
        {price && (
          <div className="mt-5">
            <p className="flex items-center justify-center gap-4">
              <span aria-hidden="true" className="h-px w-12 bg-[linear-gradient(to_left,var(--cl-line),transparent)]" />
              <span className={`${serif} text-[1.75rem] leading-none text-[var(--cl-gold)] tabular-nums`}>{price}</span>
              <span aria-hidden="true" className="h-px w-12 bg-[linear-gradient(to_right,var(--cl-line),transparent)]" />
            </p>
            <p className="mt-2.5 text-[10px] font-semibold tracking-[0.22em] text-[var(--cl-dim)] uppercase">
              {hero.priceNote?.trim() || "Suggested retail price"}
            </p>
          </div>
        )}
        {sizes.length > 0 && (
          <ul aria-label="Sizes" className={`flex flex-wrap justify-center gap-2 ${price ? "mt-4" : "mt-5"}`}>
            {sizes.map((size, i) => (
              <li key={i} className="rounded-[2px] border border-[var(--cl-line)] px-3 py-1 text-[12.5px] tracking-[0.06em] text-[var(--cl-text)]">
                {size}
              </li>
            ))}
          </ul>
        )}
      </div>
    </header>
  );
}

/**
 * The italic line under the wine's name: its subtitle (usually the region), or the wine's short line
 * ("Hillside Cabernet from Napa Valley") when that already says it. Otherwise the short line heads the
 * essentials below.
 */
function heroLines(m: PageModel): { italic: string; line: string } {
  const sub = m.content.hero.subtitle?.trim() ?? "";
  const wine = m.wineLine.trim();
  if (wine && (!sub || wine.toLowerCase().includes(sub.toLowerCase()))) return { italic: wine, line: "" };
  return { italic: sub, line: wine };
}

/** Right under the name, still on the first screen: what the wine is and what it tastes like. */
function Essentials({ m }: { m: PageModel }) {
  const { line } = heroLines(m);
  const rows: Array<{ label: string; value: string; italic?: boolean }> = m.keyFacts.map((f) => ({ label: f.label, value: f.value }));
  // Each flavour stays whole on a line, and a line never starts with a dot.
  if (m.tastes.length) rows.push({ label: "Tastes like", value: m.tastes.map((t) => t.replace(/ /g, "\u00a0")).join("\u00a0· "), italic: true });
  if (!line && rows.length === 0) return null;
  return (
    <div className="relative mx-6 mt-8 animate-rise [animation-delay:140ms] motion-reduce:animate-none">
      {line && (
        <p className={`${serif} mb-4 flex items-center justify-center gap-3 text-center text-[1.05rem] leading-snug text-[var(--cl-gold)] italic`}>
          {line}
        </p>
      )}
      <SpecList rows={rows} />
    </div>
  );
}

function QuickButtons({ m }: { m: PageModel }) {
  if (m.buttons.length === 0 && !m.contact) return null;
  const contact = m.contact;
  return (
    <div className="mx-6 mt-8 animate-rise space-y-3 [animation-delay:180ms] motion-reduce:animate-none">
      {m.buttons.map((button, i) => (
        <CellarButton key={i} button={button} />
      ))}
      {contact && (
        <p className="pt-1 text-center">
          <a
            href={contact.href}
            data-kind={contact.kind}
            {...(isExternal(contact.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
            className="inline-flex min-h-11 items-center gap-2 px-3 text-[14.5px] font-medium text-[var(--cl-text)] transition hover:text-[var(--cl-ivory)]"
          >
            {contact.kind === "phone" ? <PhoneIcon className="h-4 w-4 text-[var(--cl-gold)]" /> : <MailIcon className="h-4 w-4 text-[var(--cl-gold)]" />}
            <span className="border-b border-[var(--cl-line)] pb-0.5">{contact.label.trim() || "Contact us"}</span>
          </a>
        </p>
      )}
    </div>
  );
}

/** A quick button: the main one solid in the brand's (lit) accent, the others outlined in a gold hairline. */
function CellarButton({ button }: { button: QuickButton }) {
  const Icon = buttonIcons[button.kind];
  const look =
    button.style === "primary"
      ? "bg-[var(--lp-accent)] bg-[image:linear-gradient(180deg,rgb(255_255_255/0.18),transparent_55%)] text-[var(--lp-on-accent)] shadow-[0_18px_40px_-22px_color-mix(in_oklab,var(--cl-gold)_55%,transparent)]"
      : "border border-[var(--cl-line)] text-[var(--cl-ivory)] hover:border-[var(--cl-gold)]";
  return (
    <a
      href={button.href}
      data-kind={button.kind}
      {...(isExternal(button.href) ? { target: "_blank", rel: "noopener noreferrer" } : {})}
      className={`flex min-h-[3.5rem] w-full items-center justify-center gap-2.5 rounded-[3px] px-6 py-3 text-[15.5px] font-semibold tracking-[0.02em] transition active:scale-[0.99] ${look}`}
    >
      <Icon className="h-[18px] w-[18px]" />
      {button.label}
    </a>
  );
}

/**
 * The sign-up box, the one lighter moment: a softly lit panel inside a double gold hairline. The form
 * keeps its fields and words; its colours are re-scoped so the inputs read as dark fields with a gold
 * edge, the button is the lit gold, and the "thanks" panel is gold with dark text.
 */
function Register({ m }: { m: PageModel }) {
  const { content, slug, tagCode, preview } = m;
  return (
    <section id="register" aria-labelledby="register-title" className="reveal mx-5 scroll-mt-12 rounded-[5px] border border-[var(--cl-line)] p-1.5">
      <div className="rounded-[3px] border border-[var(--cl-hair)] bg-[var(--cl-raise)] bg-[image:radial-gradient(120%_60%_at_50%_0%,color-mix(in_oklab,var(--cl-gold)_17%,transparent),transparent_75%)] px-5 pt-8 pb-6">
        <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-[var(--cl-line)] text-[var(--cl-gold)]">
          <GiftIcon className="h-5 w-5" />
        </span>
        <h2 id="register-title" className={`${heading} mt-4 text-center text-[1.85rem] leading-tight tracking-[-0.01em] text-[var(--cl-ivory)]`}>
          {content.optin.headline}
        </h2>
        <p className="mx-auto mt-2 mb-7 max-w-sm text-center text-[15.5px] leading-snug text-[var(--cl-text)]">{content.optin.prompt}</p>
        <div className="text-left text-[var(--cl-ivory)] [--color-white:color-mix(in_oklab,var(--cl-bg)_70%,black)] [--lp-hero:linear-gradient(180deg,var(--cl-gold),color-mix(in_oklab,var(--cl-gold)_82%,black))] [--lp-page:color-mix(in_oklab,var(--cl-bg)_75%,black)] [&_.text-red-700]:text-red-300 [&_input]:border-[color-mix(in_oklab,var(--cl-gold)_55%,transparent)]">
          <OptinForm optin={content.optin} slug={slug} tagCode={tagCode} preview={preview} />
        </div>
      </div>
    </section>
  );
}
