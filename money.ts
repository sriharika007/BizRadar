import { openingIds, openingItems, sampleFixed, sampleRent, type OpeningId } from "../../data/opening.ts";
import { DROP } from "./defaults.ts";
import type { Known, Plan } from "./types.ts";

export const CONTINGENCY = 0.1;
export const RESERVE_MONTHS = 3;
/** Safe rent must also pay the set-up money back within this many months. */
export const PAYBACK_MONTHS = 12;

export interface Opening {
  amounts: Record<OpeningId, number>;
  base: number;
  contingency: number;
  reserve: number;
  /** Everything, including the reserve. */
  required: number;
}

export function openingBudget(plan: Plan): Opening {
  const amounts = Object.fromEntries(openingIds.map((id) => [id, plan.opening[id] ?? openingItems[id].sample])) as Record<OpeningId, number>;
  const base = openingIds.reduce((sum, id) => sum + amounts[id], 0);
  const contingency = Math.round(base * CONTINGENCY);
  const reserve = RESERVE_MONTHS * ((plan.rent ?? sampleRent) + (plan.fixed ?? sampleFixed));
  return { amounts, base, contingency, reserve, required: base + contingency + reserve };
}

export interface Month {
  customers: number;
  revenue: number;
  variable: number;
  rent: number;
  fixed: number;
  profit: number;
  /** Customers a day needed to cover costs. null if each sale loses money. */
  breakEven: Known;
  /** Months to earn back the set-up money. null if there is no profit. */
  payback: Known;
}

export interface Money {
  /** Left from each sale after its own cost. */
  margin: number;
  /** Set-up money without the reserve, which is not spent. */
  investment: number;
  normal: Month;
  bad: Month;
  /** Highest rent that still works in the standard bad month. May be zero or less. */
  safeRent: number;
  /** Per cent of customers that can be lost, at today's rent, before the month loses money. */
  cushion: number;
}

export type MoneyProblem = "incomplete" | "invalid";
export const monthlyFields = ["customers", "price", "variable", "days", "rent", "fixed"] as const;

export function checkMonthly(plan: Plan): MoneyProblem | null {
  if (monthlyFields.some((id) => plan[id] === null)) return "incomplete";
  const { customers, price, variable, days, rent, fixed } = plan as Record<(typeof monthlyFields)[number], number>;
  const fine = customers >= 0 && price > 0 && variable >= 0 && days >= 1 && days <= 31 && rent >= 0 && fixed >= 0;
  return fine ? null : "invalid";
}

/** null until every monthly figure is there and makes sense. */
export function planMoney(plan: Plan, drop = plan.drop, rise = plan.rise): Money | null {
  if (checkMonthly(plan)) return null;
  const price = plan.price!;
  const days = plan.days!;
  const unit = plan.variable!;
  const fixed = plan.fixed!;
  const margin = price - unit;
  const opening = openingBudget(plan);
  const investment = opening.required - opening.reserve;

  const month = (customers: number, rent: number): Month => {
    const profit = margin * customers * days - rent - fixed;
    return {
      customers,
      revenue: price * customers * days,
      variable: unit * customers * days,
      rent,
      fixed,
      profit,
      breakEven: margin > 0 ? Math.ceil((rent + fixed) / (margin * days)) : null,
      payback: profit > 0 ? investment / profit : null,
    };
  };

  const normal = month(plan.customers!, plan.rent!);
  const earned = margin * plan.customers! * days;
  return {
    margin,
    investment,
    normal,
    bad: month(plan.customers! * (1 - drop / 100), plan.rent! * (1 + rise / 100)),
    safeRent: Math.floor(margin * plan.customers! * (1 - DROP / 100) * days - fixed - investment / PAYBACK_MONTHS),
    cushion: earned > 0 ? Math.max(0, Math.min(100, 100 * (1 - (normal.rent + fixed) / earned))) : 0,
  };
}

/** Money in hand at the end of each month, from opening day to month 12. */
export const cashLine = (investment: number, profit: number) => Array.from({ length: 13 }, (_, m) => -investment + m * profit);
