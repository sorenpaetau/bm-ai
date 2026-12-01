import { after, NextResponse, type NextRequest } from "next/server";
import { VISITOR_COOKIE } from "@/lib/analytics";
import { contentLinks, matchLink, recordClick } from "@/lib/clicks";
import { getPublishedProduct } from "@/components/landing/data";
import { isBot, normalizeCode } from "@/lib/tags";

// Counts a shopper's tap on one of a live page's buttons or links (Shop, Gift sets, Wine club...).
// The page sends { slug, url, tag, text } (text: the words on the tapped button) with navigator.sendBeacon as the shopper leaves. Only live pages
// and only links that page really shows are counted, so nobody can fill the dashboard with made-up
// addresses. Always answers 204: the shopper is already on their way.

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const done = new NextResponse(null, { status: 204 });
  if (isBot(req.headers.get("user-agent"))) return done;

  let body: unknown;
  try {
    body = JSON.parse((await req.text()).slice(0, 4000));
  } catch {
    return done;
  }
  const { slug, url, tag, text } = (body ?? {}) as Record<string, unknown>;
  if (typeof slug !== "string" || typeof url !== "string" || slug.length > 200) return done;

  const product = await getPublishedProduct(slug);
  const link = product && matchLink(contentLinks(product.content), url, typeof text === "string" ? text.slice(0, 200) : "");
  if (!product || !link) return done;

  const cookie = req.cookies.get(VISITOR_COOKIE)?.value;
  const visitorId = cookie && /^[A-Za-z0-9_-]{8,64}$/.test(cookie) ? cookie : null;
  const tagCode = typeof tag === "string" ? normalizeCode(tag) : null;
  const click = { productId: product.id, companyId: product.companyId, tagCode: tagCode || null, visitorId, link };
  after(() => recordClick(click).catch((err) => console.error("Failed to record click", err)));
  return done;
}
