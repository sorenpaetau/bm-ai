import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { getCurrentUser } from "../auth";
import { sql } from "../db";

// Who may see the five-winery test pages: anyone with the private link, or signed-in B&M.ai staff.
// The pages are real wineries' content that the wineries haven't approved, so they are never public
// and never indexed.
//
// The private link carries a random key. Only its SHA-256 fingerprint is in this (public) code; the
// key itself was given to soren. WINERY_TESTS_KEY in Vercel, when set, replaces it.
const KEY_FINGERPRINT = "016377e5a875fd381572f6fc21c182fc760dcb3e4addc0661aabe5cd75c0e07e";

const sha256 = (s: string) => createHash("sha256").update(s).digest();

export function keyMatches(k: string | string[] | undefined | null): boolean {
  const given = Array.isArray(k) ? (k[0] ?? "") : (k ?? "");
  if (given.length < 16 || given.length > 200) return false;
  const env = process.env.WINERY_TESTS_KEY ?? "";
  const expected = env.length >= 16 ? sha256(env) : Buffer.from(KEY_FINGERPRINT, "hex");
  return timingSafeEqual(sha256(given), expected);
}

export async function canSeeTests(k: string | string[] | undefined | null): Promise<{ ok: boolean; staff: boolean }> {
  if (keyMatches(k)) return { ok: true, staff: false };
  const user = await getCurrentUser();
  const staff = user?.role === "bm_admin";
  return { ok: staff, staff };
}

/** The `?k=` part to keep on links between the test pages, when the visitor came with the key. */
export function keyQuery(k: string | string[] | undefined | null): string {
  return keyMatches(k) ? `?k=${encodeURIComponent(Array.isArray(k) ? k[0] : (k as string))}` : "";
}

export type TestCompany = { id: string; name: string; testPack: string; website: string | null };
export type TestPage = { id: string; companyId: string; name: string; sku: string; content: unknown; updatedAt: Date; createdAt: Date };

export async function listTestCompanies(): Promise<TestCompany[]> {
  return sql<TestCompany[]>`SELECT id, name, test_pack, website FROM companies WHERE test_pack IS NOT NULL ORDER BY created_at`;
}

export async function listTestPages(): Promise<TestPage[]> {
  return sql<TestPage[]>`
    SELECT p.id, p.company_id, p.name, p.sku, p.content, p.updated_at, p.created_at
    FROM products p JOIN companies c ON c.id = p.company_id
    WHERE c.test_pack IS NOT NULL AND p.status <> 'archived'
    ORDER BY c.created_at, p.created_at, p.sku`;
}

export async function getTestPage(id: string): Promise<(TestPage & { companyName: string; testPack: string }) | null> {
  const [row] = await sql<(TestPage & { companyName: string; testPack: string })[]>`
    SELECT p.id, p.company_id, p.name, p.sku, p.content, p.updated_at, p.created_at, c.name AS company_name, c.test_pack
    FROM products p JOIN companies c ON c.id = p.company_id
    WHERE p.id = ${id} AND c.test_pack IS NOT NULL`;
  return row ?? null;
}

/**
 * The login for one test winery's portal, used only by the private test page's "Open in the portal"
 * button (it has a random password nobody knows). Made on first use.
 */
export async function testLogin(company: TestCompany): Promise<string> {
  const email = `test-${company.testPack}@winery-tests.bm.example`;
  const [found] = await sql<{ id: string }[]>`SELECT id FROM users WHERE email = ${email} AND company_id = ${company.id}`;
  if (found) return found.id;
  const { hashPassword } = await import("../auth");
  const hash = await hashPassword(randomBytes(32).toString("base64url"));
  const [row] = await sql<{ id: string }[]>`
    INSERT INTO users (company_id, email, password_hash, first_name, last_name, role)
    VALUES (${company.id}, ${email}, ${hash}, 'B&M', 'Test', 'admin')
    ON CONFLICT (email) DO NOTHING
    RETURNING id`;
  if (row) return row.id;
  throw new Error("That test login belongs to another account.");
}
