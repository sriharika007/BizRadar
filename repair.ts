import { areas, radii, type AreaId } from "../../data/areas.ts";
import { businesses, targets } from "../../data/business.ts";
import { LONGEST_SIGN, shopColours, shopSizes } from "../../data/shop.ts";
import { emptyPlan } from "./defaults.ts";
import type { Plan } from "./types.ts";

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);

/** Every figure that may be unknown is null in the empty plan, so null stands for "a number or nothing". */
function repair<T>(saved: unknown, base: T): T {
  if (base === null) return (typeof saved === "number" && Number.isFinite(saved) ? saved : null) as T;
  if (Array.isArray(base)) return (Array.isArray(saved) ? saved.filter((x) => typeof x === "string") : base) as T;
  if (isObject(base)) {
    const from = isObject(saved) ? saved : {};
    return Object.fromEntries(Object.entries(base).map(([k, v]) => [k, repair(from[k], v)])) as T;
  }
  return typeof saved === typeof base ? (saved as T) : base;
}

/** Keeps the saved values that still make sense, so an old or damaged save can never break the page. */
export function repairPlan(saved: unknown): Plan {
  if (!isObject(saved)) return emptyPlan;
  const next = repair(saved, emptyPlan);
  if (!Object.hasOwn(businesses, next.business)) next.business = emptyPlan.business;
  if (saved.target === null || !Object.hasOwn(targets, next.target!)) next.target = null;
  const { shop } = next;
  if (!Object.hasOwn(shopSizes, shop.size)) shop.size = emptyPlan.shop.size;
  if (!Object.hasOwn(shopColours, shop.colour)) shop.colour = emptyPlan.shop.colour;
  shop.sign = shop.sign.slice(0, LONGEST_SIGN);
  if (!radii.includes(next.radius)) next.radius = emptyPlan.radius;
  next.area = typeof saved.area === "string" && Object.hasOwn(areas, saved.area) ? (saved.area as AreaId) : saved.area === null ? null : emptyPlan.area;
  if (next.area) Object.assign(next, { lat: areas[next.area].lat, lon: areas[next.area].lon });
  return next;
}
