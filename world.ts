import * as THREE from "three";
import { makeScout } from "../three/scout";
import { disposeAll } from "../three/parts";
import { Aerial } from "./aerial";
import { Controls } from "./controls";
import { Floor, type Surface } from "./floor";
import { Houses } from "./houses";
import { makeJetpack } from "./jetpack";
import { levelFor, tooMuch, type Level } from "./level";
import { Look } from "./look";
import { shopSizes } from "../../data/shop";
import type { ShopLook } from "../plan/types";
import { Marks, type Stand } from "./marks";
import { Paths, type Way } from "./paths";
import { house, type Housed, type Spot } from "./places";
import { extend, makeNoise, type Air } from "./shader";
import { moving, Shadows } from "./shadows";
import { Signs } from "./signs";
import { Sky, type Hour } from "./sky";
import { Streets } from "./streets";
import { PATH, wallOf, type Building, type Town, type Wall } from "./town";
import { Traffic } from "./traffic";
import { Walker } from "./walker";

/** What the page is told, several times a second. */
export interface Now {
  x: number;
  y: number;
  z: number;
  /** Radians, 0 is north, clockwise. */
  heading: number;
  yaw: number;
  pace: number;
  flying: boolean;
  aloft: boolean;
  following: boolean;
  edge: boolean;
  road: string | null;
  /** Through Scout's eyes. */
  eyes: boolean;
  /** Metres left on the way to where Scout is going. */
  left: number | null;
}

export interface WorldEvents {
  onProgress: (done: number) => void;
  onNow: (now: Now) => void;
  /** Scout has reached the end of the way it followed. */
  onArrive: () => void;
  /** A board or a mark was tapped, or nothing. */
  onPick: (key: string | null) => void;
  /** The visitor's own shop was tapped. */
  onOwn: () => void;
  /** While a shop is being placed: the ground or a wall was tapped. */
  onStand: (at: Stand) => void;
  onFail: () => void;
}

export interface WorldStart {
  /** Where the visit begins: in the street closest to this. */
  x: number;
  z: number;
  hour: Hour;
  spots: Spot[];
  /** The visitor's own shop. */
  shop: { x: number; z: number; look: ShopLook } | null;
  /** Begin high above the town and come down to Scout. */
  descend?: boolean;
  /** Overrides what the device would get. */
  level?: Level["name"];
  tune?: Partial<Level>;
}

/** Closer than this, nothing is drawn. The more, the better far things are told apart. */
const NEAREST = 0.2;
/** From this roughness on, a surface mirrors nothing. */
const MATTE = 0.7;

const rest = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

export async function createWorld(container: HTMLElement, town: Town, start: WorldStart, events: WorldEvents, signal: AbortSignal) {
  const level = { ...(await levelFor(start.level)), ...start.tune };
  if (signal.aborted) return;
  const renderer = new THREE.WebGLRenderer({ antialias: !level.effects, powerPreference: "high-performance", stencil: false });
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;
  const canvas = renderer.domElement;
  canvas.className = "block size-full";
  canvas.setAttribute("aria-hidden", "true");

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(58, 1, NEAREST, 9000);
  const air: Air = {
    noiseMap: { value: makeNoise() },
    time: { value: 0 },
    night: { value: 0 },
    sunWay: { value: new THREE.Vector3(0, 1, 0) },
    sunGlow: { value: new THREE.Color() },
    hazeTint: { value: new THREE.Color() },
    hazeDense: { value: 0.0006 },
  };
  /** Earth, tar, leaves and plaster mirror nothing. Lit plainly they cost half as much, and they can never glare. */
  const surface: Surface = ({ roughness = 1, metalness = 0, envMapIntensity = 1, ...common }) =>
    roughness >= MATTE ? new THREE.MeshLambertMaterial({ envMapIntensity, ...common }) : new THREE.MeshStandardMaterial({ roughness, metalness, envMapIntensity, ...common });

  let eased = 0;
  const look = new Look(renderer, scene, camera, level.dpr, level.effects, level.smooth, () => {
    // The processor cannot keep up. Fewer streets are furnished far away, where the haze hides most of it.
    if (eased++ > 2) return;
    if (!start.level) tooMuch(level);
    level.near = Math.max(80, level.near * 0.75);
    level.far = Math.max(280, level.far * 0.75);
    streets.again();
  });
  const sky = new Sky(scene, air, renderer, level.name !== "low");
  sky.set(start.hour, true);
  const shadows = new Shadows(scene, sky.sun, level.shadow, level.reach);

  const aerial = new Aerial(renderer, town.ground, level.wide, level.close, renderer.capabilities.getMaxAnisotropy() >= 8 ? 8 : 4);
  const floor = new Floor(town, aerial, air, surface);
  const houses = new Houses(town, air, aerial, surface);
  let places: Housed[] = house(town, start.spots);
  houses.setShops(places.flatMap((p) => (p.building ? [p.building] : [])));
  scene.add(floor.group, houses.group);

  let shut = () => {};
  const close = () => {
    aerial.dispose();
    floor.dispose();
    houses.dispose();
    shut();
    shadows.dispose();
    sky.dispose();
    look.dispose();
    disposeAll(scene);
    air.noiseMap.value.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    canvas.remove();
  };

  const photo = aerial.open();
  let shown = 0;
  let since = performance.now();
  for (const done of houses.build()) {
    shown = done;
    if (performance.now() - since < 24) continue;
    events.onProgress(0.1 + shown * 0.4);
    await rest();
    if (signal.aborted) return close();
    since = performance.now();
  }
  const paths = new Paths(town);
  const streets = new Streets(renderer, town, aerial, houses, air, surface, level);
  const signs = new Signs(air, surface, level.name === "low" ? 110 : 190);
  const marks = new Marks(air, surface);
  const traffic = new Traffic(paths, streets.vehicles, streets.enamel, Math.round(24 * level.crowd), Math.min(260, level.far * 0.6));
  scene.add(streets.group, signs.group, marks.group, moving(traffic.group));
  streets.onBuilt = signs.onHung = (x, z) => {
    if (shadows.covers(x, z, 30)) shadows.changed();
  };
  shut = () => {
    streets.dispose();
    signs.dispose();
    marks.dispose();
  };
  /** The way that is painted on the road. */
  let line: Float32Array | null = null;
  const paintWay = (next: Float32Array | null) => {
    line = next;
    marks.guide(next);
  };
  const setPlaces = (spots: Spot[]) => {
    places = house(town, spots);
    signs.set(places);
    marks.set(places);
  };
  setPlaces(start.spots);

  /** A shop at this place in a wall. The spot lies just outside, so the same house is found again. */
  const inWall = (building: Building, wall: Wall, x: number, z: number): Stand => {
    const along = Math.max(1, Math.min(wall.long - 1, (x - wall.x) * wall.rx + (z - wall.z) * wall.rz));
    return { x: wall.x + wall.rx * along + wall.nx * 0.5, z: wall.z + wall.rz * along + wall.nz * 0.5, wall, along, top: building.top, turn: null };
  };
  const closestWall = (building: Building, x: number, z: number) => {
    let wall: Wall | null = null;
    let least = Infinity;
    for (let i = 0; i < building.ring.length; i += 2) {
      const w = wallOf(building, i);
      if (w.long < 2) continue;
      const along = Math.max(0, Math.min(w.long, (x - w.x) * w.rx + (z - w.z) * w.rz));
      const away = Math.hypot(w.x + w.rx * along - x, w.z + w.rz * along - z);
      if (away < least) [wall, least] = [w, away];
    }
    return wall;
  };
  /** By itself, facing `turn` degrees from north, or the street if nobody has turned it. */
  const byItself = (x: number, z: number, turn: number | null): Stand => {
    if (turn === null) {
      const road = town.nearestRoad(x, z, 60, (r) => r.kind < PATH);
      turn = road && road.away > 0.5 ? Math.round(THREE.MathUtils.radToDeg(Math.atan2(road.x - x, z - road.z))) : 0;
    }
    return { x, z, wall: null, along: 0, top: 3.9, turn };
  };
  /** Where a shop at this spot stands: as it was turned by hand, or in the wall of the closest house. */
  function standAt(x: number, z: number, turn: number | null): Stand {
    if (turn !== null) return byItself(x, z, turn);
    const building = town.buildingAt(x, z) ?? town.nearestBuilding(x, z, 14);
    const wall = building && (town.buildingAt(x, z) === building ? town.frontOf(building) : closestWall(building, x, z));
    return building && wall ? inWall(building, wall, x, z) : byItself(x, z, null);
  }
  /** What a look from `from` along `way` meets first: a house, or the ground. */
  function meet(from: THREE.Vector3, way: THREE.Vector3, far: number): Stand | null {
    const towards = Math.round(THREE.MathUtils.radToDeg(Math.atan2(-way.x, way.z)));
    let inside = town.buildingAt(from.x, from.z) !== null;
    for (let t = 0; t < far; t += 0.35) {
      const [x, y, z] = [from.x + way.x * t, from.y + way.y * t, from.z + way.z * t];
      const building = town.buildingAt(x, z);
      if (building && y < building.top + 0.6) {
        if (inside) continue;
        const wall = closestWall(building, x, z);
        if (wall) return inWall(building, wall, x, z);
      } else inside = false;
      if (y <= 0) return byItself(x, z, towards);
    }
    return null;
  }
  const walker = new Walker(town, town.reach - 420, (b) => houses.isShop(b));
  let shop: { x: number; z: number } | null = null;
  const setShop = (at: Stand | null, look: ShopLook) => {
    shop = at && { x: at.x, z: at.z };
    if (at) marks.open(at, look);
    else marks.close();
    shadows.changed();
    // Scout walks around a shop that stands by itself.
    const size = shopSizes[look.size];
    walker.shop = at && !at.wall ? { x: at.x, z: at.z, turn: THREE.MathUtils.degToRad(at.turn ?? 0), wide: size.wide, deep: size.deep } : null;
  };
  if (start.shop) setShop(standAt(start.shop.x, start.shop.z, start.shop.look.turn), start.shop.look);

  /* Scout, with a coat that takes the light of the sky and a soft rim around it. */
  const coat = extend(surface({ vertexColors: true, roughness: 0.44, metalness: 0.05 }), air, {
    uniforms: { rim: air.hazeTint },
    pars: "uniform vec3 rim;",
    glow: "totalEmissiveRadiance += rim * pow(1.0 - max(dot(normalize(vViewPosition), normal), 0.0), 3.0) * 0.2;",
  });
  const scout = makeScout(coat);
  const jetpack = makeJetpack(air, coat, surface);
  scout.body.add(jetpack.group);
  scene.add(moving(scout.group));

  /** Stands Scout in the street in front of a spot, looking along it. */
  const visit = (x: number, z: number, turn: number | null) => {
    const to = standAt(x, z, turn);
    const faces = to.wall ? { x: to.wall.nx, z: to.wall.nz } : { x: Math.sin(THREE.MathUtils.degToRad(to.turn!)), z: -Math.cos(THREE.MathUtils.degToRad(to.turn!)) };
    const road = town.nearestRoad(to.x, to.z, 160, (r) => r.kind < PATH) ?? town.nearestRoad(to.x, to.z, 160);
    if (!road) return walker.put(x, z, 0);
    // Somewhere along the road that shows the front of the place, with room behind for the camera.
    let best = { x: road.x, z: road.z, rank: -Infinity };
    for (const step of [6, -6, 10, -10, 0, 15, -15]) {
      const [px, pz] = [road.x + road.dx * step, road.z + road.dz * step];
      if (town.buildingAt(px, pz)) continue;
      const far = Math.hypot(to.x - px, to.z - pz) || 1;
      const [ux, uz] = [(to.x - px) / far, (to.z - pz) / far];
      const facing = -(ux * faces.x + uz * faces.z);
      let room = 0;
      while (room < 8 && !town.nearestBuilding(px - ux * (room + 1), pz - uz * (room + 1), 1.4)) room++;
      const rank = (town.isOpen(px, pz, to.x, to.z) ? 6 : 0) + Math.min(facing, 0.85) * 5 + room * 0.7 - Math.abs(far - 11) * 0.25;
      if (rank > best.rank) best = { x: px, z: pz, rank };
    }
    walker.put(best.x, best.z, Math.atan2(to.x - best.x, best.z - to.z));
  };
  visit(start.x, start.z, start.shop?.look.turn ?? null);

  const resize = () => {
    look.size(Math.max(1, container.clientWidth), Math.max(1, container.clientHeight));
    marks.resize(Math.max(1, container.clientHeight));
    // A new size empties the picture. It is filled again before anyone sees it.
    if (ready) draw();
  };
  let ready = false;
  resize();

  const drift = new THREE.Vector3();
  const middle = new THREE.Vector3();
  let time = 0;
  let told = 0;
  let turned = 0;
  let going = false;
  let coming = start.descend ? 0 : 1;
  const [above, below] = [new THREE.Vector3(), new THREE.Quaternion()];
  const downwards = new THREE.Object3D();

  function step(dt: number) {
    time += dt;
    air.time.value = time;
    controls.update(dt);
    walker.update(dt);
    const { at, speed } = walker;
    if (going && !walker.following) {
      going = false;
      if (walker.arrived) {
        paintWay(null);
        events.onArrive();
      }
    }
    const away = walker.frame(camera, dt);
    if (coming < 1) {
      // From where the map was looking, down to the street.
      if (ready) coming = Math.min(1, coming + dt / 3.4);
      const t = coming * coming * coming * (coming * (coming * 6 - 15) + 10);
      const [sin, cos] = [Math.sin(walker.yaw), Math.cos(walker.yaw)];
      const high = 260 * (1 - t) ** 1.6;
      const back = 150 * (1 - t);
      above.copy(camera.position).add(downwards.position.set(-sin * back, high, cos * back));
      below.copy(camera.quaternion);
      downwards.position.copy(above);
      downwards.up.set(0, 1, 0);
      const look = new THREE.Matrix4().lookAt(above, at, downwards.up);
      downwards.quaternion.setFromRotationMatrix(look);
      camera.position.copy(above);
      camera.quaternion.copy(downwards.quaternion).slerp(below, Math.max(0, t * 1.6 - 0.6));
    }
    sky.update(dt);
    if (ready) {
      streets.update(at.x, at.z, 2.5);
      signs.update(at.x, at.z);
    }
    traffic.update(dt, at);
    aerial.follow(at.x, at.z);

    /* Scout leans into its way and rolls on its ball. */
    const pace = Math.hypot(speed.x, speed.z);
    const facing = Math.PI - walker.heading;
    scout.group.visible = away > 0.75;
    scout.group.position.copy(at);
    scout.group.rotation.y = facing;
    let bend = walker.heading - turned;
    bend = Math.atan2(Math.sin(bend), Math.cos(bend));
    turned += bend * Math.min(1, dt * 6);
    bend = Math.max(-0.7, Math.min(0.7, bend));
    const glance = Math.atan2(Math.sin(walker.yaw - walker.heading), Math.cos(walker.yaw - walker.heading));
    scout.update(time, dt, { x: Math.max(-1, Math.min(1, -glance * 0.8)), y: Math.max(-1, Math.min(1, walker.pitch * 0.8)) });
    const lean = walker.flying ? Math.min(0.95, pace * 0.02) : Math.min(0.24, pace * 0.017);
    scout.body.rotation.x += lean;
    scout.body.rotation.z += bend * 0.35;
    if (!walker.flying) scout.ball.rotation.x += (pace * dt) / 0.2;
    drift.set(speed.x, speed.y, speed.z).applyAxisAngle(THREE.Object3D.DEFAULT_UP, -facing);
    jetpack.update(dt, walker.flying ? 0.55 + Math.min(0.45, pace * 0.012 + Math.max(0, speed.y) * 0.04) : 0, drift);

    /* The shadows stay sharp around Scout. */
    const ahead = Math.min(34, 14 + at.y * 0.2);
    middle.set(at.x + Math.sin(walker.yaw) * ahead, 0, at.z - Math.cos(walker.yaw) * ahead);
    shadows.update(dt, middle, air.sunWay.value);

    /* From high up nothing is close, and depth is told apart better the further away it begins. */
    const nearest = NEAREST + Math.min(1, Math.max(0, camera.position.y - 12) / 30) * (away > 0.75 ? Math.min(4, away * 0.45) : 4);
    if (Math.abs(nearest - camera.near) > 0.02) {
      camera.near = nearest;
      camera.updateProjectionMatrix();
    }
  }

  function tell() {
    const { at, speed } = walker;
    const road = town.nearestRoad(at.x, at.z, 24, (r) => r.name !== null);
    events.onNow({ x: at.x, y: at.y, z: at.z, heading: walker.heading, yaw: walker.yaw, pace: Math.hypot(speed.x, speed.z), flying: walker.flying, aloft: walker.aloft, following: walker.following, edge: walker.atEdge, road: road?.road.name ?? null, eyes: walker.back < 0.6, left: walker.left });
  }

  const draw = () => {
    renderer.info.reset();
    look.draw(sky.exposure, air.night.value, air.sunWay.value, sky.sun.color);
  };

  await Promise.race([photo, new Promise((resolve) => setTimeout(resolve, 6000))]);
  if (signal.aborted) return close();
  events.onProgress(0.6);
  const controls = new Controls(canvas, walker);
  const ray = new THREE.Raycaster();
  /** Taps put the shop somewhere instead of reading signs. */
  let placing = false;
  controls.onTap = (px, py) => {
    const [w, h] = [container.clientWidth, container.clientHeight];
    ray.setFromCamera(new THREE.Vector2((px / w) * 2 - 1, 1 - (py / h) * 2), camera);
    if (placing) {
      const at = meet(ray.ray.origin, ray.ray.direction, 160);
      if (at) events.onStand(at);
      return true;
    }
    let best = signs.hit(ray);
    // Marks are drawn over everything, so they win over what is behind them.
    let least = 30;
    for (const p of places) {
      if (p.role === "other") continue;
      const head = middle.set(p.dx, (p.building?.top ?? 2.5) + 3.4, p.dz);
      const away = head.distanceTo(camera.position);
      head.project(camera);
      if (head.z > 1 || away < 6) continue;
      const off = Math.hypot(((head.x + 1) / 2) * w - px, ((1 - head.y) / 2) * h - py);
      if (off < least) [best, least] = [{ key: p.key, away }, off];
    }
    const own = marks.hit(ray);
    if (own !== null && own < (best?.away ?? Infinity)) {
      events.onOwn();
      return true;
    }
    events.onPick(best?.key ?? null);
    return best !== null;
  };
  step(0.001);
  // Furnish the street Scout starts in before anyone sees it.
  for (let i = 0; i < 60; i++) {
    if (streets.update(walker.at.x, walker.at.z, 30)) break;
    if (i % 4 === 3) events.onProgress(0.6 + i * 0.004);
    await rest();
    if (signal.aborted) return close();
  }
  // The nearest name boards hang from the start.
  for (let i = 0; i < 40; i++) signs.update(walker.at.x, walker.at.z);
  const samples = streets.samples();
  samples.position.copy(walker.at);
  scene.add(samples);
  await renderer.compileAsync(scene, camera);
  if (signal.aborted) return close();
  events.onProgress(0.9);
  draw();
  samples.removeFromParent();
  await rest();
  if (signal.aborted) return close();
  container.append(canvas);

  let frame = 0;
  let before = 0;
  let resting = false;
  const tick = (now: number) => {
    const ms = now - before;
    before = now;
    look.governor.told(ms, now);
    const dt = Math.min(0.1, ms / 1000);
    step(dt);
    draw();
    told += dt;
    if (told > 0.15) {
      told = 0;
      tell();
    }
    frame = requestAnimationFrame(tick);
  };
  const run = () => {
    const still = document.hidden || resting;
    if (!still && !frame) {
      before = performance.now();
      frame = requestAnimationFrame(tick);
    } else if (still) {
      cancelAnimationFrame(frame);
      frame = 0;
    }
  };
  const sized = new ResizeObserver(resize);
  sized.observe(container);
  document.addEventListener("visibilitychange", run);
  const lost = (e: Event) => {
    e.preventDefault();
    if (!signal.aborted) events.onFail();
  };
  canvas.addEventListener("webglcontextlost", lost);
  signal.addEventListener(
    "abort",
    () => {
      cancelAnimationFrame(frame);
      sized.disconnect();
      controls.dispose();
      document.removeEventListener("visibilitychange", run);
      canvas.removeEventListener("webglcontextlost", lost);
      close();
    },
    { once: true },
  );
  ready = true;
  events.onProgress(1);
  tell();
  run();

  return {
    canvas,
    walker,
    level,
    controls,
    setHour: (hour: Hour) => sky.set(hour),
    setPlaces,
    setShop,
    standAt,
    /** For a spot picked on a map: in the house that stands there, or on the open ground. */
    standOn: (x: number, z: number) => (town.buildingAt(x, z) ? standAt(x, z, null) : byItself(x, z, null)),
    /** The spot a few steps in front of Scout, with the shop looking back. */
    ahead(): Stand {
      const { at, yaw } = walker;
      const way = new THREE.Vector3(Math.sin(yaw), 0, -Math.cos(yaw));
      const hit = meet(new THREE.Vector3(at.x, 1, at.z), way, 8);
      if (hit) return hit;
      const [x, z] = [at.x + way.x * 7.5, at.z + way.z * 7.5];
      return standAt(x, z, town.buildingAt(x, z) ? null : Math.round(THREE.MathUtils.radToDeg(yaw + Math.PI)) % 360);
    },
    /** From now on a tap puts the shop somewhere. */
    setPlacing(on: boolean) {
      placing = on;
    },
    /** Stops drawing while something covers the picture. */
    rest(on: boolean) {
      resting = on;
      run();
    },
    visit(x: number, z: number, turn: number | null = null) {
      paintWay(null);
      going = false;
      walker.follow(null);
      if (walker.flying) walker.fly(false);
      visit(x, z, turn);
    },
    /** Paints the way to a spot along the roads, walks it, or flies straight there. Returns its length. */
    guide(to: { x: number; z: number } | null, walk: "show" | "walk" | "fly") {
      if (!to) {
        paintWay(null);
        walker.follow(null);
        going = false;
        return 0;
      }
      if (walk === "fly") {
        // Land in the street in front of the door.
        const road = town.nearestRoad(to.x, to.z, 40, (r) => r.kind < PATH) ?? to;
        const [dx, dz] = [road.x - to.x, road.z - to.z];
        const far = Math.hypot(dx, dz) || 1;
        const step = Math.min(far, 4);
        paintWay(null);
        walker.flyTo(to.x + (dx / far) * step, to.z + (dz / far) * step);
        going = true;
        return Math.hypot(to.x - walker.at.x, to.z - walker.at.z);
      }
      const way: Way = paths.find(walker.at.x, walker.at.z, to.x, to.z);
      paintWay(way.line);
      if (walk === "walk") {
        walker.follow(way);
        going = true;
      }
      return way.metres;
    },
    get places() {
      return places;
    },
    get way() {
      return line;
    },
    get shop() {
      return shop;
    },
    stats: () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, shrunk: look.governor.scale, level: level.name }),
  };
}

export type World = Exclude<Awaited<ReturnType<typeof createWorld>>, void>;
