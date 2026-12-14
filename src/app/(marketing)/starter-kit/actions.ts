"use server";

import { z } from "zod";
import { email, isBot, optionalText, readFields, requiredText, validationFailed, type FormState } from "@/components/marketing/forms";
import { sql } from "@/lib/db";
import { sendEmail, staffAlertRecipients } from "@/lib/email";
import { SITE } from "@/lib/site";

const FIELDS = ["companyName", "contactName", "email", "phone", "website", "shippingAddress", "productDescription"] as const;

const StarterKitRequest = z.object({
  companyName: requiredText("your company name"),
  contactName: requiredText("your name", 100),
  email,
  phone: optionalText(40),
  website: requiredText("your winery's website", 300).refine((s) => /^(https?:\/\/)?[^\s/]+\.[a-z]{2,}(\/\S*)?$/i.test(s), "Enter your website, like yourwinery.com"),
  shippingAddress: requiredText("where we should ship the stickers", 500),
  productDescription: requiredText("the wine you want to try it on", 1_000),
});

export async function submitStarterKit(_prev: FormState, formData: FormData): Promise<FormState> {
  if (isBot(formData)) return { status: "success" };

  const values = readFields(formData, FIELDS);
  const parsed = StarterKitRequest.safeParse(values);
  if (!parsed.success) return validationFailed(parsed.error, values);

  const r = parsed.data;
  try {
    await sql`
      INSERT INTO starter_kit_requests (company_name, contact_name, email, phone, website, shipping_address, product_description)
      VALUES (${r.companyName}, ${r.contactName}, ${r.email}, ${r.phone}, ${r.website}, ${r.shippingAddress}, ${r.productDescription})`;
  } catch (err) {
    console.error("starter kit request failed", err);
    return {
      status: "error",
      message: `Sorry, something went wrong on our side. Please email us at ${SITE.contactEmail}.`,
      values,
    };
  }
  // Tell B&M.ai staff right away (a no-op until RESEND_API_KEY and ORDER_ALERT_EMAIL are set).
  await sendEmail({
    to: staffAlertRecipients(),
    subject: `New free kit request from ${r.companyName}`,
    text: [
      `${r.contactName} <${r.email}>${r.phone ? `, ${r.phone}` : ""}`,
      `Company: ${r.companyName}`,
      `Website: ${r.website}`,
      `The wine: ${r.productDescription}`,
      "",
      "Ship to:",
      r.shippingAddress,
      "",
      `Start their account and build the free page: ${SITE.url}/admin#starter-kits`,
    ].join("\n"),
  });
  return { status: "success", values: { contactName: r.contactName, email: r.email } };
}
