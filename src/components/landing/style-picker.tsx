"use client";

import { KIT_STYLES, PAGE_STYLES, type PageStyleId } from "@/lib/page-styles";

/**
 * Pick a page style (src/lib/page-styles.ts): one card per style with its colours, name and what it
 * suits. Used in the page editor; only the look changes, so switching is always safe. "Their own look" is
 * only offered when the page has the winery's look read from its website (hasKit).
 */
export function StylePicker({
  value,
  onChange,
  hasKit = false,
}: {
  value: PageStyleId;
  onChange: (style: PageStyleId) => void;
  hasKit?: boolean;
}) {
  return (
    <fieldset>
      <legend className="text-xs font-medium text-muted">Page style</legend>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {PAGE_STYLES.filter((s) => hasKit || !KIT_STYLES.includes(s.id)).map((s) => {
          const on = s.id === value;
          return (
            <label
              key={s.id}
              className={`flex cursor-pointer gap-3 rounded-xl border p-3 transition ${on ? "border-brand bg-brand/[0.04] ring-1 ring-brand" : "border-line bg-surface hover:bg-paper"}`}
            >
              <input type="radio" name="page-style" value={s.id} checked={on} onChange={() => onChange(s.id)} className="sr-only" />
              <span aria-hidden="true" className="flex h-12 w-9 shrink-0 flex-col overflow-hidden rounded-md ring-1 ring-black/10">
                <span className="flex-[3]" style={{ background: s.swatch[0] }} />
                <span className="flex-1" style={{ background: s.swatch[1] }} />
                <span className="flex-1" style={{ background: s.swatch[2] }} />
              </span>
              <span className="min-w-0">
                <span className="flex items-center gap-2 text-sm font-semibold text-ink">
                  {s.name}
                  {on && <span className="rounded-full bg-brand px-2 py-0.5 text-[10px] font-semibold text-white">Chosen</span>}
                </span>
                <span className="mt-0.5 block text-xs leading-snug text-muted">{s.tagline}</span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
