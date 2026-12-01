"use client";

import { useEffect } from "react";

// Counts taps on the live page's links that leave it (Shop, Gift sets, Wine club, Contact...), for the
// brand's analytics. Sends one small beacon as the shopper leaves; it never delays or blocks the link.
// The server only counts links the page really shows. Mounted on live pages only, never in a preview.

export function ClickTracker({ slug, tagCode }: { slug: string; tagCode?: string }) {
  useEffect(() => {
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null;
      const a = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!a) return;
      const href = a.getAttribute("href") ?? "";
      if (!/^(https?:|mailto:|tel:)/i.test(href)) return;
      if (/^https?:/i.test(href) && new URL(href, location.href).origin === location.origin) return;
      const text = (a.innerText || a.getAttribute("aria-label") || "").trim().slice(0, 200);
      const body = JSON.stringify({ slug, url: href, tag: tagCode ?? null, text });
      try {
        if (!navigator.sendBeacon?.("/api/click", new Blob([body], { type: "text/plain" }))) {
          void fetch("/api/click", { method: "POST", body, keepalive: true });
        }
      } catch {
        // counting must never get in the shopper's way
      }
    };
    document.addEventListener("click", onClick, { capture: true });
    return () => document.removeEventListener("click", onClick, { capture: true });
  }, [slug, tagCode]);
  return null;
}
