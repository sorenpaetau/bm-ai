"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { createSession, getCurrentUser, setStaffCompany } from "@/lib/auth";
import { canSeeTests, listTestCompanies, testLogin } from "@/lib/winery-tests/access";

const Open = z.object({
  k: z.string().max(200).default(""),
  company: z.uuid(),
  to: z.enum(["pages", "analytics", "copy"]),
  from: z.uuid().optional(),
});

/**
 * "Open in the portal" on the private test page: shows the winery's test account in the portal, as
 * the winery would see it (its pages, copying a page for the next bottle, analytics). Staff open it as
 * staff; visitors with the private link get the test account's own login. Test accounts are never
 * verified, so nothing can be published from them.
 */
export async function openTestPortal(form: FormData) {
  const parsed = Open.safeParse({
    k: form.get("k") ?? "",
    company: form.get("company"),
    to: form.get("to"),
    from: form.get("from") || undefined,
  });
  if (!parsed.success) redirect("/winery-tests");
  const { k, company: companyId, to, from } = parsed.data;
  const access = await canSeeTests(k);
  if (!access.ok) redirect("/winery-tests");
  const company = (await listTestCompanies()).find((c) => c.id === companyId);
  if (!company) redirect("/winery-tests");

  const user = await getCurrentUser();
  if (user?.role === "bm_admin") await setStaffCompany(company.id);
  else if (user?.companyId !== company.id) await createSession(await testLogin(company));

  if (to === "analytics") redirect("/portal/analytics");
  if (to === "copy" && from) redirect(`/portal/products/new?from=${from}`);
  redirect("/portal");
}
