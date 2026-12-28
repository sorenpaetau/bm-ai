import { redirect } from "next/navigation";

// Order tags now lives on the Billing page, with page fees in the same checkout (Jens, Dec 26 2026).
// Old links and Stripe return addresses still land in the right place.
export default async function QuotePage({ searchParams }: { searchParams: Promise<{ paid?: string; cancelled?: string }> }) {
  const params = await searchParams;
  const q = new URLSearchParams();
  if (params.paid) q.set("paid", params.paid);
  if (params.cancelled) q.set("cancelled", "1");
  redirect(`/portal/plan${q.size ? `?${q}` : ""}#order`);
}
