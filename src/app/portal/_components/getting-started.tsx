import Link from "next/link";
import type { CurrentUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { CheckIcon } from "@/components/icons";
import { FREE_KIT_TAGS } from "@/lib/pricing";
import { KitForm } from "../kit/kit-form";

// The portal's start screen for a winery: every step from registering to reaching its customers, ticked
// off as it happens (Jens, Dec 20 2026: "Once the client has a portal... this is where they do
// everything... review pages, publish pages, order product tags, get their analytics, reach out to loyal
// consumers"). It goes away once every step is done.

type Progress = {
  kit: string | null;
  pages: number;
  checked: number;
  live: number;
  tagOrders: number;
  taps: number;
  customers: number;
  address: string | null;
};

async function progress(companyId: string): Promise<Progress> {
  const [row] = await sql<Progress[]>`
    SELECT
      (SELECT status FROM starter_kit_requests WHERE company_id = ${companyId} AND status <> 'declined' ORDER BY created_at DESC LIMIT 1) AS kit,
      (SELECT count(*)::int FROM products WHERE company_id = ${companyId} AND status <> 'archived') AS pages,
      (SELECT count(*)::int FROM products WHERE company_id = ${companyId} AND status <> 'archived'
         AND NOT EXISTS (SELECT 1 FROM jsonb_array_elements(COALESCE(content->'sections', '[]'::jsonb)) s
                         WHERE (s->>'visible')::boolean IS NOT FALSE AND (s->>'aiGenerated')::boolean IS TRUE
                           AND (s->>'reviewed')::boolean IS NOT TRUE)) AS checked,
      (SELECT count(*)::int FROM products WHERE company_id = ${companyId} AND status = 'published') AS live,
      (SELECT count(*)::int FROM quotes WHERE company_id = ${companyId}) AS tag_orders,
      (SELECT count(*)::int FROM taps WHERE company_id = ${companyId}) AS taps,
      (SELECT count(*)::int FROM optins WHERE company_id = ${companyId}) AS customers,
      (SELECT concat_ws(', ', NULLIF(address, ''), NULLIF(city, ''), NULLIF(concat_ws(' ', NULLIF(state, ''), NULLIF(zip, '')), ''))
         FROM companies WHERE id = ${companyId}) AS address`;
  return row;
}

export async function GettingStarted({ user }: { user: CurrentUser & { companyId: string } }) {
  const p = await progress(user.companyId);
  const steps = [
    {
      title: "Register",
      body: "Your client portal is ready.",
      done: true,
    },
    {
      title: "Get your free kit",
      body:
        p.kit === "shipped"
          ? `Your ${FREE_KIT_TAGS} are on their way.`
          : p.kit
            ? `We have your request. We build your first page and send ${FREE_KIT_TAGS}.`
            : `A free page for one of your wines, and ${FREE_KIT_TAGS} to try it on your own bottles.`,
      // Done only once a kit request exists: staff may build a first page before the winery asks for its kit.
      done: !!p.kit,
      form: !p.kit,
    },
    {
      title: "Check your page",
      body: p.pages ? "Read each section, change anything you like or ask us for changes." : "We email you as soon as your first page is ready.",
      done: p.checked > 0,
      href: p.pages ? "/portal#pages" : undefined,
    },
    { title: "Approve and publish", body: "Your page goes live the moment you approve it.", done: p.live > 0, href: p.pages ? "/portal#pages" : undefined },
    { title: "Order tags", body: "Stickers for the bottle, or wet inlays for under the label.", done: p.tagOrders > 0, href: "/portal/plan#order" },
    { title: "Watch the taps", body: "See every tap by day, city and phone.", done: p.taps > 0, href: "/portal/analytics" },
    { title: "Reach your customers", body: "Everyone who signed up on your pages, ready to invite.", done: p.customers > 0, href: "/portal/customers" },
  ];
  if (steps.every((s) => s.done)) return null;
  const next = steps.findIndex((s) => !s.done);
  const kitStep = steps[1];

  return (
    <section className="overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-[var(--shadow-card)]">
      <div className="relative overflow-hidden bg-night px-5 py-6 text-white sm:px-7">
        <span
          aria-hidden="true"
          className="absolute -top-24 -right-16 h-64 w-64 rounded-full bg-[radial-gradient(closest-side,rgb(196_85_47/0.5),transparent)] blur-xl"
        />
        <p className="relative text-xs font-semibold tracking-[0.2em] text-gold uppercase">Getting started</p>
        <h2 className="relative mt-2 font-serif text-2xl font-medium sm:text-3xl">
          {steps.filter((s) => s.done).length} of {steps.length} done, {user.firstName ?? "welcome"}
        </h2>
        <div className="relative mt-4 h-1.5 overflow-hidden rounded-full bg-white/15">
          <div className="h-full rounded-full bg-gradient-to-r from-accent to-gold" style={{ width: `${(steps.filter((s) => s.done).length / steps.length) * 100}%` }} />
        </div>
      </div>
      <ol className="divide-y divide-line">
        {steps.map((s, i) => {
          const current = i === next;
          return (
            <li key={s.title} className={`flex gap-4 px-5 py-4 sm:px-7 ${current ? "bg-accent/5" : ""}`}>
              <span
                className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold ${
                  s.done ? "bg-emerald-600 text-white" : current ? "bg-accent text-white" : "bg-paper text-muted ring-1 ring-line ring-inset"
                }`}
              >
                {s.done ? <CheckIcon className="h-3.5 w-3.5" /> : i + 1}
              </span>
              <div className="min-w-0 flex-1">
                <p className={`font-semibold ${s.done ? "text-muted" : "text-ink"}`}>
                  {s.href && !s.done ? (
                    <Link href={s.href} className="hover:underline">
                      {s.title}
                    </Link>
                  ) : (
                    s.title
                  )}
                </p>
                <p className="text-sm text-muted">{s.body}</p>
                {current && s === kitStep && kitStep.form && (
                  <div className="mt-4">
                    <KitForm defaultShipTo={p.address ?? ""} tags={FREE_KIT_TAGS} />
                  </div>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
