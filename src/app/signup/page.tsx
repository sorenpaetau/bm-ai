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
      subtitle="We build a page for each of your products from your own website. You check it and approve it, and it goes live once we've confirmed your brand."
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
