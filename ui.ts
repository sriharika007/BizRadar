"use client";

import { useSyncExternalStore } from "react";
import type { Category } from "../places";

/** What the list beside the map and the map itself both need to know. */
export interface MapUi {
  /** The key of the place that is picked out. */
  selected: string | null;
  hidden: Category[];
  /** A spot that was tapped but not searched yet. */
  candidate: { lat: number; lon: number; label?: string } | null;
}

const start: MapUi = { selected: null, hidden: [], candidate: null };
let state = start;
const listeners = new Set<() => void>();

export const getMapUi = () => state;
export function setMapUi(change: Partial<MapUi>) {
  state = { ...state, ...change };
  listeners.forEach((notify) => notify());
}
export const toggleCategory = (id: Category) =>
  setMapUi({ hidden: state.hidden.includes(id) ? state.hidden.filter((c) => c !== id) : [...state.hidden, id], selected: null });

export const useMapUi = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    getMapUi,
    () => start,
  );
