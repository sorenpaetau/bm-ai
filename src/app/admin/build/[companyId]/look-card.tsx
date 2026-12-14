"use client";

import { useTransition } from "react";
import { BRAND_FONTS } from "@/lib/brand-kit";
import type { ReadBrand } from "@/lib/ai/brand-reader";
import { rereadCompanyLook } from "../actions";

/**
 * The winery's own look as read from its website (colours, fonts, buttons, logo), for "Their own look".
 * Staff check it here before building; "Read again" redoes it (after a site change, or a poor first read).
 */
export function LookCard({
  companyId,
  website,
  look,
  onLook,
}: {
  companyId: string;
  website: string;
  look: ReadBrand;
  onLook: (look: ReadBrand | null, error?: string) => void;
}) {
  const [reading, startRead] = useTransition();
  const { kit, found } = look;
  const guessed = [
    !found.page && "page colour",
    !found.mark && "accent colour",
    !found.button && "button colour",
    !found.headingFont && "heading font",
    !found.bodyFont && "text font",
    !found.logo && "logo",
  ].filter(Boolean);
  const swatches: Array<[string, string]> = [
    ["Page", kit.colors.page],
    ["Text", kit.colors.ink],
    ["Accent", kit.colors.mark],
    ["Buttons", kit.colors.button],
  ];
  return (
    <div className="space-y-2 rounded-[3px] border border-line bg-white p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-semibold">Their own look{kit.readOn ? `, read from their website on ${kit.readOn}` : ""}</p>
          <p className="text-muted">Pages built in &ldquo;Their own look&rdquo; use these, so the page feels like part of their site.</p>
        </div>
        {kit.logo?.url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={kit.logo.url} alt="Their logo" className="h-10 max-w-40 object-contain p-1" style={{ background: kit.logo.tone === "light" ? "#222" : kit.colors.page }} />
        )}
      </div>
      <div className="flex flex-wrap gap-3">
        {swatches.map(([label, colour]) => (
          <span key={label} className="inline-flex items-center gap-1.5">
            <span className="size-4 border border-black/15" style={{ background: colour }} />
            {label}
          </span>
        ))}
      </div>
      <p>
        Headings: {kit.fonts.siteHeading ? `${kit.fonts.siteHeading} → ` : ""}
        {BRAND_FONTS[kit.fonts.heading].name}
        {kit.headings.case === "upper" ? ", in capitals" : ""}
        {kit.headings.italic ? ", italic" : ""} · Text: {kit.fonts.siteBody ? `${kit.fonts.siteBody} → ` : ""}
        {BRAND_FONTS[kit.fonts.body].name} · Buttons: {kit.buttons.shape} corners, {kit.buttons.style === "outline" ? "outlined" : "filled"}
        {kit.buttons.case === "upper" ? ", capitals" : ""}
      </p>
      {guessed.length > 0 && <p className="text-amber-800">Not found on their site, so guessed: {guessed.join(", ")}. Check the first page closely.</p>}
      <button
        type="button"
        className="text-xs font-semibold text-brand underline"
        disabled={reading}
        onClick={() =>
          startRead(async () => {
            const res = await rereadCompanyLook(companyId, website);
            onLook(res.look ?? null, res.error);
          })
        }
      >
        {reading ? "Reading their website…" : "Read their look again"}
      </button>
    </div>
  );
}
