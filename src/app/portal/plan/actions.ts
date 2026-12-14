"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { pageFeeLabel, pageFeeLineItems, type PageFeeLine } from "@/lib/checkout";
import { sql } from "@/lib/db";
import { sendEmail, staffAlertRecipients } from "@/lib/email";
import { formatCents, MAX_CARD_PAYMENT_CENTS } from "@/lib/pricing";
import { recordPageFeePayment } from "@/lib/page-fees";
import { SITE } from "@/lib/site";
import { getStripe } from "@/lib/stripe";
import type Stripe from "stripe";

// Paying landing page fees (src/lib/page-fees.ts): by card through Stripe Checkout, or by invoice.

async function origin() {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
}

/** The company's unpaid page fees (due or already invoiced), oldest first. */
async function unpaidFees(companyId: string) {
  return sql<(PageFeeLine & { status: string })[]>`
    SELECT f.id, p.name AS product_name, p.slug, f.year, f.amount_cents, f.status
    FROM page_fees f JOIN products p ON p.id = f.product_id
    WHERE f.company_id = ${companyId} AND f.status IN ('due', 'invoiced') AND f.amount_cents > 0
    ORDER BY f.created_at, p.name`;
}

/** A finished checkout whose delayed payment (a bank debit, say) failed for good: it can be tried again. */
function paymentFailed(session: Stripe.Checkout.Session): boolean {
  const intent = session.payment_intent;
  return typeof intent === "object" && intent !== null && (intent.status === "requires_payment_method" || intent.status === "canceled");
}

/**
 * Settles the checkouts opened earlier for these fees (another tab, a back button) before a new one: a paid
 * one is recorded, an open one is closed, one whose payment failed is left behind. Returns false while one
 * can't be settled yet (still open, or paid but the bank hasn't confirmed), so the same fee is never charged twice.
 */
async function settleEarlierCheckouts(stripe: Stripe, companyId: string, feeIds: string[]): Promise<boolean> {
  const sessions = await sql<{ stripeSessionId: string }[]>`
    SELECT DISTINCT stripe_session_id FROM page_fee_checkouts WHERE fee_id IN ${sql(feeIds)}`;
  const get = (id: string) => stripe.checkout.sessions.retrieve(id, { expand: ["payment_intent"] });
  for (const { stripeSessionId } of sessions) {
    // A checkout made with other Stripe keys (test vs live) can't be found and can't take this payment.
    let session = await get(stripeSessionId).catch((err: { code?: string }) => (err?.code === "resource_missing" ? null : Promise.reject(err)));
    if (!session || session.metadata?.company_id !== companyId) continue;
    if (session.status === "open") {
      session = (await stripe.checkout.sessions.expire(stripeSessionId).catch(() => null)) ?? (await get(stripeSessionId));
    }
    if (session.payment_status === "paid") {
      await recordPageFeePayment(session);
      continue;
    }
    if (session.status === "expired" || (session.status === "complete" && paymentFailed(session))) continue;
    return false;
  }
  return true;
}

/** Sends the winery to Stripe Checkout to pay every unpaid page fee at once. */
export async function payPageFees() {
  const user = await requireUser();
  const stripe = getStripe();
  if (!stripe || user.staff) redirect("/portal/plan?error=1");

  const base = await origin();
  let target = "/portal/plan?error=1";
  try {
    const earlier = await unpaidFees(user.companyId);
    const settled = !earlier.length || (await settleEarlierCheckouts(stripe, user.companyId, earlier.map((f) => f.id)));
    const fees = settled ? await unpaidFees(user.companyId) : [];
    const total = fees.reduce((n, f) => n + f.amountCents, 0);
    if (!settled) target = "/portal/plan?pending=1";
    else if (!fees.length) target = earlier.length ? "/portal/plan?paid=earlier" : "/portal/plan";
    else if (total > MAX_CARD_PAYMENT_CENTS) target = "/portal/plan";
    else {
      const meta = { kind: "page_fees", company_id: user.companyId };
      const session = await stripe.checkout.sessions.create({
        mode: "payment",
        line_items: pageFeeLineItems(fees, base),
        customer_email: user.email,
        client_reference_id: user.companyId,
        metadata: meta,
        payment_intent_data: {
          description: `B&M landing page fees for ${user.companyName ?? "a brand"}`,
          receipt_email: user.email,
          metadata: meta,
        },
        success_url: `${base}/portal/plan?paid={CHECKOUT_SESSION_ID}`,
        cancel_url: `${base}/portal/plan?cancelled=1`,
      });
      const ids = fees.map((f) => f.id);
      await sql.begin(async (tx) => {
        await tx`INSERT INTO page_fee_checkouts ${tx(ids.map((feeId) => ({ stripeSessionId: session.id, feeId })))} ON CONFLICT DO NOTHING`;
        await tx`UPDATE page_fees SET stripe_session_id = ${session.id} WHERE id IN ${tx(ids)}`;
      });
      if (session.url) target = session.url;
    }
  } catch (err) {
    console.error("Stripe Checkout for page fees failed", err);
  }
  redirect(target);
}

/** The winery asks for an invoice instead of paying by card. B&M staff get an email and send the invoice. */
export async function requestPageFeeInvoice() {
  const user = await requireUser();
  if (user.staff) redirect("/portal/plan");
  const fees = (await unpaidFees(user.companyId)).filter((f) => f.status === "due");
  if (!fees.length) redirect("/portal/plan");
  await sql`UPDATE page_fees SET status = 'invoiced' WHERE id IN ${sql(fees.map((f) => f.id))} AND status = 'due'`;
  const total = fees.reduce((n, f) => n + f.amountCents, 0);
  await sendEmail({
    to: staffAlertRecipients(),
    subject: `Invoice requested: ${user.companyName ?? "a brand"}, ${formatCents(total)} in page fees`,
    text: [
      `${user.companyName ?? "A brand"} asked for an invoice for ${formatCents(total)} in landing page fees:`,
      ...fees.map((f) => `- ${pageFeeLabel(f)}: ${formatCents(f.amountCents)}`),
      "",
      `Send it to ${user.email}. Mark the fees Paid when the money arrives: ${SITE.url.replace(/\/$/, "")}/admin#page-fees`,
    ].join("\n"),
  });
  revalidatePath("/portal/plan");
  redirect("/portal/plan?invoice=1");
}
