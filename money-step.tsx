"use client";

import type { ReactNode } from "react";
import { CashLine } from "@/components/shared/cash-line";
import { Squeeze } from "@/components/shared/squeeze";
import { Accordion } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { NumberField, Slider } from "@/components/ui/field";
import { openingIds, openingItems, sampleFixed, sampleRent } from "@/data/opening";
import { count, inr, months, num } from "@/lib/format";
import { DROP, RISE } from "@/lib/plan/defaults";
import { checkMonthly, CONTINGENCY, monthlyFields, PAYBACK_MONTHS, RESERVE_MONTHS } from "@/lib/plan/money";
import { clearFigures, fillExample, updatePlan } from "@/lib/plan/store";
import type { Plan } from "@/lib/plan/types";
import { cn } from "@/lib/utils";
import { useView } from "@/lib/view";
import { goToStep } from "./go";
import { Note, Section, TextButton } from "./parts";
import { SpotTitle } from "./spot-title";

/** Any figure the person types makes the plan their own. */
const setFigure = (change: Partial<Plan>) => updatePlan({ ...change, example: false });

const monthly: { id: (typeof monthlyFields)[number]; label: string; hint: string; prefix?: string; min?: number; max?: number }[] = [
  { id: "customers", label: "Customers a day", hint: "Count people at a similar shop" },
  { id: "price", label: "Average bill", hint: "What one customer spends", prefix: "₹", min: 1 },
  { id: "variable", label: "Cost of that bill", hint: "Goods, packing, gas", prefix: "₹" },
  { id: "days", label: "Open days a month", hint: "26 with one day off a week", min: 1, max: 31 },
  { id: "rent", label: "Rent a month", hint: "The figure you were quoted", prefix: "₹" },
  { id: "fixed", label: "Other fixed costs", hint: "Staff, power, internet", prefix: "₹" },
];

export function MoneyStep() {
  return (
    <div className="lg:grid lg:min-h-[calc(100svh-var(--bar))] lg:grid-cols-[minmax(25rem,5fr)_minmax(0,7fr)] 2xl:grid-cols-[36rem_minmax(0,1fr)]">
      <div className="px-(--gutter) pt-7 pb-10 lg:pr-10">
        <SpotTitle className="mb-6 max-w-md" />
        <Inputs />
      </div>
      <div className="bg-paper lg:sticky lg:top-(--bar) lg:h-[calc(100svh-var(--bar))] lg:overflow-y-auto" tabIndex={0} role="region" aria-label="What the money says">
        <Results />
      </div>
    </div>
  );
}

function Inputs() {
  const { plan, opening, spare } = useView();
  return (
    <div className="space-y-9">
      <header>
        <h1 className="heading-md outline-none" tabIndex={-1} data-step-title>
          Can this spot pay for itself?
        </h1>
        <div className="mt-3 flex flex-wrap items-baseline gap-x-4 gap-y-1 text-muted">
          <p>{plan.example ? "These are example figures for a small tiffin centre. Type over them with your own." : "Rough figures are fine to start."}</p>
          <TextButton onClick={plan.example ? clearFigures : fillExample}>{plan.example ? "Clear the example" : "Try example figures"}</TextButton>
        </div>
      </header>

      <Section title="A normal month">
        <div className="grid grid-cols-2 gap-x-5 gap-y-6">
          {monthly.map((f) => (
            <NumberField key={f.id} label={f.label} hint={f.hint} prefix={f.prefix} min={f.min} max={f.max} value={plan[f.id]} onChange={(value) => setFigure({ [f.id]: value })} />
          ))}
        </div>
      </Section>

      <Section title="Do you have enough to open?">
        <NumberField label="Money you can put in" hint="Savings and any loan you already have" prefix="₹" value={plan.have} onChange={(have) => setFigure({ have })} />
        <p className="mt-5 flex items-baseline justify-between gap-6 border-t border-ink pt-3 text-xl font-semibold tabular-nums">
          Opening budget <span>{inr(opening.required)}</span>
        </p>
        {plan.have !== null && spare !== null && (
          <div className="mt-4">
            <div aria-hidden className="h-5 bg-ink/10">
              <div className="h-full rounded-r-[4px] bg-marigold transition-[width] duration-500 ease-soft" style={{ width: `${Math.min(100, (100 * plan.have) / Math.max(1, opening.required))}%` }} />
            </div>
            <Note tone={spare < 0 ? "warn" : "fine"} className="mt-3">
              {spare < 0 ? `${inr(-spare)} short of the opening budget.` : `Covered, with ${inr(spare)} to spare.`}
            </Note>
          </div>
        )}
      </Section>

      <Accordion
        items={[
          {
            id: "opening",
            title: "What is in the opening budget",
            content: (
              <div className="text-ink">
                <div className="grid grid-cols-2 gap-x-5 gap-y-6 pt-1">
                  {openingIds.map((id) => (
                    <NumberField
                      key={id}
                      label={openingItems[id].name}
                      prefix="₹"
                      tag={plan.opening[id] === null ? "Sample" : undefined}
                      value={plan.opening[id] ?? openingItems[id].sample}
                      onChange={(value) => updatePlan((p) => ({ opening: { ...p.opening, [id]: value } }))}
                    />
                  ))}
                </div>
                <p className="mt-4 small text-muted">Figures marked “Sample” are ours, to give you a start. Ask for quotes and type over them.</p>
                <dl className="mt-5 tabular-nums">
                  <Sum label="Set-up costs" value={opening.base} />
                  <Sum label={`Spare for surprises, ${CONTINGENCY * 100}%`} value={opening.contingency} />
                  <Sum
                    label={`Cash reserve, ${RESERVE_MONTHS} months of rent and fixed costs`}
                    value={opening.reserve}
                    note={plan.rent === null || plan.fixed === null ? `Uses sample costs of ${inr(sampleRent)} rent and ${inr(sampleFixed)} fixed until you enter yours` : undefined}
                  />
                </dl>
              </div>
            ),
          },
        ]}
      />
      <Button size="lg" className="w-full" onClick={() => goToStep("result")}>
        See the result
      </Button>
    </div>
  );
}

function Sum({ label, value, note }: { label: string; value: number; note?: string }) {
  return (
    <div className="flex items-baseline justify-between gap-6 border-t border-line py-2.5">
      <dt>
        {label}
        {note && <span className="block tiny text-muted">{note}</span>}
      </dt>
      <dd className="whitespace-nowrap">{inr(value)}</dd>
    </div>
  );
}

function Results() {
  const { plan, money } = useView();
  if (!money) return <Waiting plan={plan} />;
  const { safeRent, normal, bad, investment } = money;
  const over = plan.rent! - safeRent;
  const lost = normal.profit - bad.profit;
  const moved = plan.drop !== DROP || plan.rise !== RISE;
  return (
    <div className="[--pad:clamp(1.25rem,3vw,2.75rem)]">
      <div className="px-(--pad) py-(--pad)">
        <h2 className="font-medium">Highest rent that is still safe</h2>
        <p className="mt-2 text-[clamp(3.25rem,6.4vw,6rem)] leading-[0.9] font-[660] tracking-[-0.03em] [font-stretch:92%]">{safeRent > 0 ? inr(safeRent) : "None"}</p>
        <Note tone={safeRent <= 0 || over > 0 ? "warn" : "fine"} className="mt-4 max-w-[56ch]">
          {safeRent <= 0
            ? "At these figures a bad month cannot carry any rent. Raise the bill, cut costs, or find more customers."
            : over > 0
              ? `Your rent of ${inr(plan.rent!)} is ${inr(over)} above it.`
              : `Your rent of ${inr(plan.rent!)} is ${inr(-over)} below it.`}
        </Note>
        <p className="mt-2 max-w-[56ch] small text-muted">Safe means 30% fewer customers can still pay the bills and return your set-up money in {PAYBACK_MONTHS} months.</p>
      </div>

      <div className="overflow-hidden bg-ink px-(--pad) py-9 text-ground">
        <h2 className="font-medium">{bad.profit < 0 ? "A bad month costs you" : "A bad month leaves you"}</h2>
        <Squeeze profit={bad.profit} normal={normal.profit} className="mt-4 text-[clamp(3.5rem,min(14vw,7.5rem),7.5rem)] text-marigold" />
        <div className="mt-6 grid gap-x-10 gap-y-2 [--track:var(--color-line-dark)] sm:grid-cols-2">
          <Slider label="Customers" value={plan.drop} max={80} step={5} onChange={(drop) => updatePlan({ drop })} say={(v) => (v ? `${v}% fewer` : "As planned")} />
          <Slider label="Rent" value={plan.rise} max={60} step={5} onChange={(rise) => updatePlan({ rise })} say={(v) => (v ? `${v}% higher` : "As planned")} />
        </div>
        <p className="mt-3 max-w-[60ch] text-on-dark" role="status">
          {lost <= 0 ? `Nothing has changed yet. A normal month leaves ${inr(normal.profit)}.` : `A normal month leaves ${inr(normal.profit)}. This one takes ${inr(lost)} away${bad.profit < 0 ? ", and the gap comes out of your reserve" : ", but the bills are paid"}.`}{" "}
          {moved && <TextButton onClick={() => updatePlan({ drop: DROP, rise: RISE })}>Back to the standard test</TextButton>}
        </p>
      </div>

      <div className="px-(--pad) py-(--pad)">
        <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2">
          <Figure
            label="Customers a day to cover costs"
            value={normal.breakEven === null ? "Never" : num(normal.breakEven)}
            note={normal.breakEven === null ? "Each sale costs more than it brings in" : `You expect ${num(plan.customers!)}, so you can lose ${Math.floor(money.cushion)}%`}
          />
          <Figure
            label="Time to earn the set-up money back"
            value={normal.payback === null ? "Never" : months(normal.payback)}
            note={normal.payback === null ? "A normal month makes no profit" : `${inr(investment)} spent, ${inr(normal.profit)} earned a month`}
          />
        </dl>
        <div className="mt-8 border-t border-line pt-6">
          <CashLine investment={investment} normal={normal.profit} bad={bad.profit} />
        </div>
      </div>
    </div>
  );
}

function Figure({ label, value, note }: { label: string; value: ReactNode; note: string }) {
  return (
    <div className="flex flex-col-reverse justify-end">
      <dt className="small">
        {label}
        <span className="block text-muted">{note}</span>
      </dt>
      <dd className="pb-2 text-4xl font-semibold tracking-[-0.03em]">{value}</dd>
    </div>
  );
}

/** Shown in place of any result until every figure is there. */
function Waiting({ plan }: { plan: Plan }) {
  const left = monthlyFields.filter((id) => plan[id] === null);
  const invalid = checkMonthly(plan) === "invalid";
  return (
    <div className={cn("grid h-full content-center justify-items-start px-(--gutter) py-14 lg:px-14")}>
      <h2 className="heading-md">{invalid ? "One of the figures cannot be right" : `${count(left.length, "figure")} to go`}</h2>
      <p className="mt-4 max-w-[46ch] text-muted">
        {invalid
          ? "Look for the field marked in red. The bill must be more than zero, and a month has 1 to 31 open days."
          : `Your safe rent and a bad month appear here once the normal month is complete. Still needed: ${left.map((id) => monthly.find((f) => f.id === id)!.label.toLowerCase()).join(", ")}.`}
      </p>
      {!invalid && (
        <Button tone="outline" className="mt-7" onClick={fillExample}>
          Try example figures
        </Button>
      )}
    </div>
  );
}
