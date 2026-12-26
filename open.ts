"use client";

import { useSyncExternalStore } from "react";

/** Whether Scout's drawer is open. Any part of the page may open it. */
let open = false;
const listeners = new Set<() => void>();

function set(next: boolean) {
  open = next;
  listeners.forEach((notify) => notify());
}
export const openScout = () => set(true);
export const closeScout = () => set(false);
export const useScoutOpen = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => open,
    () => false,
  );
