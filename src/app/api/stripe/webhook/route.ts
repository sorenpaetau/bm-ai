import type Stripe from "stripe";
import { recordTagOrderPayment } from "@/lib/orders";
import { recordPageFeePayment } from "@/lib/page-fees";
import { getStripe, webhookSecret } from "@/lib/stripe";

// Stripe calls this after a payment (a tag order or landing page fees). scripts/stripe-webhook.ts registers it on
// each production deploy. Every event is checked against Stripe's signature before we trust it.

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const stripe = getStripe();
  const secret = await webhookSecret();
  if (!stripe || !secret) return new Response("Stripe is not set up", { status: 503 });

  let event: Stripe.Event;
  try {
    event = stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature") ?? "", secret);
  } catch {
    return new Response("Bad signature", { status: 400 });
  }

  switch (event.type) {
    case "checkout.session.completed":
    case "checkout.session.async_payment_succeeded": {
      const session = event.data.object;
      if (session.mode !== "payment") break;
      // "billing" (the Billing page) can carry tags and page fees; each record call ignores what isn't its own.
      if (session.metadata?.kind === "page_fees") await recordPageFeePayment(session);
      else if (session.metadata?.kind === "billing") {
        await recordTagOrderPayment(session);
        await recordPageFeePayment(session);
      } else await recordTagOrderPayment(session);
      break;
    }
  }
  return Response.json({ received: true });
}
