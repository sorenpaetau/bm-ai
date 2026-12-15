import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BRAND_FONTS, type BrandKit } from "@/lib/brand-kit";
import { KIT_STYLES, PAGE_STYLES } from "@/lib/page-styles";
import { TEST_PACKS, TEST_STYLES } from "@/lib/winery-tests";
import { canSeeTests, keyMatches, listTestCompanies, listTestPages } from "@/lib/winery-tests/access";

// The page style portfolio (Dec 2026): every style (src/lib/page-styles.ts) side by side in phone frames,
// for our made-up Ridgeline Cellars and for each winery of Jens's five-winery test, so a winery can see
// its own page in every look and pick one. Private like the rest of /winery-tests: the real wineries
// haven't approved these pages.

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Page styles", robots: { index: false, follow: false } };

type Props = { searchParams: Promise<{ k?: string | string[]; w?: string }> };

/** The phone frames show the page at real phone width (390px), shrunk to fit. */
const PHONE = { width: 390, height: 844, scale: 0.6 };

export default async function StylePortfolio({ searchParams }: Props) {
  const { k, w } = await searchParams;
  const access = await canSeeTests(k);
  if (!access.ok) notFound();
  const key = keyMatches(k) ? (Array.isArray(k) ? k[0] : k) ?? "" : "";
  const withKey = (path: string, params: Record<string, string>) => {
    const q = new URLSearchParams({ ...(key ? { k: key } : {}), ...params });
    return `${path}?${q}`;
  };

  const [companies, pages] = await Promise.all([listTestCompanies(), listTestPages()]);
  const wineries = [
    { key: "ridgeline", name: "Ridgeline Cellars (made up)" },
    ...TEST_PACKS.map((p) => ({ key: p.key, name: p.company.name })),
  ];
  const current = wineries.find((x) => x.key === w) ?? wineries[0];
  const company = companies.find((c) => c.testPack === current.key);
  const page = company ? pages.find((p) => p.companyId === company.id && p.sku === "BM-TEST-1") : undefined;
  const real = current.key !== "ridgeline";
  // "Their own look" needs the winery's look read from its website (the test packs have one); it comes first.
  const look = TEST_PACKS.find((p) => p.key === current.key)?.look;
  const styles = [
    ...PAGE_STYLES.filter((s) => KIT_STYLES.includes(s.id) && real && look),
    ...PAGE_STYLES.filter((s) => !KIT_STYLES.includes(s.id)),
  ];
  const pageUrl = (style: string, frame = false) =>
    real && page
      ? withKey(`/winery-tests/${page.id}`, { style, ...(frame ? { frame: "1" } : {}) })
      : withKey("/winery-tests/demo", { style });

  return (
    <div className="min-h-dvh bg-paper py-8 sm:py-12">
      <div className="mx-auto max-w-7xl space-y-8 px-4 sm:px-6">
        <header className="max-w-3xl space-y-3">
          <p className="text-sm font-semibold tracking-wide text-brand uppercase">Private · page styles</p>
          <h1 className="text-3xl font-semibold text-ink sm:text-4xl">
            {real && look ? "One wine page, in their own look and five of ours" : "One wine page, five looks"}
          </h1>
          <p className="text-lg text-muted">
            Every style shows the same words, pictures and links from the winery&apos;s own website. Only the look changes, so a winery can
            pick the one that feels like them, and switch at any time. Scroll inside each phone, or open the full page.
          </p>
          {real && (
            <p className="rounded-2xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
              {current.name} hasn&apos;t signed up. This is a test page made from its own website: not live, not public, and not approved by
              the winery. Please don&apos;t share it outside B&amp;M.
            </p>
          )}
        </header>

        <nav aria-label="Winery" className="flex flex-wrap gap-2">
          {wineries.map((x) => (
            <Link
              key={x.key}
              href={withKey("/winery-tests/styles", { w: x.key })}
              aria-current={x.key === current.key ? "page" : undefined}
              className={`rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-inset ${
                x.key === current.key ? "bg-brand text-white ring-brand" : "bg-surface text-ink ring-line hover:bg-paper"
              }`}
            >
              {x.name}
            </Link>
          ))}
        </nav>

        {real && !page ? (
          <p className="rounded-2xl bg-surface p-6 text-muted ring-1 ring-line">This winery&apos;s test pages are still being built. Check back in a few minutes.</p>
        ) : (
          <ul className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {styles.map((s) => (
              <li key={s.id} className="flex flex-col">
                <div
                  className="mx-auto overflow-hidden rounded-[2rem] bg-[#111] p-2 shadow-[var(--shadow-lift)]"
                  style={{ width: PHONE.width * PHONE.scale + 16 }}
                >
                  <div className="relative overflow-hidden rounded-[1.6rem] bg-white" style={{ width: PHONE.width * PHONE.scale, height: PHONE.height * PHONE.scale }}>
                    <iframe
                      title={`${current.name} in the ${s.name} style`}
                      src={pageUrl(s.id, true)}
                      loading="lazy"
                      className="absolute top-0 left-0 origin-top-left border-0"
                      style={{ width: PHONE.width, height: PHONE.height, transform: `scale(${PHONE.scale})` }}
                    />
                  </div>
                </div>
                <div className="mt-4 flex-1 space-y-2">
                  <h2 className="flex items-center gap-2 text-xl font-semibold text-ink">
                    {s.name}
                    {real && TEST_STYLES[current.key] === s.id && (
                      <span className="rounded-full bg-brand/10 px-2 py-0.5 text-xs font-semibold text-brand">Our pick</span>
                    )}
                  </h2>
                  <p className="text-sm text-ink">{s.tagline}</p>
                  <p className="text-sm text-muted">
                    <span className="font-medium text-ink">Suits: </span>
                    {s.bestFor}
                  </p>
                  <ul className="list-disc space-y-0.5 pl-5 text-sm text-muted">
                    {s.notice.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                  {KIT_STYLES.includes(s.id) && look && <KitCard kit={look.kit} site={current.name} />}
                </div>
                <a href={pageUrl(s.id)} target="_blank" rel="noreferrer" className="mt-3 text-sm font-semibold text-brand">
                  Open the full page →
                </a>
              </li>
            ))}
          </ul>
        )}

        <section className="max-w-3xl space-y-3 rounded-2xl bg-surface p-6 ring-1 ring-line">
          <h2 className="text-xl font-semibold text-ink">Which style for which winery</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-ink">
            <li>
              <span className="font-medium">Their own look</span> is where every new winery starts when we can read its logo, colours and
              fonts from its website: the page reads like part of the winery&apos;s own site. The winery approves the look with the page.
            </li>
            <li>
              <span className="font-medium">Journal</span> is where a winery starts when we can&apos;t read enough of its look. It is also the
              layout &ldquo;their own look&rdquo; is built on, and it suits a long history or a strong family story best.
            </li>
            <li>
              <span className="font-medium">Estate</span> for family estates with a beautiful vineyard and a tasting room to visit.
            </li>
            <li>
              <span className="font-medium">Cellar</span> for red wines and bottles over about $40. Dark looks only helped red wines in
              studies, so we don&apos;t suggest it for whites or rosé.
            </li>
            <li>
              <span className="font-medium">Postcard</span> for everyday, fun and younger-audience wines: rosé, sparkling, cans.
            </li>
            <li>
              <span className="font-medium">Classic</span> for everything that isn&apos;t wine (clothing, beauty, electronics), and for wineries
              without many photos.
            </li>
          </ul>
          <p className="text-sm text-muted">
            In every style the wine comes first: most shoppers never scroll past the first screen, so the bottle, the grape, the region and the
            price are always at the top, and the winery&apos;s story follows. B&amp;M staff pick the style when they build a winery&apos;s pages, and
            it can be changed on any page in the editor (Step 5).
          </p>
          <p className="text-sm">
            <Link href={withKey("/winery-tests", {})} className="font-semibold text-brand">
              ← All test pages
            </Link>
          </p>
        </section>
      </div>
    </div>
  );
}

/** What we read from the winery's home page for "Their own look": colours, fonts, headings, buttons. */
function KitCard({ kit, site }: { kit: Omit<BrandKit, "logo">; site: string }) {
  const colours: Array<[string, string]> = [
    ["Page", kit.colors.page],
    ["Text", kit.colors.ink],
    ["Accent", kit.colors.mark],
    ["Buttons", kit.colors.button],
  ];
  const font = (id: keyof typeof BRAND_FONTS, theirs?: string) =>
    theirs && theirs.toLowerCase() !== BRAND_FONTS[id].name.toLowerCase() ? `${theirs} → ${BRAND_FONTS[id].name} (free match)` : BRAND_FONTS[id].name;
  return (
    <div className="mt-2 space-y-2 border-t border-line pt-3 text-xs text-muted">
      <p className="font-semibold text-ink">Read from {site}&apos;s home page{kit.readOn ? ` on ${kit.readOn}` : ""}</p>
      <ul className="flex flex-wrap gap-x-3 gap-y-1.5">
        {colours.map(([label, hex]) => (
          <li key={label} className="flex items-center gap-1.5">
            <span aria-hidden="true" className="h-4 w-4 ring-1 ring-black/15" style={{ background: hex }} />
            {label}
          </li>
        ))}
      </ul>
      <p>
        <span className="text-ink">Headings:</span> {font(kit.fonts.heading, kit.fonts.siteHeading)}
        {kit.headings.case === "upper" ? ", in capitals" : ""}
        {kit.headings.italic ? ", in italic" : ""}
      </p>
      <p>
        <span className="text-ink">Text:</span> {font(kit.fonts.body, kit.fonts.siteBody)}
      </p>
      <p>
        <span className="text-ink">Buttons:</span>{" "}
        {{ square: "square corners", soft: "slightly rounded", pill: "fully rounded", leaf: "rounded on the left only, like theirs" }[kit.buttons.shape]}
        {kit.buttons.style === "outline" ? ", outlined" : ", filled"}
        {kit.buttons.case === "upper" ? ", in spaced capitals" : ""}
      </p>
    </div>
  );
}
