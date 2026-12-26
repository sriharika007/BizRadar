import { customerMatch } from "../../data/business.ts";
import type { Evidence, EvidenceKey, Known, Plan } from "./types.ts";

export type FactorId = "demand" | "competition" | "access" | "budget" | "match";
export type Source = "mapped" | "counted" | "entered" | "assumed" | "missing";

export const weights: Record<FactorId, number> = { demand: 30, competition: 25, access: 20, budget: 15, match: 10 };
/** Below this share of the evidence, no score is shown. */
export const MIN_COVERAGE = 70;

/** Demand points: what each kind of place adds, and how many make a full score. */
export const demandPoints = { colleges: 3, hostels: 2, offices: 1, full: 15 };
/** A stop this close is a full score, falling to nothing at the far end. In metres. */
export const access = { near: 200, far: 1000 };

export interface Factor {
  id: FactorId;
  name: string;
  weight: number;
  /** 0 to 100, or null when there is not enough to go on. */
  value: Known;
  source: Source;
  /** What the value rests on, or what is missing. */
  because: string;
}

export interface Score {
  /** null while the score is withheld. */
  value: Known;
  /** Per cent of the evidence that is known. */
  coverage: number;
  factors: Factor[];
}

const clamp = (n: number) => Math.max(0, Math.min(100, n));
const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** What was counted on foot wins over the map. */
export function mergeEvidence(mapped: Evidence | null, counted: Evidence) {
  const pick = (key: EvidenceKey) => counted[key] ?? mapped?.[key] ?? null;
  return {
    evidence: { rivals: pick("rivals"), colleges: pick("colleges"), hostels: pick("hostels"), offices: pick("offices"), transit: pick("transit") } satisfies Evidence,
    sourceOf: (...keys: EvidenceKey[]): Source => (keys.some((k) => counted[k] !== null) ? "counted" : "mapped"),
  };
}

export function demandIndex({ colleges, hostels, offices }: Evidence): Known {
  if (colleges === null || hostels === null || offices === null) return null;
  return demandPoints.colleges * colleges + demandPoints.hostels * hostels + demandPoints.offices * offices;
}

export function scoreLocation(plan: Plan, mapped: Evidence | null, required: number): Score {
  const { evidence: e, sourceOf } = mergeEvidence(mapped, plan.counted);
  const points = demandIndex(e);
  const places = `${plural(e.colleges ?? 0, "college")}, ${plural(e.hostels ?? 0, "hostel")}, ${plural(e.offices ?? 0, "office")}`;

  const demand = points === null ? null : clamp((100 * points) / demandPoints.full);
  // No mapped rivals is not proof of no rivals, so it cannot earn points.
  const competition = points === null || !e.rivals ? null : clamp((100 * points) / (points + 2 * e.rivals));
  const reach = e.transit === null ? null : clamp((100 * (access.far - e.transit)) / (access.far - access.near));
  const budget = plan.have !== null && plan.have > 0 && required > 0 ? clamp((100 * plan.have) / required) : null;
  const match = plan.target ? (customerMatch[plan.business]?.[plan.target] ?? null) : null;

  const factor = (id: FactorId, name: string, value: Known, source: Source, known: string, missing: string): Factor => ({
    id,
    name,
    weight: weights[id],
    value,
    source: value === null ? "missing" : source,
    because: value === null ? missing : known,
  });

  const factors: Factor[] = [
    factor("demand", "Demand", demand, sourceOf("colleges", "hostels", "offices"), places, "Needs a count of colleges, hostels and offices"),
    factor(
      "competition",
      "Competition",
      competition,
      sourceOf("rivals", "colleges", "hostels", "offices"),
      `${plural(e.rivals ?? 0, "competitor")} against that demand`,
      e.rivals === 0 ? "None mapped, which is not proof of none. Count them on foot" : "Needs a count of competitors and demand",
    ),
    factor("access", "Getting there", reach, sourceOf("transit"), `Nearest stop ${e.transit} m away`, "No mapped stop. Measure the walk to the nearest one"),
    factor("budget", "Budget", budget, "entered", "Your money against the opening cost", "Needs how much money you have"),
    factor(
      "match",
      "Customer match",
      match,
      "assumed",
      "Our assumption for this trade",
      !customerMatch[plan.business] ? "No assumption for this trade yet, so it is left out" : "Needs your main customers",
    ),
  ];

  const known = factors.filter((f): f is Factor & { value: number } => f.value !== null);
  const coverage = known.reduce((sum, f) => sum + f.weight, 0);
  const value = coverage < MIN_COVERAGE ? null : known.reduce((sum, f) => sum + f.value * f.weight, 0) / coverage;
  return { value, coverage, factors };
}
