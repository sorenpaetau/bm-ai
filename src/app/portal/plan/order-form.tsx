"use client";

import { useActionState, useState } from "react";
import { Button, Card, inputClass } from "@/components/ui";
import { formatCents, quoteTags, TAG_QUOTE_FROM, TAG_TIERS, TAG_TYPES, type TagType } from "@/lib/pricing";
import { checkout, requestInvoice, type BillingState } from "./actions";

type Line = { productId: string; label: string; quantity: number; tagType: TagType };

/** A landing page fee still to pay, shown under the tags and paid in the same checkout. */
export type FeeDue = { id: string; label: string; amountCents: number; invoiced: boolean };

/**
 * The Billing page's order (Jens, Dec 21 and 26 2026): tags for each product, then every landing page fee
 * still to pay, one total, and one button to pay it all by card (or ask for one invoice).
 */
export function OrderForm({ products, fees, canPayByCard }: { products: { id: string; name: string }[]; fees: FeeDue[]; canPayByCard: boolean }) {
  const [lines, setLines] = useState<Line[]>([{ productId: products[0]?.id ?? "", label: "", quantity: fees.length ? 0 : 1000, tagType: "standard" }]);
  const [requestState, requestAction, requesting] = useActionState<BillingState, FormData>(requestInvoice, {});
  const [payState, payAction, paying] = useActionState<BillingState, FormData>(checkout, {});
  const state = requestState.ok ? requestState : { error: payState.error ?? requestState.error };
  const pending = requesting || paying;
  const nameOf = (l: Line) => products.find((p) => p.id === l.productId)?.name ?? l.label;
  const quote = quoteTags(lines.map((l) => ({ label: nameOf(l), quantity: l.quantity || 0, tagType: l.tagType })));
  const set = (i: number, patch: Partial<Line>) => setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const feeCents = fees.reduce((n, f) => n + f.amountCents, 0);
  const total = quote.totalCents + feeCents;
  const empty = quote.totalQuantity === 0 && fees.length === 0;
  // Fees already on an invoice we sent can be paid by card, but asking for another invoice adds nothing.
  const invoiceable = quote.totalQuantity > 0 || fees.some((f) => !f.invoiced);
  // Very large orders get a price from us, so they can't be paid by card straight away.
  const cardOk = canPayByCard && !quote.quoteOnly;

  if (state.ok) {
    return (
      <Card className="border-emerald-200 bg-emerald-50">
        <p className="font-semibold text-emerald-900">{state.ok}</p>
        <Button type="button" variant="ghost" className="mt-4" onClick={() => location.reload()}>
          Start another order
        </Button>
      </Card>
    );
  }

  return (
    <form action={cardOk ? payAction : requestAction} className="space-y-5">
      <input type="hidden" name="lines" value={JSON.stringify(lines)} />
      <Card className="space-y-4">
        {lines.map((l, i) => (
          <div key={i} className="grid gap-3 rounded-lg border border-line bg-paper p-3 sm:grid-cols-[2fr_1fr_1.5fr_auto] sm:items-end">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted">Product</span>
              <select value={l.productId} onChange={(e) => set(i, { productId: e.target.value })} className={inputClass}>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
                <option value="">Something else…</option>
              </select>
              {!l.productId && (
                <input
                  value={l.label}
                  onChange={(e) => set(i, { label: e.target.value })}
                  placeholder="What are these tags for?"
                  className={`${inputClass} mt-2`}
                />
              )}
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted">Number of tags</span>
              <input
                type="number"
                min={0}
                step={100}
                value={l.quantity || ""}
                onChange={(e) => set(i, { quantity: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
                className={inputClass}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted">Tag type</span>
              <select value={l.tagType} onChange={(e) => set(i, { tagType: e.target.value as TagType })} className={inputClass}>
                {Object.entries(TAG_TYPES).map(([id, t]) => (
                  <option key={id} value={id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              disabled={lines.length === 1}
              onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}
              className="rounded-md px-2 py-2 text-sm text-muted hover:text-ink disabled:opacity-30"
            >
              Remove
            </button>
          </div>
        ))}
        <button
          type="button"
          onClick={() => setLines((ls) => [...ls, { productId: products[0]?.id ?? "", label: "", quantity: 500, tagType: "standard" }])}
          className="text-sm font-medium text-brand hover:underline"
        >
          + Add another product
        </button>
      </Card>

      <Card>
        <h2 className="font-semibold">Your total</h2>
        {empty ? (
          <p className="mt-2 text-sm text-muted">Enter a number of tags to see your price.</p>
        ) : (
          <>
            <table className="mt-3 w-full text-sm">
              <thead className="text-left text-xs text-muted">
                <tr>
                  <th className="pb-2 font-medium">Item</th>
                  <th className="pb-2 pl-3 text-right font-medium">Qty</th>
                  <th className="pb-2 pl-3 text-right font-medium">Each</th>
                  <th className="pb-2 pl-3 text-right font-medium">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {quote.lines.map((q, i) => (
                  <tr key={i}>
                    <td className="py-2">
                      {q.label || "Tags"}
                      <span className="block text-xs text-muted">{TAG_TYPES[q.tagType].label}</span>
                    </td>
                    <td className="py-2 pl-3 text-right">{q.quantity.toLocaleString()}</td>
                    <td className="py-2 pl-3 text-right">{formatCents(q.unitCents)}</td>
                    <td className="py-2 pl-3 text-right">{formatCents(q.totalCents)}</td>
                  </tr>
                ))}
                {fees.map((f) => (
                  <tr key={f.id}>
                    <td className="py-2">
                      {f.label}
                      <span className="block text-xs text-muted">Yearly page fee{f.invoiced ? " · on an invoice we sent you" : ""}</span>
                    </td>
                    <td className="py-2 pl-3 text-right">1</td>
                    <td className="py-2 pl-3 text-right">{formatCents(f.amountCents)}</td>
                    <td className="py-2 pl-3 text-right">{formatCents(f.amountCents)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t-2 border-ink font-semibold">
                  <td className="pt-2">Total</td>
                  <td />
                  <td />
                  <td className="pt-2 text-right">{formatCents(total)}</td>
                </tr>
              </tfoot>
            </table>
            {quote.totalQuantity > 0 && (
              <p className="mt-3 text-xs text-muted">
                Your {quote.totalQuantity.toLocaleString()} tags all get the {formatCents(quote.tierCents)}-per-tag rate. Bigger orders pay less
                per tag (down to {formatCents(TAG_TIERS[TAG_TIERS.length - 1].cents)} each). Tags you don&apos;t use, we can reprogram for
                another page for a small fee.
              </p>
            )}
            {quote.quoteOnly && (
              <p className="mt-2 rounded-lg bg-sky-50 p-3 text-xs text-sky-950 ring-1 ring-sky-200 ring-inset">
                Orders of {TAG_QUOTE_FROM.toLocaleString("en-US")} tags or more get a price from us. The total above is the most you&apos;d
                pay. Send the request and we&apos;ll email you a quote.
              </p>
            )}
          </>
        )}
        <label className="mt-5 block space-y-1">
          <span className="text-sm font-medium">Anything we should know? (optional)</span>
          <textarea name="notes" rows={3} placeholder="Delivery date, label size, artwork…" className={inputClass} />
        </label>
        {state.error && <p className="mt-3 text-sm text-red-700">{state.error}</p>}
        {cardOk ? (
          <>
            <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center">
              <Button type="submit" disabled={pending || empty}>
                {paying ? "Opening secure checkout…" : `Check out · pay ${total ? formatCents(total) : ""}`}
              </Button>
              <Button type="submit" variant="ghost" formAction={requestAction} disabled={pending || !invoiceable}>
                {requesting ? "Sending…" : "Request an invoice instead"}
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted">
              Card payments are handled by Stripe, and you get a receipt by email.
              {quote.totalQuantity > 0 && " You'll add your shipping address there. We program and ship your tags once the payment goes through."}
            </p>
          </>
        ) : (
          <>
            <Button type="submit" disabled={pending || !invoiceable} className="mt-4">
              {pending ? "Sending…" : "Request an invoice"}
            </Button>
            {!invoiceable && !empty && <p className="mt-2 text-xs text-muted">Your page fees are already on an invoice we sent you.</p>}
            <p className="mt-2 text-xs text-muted">Nothing is charged now. We&apos;ll confirm by email and send an invoice.</p>
          </>
        )}
      </Card>
    </form>
  );
}
