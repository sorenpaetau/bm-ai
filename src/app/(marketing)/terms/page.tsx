import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { PageHeader } from "@/components/marketing/section";
import { Container } from "@/components/ui";
import { TERMS_UPDATED } from "@/lib/legal";
import { FIRST_FREE_PAGE_YEAR, FREE_KIT, PAGE_FEE_CENTS, formatCents } from "@/lib/pricing";
import { SITE } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms of use",
  description: `The terms for brands that use ${SITE.name}: landing pages, tags, fees, your content and your customers' data.`,
};

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-serif text-2xl font-semibold text-ink">{title}</h2>
      <div className="space-y-3 text-ink/90 [&_li]:ml-5 [&_li]:list-disc [&_ul]:space-y-1.5">{children}</div>
    </section>
  );
}

export default function TermsPage() {
  const email = (
    <a href={`mailto:${SITE.contactEmail}`} className="text-brand underline underline-offset-4">
      {SITE.contactEmail}
    </a>
  );
  const fees = PAGE_FEE_CENTS.map((c, i) => `${formatCents(c)} in year ${i + 1}`).join(", ");

  return (
    <>
      <PageHeader
        eyebrow="Terms of use"
        title="The terms, in plain English."
        intro={`What you can expect from ${SITE.name} (Brand & Marketing, "we"), and what we expect from you as a brand using it. Last updated ${TERMS_UPDATED}.`}
      />
      <Container className="max-w-3xl space-y-12 py-14">
        <Block title="Who these terms are for">
          <p>
            These terms apply to businesses (&ldquo;you&rdquo;, &ldquo;the brand&rdquo;) that register for the {SITE.name} client
            portal, request a free kit, or order pages or tags from us. Shoppers who tap a tag on a bottle don&apos;t need an account;
            how we treat their information is in our{" "}
            <Link href="/privacy" className="text-brand underline underline-offset-4">
              Privacy policy
            </Link>
            . By registering, requesting a free kit, or taking over an account we built for you, you agree to these terms on behalf of
            your business.
          </p>
        </Block>

        <Block title="What we do">
          <ul>
            <li>We build a mobile landing page for each of your products, using your own website and the material you give us.</li>
            <li>We program NFC tags (stickers, or tags inside your label) with a short link to us.</li>
            <li>When a shopper taps or scans, we count the tap and show them your current page.</li>
            <li>Your portal shows your pages, your tap and sign-up reports, and lets you order tags and pay.</li>
          </ul>
        </Block>

        <Block title="Your pages: you check and approve them">
          <p>
            We write each page from your own website, sometimes with help from AI, and only use pictures you gave us or that are on
            your own website. A page is a draft until you approve it. Before it goes live, someone at your business must check it and
            approve it in the portal; we keep a record of who approved it, when, and exactly what it said.
          </p>
          <p>
            You are responsible for what your approved pages say, including prices, awards, ratings, health or alcohol claims, and any
            offers. Make sure they are true and follow the rules that apply to you, such as alcohol advertising rules. Ask us for
            changes any time, or edit the page yourself and approve it again.
          </p>
        </Block>

        <Block title="Your content">
          <p>
            Your words, pictures, logos and product information stay yours. You give us permission to copy, store, adapt and show them
            for the purpose of building, hosting and improving your pages, and to show your live pages as examples of our work unless
            you ask us not to. You confirm you have the right to let us use everything you give us or that is on your own website.
          </p>
          <p>We won&apos;t publish a page for your brand without your approval.</p>
        </Block>

        <Block title="Fees">
          <ul>
            <li>
              <strong>Landing pages:</strong> {fees}, and free from year {FIRST_FREE_PAGE_YEAR} on, for each page, counted from the
              day it first goes live. Prices are on our{" "}
              <Link href="/pricing" className="text-brand underline underline-offset-4">
                Pricing page
              </Link>{" "}
              and in your portal.
            </li>
            <li>
              <strong>Free kit:</strong> {FREE_KIT.pages} page, free for its first year, and {FREE_KIT.stickers} programmed stickers plus {FREE_KIT.wetInlays} programmed wet inlays. One
              per business.
            </li>
            <li>
              <strong>Tags:</strong> a one-time price per tag, quoted before you order. Tags and any page fees due can be paid together in one checkout.
            </li>
            <li>
              You can pay by card in the portal (handled by Stripe) or ask for an invoice. Invoices are due within 30 days. Fees are in
              US dollars and don&apos;t include any sales tax that may apply.
            </li>
          </ul>
          <p>If we change our prices, the new prices apply to new pages and orders, and to page years that start after we tell you.</p>
        </Block>

        <Block title="Tags">
          <p>
            Every tag points to a short {SITE.name} link, never straight to your page, so you can change the page any time without
            changing the tag. We program and test tags before they ship. If a tag we supplied doesn&apos;t work when it arrives, tell us
            within 30 days and we&apos;ll replace it. You can send unused tags back and we&apos;ll reprogram them for another of your
            products.
          </p>
          <p>
            Where your label printer builds tags into your labels, the labels are made between you and your printer; we program the
            tags and help set it up.
          </p>
        </Block>

        <Block title="Shoppers who sign up on your pages">
          <p>
            Your pages can ask shoppers to sign up, for example to join your mailing list or wine club. Their details are yours to use
            for what they signed up for; we store the exact words they agreed to. Use them only for that, follow the email and privacy
            laws that apply to you, and honor unsubscribe requests. We handle their information as described in our Privacy policy, and
            we never sell it.
          </p>
        </Block>

        <Block title="Using the portal">
          <ul>
            <li>Keep your login private, and tell us if you think someone else has used it.</li>
            <li>Don&apos;t use {SITE.name} for anything illegal, misleading or harmful, or to break or overload the site.</li>
            <li>We may confirm that an account really belongs to the brand before its pages can go live.</li>
          </ul>
        </Block>

        <Block title="If you stop using us">
          <p>
            You can stop at any time by emailing us. Page fees already paid aren&apos;t refunded, and fees for a page year that has
            already started stay due. When a page is taken offline, its tags show a short &ldquo;not available&rdquo; page instead.
            Ask us for your sign-up list before you go and we&apos;ll send it to you.
          </p>
          <p>
            We may suspend or close an account that breaks these terms or doesn&apos;t pay. We&apos;ll tell you first and give you a
            chance to fix it, unless it&apos;s urgent.
          </p>
        </Block>

        <Block title="Our responsibility">
          <p>
            We work hard to keep pages online and fast, but we can&apos;t promise the service will never be interrupted. The service is
            provided &ldquo;as is&rdquo;. To the extent the law allows, we aren&apos;t liable for lost profits or indirect losses, and
            our total liability to you is limited to what you paid us in the 12 months before the claim.
          </p>
        </Block>

        <Block title="Changes and contact">
          <p>
            If we change these terms, we&apos;ll update the date at the top of this page and tell registered brands about important
            changes. These terms are governed by the laws of the State of California. Questions? Email us at {email}.
          </p>
        </Block>
      </Container>
    </>
  );
}
