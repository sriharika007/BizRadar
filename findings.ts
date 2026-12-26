import { rulesFor } from "../../data/legal.ts";
import type { StepId } from "../../data/steps.ts";
import { count, inr } from "../format.ts";
import type { Money, Opening } from "./money.ts";
import type { Score } from "./score.ts";
import type { Plan } from "./types.ts";

/** `unknown` is as important as a warning: it is what the person should find out next. */
export interface Flag {
  id: string;
  tone: "warn" | "unknown" | "fine";
  text: string;
  /** Where to act on it. */
  step: StepId;
}

interface Worked {
  plan: Plan;
  opening: Opening;
  money: Money | null;
  score: Score;
  /** Mapped competitors, or null before a search. */
  rivals: number | null;
}

/** Everything the check has found, worst first. Used by the decision sheet and by Scout. */
export function findings({ plan, opening, money, score, rivals }: Worked): Flag[] {
  const flags: Flag[] = [];
  const add = (id: string, step: StepId, tone: Flag["tone"], text: string) => flags.push({ id, step, tone, text });

  if (plan.example) add("example", "money", "warn", "The money figures are the example, not yours");

  if (money) {
    if (money.margin <= 0) add("margin", "money", "warn", "Each sale costs more than it brings in");
    else {
      const over = plan.rent! - money.safeRent;
      if (money.safeRent <= 0) add("rent", "money", "warn", "At these figures, no rent is safe in a bad month");
      else if (over > 0) add("rent", "money", "warn", `The rent is ${inr(over)} a month above the safe limit of ${inr(money.safeRent)}`);
      else add("rent", "money", "fine", `The rent is within the safe limit of ${inr(money.safeRent)} a month`);
    }
    if (money.bad.profit < 0) add("bad", "money", "warn", `A bad month loses ${inr(-money.bad.profit)}`);
    else add("bad", "money", "fine", `A bad month still leaves ${inr(money.bad.profit)}`);
  } else add("month", "money", "unknown", "The monthly plan is not complete, so rent and bad months are not tested");

  if (plan.have === null) add("have", "money", "unknown", "How much money you have is not entered");
  else if (plan.have < opening.required) add("have", "money", "warn", `You are ${inr(opening.required - plan.have)} short of the full opening budget`);
  else add("have", "money", "fine", `The opening budget is covered, with ${inr(plan.have - opening.required)} to spare`);

  if (score.value === null) add("score", "map", "unknown", `The location score is withheld: only ${score.coverage}% of the evidence is known`);
  else add("score", "map", score.value < 40 ? "warn" : "fine", `The location scores ${Math.round(score.value)} out of 100`);
  if (rivals === 0 && plan.counted.rivals === null) add("rivals", "map", "unknown", "No competitors are mapped, which is not proof of none. Count them on foot");

  const open = rulesFor(plan.business).filter((r) => !plan.confirmed.includes(r.id)).length;
  if (open) add("papers", "result", "unknown", `${count(open, "registration")} still to confirm with an office`);
  else add("papers", "result", "fine", "Every registration on the list is confirmed");

  const rank = { warn: 0, unknown: 1, fine: 2 };
  return flags.sort((a, b) => rank[a.tone] - rank[b.tone]);
}
