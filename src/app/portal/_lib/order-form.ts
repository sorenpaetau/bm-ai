import "server-only";
import { z } from "zod";
import type { CurrentUser } from "@/lib/auth";
import type { OrderLine } from "@/lib/checkout";
import { sql } from "@/lib/db";
import { quoteTags } from "@/lib/pricing";

// Reads the tag lines of the Billing page's order form (src/app/portal/plan/order-form.tsx).

const Line = z.object({
  productId: z.string(),
  label: z.string().trim().max(120),
  quantity: z.coerce.number().int().min(0).max(10_000_000),
  tagType: z.enum(["standard", "custom_print", "wet_inlay"]),
});
const Request = z.object({ lines: z.array(Line).max(50), notes: z.string().trim().max(2000) });

export type TagOrder = { lines: OrderLine[]; totalCents: number; quoteOnly: boolean; notes: string | null; slugs: Map<string, string> };

/**
 * Reads and checks the tag lines. Prices are recomputed here from src/lib/pricing.ts, never trusted from the
 * browser. Lines with no tags are dropped, so an order can be empty (paying only page fees).
 */
export async function readTagOrder(user: CurrentUser & { companyId: string }, form: FormData): Promise<TagOrder | { error: string }> {
  let raw: unknown;
  try {
    raw = { lines: JSON.parse(String(form.get("lines") ?? "[]")), notes: String(form.get("notes") ?? "") };
  } catch {
    return { error: "Something went wrong reading your order. Please try again." };
  }
  const parsed = Request.safeParse(raw);
  if (!parsed.success) return { error: "Check the quantities and try again." };

  const products = await sql<{ id: string; name: string; slug: string }[]>`
    SELECT id, name, slug FROM products WHERE company_id = ${user.companyId} AND status <> 'archived'`;
  const byId = new Map(products.map((p) => [p.id, p]));

  const lines = parsed.data.lines.filter((l) => l.quantity > 0);
  for (const l of lines) {
    if (l.productId && !byId.has(l.productId)) return { error: "One of the products is no longer available. Reload the page." };
    if (!l.productId && !l.label) return { error: "Choose a product or describe what the tags are for on each line." };
  }

  const quote = quoteTags(lines.map((l) => ({ label: l.productId ? byId.get(l.productId)!.name : l.label, quantity: l.quantity, tagType: l.tagType })));
  return {
    lines: quote.lines.map((q, i) => ({ ...q, productId: lines[i].productId || null })),
    totalCents: quote.totalCents,
    quoteOnly: quote.quoteOnly,
    notes: parsed.data.notes || null,
    slugs: new Map(products.map((p) => [p.id, p.slug])),
  };
}
