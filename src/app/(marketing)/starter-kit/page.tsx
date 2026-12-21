import type { Metadata } from "next";
import { PageHeader, Section } from "@/components/marketing/section";
import { StarterKitForm } from "@/components/marketing/starter-kit-form";
import { StickerSheet } from "@/components/tap-art";
import { Card } from "@/components/ui";
import { FREE_KIT, FREE_KIT_TAGS } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Free kit",
  description: `Request a free landing page for one of your wines, built by us from your website, plus ${FREE_KIT_TAGS} to try it on your own bottles.`,
};

const steps = [
  { title: "Tell us your website and one wine", body: "That's all we need. You don't write anything." },
  { title: "We build its page", body: "From your own website: the wine, your story, your pictures. You check it, ask for changes and approve it." },
  {
    title: `We ship ${FREE_KIT_TAGS}`,
    body: "All programmed to open your page. Put the stickers on a few bottles. The wet inlays go under a label: try them, or pass them to your label printer.",
  },
  { title: "Watch the taps come in", body: "Log in to your portal to see every tap and sign-up." },
];

export default function StarterKitPage() {
  return (
    <>
      <PageHeader
        eyebrow="Free kit"
        title={`A free page and ${FREE_KIT.tags} tags for one of your wines.`}
        intro="See how it works with your own bottles and your own customers before you spend a cent. The page is free for its first year."
      />
      <Section>
        <div className="grid gap-8 lg:grid-cols-[1fr_1.5fr]">
          <div className="space-y-4">
            <StickerSheet count={FREE_KIT.stickers} inlays={FREE_KIT.wetInlays} className="reveal mb-6 w-full max-w-md -rotate-2" />
            <p className="font-serif text-3xl font-medium tracking-[-0.01em] text-ink">What happens next</p>
            <ol className="relative space-y-6 pt-2">
              <span aria-hidden="true" className="absolute top-6 bottom-6 left-[1.1rem] border-l border-dashed border-line" />
              {steps.map((s, i) => (
                <li key={s.title} className="reveal flex gap-4">
                  <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-sm font-semibold text-brand-ink ring-4 ring-paper">
                    {i + 1}
                  </span>
                  <div>
                    <p className="font-semibold text-ink">{s.title}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-muted">{s.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <Card className="p-6 shadow-[var(--shadow-lift)] sm:p-9">
            <StarterKitForm />
          </Card>
        </div>
      </Section>
    </>
  );
}
