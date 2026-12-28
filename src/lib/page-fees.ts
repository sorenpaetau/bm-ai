import "server-only";
import type Stripe from "stripe";
import { pageFeeLabel } from "./checkout";
import { sql } from "./db";
import { sendEmail, staffAlertRecipients } from "./email";
import { billableYears, formatCents, pageFeeForYear, pageYear } from "./pricing";
import { SITE } from "./site";

// Landing page fees (Jens and soren, Dec 7-10 2026): each live page costs a fee for each year it is live,
// staged down to free (src/lib/pricing.ts). The free kit's page is free in its first year.
//
// There is no scheduler: `syncPageFees` adds each live page's fees up to its current year whenever someone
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

/**
 * Adds every fee a live page (of one company, or all) has run up so far and doesn't have yet: its current
 * year and any earlier year nobody synced in time, so a year is never skipped because no one opened a page.
 */
export async function syncPageFees(companyId?: string): Promise<void> {
  const pages = await sql<{ id: string; companyId: string; liveSince: Date }[]>`
    SELECT p.id, p.company_id, p.live_since
    FROM products p JOIN companies c ON c.id = p.company_id
    WHERE p.status = 'published' AND p.live_since IS NOT NULL AND NOT c.demo AND c.test_pack IS NULL
      ${companyId ? sql`AND p.company_id = ${companyId}` : sql``}
    ORDER BY p.live_since, p.id`;
  const now = new Date();
  for (const page of pages) {
    for (const year of billableYears(pageYear(page.liveSince, now))) {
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
        VALUES (${page.id}, ${page.companyId}, ${year}, ${pageFeeForYear(year)})
        ON CONFLICT DO NOTHING`;
    }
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
  // "page_fees": the older fees-only checkout. "billing": the Billing page's checkout of tags + page fees.
  const kind = session.metadata?.kind;
  if (session.mode !== "payment" || (kind !== "page_fees" && kind !== "billing") || !companyId || session.payment_status !== "paid") return false;
  const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
  const paid = await sql<{ id: string; amountCents: number; year: number; productName: string }[]>`
    UPDATE page_fees f SET status = 'paid', paid_at = now(), stripe_payment_intent_id = ${paymentIntent}
    FROM products p
    WHERE p.id = f.product_id AND f.company_id = ${companyId} AND f.status IN ('due', 'invoiced')
      AND (f.stripe_session_id = ${session.id} OR f.id IN (SELECT fee_id FROM page_fee_checkouts WHERE stripe_session_id = ${session.id}))
    RETURNING f.id, f.amount_cents, f.year, p.name AS product_name`;
  if (!paid.length) return false;
  const total = paid.reduce((n, f) => n + f.amountCents, 0);
  // On a combined checkout only part of the charge is page fees: the session says how much.
  const charged = kind === "billing" ? Number(session.metadata?.page_fee_cents ?? NaN) : session.amount_total;
  if (charged !== null && charged !== total) console.error(`Page fees: Stripe charged ${charged} cents for page fees but they add up to ${total}.`);
  const [company] = await sql<{ name: string }[]>`SELECT name FROM companies WHERE id = ${companyId}`;
  await sendEmail({
    to: staffAlertRecipients(),
    subject: `Page fees paid: ${company?.name ?? "a brand"}, ${formatCents(total)}`,
    text: [
      `${company?.name ?? "A brand"} paid ${formatCents(total)} by card for landing page fees${kind === "billing" && session.metadata?.order_number ? ` (with tag order ${session.metadata.order_number})` : ""}:`,
      ...paid.map((f) => `- ${pageFeeLabel(f)}: ${formatCents(f.amountCents)}`),
      "",
      `All page fees: ${SITE.url.replace(/\/$/, "")}/admin#page-fees`,
    ].join("\n"),
  });
  return true;
}
