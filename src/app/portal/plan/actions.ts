"use server";

import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { pageFeeLabel, pageFeeLineItems, type PageFeeLine } from "@/lib/checkout";
import { sql } from "@/lib/db";
import { sendEmail, staffAlertRecipients } from "@/lib/email";
import { formatCents, MAX_CARD_PAYMENT_CENTS } from "@/lib/pricing";
import { SITE } from "@/lib/site";
import { getStripe } from "@/lib/stripe";

// Paying landing page fees (src/lib/page-fees.ts): by card through Stripe Checkout, or by invoice.

async function origin() {
  const h = await headers();
  return `${h.get("x-forwarded-proto") ?? "https"}://${h.get("x-forwarded-host") ?? h.get("host")}`;
}

/** The company's unpaid page fees (due or already invoiced), oldest first. */
async function unpaidFees(companyId: string) {
  return sql<(PageFeeLine & { status: string; stripeSessionId: string | null })[]>`
    SELECT f.id, p.name AS product_name, p.slug, f.year, f.amount_cents, f.status, f.stripe_session_id
    FROM page_fees f JOIN products p ON p.id = f.product_id
    WHERE f.company_id = ${companyId} AND f.status IN ('due', 'invoiced') AND f.amount_cents > 0
    ORDER BY f.created_at, p.name`;
}

/** Sends the winery to Stripe Checkout to pay every unpaid page fee at once. */
export async function payPageFees() {
  const user = await requireUser();
  const stripe = getStripe();
  if (!stripe || user.staff) redirect("/portal/plan?error=1");
  const fees = await unpaidFees(user.companyId);
  const total = fees.reduce((n, f) => n + f.amountCents, 0);
  if (!fees.length || total > MAX_CARD_PAYMENT_CENTS) redirect("/portal/plan");

  const base = await origin();
  let url: string | null = null;
  try {
    // Close checkouts opened earlier (another tab, a back button), so the same fee can't be paid twice.
    for (const old of new Set(fees.map((f) => f.stripeSessionId).filter((s): s is string => Boolean(s)))) {
      await stripe.checkout.sessions.expire(old).catch(() => undefined);
    }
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
    await sql`UPDATE page_fees SET stripe_session_id = ${session.id} WHERE id IN ${sql(fees.map((f) => f.id))} AND status IN ('due', 'invoiced')`;
    url = session.url;
  } catch (err) {
    console.error("Stripe Checkout for page fees failed", err);
  }
  redirect(url ?? "/portal/plan?error=1");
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
