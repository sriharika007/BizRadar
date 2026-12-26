"use client";

import { useState } from "react";
import { MonthBars } from "@/components/shared/month-bars";
import { Squeeze } from "@/components/shared/squeeze";
import { Reveal } from "@/components/shared/reveal";
import { ButtonLink } from "@/components/ui/button";
import { Slider } from "@/components/ui/field";
import { example } from "@/data/opening";
import { inr } from "@/lib/format";
import { DROP, emptyPlan, RISE } from "@/lib/plan/defaults";
import { planMoney } from "@/lib/plan/money";

const plan = { ...emptyPlan, ...example };

/** The stress test, working, on example figures. */
export function BadMonth() {
  const [drop, setDrop] = useState(DROP);
  const [rise, setRise] = useState(RISE);
  const { normal, bad } = planMoney(plan, drop, rise)!;
  return (
    <section className="overflow-hidden bg-ink text-ground">
      <div className="wrap section-y">
        <div className="grid gap-x-14 gap-y-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <h2 className="max-w-[12ch] heading-lg">Now give it a bad month</h2>
            <p className="mt-6 max-w-[44ch] text-on-dark">
              College holidays empty the street. The owner puts the rent up. Drag, and watch what is left at the end of the month get squeezed.
            </p>
            <div className="mt-9 max-w-md space-y-3 [--track:var(--color-line-dark)]">
              <Slider label="Customers" value={drop} max={80} step={5} onChange={setDrop} say={(v) => (v ? `${v}% fewer` : "As planned")} />
              <Slider label="Rent" value={rise} max={60} step={5} onChange={setRise} say={(v) => (v ? `${v}% higher` : "As planned")} />
            </div>
          </div>
          <div className="min-w-0 lg:col-span-7">
            <p className="font-medium">{bad.profit < 0 ? "The month costs you" : "The month leaves you"}</p>
            <Squeeze profit={bad.profit} normal={normal.profit} className="mt-4 text-[clamp(4.25rem,min(17vw,13rem),13rem)] text-marigold lg:text-[min(12.2vw,13rem)]" />
            <div className="mt-9 max-w-2xl">
              <MonthBars
                dark
                rows={[
                  { label: "Normal", month: normal },
                  { label: "Bad month", month: bad },
                ]}
              />
            </div>
          </div>
        </div>
        <Reveal className="mt-14 flex flex-wrap items-center justify-between gap-x-10 gap-y-6 border-t border-line-dark pt-7">
          <p className="max-w-[64ch] small text-on-dark">
            Example figures for a small tiffin centre: {example.customers} customers a day, an average bill of {inr(example.price)} that costs {inr(example.variable)} to serve, {inr(example.rent)} rent and{" "}
            {inr(example.fixed)} of other fixed costs.
          </p>
          <ButtonLink href="/check/?step=money" tone="marigold">
            Try it with your figures
          </ButtonLink>
        </Reveal>
      </div>
    </section>
  );
}
