import { test } from "node:test";
import assert from "node:assert/strict";
import { formatShipTo, orderAlertText, orderNumber, pageFeeLabel, pageFeeLineItems, tagLineItems, type OrderLine } from "../src/lib/checkout";
import { quoteTags } from "../src/lib/pricing";

const quote = quoteTags([
  { label: "Ridgeline Reserve Cabernet 2021", quantity: 3_000, tagType: "standard" },
  { label: "Estate Chardonnay 2023", quantity: 2_500, tagType: "custom_print" },
]);
const lines: OrderLine[] = quote.lines.map((l, i) => ({ ...l, productId: i === 0 ? "p1" : null }));
const slugs = new Map([["p1", "ridgeline-reserve-cabernet-2021"]]);

test("Stripe line items charge exactly the quoted total", () => {
  const items = tagLineItems(lines, slugs, "https://brandnmarketing.com/");
  const charged = items.reduce((n, i) => n + i.price_data!.unit_amount! * i.quantity!, 0);
  assert.equal(charged, quote.totalCents);
  assert.equal(items[0].price_data!.unit_amount, 48); // 5,500 tags: the 5,000-9,999 rate
  assert.equal(items[1].price_data!.unit_amount, 53); // 48 + 5 custom print
});

test("line items name the landing page each tag points to", () => {
  const [first, second] = tagLineItems(lines, slugs, "https://brandnmarketing.com");
  assert.match(first.price_data!.product_data!.description!, /brandnmarketing\.com\/p\/ridgeline-reserve-cabernet-2021/);
  assert.doesNotMatch(second.price_data!.product_data!.description!, /\/p\//);
});

test("page fees: one line per page-year, once each, naming the page", () => {
  const fees = [
    { id: "f1", productName: "Cabernet 2023", slug: "ridgeline-cabernet-2023", year: 1, amountCents: 10_000 },
    { id: "f2", productName: "Chardonnay 2024", slug: "ridgeline-chardonnay-2024", year: 2, amountCents: 5_000 },
  ];
  const items = pageFeeLineItems(fees, "https://brandnmarketing.com/");
  assert.equal(items.length, 2);
  assert.equal(items.reduce((n, i) => n + i.price_data!.unit_amount! * i.quantity!, 0), 15_000);
  assert.equal(items[1].price_data!.product_data!.name, "Landing page: Chardonnay 2024 (year 2)");
  assert.match(items[0].price_data!.product_data!.description!, /brandnmarketing\.com\/p\/ridgeline-cabernet-2023/);
  assert.equal(items[0].price_data!.recurring, undefined); // nothing renews by itself
  assert.equal(pageFeeLabel({ productName: "Rosé", year: 3 }), "Landing page: Rosé (year 3)");
});

test("order numbers are short and stable", () => {
  assert.equal(orderNumber("3f9a2c10-1234-4abc-9def-000000000000"), "BM-3F9A2C");
});

test("order alert lists tags, pages and the address", () => {
  const text = orderAlertText({
    number: "BM-3F9A2C",
    companyName: "Ridgeline Cellars",
    email: "demo@ridgeline.example",
    lines,
    slugs,
    siteUrl: "https://brandnmarketing.com",
    amountCents: quote.totalCents,
    shipTo: { name: "Ridgeline Cellars", address: { line1: "1 Vineyard Rd", city: "Napa", state: "CA", postal_code: "94558", country: "US" } },
    notes: null,
  });
  assert.match(text, /paid \$2,765 by card for 5,500 tags/);
  assert.match(text, /3,000 x Standard sticker for Ridgeline Reserve Cabernet 2021 \(page https:\/\/brandnmarketing\.com\/p\/ridgeline/);
  assert.match(text, /Napa CA 94558/);
});

test("ship-to is blank when missing", () => {
  assert.equal(formatShipTo(null), "");
});
