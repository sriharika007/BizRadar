import { emptyPlan } from "../plan/defaults";
import { scoreLocation, type Score } from "../plan/score";
import type { Plan } from "../plan/types";
import { around, REACH, type Found } from "../places";
import type { Building, Town } from "./town";

export interface Best {
  x: number;
  z: number;
  score: Score;
  rivals: number;
}

const STEP = 40;
/** How far from the shop to look. */
export const SEARCH = 1500;

/** Tries every free house along the main roads near a spot and returns the one that scores highest. */
export function bestSpot(town: Town, found: Found, plan: Plan, required: number, from: { x: number; z: number }, taken: Set<Building>): Best | null {
  let best: (Best & { rank: number }) | null = null;
  const tried = new Set<Building>();
  const bare = { ...plan, counted: emptyPlan.counted };
  for (const { kind, line } of town.roads) {
    if (kind > 3) continue;
    for (let i = 2; i < line.length; i += 2) {
      const [ax, az] = [line[i - 2]!, line[i - 1]!];
      const [dx, dz] = [line[i]! - ax, line[i + 1]! - az];
      const long = Math.hypot(dx, dz);
      for (let d = STEP / 2; d < Math.max(long, STEP); d += STEP) {
        const t = Math.min(1, d / (long || 1));
        const [x, z] = [ax + dx * t, az + dz * t];
        const away = Math.hypot(x - from.x, z - from.z);
        if (away > SEARCH || Math.hypot(x, z) + plan.radius > REACH) continue;
        const house = town.nearestBuilding(x, z, 16);
        if (!house || taken.has(house) || tried.has(house)) continue;
        tried.add(house);
        const { evidence } = around(found, x, z, plan.radius);
        const score = scoreLocation(bare, evidence, required);
        if (score.value === null) continue;
        // Many spots share the top score. Of those, take one with no competitor next door, not too far off.
        const beside = around(found, x, z, 150).counts.rivals;
        const rank = score.value - beside * 2 - away / 500;
        if (!best || rank > best.rank) best = { x, z, score, rivals: evidence.rivals ?? 0, rank };
      }
    }
  }
  return best;
}
