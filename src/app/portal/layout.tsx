import type { Metadata } from "next";
import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { SITE } from "@/lib/site";
import { LogoMark, Wordmark } from "@/components/icons";
import { Container } from "@/components/ui";
import { logout } from "../login/actions";
import { BillingTabs, PortalNav } from "./_components/portal-nav";
import { stopWorkingOnCompany } from "../admin/actions";

export const metadata: Metadata = { title: { default: "Client portal", template: `%s | ${SITE.name} portal` } };

// The portal shell. Every page under /portal requires a signed-in manufacturer user.
// Pages render unpadded: this layout provides the container and spacing.
export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const [company] = await sql<{ verifiedAt: Date | null; testPack: string | null }[]>`SELECT verified_at, test_pack FROM companies WHERE id = ${user.companyId}`;

  return (
    <div className="theme-night portal-night min-h-screen">
      <header className="sticky top-0 z-30 border-b border-line/80 bg-surface/85 backdrop-blur-xl print:static print:hidden">
        <Container>
          <div className="flex h-16 items-center justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <Link href="/portal" className="flex shrink-0 items-center gap-2" aria-label={`${SITE.name} portal home`}>
                <LogoMark className="h-9 w-9 text-brand sm:hidden" />
                <Wordmark size="sm" className="hidden sm:flex" />
              </Link>
              <span aria-hidden="true" className="hidden h-6 w-px bg-line sm:block" />
              <span className="flex min-w-0 items-center gap-2 rounded-full bg-paper py-1 pr-3 pl-1 text-sm font-medium text-ink ring-1 ring-line ring-inset">
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand font-serif text-xs text-white">
                  {(user.companyName ?? "?").trim().charAt(0)}
                </span>
                <span className="truncate">{user.companyName}</span>
              </span>
            </div>
            <form action={logout} className="flex items-center gap-3 text-sm">
              <span className="hidden text-muted md:inline">{user.email}</span>
              <button
                type="submit"
                className="rounded-full px-3 py-1.5 font-medium text-muted ring-1 ring-line transition ring-inset hover:bg-paper hover:text-ink"
              >
                Sign out
              </button>
            </form>
          </div>
          <PortalNav />
          <BillingTabs />
        </Container>
      </header>
      {user.staff && (
        <div className="border-b border-sky-200 bg-sky-50 text-sm text-sky-950 print:hidden">
          <Container className="flex flex-wrap items-center justify-between gap-2 py-3">
            <span>
              <strong>B&amp;M staff:</strong> you&apos;re building pages for {user.companyName}. They approve and publish them after you hand
              them over.
            </span>
            <form action={stopWorkingOnCompany}>
              <button type="submit" className="font-semibold underline">
                Back to admin
              </button>
            </form>
          </Container>
        </div>
      )}
      {company?.testPack && (
        <div className="border-b border-amber-200 bg-amber-50 text-sm text-amber-950 print:hidden">
          <Container className="py-3">
            <strong>Test account.</strong> B&amp;M built these pages from {user.companyName}&apos;s own website to show how it works.
            You can look around, edit and copy pages, but nothing here can go live.
          </Container>
        </div>
      )}
      {!company?.verifiedAt && !user.staff && !company?.testPack && (
        <div className="border-b border-amber-200 bg-amber-50 text-sm text-amber-900 print:hidden">
          <Container className="py-3">
            <strong>We&apos;re confirming your brand.</strong> You can check and edit your pages now. Publishing unlocks once
            B&amp;M has verified your company, usually within one business day.
          </Container>
        </div>
      )}
      <Container className="py-8 sm:py-10 print:max-w-none print:p-0">{children}</Container>
    </div>
  );
}
