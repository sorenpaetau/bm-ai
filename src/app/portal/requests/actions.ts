"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { sql } from "@/lib/db";
import { sendEmail, staffAlertRecipients } from "@/lib/email";
import { SITE } from "@/lib/site";

// A winery asks B&M for a change to a page, or for pages for more of its wines (Jens, Dec 13 2026:
// wineries "review, edit or comment, then accept and publish"). Staff see the requests on the admin page
// and in the editor, and get an email.

export type RequestState = { error?: string; ok?: string };

const Message = z.string().trim().min(5, "Tell us what you'd like changed.").max(4000, "Keep it under 4,000 characters.");

async function save(kind: "change" | "new_pages", productId: string | null, form: FormData): Promise<RequestState> {
  const user = await requireUser();
  if (user.staff) return { error: "This box is for the winery. As staff, make the change yourself." };
  const message = Message.safeParse(form.get("message") ?? "");
  if (!message.success) return { error: kind === "new_pages" ? "Tell us which wines you'd like pages for." : message.error.issues[0].message };

  let pageName: string | null = null;
  if (productId) {
    if (!z.uuid().safeParse(productId).success) return { error: "That page wasn't found." };
    const [p] = await sql<{ name: string }[]>`SELECT name FROM products WHERE id = ${productId} AND company_id = ${user.companyId}`;
    if (!p) return { error: "That page wasn't found." };
    pageName = p.name;
  }
  await sql`
    INSERT INTO change_requests (company_id, product_id, user_id, kind, message)
    VALUES (${user.companyId}, ${productId}, ${user.id}, ${kind}, ${message.data})`;
  const who = [user.firstName, user.lastName].filter(Boolean).join(" ") || user.email;
  await sendEmail({
    to: staffAlertRecipients(),
    subject: kind === "new_pages" ? `${user.companyName} asked for more pages` : `${user.companyName} asked for a change to ${pageName}`,
    text: [
      `${who} <${user.email}> at ${user.companyName} wrote:`,
      "",
      message.data,
      "",
      `See and handle it: ${SITE.url.replace(/\/$/, "")}/admin#requests`,
    ].join("\n"),
  });
  revalidatePath(productId ? `/portal/products/${productId}` : "/portal");
  return {
    ok:
      kind === "new_pages"
        ? "Thanks! We'll build those pages from your website and let you know when they're ready to check."
        : "Thanks! We'll make the change and let you know. You can keep editing in the meantime.",
  };
}

export async function requestChange(productId: string, _prev: RequestState, form: FormData): Promise<RequestState> {
  return save("change", productId, form);
}

export async function requestMorePages(_prev: RequestState, form: FormData): Promise<RequestState> {
  return save("new_pages", null, form);
}

/** B&M staff, working in a winery's portal: mark a request handled. */
export async function markRequestDone(requestId: string) {
  const user = await requireUser();
  if (!user.staff || !z.uuid().safeParse(requestId).success) return;
  const [row] = await sql<{ productId: string | null }[]>`
    UPDATE change_requests SET status = 'done', done_at = now()
    WHERE id = ${requestId} AND company_id = ${user.companyId} AND status <> 'done'
    RETURNING product_id`;
  revalidatePath(row?.productId ? `/portal/products/${row.productId}` : "/portal");
  revalidatePath("/admin");
}
