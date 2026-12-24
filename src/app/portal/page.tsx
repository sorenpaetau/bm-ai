import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { ButtonLink, Card } from "@/components/ui";
import { safeColor, safeUrl } from "@/components/landing/helpers";
import { GettingStarted } from "./_components/getting-started";
import { canCopyPage } from "./_lib/copy";
import { safeContent } from "./_lib/content";
import { needsReview, STATUS_LABEL } from "./_lib/publish";
import { canBuildPages } from "./_lib/roles";
import { requestMorePages } from "./requests/actions";
import { RequestForm } from "./requests/request-form";
import { RequestList, type ChangeRequest } from "./requests/request-list";

type Row = {
  id: string;
  sku: string;
  name: string;
  slug: string;
  status: string;
  content: unknown;
  hasUnpublishedChanges: boolean;
  updatedAt: Date;
  taps30d: number;
};

export default async function ProductsPage({
  searchParams,
}: {
  searchParams: Promise<{ welcome?: string; made?: string; failed?: string; sample?: string }>;
}) {
  const user = await requireUser();
  const builder = canBuildPages(user);
  const { welcome, made, failed, sample } = await searchParams;
  const madeCount = Number(made) || 0;
  const failedCount = Number(failed) || 0;
  const products = await sql<Row[]>`
    SELECT p.id, p.sku, p.name, p.slug, p.status, p.content, p.updated_at,
           (p.status = 'published' AND p.content IS DISTINCT FROM p.published_content) AS has_unpublished_changes,
           (SELECT count(*)::int FROM taps t WHERE t.product_id = p.id AND t.created_at > now() - interval '30 days') AS taps_30d
    FROM products p
    WHERE p.company_id = ${user.companyId} AND p.status <> 'archived'
    ORDER BY p.updated_at DESC`;
  // Requests to B&M: for more pages, plus (for staff) every open change request.
  const requests = await sql<ChangeRequest[]>`
    SELECT r.id, r.message, r.status, r.created_at, p.name AS product_name
    FROM change_requests r LEFT JOIN products p ON p.id = r.product_id
    WHERE r.company_id = ${user.companyId}
      AND (r.kind = 'new_pages' OR ${builder})
      AND (r.status <> 'done' OR r.created_at > now() - interval '30 days')
    ORDER BY (r.status = 'done'), r.created_at DESC LIMIT 20`;
  // The getting-started steps are for the winery itself, not for staff building its pages or test accounts.
  const [company] = await sql<{ testPack: string | null }[]>`SELECT test_pack FROM companies WHERE id = ${user.companyId}`;
  const showSteps = !builder && !user.staff && !company?.testPack;

  return (
    <div className="space-y-6">
      {welcome && (
        <div className="relative overflow-hidden rounded-2xl bg-night p-6 text-white shadow-[var(--shadow-card)]">
          <span
            aria-hidden="true"
            className="absolute -top-20 -right-20 h-56 w-56 rounded-full bg-[radial-gradient(closest-side,rgb(196_85_47/0.5),transparent)] blur-xl"
          />
          <h2 className="relative font-serif text-2xl font-medium">Welcome, {user.firstName ?? "there"}!</h2>
          <p className="relative mt-1 text-sm text-white/70">
            {welcome === "handover"
              ? "B&M has built your first page. Open it, change anything you like or ask us for changes, check each section and approve it to go live. Want pages for more of your wines? Ask below and we'll build them."
              : "Thanks for registering. Start with your free kit below: tell us which wine, and we build its page from your own website and send you tags to try it."}
          </p>
        </div>
      )}
      {showSteps && <GettingStarted user={user} />}
      {madeCount > 0 && (
        <Card className="border-sky-200 bg-sky-50 text-sky-950">
          <p className="font-semibold">
            {madeCount} wine pages are ready for you to check.
          </p>
          <p className="mt-1 text-sm">
            {sample
              ? "This is the sample winery. The Cabernet is the full sample draft; the other wines are copies of it with their own bottle, ready for their own details."
              : "Our AI wrote each one from that wine's own page on your website. Open each page, check every section marked “Needs review” and approve it to go live."}
            {failedCount > 0 && ` ${failedCount} couldn't be written by the AI this time and start from the simple template: open it and try “Write a fresh AI draft”.`}
          </p>
        </Card>
      )}
      <div id="pages" className="flex scroll-mt-28 flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-medium tracking-[-0.01em] sm:text-4xl">Your products</h1>
          <p className="mt-1 text-muted">
            {builder
              ? `You're building ${user.companyName}'s pages as B&M staff.`
              : "Each product gets its own page that opens when a customer taps its tag. B&M builds them; you check and approve them."}
          </p>
        </div>
        {builder && <ButtonLink href="/portal/products/new">+ Create a page</ButtonLink>}
      </div>

      {products.length === 0 ? (
        <Card className="text-center">
          <p className="font-medium">No pages yet.</p>
          <p className="mt-1 text-sm text-muted">
            {builder ? "Create the first one, or build them all from the admin page." : "Your pages appear here as soon as we've built them from your website. We'll email you when each one is ready to check."}
          </p>
        </Card>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-[var(--shadow-card)]">
          {products.map((p) => {
            const content = safeContent(p.content);
            const review = content ? needsReview(content).length : 0;
            return (
              <li
                key={p.id}
                className="flex flex-col gap-4 p-4 transition hover:bg-paper/50 sm:flex-row sm:items-center sm:justify-between sm:p-5"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <ProductThumb content={content} name={p.name} />
                  <div className="min-w-0">
                    <Link href={`/portal/products/${p.id}`} className="text-lg font-semibold tracking-[-0.01em] hover:underline">
                      {p.name}
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted">
                      <span>SKU {p.sku}</span>
                      <StatusPill status={p.status} />
                      {review > 0 && (
                        <span className="rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900">
                          {review} section{review === 1 ? "" : "s"} need review
                        </span>
                      )}
                      {p.hasUnpublishedChanges && (
                        <span className="rounded-full bg-sky-100 px-2 py-0.5 font-medium text-sky-900">Unpublished changes</span>
                      )}
                      <span>{p.taps30d} taps in the last 30 days</span>
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 gap-2">
                  {p.status === "published" && (
                    <ButtonLink href={`/p/${p.slug}`} target="_blank" variant="ghost">
                      View live page
                    </ButtonLink>
                  )}
                  {builder && canCopyPage(content) && (
                    <ButtonLink href={`/portal/products/new?from=${p.id}`} variant="ghost">
                      Copy for the next wine
                    </ButtonLink>
                  )}
                  <ButtonLink href={`/portal/products/${p.id}`} variant="secondary">
                    {builder || p.status === "published" ? "Edit page" : review > 0 ? "Check page" : "Open page"}
                  </ButtonLink>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <section
        id="more-pages"
        className={`scroll-mt-24 space-y-3 rounded-2xl p-4 sm:p-5 ${builder ? "border border-line bg-surface" : "border-2 border-accent/70 bg-accent/10 shadow-[var(--shadow-glow)]"}`}
      >
        <div>
          <h2 className={builder ? "font-semibold" : "font-serif text-2xl font-medium"}>{builder ? "What the winery asked for" : "Want pages for more of your wines?"}</h2>
          {!builder && (
            <p className="text-sm text-muted">
              Tell us which wines. We build each page from that wine&apos;s page on your website, then you check and approve it. See{" "}
              <Link href="/portal/plan" className="text-brand underline">
                page fees
              </Link>
              .
            </p>
          )}
        </div>
        <RequestList requests={requests} staff={builder} />
        {builder
          ? requests.length === 0 && <p className="text-sm text-muted">No open requests.</p>
          : (
            <RequestForm
              action={requestMorePages}
              label="Which wines?"
              placeholder="e.g. All our 2023 reds, or: Chardonnay 2024 and Rosé 2025"
              button="Ask B&M for these pages"
            />
          )}
      </section>
    </div>
  );
}

function StatusPill({ status }: { status: string }) {
  const live = status === "published";
  return (
    <span className={`rounded-full px-2 py-0.5 font-medium ${live ? "bg-emerald-100 text-emerald-900" : "bg-stone-100 text-stone-700"}`}>
      {STATUS_LABEL[status] ?? status}
    </span>
  );
}

/** A small swatch of the product's page: its brand color, with the hero image if it has one. */
function ProductThumb({ content, name }: { content: ReturnType<typeof safeContent>; name: string }) {
  const primary = safeColor(content?.theme.primary, "#14213d");
  const image = safeUrl(content?.hero.imageUrl);
  return (
    <span
      aria-hidden="true"
      className="flex h-16 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl font-serif text-xl text-white shadow-sm ring-1 ring-black/5"
      style={{ background: `radial-gradient(120% 80% at 50% 0%, color-mix(in oklab, ${primary} 75%, white), ${primary})` }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- brand images live on arbitrary hosts */}
      {image ? <img src={image} alt="" className="h-14 w-auto object-contain" /> : name.trim().charAt(0)}
    </span>
  );
}
