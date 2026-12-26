"use client";

import { useSyncExternalStore } from "react";

/** The place Scout should go to once the town is open. Set by the map, the lists and Scout's answers. */
let errand: string | null = null;
const listeners = new Set<() => void>();
const set = (next: string | null) => {
  errand = next;
  listeners.forEach((notify) => notify());
};

export const WALK = "/check/?walk=1";

export const sendScoutTo = (key: string) => set(key);
export const clearErrand = () => set(null);
export const useErrand = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => errand,
    () => null,
  );

/** Opens the walkable town. The address changes with it, so the back button closes it. */
export function openWorld(key?: string) {
  if (key) set(key);
  if (new URLSearchParams(location.search).get("walk") !== "1") history.pushState(null, "", WALK);
}
