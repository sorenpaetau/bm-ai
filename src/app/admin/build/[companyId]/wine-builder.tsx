"use client";

import { useRef, useState, useTransition } from "react";
import { Button, inputClass } from "@/components/ui";
import { defaultWineStyle, KIT_STYLES, PAGE_STYLES, strongLook, type PageStyleId } from "@/lib/page-styles";
import { openCompanyPage } from "../../actions";
import type { ReadBrand } from "@/lib/ai/brand-reader";
import { findCompanyWines, type FoundWines } from "../actions";
import { LookCard } from "./look-card";

type Wine = NonNullable<FoundWines["wines"]>[number];
type Status = { state: "waiting" | "writing" | "done" | "failed"; id?: string; drafted?: string; error?: string };

/** How many wines are written at the same time. Each takes about a minute. */
const AT_ONCE = 3;

const DRAFTED: Record<string, string> = {
  ai: "Ready to check",
  "ai-failed": "Simple template: the AI couldn't finish, open it and redo",
  sample: "Sample page",
  "sample-copy": "Sample copy",
  existing: "Already had a page",
};

/**
 * "Build all their wines" (Jens, Dec 13 2026: B&M builds every page). Finds every wine on the winery's
 * own website, then writes a draft page for each ticked wine, a few at a time, showing progress.
 */
export function WineBuilder({
  companyId,
  website: initialWebsite,
  aiOn,
  look: initialLook,
}: {
  companyId: string;
  website: string | null;
  aiOn: boolean;
  /** Their own look, if already read from their website (src/lib/ai/brand-reader.ts). */
  look: ReadBrand | null;
}) {
  const [website, setWebsite] = useState(initialWebsite ?? "");
  const [found, setFound] = useState<FoundWines | null>(null);
  const [finding, startFind] = useTransition();
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<Record<string, Status>>({});
  const [running, setRunning] = useState(false);
  const [look, setLook] = useState<ReadBrand | null>(initialLook);
  const [lookError, setLookError] = useState<string | null>(null);
  // soren (Dec 14 2026): build in the winery's own style, "so it's still their style, not ours", when we
  // could read a strong one from their website; otherwise the Journal. Once staff pick a style, it stays.
  const [style, setStyle] = useState<PageStyleId>(defaultWineStyle(initialLook?.found));
  const [stylePicked, setStylePicked] = useState(false);
  // Read by the finishing "find" and "read their look again", which may have started before staff picked.
  const stylePickedRef = useRef(false);
  const wines = found?.wines ?? [];

  function find(sample: boolean) {
    startFind(async () => {
      const result = await findCompanyWines(companyId, website, sample);
      setFound(result);
      if (result.look) setLook(result.look);
      if (!stylePickedRef.current) setStyle(result.sample ? "journal" : defaultWineStyle((result.look ?? look)?.found));
      setStatus({});
      setPicked(new Set((result.wines ?? []).filter((w) => !w.builtId).map((w) => w.pageUrl)));
    });
  }

  async function buildOne(w: Wine) {
    setStatus((s) => ({ ...s, [w.pageUrl]: { state: "writing" } }));
    try {
      const res = await fetch(`/admin/build/${companyId}/wine`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: w.name, pageUrl: w.pageUrl, website: found?.website ?? website, sample: Boolean(found?.sample), style }),
      });
      const data = (await res.json().catch(() => ({}))) as { id?: string; drafted?: string; error?: string };
      if (!res.ok || !data.id) throw new Error(data.error ?? "Something went wrong. Try it again.");
      setStatus((s) => ({ ...s, [w.pageUrl]: { state: "done", id: data.id, drafted: data.drafted } }));
    } catch (err) {
      setStatus((s) => ({ ...s, [w.pageUrl]: { state: "failed", error: err instanceof Error ? err.message : String(err) } }));
    }
  }

  async function buildAll(list: Wine[]) {
    if (!list.length) return;
    setRunning(true);
    setStatus((s) => ({ ...s, ...Object.fromEntries(list.map((w) => [w.pageUrl, { state: "waiting" } as Status])) }));
    const queue = [...list];
    await Promise.all(
      Array.from({ length: Math.min(AT_ONCE, queue.length) }, async () => {
        for (let w = queue.shift(); w; w = queue.shift()) await buildOne(w);
      }),
    );
    setRunning(false);
  }

  const toBuild = wines.filter((w) => picked.has(w.pageUrl) && status[w.pageUrl]?.state !== "done");
  const failed = wines.filter((w) => status[w.pageUrl]?.state === "failed");
  const doneCount = wines.filter((w) => status[w.pageUrl]?.state === "done").length;

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <label className="block flex-1 space-y-1">
          <span className="text-sm font-medium">Their website</span>
          <input value={website} onChange={(e) => setWebsite(e.target.value)} placeholder="winery.com" inputMode="url" className={inputClass} />
        </label>
        <Button type="button" onClick={() => find(false)} disabled={finding || running || !aiOn}>
          {finding ? "Reading their website… about a minute" : "Find all their wines"}
        </Button>
        {!aiOn && (
          <Button type="button" variant="ghost" onClick={() => find(true)} disabled={finding || running}>
            Try with the sample winery
          </Button>
        )}
      </div>
      {!aiOn && (
        <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950 ring-1 ring-amber-200 ring-inset">
          The AI writer is off on this site until ANTHROPIC_API_KEY is added in Vercel. Until then you can try the flow with the made-up
          sample winery.
        </p>
      )}
      {found?.error && <p className="text-sm text-red-700">{found.error}</p>}

      {wines.length > 0 && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted">
              Found {wines.length} wines{found?.sample ? " on the sample website" : ""}. Each ticked wine gets its own draft page, written from
              that wine&apos;s page on their site, {AT_ONCE} at a time.
            </p>
            <div className="flex gap-3 text-sm">
              <button type="button" className="text-brand underline" disabled={running} onClick={() => setPicked(new Set(wines.filter((w) => !w.builtId).map((w) => w.pageUrl)))}>
                Tick all new
              </button>
              <button type="button" className="text-brand underline" disabled={running} onClick={() => setPicked(new Set())}>
                Untick all
              </button>
            </div>
          </div>
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
            {wines.map((w) => {
              const st = status[w.pageUrl];
              const id = st?.id ?? w.builtId;
              return (
                <li key={w.pageUrl} className="flex flex-wrap items-center gap-3 p-3 text-sm">
                  <input
                    type="checkbox"
                    className="size-4"
                    checked={picked.has(w.pageUrl)}
                    disabled={running || Boolean(w.builtId)}
                    onChange={(e) =>
                      setPicked((p) => {
                        const next = new Set(p);
                        if (e.target.checked) next.add(w.pageUrl);
                        else next.delete(w.pageUrl);
                        return next;
                      })
                    }
                    aria-label={`Build ${w.name}`}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="font-medium">{w.name}</div>
                    <a href={w.pageUrl} target="_blank" rel="noreferrer" className="block truncate text-xs text-muted underline">
                      {w.pageUrl.replace(/^https?:\/\//, "")}
                    </a>
                  </div>
                  <StatusChip status={st} built={Boolean(w.builtId)} />
                  {id && (st?.state === "done" || w.builtId) && (
                    <form action={openCompanyPage.bind(null, companyId, id)}>
                      <button type="submit" className="text-xs font-semibold text-brand underline">
                        Open
                      </button>
                    </form>
                  )}
                  {st?.state === "failed" && !running && (
                    <button type="button" className="text-xs font-semibold text-brand underline" onClick={() => buildAll([w])}>
                      Try again
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
          {look && !found?.sample && (
            <LookCard
              companyId={companyId}
              website={found?.website ?? website}
              look={look}
              onLook={(next, error) => {
                if (next) {
                  setLook(next);
                  if (!stylePickedRef.current) setStyle(defaultWineStyle(next.found));
                }
                setLookError(error ?? null);
              }}
            />
          )}
          {lookError && <p className="text-sm text-red-700">{lookError}</p>}
          <label className="block max-w-md space-y-1">
            <span className="text-xs font-medium text-muted">Page style for these pages (can be changed per page in the editor)</span>
            <select
              value={style}
              onChange={(e) => {
                stylePickedRef.current = true;
                setStylePicked(true);
                setStyle(e.target.value as PageStyleId);
              }}
              disabled={running}
              className={inputClass}
            >
              {PAGE_STYLES.filter((s) => (look && !found?.sample) || !KIT_STYLES.includes(s.id)).map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}: {s.bestFor}
                </option>
              ))}
            </select>
            {!stylePicked && <span className="block text-xs text-muted">{whyThisStyle(Boolean(found?.sample), look)}</span>}
          </label>
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" onClick={() => buildAll(toBuild)} disabled={running || finding || toBuild.length === 0}>
              {running ? `Writing pages… ${doneCount} done` : `Build ${toBuild.length} page${toBuild.length === 1 ? "" : "s"}`}
            </Button>
            {!running && failed.length > 0 && (
              <Button type="button" variant="ghost" onClick={() => buildAll(failed)}>
                Retry the {failed.length} that failed
              </Button>
            )}
            {running && <span className="text-sm text-muted">Keep this tab open until they&apos;re all done.</span>}
          </div>
        </div>
      )}
    </div>
  );
}

/** Why the batch starts in the style it does (the default from defaultWineStyle in src/lib/page-styles.ts). */
function whyThisStyle(sample: boolean, look: ReadBrand | null): string {
  if (sample) return "Starts in the Journal: the made-up sample winery has no look of its own.";
  if (!look) return "Starts in the Journal: we couldn't read their look from their website.";
  if (strongLook(look.found)) return "Starts in their own look: we found their logo, colours and fonts on their website.";
  return "Starts in the Journal: we couldn't find enough of their look (their logo, a colour and a font). You can still pick their own look.";
}

function StatusChip({ status, built }: { status?: Status; built: boolean }) {
  if (!status) return built ? <Chip tone="bg-stone-100 text-stone-700">Has a page</Chip> : null;
  if (status.state === "waiting") return <Chip tone="bg-stone-100 text-stone-700">Waiting</Chip>;
  if (status.state === "writing") return <Chip tone="bg-sky-100 text-sky-900">Writing…</Chip>;
  if (status.state === "failed") return <Chip tone="bg-red-100 text-red-800">{status.error ?? "Failed"}</Chip>;
  const warn = status.drafted === "ai-failed";
  return <Chip tone={warn ? "bg-amber-100 text-amber-900" : "bg-emerald-100 text-emerald-900"}>{DRAFTED[status.drafted ?? ""] ?? "Done"}</Chip>;
}

function Chip({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{children}</span>;
}
