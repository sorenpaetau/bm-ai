import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";

// The public website is dark (Jens, Dec 2026): .theme-night in globals.css swaps the colour tokens.
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="theme-night min-h-screen">
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}
