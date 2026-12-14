import type { ComponentType } from "react";
import type { PageStyleId } from "@/lib/page-styles";
import type { PageModel } from "../page-model";
import { CellarPage } from "./cellar";
import { EstatePage } from "./estate";
import { JournalPage } from "./journal";
import { PostcardPage } from "./postcard";

// The picture-led page styles (src/lib/page-styles.ts). Each draws the whole consumer page from the same
// PageModel as the classic page (../landing-view.tsx), in its own look. docs/page-design.md has the rules
// every style follows.

export type StylePageProps = { m: PageModel };

export const STYLE_PAGES: Record<Exclude<PageStyleId, "classic">, ComponentType<StylePageProps>> = {
  estate: EstatePage,
  cellar: CellarPage,
  journal: JournalPage,
  postcard: PostcardPage,
};
