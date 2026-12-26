import * as THREE from "three";
import { chase } from "../three/parts";
import { lengthOf, type Kind } from "./vehicles";
import type { Paths } from "./paths";
import { roadKinds } from "./town";

interface Car {
  mesh: THREE.Mesh;
  kind: Kind;
  /** Corners of the road net it runs between, and how far it has come. */
  from: number;
  to: number;
  gone: number;
  long: number;
  road: number;
  top: number;
  speed: number;
  turn: number;
  off: number;
  roll: number;
}

const pace: Record<Kind, number> = { auto: 8.5, bike: 10.5, car: 11, van: 9, bus: 8 };
/** Autos and motorbikes make up most of the traffic. */
const mix: Kind[] = ["auto", "bike", "car", "auto", "bike", "bike", "van", "auto", "car", "bus", "bike", "auto"];

/** Vehicles on the main roads around the visitor. They keep left, and stop for Scout. */
export class Traffic {
  readonly group = new THREE.Group();
  private readonly cars: Car[] = [];
  private readonly starts: number[] = [];
  private seed = 3;

  constructor(
    private readonly paths: Paths,
    shapes: Record<Kind, THREE.BufferGeometry>,
    coat: THREE.Material,
    count: number,
    private readonly reach: number,
  ) {
    paths.next.forEach((list, n) => {
      if (list.some((e) => e.kind <= 3 && e.long > 6)) this.starts.push(n);
    });
    if (!this.starts.length) return;
    for (let i = 0; i < count; i++) {
      const kind = mix[i % mix.length]!;
      const mesh = new THREE.Mesh(shapes[kind], coat);
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.visible = false;
      this.group.add(mesh);
      this.cars.push({ mesh, kind, from: -1, to: -1, gone: 0, long: 1, road: 3, top: pace[kind], speed: 0, turn: 0, off: 0, roll: i });
    }
  }

  private roll() {
    this.seed = (this.seed * 16807) % 2147483647;
    return this.seed / 2147483647;
  }

  private enter(car: Car, from: number, to: number) {
    const edge = this.paths.next[from]!.find((e) => e.to === to);
    if (!edge) return false;
    Object.assign(car, { from, to, gone: 0, long: edge.long, road: edge.kind });
    return true;
  }

  /** Puts a vehicle on a main road, not too close and out of nobody's way. */
  private spawn(car: Car, x: number, z: number) {
    for (let again = 0; again < 14; again++) {
      const n = this.starts[Math.floor(this.roll() * this.starts.length)]!;
      const away = Math.hypot(this.paths.x[n]! - x, this.paths.z[n]! - z);
      if (away > this.reach || away < 45) continue;
      const open = this.paths.next[n]!.filter((e) => e.kind <= 3);
      const edge = open[Math.floor(this.roll() * open.length)];
      if (!edge || (car.kind === "bus" && edge.kind > 2) || !this.enter(car, n, edge.to)) continue;
      car.speed = car.top * 0.7;
      car.top = pace[car.kind] * (0.8 + this.roll() * 0.45);
      const [dx, dz] = this.way(car);
      car.turn = Math.atan2(-dz, dx);
      car.mesh.visible = true;
      return;
    }
    car.mesh.visible = false;
  }

  private way(car: Car): [number, number] {
    const { x, z } = this.paths;
    const long = car.long || 1;
    return [(x[car.to]! - x[car.from]!) / long, (z[car.to]! - z[car.from]!) / long];
  }

  update(dt: number, at: THREE.Vector3) {
    const { x, z } = this.paths;
    let spawned = 0;
    for (const car of this.cars) {
      const p = car.mesh.position;
      if (car.from < 0 || !car.mesh.visible || Math.hypot(p.x - at.x, p.z - at.z) > this.reach + 40) {
        // A few searches per frame are enough.
        if (spawned++ < 1) this.spawn(car, at.x, at.z);
        if (!car.mesh.visible) continue;
      }
      const [dx, dz] = this.way(car);
      // Slow down for whoever is ahead: Scout, or the vehicle in front.
      let room = 60;
      const ahead = (ox: number, oz: number, wide: number) => {
        const [rx, rz] = [ox - p.x, oz - p.z];
        const front = rx * dx + rz * dz;
        if (front > 0 && Math.abs(rx * dz - rz * dx) < wide) room = Math.min(room, front);
      };
      if (at.y < 2.4) ahead(at.x, at.z, 1.7);
      for (const other of this.cars) if (other !== car && other.mesh.visible) ahead(other.mesh.position.x, other.mesh.position.z, 1.3);
      const gap = room - lengthOf[car.kind] / 2 - 2.6;
      const bend = Math.abs(Math.atan2(Math.sin(car.turn + Math.atan2(dz, dx)), Math.cos(car.turn + Math.atan2(dz, dx))));
      const want = gap < 0 ? 0 : Math.min(car.top * (car.road > 2 ? 0.75 : 1), gap * 1.3) * (1 - Math.min(0.6, bend));
      car.speed = chase(car.speed, want, want < car.speed ? 5 : 1.4, dt);
      car.gone += car.speed * dt;
      if (car.gone >= car.long) {
        const over = car.gone - car.long;
        const { from, to } = car;
        const next = this.paths.onward(from, to, this.roll(), 3);
        if (!this.enter(car, to, next)) {
          car.mesh.visible = false;
          continue;
        }
        car.gone = Math.min(over, car.long);
      }
      const [nx, nz] = this.way(car);
      const half = roadKinds[car.road]!.half;
      car.off = chase(car.off, Math.max(0.6, half * 0.46) + (car.kind === "bike" ? 0.5 : 0), 2, dt);
      const t = car.gone;
      // Keep left: on the left of the way it runs.
      const tx = x[car.from]! + nx * t + nz * car.off;
      const tz = z[car.from]! + nz * t - nx * car.off;
      const soft = Math.hypot(tx - p.x, tz - p.z) > 12 ? 1 : 1 - Math.exp(-7 * dt);
      p.x += (tx - p.x) * soft;
      p.z += (tz - p.z) * soft;
      p.y = 0;
      const to = Math.atan2(-nz, nx);
      const lag = Math.atan2(Math.sin(to - car.turn), Math.cos(to - car.turn));
      car.turn += lag * (1 - Math.exp(-5 * dt));
      car.mesh.rotation.set(car.kind === "bike" ? lag * 0.35 : 0, car.turn, Math.sin(car.gone * 1.7 + car.roll) * 0.004);
    }
  }
}
