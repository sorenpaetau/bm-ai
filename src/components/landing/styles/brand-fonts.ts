import {
  Albert_Sans,
  Assistant,
  Bodoni_Moda,
  Cormorant_Garamond,
  EB_Garamond,
  Jost,
  Libre_Baskerville,
  Lora,
  Merriweather,
  Montserrat,
  Playfair_Display,
  Radley,
  Source_Sans_3,
} from "next/font/google";
import type { BrandFontId } from "@/lib/brand-kit";

// The free fonts a winery's own look (src/lib/brand-kit.ts) can use, served from our own site by
// next/font. Nothing is preloaded: a page only names the fonts its kit uses, and browsers only download a
// font that text on the page is set in. Fraunces and Inter come from the root layout.

const eb = EB_Garamond({ variable: "--font-bk-eb-garamond", subsets: ["latin"], style: ["normal", "italic"], preload: false, display: "swap" });
const cormorant = Cormorant_Garamond({
  variable: "--font-bk-cormorant",
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  style: ["normal", "italic"],
  preload: false,
  display: "swap",
});
const playfair = Playfair_Display({ variable: "--font-bk-playfair", subsets: ["latin"], style: ["normal", "italic"], preload: false, display: "swap" });
const bodoni = Bodoni_Moda({ variable: "--font-bk-bodoni", subsets: ["latin"], style: ["normal", "italic"], preload: false, display: "swap" });
const radley = Radley({ variable: "--font-bk-radley", subsets: ["latin"], weight: "400", style: ["normal", "italic"], preload: false, display: "swap" });
const merriweather = Merriweather({
  variable: "--font-bk-merriweather",
  subsets: ["latin"],
  weight: ["300", "400", "700"],
  style: ["normal", "italic"],
  preload: false,
  display: "swap",
});
const baskerville = Libre_Baskerville({
  variable: "--font-bk-libre-baskerville",
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  preload: false,
  display: "swap",
});
const lora = Lora({ variable: "--font-bk-lora", subsets: ["latin"], style: ["normal", "italic"], preload: false, display: "swap" });
const sourceSans = Source_Sans_3({ variable: "--font-bk-source-sans", subsets: ["latin"], style: ["normal", "italic"], preload: false, display: "swap" });
const montserrat = Montserrat({ variable: "--font-bk-montserrat", subsets: ["latin"], style: ["normal", "italic"], preload: false, display: "swap" });
const albert = Albert_Sans({ variable: "--font-bk-albert-sans", subsets: ["latin"], style: ["normal", "italic"], preload: false, display: "swap" });
const assistant = Assistant({ variable: "--font-bk-assistant", subsets: ["latin"], preload: false, display: "swap" });
const jost = Jost({ variable: "--font-bk-jost", subsets: ["latin"], style: ["normal", "italic"], preload: false, display: "swap" });

const LOADED: Partial<Record<BrandFontId, { variable: string }>> = {
  "eb-garamond": eb,
  cormorant,
  playfair,
  bodoni,
  radley,
  merriweather,
  "libre-baskerville": baskerville,
  lora,
  "source-sans": sourceSans,
  montserrat,
  "albert-sans": albert,
  assistant,
  jost,
};

/** The class names that define the given fonts' CSS variables, for the page's root element. */
export function brandFontClasses(ids: BrandFontId[]): string {
  return ids.flatMap((id) => (LOADED[id] ? [LOADED[id]!.variable] : [])).join(" ");
}
