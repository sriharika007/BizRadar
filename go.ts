import type { StepId } from "@/data/steps";

/** Opens a step. The address changes with it, so the back button and links work. */
export function goToStep(id: StepId) {
  history.pushState(null, "", id === "map" ? "/check/" : `/check/?step=${id}`);
}
