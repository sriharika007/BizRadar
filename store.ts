"use client";

import { useSyncExternalStore } from "react";
import { areas, type AreaId } from "@/data/areas";
import { example } from "@/data/opening";
import { emptyPlan } from "./defaults";
import type { Plan } from "./types";

/** The plan on the screen. lib/spots.ts saves it to the account. */
let plan = emptyPlan;
const listeners = new Set<() => void>();

export const getPlan = () => plan;

/** Shows another plan in place of this one. */
export function putPlan(next: Plan) {
  plan = next;
  listeners.forEach((notify) => notify());
}
export const updatePlan = (change: Partial<Plan> | ((plan: Plan) => Partial<Plan>)) => putPlan({ ...plan, ...(typeof change === "function" ? change(plan) : change) });

/** Clears the figures and leaves the shop where it is. */
export const clearFigures = () => updatePlan(({ business, target, area, lat, lon, radius, shop }) => ({ ...emptyPlan, business, target, area, lat, lon, radius, shop }));

/** Moves the shop. What was counted on foot belongs to the old spot, so it does not come along. */
export const moveShop = (to: AreaId | { lat: number; lon: number }) =>
  updatePlan({
    ...(typeof to === "string" ? { area: to, lat: areas[to].lat, lon: areas[to].lon } : { area: null, lat: to.lat, lon: to.lon }),
    counted: emptyPlan.counted,
    // At a new spot it opens in the house that stands there, until someone places it by hand.
    shop: { ...plan.shop, turn: null },
  });

/** Fills the money figures with the labelled example, and leaves the place alone. */
export const fillExample = () => updatePlan({ ...example, opening: emptyPlan.opening, example: true });

export function onPlan(notify: () => void) {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

export const usePlan = () => useSyncExternalStore(onPlan, getPlan, () => emptyPlan);
