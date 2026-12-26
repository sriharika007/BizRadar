"use client";

import { useSyncExternalStore } from "react";
import { areaIds, areas } from "@/data/areas";
import type { BusinessId } from "@/data/business";
import type { IconName } from "@/data/icons";
import type { Point } from "./geo";
import { Ground } from "./map/ground";
import type { Evidence, Plan } from "./plan/types";

export type Category = "rivals" | "colleges" | "schools" | "hostels" | "offices" | "transport" | "shops";
export type Role = "rival" | "demand" | "other";

/** `role` decides the colour, the icon tells places with one role apart. */
export const categories: Record<Category, { one: string; many: string; role: Role; icon: IconName }> = {
  rivals: { one: "Competitor", many: "Competitors", role: "rival", icon: "store" },
  colleges: { one: "College", many: "Colleges", role: "demand", icon: "college" },
  hostels: { one: "Hostel", many: "Hostels", role: "demand", icon: "bed" },
  offices: { one: "Office", many: "Offices", role: "demand", icon: "office" },
  transport: { one: "Stop or station", many: "Stops and stations", role: "demand", icon: "bus" },
  schools: { one: "School", many: "Schools", role: "other", icon: "school" },
  shops: { one: "Other shop or service", many: "Other shops and services", role: "other", icon: "basket" },
};
export const categoryIds = Object.keys(categories) as Category[];

export interface Place {
  /** Unique across categories. */
  key: string;
  category: Category;
  name: string;
  /** What the map data calls it, such as "fast food". May be empty. */
  kind: string;
  lat: number;
  lon: number;
  /** Metres east and south of the middle of the town. */
  x: number;
  z: number;
  /** Metres from the shop. */
  distance: number;
  /** False when the map knows the place but not what it is called. */
  named: boolean;
  address: string;
  source: "OpenStreetMap" | "Overture Maps";
  /** False when the listing may be out of date. */
  sure: boolean;
}

/** Every known place in a town, seen from no shop in particular. */
export interface Found {
  base: Point;
  places: Place[];
  retrievedAt: string;
  /** Seconds since the answer was saved. null when it is fresh. */
  cachedFor: number | null;
  warning: string | null;
}

/** What is around one spot. */
export interface Search {
  places: Place[];
  counts: Record<Category, number>;
  evidence: Evidence;
}

interface RawPlace {
  id: number | string;
  type: string;
  name: string;
  kind: string;
  lat: number;
  lon: number;
  address: string;
  sure?: boolean;
}
interface Reply {
  source: "live" | "cached" | "unavailable";
  competitors: RawPlace[];
  shops: RawPlace[];
  demand_indicators: Record<"colleges" | "schools" | "hostels" | "offices" | "transport", RawPlace[]>;
  retrieved_at: string;
  cache_age_seconds?: number;
  warning?: string;
  error?: string;
}

/** A town is searched once, this far out. Any spot near its middle is then answered without asking again. */
export const REACH = 3700;
/** Far enough to find the nearest stop from anywhere the town covers. */
const STOP_REACH = 2000;

/** The middle of the town a spot belongs to. The server cuts the world into the same squares of about a kilometre. */
export const baseOf = ({ lat, lon }: Point): Point => ({ lat: Math.round(lat * 100) / 100, lon: Math.round(lon * 100) / 100 });

const TIMEOUT = 50_000;

/** Many small shops are on the map without a name. Say what they are instead. */
const unnamed = (kind: string) => `${kind.charAt(0).toUpperCase()}${kind.slice(1).replaceAll("_", " ")}, name not mapped`;

function tidy(reply: Reply, base: Point): Found {
  const groups: Record<Category, RawPlace[]> = { rivals: reply.competitors, ...reply.demand_indicators, shops: reply.shops };
  const ground = new Ground(base);
  // A competitor is also a shop. Show it once, as a competitor.
  const seen = new Set<string>();
  const places = categoryIds.flatMap((category) =>
    groups[category].flatMap((p): Place[] => {
      const id = `${p.type}/${p.id}`;
      if (seen.has(id)) return [];
      seen.add(id);
      const kind = p.kind === "yes" ? "" : p.kind.replaceAll("_", " ");
      return [
        {
          key: `${category}/${id}`,
          category,
          name: p.name || unnamed(kind || categories[category].one),
          kind,
          lat: p.lat,
          lon: p.lon,
          x: ground.x(p.lon),
          z: ground.z(p.lat),
          distance: 0,
          named: Boolean(p.name),
          address: p.address,
          source: p.type === "overture" ? "Overture Maps" : "OpenStreetMap",
          sure: p.sure ?? true,
        },
      ];
    }),
  );
  return { base, places, retrievedAt: reply.retrieved_at, cachedFor: reply.source === "cached" ? (reply.cache_age_seconds ?? 0) : null, warning: reply.warning ?? null };
}

/** Counts what lies within a distance of a spot. Fast enough to run while Scout walks. */
export function around(found: Found, x: number, z: number, radius: number): Search {
  const counts = Object.fromEntries(categoryIds.map((c) => [c, 0])) as Record<Category, number>;
  const places: Place[] = [];
  let transit: number | null = null;
  for (const p of found.places) {
    const distance = Math.round(Math.hypot(p.x - x, p.z - z));
    if (p.category === "transport" && distance <= STOP_REACH && (transit === null || distance < transit)) transit = distance;
    if (distance > radius) continue;
    counts[p.category]++;
    places.push({ ...p, distance });
  }
  places.sort((a, b) => a.distance - b.distance);
  return { places, counts, evidence: { rivals: counts.rivals, colleges: counts.colleges, hostels: counts.hostels, offices: counts.offices, transit } };
}

/** Asks our server, which asks the maps or its saved copy. Throws a sentence that can be shown. */
export async function findPlaces(base: Point, business: BusinessId, { refresh = false, signal }: { refresh?: boolean; signal?: AbortSignal } = {}): Promise<Found> {
  const query = new URLSearchParams({ area: areaIds[0]!, lat: base.lat.toFixed(5), lon: base.lon.toFixed(5), business_type: business, radius_m: String(REACH) });
  if (refresh) query.set("refresh", "true");
  const limit = AbortSignal.timeout(TIMEOUT);
  let response: Response;
  try {
    response = await fetch(`/area-analysis?${query}`, { signal: signal ? AbortSignal.any([signal, limit]) : limit });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new Error(limit.aborted ? "The search took too long. Try again." : "Could not reach the BizRadar server. Check that it is running, then try again.");
  }
  if (!response.ok) throw new Error(`The BizRadar server had a problem (HTTP ${response.status}). Try again.`);
  const reply = (await response.json()) as Reply;
  if (reply.source === "unavailable") throw new Error(reply.error ?? "The map search is unavailable. Try again in a minute.");
  return tidy(reply, base);
}

/* The search behind the current plan. */

export interface SearchState {
  status: "idle" | "searching" | "ready" | "failed";
  /** The town and trade this result belongs to. */
  key: string;
  found: Found | null;
  error: string | null;
}

const idle: SearchState = { status: "idle", key: "", found: null, error: null };
let state = idle;
let running: AbortController | null = null;
/** Towns and trades already looked at in this visit. */
const known = new Map<string, Found>();
const listeners = new Set<() => void>();
const set = (next: SearchState) => {
  state = next;
  listeners.forEach((notify) => notify());
};

export const searchKey = (p: Pick<Plan, "business" | "lat" | "lon">) => {
  const base = baseOf(p);
  return [p.business, base.lat, base.lon].join("/");
};
export const getSearch = () => state;
export const useSearch = () =>
  useSyncExternalStore(
    (notify) => {
      listeners.add(notify);
      return () => listeners.delete(notify);
    },
    getSearch,
    () => idle,
  );

export async function runSearch(plan: Plan, refresh = false) {
  const key = searchKey(plan);
  if (!refresh && state.key === key && state.status !== "failed" && state.status !== "idle") return;
  running?.abort();
  const ready = refresh ? undefined : known.get(key);
  if (ready) return set({ status: "ready", key, found: ready, error: null });
  const mine = (running = new AbortController());
  set({ status: "searching", key, found: null, error: null });
  try {
    const found = await findPlaces(baseOf(plan), plan.business, { refresh, signal: mine.signal });
    known.set(key, found);
    if (!mine.signal.aborted) set({ status: "ready", key, found, error: null });
  } catch (error) {
    if (!mine.signal.aborted) set({ status: "failed", key, found: null, error: (error as Error).message });
  }
}

/** The places of the running search, or null if it fails. */
export const whenFound = () =>
  new Promise<Found | null>((resolve) => {
    const look = () => {
      if (state.status !== "ready" && state.status !== "failed") return;
      listeners.delete(look);
      resolve(state.found);
    };
    listeners.add(look);
    look();
  });

export const placeName = (p: Pick<Plan, "area">) => (p.area ? areas[p.area].name : "your pin");

/* Links to the real thing. None of them needs a key. */

export const streetView = (p: Point) => `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${p.lat.toFixed(6)},${p.lon.toFixed(6)}`;
export const onGoogleMaps = (p: Point & { name: string }) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.name.includes("name not mapped") ? `${p.lat},${p.lon}` : `${p.name} ${p.lat.toFixed(4)},${p.lon.toFixed(4)}`)}`;
