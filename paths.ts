import { RAIL, roadKinds, type Town } from "./town";

/** Corners closer than this are the same corner. */
const SNAP = 1.6;

export interface Way {
  /** x, z, x, z in metres. */
  line: Float32Array;
  metres: number;
}

/** The roads as a net, so Scout can find the way along them. */
export class Paths {
  readonly x: number[] = [];
  readonly z: number[] = [];
  readonly next: { to: number; long: number; kind: number }[][] = [];
  private readonly cells = new Map<string, number[]>();

  constructor(town: Town) {
    const loose: { node: number; road: number }[] = [];
    town.roads.forEach((road, r) => {
      if (road.kind === RAIL) return;
      let before = -1;
      for (let i = 0; i < road.line.length; i += 2) {
        const node = this.node(road.line[i]!, road.line[i + 1]!);
        if (before >= 0 && before !== node) this.join(before, node, road.kind);
        if (i === 0 || i === road.line.length - 2) loose.push({ node, road: r });
        before = node;
      }
    });
    // A lane may end in the middle of another road's edge, without a shared corner.
    for (const { node, road } of loose) {
      if (this.next[node]!.length > 1) continue;
      const mine = town.roads[road]!;
      const near = town.nearestRoad(this.x[node]!, this.z[node]!, 6, (o) => o !== mine && o.kind !== RAIL);
      if (!near) continue;
      const { line } = near.road;
      let [best, least] = [-1, Infinity];
      for (let i = 0; i < line.length; i += 2) {
        const away = Math.hypot(line[i]! - near.x, line[i + 1]! - near.z);
        if (away < least) [best, least] = [i, away];
      }
      this.join(node, this.node(line[best]!, line[best + 1]!), near.road.kind);
    }
  }

  private node(x: number, z: number) {
    const [cx, cz] = [Math.floor(x / SNAP), Math.floor(z / SNAP)];
    for (let i = cx - 1; i <= cx + 1; i++)
      for (let j = cz - 1; j <= cz + 1; j++) for (const n of this.cells.get(`${i}/${j}`) ?? []) if (Math.hypot(this.x[n]! - x, this.z[n]! - z) < SNAP) return n;
    const n = this.x.length;
    this.x.push(x);
    this.z.push(z);
    this.next.push([]);
    const key = `${cx}/${cz}`;
    const cell = this.cells.get(key);
    if (cell) cell.push(n);
    else this.cells.set(key, [n]);
    return n;
  }

  private join(a: number, b: number, kind: number) {
    if (a === b || this.next[a]!.some((e) => e.to === b)) return;
    const long = Math.hypot(this.x[a]! - this.x[b]!, this.z[a]! - this.z[b]!);
    this.next[a]!.push({ to: b, long, kind });
    this.next[b]!.push({ to: a, long, kind });
  }

  nearest(x: number, z: number, fits: (n: number) => boolean = () => true) {
    let [best, least] = [-1, Infinity];
    for (let n = 0; n < this.x.length; n++) {
      const away = (this.x[n]! - x) ** 2 + (this.z[n]! - z) ** 2;
      if (away < least && this.next[n]!.length && fits(n)) [best, least] = [n, away];
    }
    return best;
  }

  /** The shortest way along the roads, from spot to spot. Straight across when no road joins them. */
  find(fx: number, fz: number, tx: number, tz: number): Way {
    const [from, to] = [this.nearest(fx, fz), this.nearest(tx, tz)];
    const cost = new Float64Array(this.x.length).fill(Infinity);
    const came = new Int32Array(this.x.length).fill(-1);
    const guess = (n: number) => Math.hypot(this.x[n]! - this.x[to]!, this.z[n]! - this.z[to]!);
    // A small heap: the closest corner is always on top.
    const heap: [number, number][] = [[0, from]];
    cost[from] = 0;
    const push = (item: [number, number]) => {
      let i = heap.push(item) - 1;
      while (i > 0) {
        const up = (i - 1) >> 1;
        if (heap[up]![0] <= heap[i]![0]) break;
        [heap[up], heap[i]] = [heap[i]!, heap[up]!];
        i = up;
      }
    };
    const pop = () => {
      const top = heap[0]!;
      const last = heap.pop()!;
      if (!heap.length) return top;
      heap[0] = last;
      for (let i = 0; ; ) {
        let small = i;
        for (const c of [2 * i + 1, 2 * i + 2]) if (c < heap.length && heap[c]![0] < heap[small]![0]) small = c;
        if (small === i) break;
        [heap[small], heap[i]] = [heap[i]!, heap[small]!];
        i = small;
      }
      return top;
    };
    while (heap.length) {
      const [, n] = pop();
      if (n === to) break;
      for (const { to: m, long } of this.next[n]!) {
        const c = cost[n]! + long;
        if (c >= cost[m]!) continue;
        cost[m] = c;
        came[m] = n;
        push([c + guess(m), m]);
      }
    }
    const back: number[] = [tx, tz];
    if (Number.isFinite(cost[to]!)) for (let n = to; n >= 0; n = came[n]!) back.unshift(this.x[n]!, this.z[n]!);
    back.unshift(fx, fz);
    return trim(new Float32Array(back));
  }

  /** The next corner to drive to, coming from another. Turns back only at a dead end. */
  onward(from: number, at: number, roll: number, widest: number) {
    const open = this.next[at]!.filter((e) => e.to !== from && e.kind <= widest);
    return open.length ? open[Math.floor(roll * open.length)]!.to : from;
  }
}

/** Starts where the walker is, not at a corner that lies behind. */
function trim(line: Float32Array): Way {
  let from = 0;
  if (line.length >= 6) {
    const [x, z, ax, az, bx, bz] = line as unknown as [number, number, number, number, number, number];
    if ((ax - x) * (bx - ax) + (az - z) * (bz - az) < 0) from = 2;
  }
  const out = from ? new Float32Array([line[0]!, line[1]!, ...line.slice(from + 2)]) : line;
  let metres = 0;
  for (let i = 2; i < out.length; i += 2) metres += Math.hypot(out[i]! - out[i - 2]!, out[i + 1]! - out[i - 1]!);
  return { line: out, metres };
}

export const widthOf = (kind: number) => roadKinds[kind]!.half;
