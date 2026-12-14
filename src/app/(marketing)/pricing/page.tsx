import type { Metadata } from "next";
import { Eyebrow, NightPanel, PageHeader, Section, SectionHeading } from "@/components/marketing/section";
import { ArrowRightIcon, CheckIcon } from "@/components/icons";
import { NfcSticker } from "@/components/tap-art";
import { QuoteCalculator } from "@/components/marketing/quote-calculator";
import { ButtonLink } from "@/components/ui";
import {
  FIRST_FREE_PAGE_YEAR,
  FREE_KIT,
  PAGE_FEE_AFTER_CENTS,
  PAGE_FEE_CENTS,
  PAGE_LIFETIME_CENTS,
  TAG_QUOTE_FROM,
  TAG_TIERS,
  TAG_TYPES,
  formatCents,
  type TagType,
} from "@/lib/pricing";

const firstYear = formatCents(PAGE_FEE_CENTS[0]);

export const metadata: Metadata = {
  title: "Pricing & Ordering",
  description: `A free kit to try it, ${firstYear} per landing page with a smaller fee each year after, and simple per-tag pricing with volume discounts.`,
};

function tierLabel(t: (typeof TAG_TIERS)[number]) {
  const fmt = (n: number) => n.toLocaleString("en-US");
  return t.max === Infinity ? `${fmt(t.min)} – ${fmt(TAG_QUOTE_FROM - 1)}` : `${fmt(t.min)} – ${fmt(t.max)}`;
}

const yearCards = [
  ...PAGE_FEE_CENTS.map((cents, i) => ({ when: `Year ${i + 1}`, price: formatCents(cents), note: i === 0 ? "We build the page" : "Hosting and reports" })),
  { when: `Year ${FIRST_FREE_PAGE_YEAR} on`, price: PAGE_FEE_AFTER_CENTS ? formatCents(PAGE_FEE_AFTER_CENTS) : "Free", note: "For as long as it's live" },
];

const faqs = [
  {
    q: "Who builds the pages?",
    a: "We do. We build each page from your own website: the wine, your winery's story, your pictures and your links. You check it, change anything yourself or ask us to, and approve it before it goes live.",
  },
  {
    q: "What does a page cost after the first year?",
    a: `${PAGE_FEE_CENTS.slice(1)
      .map((c, i) => `${formatCents(c)} in year ${i + 2}`)
      .join(", ")}, then nothing from year ${FIRST_FREE_PAGE_YEAR} on. That's ${formatCents(PAGE_LIFETIME_CENTS)} per page in all, for as long as it stays live.`,
  },
  {
    q: "Is the tag price per wine or for the whole order?",
    a: "For the whole order. If you order 300 tags for one wine and 250 for another, all 550 get the 500+ price.",
  },
  {
    q: "Can the tag go inside our label instead of a sticker?",
    a: "Yes. Stickers are the fast start, for bottles you already have. For your next bottling, your label printer can build the tag into your back label, and we set it up with them.",
  },
  {
    q: "What if we don't use all our tags?",
    a: "Send unused tags back and we'll reprogram them for another of your wines.",
  },
  {
    q: "What happens if we change the page after the tags are on the bottles?",
    a: "Nothing changes on the tag. Every tag points to us, and we send shoppers to your latest page, so you can update it any time.",
  },
];

export default function PricingPage() {
  return (
    <>
      <PageHeader
        eyebrow="Pricing & Ordering"
        title="Simple pricing. Start free."
        intro="We build a page for each of your wines from your own website. You pay per page, a little less each year, and once for the tags on your bottles."
      />

      <Section>
        <NightPanel className="reveal grid items-center gap-8 p-8 sm:p-12 lg:grid-cols-[auto_1fr_auto]">
          <NfcSticker className="w-24 drop-shadow-[0_16px_30px_rgb(0_0_0/0.5)] sm:w-28" />
          <div className="space-y-3">
            <Eyebrow tone="light">Free to try</Eyebrow>
            <h2 className="font-serif text-3xl font-medium tracking-[-0.02em] sm:text-4xl">
              Free kit: {FREE_KIT.pages} page + {FREE_KIT.tags} stickers
            </h2>
            <p className="max-w-2xl leading-relaxed text-white/70">
              We build a page for one of your wines from your own website and send you {FREE_KIT.tags} programmed stickers. Put them on
              a few bottles, tap them, and see the taps in your portal before you spend anything. The page is free for its first year.
            </p>
          </div>
          <ButtonLink href="/starter-kit" size="lg" className="justify-self-start">
            Request the free kit <ArrowRightIcon className="h-4 w-4" />
          </ButtonLink>
        </NightPanel>
      </Section>

      <Section className="bg-surface" id="pages">
        <SectionHeading
          eyebrow="Landing pages"
          title={`${firstYear} a page. Less every year after.`}
          intro="We build each page for you, so you don't have to. The yearly fee keeps the page online, with your tap and sign-up reports, and changes whenever you ask."
        />
        <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {yearCards.map((y, i) => (
            <div
              key={y.when}
              className={`reveal rounded-3xl p-6 ${
                i === 0 ? "bg-night text-white shadow-[0_30px_60px_-20px_rgb(11_19_36/0.6)]" : "border border-line/80 bg-surface text-ink shadow-[var(--shadow-card)]"
              }`}
            >
              <p className={`text-xs font-semibold tracking-[0.12em] uppercase ${i === 0 ? "text-gold" : "text-muted"}`}>{y.when}</p>
              <p className="mt-2 font-serif text-5xl font-semibold tracking-[-0.02em]">{y.price}</p>
              <p className={`mt-1 text-sm ${i === 0 ? "text-white/70" : "text-muted"}`}>{y.note}</p>
            </div>
          ))}
        </div>
        <div className="mt-8 grid gap-6 lg:grid-cols-2">
          <ul className="reveal space-y-2.5 text-ink">
            {[
              "Built from your own website: the wine, your winery's story, your pictures",
              "Every page checked and approved by you before it goes live",
              "Ask for changes any time from your portal, or edit it yourself",
              "Tap, sign-up and button reports for every page",
            ].map((f) => (
              <li key={f} className="flex items-start gap-2.5">
                <CheckIcon className="mt-1 h-4 w-4 shrink-0 text-accent" />
                {f}
              </li>
            ))}
          </ul>
          <p className="reveal rounded-2xl border border-line/80 bg-paper p-5 text-sm leading-relaxed text-muted">
            <strong className="text-ink">Example:</strong> a winery with 5 wines pays {formatCents(5 * PAGE_FEE_CENTS[0])} in the first year,{" "}
            {formatCents(5 * (PAGE_FEE_CENTS[1] ?? 0))} in the second and {formatCents(5 * (PAGE_FEE_CENTS[2] ?? 0))} in the third, then
            nothing for the pages. Page fees are billed on their own, never mixed in with a tag order.
          </p>
        </div>
      </Section>

      <Section className="bg-surface">
        <SectionHeading
          eyebrow="Tags"
          title="Price per tag"
          intro="Pay once for the tags on your bottles. The more tags in one order, the lower the price for every tag in it."
        />
        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <div className="reveal h-fit overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-[var(--shadow-card)]">
            <table className="w-full text-left">
              <thead className="bg-paper text-xs tracking-[0.12em] text-muted uppercase">
                <tr>
                  <th className="px-5 py-3 font-medium">Tags in your order</th>
                  <th className="px-5 py-3 text-right font-medium">Price per tag</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {TAG_TIERS.map((t) => (
                  <tr key={t.min} className="transition hover:bg-paper/60">
                    <td className="px-5 py-4 text-ink">{tierLabel(t)}</td>
                    <td className="px-5 py-4 text-right">
                      <span className="font-serif text-xl font-semibold text-ink">{formatCents(t.cents)}</span>
                    </td>
                  </tr>
                ))}
                <tr className="transition hover:bg-paper/60">
                  <td className="px-5 py-4 text-ink">{TAG_QUOTE_FROM.toLocaleString("en-US")} or more</td>
                  <td className="px-5 py-4 text-right">
                    <span className="rounded-full bg-accent/10 px-2.5 py-1 text-sm font-semibold text-accent">Ask for a quote</span>
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
          <div className="reveal space-y-3">
            <p className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">Tag types</p>
            {(Object.keys(TAG_TYPES) as TagType[]).map((t) => (
              <div key={t} className="flex items-start justify-between gap-4 rounded-2xl border border-line/80 bg-surface p-5 shadow-[var(--shadow-card)]">
                <div>
                  <p className="font-medium text-ink">{TAG_TYPES[t].label}</p>
                  <p className="text-sm text-muted">{TAG_TYPES[t].description}</p>
                </div>
                <p className="shrink-0 rounded-full bg-paper px-3 py-1 text-sm font-semibold text-ink">
                  {TAG_TYPES[t].upchargeCents ? `+${formatCents(TAG_TYPES[t].upchargeCents)} / tag` : "Included"}
                </p>
              </div>
            ))}
            <p className="text-sm text-muted">Every tag also has a QR code, for phones that can&apos;t tap.</p>
          </div>
        </div>
      </Section>

      <Section id="quote">
        <SectionHeading
          eyebrow="Quote calculator"
          title="Work out your tag order"
          intro="Add each product and how many tags it needs. We filled in an example: a winery tagging two wines."
        />
        <div className="mt-10">
          <QuoteCalculator />
        </div>
      </Section>

      <Section>
        <div className="grid gap-10 lg:grid-cols-2">
          <div className="space-y-4">
            <SectionHeading eyebrow="Ordering" title="How ordering works" />
            <ol className="reveal space-y-4 text-ink">
              {[
                "Start with the free kit, or register in the client portal.",
                "We build a page for each of your wines from your own website.",
                "You check each page, edit it or ask us for changes, and approve it to go live.",
                "Order tags in your portal. We program and ship them: stickers go on right away, or tags go inside your label at your next bottling.",
                "Pay page fees and tag orders by card in your portal, or ask us for an invoice.",
              ].map((step, i) => (
                <li key={step} className="flex gap-4">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white">
                    {i + 1}
                  </span>
                  <span className="pt-1">{step}</span>
                </li>
              ))}
            </ol>
            <div className="flex flex-col gap-3 pt-2 sm:flex-row">
              <ButtonLink href="/starter-kit">Get the free kit</ButtonLink>
              <ButtonLink href="/login" variant="ghost">
                Client portal
              </ButtonLink>
            </div>
          </div>
          <div className="space-y-3">
            <p className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">Common questions</p>
            {faqs.map((f, i) => (
              <details
                key={f.q}
                open={i === 0}
                className="reveal group rounded-2xl border border-line/80 bg-surface shadow-[var(--shadow-card)] open:shadow-[var(--shadow-lift)]"
              >
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 p-5 font-semibold text-ink [&::-webkit-details-marker]:hidden">
                  {f.q}
                  <span
                    aria-hidden="true"
                    className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-paper text-lg leading-none text-muted transition group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="-mt-1 px-5 pb-5 leading-relaxed text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </Section>
    </>
  );
}
