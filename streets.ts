import * as THREE from "three";
import type { Aerial } from "./aerial";
import { Boxes, Quads } from "./boxes";
import { LAYERS, type Surface } from "./floor";
import { paintOf, storeysOf, type Houses } from "./houses";
import type { Level } from "./level";
import { People, type Stroll } from "./people";
import { Plants, type Species } from "./plants";
import { bump, extend, type Air } from "./shader";
import { moving, still } from "./shadows";
import { chance, distanceTo, RAIL, roadKinds, TRACK, type Building, type Town } from "./town";
import { makeVehicles } from "./vehicles";

/** One square of furnished street, in metres. */
const CELL = 128;
/** How many furnished squares are kept at most. */
const KEPT = 140;
const keyOf = (cx: number, cz: number) => (cx + 512) * 1024 + (cz + 512);

const concrete = new THREE.Color("#a9a69e");
const shade = new THREE.Color("#8d8a83");
const iron = new THREE.Color("#5c6468");
const step = new THREE.Color("#9b968c");
const tankPaint = [new THREE.Color("#17191b"), new THREE.Color("#17191b"), new THREE.Color("#2d5f8c"), new THREE.Color("#d9d6cc")];

interface Pole {
  x: number;
  z: number;
  /** Along the road. */
  dx: number;
  dz: number;
  /** Towards the middle of the road, 1 or -1 times its left side. */
  side: number;
  next: Pole | null;
  lamp: boolean;
}

interface Cell {
  cx: number;
  cz: number;
  /** What can only be seen from close by. */
  near: THREE.Group | null;
  far: THREE.Group | null;
  /** The flat trees, hidden where real ones stand. */
  flat: THREE.Object3D | null;
  /** Whoever walks here. */
  crowd: THREE.Mesh[];
}

/** Everything that stands in the streets. It is set up around the visitor, a little in every frame, and taken away behind them. */
export class Streets {
  readonly group = new THREE.Group();
  /** Told where something new stands, so that its shadow gets drawn. */
  onBuilt: (x: number, z: number) => void = () => {};
  readonly people: People;
  readonly plants: Plants;
  readonly vehicles = makeVehicles();
  /** What vehicles are painted with. */
  readonly enamel: THREE.Material;
  private readonly cells = new Map<number, Cell>();
  private seen = { x: Infinity, z: Infinity };
  private readonly houses = new Map<number, Building[]>();
  private readonly poles = new Map<number, Pole[]>();
  private readonly walks = new Map<number, Stroll[]>();
  private work: { run: Generator<void>; cell: Cell; part: "near" | "far" } | null = null;
  private readonly stone: THREE.Material;
  private readonly grille: THREE.Material;
  private readonly soot: THREE.Material;
  private readonly wire: THREE.Material;
  private readonly pool: THREE.Material;
  private readonly bulb: THREE.Material;
  private readonly tank: THREE.BufferGeometry;
  private readonly tankCoat: THREE.Material;

  constructor(
    renderer: THREE.WebGLRenderer,
    private readonly town: Town,
    private readonly aerial: Aerial,
    private readonly facades: Houses,
    private readonly air: Air,
    surface: Surface,
    private readonly level: Level,
  ) {
    this.people = new People(air, surface);
    this.plants = new Plants(renderer, air, surface, level.name === "high");
    this.enamel = extend(surface({ vertexColors: true, roughness: 0.42, metalness: 0.05, envMapIntensity: 0.9 }), air, {
      colour: "diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.36, 0.28, 0.2), falls(0.1, 0.7, vWorld.y) * 0.4);",
      // Dust dulls the lower half. Far away, paint is dull all over, so that nothing flashes as a car drives by.
      rough: "roughnessFactor = max(mix(roughnessFactor, 0.9, falls(0.1, 0.7, vWorld.y) * 0.7), 0.8 * smoothstep(18.0, 70.0, distance(vWorld, cameraPosition)));",
      // Lamps are painted in this cream, and light up at night.
      glow: "totalEmissiveRadiance += step(0.9, diffuseColor.r) * step(0.8, diffuseColor.g) * step(0.45, diffuseColor.b) * step(diffuseColor.b, 0.85) * vec3(1.4, 1.15, 0.75) * night;",
    });
    this.stone = extend(surface({ vertexColors: true, roughness: 0.86 }), air, {
      pars: bump,
      colour: /* glsl */ `
        float far = distance(vWorld, cameraPosition);
        float broad = texture2D(noiseMap, vWorld.xz * 0.19 + vWorld.y * 0.13).r;
        float fine = texture2D(noiseMap, vWorld.xy * 0.7 + vWorld.z * 0.6).g;
        diffuseColor.rgb *= 0.72 + 0.32 * broad + 0.24 * fine;`,
    });
    // Bars thinner than a pixel have to blend with what is behind them. Cut out, they would sparkle.
    this.grille = extend(surface({ map: drawGrille(), transparent: true, depthWrite: false, alphaTest: 0.06, side: THREE.DoubleSide, roughness: 0.7, metalness: 0.1 }), air);
    // Soft shade where walls meet the ground.
    this.soot = new THREE.MeshBasicMaterial({ map: drawSoot(), transparent: false, blending: THREE.CustomBlending, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, depthWrite: false, toneMapped: false });
    this.wire = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: "varying float vFar; void main() { vec4 mv = modelViewMatrix * vec4(position, 1.0); vFar = -mv.z; gl_Position = projectionMatrix * mv; }",
      // Thinner than a pixel from afar, so they fade instead.
      fragmentShader: "varying float vFar; void main() { gl_FragColor = vec4(vec3(0.045), clamp(15.0 / vFar, 0.0, 0.85)); }",
    });
    this.pool = new THREE.ShaderMaterial({
      uniforms: { night: air.night },
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: false,
      vertexShader: "varying vec2 at; void main() { at = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: "uniform float night; varying vec2 at; void main() { float r = 1.0 - min(1.0, length(at)); gl_FragColor = vec4(vec3(1.0, 0.68, 0.34) * r * r * 0.28 * smoothstep(0.25, 0.9, night), 1.0); }",
    });
    this.bulb = new THREE.ShaderMaterial({
      uniforms: { night: air.night },
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      vertexShader: /* glsl */ `
uniform float night; varying float vOn;
void main() { vOn = smoothstep(0.25, 0.9, night); vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; gl_PointSize = vOn * clamp(1500.0 / -mv.z, 4.0, 90.0); }`,
      fragmentShader: /* glsl */ `
varying float vOn;
void main() { float r = 1.0 - min(1.0, length(gl_PointCoord - 0.5) * 2.0); gl_FragColor = vec4(mix(vec3(1.0, 0.6, 0.24), vec3(1.0, 0.93, 0.8), pow(r, 5.0)) * (pow(r, 3.2) * 0.55 + pow(r, 16.0) * 1.2) * vOn, 1.0); 
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.tank = new THREE.LatheGeometry([[0, 1.28], [0.2, 1.27], [0.22, 1.18], [0.52, 1.02], [0.56, 0.95], [0.54, 0.8], [0.56, 0.65], [0.54, 0.5], [0.56, 0.35], [0.54, 0.2], [0.56, 0.05], [0.54, 0]].map(([r, y]) => new THREE.Vector2(r, y)), level.name === "high" ? 16 : 9);
    this.tankCoat = extend(surface({ roughness: 0.55 }), air);

    for (const b of town.buildings) this.into(this.houses, b.x, b.z, b);
    this.setPoles();
    this.setWalks();
  }

  private into<T>(map: Map<number, T[]>, x: number, z: number, item: T) {
    const key = keyOf(Math.floor(x / CELL), Math.floor(z / CELL));
    const list = map.get(key);
    if (list) list.push(item);
    else map.set(key, [item]);
  }

  private setPoles() {
    const taken = new Set<string>();
    this.town.roads.forEach((road, r) => {
      if (road.kind > 4 || road.kind === RAIL) return;
      const half = roadKinds[road.kind]!.half;
      const gap = road.kind < 4 ? 30 : 36;
      let left = 6 + chance(r, 5) * gap;
      let before: Pole | null = null;
      let n = 0;
      for (let i = 0; i < road.line.length - 2; i += 2) {
        const [ax, az, bx, bz] = [road.line[i]!, road.line[i + 1]!, road.line[i + 2]!, road.line[i + 3]!];
        const long = Math.hypot(bx - ax, bz - az);
        const [dx, dz] = [(bx - ax) / (long || 1), (bz - az) / (long || 1)];
        for (; left < long; left += gap) {
          const side = chance(r, 9) < 0.5 ? 1 : -1;
          const off = half + 1.25;
          const [x, z] = [ax + dx * left - dz * off * side, az + dz * left + dx * off * side];
          const spot = `${Math.round(x / 9)}/${Math.round(z / 9)}`;
          const near = this.town.nearestRoad(x, z, 12, (o) => o.kind < TRACK);
          if (taken.has(spot) || this.town.nearestBuilding(x, z, 0.4) || (near && near.away < roadKinds[near.road.kind]!.half + 0.4)) {
            before = null;
            continue;
          }
          taken.add(spot);
          const pole: Pole = { x, z, dx, dz, side: -side, next: null, lamp: road.kind < 4 ? n % 2 === 0 : n % 3 === 0 };
          n++;
          if (before) before.next = pole;
          before = pole;
          this.into(this.poles, x, z, pole);
        }
        left -= long;
      }
    });
  }

  private setWalks() {
    const { crowd } = this.level;
    this.town.roads.forEach((road, r) => {
      if (road.kind >= TRACK) return;
      const busy = road.kind < 4 ? 0.055 : 0.017;
      for (let i = 0; i < road.line.length - 2; i += 2) {
        const [ax, az, bx, bz] = [road.line[i]!, road.line[i + 1]!, road.line[i + 2]!, road.line[i + 3]!];
        const long = Math.hypot(bx - ax, bz - az);
        if (long < 14) continue;
        const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
        const mid = [(ax + bx) / 2, (az + bz) / 2] as const;
        const lively = Math.min(1, this.town.buildingsNear(mid[0], mid[1], 24).size / 7);
        const want = long * busy * lively * crowd;
        for (let k = 0; k < Math.floor(want + chance(r, i)); k++) {
          const who = chance(r * 3 + k, i + 1);
          const off = (roadKinds[road.kind]!.half + 0.55 + who * 0.7) * (chance(k, r) < 0.5 ? 1 : -1);
          const span = Math.min(long, 60);
          const at = chance(i, k + r) * (long - span);
          const p = (t: number): [number, number] => [ax + dx * t - dz * off, az + dz * t + dx * off];
          const [from, to] = [p(at + 1), p(at + span - 1)];
          // Nobody walks through a wall.
          let clear = true;
          for (let t = 0; t <= span && clear; t += 2.5) clear = !this.town.buildingAt(...p(at + t));
          if (clear) this.into(this.walks, (from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { from, to, who });
        }
      }
    });
  }

  /**
   * Streets behind the visitor are only hidden. Deleting shapes makes some
   * graphics drivers stop and wait, for up to a second, so that is left for the
   * rare walk that has seen more than a device should hold.
   */
  private hideAndSeek(x: number, z: number) {
    const { near, far } = this.level;
    let full = 0;
    for (const cell of this.cells.values()) {
      const d = this.away(cell, x, z);
      if (cell.near) {
        full++;
        cell.near.visible = d < near + 40;
        for (const mesh of cell.crowd) mesh.visible = cell.near.visible;
        if (cell.flat) cell.flat.visible = !cell.near.visible;
      }
      if (cell.far) cell.far.visible = d < far + 60;
    }
    if (full <= KEPT) return;
    const behind = [...this.cells.values()].filter((c) => c.near && !c.near.visible).sort((a, b) => this.away(b, x, z) - this.away(a, x, z));
    for (const cell of behind.slice(0, KEPT / 3)) {
      this.drop(cell.near!);
      cell.crowd.forEach((mesh) => this.drop(mesh));
      cell.near = null;
      cell.crowd = [];
    }
  }

  private away({ cx, cz }: { cx: number; cz: number }, x: number, z: number) {
    return Math.hypot(Math.max(Math.abs((cx + 0.5) * CELL - x) - CELL / 2, 0), Math.max(Math.abs((cz + 0.5) * CELL - z) - CELL / 2, 0));
  }

  /** Looks at once which streets are still wanted, because the distances have changed. */
  again() {
    this.seen = { x: Infinity, z: Infinity };
  }

  /** Works for a few milliseconds at most. */
  update(x: number, z: number, budget: number) {
    if (Math.hypot(x - this.seen.x, z - this.seen.z) > 12) {
      this.seen = { x, z };
      this.hideAndSeek(x, z);
    }
    const until = performance.now() + budget;
    do {
      if (!this.work && !this.pickWork(x, z)) return true;
      const { work } = this;
      if (work && work.run.next().done) this.work = null;
    } while (performance.now() < until);
    return false;
  }

  private pickWork(x: number, z: number) {
    const { near, far } = this.level;
    let best: { cell: Cell; part: "near" | "far" } | null = null;
    let least = Infinity;
    const [mx, mz] = [Math.floor(x / CELL), Math.floor(z / CELL)];
    const span = Math.ceil(far / CELL);
    for (let cx = mx - span; cx <= mx + span; cx++)
      for (let cz = mz - span; cz <= mz + span; cz++) {
        const d = this.away({ cx, cz }, x, z);
        if (d > far) continue;
        const key = keyOf(cx, cz);
        let cell = this.cells.get(key);
        if (!cell) this.cells.set(key, (cell = { cx, cz, near: null, far: null, flat: null, crowd: [] }));
        const part = !cell.near && d < near ? "near" : !cell.far ? "far" : null;
        // Close by comes first, then the rest from the inside out.
        const rank = part === "near" ? d : d + near;
        if (part && rank < least) [best, least] = [{ cell, part }, rank];
      }
    if (!best) return false;
    const { cell, part } = best;
    this.work = { cell, part, run: part === "near" ? this.furnish(cell) : this.sketch(cell) };
    return true;
  }

  private drop(group: THREE.Object3D) {
    group.traverse((o) => {
      if (o instanceof THREE.InstancedMesh) o.dispose();
      // Shapes that many cells share stay.
      if ((o instanceof THREE.Mesh || o instanceof THREE.Line || o instanceof THREE.Points) && !o.userData.shared) o.geometry.dispose();
    });
    group.removeFromParent();
  }

  /** Where plants stand in a cell. The photo from above decides. */
  private garden(cx: number, cz: number) {
    const list: { kind: Species; x: number; z: number; size: number; tint: number }[] = [];
    const { town, aerial } = this;
    const [x0, z0] = [cx * CELL, cz * CELL];
    for (const [x, z] of town.trees) if (x >= x0 && x < x0 + CELL && z >= z0 && z < z0 + CELL) list.push({ kind: "tree", x, z, size: 1.1, tint: chance(x, z) });
    const gap = 7.2;
    const share = 0.55 + 0.45 * this.level.crowd;
    for (let i = 0; i < CELL / gap; i++)
      for (let k = 0; k < CELL / gap; k++) {
        const [sx, sz] = [cx * 211 + i, cz * 197 + k];
        const x = x0 + (i + 0.1 + chance(sx, sz) * 0.8) * gap;
        const z = z0 + (k + 0.1 + chance(sz, sx + 1) * 0.8) * gap;
        const green = aerial.greenAt(x, z) ?? 0.24;
        const roll = chance(sx + 5, sz + 9);
        if (roll > green * 0.78 * share) continue;
        const pick = chance(sx + 2, sz + 4);
        const kind: Species = green > 0.75 ? (pick < 0.7 ? "tree" : pick < 0.79 ? "palm" : "bush") : pick < 0.42 ? "tree" : pick < 0.5 ? "palm" : "bush";
        if (!town.isFree(x, z, kind === "bush" ? 0.9 : 1.5)) continue;
        list.push({ kind, x, z, size: 0.62 + chance(sz + 3, sx) * 0.72, tint: chance(sx, sz + 7) });
      }
    return list;
  }

  /** From far away: water tanks on the roofs, and flat trees. */
  private *sketch(cell: Cell): Generator<void> {
    const group = new THREE.Group();
    const { cx, cz } = cell;
    const [mx, mz] = [(cx + 0.5) * CELL, (cz + 0.5) * CELL];
    const tanks: { b: Building; x: number; z: number; paint: THREE.Color; size: number }[] = [];
    const rooms = new Boxes();
    for (const b of this.houses.get(keyOf(cx, cz)) ?? []) {
      if (b.size < 34 || b.top < 2.8) continue;
      const roll = chance(b.x + 3, b.z);
      const front = this.town.frontOf(b);
      const [rx, rz] = front ? [front.rx, front.rz] : [1, 0];
      if (b.size > 70 && storeysOf(b.top) > 1 && roll < 0.75) {
        // The room at the top of the stairs.
        const [x, z] = [b.x - rx * 1.1, b.z - rz * 1.1];
        if ([[-1.7, -1.7], [1.7, -1.7], [1.7, 1.7], [-1.7, 1.7]].every(([a, c]) => distanceTo(b.ring, x + a!, z + c!) === 0)) {
          rooms.box(x, b.top, z, 2.7, 2.25, 2.7, rx, rz, paintOf(b));
          rooms.box(x, b.top + 2.25, z, 3.05, 0.12, 3.05, rx, rz, concrete);
          tanks.push({ b, x, z, paint: tankPaint[Math.floor(roll * 97) % 4]!, size: 0.95 });
          continue;
        }
      }
      const [x, z] = [b.x + rx * (roll - 0.5) * 3, b.z + rz * (roll - 0.5) * 3];
      if (distanceTo(b.ring, x, z) === 0 && roll < 0.86) tanks.push({ b, x, z, paint: tankPaint[Math.floor(roll * 97) % 4]!, size: 0.85 + roll * 0.3 });
    }
    if (tanks.length) {
      const mesh = new THREE.InstancedMesh(this.tank, this.tankCoat, tanks.length);
      mesh.userData.shared = true;
      const m = new THREE.Matrix4();
      tanks.forEach(({ b, x, z, paint, size }, i) => {
        const high = b.top + (size === 0.95 ? 2.37 : 0.25);
        mesh.setMatrixAt(i, m.makeScale(size, size, size).setPosition(x, high, z));
        mesh.setColorAt(i, paint);
      });
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(mx, 8, mz), CELL * 0.8);
      group.add(mesh);
    }
    if (!rooms.empty) group.add(rooms.build(this.stone));
    yield;
    const plants = this.garden(cx, cz);
    if (plants.length) {
      const g = this.plants.farShape.clone();
      g.setAttribute("kind", new THREE.InstancedBufferAttribute(new Float32Array(plants.map((p) => (p.kind === "tree" ? 0 : p.kind === "palm" ? 1 : 2))), 1));
      const flat = new THREE.InstancedMesh(g, this.plants.farMaterial, plants.length);
      this.plantInto(flat, plants);
      flat.boundingSphere = new THREE.Sphere(new THREE.Vector3(mx, 5, mz), CELL * 0.8);
      flat.visible = !cell.near;
      cell.flat = flat;
      group.add(flat);
    }
    cell.far = group;
    this.group.add(still(group));
    this.onBuilt(mx, mz);
  }

  private plantInto(mesh: THREE.InstancedMesh, plants: { x: number; z: number; size: number; tint: number }[]) {
    const m = new THREE.Matrix4();
    const turn = new THREE.Quaternion();
    const at = new THREE.Vector3();
    const size = new THREE.Vector3();
    const colour = new THREE.Color();
    plants.forEach((p, i) => {
      turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, p.tint * 37);
      mesh.setMatrixAt(i, m.compose(at.set(p.x, 0, p.z), turn, size.set(p.size, p.size * (0.9 + p.tint * 0.25), p.size)));
      const light = 0.85 + p.tint * 0.5;
      mesh.setColorAt(i, colour.setRGB(light * (0.92 + ((p.tint * 7) % 1) * 0.34), light, light * 0.85));
    });
  }

  /** From close by: all that one would walk past. */
  private *furnish(cell: Cell): Generator<void> {
    const group = new THREE.Group();
    const { cx, cz } = cell;
    const { town, level } = this;
    const [x0, z0] = [cx * CELL, cz * CELL];
    const around = new THREE.Sphere(new THREE.Vector3(x0 + CELL / 2, 5, z0 + CELL / 2), CELL * 0.85);
    const solid = new Boxes();
    const bars = new Quads();
    const soot = new Quads();
    let n = 0;
    for (const b of this.houses.get(keyOf(cx, cz)) ?? []) {
      this.dress(b, solid, bars, soot);
      if (++n % 6 === 0) yield;
    }
    yield;

    /* Poles, lamps and the cables between them. */
    const wires: number[] = [];
    const sag = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, drop: number) => {
      const parts = 7;
      for (let i = 0; i < parts; i++)
        for (const t of [i / parts, (i + 1) / parts]) wires.push(ax + (bx - ax) * t, ay + (by - ay) * t - drop * 4 * t * (1 - t), az + (bz - az) * t);
    };
    const lights: number[] = [];
    const pools = new Quads();
    for (const p of this.poles.get(keyOf(cx, cz)) ?? []) {
      const [ox, oz] = [-p.dz * p.side, p.dx * p.side];
      solid.box(p.x, 0, p.z, 0.3, 8.3, 0.26, p.dx, p.dz, concrete, 0.6);
      solid.box(p.x, 7.75, p.z, 1.5, 0.09, 0.09, ox, oz, iron);
      solid.box(p.x + ox * 0.12, 5.1, p.z + oz * 0.12, 0.34, 0.5, 0.24, p.dx, p.dz, shade);
      for (const k of [-0.65, 0, 0.65]) solid.box(p.x + ox * k, 7.84, p.z + oz * k, 0.07, 0.17, 0.07, p.dx, p.dz, new THREE.Color("#5b2f22"));
      if (p.next) {
        for (const k of [-0.65, 0, 0.65]) sag(p.x + ox * k, 8.0, p.z + oz * k, p.next.x + ox * k, 8.0, p.next.z + oz * k, 0.55);
        for (const y of [6.2, 6.05, 5.8]) sag(p.x, y, p.z, p.next.x, y - 0.1, p.next.z, 0.7 + (6.3 - y));
      }
      const home = town.nearestBuilding(p.x, p.z, 15);
      const front = home && town.frontOf(home);
      if (home && front && home.top > 2.8) sag(p.x, 6.1, p.z, front.x + front.rx * front.long * 0.4, Math.min(home.top - 0.2, 5.2), front.z + front.rz * front.long * 0.4, 0.5);
      if (p.lamp) {
        solid.box(p.x + ox * 0.75, 6.75, p.z + oz * 0.75, 1.5, 0.06, 0.06, ox, oz, iron);
        solid.box(p.x + ox * 1.6, 6.68, p.z + oz * 1.6, 0.6, 0.1, 0.24, ox, oz, new THREE.Color("#d7d9d6"));
        const [lx, lz] = [p.x + ox * 1.6, p.z + oz * 1.6];
        lights.push(lx, 6.62, lz);
        pools.add([[lx - 9, 0.02, lz + 9], [lx + 9, 0.02, lz + 9], [lx + 9, 0.02, lz - 9], [lx - 9, 0.02, lz - 9]], [0, 1, 0], 1, 1);
      }
    }
    yield;
    if (!solid.empty) group.add(solid.build(this.stone));
    if (!bars.empty) {
      const mesh = bars.build(this.grille);
      mesh.castShadow = level.name !== "low";
      group.add(mesh);
    }
    if (!soot.empty) {
      const mesh = soot.build(this.soot);
      mesh.renderOrder = LAYERS.soot;
      group.add(mesh);
    }
    if (wires.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(wires, 3));
      group.add(new THREE.LineSegments(g, this.wire));
    }
    if (lights.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.Float32BufferAttribute(lights, 3));
      group.add(new THREE.Points(g, this.bulb));
      const mesh = pools.build(this.pool);
      mesh.renderOrder = LAYERS.light;
      group.add(mesh);
    }
    yield;

    /* Plants. */
    const plants = this.garden(cx, cz);
    yield;
    const grass: typeof plants = [];
    if (level.name !== "low")
      for (let i = 0; i < 1100 * level.crowd; i++) {
        const [x, z] = [x0 + chance(cx * 91 + i, cz) * CELL, z0 + chance(cz * 77 + i, cx + 3) * CELL];
        if ((this.aerial.greenAt(x, z) ?? 0) < 0.3 || !town.isFree(x, z, 0.4)) continue;
        grass.push({ kind: "tuft", x, z, size: 0.7 + chance(i, cx) * 0.9, tint: chance(i, cz) });
        if (i % 90 === 0) yield;
      }
    for (const kind of ["tree", "palm", "bush", "tuft"] as const) {
      const mine = kind === "tuft" ? grass : plants.filter((p) => p.kind === kind);
      if (!mine.length) continue;
      const mesh = new THREE.InstancedMesh(this.plants.shapes[kind], this.plants.material, mine.length);
      mesh.userData.shared = true;
      this.plantInto(mesh, mine);
      mesh.castShadow = kind !== "tuft";
      mesh.receiveShadow = true;
      mesh.boundingSphere = around;
      group.add(mesh);
      yield;
    }

    /* Parked by the road. */
    const parked: { kind: "auto" | "bike" | "car"; m: THREE.Matrix4 }[] = [];
    for (const b of this.houses.get(keyOf(cx, cz)) ?? []) {
      const front = town.frontOf(b);
      const roll = chance(b.x * 2, b.z * 3);
      if (!front || front.long < 4.5 || roll > (this.facades.isShop(b) ? 0.62 : 0.24) * (0.4 + 0.6 * level.crowd)) continue;
      const kind = roll * 100 - Math.floor(roll * 100) < 0.66 ? "bike" : roll * 10 - Math.floor(roll * 10) < 0.6 ? "auto" : "car";
      const [along, out] = [0.2 + chance(b.z, b.x) * 0.6, kind === "bike" ? 1.6 : 1.9];
      const [x, z] = [front.x + front.rx * front.long * along + front.nx * out, front.z + front.rz * front.long * along + front.nz * out];
      const road = town.nearestRoad(x, z, 12, (r) => r.kind < TRACK);
      if (town.nearestBuilding(x, z, kind === "bike" ? 0.6 : 0.95) || (road && road.away < roadKinds[road.road.kind]!.half * 0.75)) continue;
      const turn = Math.atan2(-front.rz, front.rx) + (kind === "bike" ? Math.PI / 2 + (roll - 0.3) * 0.5 : roll < 0.3 ? Math.PI : 0);
      parked.push({ kind, m: new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z) });
    }
    for (const kind of ["auto", "bike", "car"] as const) {
      const mine = parked.filter((p) => p.kind === kind);
      if (!mine.length) continue;
      const mesh = new THREE.InstancedMesh(this.vehicles[kind], this.enamel, mine.length);
      mesh.userData.shared = true;
      mine.forEach((p, i) => mesh.setMatrixAt(i, p.m));
      mesh.castShadow = mesh.receiveShadow = true;
      mesh.boundingSphere = around;
      group.add(mesh);
    }

    const walks = this.walks.get(keyOf(cx, cz));
    if (walks) cell.crowd = this.people.crowd(walks, around.center.x, around.center.z, CELL * 1.2);
    cell.crowd.forEach(moving);

    cell.near = group;
    if (cell.flat) cell.flat.visible = false;
    this.group.add(still(group), ...cell.crowd);
    this.onBuilt(around.center.x, around.center.z);
  }

  /** Balconies, ledges, steps, railings and the shade at the foot of the walls. */
  private dress(b: Building, solid: Boxes, bars: Quads, soot: Quads) {
    const { ring } = b;
    for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
      const [ax, az, bx, bz] = [ring[j]!, ring[j + 1]!, ring[i]!, ring[i + 1]!];
      const long = Math.hypot(bx - ax, bz - az);
      if (long < 0.5) continue;
      const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
      const out = Math.min(1.7, 0.5 + b.top * 0.16);
      const [nx, nz] = [dz * out, -dx * out];
      const e = out * 0.45;
      soot.add([[ax, 0, az], [bx, 0, bz], [bx + nx + dx * e, 0, bz + nz + dz * e], [ax + nx - dx * e, 0, az + nz - dz * e]], [0, 1, 0], 1, 1);
    }
    const front = this.town.frontOf(b);
    if (!front || b.top < 2.5 || front.long < 2.4) return;
    const { x, z, rx, rz, nx, nz, long } = front;
    const storeys = storeysOf(b.top);
    const high = b.top / storeys;
    const paint = paintOf(b);
    const roll = chance(b.x + 7, b.z + 2);
    const at = (along: number, out: number): [number, number] => [x + rx * along + nx * out, z + rz * along + nz * out];
    const shop = this.facades.isShop(b);
    const free = this.town.nearestRoad(...at(long / 2, 1), 5, (r) => r.kind < TRACK);
    const room = free ? free.away - roadKinds[free.road.kind]!.half : 3;

    // A plinth to step up on, and a slab over the ground floor that keeps the sun off.
    if (room > -0.4) solid.box(...pair(at(long / 2, 0.22), 0), long, 0.13, 0.54, rx, rz, step);
    const deep = shop ? 1.15 : 0.55;
    if (shop || roll < 0.6) solid.box(...pair(at(long / 2, deep / 2 - 0.03), Math.min(high - 0.2, shop ? 2.72 : 2.5)), Math.max(1, long - 0.1), 0.1, deep + 0.06, rx, rz, concrete);

    for (let s = 1; s < storeys; s++) {
      const y = s * high;
      const wide = roll < 0.35 ? long - 0.2 : Math.min(long - 0.3, Math.max(2.6, long * 0.55));
      const middle = roll < 0.35 ? long / 2 : roll < 0.68 ? wide / 2 + 0.15 : long - wide / 2 - 0.15;
      if (roll > 0.86 || wide < 1.8) continue;
      const out = 1.1;
      solid.box(...pair(at(middle, out / 2 - 0.03), y - 0.12), wide, 0.14, out + 0.06, rx, rz, concrete);
      if ((roll * 53) % 1 < 0.42) {
        // A plastered parapet.
        solid.box(...pair(at(middle, out - 0.06), y + 0.02), wide, 0.86, 0.11, rx, rz, paint);
        solid.box(...pair(at(middle, out - 0.06), y + 0.88), wide + 0.06, 0.07, 0.2, rx, rz, concrete);
        for (const end of [-1, 1]) solid.box(...pair(at(middle + (end * (wide - 0.11)) / 2, out / 2), y + 0.02), 0.11, 0.86, out - 0.1, rx, rz, paint);
      } else {
        // An iron railing.
        const rail = (a: [number, number], c: [number, number], n: [number, number]) => {
          const wideness = Math.hypot(c[0] - a[0], c[1] - a[1]);
          bars.add([[a[0], y + 0.02, a[1]], [c[0], y + 0.02, c[1]], [c[0], y + 0.98, c[1]], [a[0], y + 0.98, a[1]]], [n[0], 0, n[1]], wideness / 0.96, 1);
        };
        const [l, r] = [middle - wide / 2 + 0.05, middle + wide / 2 - 0.05];
        rail(at(l, out - 0.05), at(r, out - 0.05), [nx, nz]);
        rail(at(l, 0), at(l, out - 0.05), [-rx, -rz]);
        rail(at(r, out - 0.05), at(r, 0), [rx, rz]);
        solid.box(...pair(at(middle, out - 0.05), y + 0.97), wide, 0.05, 0.06, rx, rz, iron);
      }
      if ((roll * 31) % 1 < 0.5) for (const end of [0.08, long - 0.08]) if (s === 1 && wide > long - 0.4) solid.box(...pair(at(end, out - 0.12), 0), 0.24, y - 0.1, 0.24, rx, rz, paint);
    }
    // Rain pipe.
    if (roll > 0.3) solid.box(...pair(at(0.12, 0.06), 0.1), 0.09, b.top, 0.09, rx, rz, new THREE.Color("#c8c6bd"));
  }

  /** One of everything, so that each kind of thing meets the graphics card before the walk starts. */
  samples() {
    const group = new THREE.Group();
    const one = [{ x: 0, z: 0, size: 1, tint: 0.5 }];
    const many = (g: THREE.BufferGeometry, m: THREE.Material, coloured: boolean) => {
      const mesh = new THREE.InstancedMesh(g, m, 1);
      if (coloured) this.plantInto(mesh, one);
      else mesh.setMatrixAt(0, new THREE.Matrix4());
      mesh.castShadow = mesh.receiveShadow = true;
      group.add(mesh);
    };
    many(this.plants.shapes.tree, this.plants.material, true);
    const flat = this.plants.farShape.clone();
    flat.setAttribute("kind", new THREE.InstancedBufferAttribute(new Float32Array(1), 1));
    many(flat, this.plants.farMaterial, true);
    many(this.tank, this.tankCoat, true);
    many(this.vehicles.bike, this.enamel, false);
    const single = new THREE.Mesh(this.vehicles.bike, this.enamel);
    single.castShadow = single.receiveShadow = true;
    const solid = new Boxes();
    solid.box(0, 0, 0, 1, 1, 1, 1, 0, concrete);
    const quad = () => {
      const q = new Quads();
      q.add([[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0]], [0, 0, 1], 1, 1);
      return q;
    };
    const rail = quad().build(this.grille);
    rail.castShadow = true;
    const dot = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0, 1, 1, 1], 3));
    group.add(single, solid.build(this.stone), rail, quad().build(this.soot), quad().build(this.pool), new THREE.LineSegments(dot, this.wire), new THREE.Points(dot, this.bulb), ...this.people.crowd([{ from: [0, 0], to: [4, 0], who: 0.1 }, { from: [0, 0], to: [4, 0], who: 0.05 }], 0, 0, 50));
    group.traverse((o) => (o.frustumCulled = false));
    return group;
  }

  dispose() {
    for (const cell of this.cells.values()) {
      if (cell.near) this.drop(cell.near);
      cell.crowd.forEach((mesh) => this.drop(mesh));
      if (cell.far) this.drop(cell.far);
    }
    this.people.dispose();
    this.plants.dispose();
    this.tank.dispose();
    Object.values(this.vehicles).forEach((g) => g.dispose());
    for (const m of [this.enamel, this.stone, this.grille, this.soot, this.wire, this.pool, this.bulb, this.tankCoat]) {
      (m as THREE.MeshBasicMaterial).map?.dispose();
      m.dispose();
    }
  }
}

const pair = ([x, z]: [number, number], y: number): [number, number, number] => [x, y, z];

function picture(size: number, draw: (pen: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  draw(canvas.getContext("2d")!);
  const map = new THREE.CanvasTexture(canvas);
  map.wrapS = THREE.RepeatWrapping;
  map.anisotropy = 4;
  return map;
}

/** An iron railing, one metre wide, that repeats. */
function drawGrille() {
  const map = picture(128, (pen) => {
    pen.strokeStyle = "#3a4347";
    pen.lineWidth = 5;
    for (let x = 8; x < 128; x += 16) {
      pen.beginPath();
      pen.moveTo(x, 0);
      pen.lineTo(x, 128);
      pen.stroke();
    }
    pen.lineWidth = 6;
    for (const y of [4, 34, 108]) {
      pen.beginPath();
      pen.moveTo(0, y);
      pen.lineTo(128, y);
      pen.stroke();
    }
    pen.lineWidth = 4;
    for (const x of [32, 96]) {
      pen.beginPath();
      pen.arc(x, 71, 21, 0, Math.PI * 2);
      pen.stroke();
    }
  });
  map.colorSpace = THREE.SRGBColorSpace;
  return map;
}

/** Dark at the wall, clear further out. The ground is multiplied by it. */
function drawSoot() {
  return picture(64, (pen) => {
    const fade = pen.createLinearGradient(0, 64, 0, 0);
    fade.addColorStop(0, "#5f5b57");
    fade.addColorStop(0.25, "#8f8b87");
    fade.addColorStop(0.6, "#d3d1cf");
    fade.addColorStop(1, "#ffffff");
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 64, 64);
  });
}
