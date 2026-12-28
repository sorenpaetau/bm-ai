"use client";

import Link from "next/link";
import { useState } from "react";
import { inputClass } from "@/components/ui";
import { TAG_QUOTE_FROM, TAG_TIERS, TAG_TYPES, formatCents, quoteTags, type QuoteLineInput, type TagType } from "@/lib/pricing";

// Live tag quote. All the maths comes from src/lib/pricing.ts so this always matches the portal quote.

const MAX_QUANTITY = 10_000_000;

// A small winery's first real order: two wines, 2,500 tags in one order, all at the 1,000-4,999 rate.
const EXAMPLE: QuoteLineInput[] = [
  { label: "Cabernet Sauvignon 2023", quantity: 1_000, tagType: "standard" },
  { label: "Chardonnay 2023", quantity: 1_500, tagType: "standard" },
];

function toQuantity(value: string) {
  const n = Math.floor(Number(value.replace(/[^0-9]/g, "")));
  return Number.isFinite(n) ? Math.min(Math.max(n, 0), MAX_QUANTITY) : 0;
}

/** A plain-text copy of the quote, used to pre-fill the contact form. */
function quoteSummary(lines: QuoteLineInput[]) {
  const q = quoteTags(lines);
  if (q.totalQuantity === 0) return "";
  return [
    "I'd like a quote for these tags:",
    ...q.lines.map(
      (l) =>
        `- ${l.label || "Product"}: ${l.quantity.toLocaleString("en-US")} × ${TAG_TYPES[l.tagType].label} at ${formatCents(l.unitCents)} = ${formatCents(l.totalCents)}`,
    ),
    `Total: ${q.totalQuantity.toLocaleString("en-US")} tags, ${formatCents(q.totalCents)}`,
  ].join("\n");
}

export function QuoteCalculator() {
  const [lines, setLines] = useState<QuoteLineInput[]>(EXAMPLE);
  const quote = quoteTags(lines);
  const nextTier = TAG_TIERS.find((t) => t.min > quote.totalQuantity);
  const tagsToNextTier = quote.totalQuantity > 0 && nextTier ? nextTier.min - quote.totalQuantity : 0;

  const update = (i: number, patch: Partial<QuoteLineInput>) =>
    setLines((ls) => ls.map((l, j) => (j === i ? { ...l, ...patch } : l)));

  const summary = quoteSummary(lines);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div className="space-y-3">
        {lines.map((line, i) => (
          <fieldset key={i} className="grid gap-3 rounded-2xl border border-line/80 bg-surface p-5 shadow-[var(--shadow-card)] sm:grid-cols-[1.4fr_0.8fr_1fr_auto] sm:items-end">
            <legend className="sr-only">Product {i + 1}</legend>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted">Product</span>
              <input
                className={inputClass}
                value={line.label}
                placeholder="e.g. Pinot Noir 2024"
                onChange={(e) => update(i, { label: e.target.value })}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted">Number of tags</span>
              <input
                className={inputClass}
                inputMode="numeric"
                value={line.quantity ? line.quantity.toLocaleString("en-US") : ""}
                placeholder="0"
                onChange={(e) => update(i, { quantity: toQuantity(e.target.value) })}
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted">Tag type</span>
              <select
                className={inputClass}
                value={line.tagType}
                onChange={(e) => update(i, { tagType: e.target.value as TagType })}
              >
                {(Object.keys(TAG_TYPES) as TagType[]).map((t) => (
                  <option key={t} value={t}>
                    {TAG_TYPES[t].label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => setLines((ls) => ls.filter((_, j) => j !== i))}
              disabled={lines.length === 1}
              className="rounded-lg px-3 py-2 text-sm text-muted hover:bg-paper hover:text-ink disabled:invisible"
              aria-label={`Remove ${line.label || `product ${i + 1}`}`}
            >
              Remove
            </button>
          </fieldset>
        ))}
        <button
          type="button"
          onClick={() => setLines((ls) => [...ls, { label: "", quantity: 0, tagType: "standard" }])}
          className="w-full rounded-2xl border-2 border-dashed border-line px-4 py-4 text-sm font-semibold text-brand transition hover:border-accent/40 hover:bg-surface hover:text-accent"
        >
          + Add another product
        </button>
      </div>

      <div
        className="relative isolate h-fit overflow-hidden rounded-3xl bg-night p-7 text-white shadow-[0_30px_60px_-20px_rgb(11_19_36/0.6)] lg:sticky lg:top-24"
        aria-live="polite"
      >
        <span
          aria-hidden="true"
          className="absolute -top-24 -right-24 -z-10 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,rgb(196_85_47/0.45),transparent)] blur-xl"
        />
        <p className="text-sm text-white/70">Your tag order</p>
        <p className="mt-1 font-serif text-5xl font-semibold tracking-[-0.02em] tabular-nums">{formatCents(quote.totalCents)}</p>
        <p className="mt-1 text-sm text-white/80">
          {quote.totalQuantity > 0
            ? `${quote.totalQuantity.toLocaleString("en-US")} tags in one order, so every tag gets the ${formatCents(quote.tierCents)} price`
            : "Enter how many tags you need."}
        </p>

        {quote.lines.length > 0 && (
          <ul className="mt-5 space-y-2 border-t border-white/15 pt-4 text-sm">
            {quote.lines.map((l, i) => (
              <li key={i} className="flex justify-between gap-3">
                <span className="text-white/80">
                  {l.label || "Product"} · {l.quantity.toLocaleString("en-US")} × {formatCents(l.unitCents)}
                </span>
                <span className="font-semibold">{formatCents(l.totalCents)}</span>
              </li>
            ))}
          </ul>
        )}

        {quote.quoteOnly && (
          <p className="mt-5 rounded-xl bg-gold/10 p-3 text-sm text-gold ring-1 ring-gold/25 ring-inset">
            {TAG_QUOTE_FROM.toLocaleString("en-US")} tags or more? We&apos;ll quote you a lower price. This is the most you&apos;d pay.
          </p>
        )}
        {!quote.quoteOnly && tagsToNextTier > 0 && nextTier && (
          <p className="mt-5 rounded-xl bg-gold/10 p-3 text-sm text-gold ring-1 ring-gold/25 ring-inset">
            Order {tagsToNextTier.toLocaleString("en-US")} more tags and every tag drops to {formatCents(nextTier.cents)}.
          </p>
        )}

        <p className="mt-5 text-xs text-white/70">
          Page fees are not part of this tag price; in your portal you pay tags and page fees in one checkout. This is an estimate; we confirm the final
          price on your quote.
        </p>

        <Link
          href={summary ? `/contact?message=${encodeURIComponent(summary)}` : "/contact"}
          className="mt-6 inline-flex w-full items-center justify-center rounded-full bg-accent px-5 py-3.5 text-sm font-semibold text-white shadow-[var(--shadow-glow)] transition hover:-translate-y-px hover:brightness-110"
        >
          Send me this quote
        </Link>
      </div>
    </div>
  );
}
