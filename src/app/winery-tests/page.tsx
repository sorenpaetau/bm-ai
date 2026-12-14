import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { buttonClass, Card, Container } from "@/components/ui";
import { LandingContent } from "@/lib/landing";
import { siteName, testPack, testSummary } from "@/lib/winery-tests";
import { canSeeTests, keyMatches, keyQuery, listTestCompanies, listTestPages } from "@/lib/winery-tests/access";
import { openTestPortal } from "./actions";

// The private page for Jens's five-winery test (email Nov 28 2026): every page our AI built from each
// winery's own website, the shopper's view of each, and the steps for showing it on a winery visit.
// Only with the private link or a B&M.ai staff login (lib/winery-tests/access.ts).

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Five-winery test", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ k?: string | string[] }> };

export default async function WineryTestsPage({ searchParams }: Props) {
  const { k } = await searchParams;
  const access = await canSeeTests(k);
  if (!access.ok) notFound();
  const q = keyQuery(k);
  const key = keyMatches(k) ? (Array.isArray(k) ? k[0] : k) ?? "" : "";

  const [companies, pages] = await Promise.all([listTestCompanies(), listTestPages()]);
  const summary = testSummary();
  const totalFound = summary.reduce((n, s) => n + s.found, 0);
  const totalPages = pages.length;

  return (
    <div className="min-h-dvh bg-paper py-8 sm:py-12">
      <Container className="max-w-4xl space-y-8">
        <header className="space-y-3">
          <p className="text-sm font-semibold tracking-wide text-brand uppercase">Private · test pages</p>
          <h1 className="text-3xl font-semibold text-ink sm:text-4xl">Five-winery test</h1>
          <p className="max-w-2xl text-lg text-muted">
            Our AI read each winery’s own website and found {totalFound} wines. It built a version 6 wine page for{" "}
            {totalPages} of them, with the words, prices, links and pictures all taken from that winery’s own site.
          </p>
          <p className="max-w-2xl text-lg text-muted">
            Each page now tells the winery’s story with photos from its own site, and can be shown in five page styles.{" "}
            <Link href={`/winery-tests/styles${q}`} className="font-semibold text-brand">
              See every style side by side →
            </Link>
          </p>
          <p className="max-w-2xl rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
            These wineries have not signed up. Their pages are test pages: not live, not public, and not approved by the
            wineries. Please don’t share this link outside B&amp;M.
          </p>
        </header>

        {companies.length === 0 && (
          <Card className="text-muted">The test pages are being built. Check back in a few minutes.</Card>
        )}

        {companies.map((company) => {
          const pack = testPack(company.testPack);
          const s = summary.find((x) => x.key === company.testPack);
          const own = pages.filter((p) => p.companyId === company.id);
          const first = own[0];
          return (
            <section key={company.id} className="overflow-hidden rounded-2xl border border-line/80 bg-surface shadow-[var(--shadow-card)]">
              <div className="space-y-1 border-b border-line p-5 sm:p-6">
                <h2 className="text-2xl font-semibold text-ink">{company.name}</h2>
                {pack && s && (
                  <p className="text-sm text-muted">
                    Found {s.found} wines on {siteName(pack, pack.company.website)}, built {own.length}{" "}
                    {own.length === 1 ? "page" : "pages"}. Website read on{" "}
                    {new Date(`${pack.readOn}T12:00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })}.
                  </p>
                )}
              </div>
              <ul className="grid grid-cols-2 gap-px bg-line sm:grid-cols-3">
                {own.map((p) => {
                  const content = LandingContent.safeParse(p.content);
                  const hero = content.success ? content.data.hero : null;
                  return (
                    <li key={p.id} className="bg-surface">
                      <Link href={`/winery-tests/${p.id}${q}`} className="group flex h-full flex-col p-4 hover:bg-paper">
                        <div className="flex aspect-[3/4] items-center justify-center overflow-hidden rounded-xl bg-paper">
                          {hero?.imageUrl?.startsWith("/media/") ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img src={hero.imageUrl} alt="" className="h-full w-full object-contain p-2" loading="lazy" />
                          ) : (
                            <span className="px-3 text-center text-xs text-muted">Picture still being copied</span>
                          )}
                        </div>
                        <span className="mt-3 line-clamp-3 text-sm font-medium text-ink group-hover:text-brand">{p.name}</span>
                        {hero?.price && <span className="mt-1 text-sm text-muted">{hero.price}</span>}
                        <span className="mt-auto pt-2 text-sm font-semibold text-brand">See the page →</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              <div className="flex flex-wrap gap-2 border-t border-line p-4 sm:p-5">
                <PortalButton k={key} company={company.id} to="pages" label="Open their portal" variant="primary" />
                {first && access.staff && (
                  <PortalButton k={key} company={company.id} to="copy" from={first.id} label="Copy a page for another bottle" />
                )}
                <Link
                  href={`/winery-tests/styles${q ? `${q}&` : "?"}w=${encodeURIComponent(company.testPack)}`}
                  className={buttonClass("ghost", "md")}
                >
                  See it in every page style
                </Link>
                <PortalButton k={key} company={company.id} to="analytics" label="See analytics" />
              </div>
            </section>
          );
        })}

        <Card className="space-y-4">
          <h2 className="text-xl font-semibold text-ink">Showing it on a winery visit</h2>
          <ol className="list-decimal space-y-3 pl-5 text-ink">
            <li>
              <span className="font-medium">The page that’s ready.</span> Tap one of their wines above. That’s what a shopper sees
              after tapping the sticker on the bottle.
            </li>
            <li>
              <span className="font-medium">Every wine at once.</span> Point out that the AI found all of their wines and built the
              pages in one go, using only their own website.
            </li>
            <li>
              <span className="font-medium">The next bottle.</span> B&amp;M copies a page for the next wine in a minute. The
              winery’s links, pictures and look carry over; only the wine changes.
            </li>
            <li>
              <span className="font-medium">What they learn.</span> Tap “See analytics”. It shows taps, where people were, sign-ups,
              and which buttons shoppers tapped next: Shop, Gift sets, Wine club. These are sample numbers until real tags go on
              bottles.
            </li>
            <li>
              <span className="font-medium">Their approval.</span> Nothing goes live until the winery checks the page and approves
              it.
            </li>
          </ol>
          {!access.staff && (
            <p className="text-sm text-muted">
              The portal buttons open each winery’s test account. Test pages can be edited and copied, but they can’t be published.
            </p>
          )}
        </Card>
      </Container>
    </div>
  );
}

function PortalButton({
  k,
  company,
  to,
  from,
  label,
  variant = "ghost",
}: {
  k: string;
  company: string;
  to: "pages" | "analytics" | "copy";
  from?: string;
  label: string;
  variant?: "primary" | "ghost";
}) {
  return (
    <form action={openTestPortal}>
      <input type="hidden" name="k" value={k} />
      <input type="hidden" name="company" value={company} />
      <input type="hidden" name="to" value={to} />
      {from && <input type="hidden" name="from" value={from} />}
      <button type="submit" className={buttonClass(variant, "md")}>
        {label}
      </button>
    </form>
  );
}
