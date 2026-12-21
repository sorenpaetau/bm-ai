import type { ReactNode } from "react";

// Real pictures of the live demo page (/t/DEMOWINE, made-up Ridgeline Cellars) in a phone frame, in place
// of drawings (Jens, Dec 19 2026: the drawn bottle and phone "look fake"). The screenshot and the screen
// recording were taken from the real page at phone size (Playwright); retake them when the demo changes.

export const DEMO_SCREENSHOT = "/marketing/demo-page.jpg";
export const DEMO_VIDEO = "/marketing/shopper-demo.mp4";
export const DEMO_VIDEO_POSTER = "/marketing/shopper-demo-poster.jpg";

const WIDTHS = { xs: "max-w-[150px] rounded-[1.6rem] p-[6px]", sm: "max-w-[240px] rounded-[2.4rem] p-[9px]", md: "max-w-[300px] rounded-[2.75rem] p-[10px]" };
type PhoneSize = keyof typeof WIDTHS;

/** A plain, modern phone outline around a 390 x 844 screen. */
export function PhoneFrame({ size = "md", className = "", children }: { size?: PhoneSize; className?: string; children: ReactNode }) {
  return (
    <div
      className={`relative mx-auto aspect-[390/844] w-full ${WIDTHS[size]} bg-[#0d0d10] shadow-[0_40px_80px_-30px_rgb(0_0_0/0.8),0_0_0_1px_rgb(255_255_255/0.08)_inset] ${className}`}
    >
      <div className={`relative h-full w-full overflow-hidden bg-black ${size === "xs" ? "rounded-[1.2rem]" : "rounded-[2rem]"}`}>
        {children}
        {size !== "xs" && <span aria-hidden="true" className="absolute top-2 left-1/2 h-[20px] w-[80px] -translate-x-1/2 rounded-full bg-black" />}
      </div>
    </div>
  );
}

/** The top of the live demo page, as a shopper sees it right after tapping. */
export function DemoScreenshot({ size, className = "" }: { size?: PhoneSize; className?: string }) {
  return (
    <PhoneFrame size={size} className={className}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a fixed local image; next/image adds nothing here */}
      <img
        src={DEMO_SCREENSHOT}
        alt="The Ridgeline Cellars demo page on a phone: the bottle, the wine's name, price and essentials"
        className="h-full w-full object-cover object-top"
        loading="eager"
      />
    </PhoneFrame>
  );
}

/**
 * A short screen recording of a shopper opening the demo page: the age check, the wine, the winery's
 * story and the sign-up. It plays silently on a loop, like a GIF, and phones play it inline.
 */
export function ShopperVideo({ className = "" }: { className?: string }) {
  return (
    <PhoneFrame className={className}>
      <video
        src={DEMO_VIDEO}
        poster={DEMO_VIDEO_POSTER}
        autoPlay
        muted
        loop
        playsInline
        preload="metadata"
        aria-label="Screen recording: a shopper taps the sticker and scrolls the Ridgeline Cellars wine page"
        className="h-full w-full object-cover object-top"
      />
    </PhoneFrame>
  );
}
