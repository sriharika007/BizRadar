import type { Point } from "../geo";
import { Town, type RawTown } from "./town";

/** The last towns that were built. A visitor often steps out and in again. */
const kept = new Map<string, Promise<Town>>();
const KEEP = 2;

export function loadTown(base: Point): Promise<Town> {
  const key = `${base.lat}/${base.lon}`;
  const ready = kept.get(key);
  if (ready) return ready;
  const town = (async () => {
    const reply = await fetch(`/town?lat=${base.lat}&lon=${base.lon}`);
    if (!reply.ok) throw new Error("The buildings of this town did not arrive.");
    return new Town((await reply.json()) as RawTown);
  })();
  kept.set(key, town);
  town.catch(() => kept.delete(key));
  for (const old of [...kept.keys()].slice(0, -KEEP)) kept.delete(old);
  return town;
}
