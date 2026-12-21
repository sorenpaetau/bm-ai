import { CheckIcon } from "@/components/icons";
import { Section, SectionHeading } from "./section";

// A picture of the brand's dashboard with made-up sample numbers. It sits on the Benefits page (Jens,
// Dec 19 2026: "This page should be in the Benefits tab"). Clearly a sample, not anyone's real results.

const sampleWeek = [38, 52, 41, 66, 58, 92, 84];
const sampleCities = [
  ["Napa, CA", 34],
  ["San Francisco, CA", 27],
  ["Austin, TX", 16],
  ["Chicago, IL", 11],
] as const;

export function DashboardSection({ className = "" }: { className?: string }) {
  return (
    <Section className={className}>
      <div className="grid items-center gap-12 lg:grid-cols-2">
        <div className="space-y-6 lg:order-2">
          <SectionHeading
            eyebrow="Your dashboard"
            title="See every tap, as it happens."
            intro="Log in to your client portal to see how many people tapped each product, which cities they are in, what phones they use, and everyone who signed up. No spreadsheets, no guesswork."
          />
          <ul className="reveal space-y-3 text-ink">
            {["Taps by day, product and city", "Every sign-up, with the consent they gave", "Download your customer list any time"].map((t) => (
              <li key={t} className="flex items-center gap-3">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent/15 text-accent">
                  <CheckIcon className="h-3.5 w-3.5" />
                </span>
                {t}
              </li>
            ))}
          </ul>
        </div>
        <div className="reveal relative lg:order-1">
          <span aria-hidden="true" className="absolute -inset-y-6 inset-x-0 -z-10 rounded-[2.5rem] bg-gradient-to-br from-accent/15 via-transparent to-gold/10 blur-2xl" />
          {/* The dashboard itself is drawn light, like the real portal. */}
          <div className="overflow-hidden rounded-2xl border border-black/5 bg-white text-[#15130f] shadow-[var(--shadow-lift)]">
            <div className="flex items-center gap-1.5 border-b border-[#e7e1d7] bg-[#f8f6f2] px-4 py-3">
              <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
              <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
              <span className="ml-3 text-xs text-[#645d55]">Sample dashboard</span>
            </div>
            <div className="grid grid-cols-3 divide-x divide-[#e7e1d7] border-b border-[#e7e1d7]">
              {[
                ["Taps", "1,284", "+18%"],
                ["Visitors", "962", "+12%"],
                ["Sign-ups", "148", "+24%"],
              ].map(([label, value, delta]) => (
                <div key={label} className="p-4 sm:p-5">
                  <p className="text-xs text-[#645d55]">{label}</p>
                  <p className="mt-1 font-serif text-2xl font-semibold sm:text-3xl">{value}</p>
                  <p className="text-xs font-semibold text-emerald-600">{delta}</p>
                </div>
              ))}
            </div>
            <div className="grid gap-6 p-5 sm:grid-cols-[1.4fr_1fr]">
              <div>
                <p className="text-xs font-medium text-[#645d55]">Taps per day</p>
                <div className="mt-3 flex h-32 items-end gap-2">
                  {sampleWeek.map((v, i) => (
                    <div key={i} className="flex h-full flex-1 flex-col items-center gap-1.5">
                      <div className="flex w-full flex-1 items-end">
                        <span className={`w-full rounded-t-md ${i === 5 ? "bg-accent" : "bg-[#14213d]/85"}`} style={{ height: `${v}%` }} />
                      </div>
                      <span className="text-[10px] text-[#645d55]">{"MTWTFSS"[i]}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-xs font-medium text-[#645d55]">Top cities</p>
                <ul className="mt-3 space-y-2.5 text-sm">
                  {sampleCities.map(([city, pct]) => (
                    <li key={city}>
                      <div className="flex justify-between">
                        <span>{city}</span>
                        <span className="text-[#645d55]">{pct}%</span>
                      </div>
                      <div className="mt-1 h-1.5 rounded-full bg-[#f8f6f2]">
                        <div className="h-full rounded-full bg-gold" style={{ width: `${pct * 2.5}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Section>
  );
}
