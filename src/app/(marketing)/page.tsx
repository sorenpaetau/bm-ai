import { CallToAction, Eyebrow, IconTile, NightPanel, Section, SectionHeading } from "@/components/marketing/section";
import { DemoScreenshot, ShopperVideo } from "@/components/marketing/real-phone";
import { NfcSticker, SpotStepArt, TapStepArt } from "@/components/tap-art";
import { ArrowRightIcon, ChartIcon, CheckIcon, HeartIcon, PhoneIcon, TapIcon, XIcon } from "@/components/icons";
import { Card, Container, ButtonLink, buttonClass } from "@/components/ui";
import { DEMO_WINERY_TAG } from "@/lib/demo-winery";
import { SITE } from "@/lib/site";

/** The live demo: our made-up Ridgeline Cellars Cabernet, in the newest page look. */
const DEMO_TAG_CODE = DEMO_WINERY_TAG;

// The demo tag is a route handler that logs a tap, so link to it with a plain <a>: next/link would
// prefetch it and count fake taps.

const steps = [
  {
    art: SpotStepArt,
    title: "Spot the sticker",
    body: "Look for the round sticker with the tap symbol on the bottle, the same symbol people know from paying with their phone.",
  },
  {
    art: TapStepArt,
    title: "Tap it with your phone",
    body: "Hold the top of your phone against the sticker for a second. iPhone or Android, no app needed.",
  },
  {
    art: StepScreenshot,
    title: "Meet the brand",
    body: "The wine's own page opens: tasting notes, pairings, the winery's story, and a button to buy again or sign up.",
  },
];

/** Step 3 shows the real demo page, not a drawing. */
function StepScreenshot({ className = "" }: { className?: string }) {
  return (
    <div className={`relative aspect-[4/3] overflow-hidden rounded-[18px] bg-[#f4efe8] ${className}`}>
      <DemoScreenshot size="xs" className="absolute top-4 left-1/2 -translate-x-1/2" />
    </div>
  );
}

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative isolate overflow-hidden bg-night text-white">
        <div aria-hidden="true" className="bg-grid mask-fade-b absolute inset-0 -z-10" />
        <div
          aria-hidden="true"
          className="absolute -top-40 -left-40 -z-10 h-[36rem] w-[36rem] rounded-full bg-[radial-gradient(closest-side,rgb(196_85_47/0.4),transparent)] blur-3xl"
        />
        <div
          aria-hidden="true"
          className="absolute top-20 -right-40 -z-10 h-[40rem] w-[40rem] rounded-full bg-[radial-gradient(closest-side,rgb(122_36_56/0.65),transparent)] blur-3xl"
        />
        <Container className="grid items-center gap-14 pt-14 pb-20 sm:pt-20 lg:grid-cols-[1.15fr_0.85fr] lg:gap-8 lg:pb-28">
          <div className="animate-rise space-y-7 text-center lg:text-left">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/5 px-3.5 py-1.5 text-xs font-medium text-white/80 ring-1 ring-white/15 backdrop-blur ring-inset">
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold opacity-60" />
                <span className="relative inline-flex h-2 w-2 rounded-full bg-gold" />
              </span>
              Now inviting wineries to pilot
            </p>
            <h1 className="font-serif text-[2.9rem] leading-[1.02] font-medium tracking-[-0.03em] sm:text-7xl">
              Every product can tell{" "}
              <em className="bg-gradient-to-r from-[#f1c38f] via-[#e7915f] to-accent bg-clip-text pr-1 font-normal text-transparent">
                its own story.
              </em>
            </h1>
            <p className="mx-auto max-w-xl text-lg leading-relaxed text-white/70 sm:text-xl lg:mx-0">
              {SITE.name} puts a small NFC sticker on your product. One tap with any phone opens a beautiful page about
              it, and you finally get to know who is buying.
            </p>
            <div className="flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
              <ButtonLink href="/starter-kit" size="lg">
                Get the free kit <ArrowRightIcon className="h-4 w-4" />
              </ButtonLink>
              <a href={`/t/${DEMO_TAG_CODE}`} className={buttonClass("glass", "lg")}>
                <TapIcon className="h-4 w-4" /> See a live example
              </a>
            </div>
            <ul className="flex flex-wrap justify-center gap-x-6 gap-y-2 pt-2 text-sm text-white/60 lg:justify-start">
              {["No app needed", "Works on any phone", "Change your page any time"].map((t) => (
                <li key={t} className="flex items-center gap-1.5">
                  <CheckIcon className="h-4 w-4 text-gold" />
                  {t}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative mx-auto w-full max-w-[520px] animate-rise [animation-delay:150ms]">
            <div
              aria-hidden="true"
              className="absolute top-1/2 left-1/2 -z-10 h-[85%] w-[85%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(255_255_255/0.12),transparent)]"
            />
            <DemoScreenshot size="sm" className="rotate-[3deg] sm:max-w-[280px]" />
            <div className="absolute top-[18%] -left-2 flex items-center gap-3 rounded-2xl bg-white/95 py-2.5 pr-4 pl-2.5 text-[#15130f] shadow-[var(--shadow-lift)] sm:left-0">
              <NfcSticker className="h-11 w-11" label="" />
              <span className="leading-tight">
                <span className="block text-sm font-semibold">Tapped!</span>
                <span className="block text-xs text-[#645d55]">The wine&apos;s page opens</span>
              </span>
            </div>
          </div>
        </Container>
      </section>

      {/* Our mission (Jens, Dec 19 2026) */}
      <section className="border-b border-line">
        <Container className="max-w-4xl py-16 text-center sm:py-20">
          <Eyebrow>Our mission</Eyebrow>
          <p className="reveal mt-6 font-serif text-[1.7rem] leading-[1.25] font-medium tracking-[-0.015em] text-ink sm:text-4xl">
            To connect consumers to manufacturers, and manufacturers to consumers, using NFC and smartphones, so every
            product becomes a <em className="text-gold not-italic">direct connection</em> between the brand and the people who buy it.
          </p>
        </Container>
      </section>

      {/* Look for this sticker */}
      <section className="relative isolate overflow-hidden border-b border-line bg-surface">
        <Container className="grid items-center gap-10 py-16 sm:py-20 md:grid-cols-[auto_1fr] md:gap-16">
          <div className="reveal relative mx-auto w-52 sm:w-64">
            <div aria-hidden="true" className="absolute inset-0 -z-10">
              <span className="absolute inset-0 animate-ripple rounded-full border-2 border-accent/30" />
              <span className="absolute inset-0 animate-ripple rounded-full border-2 border-accent/20 [animation-delay:0.8s]" />
              <span className="absolute inset-0 animate-ripple rounded-full border-2 border-accent/10 [animation-delay:1.6s]" />
            </div>
            <NfcSticker className="w-full drop-shadow-[0_24px_40px_rgb(20_33_61/0.35)]" />
          </div>
          <div className="space-y-6">
            <SectionHeading
              eyebrow="Look for this sticker"
              title="Find out more about this product."
              intro="Just tap the sticker. Every product we tag carries this round sticker with the tap symbol, the same one people already know from paying with their phone. One tap opens the product's own page."
            />
            <ul className="reveal grid gap-3 sm:grid-cols-3">
              {[
                { icon: TapIcon, title: "iPhone", body: "Hold the top of the phone near the sticker" },
                { icon: TapIcon, title: "Android", body: "Touch the back of the phone to the sticker" },
                { icon: PhoneIcon, title: "No app needed", body: "The page opens right in the phone's web browser" },
              ].map((f) => (
                <li key={f.title} className="flex gap-3 rounded-2xl bg-paper p-4 ring-1 ring-line ring-inset">
                  <IconTile tone="accent">
                    <f.icon className="h-5 w-5" />
                  </IconTile>
                  <div>
                    <p className="font-semibold text-ink">{f.title}</p>
                    <p className="text-sm leading-snug text-muted">{f.body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </Container>
      </section>

      {/* The problem */}
      <Section>
        <SectionHeading
          eyebrow="The problem"
          title="Once a product leaves your hands, you lose the customer."
          intro="A label has room for a few lines. The store owns the relationship. You never learn who bought your wine, and they never hear about your next release."
        />
        <div className="mt-12 grid gap-5 lg:grid-cols-2">
          <div className="reveal rounded-2xl border border-line bg-paper/60 p-7 sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-muted">Without {SITE.name}</p>
            <ul className="mt-5 space-y-4 text-muted">
              {[
                "Static packaging that can't be updated after it is printed",
                "No idea who bought the product, or where",
                "Copycats and grey-market sellers are hard to spot",
                "Events and offers only reach people already on your list",
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-black/5 text-muted">
                    <XIcon className="h-3.5 w-3.5" />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <NightPanel className="reveal rounded-2xl p-7 sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.14em] text-gold">With {SITE.name}</p>
            <ul className="mt-5 space-y-4 text-white/90">
              {[
                "A rich page on every product that you can change any time",
                "See how many people tap, from which city, on what phone",
                "Customers sign up straight from the bottle, with their consent",
                "A direct line to the people who actually drink your wine",
              ].map((t) => (
                <li key={t} className="flex gap-3">
                  <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent text-white">
                    <CheckIcon className="h-3.5 w-3.5" />
                  </span>
                  {t}
                </li>
              ))}
            </ul>
          </NightPanel>
        </div>
      </Section>

      {/* How it works */}
      <Section className="bg-surface">
        <SectionHeading eyebrow="How it works" title="Spot it. Tap it. Meet the brand." center />
        <ol className="relative mt-14 grid gap-5 md:grid-cols-3">
          {steps.map((step, i) => (
            <li key={step.title} className="reveal relative">
              <Card className="h-full overflow-hidden p-3 transition duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
                <div className="relative">
                  <step.art className="w-full" />
                  <span className="absolute top-3 left-3 flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-bold text-brand-ink shadow-md">
                    {i + 1}
                  </span>
                </div>
                <div className="px-4 pt-5 pb-4">
                  <p className="font-serif text-2xl font-medium tracking-[-0.01em] text-ink">{step.title}</p>
                  <p className="mt-2 leading-relaxed text-muted">{step.body}</p>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      </Section>

      {/* Live demo */}
      <Section id="demo">
        <div className="grid items-center gap-12 lg:grid-cols-[1.1fr_0.9fr]">
          <div className="space-y-7">
            <SectionHeading
              eyebrow="Try it yourself"
              title="This is what a shopper sees."
              intro="A shopper taps the sticker and the wine's own page opens: the wine, the winery's story, how to buy it again and how to stay in touch. Ridgeline Cellars is a made-up winery we use for demos."
            />
            <div className="reveal">
              <a href={`/t/${DEMO_TAG_CODE}`} className={buttonClass("secondary", "lg")}>
                Open up the page <ArrowRightIcon className="h-4 w-4" />
              </a>
            </div>
          </div>
          <div className="reveal relative">
            <span
              aria-hidden="true"
              className="absolute top-1/2 left-1/2 -z-10 h-[80%] w-[80%] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(closest-side,rgb(196_85_47/0.3),transparent)] blur-2xl"
            />
            <ShopperVideo />
          </div>
        </div>
      </Section>

      {/* More on the other tabs */}
      <Section>
        <div className="grid gap-5 md:grid-cols-2">
          {[
            { href: "/benefits", eyebrow: "Benefits", title: "What your winery gets back", body: "Your dashboard, your customer list and what is coming next." },
            { href: "/use-cases", eyebrow: "Use cases", title: "Built for wine first, ready for more", body: "Example pages for beauty, clothing and electronics." },
          ].map((l) => (
            <a
              key={l.href}
              href={l.href}
              className="reveal group rounded-2xl border border-line bg-surface p-7 transition duration-300 hover:-translate-y-1 hover:border-accent/50"
            >
              <Eyebrow>{l.eyebrow}</Eyebrow>
              <p className="mt-3 font-serif text-2xl font-medium text-ink">{l.title}</p>
              <p className="mt-2 text-muted">{l.body}</p>
              <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-accent">
                Read more <ArrowRightIcon className="h-4 w-4 transition group-hover:translate-x-0.5" />
              </span>
            </a>
          ))}
        </div>
      </Section>

      {/* Closing band of reassurance */}
      <section className="border-y border-line bg-surface">
        <Container className="grid gap-8 py-12 text-center sm:grid-cols-3">
          {[
            { icon: TapIcon, title: "One tap", body: "Any phone, no app" },
            { icon: ChartIcon, title: "Every tap counted", body: "City, day and phone type" },
            { icon: HeartIcon, title: "Real customers", body: "Who asked to hear from you" },
          ].map((f) => (
            <div key={f.title} className="reveal flex flex-col items-center gap-3">
              <IconTile>
                <f.icon className="h-5 w-5" />
              </IconTile>
              <div>
                <p className="font-serif text-xl font-medium text-ink">{f.title}</p>
                <p className="text-sm text-muted">{f.body}</p>
              </div>
            </div>
          ))}
        </Container>
      </section>

      <CallToAction />
    </>
  );
}
