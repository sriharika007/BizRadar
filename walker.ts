import * as THREE from "three";
import { chase } from "../three/parts";
import { distanceTo, type Building, type Town } from "./town";
import type { Way } from "./paths";

/** How wide Scout is, and how far it keeps from a wall. */
const SIZE = 0.62;
const speeds = { walk: 6.4, run: 14, fly: 24, rush: 58 };
export const CEILING = 420;
const TAU = Math.PI * 2;
const turnTo = (from: number, to: number) => ((((to - from) % TAU) + TAU + Math.PI) % TAU) - Math.PI;

export interface Input {
  /** Sideways and forward, each from -1 to 1. */
  x: number;
  y: number;
  fast: boolean;
  /** 1 to climb, -1 to sink. */
  lift: number;
}

/** Where Scout is and how it moves, and the camera that goes with it. */
export class Walker {
  readonly at = new THREE.Vector3();
  readonly speed = new THREE.Vector3();
  /** Which way Scout faces and which way the camera looks. 0 is north, clockwise. */
  heading = 0;
  yaw = 0;
  pitch = -0.16;
  /** How far the camera stays behind. 0 looks through Scout's eyes. */
  back = 6.4;
  flying = false;
  /** Standing on a roof or in the air. */
  aloft = false;
  atEdge = false;
  readonly input: Input = { x: 0, y: 0, fast: false, lift: 0 };
  /** The way Scout follows by itself. */
  private way: { line: Float32Array; next: number } | null = null;
  /** Where Scout flies to by itself, and lands. */
  private target: { x: number; z: number; far: number } | null = null;
  /** What the camera turns to by itself, until someone looks elsewhere. */
  private gaze: { x: number; z: number } | null = null;
  /** Whether the last way was walked to its end, and not left. */
  arrived = false;
  /** The mouse holds the camera, so it never turns by itself. */
  steady = false;
  /** The visitor's own shop, where it stands by itself. `turn` is where its front looks. */
  shop: { x: number; z: number; turn: number; wide: number; deep: number } | null = null;
  private now = 6.4;
  private idle = 0;
  private readonly aim = new THREE.Vector3();
  private readonly spot = new THREE.Vector3();

  constructor(
    private readonly town: Town,
    private readonly edge: number,
    /** Shops have a roof on posts in front, which the camera should not look through. */
    private readonly hasPorch: (b: Building) => boolean,
  ) {}

  put(x: number, z: number, heading: number) {
    this.target = this.gaze = null;
    this.at.set(x, 0, z);
    this.push(this.at);
    this.heading = this.yaw = heading;
    this.pitch = -0.1;
    this.speed.set(0, 0, 0);
    this.at.y = this.flying ? this.at.y : 0;
    this.aim.copy(this.at);
    this.now = this.back;
    this.way = null;
  }

  /** Behind Scout, or through Scout's eyes. */
  swapEyes() {
    this.back = this.back < 0.6 ? 6.4 : 0;
  }

  lookAt(x: number, z: number) {
    this.gaze = { x, z };
  }

  look(dx: number, dy: number) {
    this.gaze = null;
    this.yaw += dx;
    this.pitch = Math.max(-1.4, Math.min(1.15, this.pitch + dy));
    // An angle that someone chose stays for a while.
    this.idle = -2.5;
  }

  follow(way: Way | null) {
    this.way = way && { line: way.line, next: 2 };
    this.arrived = false;
    this.target = null;
  }
  /** Straight through the air, over the roofs, and down again. */
  flyTo(x: number, z: number) {
    this.way = null;
    this.arrived = false;
    this.target = { x, z, far: Math.hypot(x - this.at.x, z - this.at.z) };
    if (!this.flying) this.fly(true);
  }
  /** Metres left on the way. */
  get left() {
    if (this.target) return Math.hypot(this.target.x - this.at.x, this.target.z - this.at.z);
    if (!this.way) return null;
    const { line, next } = this.way;
    let left = Math.hypot(line[next]! - this.at.x, line[next + 1]! - this.at.z);
    for (let i = next + 2; i < line.length; i += 2) left += Math.hypot(line[i]! - line[i - 2]!, line[i + 1]! - line[i - 1]!);
    return left;
  }
  get following() {
    return this.way !== null || this.target !== null;
  }

  fly(on: boolean) {
    this.flying = on;
    if (on) this.speed.y = 9;
    else this.target = null;
  }

  /** Keeps Scout out of the walls. */
  private push(p: THREE.Vector3) {
    // On the way to somewhere, Scout passes through rather than getting stuck.
    if (this.shop && !this.following && p.y < 3.6) {
      const { x, z, turn, wide, deep } = this.shop;
      const [sin, cos] = [Math.sin(turn), Math.cos(turn)];
      const [dx, dz] = [p.x - x, p.z - z];
      // Sideways and forward, as the shop sees it.
      const [side, front] = [dx * cos + dz * sin, dx * sin - dz * cos];
      const gaps = [wide / 2 + SIZE - side, wide / 2 + SIZE + side, 0.2 + SIZE - front, deep + SIZE + front];
      const least = Math.min(...gaps);
      if (least > 0) {
        const i = gaps.indexOf(least);
        const [s, f] = [i === 0 ? least : i === 1 ? -least : 0, i === 2 ? least : i === 3 ? -least : 0];
        p.x += s * cos + f * sin;
        p.z += s * sin - f * cos;
      }
    }
    for (let again = 0; again < 2; again++) {
      for (const b of this.town.buildingsNear(p.x, p.z, SIZE)) {
        if (p.y > b.top - 0.4) continue;
        const { ring } = b;
        const away = distanceTo(ring, p.x, p.z);
        if (away >= SIZE) continue;
        let [least, bx, bz, nx, nz] = [Infinity, 0, 0, 0, 0];
        for (let i = 0; i < ring.length; i += 2) {
          const j = (i + 2) % ring.length;
          const [ax, az] = [ring[i]!, ring[i + 1]!];
          const [dx, dz] = [ring[j]! - ax, ring[j + 1]! - az];
          const long = Math.hypot(dx, dz) || 1;
          const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / (long * long)));
          const [cx, cz] = [ax + dx * t, az + dz * t];
          const d = Math.hypot(p.x - cx, p.z - cz);
          if (d < least) [least, bx, bz, nx, nz] = [d, cx, cz, dz / long, -dx / long];
        }
        if (away > 0 && least > 0.001) [nx, nz] = [(p.x - bx) / least, (p.z - bz) / least];
        p.x = bx + nx * (SIZE + 0.005);
        p.z = bz + nz * (SIZE + 0.005);
      }
    }
  }

  /** What Scout would stand on here: the street, or the roof below. */
  private floor(p: THREE.Vector3) {
    let floor = 0;
    for (const b of this.town.buildingsNear(p.x, p.z, 0)) if (p.y > b.top - 0.4 && b.top > floor && distanceTo(b.ring, p.x, p.z) === 0) floor = b.top;
    return floor;
  }

  private steer(): { x: number; z: number; pace: number } {
    const { input } = this;
    const long = Math.hypot(input.x, input.y);
    if (long > 0.12 || (this.target && input.lift)) {
      this.way = this.target = null;
      if (long <= 0.12) return { x: 0, z: 0, pace: 0 };
      const [sin, cos] = [Math.sin(this.yaw), Math.cos(this.yaw)];
      const k = Math.min(1, long) / long;
      return { x: (cos * input.x + sin * input.y) * k, z: (sin * input.x - cos * input.y) * k, pace: 1 };
    }
    const { way, target } = this;
    if (target) {
      const [dx, dz] = [target.x - this.at.x, target.z - this.at.z];
      const left = Math.hypot(dx, dz) || 0.001;
      if (this.at.y < 0.05 && left < 6 && this.speed.y <= 0.1) {
        this.target = null;
        this.flying = false;
        this.arrived = true;
        return { x: 0, z: 0, pace: 0 };
      }
      // Up first, then fast, then slow for the landing.
      const pace = Math.min(1, left / 55) * Math.min(1, 0.12 + this.at.y / 16) * (speeds.rush / speeds.fly) * 0.9;
      return { x: dx / left, z: dz / left, pace: left < 1 ? 0 : Math.max(0.12, pace) };
    }
    if (!way) return { x: 0, z: 0, pace: 0 };
    // Aim a little ahead on the line, so that corners are cut softly.
    while (way.next < way.line.length - 2 && Math.hypot(way.line[way.next]! - this.at.x, way.line[way.next + 1]! - this.at.z) < 3.2) way.next += 2;
    const [dx, dz] = [way.line[way.next]! - this.at.x, way.line[way.next + 1]! - this.at.z];
    const left = Math.hypot(dx, dz);
    if (left < 1.8 && way.next >= way.line.length - 2) {
      this.way = null;
      this.arrived = true;
      return { x: 0, z: 0, pace: 0 };
    }
    // Long ways are taken at a run.
    return { x: dx / left, z: dz / left, pace: (this.left ?? 0) > 60 ? 1.9 : 1.15 };
  }

  update(dt: number) {
    const { at, speed, input } = this;
    const steps = Math.max(1, Math.ceil(dt / 0.02));
    const want = this.steer();
    const top = this.flying ? (input.fast ? speeds.rush : speeds.fly) : input.fast ? speeds.run : speeds.walk;
    const grip = this.flying ? 2.4 : 7;
    speed.x = chase(speed.x, want.x * top * want.pace, grip, dt);
    speed.z = chase(speed.z, want.z * top * want.pace, grip, dt);
    for (let i = 0; i < steps; i++) {
      const t = dt / steps;
      const [ox, oz] = [at.x, at.z];
      at.x += speed.x * t;
      at.z += speed.z * t;
      const floor = this.floor(at);
      if (this.flying) {
        const { target } = this;
        // By itself: climb with the distance, and sink when the place is close.
        const cruise = target && Math.min(85, 18 + target.far * 0.12);
        const near = target ? Math.hypot(target.x - at.x, target.z - at.z) : 0;
        const goal = target && (near < 60 ? Math.max(0, Math.min(cruise!, (near - 4) * 0.75)) : cruise!);
        const lift = goal === null ? input.lift * (input.fast ? 26 : 13) : Math.max(-20, Math.min(22, (goal - at.y) * 1.4 - (goal === 0 ? 2 : 0)));
        // A take-off climbs over the first roofs by itself.
        const rise = at.y < 3 && input.lift >= 0 && speed.y > 0.5 ? speed.y : lift;
        speed.y = chase(speed.y, rise, 3, t);
        if (!target && at.y < 14 && !input.lift && speed.y > 0.4) speed.y = Math.max(speed.y, Math.min(9, (14.6 - at.y) * 1.6));
        at.y = Math.min(CEILING, at.y + speed.y * t);
        if (at.y <= floor + 0.02) {
          at.y = floor;
          if (input.lift < 0 && !target) this.flying = false;
        }
      } else if (at.y > floor + 0.02) {
        speed.y -= 17 * t;
        at.y = Math.max(floor, at.y + speed.y * t);
      } else {
        at.y = floor;
        speed.y = 0;
      }
      this.push(at);
      if (!Number.isFinite(at.x + at.z)) [at.x, at.z] = [ox, oz];
    }
    const out = Math.hypot(at.x, at.z);
    this.atEdge = out > this.edge - 6;
    if (out > this.edge) {
      at.x *= this.edge / out;
      at.z *= this.edge / out;
    }
    this.aloft = at.y > 0.3;

    const pace = Math.hypot(speed.x, speed.z);
    const { gaze } = this;
    if (gaze) {
      if (pace > 2.5) this.gaze = null;
      const to = Math.atan2(gaze.x - at.x, at.z - gaze.z);
      const off = turnTo(this.yaw, to);
      this.yaw += off * (1 - Math.exp(-3.2 * dt));
      this.heading += turnTo(this.heading, to) * (1 - Math.exp(-6 * dt));
      this.pitch = chase(this.pitch, 0.02, 2, dt);
      if (Math.abs(off) < 0.01) this.gaze = null;
    }
    if (pace > 0.5 && !gaze) {
      const to = Math.atan2(speed.x, -speed.z);
      this.heading += turnTo(this.heading, to) * (1 - Math.exp(-9 * dt));
      // Left alone, the camera swings round behind Scout.
      this.idle += dt;
      const lag = turnTo(this.yaw, to);
      if (!this.steady && this.idle > (this.following ? 0.35 : 0.9) && Math.abs(lag) < 2.6) this.yaw += lag * (1 - Math.exp(-(this.following ? 2.2 : 1.1) * dt));
    }
  }

  /** Puts the camera behind Scout, in front of whatever wall is in between. */
  frame(camera: THREE.PerspectiveCamera, dt: number) {
    const { aim, spot, at } = this;
    const own = this.back < 0.6;
    const soft = own ? 40 : this.flying ? 9 : 14;
    aim.x = chase(aim.x, at.x, soft, dt);
    aim.y = chase(aim.y, at.y + (own ? 1.42 : 2.05), soft, dt);
    aim.z = chase(aim.z, at.z, soft, dt);
    const [sin, cos, up] = [Math.sin(this.yaw), Math.cos(this.yaw), Math.cos(this.pitch)];
    const [dx, dy, dz] = [sin * up, Math.sin(this.pitch), -cos * up];
    const pace = Math.hypot(this.speed.x, this.speed.z);
    const want = own ? 0 : this.back * (this.flying ? 1.55 : 1) + Math.min(pace, 60) * 0.035;
    let free = want;
    for (let d = 0.5; d <= want; d += 0.5) {
      spot.set(aim.x - dx * d, aim.y - dy * d, aim.z - dz * d);
      let blocked = spot.y < 0.3;
      if (!blocked) 
        for (const b of this.town.buildingsNear(spot.x, spot.z, 1.7)) {
          if (spot.y > b.top + 0.2) continue;
          const room = spot.y < 3.6 && this.hasPorch(b) ? 1.7 : 0.35;
          // Whoever stands under the porch already is let out of it.
          if (distanceTo(b.ring, spot.x, spot.z) < Math.min(room, Math.max(0.35, distanceTo(b.ring, at.x, at.z) - 0.2))) blocked = true;
        }
      if (blocked) {
        free = Math.max(0.9, d - 0.5);
        break;
      }
    }
    // In quickly, out slowly.
    this.now = own ? chase(this.now, 0, 8, dt) : chase(this.now, free, free < this.now ? 18 : 3, dt);
    if (free < this.now - 1.2) this.now = free + 1.2;
    camera.position.set(aim.x - dx * this.now, Math.max(0.35, aim.y - dy * this.now), aim.z - dz * this.now);
    camera.up.set(0, 1, 0);
    camera.lookAt(camera.position.x + dx, camera.position.y + dy, camera.position.z + dz);
    const fov = 58 + Math.min(1, Math.max(0, pace - 8) / 50) * 14;
    if (Math.abs(camera.fov - fov) > 0.05) {
      camera.fov = chase(camera.fov, fov, 4, dt);
      camera.updateProjectionMatrix();
    }
    return this.now;
  }
}
