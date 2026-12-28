import "server-only";
import type Stripe from "stripe";
import { orderAlertText, orderNumber, type OrderLine, type ShipTo } from "./checkout";
import { sql } from "./db";
import { sendEmail, staffAlertRecipients } from "./email";
import { formatCents } from "./pricing";
import { SITE } from "./site";

// What happens after Stripe takes a payment. Called from the webhook and from the page the brand lands
// on after paying, so a payment is recorded even if one of the two never arrives. Both paths are safe to
// run twice: only the first one changes anything or sends the alert.

/** Marks a tag order paid. Returns true the first time, false if it was already recorded or isn't paid. */
export async function recordTagOrderPayment(session: Stripe.Checkout.Session): Promise<boolean> {
  const quoteId = session.metadata?.quote_id;
  if (session.mode !== "payment" || !quoteId || session.payment_status !== "paid") return false;

  const shipping = session.collected_information?.shipping_details ?? null;
  const shipTo: ShipTo | null = shipping
    ? { name: shipping.name, phone: session.customer_details?.phone ?? null, address: shipping.address }
    : null;
  const paymentIntent = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);
  // The Billing page's checkout can carry page fees too (metadata.kind "billing"): only tag_cents is for tags.
  const tagCents = session.metadata?.kind === "billing" ? Number(session.metadata.tag_cents) : session.amount_total;

  const [order] = await sql<{ id: string; companyId: string; lines: OrderLine[]; totalCents: number; notes: string | null; requestedBy: string | null }[]>`
    UPDATE quotes
    SET status = 'paid', paid_at = now(), amount_paid_cents = ${tagCents ?? null},
        stripe_payment_intent_id = ${paymentIntent}, ship_to = ${shipTo ? sql.json(shipTo) : null}
    WHERE id = ${quoteId} AND stripe_session_id = ${session.id} AND status = 'draft'
    RETURNING id, company_id, lines, total_cents, notes, requested_by`;
  if (!order) return false;

  if (tagCents !== order.totalCents) {
    console.error(`Order ${orderNumber(order.id)}: Stripe charged ${tagCents} cents for tags but the order total is ${order.totalCents}.`);
  }
  await alertStaffOfPaidOrder(order, tagCents ?? order.totalCents, shipTo, session.customer_details?.email ?? null);
  return true;
}

async function alertStaffOfPaidOrder(
  order: { id: string; companyId: string; lines: OrderLine[]; notes: string | null },
  amountCents: number,
  shipTo: ShipTo | null,
  payerEmail: string | null,
) {
  const productIds = order.lines.map((l) => l.productId).filter((id): id is string => Boolean(id));
  const [[company], pages] = await Promise.all([
    sql<{ name: string }[]>`SELECT name FROM companies WHERE id = ${order.companyId}`,
    productIds.length ? sql<{ id: string; slug: string }[]>`SELECT id, slug FROM products WHERE id IN ${sql(productIds)}` : Promise.resolve([]),
  ]);
  const number = orderNumber(order.id);
  const companyName = company?.name ?? "A brand";
  await sendEmail({
    to: staffAlertRecipients(),
    subject: `Paid tag order ${number}: ${companyName}, ${formatCents(amountCents)}`,
    text: orderAlertText({
      number,
      companyName,
      email: payerEmail,
      lines: order.lines,
      slugs: new Map(pages.map((p) => [p.id, p.slug])),
      siteUrl: SITE.url,
      amountCents,
      shipTo,
      notes: order.notes,
    }),
  });
}
