import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { ButtonLink } from "@/components/ui";
import { FREE_KIT_TAGS } from "@/lib/pricing";
import { AuthShell } from "./_components/auth-shell";
import { LoginForm } from "./_components/login-form";

export const metadata: Metadata = { title: "Log in" };

export default async function LoginPage() {
  const user = await getCurrentUser();
  if (user) redirect(user.role === "bm_admin" ? "/admin" : "/portal");
  return (
    <AuthShell
      title="Log in to your portal"
      subtitle="Manage your product pages, tags and sign-ups."
      footer={
        // New clients start here (Jens, Dec 20 2026: "How does the Client register? ... I did not see this page").
        <div className="rounded-3xl border border-accent/30 bg-gradient-to-br from-accent/10 to-gold/10 p-6 text-left">
          <p className="font-serif text-xl font-medium text-ink">New to B&amp;M?</p>
          <p className="mt-1 text-muted">
            Register your winery for free. Then ask for your free kit: we build a page for one of your wines and send you{" "}
            {FREE_KIT_TAGS} to try it.
          </p>
          <ButtonLink href="/signup" className="mt-4 w-full">
            Register for free
          </ButtonLink>
        </div>
      }
    >
      <LoginForm />
    </AuthShell>
  );
}
