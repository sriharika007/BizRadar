/** What the page and its 3D scene tell each other. Plain values, because the scene reads them every frame. */
export const cue = {
  /** 0 to 1 through the hero. */
  hero: 0,
  /** Where the pointer is over the page, from -1 to 1. */
  pointer: { x: 0, y: 0 },
};

let ready = false;
let progress = 0;
const listeners = new Set<() => void>();
const announce = () => listeners.forEach((notify) => notify());

export const onScene = (notify: () => void) => {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
};
export const sceneReady = () => ready;
export function setSceneReady(value: boolean) {
  ready = value;
  if (value) progress = 1;
  announce();
}
export const sceneProgress = () => progress;
export function reportProgress(value: number) {
  progress = Math.max(progress, value);
}
