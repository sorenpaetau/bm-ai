import type { Metadata } from "next";
import { getOptins } from "@/lib/analytics";
import { requireUser } from "@/lib/auth";
import { ButtonLink, Card } from "@/components/ui";
import { CopyEmails, CopyText } from "./copy-emails";

export const metadata: Metadata = { title: "Your customers" };

// Everyone who tapped a product and asked to hear from the brand, in one place (Jens, Dec 20 2026: the
// portal is where clients "reach out to loyal consumers"). The list is the same one Analytics shows; this
// page is about using it.

// What to invite shoppers to (Jens, Dec 21 2026), and sign-up wording that names them. The winery only
// offers what it really has, so this is a suggestion to paste into a page's sign-up box, not a default.
const INVITES = [
  ["New releases", "Be first to hear when a new vintage or a small-lot wine comes out."],
  ["Offers and discounts", "A thank-you price for people who already bought your wine."],
  ["Wine club", "Invite them to join, with what members get."],
  ["Gift ideas", "Before the holidays, Mother's and Father's Day."],
  ["Events", "Tastings, release parties, winemaker dinners and harvest days."],
] as const;
const SIGNUP_WORDING = "Be the first to hear about new releases, member offers, our wine club, gift ideas and events.";

const dateFormat = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" });

export default async function CustomersPage() {
  const user = await requireUser();
  const optins = await getOptins({ companyId: user.companyId, productId: null }, null);
  const monthAgo = Date.now() - 30 * 86_400_000;
  const recent = optins.filter((o) => o.createdAt.getTime() > monthAgo).length;
  const emails = [...new Set(optins.map((o) => o.email?.trim().toLowerCase()).filter((e): e is string => !!e))];
  const products = new Set(optins.map((o) => o.productName)).size;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-medium tracking-[-0.01em] sm:text-4xl">Your customers</h1>
          <p className="mt-1 max-w-2xl text-muted">
            People who tapped one of your bottles and asked to hear from you. Invite them to your next release, your wine club or
            your next event.
          </p>
        </div>
        {optins.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {emails.length > 0 && <CopyEmails emails={emails} />}
            <ButtonLink href="/portal/analytics/optins" variant="secondary" prefetch={false}>
              Download the list (spreadsheet)
            </ButtonLink>
          </div>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        {[
          ["Customers who signed up", optins.length],
          ["In the last 30 days", recent],
          ["Products they signed up on", products],
        ].map(([label, n]) => (
          <Card key={label} className="p-5">
            <p className="text-sm text-muted">{label}</p>
            <p className="mt-1 font-serif text-3xl font-semibold text-ink">{n}</p>
          </Card>
        ))}
      </div>

      <Card className="p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-ink">How to reach them</h2>
        <ol className="mt-3 grid gap-4 text-sm sm:grid-cols-3">
          {[
            ["Copy or download the list", "Copy every email address at once, or download the whole list as a spreadsheet."],
            [
              "Paste it into your email",
              "Put the addresses in the Bcc line of a normal email, or import the spreadsheet into Mailchimp, Klaviyo or the tool you already use.",
            ],
            [
              "Send what they asked for",
              "Each person agreed to the words shown below their name. Keep to that, and let anyone unsubscribe.",
            ],
          ].map(([title, body], i) => (
            <li key={title} className="flex gap-3">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand text-xs font-semibold text-brand-ink">
                {i + 1}
              </span>
              <span>
                <span className="block font-semibold text-ink">{title}</span>
                <span className="text-muted">{body}</span>
              </span>
            </li>
          ))}
        </ol>
      </Card>

      <Card className="p-5 sm:p-6">
        <h2 className="text-lg font-semibold text-ink">What to invite them to</h2>
        <p className="mt-1 text-sm text-muted">
          Shoppers sign up in the box at the bottom of your page. Tell them what they&apos;ll get, and send them just that.
        </p>
        <ul className="mt-4 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-5">
          {INVITES.map(([title, body]) => (
            <li key={title} className="rounded-xl bg-paper p-3 ring-1 ring-line ring-inset">
              <span className="block font-semibold text-ink">{title}</span>
              <span className="text-muted">{body}</span>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-line p-3 text-sm">
          <p className="min-w-0 flex-1">
            <span className="block text-xs font-medium text-muted">Wording for your page&apos;s sign-up box</span>
            <span className="text-ink">&ldquo;{SIGNUP_WORDING}&rdquo;</span>
          </p>
          <CopyText text={SIGNUP_WORDING} label="Copy the wording" />
        </div>
        <p className="mt-2 text-xs text-muted">
          Paste it into &ldquo;Sign-up box&rdquo; in each page&apos;s editor (Products, open a page), and keep only what you really offer.
        </p>
      </Card>

      <Card className="p-0">
        {optins.length === 0 ? (
          <div className="p-8 text-center">
            <p className="font-medium text-ink">No customers yet.</p>
            <p className="mt-1 text-sm text-muted">
              When a shopper taps your tag and signs up on your page, they appear here straight away.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {optins.map((o) => (
              <li key={o.id} className="space-y-1 p-4 sm:px-6">
                <div className="flex flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4">
                  <span className="font-medium text-ink sm:w-40 sm:truncate">{o.firstName || "No name given"}</span>
                  <span className="min-w-0 flex-1 truncate text-ink">{[o.email, o.phone].filter(Boolean).join(" · ")}</span>
                  <span className="truncate text-muted sm:w-64">{o.productName}</span>
                  <span className="text-muted sm:w-28 sm:text-right">{dateFormat.format(o.createdAt)}</span>
                </div>
                <details className="text-xs text-muted">
                  <summary className="cursor-pointer select-none">What they agreed to</summary>
                  <p className="mt-1 max-w-3xl">“{o.consentText}”</p>
                </details>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
