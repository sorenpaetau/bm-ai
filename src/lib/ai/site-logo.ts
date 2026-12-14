// Finding a winery's logo on its own website, for "Their own look" (src/lib/brand-kit.ts). Pure: the copy
// itself (fetching, drawing an SVG as a picture, storing it) is in ./brand-logo.ts.
//
// Most winery sites put their logo in the header, either as a picture (<img src=".../logo.svg">) or drawn
// right in the page (<svg id="Ck-logo">...</svg>). We take the first element marked "logo" by its id,
// class or alt text, and the <img> or <svg> in it.

export type FoundLogo = { kind: "svg"; svg: string } | { kind: "img"; url: string };

const MARKED = /<(svg|img|a|div|span|h1|p|figure)\b[^>]*\b(?:id|class|alt|aria-label|title)\s*=\s*["'][^"']*logo[^"']*["'][^>]*>/i;

/** The winery's logo in a page's HTML, or null. `pageUrl` resolves relative picture addresses. */
export function findLogo(html: string, pageUrl: string): FoundLogo | null {
  const head = html.slice(0, 400_000);
  const mark = MARKED.exec(head);
  if (!mark) return null;
  const tag = mark[1].toLowerCase();
  const at = mark.index;
  if (tag === "svg") return svgAt(head, at);
  if (tag === "img") return imgFrom(mark[0], pageUrl);
  // A wrapper marked "logo": the first <svg> or <img> inside it, close by.
  const inside = head.slice(at + mark[0].length, at + mark[0].length + 1500);
  const next = /<(svg|img)\b[^>]*>/i.exec(inside);
  if (!next) return null;
  return next[1].toLowerCase() === "svg" ? svgAt(head, at + mark[0].length + next.index) : imgFrom(next[0], pageUrl);
}

function svgAt(html: string, start: number): FoundLogo | null {
  const end = html.indexOf("</svg>", start);
  if (end < 0) return null;
  return { kind: "svg", svg: html.slice(start, end + 6) };
}

function imgFrom(tag: string, pageUrl: string): FoundLogo | null {
  const src = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(tag)?.[1];
  if (!src || src.startsWith("data:")) return null;
  try {
    return { kind: "img", url: new URL(src.replace(/&amp;/g, "&"), pageUrl).href };
  } catch {
    return null;
  }
}

/** At most this much SVG text: logos are small; anything bigger is not a logo. */
export const MAX_SVG_CHARS = 400_000;

/**
 * An SVG logo made safe to draw as a picture: no scripts, no embedded HTML, no event handlers, no links to
 * anything outside the drawing itself (pictures embedded as data stay), and no DOCTYPE or entities. Null
 * when it isn't an SVG we can safely draw.
 */
export function cleanSvg(svg: string): string | null {
  if (svg.length > MAX_SVG_CHARS) return null;
  if (/<!DOCTYPE|<!ENTITY/i.test(svg)) return null;
  let s = svg.trim();
  if (!/^<svg\b/i.test(s) || !/<\/svg>$/i.test(s)) return null;
  s = s
    .replace(/<script\b[\s\S]*?<\/script\s*>/gi, "")
    .replace(/<foreignObject\b[\s\S]*?<\/foreignObject\s*>/gi, "")
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*')/gi, "")
    // Links: keep only those to a part of the drawing ("#id") or an embedded picture.
    .replace(/\s(?:xlink:)?href\s*=\s*("([^"]*)"|'([^']*)')/gi, (all, _q, a, b) => {
      const v = (a ?? b ?? "").trim();
      return v.startsWith("#") || /^data:image\/(png|jpeg|gif|webp);/i.test(v) ? all : "";
    })
    // url(...) only to a part of the drawing ("#id", quoted or not); anything else is dropped.
    .replace(/url\(([^)]*)\)/gi, (all, inner: string) => (/^\s*(["']?)\s*#[\w.:-]*\s*\1\s*$/.test(inner) ? all : "none"))
    .replace(/@import[^;]*;/gi, "");
  // Drawn on its own (not inside a web page), an SVG needs its namespace.
  if (!/\sxmlns\s*=/.test(s.slice(0, s.indexOf(">")))) s = s.replace(/^<svg\b/i, '<svg xmlns="http://www.w3.org/2000/svg"');
  return s;
}
