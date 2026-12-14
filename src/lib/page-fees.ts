import "server-only";
import type Stripe from "stripe";
import { pageFeeLabel } from "./checkout";
import { sql } from "./db";
import { sendEmail, staffAlertRecipients } from "./email";
import { formatCents, pageFeeForYear, pageYear } from "./pricing";
import { SITE } from "./site";

// Landing page fees (Jens and soren, Dec 7-10 2026): each live page costs a fee for each year it is live,
// staged down to free (src/lib/pricing.ts). The free kit's page is free in its first year.
//
// There is no scheduler: `syncPageFees` adds the fee for each live page's current year whenever someone
// opens the Billing page or the admin page, or publishes a page. It is safe to run any number of times.

export type FeeStatus = "due" | "invoiced" | "paid" | "waived";
export const FEE_STATUS: Record<FeeStatus, string> = { due: "Due", invoiced: "Invoice sent", paid: "Paid", waived: "Free" };

export type PageFee = {
  id: string;
  productId: string;
  productName: string;
  slug: string;
  companyId: string;
  companyName: string;
  year: number;
  amountCents: number;
  freeKit: boolean;
  status: FeeStatus;
  paidAt: Date | null;
  createdAt: Date;
  stripePaymentIntentId: string | null;
};

/** Adds this year's fee for every live page (of one company, or all) that doesn't have it yet. */
export async function syncPageFees(companyId?: string): Promise<void> {
  const pages = await sql<{ id: string; companyId: string; liveSince: Date }[]>`
    SELECT p.id, p.company_id, p.live_since
    FROM products p JOIN companies c ON c.id = p.company_id
    WHERE p.status = 'published' AND p.live_since IS NOT NULL AND NOT c.demo AND c.test_pack IS NULL
      ${companyId ? sql`AND p.company_id = ${companyId}` : sql``}
    ORDER BY p.live_since, p.id`;
  const now = new Date();
  for (const page of pages) {
    const year = pageYear(page.liveSince, now);
    const amount = pageFeeForYear(year);
    if (amount === 0) continue;
    if (year === 1) {
      // The company's first page to go live is its free kit page, unless it already has one (unique index).
      const [free] = await sql`
        INSERT INTO page_fees (product_id, company_id, year, amount_cents, free_kit, status)
        VALUES (${page.id}, ${page.companyId}, 1, 0, true, 'waived')
        ON CONFLICT DO NOTHING RETURNING id`;
      if (free) continue;
    }
    await sql`
      INSERT INTO page_fees (product_id, company_id, year, amount_cents)
      VALUES (${page.id}, ${page.companyId}, ${year}, ${amount})
      ON CONFLICT DO NOTHING`;
  }
}

/** Every fee row, newest first: one company's, or (for the admin page) the ones still to collect. */
export async function listPageFees(opts: { companyId: string } | { unpaid: true }): Promise<PageFee[]> {
  const where = "companyId" in opts ? sql`f.company_id = ${opts.companyId}` : sql`f.status IN ('due', 'invoiced')`;
  return sql<PageFee[]>`
    SELECT f.id, f.product_id, p.name AS product_name, p.slug, f.company_id, c.name AS company_name, f.year, f.amount_cents,
           f.free_kit, f.status, f.paid_at, f.created_at, f.stripe_payment_intent_id
    FROM page_fees f JOIN products p ON p.id = f.product_id JOIN companies c ON c.id = f.company_id
    WHERE ${where}
    ORDER BY (f.status = 'due') DESC, f.created_at DESC
    LIMIT 500`;
}

/** Marks page fees paid after Stripe Checkout. Returns true the first time, false if already recorded. */
export async function recordPageFeePayment(session: Stripe.Checkout.Session): Promise<boolean> {
  const companyId = session.metadata?.company_id;
  if (session.mode !== "payment" || session.metadata?.kind !== "page_fees" || !companyId || session.payment_status !== "paid") return false;
  const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
  const paid = await sql<{ id: string; amountCents: number; year: number; productName: string }[]>`
    UPDATE page_fees f SET status = 'paid', paid_at = now(), stripe_payment_intent_id = ${paymentIntent}
    FROM products p
    WHERE p.id = f.product_id AND f.stripe_session_id = ${session.id} AND f.company_id = ${companyId} AND f.status IN ('due', 'invoiced')
    RETURNING f.id, f.amount_cents, f.year, p.name AS product_name`;
  if (!paid.length) return false;
  const total = paid.reduce((n, f) => n + f.amountCents, 0);
  if (session.amount_total !== null && session.amount_total !== total) {
    console.error(`Page fees: Stripe charged ${session.amount_total} cents but the fees add up to ${total}.`);
  }
  const [company] = await sql<{ name: string }[]>`SELECT name FROM companies WHERE id = ${companyId}`;
  await sendEmail({
    to: staffAlertRecipients(),
    subject: `Page fees paid: ${company?.name ?? "a brand"}, ${formatCents(session.amount_total ?? total)}`,
    text: [
      `${company?.name ?? "A brand"} paid ${formatCents(session.amount_total ?? total)} by card for landing page fees:`,
      ...paid.map((f) => `- ${pageFeeLabel(f)}: ${formatCents(f.amountCents)}`),
      "",
      `All page fees: ${SITE.url.replace(/\/$/, "")}/admin#page-fees`,
    ].join("\n"),
  });
  return true;
}
