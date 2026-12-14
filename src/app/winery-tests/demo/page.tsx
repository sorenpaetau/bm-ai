import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { LandingView } from "@/components/landing/landing-view";
import { sampleWineryDraft } from "@/lib/ai/sample";
import { demoWineryContent } from "@/lib/demo-winery";
import { isPageStyle } from "@/lib/page-styles";
import { canSeeTests } from "@/lib/winery-tests/access";

// Our made-up Ridgeline Cellars wine page (the /t/DEMOWINE demo) drawn in any page style, for the private
// style portfolio (../styles). It reads no database: the content is the demo's own, as a shopper sees it
// right after tapping the sticker.

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Page style demo", robots: { index: false, follow: false } };

type Props = {
  /**
   * style: the page style. primary/accent: try other brand colours, as six hex digits (e.g. 2f3a2a).
   * draft=1: the AI's first draft as the editor previews it, with its "needs review" marks.
   */
  searchParams: Promise<{ k?: string | string[]; style?: string | string[]; primary?: string; accent?: string; draft?: string }>;
};

const hex = (v: string | undefined) => (v && /^[0-9a-f]{6}$/i.test(v) ? `#${v}` : undefined);

export default async function DemoStylePage({ searchParams }: Props) {
  const { k, style, primary, accent, draft } = await searchParams;
  if (!(await canSeeTests(k)).ok) notFound();
  const pick = Array.isArray(style) ? style[0] : style;
  const preview = draft === "1";
  const content = preview ? sampleWineryDraft().content : demoWineryContent();
  content.theme = {
    ...content.theme,
    style: isPageStyle(pick) ? pick : "classic",
    primary: hex(primary) ?? content.theme.primary,
    accent: hex(accent) ?? content.theme.accent,
  };
  if (preview) return <LandingView content={content} vertical="wine_spirits" preview />;
  return (
    <LandingView
      content={content}
      vertical="wine_spirits"
      tagCode="DEMOWINE"
      genuine={{ status: "verified", tagCode: "DEMOWINE", scans: 1, firstScanAt: null }}
    />
  );
}
