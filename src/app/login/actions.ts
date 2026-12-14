"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSession, destroySession, hashPassword, verifyPassword } from "@/lib/auth";
import { sql } from "@/lib/db";
import { sendEmail, staffAlertRecipients } from "@/lib/email";
import { TERMS_VERSION } from "@/lib/legal";
import { SITE, VERTICALS } from "@/lib/site";

export type FormState = { error?: string; values?: Record<string, string> };

function values(form: FormData) {
  return Object.fromEntries([...form.entries()].filter(([k, v]) => typeof v === "string" && k !== "password")) as Record<
    string,
    string
  >;
}

export async function login(_prev: FormState, form: FormData): Promise<FormState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const password = String(form.get("password") ?? "");
  const [user] = await sql<{ id: string; passwordHash: string; role: string }[]>`
    SELECT id, password_hash, role FROM users WHERE lower(email) = ${email}`;
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    return { error: "That email and password don't match. Please try again.", values: values(form) };
  }
  await createSession(user.id);
  redirect(user.role === "bm_admin" ? "/admin" : "/portal");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}

const Signup = z.object({
  companyName: z.string().trim().min(2, "Enter your company name."),
  // Pharma is out of scope for V1 (regulated content), so it is not offered at signup.
  vertical: z.enum(["wine_spirits", "cosmetics", "retail", "electronics"], { message: "Choose what you make." }),
  website: z
    .string()
    .trim()
    .min(1, "Enter your company website, e.g. ridgelinecellars.com")
    .transform((s) => (!/^https?:\/\//i.test(s) ? `https://${s}` : s))
    .pipe(z.url("Enter a valid website, e.g. ridgelinecellars.com").refine((u) => /\.[a-z]{2,}$/i.test(new URL(u).hostname), "Enter a valid website, e.g. ridgelinecellars.com")),
  address: z.string().trim().min(3, "Enter your company's street address.").max(200),
  city: z.string().trim().min(1, "Enter your city.").max(80),
  state: z.string().trim().min(2, "Enter your state.").max(40),
  zip: z.string().trim().min(3, "Enter your ZIP code.").max(12),
  firstName: z.string().trim().min(1, "Enter your first name.").max(60),
  lastName: z.string().trim().min(1, "Enter your last name.").max(60),
  title: z.string().trim().min(1, "Enter your title, e.g. Marketing Director.").max(80),
  phone: z.string().trim().min(7, "Enter a phone number we can reach you on.").max(40),
  email: z.email("Enter a valid email address.").transform((s) => s.toLowerCase()),
  password: z.string().min(8, "Use at least 8 characters for your password."),
});

export async function signup(_prev: FormState, form: FormData): Promise<FormState> {
  const parsed = Signup.safeParse({
    companyName: form.get("companyName") ?? "",
    vertical: form.get("vertical") ?? "",
    website: form.get("website") ?? "",
    address: form.get("address") ?? "",
    city: form.get("city") ?? "",
    state: form.get("state") ?? "",
    zip: form.get("zip") ?? "",
    firstName: form.get("firstName") ?? "",
    lastName: form.get("lastName") ?? "",
    title: form.get("title") ?? "",
    phone: form.get("phone") ?? "",
    email: String(form.get("email") ?? "").trim(),
    password: form.get("password") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message, values: values(form) };
  if (form.get("terms") !== "on") return { error: "Please agree to the Terms of use and Privacy policy.", values: values(form) };
  const d = parsed.data;

  const [taken] = await sql`SELECT 1 FROM users WHERE lower(email) = ${d.email}`;
  if (taken) return { error: "An account with this email already exists. Try logging in.", values: values(form) };

  const passwordHash = await hashPassword(d.password);
  // New companies start unverified: B&M builds their pages, and they can publish once B&M has verified them.
  const { userId, companyId } = await sql.begin(async (tx) => {
    const [company] = await tx<{ id: string }[]>`
      INSERT INTO companies (name, vertical, website, address, city, state, zip)
      VALUES (${d.companyName}, ${d.vertical}, ${d.website}, ${d.address}, ${d.city}, ${d.state}, ${d.zip})
      RETURNING id`;
    const [user] = await tx<{ id: string }[]>`
      INSERT INTO users (company_id, email, password_hash, first_name, last_name, title, phone, role, terms_version, terms_accepted_at)
      VALUES (${company.id}, ${d.email}, ${passwordHash}, ${d.firstName}, ${d.lastName}, ${d.title}, ${d.phone}, 'admin', ${TERMS_VERSION}, now())
      RETURNING id`;
    return { userId: user.id, companyId: company.id };
  });
  // B&M builds every page (Jens, Dec 13 2026), so staff need to know right away.
  await sendEmail({
    to: staffAlertRecipients(),
    subject: `New registration: ${d.companyName} (${VERTICALS[d.vertical]})`,
    text: [
      `${d.firstName} ${d.lastName}, ${d.title} <${d.email}>, ${d.phone}`,
      `${d.companyName}, ${d.website}`,
      `${d.address}, ${d.city}, ${d.state} ${d.zip}`,
      "",
      `Verify them and build their pages: ${SITE.url.replace(/\/$/, "")}/admin/build/${companyId}`,
    ].join("\n"),
  });
  await createSession(userId);
  redirect("/portal?welcome=1");
}
