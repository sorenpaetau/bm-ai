import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { LandingView } from "@/components/landing/landing-view";
import { LandingContent } from "@/lib/landing";
import { asShopperSees, siteName, testPack } from "@/lib/winery-tests";
import { canSeeTests, getTestPage, keyQuery } from "@/lib/winery-tests/access";

// One five-winery test page, as a shopper would see it once the winery approved it. Private (see
// ../page.tsx), never indexed, and always marked as a test page the winery hasn't approved.

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Test page", robots: { index: false, follow: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ k?: string | string[] }> };

export default async function WineryTestPage({ params, searchParams }: Props) {
  const [{ id }, { k }] = await Promise.all([params, searchParams]);
  if (!(await canSeeTests(k)).ok || !z.uuid().safeParse(id).success) notFound();
  const page = await getTestPage(id);
  const parsed = page && LandingContent.safeParse(page.content);
  if (!page || !parsed?.success) notFound();
  const pack = testPack(page.testPack);
  const site = pack ? siteName(pack, pack.company.website) : "their website";

  return (
    <>
      <div className="sticky top-0 z-50 bg-amber-300 px-4 py-2 text-center text-xs leading-snug text-amber-950">
        <span className="font-semibold">Test page, not live.</span> Made by B&amp;M’s AI from {site}. Not approved by{" "}
        {page.companyName}.{" "}
        <Link href={`/winery-tests${keyQuery(k)}`} className="font-semibold underline">
          All test pages
        </Link>
      </div>
      <LandingView content={asShopperSees(parsed.data)} vertical="wine_spirits" />
    </>
  );
}
