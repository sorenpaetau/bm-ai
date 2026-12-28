import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { orderNumber, pageFeeLabel } from "@/lib/checkout";
import { sql } from "@/lib/db";
import { recordTagOrderPayment } from "@/lib/orders";
import { FEE_STATUS, listPageFees, recordPageFeePayment, syncPageFees } from "@/lib/page-fees";
import { FIRST_FREE_PAGE_YEAR, formatCents, PAGE_FEE_CENTS, pageFeeForYear, pageYear } from "@/lib/pricing";
import { SITE } from "@/lib/site";
import { getStripe, stripeEnabled } from "@/lib/stripe";
import { Card } from "@/components/ui";
import { QUOTE_STATUS } from "../_lib/quotes";
import { OrderForm } from "./order-form";

export const metadata: Metadata = { title: "Billing" };

// Billing (Jens, Dec 21 and 26 2026): order tags for your pages and pay every landing page fee that is due,
// in one total and one checkout. Below: each live page's yearly fee, and past orders.

type Page = { id: string; name: string; slug: string; status: string; liveSince: Date };
type Past = { id: string; createdAt: Date; totalCents: number; status: string; lines: { quantity: number }[] };

function day(d: Date) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** Back from Stripe Checkout: record the payment straight away, in case the webhook is slow. */
async function confirmPayment(sessionId: string, companyId: string): Promise<{ paid: boolean; number: string | null }> {
  const stripe = getStripe();
  if (!stripe || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return { paid: false, number: null };
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.metadata?.company_id !== companyId) return { paid: false, number: null };
    await recordPageFeePayment(session);
    await recordTagOrderPayment(session);
    const quoteId = session.metadata?.quote_id;
    return { paid: session.payment_status === "paid", number: quoteId ? orderNumber(quoteId) : null };
  } catch (err) {
    console.error("Could not confirm Stripe payment", err);
    return { paid: false, number: null };
  }
}

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ paid?: string; cancelled?: string; error?: string; invoice?: string; pending?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const confirmed = params.paid && params.paid !== "earlier" ? await confirmPayment(params.paid, user.companyId) : null;
  await syncPageFees(user.companyId);

  const [pages, fees, products, past] = await Promise.all([
    sql<Page[]>`
      SELECT id, name, slug, status, live_since FROM products
      WHERE company_id = ${user.companyId} AND live_since IS NOT NULL AND status <> 'archived'
      ORDER BY live_since`,
    listPageFees({ companyId: user.companyId }),
    sql<{ id: string; name: string }[]>`
      SELECT id, name FROM products WHERE company_id = ${user.companyId} AND status <> 'archived' ORDER BY name`,
    sql<Past[]>`
      SELECT id, created_at, total_cents, status, lines FROM quotes
      WHERE company_id = ${user.companyId} AND status <> 'draft' ORDER BY created_at DESC LIMIT 20`,
  ]);
  const unpaid = fees
    .filter((f) => (f.status === "due" || f.status === "invoiced") && f.amountCents > 0)
    .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const canPay = stripeEnabled() && !user.staff;
  const now = new Date();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-medium tracking-[-0.01em] sm:text-4xl">Billing</h1>
        <p className="mt-1 text-sm text-muted">
          Order tags for your pages and pay your page fees together, in one checkout. Each landing page costs{" "}
          {PAGE_FEE_CENTS.map((c) => formatCents(c)).join(", then ")} a year for its first {PAGE_FEE_CENTS.length} years live, and nothing
          from year {FIRST_FREE_PAGE_YEAR} on. Your free kit page is free for its first year.
          {products.length === 0 && (
            <>
              {" "}
              No products yet: choose &ldquo;Something else&rdquo; below, or{" "}
              <Link href="/portal#more-pages" className="text-brand underline">
                ask us for pages
              </Link>
              .
            </>
          )}
        </p>
      </div>

      {confirmed?.paid && (
        <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
          <p className="font-semibold">Thank you! Your payment went through{confirmed.number ? `. Order ${confirmed.number} is confirmed` : ""}.</p>
          <p className="mt-1 text-sm">
            Stripe has emailed you a receipt.{confirmed.number && " We'll program your tags and email you when they ship."}
          </p>
        </div>
      )}
      {(params.paid === "earlier" || (params.paid && confirmed && !confirmed.paid)) && (
        <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          We&apos;re still waiting for Stripe to confirm your payment. It will show as Paid below once it does.
        </div>
      )}
      {params.invoice && (
        <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
          Thanks. We&apos;ll email you an invoice.
        </div>
      )}
      {params.pending && (
        <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          A card payment is still open or being confirmed by the bank. Finish it in the other window, or try again in a few
          minutes. You won&apos;t be charged twice.
        </div>
      )}
      {params.cancelled && <div role="status" className="rounded-2xl border border-line bg-paper p-5 text-sm">Checkout cancelled. Nothing was charged.</div>}
      {params.error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          We couldn&apos;t open the payment page. Please try again, or email us at {SITE.contactEmail}.
        </div>
      )}

      <section id="order" className="scroll-mt-28 space-y-3">
        <h2 className="font-semibold">Order tags and pay</h2>
        <OrderForm
          products={products}
          canPayByCard={canPay}
          fees={unpaid.map((f) => ({ id: f.id, label: pageFeeLabel(f), amountCents: f.amountCents, invoiced: f.status === "invoiced" }))}
        />
      </section>

      <section className="space-y-3">
        <h2 className="font-semibold">Your live pages</h2>
        {pages.length === 0 ? (
          <Card className="text-sm text-muted">No pages have gone live yet. When you approve and publish a page, its fee shows here.</Card>
        ) : (
          <div className="overflow-x-auto rounded-2xl border border-line/80 bg-surface shadow-[var(--shadow-card)]">
            <table className="w-full text-sm">
              <thead className="border-b border-line bg-paper text-left text-xs text-muted">
                <tr>
                  <th className="p-3 font-medium">Page</th>
                  <th className="p-3 font-medium">Fee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {pages.map((p) => {
                  const year = pageYear(p.liveSince, now);
                  const fee = fees.find((f) => f.productId === p.id && f.year === year);
                  const renews = new Date(p.liveSince.getTime() + year * 365 * 86_400_000);
                  const next = pageFeeForYear(year + 1);
                  return (
                    <tr key={p.id} className="align-top">
                      <td className="p-3">
                        <Link href={`/portal/products/${p.id}`} className="font-medium hover:underline">
                          {p.name}
                        </Link>
                        <div className="text-xs text-muted">
                          Live since {day(p.liveSince)}
                          {p.status !== "published" && " · offline now"}
                        </div>
                      </td>
                      <td className="p-3">
                        <div>
                          Year {year}: {fee ? (fee.freeKit ? "free kit page" : formatCents(fee.amountCents)) : "free"}
                        </div>
                        {fee && !fee.freeKit && <FeePill status={fee.status} />}
                        <div className="mt-1 text-xs text-muted">
                          Next year: {next ? `${formatCents(next)} on ${day(renews)}` : `free from ${day(renews)}`}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {fees.some((f) => f.status === "paid") && (
          <p className="text-xs text-muted">Paid by card? Stripe emailed a receipt to the person who paid.</p>
        )}
      </section>

      {past.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-semibold">Your tag orders</h2>
          <ul className="divide-y divide-line rounded-2xl border border-line bg-surface text-sm">
            {past.map((q) => (
              <li key={q.id} className="flex flex-wrap items-center justify-between gap-2 p-4">
                <span>
                  <span className="font-medium">{orderNumber(q.id)}</span> · {day(q.createdAt)} ·{" "}
                  {q.lines.reduce((n, l) => n + l.quantity, 0).toLocaleString()} tags
                </span>
                <span className="flex items-center gap-3">
                  <span className="font-medium">{formatCents(q.totalCents)}</span>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      q.status === "paid" || q.status === "shipped" ? "bg-emerald-100 text-emerald-900" : "bg-stone-100"
                    }`}
                  >
                    {QUOTE_STATUS[q.status] ?? q.status}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {canPay && <p className="text-xs text-muted">Nothing renews automatically: each year&apos;s page fee shows up here first.</p>}
    </div>
  );
}

function FeePill({ status }: { status: keyof typeof FEE_STATUS }) {
  const tone =
    status === "paid" || status === "waived"
      ? "bg-emerald-100 text-emerald-900"
      : status === "invoiced"
        ? "bg-sky-100 text-sky-900"
        : "bg-amber-100 text-amber-900";
  return <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{FEE_STATUS[status]}</span>;
}
