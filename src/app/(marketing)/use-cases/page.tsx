import type { Metadata } from "next";
import { Badge, CallToAction, IconTile, PageHeader, Section } from "@/components/marketing/section";
import { ArrowRightIcon, HeadphonesIcon, ShirtIcon, SparkleBottleIcon, TapIcon, WineIcon } from "@/components/icons";
import { Card } from "@/components/ui";
import { DEMO_WINERY_TAG } from "@/lib/demo-winery";

export const metadata: Metadata = {
  title: "Use cases",
  description: "The markets B&M pages are built for, what each page shows, and which are ready today.",
};

// The markets, on their own tab (Jens, Dec 19 2026: "a separate Tab called Use cases where we can show
// different use cases and the status of the same"). The demo tags are route handlers that log a tap, so
// they are plain <a> links: next/link would prefetch them and count fake taps.

const useCases = [
  {
    icon: WineIcon,
    title: "Wine & spirits",
    status: "Ready now",
    body: "Give every bottle a sommelier: tasting notes, pairings, the vineyard story, club membership and tasting-room bookings. Age check built in.",
    example: DEMO_WINERY_TAG,
  },
  {
    icon: SparkleBottleIcon,
    title: "Cosmetics & beauty",
    status: "Example ready",
    body: "Key ingredients, the full ingredient list, skin type, cruelty-free status, shelf life and how to use it, right from the jar.",
    example: "DEMOSKIN",
  },
  {
    icon: ShirtIcon,
    title: "Retail & clothing",
    status: "Example ready",
    body: "Size and fit, materials, care, who made it, reviews, returns and delivery, on a sewn-in label or swing tag.",
    example: "DEMOKNIT",
  },
  {
    icon: HeadphonesIcon,
    title: "Consumer electronics",
    status: "Example ready",
    body: "Battery life, what it works with, years of updates, warranty and repairs, plus warranty sign-up straight from the box.",
    example: "DEMOAUDIO",
  },
];

export default function UseCasesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Use cases"
        title="Built for wine first. Ready for more."
        intro="We are starting with wineries. Example pages for beauty, clothing and electronics are ready too. Open one on your phone to see it."
      />
      <Section>
        <div className="grid gap-5 sm:grid-cols-2">
          {useCases.map((u, i) => (
            <Card
              key={u.title}
              className={`reveal group relative overflow-hidden p-7 transition duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)] ${
                i === 0 ? "ring-1 ring-accent/40" : ""
              }`}
            >
              {i === 0 && (
                <span aria-hidden="true" className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-accent via-gold to-accent" />
              )}
              <div className="flex items-start justify-between gap-3">
                <IconTile tone={i === 0 ? "accent" : "light"}>
                  <u.icon className="h-5 w-5" />
                </IconTile>
                <Badge tone={u.status === "Ready now" ? "good" : "neutral"}>{u.status}</Badge>
              </div>
              <p className="mt-5 font-serif text-2xl font-medium tracking-[-0.01em] text-ink">{u.title}</p>
              <p className="mt-2 leading-relaxed text-muted">{u.body}</p>
              <a
                href={`/t/${u.example}`}
                className="mt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-accent hover:underline"
              >
                <TapIcon className="h-4 w-4" /> See an example page <ArrowRightIcon className="h-4 w-4" />
              </a>
            </Card>
          ))}
        </div>
      </Section>
      <CallToAction />
    </>
  );
}
