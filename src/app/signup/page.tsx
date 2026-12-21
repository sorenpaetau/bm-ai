import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth";
import { AuthShell } from "../login/_components/auth-shell";
import { SignupForm } from "./signup-form";

export const metadata: Metadata = { title: "Register" };

export default async function SignupPage() {
  if (await getCurrentUser()) redirect("/portal");
  return (
    <AuthShell
      title="Register your brand"
      subtitle="Registering is free. Next, ask for your free kit: we build a page for one of your wines from your own website, you check and approve it, and we send you tags to try it."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-brand underline">
            Log in
          </Link>
        </>
      }
    >
      <SignupForm />
    </AuthShell>
  );
}
