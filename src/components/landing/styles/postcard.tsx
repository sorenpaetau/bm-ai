import type { PageModel } from "../page-model";
import { SectionCard } from "../parts";

// Placeholder for the Postcard style, replaced by its real design.
export function PostcardPage({ m }: { m: PageModel }) {
  return (
    <div style={m.themeStyle} className="min-h-dvh bg-[var(--lp-page)] p-4 text-ink">
      <h1 className="text-3xl">Postcard: {m.content.hero.title}</h1>
      <div className="mt-6 space-y-4">
        {m.sections.map((s) => (
          <SectionCard key={s.id} section={s} preview={m.preview} />
        ))}
      </div>
    </div>
  );
}
