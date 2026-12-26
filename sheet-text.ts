import { getBusiness } from "../../data/business.ts";
import { inr, num } from "../format.ts";
import type { Flag } from "./findings.ts";
import type { Money, Opening } from "./money.ts";
import type { Score } from "./score.ts";
import type { Plan } from "./types.ts";

interface Worked {
  plan: Plan;
  opening: Opening;
  money: Money | null;
  score: Score;
  flags: Flag[];
}

/** The decision sheet as plain text, for a message to family or a partner. */
export function sheetText({ plan, opening, money, score, flags }: Worked) {
  const blank = "not known yet";
  const open = flags.filter((f) => f.tone !== "fine");
  return [
    `${getBusiness(plan.business).name}, ${plan.lat.toFixed(5)}, ${plan.lon.toFixed(5)}`,
    "",
    `Location score: ${score.value === null ? `withheld, ${score.coverage}% of the evidence known` : `${Math.round(score.value)} out of 100`}`,
    `Opening budget: ${inr(opening.required)}`,
    `Money available: ${plan.have === null ? blank : inr(plan.have)}`,
    `Highest safe rent: ${money ? (money.safeRent > 0 ? `${inr(money.safeRent)} a month` : "none") : blank}`,
    `Customers a day to cover costs: ${money ? (money.normal.breakEven === null ? "never" : num(money.normal.breakEven)) : blank}`,
    `Normal month: ${money ? inr(money.normal.profit) : blank}`,
    `Bad month (${plan.drop}% fewer customers, ${plan.rise}% more rent): ${money ? inr(money.bad.profit) : blank}`,
    ...(open.length ? ["", "Settle these first:", ...open.map((f) => `- ${f.text}`)] : []),
    "",
    "Places are those mapped on OpenStreetMap or Overture Maps, and the lists may be incomplete. A planning aid, not financial or legal advice.",
  ].join("\n");
}
