/* eslint-disable @next/next/no-img-element -- brand images live on arbitrary hosts; plain <img> keeps pages light. */
import type { CSSProperties, ReactNode } from "react";
import { ArrowRightIcon, LogoMark, MailIcon, PhoneIcon, ShieldIcon } from "@/components/icons";
import { NfcSticker } from "@/components/tap-art";
import { SITE } from "@/lib/site";
import { scanSummary, shortDate } from "../helpers";
import { ClickTracker } from "../click-tracker";
import { OptinForm } from "../optin-form";
import { WINE_ID, type PageModel, type QuickButton } from "../page-model";
import { buttonIcons, externalProps, Seal } from "../parts";
import { EstateChapter } from "./estate-chapters";
import { display, ESTATE_CSS, ESTATE_VARS, eyebrowText, hairline, labelText, serif, SourceLabel } from "./estate-parts";

// Estate: light, airy and sunlit (src/lib/page-styles.ts). A big photo of the place across the top that
// fades into a warm ivory page, the bottle standing in front of it, then the wine's essentials while
// still on the first screen. Below, the winery's story in open chapters with large photos. The brand's
// main colour is used sparingly (headings, small details), its accent for the main button.
//
// Research (Dec 2026, design-findings.md): most shoppers never scroll past the first screen, so it carries
// the bottle, its name, price and the essentials (grape, region, vintage, pairing, "tastes like"). The
// sign-up comes right after the wine's own chapter. Server component; CSS and inline SVG only.

export function EstatePage({ m }: { m: PageModel }) {
  const { content, preview, slug, tagCode, sections } = m;
  const hasWine = sections.some((s) => s.id === WINE_ID);
  const optin = content.optin.enabled;
  // The sign-up sits after the wine's chapter (or at the end on pages without one); the jump links follow.
  const jumpLinks = (() => {
    if (!optin || !hasWine) return m.jumpLinks;
    const register = m.jumpLinks.find((l) => l.href === "#register");
    const rest = m.jumpLinks.filter((l) => l.href !== "#register");
    const at = rest.findIndex((l) => l.href === `#s-${WINE_ID}`) + 1;
    return register ? [...rest.slice(0, at), register, ...rest.slice(at)] : rest;
  })();

  return (
    <div
      style={{ ...m.themeStyle, ...ESTATE_VARS }}
      className="es-root min-h-dvh bg-[var(--es-page)] text-[var(--es-ink)] sm:bg-[var(--es-panel)] sm:py-8"
    >
      <style>{ESTATE_CSS}</style>
      {!preview && slug && <ClickTracker slug={slug} tagCode={tagCode} />}
      {preview && (
        <div className="sticky top-0 z-40 h-7 bg-amber-300 px-4 py-1.5 text-center text-xs font-semibold text-amber-950">
          Preview: this is how consumers will see the page
        </div>
      )}
      <main className="mx-auto max-w-xl overflow-clip bg-[var(--es-page)] pb-10 sm:rounded-[2rem] sm:shadow-[0_30px_80px_-30px_rgb(40_28_16/0.35)] sm:ring-1 sm:ring-black/5">
        <Hero m={m} />
        <Essentials m={m} />
        <QuickButtons m={m} />
        <Certificate m={m} />

        {jumpLinks.length > 2 && <JumpLinks links={jumpLinks} preview={preview} />}

        <div className="mt-2">
          {sections.map((section, i) => {
            // A hairline between open chapters; not next to the tinted Visit chapter or right after the sign-up.
            const prev = sections[i - 1];
            const rule = prev && section.type !== "visit" && prev.type !== "visit" && !(optin && prev.id === WINE_ID);
            return (
              <div key={section.id}>
                {rule && <hr className={`mx-6 border-t ${hairline}`} />}
                <EstateChapter section={section} preview={preview} />
                {optin && section.id === WINE_ID && <SignUp m={m} />}
              </div>
            );
          })}
          {optin && !hasWine && <SignUp m={m} />}
        </div>

        <TapNote />
        <footer className="mt-12 space-y-5 px-8 text-center text-[12px] leading-relaxed text-[var(--es-muted)]">
          {content.disclaimer && <p>{content.disclaimer}</p>}
          <a
            href={SITE.url}
            className={`inline-flex min-h-11 items-center gap-2 rounded-full border ${hairline} bg-[var(--es-paper)] px-4 font-medium text-[var(--es-ink)]/75 transition hover:text-[var(--es-ink)]`}
          >
            <LogoMark className="h-4 w-4 text-[#14213d]" />
            Powered by <span className="font-semibold text-[var(--es-ink)]">{SITE.name}</span>
          </a>
        </footer>
      </main>
    </div>
  );
}

// ---------- The first screen ----------

function Hero({ m }: { m: PageModel }) {
  const { content, preview, tagCode, backdrop, productImage: bottle } = m;
  const { hero } = content;
  const onPhoto = Boolean(backdrop);
  // The photo takes a little over half the first screen; without one, a softer, shorter field of hills.
  const height = backdrop
    ? "h-[52svh] min-h-[350px] max-h-[540px]"
    : bottle
      ? "h-[44svh] min-h-[300px] max-h-[420px]"
      : "h-[34svh] min-h-[230px] max-h-[320px]";
  const sizes = (hero.sizes ?? []).map((s) => s.trim()).filter(Boolean);
  const price = hero.price?.trim();
  const titleSize =
    hero.title.length > 60
      ? "text-[1.85rem] leading-[1.08]"
      : hero.title.length > 40
        ? "text-[2.15rem] leading-[1.05]"
        : hero.title.length > 22
          ? "text-[2.5rem] leading-[1.02]"
          : "text-[3rem] leading-[1]";

  return (
    <header className="relative">
      <div className={`relative isolate overflow-hidden ${height}`}>
        {backdrop ? (
          <>
            <img
              src={backdrop.src}
              alt={backdrop.alt}
              fetchPriority="high"
              decoding="async"
              className="absolute inset-0 -z-20 h-full w-full object-cover"
            />
            {/* A soft shade at the top so the name reads, and a fade into the ivory page at the bottom. */}
            <div
              aria-hidden="true"
              className="absolute inset-0 -z-10 bg-[linear-gradient(to_bottom,rgb(22_16_10/0.5),rgb(22_16_10/0.16)_26%,transparent_42%,transparent_62%,color-mix(in_oklab,var(--es-page)_70%,transparent)_86%,var(--es-page))]"
            />
            {preview && backdrop.source && <SourceLabel className="top-[7.25rem] left-3" />}
          </>
        ) : (
          <HillsField />
        )}

        {tagCode && (
          <p className="flex animate-rise justify-center px-6 pt-4 motion-reduce:animate-none">
            <span
              className={`inline-flex items-center gap-2 rounded-full py-1 pr-3.5 pl-1 text-[12px] font-medium backdrop-blur-md ${
                onPhoto
                  ? "bg-black/25 text-white ring-1 ring-white/20 ring-inset"
                  : `border ${hairline} bg-[var(--es-paper)]/80 text-[var(--es-ink)]`
              }`}
            >
              <NfcSticker className="h-6 w-6" label="" />
              You tapped the sticker on this {m.noun}
            </span>
          </p>
        )}
        <div className={`flex animate-rise justify-center px-6 motion-reduce:animate-none ${tagCode ? "pt-6" : "pt-9"}`}>
          {m.logo ? (
            <span
              className={`inline-flex items-center rounded-full px-5 py-2 ${onPhoto ? "bg-[var(--es-page)]/85 shadow-[0_8px_24px_-12px_rgb(0_0_0/0.4)] backdrop-blur-md" : ""}`}
            >
              <img src={m.logo} alt={m.brand} decoding="async" className="h-9 w-auto max-w-[11rem] object-contain" />
            </span>
          ) : (
            <p
              className={`flex items-center gap-3 ${serif} text-[14px] [font-weight:500] tracking-[0.3em] uppercase [font-variation-settings:'opsz'_24] ${
                onPhoto ? "text-white [text-shadow:0_1px_12px_rgb(0_0_0/0.35)]" : "text-[var(--es-head)]"
              }`}
            >
              {m.brand.length <= 22 && <span aria-hidden="true" className="h-px w-6 shrink-0 bg-current opacity-60" />}
              <span className="text-center">{m.brand}</span>
              {m.brand.length <= 22 && <span aria-hidden="true" className="h-px w-6 shrink-0 bg-current opacity-60" />}
            </p>
          )}
        </div>
      </div>

      {bottle && <Bottle m={m} />}

      <div className={`animate-rise px-6 text-center [animation-delay:80ms] motion-reduce:animate-none ${bottle ? "pt-5" : "-mt-10"} relative`}>
        <h1 className={`${display} ${titleSize} tracking-[-0.022em] text-[var(--es-head)] [overflow-wrap:anywhere]`}>{hero.title}</h1>
        {hero.subtitle?.trim() && (
          <p className={`mt-3 flex items-center justify-center gap-3 ${eyebrowText} text-[var(--es-muted)]`}>
            <span aria-hidden="true" className="h-px w-5 bg-[var(--lp-accent)]" />
            {hero.subtitle}
            <span aria-hidden="true" className="h-px w-5 bg-[var(--lp-accent)]" />
          </p>
        )}
        {(price || sizes.length > 0) && (
          <div className="mt-4">
            <div className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-2">
              {price && <span className={`${serif} text-[1.75rem] leading-none [font-weight:420] text-[var(--es-ink)]`}>{price}</span>}
              {price && sizes.length > 0 && <span aria-hidden="true" className="h-6 w-px bg-[var(--es-line)]" />}
              {sizes.length > 0 && (
                <ul aria-label="Sizes" className="flex flex-wrap justify-center gap-1.5">
                  {sizes.map((size, i) => (
                    <li key={i} className="rounded-full px-2.5 py-1 text-[12.5px] font-medium text-[var(--es-ink)]/80 ring-1 ring-[var(--es-line)] ring-inset">
                      {size}
                    </li>
                  ))}
                </ul>
              )}
            </div>
            {price && <p className={`mt-2 ${labelText} tracking-[0.16em]`}>{hero.priceNote?.trim() || "Suggested retail price"}</p>}
          </div>
        )}
      </div>
    </header>
  );
}

/**
 * The bottle stands in front of the photo, overlapping its lower edge, with a soft shadow on the ivory
 * "table" below. Our drawings float; a brand's photo is shown whole (never cropped) with soft corners.
 */
function Bottle({ m }: { m: PageModel }) {
  const bottle = m.productImage!;
  const box = "h-[min(35svh,290px)]";
  return (
    <div className={`relative z-10 flex ${box} mt-[calc(30px-min(35svh,290px))] animate-rise items-end justify-center motion-reduce:animate-none`}>
      {m.productStandsFree ? (
        <span className="relative inline-flex h-full items-end">
          <span
            aria-hidden="true"
            className="absolute -bottom-2 left-1/2 h-5 w-[170%] -translate-x-1/2 rounded-[50%] bg-[radial-gradient(closest-side,rgb(46_32_20/0.32),transparent)]"
          />
          <img
            src={bottle.src}
            alt={bottle.alt}
            fetchPriority="high"
            className="relative h-full w-auto drop-shadow-[0_18px_16px_rgb(46_32_20/0.28)]"
          />
        </span>
      ) : (
        <img
          src={bottle.src}
          alt={bottle.alt}
          fetchPriority="high"
          className="h-auto max-h-full w-auto max-w-[72%] rounded-[1.25rem] object-contain shadow-[0_24px_40px_-18px_rgb(46_32_20/0.45)]"
        />
      )}
      {m.preview && bottle.source && <SourceLabel className="-bottom-3 left-1/2 -translate-x-1/2 whitespace-nowrap" />}
    </div>
  );
}

/** Without a photo of the place: a soft sunlit field with gentle hills in the brand's colour. */
function HillsField() {
  const hill = { fill: "var(--es-head)" };
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 -z-10 bg-[radial-gradient(65%_55%_at_74%_24%,rgb(250_222_160/0.55),transparent_70%),linear-gradient(to_bottom,var(--es-panel),var(--es-page))]"
    >
      <span className="absolute top-[17%] right-[19%] h-[4.5rem] w-[4.5rem] rounded-full bg-[radial-gradient(circle,rgb(255_246_222)_0%,rgb(252_230_178/0.9)_55%,rgb(250_222_160/0)_72%)]" />
      <svg viewBox="0 0 400 240" preserveAspectRatio="none" className="absolute inset-x-0 bottom-0 h-[58%] w-full">
        <path d="M0 96 C60 70 120 86 190 72 S320 44 400 66 V240 H0Z" style={hill} opacity="0.06" />
        <path d="M0 132 C80 106 150 128 230 112 S350 92 400 104 V240 H0Z" style={hill} opacity="0.08" />
        <path d="M0 168 C90 146 170 164 250 152 S360 136 400 146 V240 H0Z" style={hill} opacity="0.1" />
        <g fill="none" stroke="var(--es-head)" strokeOpacity="0.14" strokeWidth="1" vectorEffect="non-scaling-stroke">
          {Array.from({ length: 7 }, (_, i) => (
            <path key={i} d={`M${200 + i * 26} ${152 - i * 1.5} C${230 + i * 26} ${176} ${250 + i * 24} ${206} ${262 + i * 22} 240`} />
          ))}
        </g>
      </svg>
      <span className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-b from-transparent to-[var(--es-page)]" />
    </div>
  );
}

/** The wine's essentials, still on the first screen: grape, region, vintage, pairing and "tastes like". */
function Essentials({ m }: { m: PageModel }) {
  const { keyFacts, tastes } = m;
  if (keyFacts.length === 0 && tastes.length === 0) {
    return m.wineLine ? <p className={`${serif} mt-5 px-8 text-center text-[1.15rem] leading-snug text-[var(--es-ink)]/75 italic`}>{m.wineLine}</p> : null;
  }
  return (
    <section aria-label="The essentials" className={`mx-5 mt-6 border-t ${hairline} animate-rise [animation-delay:140ms] motion-reduce:animate-none`}>
      {keyFacts.length > 0 && (
        <dl className="grid grid-cols-2">
          {keyFacts.map((f, i) => {
            const right = i % 2 === 1;
            const wide = keyFacts.length % 2 === 1 && i === keyFacts.length - 1;
            return (
              <div
                key={f.label}
                className={`border-b ${hairline} px-1 py-3 text-center ${wide ? "col-span-2" : right ? `border-l ${hairline} pl-4` : "pr-4"}`}
              >
                <dt className={labelText}>{f.label}</dt>
                <dd className="mt-1 text-[14px] leading-[1.38] text-[var(--es-ink)]">{f.value}</dd>
              </div>
            );
          })}
        </dl>
      )}
      {tastes.length > 0 && (
        <div className={`border-b ${hairline} py-3.5 text-center`}>
          <p className={labelText}>Tastes like</p>
          <p className={`${serif} mt-1.5 text-[1.12rem] leading-snug text-[var(--es-ink)] italic`}>
            {tastes.map((t, i) => (
              <span key={i} className="whitespace-nowrap">
                {i > 0 && (
                  <span aria-hidden="true" className="mx-2 text-[var(--lp-accent)] not-italic">
                    ·
                  </span>
                )}
                {i > 0 && <span className="sr-only">, </span>}
                {t}
              </span>
            ))}
          </p>
        </div>
      )}
    </section>
  );
}

function QuickButtons({ m }: { m: PageModel }) {
  const { buttons, contact } = m;
  if (buttons.length === 0 && !contact) return null;
  return (
    <div className="mt-7 animate-rise px-6 [animation-delay:200ms] motion-reduce:animate-none">
      {buttons.length > 0 && (
        <div className={`grid gap-2.5 ${buttons.length === 2 ? "grid-cols-2" : ""}`}>
          {buttons.map((b, i) => (
            <EstateButton key={i} button={b} />
          ))}
        </div>
      )}
      {contact && (
        <p className="mt-2 text-center">
          <a
            href={contact.href}
            data-kind={contact.kind}
            {...externalProps(contact.href)}
            className="inline-flex min-h-11 items-center gap-2 px-3 text-[14.5px] font-medium text-[var(--es-head)] underline decoration-[color-mix(in_oklab,var(--lp-accent)_70%,transparent)] decoration-1 underline-offset-[6px]"
          >
            {contact.kind === "phone" ? <PhoneIcon className="h-4 w-4" /> : <MailIcon className="h-4 w-4" />}
            {contact.label.trim() || "Contact us"}
          </a>
        </p>
      )}
    </div>
  );
}

function EstateButton({ button }: { button: QuickButton }) {
  const Icon = buttonIcons[button.kind] ?? ArrowRightIcon;
  const look =
    button.style === "primary"
      ? "bg-[var(--lp-accent)] text-[var(--lp-on-accent)] shadow-[0_12px_26px_-14px_rgb(46_32_20/0.55)]"
      : "bg-[var(--es-paper)] text-[var(--es-head)] ring-1 ring-[color-mix(in_oklab,var(--es-head)_38%,transparent)] ring-inset";
  return (
    <a
      href={button.href}
      data-kind={button.kind}
      {...externalProps(button.href)}
      className={`flex min-h-[3.25rem] items-center justify-center gap-1.5 rounded-full px-3 py-3 text-center text-[14.5px] leading-tight font-semibold tracking-[-0.005em] transition hover:brightness-[1.04] active:scale-[0.985] ${look}`}
    >
      <Icon className="h-[18px] w-[18px] shrink-0" />
      {button.label}
    </a>
  );
}

// ---------- The "Genuine product" check ----------

/** The certificate, light and fine-lined to match the page. Same words as the shared GenuineCard. */
function Certificate({ m }: { m: PageModel }) {
  const { check, brand, noun } = m;
  if (check.status === "none") {
    return (
      <p className={`mx-6 mt-9 flex items-center gap-3 border-y ${hairline} py-3.5 text-[13px] leading-snug text-[var(--es-ink)]/75`}>
        <ShieldIcon className="h-5 w-5 shrink-0 text-[var(--es-head)]" />
        <span>
          <span className="font-semibold text-[var(--es-ink)]">Official {brand} page.</span> To check that your {noun} is genuine,
          tap the sticker on it.
        </span>
      </p>
    );
  }
  if (check.status === "unmatched") {
    return (
      <section aria-label="Genuine product check" className="mx-6 mt-9 flex gap-4 rounded-[1.25rem] bg-amber-50 p-5 text-amber-950 ring-1 ring-amber-300 ring-inset">
        <ShieldIcon className="mt-0.5 h-7 w-7 shrink-0 text-amber-600" />
        <div>
          <h2 className="font-semibold">We couldn&apos;t confirm this {noun}</h2>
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
    <section aria-label="Genuine product certificate" className={`reveal mx-6 mt-10 rounded-[1.4rem] border ${hairline} bg-[var(--es-paper)] p-1.5`}>
      <div className="rounded-[1.1rem] border border-[color-mix(in_oklab,var(--lp-accent)_45%,transparent)] px-5 pt-6 pb-5 text-center">
        <Seal className="mx-auto h-12 w-12" />
        <p className={`mt-3 ${eyebrowText} text-[10.5px] text-[var(--es-head)]`}>Certificate of authenticity</p>
        <h2 className={`${display} mt-1.5 text-[1.55rem] leading-tight tracking-[-0.015em] text-[var(--es-ink)]`}>Genuine {brand} product</h2>
        <p className="mx-auto mt-3 max-w-sm text-[14.5px] leading-snug text-[var(--es-ink)]/80">
          You just tapped the sticker on this {noun}, and {SITE.logoName} confirmed it is registered to {brand}.
        </p>
        <dl className={`mt-5 grid grid-cols-3 border-y ${hairline}`}>
          {facts.map((f, i) => (
            <div key={f.label} className={`px-1 py-3 ${i > 0 ? `border-l ${hairline}` : ""}`}>
              <dt className={`${labelText} text-[9.5px] tracking-[0.14em]`}>{f.label}</dt>
              <dd className="mt-1 text-[13px] leading-tight font-semibold text-[var(--es-ink)]">{f.value}</dd>
            </div>
          ))}
        </dl>
        <p className="mt-4 text-[12px] leading-snug text-[var(--es-muted)]">
          Stickers can be copied, so check the history: if you bought this new but the sticker has been checked many times, ask the seller or
          contact {brand}.
        </p>
      </div>
    </section>
  );
}

// ---------- Jump links ----------

/** A row of soft pill links that scrolls sideways and stays at the top of the screen while you read. */
function JumpLinks({ links, preview }: { links: PageModel["jumpLinks"]; preview: boolean }) {
  return (
    <nav
      aria-label="On this page"
      className={`sticky z-30 mt-10 border-y ${hairline} bg-[color-mix(in_oklab,var(--es-page)_84%,transparent)] backdrop-blur-lg backdrop-saturate-150 ${
        preview ? "top-7" : "top-0"
      }`}
    >
      <ul className="flex gap-1.5 overflow-x-auto px-4 [mask-image:linear-gradient(to_right,transparent,black_14px,black_calc(100%-28px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {links.map(({ href, label }) => (
          <li key={href} className="shrink-0">
            <a href={href} className="flex min-h-12 items-center">
              <span className="rounded-full bg-[var(--es-paper)] px-3.5 py-1.5 text-[13.5px] font-medium whitespace-nowrap text-[var(--es-ink)]/85 ring-1 ring-[var(--es-line)] transition ring-inset hover:text-[var(--es-ink)] active:scale-[0.97]">
                {label}
              </span>
            </a>
          </li>
        ))}
        <li aria-hidden="true" className="w-4 shrink-0" />
      </ul>
    </nav>
  );
}

// ---------- Sign-up, tap note ----------

function SignUp({ m }: { m: PageModel }) {
  const { optin } = m.content;
  return (
    <section
      id="register"
      aria-labelledby="register-title"
      className={`reveal mx-4 mt-4 mb-10 scroll-mt-24 rounded-[1.6rem] border ${hairline} bg-[var(--es-panel)] px-6 pt-9 pb-7 sm:mx-5 sm:px-8`}
      // The form's fields sit on near-white inside the tinted panel.
      style={{ "--lp-page": "var(--es-paper)" } as CSSProperties}
    >
      <p className={`flex items-center justify-center gap-3 ${eyebrowText} text-[var(--es-head)]`}>
        <span aria-hidden="true" className="h-px w-6 bg-[var(--lp-accent)]" />
        {m.brand}
        <span aria-hidden="true" className="h-px w-6 bg-[var(--lp-accent)]" />
      </p>
      <h2 id="register-title" className={`${display} mt-3 text-center text-[2rem] leading-[1.08] tracking-[-0.02em] text-[var(--es-ink)]`}>
        {optin.headline}
      </h2>
      <p className="mx-auto mt-3 mb-7 max-w-sm text-center text-[15.5px] leading-relaxed text-[var(--es-ink)]/75">{optin.prompt}</p>
      <OptinForm optin={optin} slug={m.slug} tagCode={m.tagCode} preview={m.preview} />
    </section>
  );
}

function TapNote(): ReactNode {
  return (
    <aside className={`mx-6 mt-12 flex items-center gap-4 border-y ${hairline} py-5`}>
      <NfcSticker className="h-14 w-14 shrink-0" label="TAP" />
      <p className="text-[14.5px] leading-snug text-[var(--es-ink)]/75">
        <span className={`${serif} block text-[1.1rem] [font-weight:450] text-[var(--es-ink)]`}>Tap the sticker any time</span>
        Hold your phone to the round sticker on the product to come back to this page.
      </p>
    </aside>
  );
}
