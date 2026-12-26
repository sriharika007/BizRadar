"use client";

import { useState } from "react";
import { Dial } from "@/components/shared/dial";
import { Icon } from "@/components/ui/icon";
import { count, metres } from "@/lib/format";
import { useGlide } from "@/lib/hooks";
import type { Search } from "@/lib/places";
import type { Score } from "@/lib/plan/score";
import { cn } from "@/lib/utils";

interface HereProps {
  /** What the spot under Scout scores. null while the places are missing. */
  here: { score: Score; around: Search } | null;
  /** What the shop scores now. */
  shop: number | null;
  radius: number;
  /** The circle reaches past the places we loaded, so the counts would be too low. */
  cut: boolean;
}

/** The score of the spot Scout stands on. It changes while Scout moves. */
export function HereCard(props: HereProps) {
  const [open, setOpen] = useState(false);
  const { here, shop, radius, cut } = props;
  const value = cut ? null : (here?.score.value ?? null);
  const shown = useGlide(value ?? 0, 350);
  const diff = value !== null && shop !== null ? Math.round(value) - Math.round(shop) : null;
  const rivals = here?.around.counts.rivals ?? 0;
  const why = cut ? `Too close to the edge to count a full ${metres(radius)}` : !here ? "Shops are not loaded" : value === null ? (rivals ? `Only ${here.score.coverage}% of the evidence is known` : "No competitors mapped here, which is not proof of none") : null;

  return (
    <section aria-label="If you open here" className="pointer-events-auto bg-paper text-ink shadow-[0_4px_24px_rgb(7_42_46/0.22)]">
      {/* Phones get one line. A tap shows the rest. */}
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-14 w-full items-center gap-3 px-3.5 py-2 text-left lg:hidden">
        <Value value={value} shown={shown} className="text-[1.75rem]" />
        <span className="min-w-0 flex-1 tiny leading-tight">
          <span className="block truncate font-semibold">{value === null ? "No score here" : <Diff diff={diff} brief />}</span>
          <span className="block truncate text-muted">{why ? "Tap to see why" : `${count(rivals, "competitor")} in ${metres(radius)}`}</span>
        </span>
        <Icon name="chevron" className={cn("size-4 shrink-0 transition-transform", open && "rotate-180")} />
      </button>
      <div className={cn("px-3.5 pb-3.5 lg:block lg:p-5", !open && "hidden")}>
        <div className="hidden items-center gap-4 lg:flex">
          {here && !cut && <Dial score={here.score} className="size-24 shrink-0" />}
          <div>
            <h2 className="heading-sm">If you open here</h2>
            {value !== null && (
              <p className="mt-1 small">
                <Diff diff={diff} />
              </p>
            )}
          </div>
        </div>
        {why && <p className="small lg:mt-3">{why}.</p>}
        {here && !cut && (
          <ul className="mt-1 space-y-1.5 small lg:mt-4">
            <Fact shape="rival">{count(rivals, "competitor")} within {metres(radius)}</Fact>
            <Fact shape="demand">
              {count(here.around.counts.colleges + here.around.counts.hostels + here.around.counts.offices, "college, hostel or office", "colleges, hostels and offices")}
            </Fact>
            <Fact shape="stop">{here.around.evidence.transit === null ? "No stop mapped nearby" : `Nearest stop ${metres(here.around.evidence.transit)} away`}</Fact>
          </ul>
        )}
      </div>
    </section>
  );
}

function Value({ value, shown, className }: { value: number | null; shown: number; className?: string }) {
  return <span className={cn("min-w-[1.6ch] text-center leading-none font-[650] tracking-tight tabular-nums", className)}>{value === null ? <span aria-hidden className="block h-7 w-8 hatch" /> : Math.round(shown)}</span>;
}

function Diff({ diff, brief }: { diff: number | null; brief?: boolean }) {
  if (diff === null) return <>Score out of 100</>;
  // A point or two is within the rounding of the counts.
  if (Math.abs(diff) < 3) return <>{brief ? "Same as your shop" : "About the same as your shop"}</>;
  return (
    <>
      {Math.abs(diff)} {diff > 0 ? "better" : "worse"} than your shop
    </>
  );
}

function Fact({ shape, children }: { shape: "rival" | "demand" | "stop"; children: React.ReactNode }) {
  return (
    <li className="flex items-center gap-2.5 leading-tight">
      {shape === "stop" ? <Icon name="bus" className="-mx-0.5 size-4 shrink-0" /> : <span aria-hidden className={cn("size-3 shrink-0", shape === "rival" ? "rounded-full bg-rival" : "bg-demand")} />}
      <span>{children}</span>
    </li>
  );
}
