"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import type { LandingContent, Section, SectionType } from "@/lib/landing";
import { Button, inputClass } from "@/components/ui";
import { otherButtonIndexes, quickLinkUrl, setQuickLink, type TopicExample } from "../../_lib/builder";
import { needsReview, publishBlockers, signoffStatement, websitePictureCount } from "../../_lib/publish";
import { wineryBox } from "@/lib/ai/winery";
import { KIT_STYLES, PAGE_STYLES, pageStyleId, type PageStyleId } from "@/lib/page-styles";
import { StylePicker } from "@/components/landing/style-picker";
import { publish, saveDraft, type Signoff } from "../actions";
import { ItemList, Panel, TextArea, TextField, Toggle } from "./fields";
import { PhotoField, PhotoProductContext } from "./photos";
import { blankSection, SECTION_TYPES, SectionEditor } from "./section-editor";

type SaveState = "saved" | "dirty" | "saving" | "error";

type Props = {
  productId: string;
  slug: string;
  initial: LandingContent;
  live: boolean;
  liveIsCurrent: boolean;
  verified: boolean;
  /** Example answers for topic boxes, keyed by topic id (from the demo page for this market). */
  examples?: Record<string, TopicExample>;
  /** Wine pages: the topic boxes are Jens's "enter if applicable" jump-button boxes. */
  wine?: boolean;
  companyName: string;
  /** Who approved the page last time it was published, and when. */
  lastSignoff?: Signoff | null;
  /** B&M staff building this page for the company: they can edit, but only the company publishes. */
  staff?: boolean;
};

const AUTOSAVE_MS = 1200;

export function Editor({ productId, slug, initial, live, liveIsCurrent, verified, examples = {}, wine = false, companyName, lastSignoff = null, staff = false }: Props) {
  const [content, setContent] = useState(initial);
  const [saveState, setSaveState] = useState<SaveState>("saved");
  const [message, setMessage] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [isLive, setIsLive] = useState(live);
  const [changedSincePublish, setChangedSincePublish] = useState(live && !liveIsCurrent);
  const [previewVersion, setPreviewVersion] = useState(0);
  const [publishing, startPublish] = useTransition();
  const [approved, setApproved] = useState(false);
  const [signoff, setSignoff] = useState(lastSignoff);
  const latest = useRef(content);
  latest.current = content;

  const blockers = publishBlockers(content, verified);
  const sitePictures = websitePictureCount(content);
  const canPublish = blockers.length === 0 && !(isLive && !changedSincePublish);

  // Follow the server when the page is published or taken offline outside the editor.
  useEffect(() => {
    setIsLive(live);
    if (!live) setChangedSincePublish(false);
  }, [live]);

  const update = useCallback((fn: (draft: LandingContent) => void) => {
    setContent((c) => {
      const next = structuredClone(c);
      fn(next);
      return next;
    });
    setSaveState("dirty");
    setChangedSincePublish(true);
    setMessage(null);
  }, []);

  // Autosave the draft shortly after the last change. The live page only changes on Publish.
  useEffect(() => {
    if (saveState !== "dirty") return;
    const timer = setTimeout(async () => {
      setSaveState("saving");
      const snapshot = latest.current;
      const res = await saveDraft(productId, snapshot).catch(() => ({ error: "Couldn't reach the server." }));
      if ("error" in res && res.error) {
        setSaveState("error");
        setMessage({ kind: "error", text: res.error });
        return;
      }
      setSaveState(latest.current === snapshot ? "saved" : "dirty");
      setPreviewVersion((v) => v + 1);
    }, AUTOSAVE_MS);
    return () => clearTimeout(timer);
  }, [saveState, content, productId]);

  // Warn before leaving with unsaved edits.
  useEffect(() => {
    if (saveState === "saved") return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [saveState]);

  function onPublish() {
    startPublish(async () => {
      const res = await publish(productId, latest.current, approved);
      if (res.error) {
        setMessage({ kind: "error", text: res.error });
        return;
      }
      if (res.signoff) setSignoff(res.signoff);
      setApproved(false);
      setSaveState("saved");
      setIsLive(true);
      setChangedSincePublish(false);
      setPreviewVersion((v) => v + 1);
      setMessage({ kind: "ok", text: res.ok ?? "Published." });
    });
  }

  // "Accept page" (Jens, Dec 21 2026): the winery has read the whole page and is happy with it. Marks every
  // AI-written section they can see as reviewed and ticks the sign-off box, so Publish is one click away.
  function onAccept() {
    if (needsReview(latest.current).length > 0)
      update((d) => {
        for (const sec of d.sections) if (sec.visible && sec.aiGenerated) sec.reviewed = true;
      });
    setApproved(true);
    setMessage({ kind: "ok", text: "Page accepted. Check the sign-off box below, then press Publish to put it live." });
  }
  const modify = () => document.getElementById("edit-page")?.scrollIntoView({ behavior: "smooth", block: "start" });
  const publishLabel = publishing ? "Publishing…" : isLive ? "Publish changes" : "Publish page";
  const acceptReady = blockers.every((b) => b.startsWith("Review the AI-written") || b.startsWith("B&M hasn't verified"));

  const setSection = (i: number) => (section: Section) => update((d) => void (d.sections[i] = section));
  // Photo uploads finish a moment later, so find the section by id in the newest version.
  const updateSection = (id: string) => (fn: (section: Section) => Section) =>
    update((d) => {
      const k = d.sections.findIndex((s) => s.id === id);
      if (k >= 0) d.sections[k] = fn(d.sections[k]);
    });
  const [newType, setNewType] = useState<SectionType>("story");
  const others = otherButtonIndexes(content.buttons);

  return (
    <PhotoProductContext.Provider value={productId}>
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-5">
        {/* Status and publish bar */}
        <div className="sticky top-0 z-10 -mx-4 border-b border-line bg-paper/95 px-4 py-3 backdrop-blur sm:mx-0 sm:rounded-2xl sm:border sm:px-5">
          <div className="flex flex-wrap items-center gap-3">
            <div className="text-sm">
              <span className={`font-semibold ${isLive ? "text-emerald-800" : "text-stone-700"}`}>
                {isLive ? (changedSincePublish ? "Live · you have unpublished changes" : "Live") : "Draft · not live yet"}
              </span>
              <span className="ml-2 text-xs text-muted">
                {saveState === "saving" ? "Saving…" : saveState === "dirty" ? "Unsaved changes" : saveState === "error" ? "Not saved" : "All changes saved"}
              </span>
            </div>
            <div className="ml-auto flex flex-wrap gap-2">
              <a
                href={`/portal-preview/${productId}`}
                target="_blank"
                rel="noreferrer"
                className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold hover:bg-paper lg:hidden"
              >
                Preview
              </a>
              {isLive && (
                <a href={`/p/${slug}`} target="_blank" rel="noreferrer" className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold hover:bg-paper">
                  View live page
                </a>
              )}
              {!staff && (
                <>
                  <button type="button" onClick={modify} className="rounded-full border border-line bg-surface px-4 py-2 text-sm font-semibold hover:bg-paper">
                    Modify page
                  </button>
                  <button
                    type="button"
                    onClick={onAccept}
                    disabled={!acceptReady || (approved && needsReview(content).length === 0)}
                    title={acceptReady ? undefined : "Finish the things listed below first"}
                    className="rounded-full border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
                  >
                    {approved ? "Accepted ✓" : "Accept page"}
                  </button>
                </>
              )}
              <Button type="button" onClick={onPublish} disabled={publishing || !canPublish || !approved || staff}>
                {publishLabel}
              </Button>
            </div>
          </div>
          {staff && (
            <p className="mt-3 rounded-lg bg-sky-50 p-3 text-sm text-sky-950 ring-1 ring-sky-200 ring-inset">
              You&apos;re building this page for {companyName} as B&amp;M staff. Your changes save as you go; {companyName} approves and
              publishes it after you hand it over from the admin page.
            </p>
          )}
          {canPublish && !staff && (
            <label className="mt-3 flex items-start gap-2.5 rounded-lg bg-surface p-3 text-sm ring-1 ring-line ring-inset">
              <input type="checkbox" checked={approved} onChange={(e) => setApproved(e.target.checked)} className="mt-0.5 size-4 shrink-0" />
              <span>
                <span className="font-medium">Approve and sign off</span>
                <span className="block text-muted">{signoffStatement(companyName, sitePictures)}</span>
                <span className="block text-xs text-muted">We keep a record of who approved the page, when, and exactly what it said.</span>
              </span>
            </label>
          )}
          {signoff && (
            <p className="mt-2 text-xs text-muted" suppressHydrationWarning>
              Last approved by <span className="font-medium text-ink">{signoff.name}</span> on{" "}
              {new Date(signoff.at).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" })}.
            </p>
          )}
          {message && (
            <p role="status" className={`mt-2 text-sm ${message.kind === "ok" ? "text-emerald-800" : "text-red-700"}`}>
              {message.text}
            </p>
          )}
          {blockers.length > 0 && (
            <details className="mt-2 text-sm text-amber-900">
              <summary className="cursor-pointer font-medium">
                {blockers.length} thing{blockers.length === 1 ? "" : "s"} to do before you can publish
              </summary>
              <ul className="mt-1 list-disc space-y-0.5 pl-5">
                {blockers.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            </details>
          )}
        </div>

        <div id="edit-page" className="scroll-mt-24 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-950">
          <p className="font-semibold">Fill in the blanks, top to bottom</p>
          <p className="mt-1">
            {wine
              ? "This form follows your page from top to bottom: the bottle's photo, its price and sizes, the webstore, website and Contact us links, then The wine, a picture of your winery above your other wines, and buttons to the pages of your own website. Everything our AI filled in came from your own website: pictures marked “From your website” were copied from it, and you can keep, replace or remove anything. Anything you leave empty simply stays off your page."
              : "This form follows your page from top to bottom: your main photo, the webstore and website buttons, then one box for each topic button. Add pictures anywhere you see the camera. Anything you leave empty simply stays off your page."}
          </p>
        </div>

        <Panel title="Step 1 · Main photo and name" description="The first thing shoppers see after they tap the sticker.">
          <PhotoField
            size="hero"
            label="Main photo"
            value={content.hero.imageUrl}
            onChange={(url) =>
              update((d) => {
                d.hero.imageUrl = url;
                d.hero.imageSource = undefined;
                d.hero.imageCutout = undefined;
                d.hero.imageOriginalUrl = undefined;
                d.hero.imageCutoutUrl = undefined;
              })
            }
            hint="A clear photo of the product itself. A plain or see-through background looks best. Only use photos your company owns."
          />
          {content.hero.imageCutoutUrl && content.hero.imageOriginalUrl && (
            <CutoutChoice
              cutout={content.hero.imageUrl === content.hero.imageCutoutUrl}
              onChange={(useCutout) =>
                update((d) => {
                  d.hero.imageUrl = useCutout ? d.hero.imageCutoutUrl : d.hero.imageOriginalUrl;
                  d.hero.imageCutout = useCutout;
                })
              }
            />
          )}
          {content.hero.imageUrl && content.hero.imageSource && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-950 ring-1 ring-amber-200 ring-inset">
              <span className="font-semibold">From your website:</span> our AI copied this photo from your own site ({content.hero.imageSource}). Keep it or
              replace it; you approve it when you publish.
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField label="Brand name" value={content.hero.brand} onChange={(v) => update((d) => void (d.hero.brand = v))} />
            <TextField label="Product name" value={content.hero.title} onChange={(v) => update((d) => void (d.hero.title = v))} />
          </div>
          <TextField
            label="Short line under the name"
            value={content.hero.subtitle}
            onChange={(v) => update((d) => void (d.hero.subtitle = v || undefined))}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              label="Suggested retail price (optional)"
              value={content.hero.price}
              onChange={(v) => update((d) => void (d.hero.price = v || undefined))}
              placeholder="$280"
            />
            <TextField
              label="Small print under the price (optional)"
              value={content.hero.priceNote}
              onChange={(v) => update((d) => void (d.hero.priceNote = v || undefined))}
              placeholder="Suggested retail price"
            />
          </div>
          {wine && (
            <TextField
              label="Bottle sizes (optional)"
              value={(content.hero.sizes ?? []).join(",")}
              onChange={(v) =>
                update((d) => {
                  // Kept as typed (spaces too, e.g. "750 ml"); the page trims each size when it shows it.
                  const sizes = v.split(",");
                  d.hero.sizes = sizes.some((x) => x.trim()) ? sizes : undefined;
                })
              }
              placeholder="750ml, 1L"
            />
          )}
        </Panel>

        <Panel
          title={wine ? "Step 2 · Webstore, website and Contact us" : "Step 2 · Webstore and website buttons"}
          description={
            wine
              ? "The two big buttons right under the photo, and a small Contact us link under them. Leave one empty and it won't show."
              : "The two big buttons right under the photo. Leave one empty and that button won't show."
          }
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField
              label="Your webstore link"
              type="url"
              value={quickLinkUrl(content, "webstore")}
              onChange={(v) => update((d) => void (d.buttons = setQuickLink(d.buttons, "webstore", v)))}
              placeholder="https://yourbrand.com/shop"
              hint="Shows as “Go to webstore”."
            />
            <TextField
              label="Your website link"
              type="url"
              value={quickLinkUrl(content, "website")}
              onChange={(v) => update((d) => void (d.buttons = setQuickLink(d.buttons, "website", v)))}
              placeholder="https://yourbrand.com"
              hint="Shows as “Go to website”."
            />
          </div>
          <TextField
            label="Your Contact us link (optional)"
            value={quickLinkUrl(content, "contact")}
            onChange={(v) => update((d) => void (d.buttons = setQuickLink(d.buttons, "contact", v)))}
            placeholder="https://yourbrand.com/contact"
            hint="Your contact page, an email address or a phone number. Shows as a small “Contact us” link under the buttons."
          />
          <details className="rounded-lg border border-line p-3" open={others.length > 0}>
            <summary className="cursor-pointer text-sm font-medium">More buttons (optional)</summary>
            <p className="mt-1 mb-3 text-xs text-muted">For example “Book a tasting” or “Call us”.</p>
            <ItemList
              items={others.map((i) => content.buttons[i])}
              onChange={(next) =>
                update((d) => void (d.buttons = [...d.buttons.filter((_, i) => !otherButtonIndexes(d.buttons).includes(i)), ...next]))
              }
              blank={() => ({ label: "", url: "", style: "secondary" as const, kind: "link" as const })}
              addLabel="Add a button"
              render={(b, set) => (
                <div className="grid gap-2 sm:grid-cols-2">
                  <TextField label="Button text" value={b.label} onChange={(label) => set({ label })} placeholder="Book a tasting" />
                  <TextField label="Link" type="url" value={b.url} onChange={(url) => set({ url })} placeholder="https://" />
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-muted">What it links to</span>
                    <select value={b.kind} onChange={(e) => set({ kind: e.target.value as typeof b.kind })} className={inputClass}>
                      <option value="link">A web page</option>
                      <option value="shopify">My online shop (Shopify)</option>
                      <option value="phone">A phone number (tel:)</option>
                      <option value="email">An email address (mailto:)</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-muted">Style</span>
                    <select value={b.style} onChange={(e) => set({ style: e.target.value as typeof b.style })} className={inputClass}>
                      <option value="primary">Solid (main action)</option>
                      <option value="secondary">Outline</option>
                    </select>
                  </label>
                </div>
              )}
            />
          </details>
        </Panel>

        <div className="space-y-4">
          <div className="flex items-end justify-between gap-2">
            <div>
              <h2 className="font-semibold">{wine ? "Step 3 · The wine, your other wines and your website links" : "Step 3 · Your topics"}</h2>
              <p className="text-sm text-muted">
                {wine
                  ? "Each section below gets its own jump button under the photo, in this order. The wine box holds everything about this wine (description, taste, food pairing, and alcohol, awards and rating if your website shows them). The two button boxes link to your other wines and to the pages of your own website. Empty rows, buttons without a link and empty sections stay off the page."
                  : "Each box below gets its own jump button under the photo, in this order. Give a short answer, a few details and pictures. Empty boxes stay off the page, and hidden ones stay saved but shoppers don't see them."}
              </p>
            </div>
          </div>
          {content.sections.map((section, i) => (
            <SectionEditor
              key={section.id}
              section={section}
              number={i + 1}
              example={examples[section.id]}
              box={wine && section.type === "topic" ? wineryBox(section.id) : undefined}
              onChange={setSection(i)}
              onUpdate={updateSection(section.id)}
              first={i === 0}
              last={i === content.sections.length - 1}
              onMove={(delta) =>
                update((d) => {
                  const [s] = d.sections.splice(i, 1);
                  d.sections.splice(i + delta, 0, s);
                })
              }
              onRemove={() => update((d) => void d.sections.splice(i, 1))}
            />
          ))}
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-dashed border-line p-4">
            <Button type="button" onClick={() => update((d) => void d.sections.push({ ...blankSection("topic"), title: "" }))}>
              + Add a topic
            </Button>
            <span className="text-xs text-muted">or add a different kind of box:</span>
            <select value={newType} onChange={(e) => setNewType(e.target.value as SectionType)} className={`${inputClass} w-auto`}>
              {Object.entries(SECTION_TYPES).map(([type, { label }]) => (
                <option key={type} value={type}>
                  {label}
                </option>
              ))}
            </select>
            <Button type="button" variant="ghost" onClick={() => update((d) => void d.sections.push(blankSection(newType)))}>
              + Add section
            </Button>
            <span className="text-xs text-muted">{SECTION_TYPES[newType].hint}</span>
          </div>
        </div>

        <Panel title="Step 4 · Sign-up box" description="Lets shoppers register the product and join your list. This is how you stay in touch with them.">
          <Toggle label="Show the sign-up box" checked={content.optin.enabled} onChange={(v) => update((d) => void (d.optin.enabled = v))} />
          {content.optin.enabled && (
            <>
              <TextField label="Headline" value={content.optin.headline} onChange={(v) => update((d) => void (d.optin.headline = v))} />
              <TextField label="Why sign up" value={content.optin.prompt} onChange={(v) => update((d) => void (d.optin.prompt = v))} />
              <TextArea
                label="Consent wording"
                rows={2}
                value={content.optin.consentText}
                onChange={(v) => update((d) => void (d.optin.consentText = v))}
                hint="Customers tick a box next to this exact text. We store it with each sign-up."
              />
              <div className="flex flex-wrap gap-4">
                {(["first_name", "email", "phone"] as const).map((f) => (
                  <Toggle
                    key={f}
                    label={{ first_name: "Ask for first name", email: "Ask for email", phone: "Ask for phone" }[f]}
                    checked={content.optin.fields.includes(f)}
                    onChange={(on) =>
                      update((d) => void (d.optin.fields = on ? [...d.optin.fields, f] : d.optin.fields.filter((x) => x !== f)))
                    }
                  />
                ))}
              </div>
            </>
          )}
        </Panel>

        <Panel title="Step 5 · Style, logo, colours and rules">
          <StylePicker
            value={pageStyleId(content.theme)}
            hasKit={Boolean(content.theme.brand)}
            onChange={(style) => update((d) => void (d.theme.style = style))}
          />
          <div className="grid gap-3 sm:grid-cols-3">
            <ColorField label="Main colour" value={content.theme.primary} onChange={(v) => update((d) => void (d.theme.primary = v))} />
            <ColorField label="Accent colour" value={content.theme.accent} onChange={(v) => update((d) => void (d.theme.accent = v))} />
            <label className="block space-y-1">
              <span className="text-xs font-medium text-muted">Heading style</span>
              <select
                value={content.theme.font}
                onChange={(e) => update((d) => void (d.theme.font = e.target.value as "serif" | "sans"))}
                className={inputClass}
              >
                <option value="serif">Classic (serif)</option>
                <option value="sans">Modern (sans-serif)</option>
              </select>
            </label>
          </div>
          <PhotoField
            label="Logo (optional)"
            value={content.theme.logoUrl}
            onChange={(url) => update((d) => void (d.theme.logoUrl = url))}
            hint={
              content.theme.brand?.logo && !content.theme.logoUrl
                ? "\"Their own look\" shows the logo copied from your website. Add one here to use it instead."
                : "Shown at the top of the page instead of your name in capitals. A logo on a see-through background works best."
            }
          />
          <div className="flex flex-wrap items-center gap-4">
            <Toggle label="Ask customers to confirm their age" checked={content.ageGate.enabled} onChange={(v) => update((d) => void (d.ageGate.enabled = v))} />
            {content.ageGate.enabled && (
              <label className="flex items-center gap-2 text-sm">
                Minimum age
                <input
                  type="number"
                  min={1}
                  max={99}
                  value={content.ageGate.minimumAge}
                  onChange={(e) => update((d) => void (d.ageGate.minimumAge = Number(e.target.value) || 21))}
                  className={`${inputClass} w-20`}
                />
              </label>
            )}
          </div>
          <TextArea label="Small print at the bottom (optional)" rows={2} value={content.disclaimer} onChange={(v) => update((d) => void (d.disclaimer = v || undefined))} />
        </Panel>
        {!staff && (
          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-line bg-surface p-4">
            <p className="mr-auto text-sm text-muted">Done checking? Accept the page, then publish it.</p>
            <button type="button" onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })} className="rounded-full border border-line px-4 py-2 text-sm font-semibold hover:bg-paper">
              Back to the top
            </button>
            <button
              type="button"
              onClick={onAccept}
              disabled={!acceptReady || (approved && needsReview(content).length === 0)}
              className="rounded-full border border-emerald-300 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-900 hover:bg-emerald-100 disabled:opacity-50"
            >
              {approved ? "Accepted ✓" : "Accept page"}
            </button>
            <Button type="button" onClick={onPublish} disabled={publishing || !canPublish || !approved}>
              {publishLabel}
            </Button>
          </div>
        )}
      </div>

      <Preview
        productId={productId}
        version={previewVersion}
        style={pageStyleId(content.theme)}
        hasKit={Boolean(content.theme.brand)}
        onStyle={(style) => update((d) => void (d.theme.style = style))}
      />
    </div>
    </PhotoProductContext.Provider>
  );
}

/**
 * The bottle photo with its background taken out automatically, or the photo as it was: the winery (or
 * B&M staff) picks. Only shown when we made a cut-out of the bottle (src/lib/ai/hero-cutout.ts).
 */
function CutoutChoice({ cutout, onChange }: { cutout: boolean; onChange: (useCutout: boolean) => void }) {
  const option = (on: boolean, label: string, use: boolean) => (
    <button
      type="button"
      aria-pressed={on}
      onClick={() => onChange(use)}
      className={`rounded-full px-3 py-1.5 text-xs font-semibold ring-1 ring-inset ${on ? "bg-ink text-white ring-ink" : "bg-white text-ink ring-line hover:bg-stone-50"}`}
    >
      {label}
    </button>
  );
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg bg-stone-50 px-3 py-2 text-xs text-ink ring-1 ring-line ring-inset">
      <span className="mr-1">We took the background out of the bottle photo so the bottle stands on its own. Check its edges.</span>
      {option(cutout, "Bottle on its own", true)}
      {option(!cutout, "Original photo", false)}
    </div>
  );
}

function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  return (
    <label className="block space-y-1">
      <span className="text-xs font-medium text-muted">{label}</span>
      <span className="flex items-center gap-2">
        <input type="color" value={value} onChange={(e) => onChange(e.target.value)} className="h-9 w-12 cursor-pointer rounded border border-line" />
        <span className="font-mono text-xs text-muted">{value}</span>
      </span>
    </label>
  );
}

/** Phone-sized preview of the saved draft. Reloads after each save and keeps its scroll position. */
function Preview({
  productId,
  version,
  style,
  hasKit,
  onStyle,
}: {
  productId: string;
  version: number;
  style: PageStyleId;
  hasKit: boolean;
  onStyle: (style: PageStyleId) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const scroll = useRef(0);
  const src = `/portal-preview/${productId}`;

  useEffect(() => {
    if (version === 0) return;
    const win = frame.current?.contentWindow;
    if (!win) return;
    scroll.current = win.scrollY;
    win.location.reload();
  }, [version]);

  return (
    <aside className="lg:sticky lg:top-4 lg:self-start">
      <div className="mb-2 flex items-center justify-between text-sm">
        <span className="font-semibold">Preview</span>
        <a href={src} target="_blank" rel="noreferrer" className="text-muted underline hover:text-ink">
          Open full screen
        </a>
      </div>
      <LookSwitcher value={style} hasKit={hasKit} onChange={onStyle} />
      <div className="mx-auto w-full max-w-[380px] rounded-[2.2rem] border-[10px] border-stone-800 bg-stone-800 shadow-xl">
        <iframe
          ref={frame}
          src={src}
          title="Page preview"
          onLoad={() => frame.current?.contentWindow?.scrollTo(0, scroll.current)}
          className="h-[680px] w-full rounded-[1.6rem] bg-white"
        />
      </div>
      <p className="mt-2 text-center text-xs text-muted">This is how it looks on a phone. Changes, and a new look, appear here a moment after you make them.</p>
    </aside>
  );
}

/**
 * Try the page's looks right next to the preview (Jens, Dec 21 2026): one small button per look; the
 * phone preview reloads in that look a moment later. Same choice as "Page style" in Step 5.
 */
function LookSwitcher({ value, hasKit, onChange }: { value: PageStyleId; hasKit: boolean; onChange: (style: PageStyleId) => void }) {
  const looks = PAGE_STYLES.filter((s) => hasKit || !KIT_STYLES.includes(s.id));
  return (
    <div className="mb-3 rounded-2xl border border-line bg-surface p-3">
      <p className="text-xs font-medium text-muted">Try a different look</p>
      <div className="mt-2 flex flex-wrap gap-1.5" role="radiogroup" aria-label="Page look">
        {looks.map((s) => {
          const on = s.id === value;
          return (
            <button
              key={s.id}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(s.id)}
              title={s.tagline}
              className={`flex items-center gap-1.5 rounded-full py-1 pr-3 pl-1 text-xs font-semibold ring-1 ring-inset transition ${on ? "bg-brand text-brand-ink ring-brand" : "text-ink ring-line hover:bg-paper"}`}
            >
              <span aria-hidden="true" className="flex h-5 w-5 overflow-hidden rounded-full ring-1 ring-black/20">
                <span className="flex-[2]" style={{ background: s.swatch[0] }} />
                <span className="flex-1" style={{ background: s.swatch[1] }} />
              </span>
              {s.name}
            </button>
          );
        })}
      </div>
    </div>
  );
}
