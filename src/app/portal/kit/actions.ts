"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { sendEmail, staffAlertRecipients } from "@/lib/email";
import { FREE_KIT_TAGS } from "@/lib/pricing";
import { SITE } from "@/lib/site";

// The free kit, asked for from inside the portal right after registering (Jens, Dec 20 2026: "After they
// register... we should just ask them to get a free kit"). It lands in the same list on /admin as the
// website's Free kit form, already linked to the winery's account, so staff can build the page straight away.

export type KitState = { error?: string; ok?: boolean };

const KitForm = z.object({
  wine: z.string().trim().min(2, "Tell us which wine to start with.").max(1000, "Keep it under 1,000 characters."),
  shipTo: z.string().trim().min(8, "Tell us where to send the tags.").max(500, "Keep the address under 500 characters."),
});

export async function requestFreeKit(_prev: KitState, form: FormData): Promise<KitState> {
  const user = await requireUser();
  if (user.staff) return { error: "This is for the winery. As staff, start the kit from the admin page." };
  const parsed = KitForm.safeParse({ wine: form.get("wine") ?? "", shipTo: form.get("shipTo") ?? "" });
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const [existing] = await sql`SELECT 1 FROM starter_kit_requests WHERE company_id = ${user.companyId} AND status <> 'declined' LIMIT 1`;
  if (existing) return { ok: true };

  const [details] = await sql<{ name: string; website: string | null; phone: string | null }[]>`
    SELECT c.name, c.website, u.phone FROM companies c JOIN users u ON u.id = ${user.id} WHERE c.id = ${user.companyId}`;
  const contact = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;
  await sql`
    INSERT INTO starter_kit_requests (company_id, company_name, contact_name, email, phone, website, shipping_address, product_description)
    VALUES (${user.companyId}, ${details.name}, ${contact}, ${user.email}, ${details.phone}, ${details.website},
            ${parsed.data.shipTo}, ${parsed.data.wine})`;
  await sendEmail({
    to: staffAlertRecipients(),
    subject: `New free kit request from ${details.name} (registered in the portal)`,
    text: [
      `${contact} <${user.email}>${details.phone ? `, ${details.phone}` : ""}`,
      `Company: ${details.name} (already registered)`,
      `Website: ${details.website ?? "not given"}`,
      `The wine: ${parsed.data.wine}`,
      "",
      `Ship ${FREE_KIT_TAGS} to:`,
      parsed.data.shipTo,
      "",
      `Build the free page: ${SITE.url}/admin#starter-kits`,
    ].join("\n"),
  });
  revalidatePath("/portal");
  return { ok: true };
}
