"use client";

import { useSyncExternalStore } from "react";
import { areas, type AreaId } from "@/data/areas";
import { getBusiness, type BusinessId } from "@/data/business";
import { sessionEnded } from "./account";
import { api, ApiError } from "./api";
import { around, getSearch, searchKey } from "./places";
import { Ground } from "./map/ground";
import { emptyPlan } from "./plan/defaults";
import { repairPlan } from "./plan/repair";
import { getPlan, onPlan, putPlan } from "./plan/store";
import type { Evidence, Plan } from "./plan/types";

/** One place the person is thinking about, with its own plan. */
export interface Spot {
  id: string;
  name: string;
  plan: Plan;
  /** What the maps showed when the spot was last open. */
  evidence: Evidence | null;
  changed: number;
}
interface Spots {
  status: "asking" | "ready" | "failed";
  list: Spot[];
  /** The one that is open. */
  open: string | null;
  saving: "saved" | "saving" | "failed";
}

const OPEN = "bizradar.open";
const start: Spots = { status: "asking", list: [], open: null, saving: "saved" };
let state = start;
const listeners = new Set<() => void>();
const set = (change: Partial<Spots>) => {
  state = { ...state, ...change };
  listeners.forEach((notify) => notify());
};
export const useSpots = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    () => state,
    () => start,
  );

type Raw = Omit<Spot, "plan"> & { plan: unknown };
const read = (raw: Raw): Spot => ({ ...raw, plan: repairPlan(raw.plan) });
const swap = (spot: Spot) => state.list.map((s) => (s.id === spot.id ? spot : s));

export const spotName = ({ name, plan }: Pick<Spot, "name" | "plan">) => name || `${getBusiness(plan.business).name}, ${plan.area ? areas[plan.area].name : "own pin"}`;

const failed = (error: unknown) => {
  if (error instanceof ApiError && error.status === 401) sessionEnded();
  return error instanceof Error ? error.message : "Something went wrong. Try again.";
};

export async function loadSpots() {
  try {
    const { spots } = await api<{ spots: Raw[] }>("spots");
    set({ status: "ready", list: spots.map(read) });
  } catch (error) {
    failed(error);
    set({ status: "failed" });
  }
}

/** Forgets everything on this device. Called when someone logs out. */
export function forgetSpots() {
  clearTimeout(timer);
  dirty = false;
  set(start);
  putPlan(emptyPlan);
  try {
    sessionStorage.removeItem(OPEN);
  } catch {
    // Nothing was kept.
  }
}

export async function addSpot(plan: Plan, name = "") {
  await saveNow();
  try {
    const spot = read(await api<Raw>("spots", "POST", { name, plan }));
    set({ list: [spot, ...state.list] });
    openSpot(spot.id);
    return spot;
  } catch (error) {
    throw new Error(failed(error));
  }
}
export const startSpot = (business: BusinessId, area: AreaId) => addSpot({ ...emptyPlan, business, area, lat: areas[area].lat, lon: areas[area].lon });
export const copySpot = (spot: Spot) => addSpot(spot.plan, `${spotName(spot)}, copy`.slice(0, 80));

export async function dropSpot(id: string) {
  if (state.open === id) dirty = false;
  try {
    await api(`spots/${id}`, "DELETE");
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 404)) throw new Error(failed(error));
  }
  set({ list: state.list.filter((s) => s.id !== id), open: state.open === id ? null : state.open });
}

/** Makes a spot the one that Map, Money and Result show. */
export function openSpot(id: string) {
  const spot = state.list.find((s) => s.id === id);
  if (!spot || state.open === id) return;
  void saveNow();
  set({ open: id });
  quiet = true;
  putPlan(spot.plan);
  quiet = false;
  try {
    sessionStorage.setItem(OPEN, id);
  } catch {
    // Without it, a reload opens the newest spot instead.
  }
}
/** After a reload: the spot that was open, or else the newest. */
export function reopenSpot() {
  if (state.open) return true;
  let last: string | null = null;
  try {
    last = sessionStorage.getItem(OPEN);
  } catch {
    // Private windows may refuse.
  }
  const spot = state.list.find((s) => s.id === last) ?? state.list[0];
  if (spot) openSpot(spot.id);
  return Boolean(spot);
}

/* Changes save themselves, a moment after the last one. */
let timer: ReturnType<typeof setTimeout> | undefined;
let dirty = false;
let quiet = false;

/** What the maps show for the plan right now, or null while they are still being asked. */
function evidenceNow(plan: Plan): Evidence | null {
  const search = getSearch();
  if (search.status !== "ready" || search.key !== searchKey(plan) || !search.found) return null;
  const ground = new Ground(search.found.base);
  return around(search.found, ground.x(plan.lon), ground.z(plan.lat), plan.radius).evidence;
}

export async function saveNow(leaving = false) {
  clearTimeout(timer);
  const spot = state.list.find((s) => s.id === state.open);
  if (!dirty || !spot) return;
  dirty = false;
  const { id, name, plan, evidence } = spot;
  try {
    await api(`spots/${id}`, "PUT", { name, plan, evidence }, leaving);
    if (!dirty) set({ saving: "saved" });
  } catch (error) {
    failed(error);
    dirty = true;
    set({ saving: "failed" });
  }
}

function change(next: Partial<Spot>) {
  const spot = state.list.find((s) => s.id === state.open);
  if (!spot) return;
  dirty = true;
  set({ saving: "saving", list: swap({ ...spot, ...next, changed: Date.now() / 1000 }) });
  clearTimeout(timer);
  timer = setTimeout(() => void saveNow(), 900);
}
export const renameSpot = (name: string) => change({ name: name.trim().slice(0, 80) });

/** Keeps the open spot in step with the plan on the screen. Returns a function that stops it. */
export function keepSaved() {
  const off = onPlan(() => {
    if (quiet) return;
    const plan = getPlan();
    const spot = state.list.find((s) => s.id === state.open);
    if (!spot || spot.plan === plan) return;
    // Counts belong to the place, the trade and the distance they were made for.
    const same = (["lat", "lon", "business", "radius"] as const).every((k) => spot.plan[k] === plan[k]);
    change({ plan, evidence: evidenceNow(plan) ?? (same ? spot.evidence : null) });
  });
  const leave = () => document.visibilityState === "hidden" && void saveNow(true);
  document.addEventListener("visibilitychange", leave);
  return () => {
    off();
    document.removeEventListener("visibilitychange", leave);
    void saveNow();
  };
}
/** The map has answered: remember what it showed. */
export function keepEvidence() {
  const spot = state.list.find((s) => s.id === state.open);
  const evidence = spot && evidenceNow(spot.plan);
  if (!spot || !evidence || JSON.stringify(evidence) === JSON.stringify(spot.evidence)) return;
  change({ evidence });
}
