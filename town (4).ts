import type { Point } from "../geo";
import { Ground } from "../map/ground";

/** What the server sends. Each shape is a list of steps from one corner to the next. */
export interface RawTown extends Point {
  unit: number;
  reach: number;
  /** Height in decimetres, then the corners. */
  buildings: number[][];
  /** Kind of road, number of its name or -1, then the corners. */
  roads: number[][];
  names: string[];
  /** Kind of land, then the corners. */
  lands: number[][];
  streams: number[][];
  trees: number[];
  lamps: number[];
}

/** In the order the server numbers them. `half` is half the width in metres. */
export const roadKinds = [
  { half: 5.2, main: true },
  { half: 4.6, main: true },
  { half: 4.2, main: true },
  { half: 3.6, main: true },
  { half: 2.9, main: false },
  { half: 2.1, main: false },
  { half: 1.5, main: false },
  { half: 1.0, main: false },
  { half: 1.4, main: false },
] as const;
export const TRACK = 6;
export const PATH = 7;
export const RAIL = 8;
export const WATER = 6;

export interface Building {
  /** Corners as x, z, x, z in metres from the centre of the town, so that (dz, -dx) of each wall points outwards. */
  ring: Float32Array;
  top: number;
  x: number;
  z: number;
  size: number;
}
export interface Road {
  kind: number;
  name: string | null;
  line: Float32Array;
}
export interface Land {
  kind: number;
  ring: Float32Array;
}

const CELL = 24;
const cellOf = (n: number) => Math.floor(n / CELL);
const keyOf = (cx: number, cz: number) => (cx + 4096) * 8192 + (cz + 4096);

/** Finds what is near a spot without looking at the whole town. */
class Grid<T> {
  private readonly cells = new Map<number, T[]>();
  add(item: T, x0: number, z0: number, x1: number, z1: number) {
    for (let cx = cellOf(x0); cx <= cellOf(x1); cx++)
      for (let cz = cellOf(z0); cz <= cellOf(z1); cz++) {
        const key = keyOf(cx, cz);
        const cell = this.cells.get(key);
        if (cell) cell.push(item);
        else this.cells.set(key, [item]);
      }
  }
  /** May name something more than once. */
  *near(x: number, z: number, reach: number) {
    for (let cx = cellOf(x - reach); cx <= cellOf(x + reach); cx++)
      for (let cz = cellOf(z - reach); cz <= cellOf(z + reach); cz++) yield* this.cells.get(keyOf(cx, cz)) ?? [];
  }
}

const unpack = (row: number[], from: number, unit: number) => {
  const out = new Float32Array(row.length - from);
  let x = 0;
  let z = 0;
  for (let i = from; i < row.length; i += 2) {
    x += row[i]! * unit;
    z += row[i + 1]! * unit;
    out[i - from] = x;
    out[i - from + 1] = z;
  }
  return out;
};

/** A wall from its left end to its right end, as seen from outside. */
export interface Wall {
  /** Which corner of the ring it starts from. */
  i: number;
  /** The left end. */
  x: number;
  z: number;
  /** One metre to the right. */
  rx: number;
  rz: number;
  /** One metre outwards. */
  nx: number;
  nz: number;
  long: number;
}

export function wallOf(b: Building, i: number): Wall {
  const { ring } = b;
  const j = (i + 2) % ring.length;
  const [ax, az, bx, bz] = [ring[i]!, ring[i + 1]!, ring[j]!, ring[j + 1]!];
  const long = Math.hypot(bx - ax, bz - az) || 0.001;
  const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
  return { i, x: bx, z: bz, rx: -dx, rz: -dz, nx: dz, nz: -dx, long };
}

const turnRound = (ring: Float32Array) => {
  for (let i = 0, j = ring.length - 2; i < j; i += 2, j -= 2) {
    const [x, z] = [ring[i]!, ring[i + 1]!];
    ring[i] = ring[j]!;
    ring[i + 1] = ring[j + 1]!;
    ring[j] = x;
    ring[j + 1] = z;
  }
};

export interface OnRoad {
  road: Road;
  /** Distance from the middle of the road. */
  away: number;
  x: number;
  z: number;
  /** Which way the road runs here. */
  dx: number;
  dz: number;
}

export class Town {
  readonly ground: Ground;
  readonly reach: number;
  readonly buildings: Building[];
  readonly roads: Road[];
  readonly lands: Land[];
  readonly streams: Float32Array[];
  readonly trees: [number, number][];
  readonly lamps: [number, number][];
  private readonly walls = new Grid<Building>();
  private readonly pieces = new Grid<{ road: Road; i: number }>();

  constructor(raw: RawTown) {
    this.ground = new Ground(raw);
    this.reach = raw.reach;
    const { unit } = raw;
    this.buildings = raw.buildings.map((row) => {
      const ring = unpack(row, 1, unit);
      let [x, z, twice] = [0, 0, 0];
      let [x0, z0, x1, z1] = [Infinity, Infinity, -Infinity, -Infinity];
      for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
        const [ax, az, bx, bz] = [ring[j]!, ring[j + 1]!, ring[i]!, ring[i + 1]!];
        twice += ax * bz - bx * az;
        x += bx;
        z += bz;
        [x0, z0, x1, z1] = [Math.min(x0, bx), Math.min(z0, bz), Math.max(x1, bx), Math.max(z1, bz)];
      }
      if (twice < 0) turnRound(ring);
      const n = ring.length / 2;
      const b = { ring, top: row[0]! / 10, x: x / n, z: z / n, size: Math.abs(twice / 2) };
      this.walls.add(b, x0, z0, x1, z1);
      return b;
    });
    this.roads = raw.roads.map((row) => {
      const line = unpack(row, 2, unit);
      const road = { kind: row[0]!, name: row[1]! < 0 ? null : raw.names[row[1]!]!, line };
      for (let i = 0; i < line.length - 2; i += 2) {
        const [ax, az, bx, bz] = [line[i]!, line[i + 1]!, line[i + 2]!, line[i + 3]!];
        this.pieces.add({ road, i }, Math.min(ax, bx), Math.min(az, bz), Math.max(ax, bx), Math.max(az, bz));
      }
      return road;
    });
    this.lands = raw.lands.map((row) => ({ kind: row[0]!, ring: unpack(row, 1, unit) }));
    this.streams = raw.streams.map((row) => unpack(row, 0, unit));
    const pairs = (list: number[]) => Array.from({ length: list.length / 2 }, (_, i): [number, number] => [list[i * 2]! * unit, list[i * 2 + 1]! * unit]);
    this.trees = pairs(raw.trees);
    this.lamps = pairs(raw.lamps);
  }

  buildingsNear(x: number, z: number, reach: number) {
    return new Set(this.walls.near(x, z, reach));
  }

  roadsNear(x: number, z: number, reach: number) {
    return new Set(Array.from(this.pieces.near(x, z, reach), (p) => p.road));
  }

  /** The building that covers a spot. */
  buildingAt(x: number, z: number) {
    for (const b of this.walls.near(x, z, 0)) if (distanceTo(b.ring, x, z) === 0) return b;
    return null;
  }

  nearestBuilding(x: number, z: number, reach: number) {
    let best: Building | null = null;
    let least = reach;
    for (const b of this.walls.near(x, z, reach)) {
      const away = distanceTo(b.ring, x, z);
      if (away < least) [best, least] = [b, away];
    }
    return best;
  }

  nearestRoad(x: number, z: number, reach: number, fits: (road: Road) => boolean = () => true): OnRoad | null {
    let best: OnRoad | null = null;
    let least = reach;
    for (const { road, i } of this.pieces.near(x, z, reach)) {
      if (!fits(road)) continue;
      const [ax, az, bx, bz] = [road.line[i]!, road.line[i + 1]!, road.line[i + 2]!, road.line[i + 3]!];
      const [dx, dz] = [bx - ax, bz - az];
      const long = Math.hypot(dx, dz) || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (long * long)));
      const [px, pz] = [ax + dx * t, az + dz * t];
      const away = Math.hypot(px - x, pz - z);
      if (away < least) {
        least = away;
        best = { road, away, x: px, z: pz, dx: dx / long, dz: dz / long };
      }
    }
    return best;
  }

  private readonly fronts = new Map<Building, Wall | null>();
  /** The wall that looks onto the closest road. */
  frontOf(b: Building): Wall | null {
    const known = this.fronts.get(b);
    if (known !== undefined) return known;
    let front: Wall | null = null;
    // Shops look onto the main street if nothing stands in between, and onto the closest lane if not.
    const main = this.nearestRoad(b.x, b.z, 34, (r) => r.kind <= 3);
    const road = main && this.isOpen(b.x, b.z, main.x, main.z, b) ? main : this.nearestRoad(b.x, b.z, 45, (r) => r.kind < PATH);
    if (road) {
      let least = Infinity;
      for (let i = 0; i < b.ring.length; i += 2) {
        const wall = wallOf(b, i);
        if (wall.long < 2.2) continue;
        const [mx, mz] = [wall.x + (wall.rx * wall.long) / 2, wall.z + (wall.rz * wall.long) / 2];
        const [tx, tz] = [road.x - mx, road.z - mz];
        const away = Math.hypot(tx, tz) || 0.001;
        const facing = (tx * wall.nx + tz * wall.nz) / away;
        if (facing < 0.3) continue;
        const rank = away / (0.35 + facing) - Math.min(wall.long, 12) * 0.3;
        if (rank < least) [front, least] = [wall, rank];
      }
    }
    this.fronts.set(b, front);
    return front;
  }

  /** Whether nothing stands between two spots. */
  isOpen(ax: number, az: number, bx: number, bz: number, except?: Building) {
    const steps = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5);
    for (let i = 0; i <= steps; i++) {
      const [x, z] = [ax + ((bx - ax) * i) / steps, az + ((bz - az) * i) / steps];
      for (const b of this.walls.near(x, z, 0)) if (b !== except && distanceTo(b.ring, x, z) === 0) return false;
    }
    return true;
  }

  /** Whether something of this size can stand here, off the roads and outside the walls. */
  isFree(x: number, z: number, size: number) {
    for (const b of this.walls.near(x, z, size)) if (distanceTo(b.ring, x, z) < size) return false;
    const on = this.nearestRoad(x, z, 6 + size);
    return !on || on.away > roadKinds[on.road.kind]!.half + size;
  }
}

/** Metres from a spot to an outline. 0 inside it. */
export function distanceTo(ring: Float32Array, x: number, z: number) {
  let inside = false;
  let least = Infinity;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [ax, az, bx, bz] = [ring[i]!, ring[i + 1]!, ring[j]!, ring[j + 1]!];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    least = Math.min(least, Math.hypot(ax + t * dx - x, az + t * dz - z));
  }
  return inside ? 0 : least;
}

/** The same "random" number for the same thing every time, from 0 to 1. */
export function chance(a: number, b = 0) {
  const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return n - Math.floor(n);
}
