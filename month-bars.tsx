"use client";

import { inr } from "@/lib/format";
import type { Month } from "@/lib/plan/money";
import { cn } from "@/lib/utils";

const parts = [
  { id: "variable", label: "Goods sold", fill: "#0b3b40" },
  { id: "rent", label: "Rent", fill: "#4c7f82" },
  { id: "fixed", label: "Staff, power and other fixed costs", fill: "#a3c0bc" },
] as const;

interface Row {
  label: string;
  month: Month;
}

/**
 * Where a month's sales go, for two months on one scale. If the costs run past
 * the sales, the bar shows how far.
 */
export function MonthBars({ rows, dark }: { rows: [Row, Row]; dark?: boolean }) {
  const cost = (m: Month) => m.variable + m.rent + m.fixed;
  const widest = Math.max(1, ...rows.map(({ month }) => Math.max(month.revenue, cost(month))));
  const share = (n: number) => `${((100 * n) / widest).toFixed(2)}%`;

  return (
    <figure>
      <div className="space-y-6" aria-hidden>
        {rows.map(({ label, month }) => {
          const short = month.profit < 0;
          return (
            <div key={label}>
              <div className="flex items-baseline justify-between gap-4 pb-2">
                <span className="font-medium">{label}</span>
                <span className="small">
                  {short ? "Short by " : "Left over "}
                  <strong className="font-semibold">{inr(Math.abs(month.profit))}</strong>
                </span>
              </div>
              <div className="relative h-6">
                <div className="flex h-full gap-0.5">
                  {parts.map((part) => (
                    <div
                      key={part.id}
                      title={`${part.label}: ${inr(month[part.id])}`}
                      className={cn("h-full transition-[width] duration-500 ease-soft", part.id === "fixed" && short && "rounded-r-[4px]", dark && "outline outline-ground/25")}
                      style={{ width: share(month[part.id]), background: part.fill }}
                    />
                  ))}
                  {!short && (
                    <div
                      title={`Left over: ${inr(month.profit)}`}
                      className="h-full rounded-r-[4px] bg-marigold transition-[width] duration-500 ease-soft"
                      style={{ width: share(month.profit) }}
                    />
                  )}
                </div>
                {short && (
                  <div className="absolute -inset-y-2 border-l-2 border-dashed border-alert transition-[left] duration-500 ease-soft" style={{ left: share(month.revenue) }}>
                    <span className={cn("absolute top-full pt-0.5 tiny whitespace-nowrap", month.revenue / widest > 0.5 ? "right-1.5" : "left-1.5")}>
                      Sales stop here, {inr(month.revenue)}
                    </span>
                  </div>
                )}
              </div>
              {short && <div className="h-5" />}
            </div>
          );
        })}
      </div>

      <table className="mt-7 w-full small">
        <caption className="sr-only">Where the money goes in each month</caption>
        <thead>
          <tr className="text-left">
            <th scope="col" className="sr-only">
              Part
            </th>
            {rows.map(({ label }) => (
              <th key={label} scope="col" className="pb-1.5 pl-3 text-right font-medium">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="tabular-nums">
          <Line label="Sales" values={rows.map((r) => r.month.revenue)} dark={dark} />
          {parts.map((part) => (
            <Line key={part.id} label={part.label} fill={part.fill} values={rows.map((r) => r.month[part.id])} dark={dark} />
          ))}
          <Line label="Left over" fill="var(--color-marigold)" values={rows.map((r) => r.month.profit)} strong dark={dark} />
        </tbody>
      </table>
    </figure>
  );
}

function Line({ label, fill, values, strong, dark }: { label: string; fill?: string; values: number[]; strong?: boolean; dark?: boolean }) {
  return (
    <tr className={cn("border-t", dark ? "border-line-dark" : "border-line", strong && "font-semibold")}>
      <th scope="row" className={cn("py-2 pr-2 text-left leading-tight", strong ? "font-semibold" : "font-normal")}>
        <span className="flex items-center gap-2.5">
          <span aria-hidden className={cn("size-3 shrink-0", fill && dark && "outline outline-ground/30")} style={{ background: fill ?? "transparent" }} />
          {label}
        </span>
      </th>
      {values.map((value, i) => (
        <td key={i} className="py-2 pl-3 text-right whitespace-nowrap">
          {inr(value)}
        </td>
      ))}
    </tr>
  );
}
