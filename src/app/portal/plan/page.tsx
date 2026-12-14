import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { FEE_STATUS, listPageFees, recordPageFeePayment, syncPageFees } from "@/lib/page-fees";
import { FIRST_FREE_PAGE_YEAR, formatCents, PAGE_FEE_CENTS, pageFeeForYear, pageYear } from "@/lib/pricing";
import { SITE } from "@/lib/site";
import { getStripe, stripeEnabled } from "@/lib/stripe";
import { Button, Card } from "@/components/ui";
import { payPageFees, requestPageFeeInvoice } from "./actions";

export const metadata: Metadata = { title: "Page fees & billing" };

type Page = { id: string; name: string; slug: string; status: string; liveSince: Date };

function day(d: Date) {
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

/** Back from Stripe Checkout: record the payment straight away, in case the webhook is slow. */
async function confirmPayment(sessionId: string, companyId: string) {
  const stripe = getStripe();
  if (!stripe || !/^cs_[A-Za-z0-9_]+$/.test(sessionId)) return;
  try {
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    if (session.metadata?.company_id === companyId) await recordPageFeePayment(session);
  } catch (err) {
    console.error("Could not confirm Stripe payment for page fees", err);
  }
}

export default async function BillingPage({
  searchParams,
}: {
  searchParams: Promise<{ paid?: string; cancelled?: string; error?: string; invoice?: string; pending?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  if (params.paid) await confirmPayment(params.paid, user.companyId);
  await syncPageFees(user.companyId);

  const [pages, fees] = await Promise.all([
    sql<Page[]>`
      SELECT id, name, slug, status, live_since FROM products
      WHERE company_id = ${user.companyId} AND live_since IS NOT NULL AND status <> 'archived'
      ORDER BY live_since`,
    listPageFees({ companyId: user.companyId }),
  ]);
  const unpaid = fees.filter((f) => f.status === "due" || f.status === "invoiced");
  const due = fees.filter((f) => f.status === "due");
  const dueCents = due.reduce((n, f) => n + f.amountCents, 0);
  const unpaidCents = unpaid.reduce((n, f) => n + f.amountCents, 0);
  const invoicedCents = unpaidCents - dueCents;
  const canPay = stripeEnabled() && !user.staff;
  const now = new Date();

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-medium tracking-[-0.01em] sm:text-4xl">Page fees &amp; billing</h1>
        <p className="mt-1 text-sm text-muted">
          Each landing page costs {PAGE_FEE_CENTS.map((c) => formatCents(c)).join(", then ")} a year for its first {PAGE_FEE_CENTS.length} years
          live, and nothing from year {FIRST_FREE_PAGE_YEAR} on. Your free kit page is free for its first year. Tag orders are billed
          separately, on the{" "}
          <Link href="/portal/quote" className="text-brand underline">
            Order tags
          </Link>{" "}
          page.
        </p>
      </div>

      {params.paid && unpaid.length === 0 && (
        <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-emerald-900">
          <p className="font-semibold">Thank you! Your page fees are paid.</p>
          <p className="mt-1 text-sm">Stripe has emailed you a receipt.</p>
        </div>
      )}
      {params.invoice && (
        <div role="status" className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
          Thanks. We&apos;ll email you an invoice for your page fees.
        </div>
      )}
      {params.pending && (
        <div role="status" className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-950">
          A card payment for these fees is still open or being confirmed by the bank. Finish it in the other window, or try
          again in a few minutes. You won&apos;t be charged twice.
        </div>
      )}
      {params.cancelled && <div role="status" className="rounded-2xl border border-line bg-paper p-5 text-sm">Checkout cancelled. Nothing was charged.</div>}
      {params.error && (
        <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">
          We couldn&apos;t open the payment page. Please try again, or email us at {SITE.contactEmail}.
        </div>
      )}

      <Card className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold tracking-[0.12em] text-muted uppercase">To pay</p>
          <p className="mt-1 font-serif text-4xl font-semibold">{formatCents(unpaidCents)}</p>
          <p className="text-sm text-muted">
            {unpaidCents > 0
              ? `For ${unpaid.length} page${unpaid.length === 1 ? "" : "s"}.`
              : pages.length
                ? "Nothing to pay right now."
                : "Nothing yet. Fees start when a page goes live."}
            {invoicedCents > 0 &&
              ` ${invoicedCents === unpaidCents ? "All of it" : formatCents(invoicedCents)} is on an invoice we've sent or are sending you${canPay ? "; you can also pay it by card" : ""}.`}
          </p>
        </div>
        {unpaidCents > 0 && !user.staff && (
          <div className="flex flex-col gap-2 sm:flex-row">
            {canPay && (
              <form action={payPageFees}>
                <Button type="submit">Pay {formatCents(unpaidCents)} by card</Button>
              </form>
            )}
            {dueCents > 0 && (
              <form action={requestPageFeeInvoice}>
                <Button type="submit" variant={canPay ? "ghost" : "primary"}>
                  {canPay ? "Send me an invoice instead" : "Send me an invoice"}
                </Button>
              </form>
            )}
          </div>
        )}
      </Card>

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

      {canPay && <p className="text-xs text-muted">Card payments are handled securely by Stripe. Nothing renews automatically: each year&apos;s fee shows here first.</p>}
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
