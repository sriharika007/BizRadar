"use client";

import Link from "next/link";
import { useRef, useState, type ReactNode } from "react";
import { Dial } from "@/components/shared/dial";
import { Scope, ScopeKey } from "@/components/shared/scope";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { getBusiness } from "@/data/business";
import { rulesFor } from "@/data/legal";
import { count, inr, metres, months, num } from "@/lib/format";
import { sheetText } from "@/lib/plan/sheet-text";
import { updatePlan } from "@/lib/plan/store";
import { spotName, useSpots } from "@/lib/spots";
import { cn } from "@/lib/utils";
import { useView, type View } from "@/lib/view";
import { goToStep } from "./go";
import { Note } from "./parts";

const day = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "long", year: "numeric" });

/** The answer in one line. It never says yes while something is not known. */
function verdict({ flags, money, plan }: View) {
  const warn = flags.filter((f) => f.tone === "warn" && f.id !== "example").length;
  if (plan.example) return "This is what an example looks like";
  if (warn) return `Not yet: ${count(warn, "problem")} to solve`;
  if (!money) return "Too early to say";
  return flags.some((f) => f.tone === "unknown") ? "Looks workable, with gaps to fill" : "This spot holds up";
}

/** One page to put on the table. What is not known stays visibly blank. */
export function ResultStep() {
  const view = useView();
  const { list, open } = useSpots();
  const { plan, result, money, score, flags, opening } = view;
  const spot = list.find((s) => s.id === open);
  const act = flags.filter((f) => f.tone !== "fine");
  const fine = flags.filter((f) => f.tone === "fine");

  return (
    <div className="mx-auto w-full max-w-5xl px-(--gutter) py-8 lg:py-12 print:max-w-none print:p-0">
      <article className="bg-paper p-[clamp(1.25rem,4vw,3.25rem)] print:bg-white print:p-0">
        <header className="border-b-2 border-ink pb-6">
          <p className="flex flex-wrap justify-between gap-x-6 small text-muted">
            <span>{spot ? spotName(spot) : getBusiness(plan.business).name}</span>
            <span>
              {day.format(new Date())}, {plan.lat.toFixed(5)}, {plan.lon.toFixed(5)}
            </span>
          </p>
          <h1 className="mt-3 max-w-[18ch] heading-lg outline-none print:text-4xl" tabIndex={-1} data-step-title>
            {verdict(view)}
          </h1>
          <Actions view={view} />
        </header>

        <div className="grid gap-x-12 gap-y-10 pt-8 md:grid-cols-[minmax(0,1fr)_minmax(0,17rem)] print:grid-cols-[minmax(0,1fr)_60mm] print:gap-y-6 print:pt-5">
          <div className="space-y-9 print:space-y-5">
            <Block title={act.length ? "Settle these first" : "Nothing left open"}>
              <ul className="space-y-2.5 print:space-y-1">
                {act.map((f) => (
                  <li key={f.id}>
                    <button type="button" onClick={() => (f.id === "papers" ? document.getElementById("papers")?.scrollIntoView({ behavior: "smooth" }) : goToStep(f.step))} className="group text-left">
                      <Note tone={f.tone}>
                        <span className="group-hover:underline group-hover:underline-offset-4">{f.text}</span>
                      </Note>
                    </button>
                  </li>
                ))}
              </ul>
            </Block>
            {fine.length > 0 && (
              <Block title="Holding up">
                <ul className="space-y-2.5 print:space-y-1">
                  {fine.map((f) => (
                    <li key={f.id}>
                      <Note tone="fine">{f.text}</Note>
                    </li>
                  ))}
                </ul>
              </Block>
            )}
            <Block title="The money">
              <dl>
                <Row label="Opening budget" note={Object.values(plan.opening).some((v) => v === null) ? "Some costs are still samples" : undefined}>
                  {inr(opening.required)}
                </Row>
                <Row label="Money available">{plan.have === null ? null : inr(plan.have)}</Row>
                <Row label="Highest safe rent">{money ? (money.safeRent > 0 ? inr(money.safeRent) : "None") : null}</Row>
                <Row label="Customers a day to cover costs">{money ? (money.normal.breakEven === null ? "Never" : num(money.normal.breakEven)) : null}</Row>
                <Row label="Profit in a normal month">{money ? inr(money.normal.profit) : null}</Row>
                <Row label={`Bad month: ${plan.drop}% fewer customers, ${plan.rise}% more rent`}>{money ? inr(money.bad.profit) : null}</Row>
                <Row label="Time to earn the set-up money back">{money ? (money.normal.payback === null ? "Never" : months(money.normal.payback)) : null}</Row>
              </dl>
            </Block>
          </div>

          <div className="space-y-9 print:space-y-5">
            <Block title="The location">
              <Dial score={score} className="mt-1 w-full max-w-64 print:max-w-[44mm]" />
              <ul className="mt-5 small">
                {score.factors.map((f) => (
                  <li key={f.id} className="flex justify-between gap-4 border-t border-line py-1.5">
                    {f.name}
                    <span className="tabular-nums">{f.value === null ? "Not known" : Math.round(f.value)}</span>
                  </li>
                ))}
              </ul>
            </Block>
            {result && (
              <Block title="Around it">
                <Scope
                  centre={plan}
                  radius={plan.radius}
                  places={result.places}
                  sweeping={false}
                  className="w-full max-w-64 [--scope-ground:var(--color-paper)] print:max-w-[44mm]"
                  label={`${count(result.counts.rivals, "competitor")} and ${result.places.length - result.counts.rivals} other places within ${metres(plan.radius)}`}
                />
                <ScopeKey rival={`Competitors, ${result.counts.rivals}`} className="mt-4 flex-col" />
              </Block>
            )}
          </div>
        </div>

        <Papers />

        <footer className="mt-10 border-t border-line pt-5 tiny text-muted print:mt-5">
          Places are those mapped on OpenStreetMap or Overture Maps, and the lists may be incomplete. This page is a planning aid. It does not promise success and is not financial or legal advice.
        </footer>
      </article>
      <p className="mt-6 no-print">
        <Link href="/home/" className="text-link">
          Compare it with your other spots
        </Link>
      </p>
    </div>
  );
}

const tick = (id: string) => updatePlan((p) => ({ confirmed: p.confirmed.includes(id) ? p.confirmed.filter((c) => c !== id) : [...p.confirmed, id] }));

/** Registrations to ask about. Ticked only after the office itself has confirmed them. */
function Papers() {
  const { plan } = useView();
  const rules = rulesFor(plan.business);
  return (
    <section id="papers" className="mt-10 scroll-mt-20 print:mt-5">
      <h2 className="heading-sm">Papers to ask about</h2>
      <p className="mt-2 max-w-[60ch] small text-muted">A place to start, not legal advice. Tick each one after the office itself has confirmed it for your address.</p>
      <ul className="mt-4">
        {rules.map((rule) => {
          const done = plan.confirmed.includes(rule.id);
          return (
            <li key={rule.id} className="break-inside-avoid border-t border-line py-4 print:py-2">
              <label className="flex cursor-pointer items-start gap-4 has-focus-visible:outline-2 has-focus-visible:outline-offset-4">
                <input type="checkbox" checked={done} onChange={() => tick(rule.id)} className="sr-only" />
                <span aria-hidden className={cn("mt-0.5 grid size-6 shrink-0 place-items-center border-[1.5px] border-ink transition-colors duration-300", done && "bg-ink text-ground")}>
                  {done && <Icon name="check" className="size-4" weight={2.5} />}
                </span>
                <span>
                  <span className="font-medium">{rule.rule}</span>
                  <span className="mt-1 block small text-muted">{rule.condition}</span>
                </span>
              </label>
              {rule.source && (
                <p className="mt-1.5 pl-10 small">
                  <a href={rule.source.url} target="_blank" rel="noreferrer" className="text-link">
                    {rule.source.label}
                  </a>
                  {rule.checked && <span className="text-muted">, read on {day.format(new Date(rule.checked))}</span>}
                </p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="break-inside-avoid">
      <h2 className="heading-sm">{title}</h2>
      <div className="mt-3.5">{children}</div>
    </section>
  );
}

function Row({ label, note, children }: { label: string; note?: string; children: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-6 border-t border-line py-2 print:py-1">
      <dt>
        {label}
        {note && <span className="block tiny text-muted">{note}</span>}
      </dt>
      <dd className="shrink-0 font-semibold tabular-nums">{children ?? <span className="inline-block min-w-24 border-b border-ink/50 pb-0.5 text-right tiny font-normal text-muted">not known yet</span>}</dd>
    </div>
  );
}

function Actions({ view }: { view: View }) {
  const [copied, setCopied] = useState<"no" | "yes" | "failed">("no");
  const again = useRef<ReturnType<typeof setTimeout>>(undefined);

  async function copy() {
    clearTimeout(again.current);
    try {
      await navigator.clipboard.writeText(sheetText(view));
      setCopied("yes");
    } catch {
      setCopied("failed");
    }
    again.current = setTimeout(setCopied, 3000, "no");
  }

  return (
    <div className="mt-6 flex flex-wrap gap-2.5 no-print">
      <Button size="sm" onClick={() => print()}>
        <Icon name="printer" className="size-4.5" />
        Print or save as PDF
      </Button>
      <Button size="sm" tone="outline" onClick={() => void copy()}>
        <Icon name={copied === "yes" ? "check" : "copy"} className="size-4.5" />
        <span role="status">{copied === "yes" ? "Copied" : copied === "failed" ? "Copying is blocked" : "Copy as text"}</span>
      </Button>
    </div>
  );
}
