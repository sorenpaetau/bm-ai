"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Portal sections. Jens (Dec 21 2026) wanted four: Products, Customers, Analytics and Billing, with
// "Your tags" and "Order tags" living under Billing. Those pages keep their own addresses; Billing simply
// covers them and shows a small row of links to move between them (BILLING_TABS).
const isBilling = (p: string) => ["/portal/plan", "/portal/quote", "/portal/tags"].some((b) => p.startsWith(b));
const NAV = [
  { href: "/portal", label: "Products", match: (p: string) => p === "/portal" || p.startsWith("/portal/products") },
  { href: "/portal/customers", label: "Customers", match: (p: string) => p.startsWith("/portal/customers") },
  { href: "/portal/analytics", label: "Analytics", match: (p: string) => p.startsWith("/portal/analytics") },
  { href: "/portal/plan", label: "Billing", match: isBilling },
];
const BILLING_TABS = [
  { href: "/portal/plan", label: "Page fees" },
  { href: "/portal/quote", label: "Order tags" },
  { href: "/portal/tags", label: "Your tags" },
];

export function PortalNav() {
  const pathname = usePathname();
  return (
    <nav className="-mb-px flex gap-1 overflow-x-auto text-sm">
      {NAV.map((item) => {
        const active = item.match(pathname);
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={`relative whitespace-nowrap px-3 py-3 font-medium transition after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:rounded-full ${
              active ? "text-ink after:bg-accent" : "text-muted after:bg-transparent hover:text-ink"
            }`}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

/** The row of Billing pages: shown under the main nav on any Billing page. */
export function BillingTabs() {
  const pathname = usePathname();
  if (!isBilling(pathname)) return null;
  return (
    <nav aria-label="Billing" className="flex gap-1.5 overflow-x-auto border-t border-line/70 py-2 text-sm">
      {BILLING_TABS.map((t) => {
        const active = pathname.startsWith(t.href);
        return (
          <Link
            key={t.href}
            href={t.href}
            aria-current={active ? "page" : undefined}
            className={`rounded-full px-3 py-1 font-medium whitespace-nowrap ${active ? "bg-brand text-brand-ink" : "text-muted hover:text-ink"}`}
          >
            {t.label}
          </Link>
        );
      })}
    </nav>
  );
}
