"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { orderNumber, pageFeeLabel, pageFeeLineItems, tagLineItems, type PageFeeLine } from "@/lib/checkout";
import { sql } from "@/lib/db";
import { sendEmail, staffAlertRecipients } from "@/lib/email";
import { recordTagOrderPayment } from "@/lib/orders";
import { formatCents, MAX_CARD_PAYMENT_CENTS } from "@/lib/pricing";
import { recordPageFeePayment } from "@/lib/page-fees";
import { SITE } from "@/lib/site";
import { getStripe } from "@/lib/stripe";
import type Stripe from "stripe";
import { readTagOrder } from "../_lib/order-form";

// The Billing page's one checkout (Jens, Dec 21 and 26 2026): the tags in the order form plus every unpaid
// landing page fee, paid together through Stripe Checkout, or sent to B&M as one invoice request.
// Page fees stay their own lines (and their own records in page_fees); they never change the tag rate.

export type BillingState = { error?: string; ok?: string };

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
      await recordTagOrderPayment(session);
      continue;
    }
    if (session.status === "expired" || (session.status === "complete" && paymentFailed(session))) continue;
    return false;
  }
  return true;
}

/** One card payment for the tags in the form plus every unpaid page fee. */
export async function checkout(_prev: BillingState, form: FormData): Promise<BillingState> {
  const user = await requireUser();
  const stripe = getStripe();
  if (!stripe) return { error: "Card payments aren't switched on yet. Use “Request an invoice” instead." };
  if (user.staff) return { error: "B&M staff can't pay for a winery. The winery pays from its own login." };

  const order = await readTagOrder(user, form);
  if ("error" in order) return order;
  if (order.quoteOnly) return { error: "Orders this large get a price from us. Use “Request an invoice” and we'll email you a quote." };

  const base = await origin();
  let url: string | null = null;
  let quoteId: string | null = null;
  try {
    const earlier = await unpaidFees(user.companyId);
    if (earlier.length && !(await settleEarlierCheckouts(stripe, user.companyId, earlier.map((f) => f.id)))) {
      return { error: "A card payment for your page fees is still open or being confirmed by the bank. Finish it, or try again in a few minutes. You won't be charged twice." };
    }
    const fees = earlier.length ? await unpaidFees(user.companyId) : [];
    const feeCents = fees.reduce((n, f) => n + f.amountCents, 0);
    const total = order.totalCents + feeCents;
    if (total === 0) return { error: "Add some tags to your order. You have no page fees to pay right now." };
    if (total > MAX_CARD_PAYMENT_CENTS) return { error: "This is too large to pay by card. Use “Request an invoice” and we'll send you one." };

    if (order.lines.length) {
      const [quote] = await sql<{ id: string }[]>`
        INSERT INTO quotes (company_id, lines, total_cents, status, notes, requested_by)
        VALUES (${user.companyId}, ${sql.json(order.lines)}, ${order.totalCents}, 'draft', ${order.notes}, ${user.id})
        RETURNING id`;
      quoteId = quote.id;
    }
    const number = quoteId ? orderNumber(quoteId) : null;
    // kind "billing": the webhook records the tag order (quote_id) and the page fees (page_fee_checkouts) it carries.
    const meta: Record<string, string> = {
      kind: "billing",
      company_id: user.companyId,
      tag_cents: String(order.totalCents),
      page_fee_cents: String(feeCents),
      ...(quoteId && number ? { quote_id: quoteId, order_number: number } : {}),
    };
    const what = [order.lines.length ? `tag order ${number}` : "", fees.length ? "landing page fees" : ""].filter(Boolean).join(" and ");
    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [...tagLineItems(order.lines, order.slugs, base), ...pageFeeLineItems(fees, base)],
      customer_email: user.email,
      client_reference_id: quoteId ?? user.companyId,
      metadata: meta,
      payment_intent_data: { description: `B&M ${what} for ${user.companyName ?? "a brand"}`, receipt_email: user.email, metadata: meta },
      ...(order.lines.length
        ? {
            shipping_address_collection: { allowed_countries: ["US", "CA"] as Stripe.Checkout.SessionCreateParams.ShippingAddressCollection.AllowedCountry[] },
            phone_number_collection: { enabled: true },
            custom_text: { submit: { message: "We program your tags and ship them once your payment goes through." } },
          }
        : {}),
      success_url: `${base}/portal/plan?paid={CHECKOUT_SESSION_ID}`,
      cancel_url: `${base}/portal/plan?cancelled=1`,
    });
    await sql.begin(async (tx) => {
      if (quoteId) await tx`UPDATE quotes SET stripe_session_id = ${session.id} WHERE id = ${quoteId}`;
      if (fees.length) {
        const ids = fees.map((f) => f.id);
        await tx`INSERT INTO page_fee_checkouts ${tx(ids.map((feeId) => ({ stripeSessionId: session.id, feeId })))} ON CONFLICT DO NOTHING`;
        await tx`UPDATE page_fees SET stripe_session_id = ${session.id} WHERE id IN ${tx(ids)}`;
      }
    });
    url = session.url;
  } catch (err) {
    console.error("Stripe Checkout for billing failed", err);
    if (quoteId) await sql`UPDATE quotes SET status = 'cancelled' WHERE id = ${quoteId}`;
    return { error: "We couldn't open the payment page. Please try again, or use “Request an invoice”." };
  }
  if (!url) return { error: "We couldn't open the payment page. Please try again." };
  redirect(url);
}

/** No card: the tags in the form and the page fees still due go to B&M as one invoice request. */
export async function requestInvoice(_prev: BillingState, form: FormData): Promise<BillingState> {
  const user = await requireUser();
  if (user.staff) return { error: "B&M staff can't order for a winery. The winery orders from its own login." };
  const order = await readTagOrder(user, form);
  if ("error" in order) return order;
  const unpaid = await unpaidFees(user.companyId);
  const fees = unpaid.filter((f) => f.status === "due");
  if (!order.lines.length && !fees.length) {
    return { error: unpaid.length ? "Your page fees are already on an invoice we sent you. Add tags to order more." : "Add some tags to your order. You have no page fees to pay right now." };
  }

  let number: string | null = null;
  if (order.lines.length) {
    const [quote] = await sql<{ id: string }[]>`
      INSERT INTO quotes (company_id, lines, total_cents, status, notes, requested_by)
      VALUES (${user.companyId}, ${sql.json(order.lines)}, ${order.totalCents}, 'sent', ${order.notes}, ${user.id})
      RETURNING id`;
    number = orderNumber(quote.id);
  }
  if (fees.length) {
    await sql`UPDATE page_fees SET status = 'invoiced' WHERE id IN ${sql(fees.map((f) => f.id))} AND status = 'due'`;
    const feeCents = fees.reduce((n, f) => n + f.amountCents, 0);
    await sendEmail({
      to: staffAlertRecipients(),
      subject: `Invoice requested: ${user.companyName ?? "a brand"}, ${formatCents(feeCents)} in page fees${number ? ` + tag order ${number}` : ""}`,
      text: [
        `${user.companyName ?? "A brand"} asked for one invoice for ${formatCents(feeCents)} in landing page fees${number ? ` and tag order ${number} (${formatCents(order.totalCents)}, see /admin)` : ""}:`,
        ...fees.map((f) => `- ${pageFeeLabel(f)}: ${formatCents(f.amountCents)}`),
        "",
        `Send it to ${user.email}. Mark the fees Paid when the money arrives: ${SITE.url.replace(/\/$/, "")}/admin#page-fees`,
      ].join("\n"),
    });
  }
  revalidatePath("/portal/plan");
  return { ok: "Thanks! We've received your order and will email you an invoice to confirm it." };
}
