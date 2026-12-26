"use client";

import { around, searchKey, useSearch, type SearchState } from "./places";
import { Ground } from "./map/ground";
import { findings } from "./plan/findings";
import { openingBudget, planMoney } from "./plan/money";
import { scoreLocation } from "./plan/score";
import { usePlan } from "./plan/store";
import type { Plan } from "./plan/types";

function work(plan: Plan, search: SearchState) {
  // A result for another place or trade must never feed the score.
  const found = search.status === "ready" && search.key === searchKey(plan) ? search.found : null;
  const ground = found && new Ground(found.base);
  const result = found && ground && around(found, ground.x(plan.lon), ground.z(plan.lat), plan.radius);
  const opening = openingBudget(plan);
  const money = planMoney(plan);
  const score = scoreLocation(plan, result?.evidence ?? null, opening.required);
  return {
    plan,
    search,
    /** Every place in the town, and those within the search distance. */
    found,
    result,
    opening,
    /** Money left after opening. null until the budget is entered. */
    spare: plan.have === null ? null : plan.have - opening.required,
    money,
    score,
    flags: findings({ plan, opening, money, score, rivals: result?.counts.rivals ?? null }),
  };
}

export type View = ReturnType<typeof work>;

let last: View | undefined;
function workOnce(plan: Plan, search: SearchState) {
  if (last?.plan !== plan || last.search !== search) last = work(plan, search);
  return last;
}

/** Everything worked out from the plan and the map, shared by every part of the page. */
export function useView(): View {
  return workOnce(usePlan(), useSearch());
}
