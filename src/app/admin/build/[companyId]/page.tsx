import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import type { ReadBrand } from "@/lib/ai/brand-reader";
import { aiConfigured } from "@/lib/ai/draft";
import { BrandKit } from "@/lib/brand-kit";
import { sql } from "@/lib/db";
import { workOnCompany } from "../../actions";
import { HandoverForm } from "../../build-forms";
import { WineBuilder } from "./wine-builder";

export const metadata: Metadata = { title: "Build their pages" };
export const dynamic = "force-dynamic";
// Finding the wines reads the winery's website, which takes about a minute.
export const maxDuration = 300;

type Company = {
  id: string;
  name: string;
  website: string | null;
  startedByBm: boolean;
  testPack: string | null;
  verifiedAt: Date | null;
  pages: number;
  live: number;
  openRequests: number;
  handoverTo: string | null;
  contactEmail: string | null;
  brandKit: { kit?: unknown; found?: ReadBrand["found"] } | null;
};

/**
 * B&M staff build a winery's pages here (Jens, Dec 13 2026: B&M builds every page): find every wine on
 * the winery's own website, build them all, check them in the winery's portal, then hand them over.
 */
export default async function BuildPage({ params }: { params: Promise<{ companyId: string }> }) {
  const { companyId } = await params;
  if (!z.uuid().safeParse(companyId).success) notFound();
  const [c] = await sql<Company[]>`
    SELECT c.id, c.name, c.website, c.started_by_bm, c.test_pack, c.verified_at, c.brand_kit,
           (SELECT count(*)::int FROM products p WHERE p.company_id = c.id AND p.status <> 'archived') AS pages,
           (SELECT count(*)::int FROM products p WHERE p.company_id = c.id AND p.status = 'published') AS live,
           (SELECT count(*)::int FROM change_requests r WHERE r.company_id = c.id AND r.status <> 'done') AS open_requests,
           (SELECT hu.email FROM handovers h JOIN users hu ON hu.id = h.user_id
            WHERE h.company_id = c.id AND h.used_at IS NULL AND h.expires_at > now() ORDER BY h.created_at DESC LIMIT 1) AS handover_to,
           (SELECT u.email FROM users u WHERE u.company_id = c.id ORDER BY u.created_at LIMIT 1) AS contact_email
    FROM companies c WHERE c.id = ${companyId}`;
  if (!c) notFound();
  const kit = BrandKit.safeParse(c.brandKit?.kit);
  const look: ReadBrand | null = kit.success && c.brandKit?.found ? { kit: kit.data, found: c.brandKit.found } : null;

  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <div>
        <Link href="/admin" className="text-sm text-muted hover:text-ink">
          ← Admin
        </Link>
        <h1 className="mt-2 font-serif text-3xl font-medium tracking-[-0.01em] sm:text-4xl">Build pages for {c.name}</h1>
        <p className="mt-1 text-sm text-muted">
          {c.pages} page{c.pages === 1 ? "" : "s"} so far ({c.live} live)
          {c.openRequests > 0 && ` · ${c.openRequests} open request${c.openRequests === 1 ? "" : "s"} from them`}
          {c.testPack && " · test account: its pages can never go live"}
        </p>
      </div>

      <ol className="grid gap-3 text-sm sm:grid-cols-4">
        {[
          ["Find their wines", "The AI reads their own website and lists every wine."],
          ["Build the pages", "One draft per wine, from that wine's page, with pictures from their site."],
          ["Check each page", "Open their pages, fix anything, tick each section."],
          ["Hand over", "Send the link. They approve and publish."],
        ].map(([title, body], i) => (
          <li key={title} className="rounded-2xl border border-line bg-surface p-4">
            <span className="text-xs font-semibold text-accent">Step {i + 1}</span>
            <p className="font-semibold">{title}</p>
            <p className="text-muted">{body}</p>
          </li>
        ))}
      </ol>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <WineBuilder companyId={c.id} website={c.website} aiOn={aiConfigured()} look={look} />
      </section>

      <section className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-line bg-surface p-5">
        <div className="space-y-1">
          <h2 className="font-semibold">Check and finish their pages</h2>
          <p className="text-sm text-muted">Opens {c.name}&apos;s portal as staff. You can edit everything; only they can publish.</p>
          <form action={workOnCompany.bind(null, c.id)} className="pt-1">
            <button type="submit" className="text-sm font-semibold text-brand underline">
              Open their pages
            </button>
          </form>
        </div>
        {c.startedByBm && !c.testPack ? (
          <div className="max-w-sm">
            <HandoverForm companyId={c.id} companyName={c.name} pending={c.handoverTo} />
          </div>
        ) : (
          c.contactEmail &&
          !c.testPack && <p className="max-w-sm text-sm text-muted">They already have a login ({c.contactEmail}). Email them that their pages are ready to check.</p>
        )}
      </section>
    </div>
  );
}
