/** The parts of a check, in the order they build on each other. */
export const steps = [
  { id: "map", name: "Map", icon: "map" },
  { id: "money", name: "Money", icon: "wallet" },
  { id: "result", name: "Result", icon: "clipboard" },
] as const;

export type StepId = (typeof steps)[number]["id"];
export const stepIds = steps.map((s) => s.id) as StepId[];
export const stepOf = (asked: string | null): StepId => stepIds.find((id) => id === asked) ?? "map";
