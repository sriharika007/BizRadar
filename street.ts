import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import type { Quality } from "../quality";
import { box, clamp01, demand, dice, ink, marigold, merge, mix, paper, plaster, pop, ramp, rival, tint, tube } from "./parts";
import { makeRiser } from "./rise";
import { makeScout } from "./scout";

/** The full model, and the small island it starts from, in units of about a metre. */
const WIDE = 15.8;
const SMALL = 5.1;
/** One side of the ground picture, in units. */
const SHEET = WIDE * 2;

const OPENING = { width: 3.1, height: 2.45 };
const SLATS = 24;
/** The `side` layout in globals.css starts at the same shape of screen. */
const SIDE_BY_SIDE = 1.15;

/** Whether something here would stand between the camera and the shop, or on the road. */
function free(x: number, z: number, half: number) {
  const onMain = z + half > 1.4 && z - half < 6.6;
  const onSide = x + half > 6.1 && x - half < 9;
  const onBack = z + half > -9.4 && z - half < -7.4;
  const onShop = Math.abs(x) < 2.7 + half && z < 2 && z > -5.2 - half;
  const inView = z > 6 && Math.abs(x) < z * 0.62 + 2.4 + half;
  return !(onMain || onSide || onBack || onShop || inView) && Math.hypot(x, z) + half * 1.35 < WIDE - 0.5;
}

/** The ground seen from above: roads, plots, a cricket pitch, and the rings of the radar. */
function drawGround(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  const k = size / SHEET;
  ctx.setTransform(k, 0, 0, k, size / 2, size / 2);
  const fill = (colour: string, x: number, z: number, w: number, d: number) => {
    ctx.fillStyle = colour;
    ctx.fillRect(x, z, w, d);
  };
  fill("#dfe7dd", -WIDE, -WIDE, SHEET, SHEET);
  fill("#cadcc3", -WIDE, 6.4, SHEET, WIDE);
  // Pavements, then the roads on top of them.
  fill("#d0d9d0", -WIDE, 1.1, SHEET, 5.6);
  fill("#d0d9d0", 6.1, -WIDE, 2.9, SHEET);
  fill("#d0d9d0", -WIDE, -9.4, SHEET, 2);
  fill("#f7f9f5", -WIDE, 2, SHEET, 4.2);
  fill("#f7f9f5", 6.5, -WIDE, 2.1, 17.6);
  fill("#f7f9f5", -WIDE, -9, SHEET, 1.2);
  ctx.fillStyle = "#d3ddd4";
  for (let x = -15.4; x < WIDE; x += 1.7) ctx.fillRect(x, 4.03, 0.9, 0.11);
  // The maidan across the road.
  ctx.strokeStyle = "rgba(251,252,250,.95)";
  ctx.lineWidth = 0.09;
  ctx.beginPath();
  ctx.ellipse(0, 10.9, 5.4, 3.4, 0, 0, Math.PI * 2);
  ctx.stroke();
  fill("#e7dfc6", -1.5, 10.5, 3, 0.8);
  // The radar: rings, cross and a scale around the edge.
  ctx.strokeStyle = "rgba(11,59,64,.34)";
  ctx.lineWidth = 0.05;
  for (const r of [5, 10, 15.3]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.beginPath();
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * Math.PI * 2;
    const from = i % 6 ? 15.05 : 14.7;
    ctx.moveTo(from * Math.cos(a), from * Math.sin(a));
    ctx.lineTo(15.3 * Math.cos(a), 15.3 * Math.sin(a));
  }
  ctx.stroke();
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  picture.anisotropy = 8;
  return picture;
}

/** A powder pattern drawn at the door on opening day. */
function drawRangoli() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.translate(128, 128);
  for (let i = 0; i < 8; i++) {
    ctx.rotate(Math.PI / 4);
    ctx.fillStyle = i % 2 ? "#f6ae2d" : "#f08a24";
    ctx.beginPath();
    ctx.ellipse(0, -66, 20, 46, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#ffffff";
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(44, -106, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#c2410c";
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  return picture;
}

/** Warm light falling out of the open door, painted, because a real lamp would cost every other surface. */
function drawSpill() {
  const canvas = document.createElement("canvas");
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext("2d")!;
  const glow = ctx.createRadialGradient(64, 0, 4, 64, 0, 124);
  glow.addColorStop(0, "rgba(255,196,92,.85)");
  glow.addColorStop(1, "rgba(255,196,92,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 128, 128);
  const picture = new THREE.CanvasTexture(canvas);
  picture.colorSpace = THREE.SRGBColorSpace;
  return picture;
}

interface Plot {
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  /** When it rises, by distance from the shop. */
  at: number;
  turn: number;
}

const matrix = new THREE.Matrix4();
const place = new THREE.Vector3();
const spin = new THREE.Quaternion();
const size = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);

export interface Street {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  update: (progress: number, time: number, dt: number, pointer: { x: number; y: number }, aspect: number) => void;
}

/** The street from straight across the road, for the wide picture at the end of the home page. */
export function lookAcross(camera: THREE.PerspectiveCamera, aspect: number) {
  camera.aspect = aspect;
  camera.fov = 14;
  camera.clearViewOffset();
  camera.position.set(3, 5.2, 58);
  camera.lookAt(0.6, 2.7, 0);
  camera.updateProjectionMatrix();
}

export async function buildStreet(quality: Quality): Promise<Street> {
  const loader = new THREE.TextureLoader();
  const sign = async (name: string) => {
    const picture = await loader.loadAsync(`/textures/${name}.webp`);
    picture.colorSpace = THREE.SRGBColorSpace;
    picture.anisotropy = 8;
    return picture;
  };
  const [toLet, yourShop] = await Promise.all([sign("to-let"), sign("your-shop")]);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1.6, 0.5, 160);
  const matt = new THREE.MeshLambertMaterial({ vertexColors: true });
  const add = (geometry: THREE.BufferGeometry, material: THREE.Material = matt, cast = true, receive = true) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    scene.add(mesh);
    return mesh;
  };

  scene.add(new THREE.HemisphereLight("#f4f9ff", "#cfdcd8", 2.1));
  const sun = new THREE.DirectionalLight("#fff6ea", 1.75);
  sun.position.set(-13, 21, 15);
  sun.castShadow = quality.shadows;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -17.5, right: 17.5, top: 17.5, bottom: -17.5, near: 1, far: 60 });
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.03;
  sun.shadow.radius = 4;
  scene.add(sun);

  /* The disc everything stands on. */
  const groundPicture = drawGround(quality.crowd < 0.7 ? 1024 : 2048);
  const top = add(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: groundPicture }), false);
  // Seen from above, the picture's down is towards the camera.
  groundPicture.center.set(0.5, 0.5);
  const rim = add(new THREE.CylinderGeometry(1, 0.985, 0.5, 96, 1, true).translate(0, -0.25, 0), new THREE.MeshLambertMaterial({ color: "#c4d1c8" }), false, false);

  /* The shop. */
  const half = OPENING.width / 2;
  const { height } = OPENING;
  add(
    merge([
      box(4.3, 0.16, 5.2, 0, 0, -1.7, "#d9e0d8"),
      // Side walls, back, the lintel over the door and the roof.
      box((4.3 - OPENING.width) / 2, 3.5, 4, -(half + (4.3 - OPENING.width) / 4), 0.16, -2, plaster),
      box((4.3 - OPENING.width) / 2, 3.5, 4, half + (4.3 - OPENING.width) / 4, 0.16, -2, plaster),
      box(OPENING.width, 3.5, 0.2, 0, 0.16, -3.9, plaster),
      box(OPENING.width, 3.5 - height, 0.5, 0, 0.16 + height, -0.25, plaster),
      box(4.3, 0.16, 4, 0, 3.6, -2, plaster),
      // Parapet, with the slab that keeps the rain off the door.
      box(4.5, 0.5, 0.16, 0, 3.7, 0.02, plaster),
      box(4.5, 0.5, 0.16, 0, 3.7, -4.02, plaster),
      box(0.16, 0.5, 4.2, -2.17, 3.7, -2, plaster),
      box(0.16, 0.5, 4.2, 2.17, 3.7, -2, plaster),
      box(4.6, 0.12, 0.85, 0, 3.55, 0.35, "#dfe6de"),
      // Water tank on its stand.
      box(0.95, 0.28, 0.95, 1.15, 3.76, -2.7, "#cfd8d0"),
      tube(0.44, 0.47, 0.86, 1.15, 4.04, -2.7, "#24474a", 28),
      tube(0.16, 0.44, 0.14, 1.15, 4.9, -2.7, "#24474a", 28),
      // The box the shutter rolls into, and its rails.
      box(OPENING.width + 0.14, 0.3, 0.26, 0, 0.16 + height - 0.12, 0.08, ink),
      box(0.09, height, 0.12, -half - 0.02, 0.16, 0.06, ink),
      box(0.09, height, 0.12, half + 0.02, 0.16, 0.06, ink),
      // Doorstep.
      box(3.5, 0.1, 0.55, 0, 0.12, 0.5, "#cbd5cc"),
      // Lamp post with the cable that runs down every street.
      tube(0.055, 0.08, 5, -3.6, 0, 0.9, "#7f9693", 12),
      box(1, 0.07, 0.07, -3.6, 4.6, 0.9, "#7f9693"),
      box(0.3, 0.42, 0.2, -3.6, 2.1, 1.0, "#7f9693"),
    ]),
  );
  for (const [x, sag] of [
    [-4.05, 0.35],
    [-3.15, 0.5],
  ] as const) {
    const line = new THREE.CatmullRomCurve3([new THREE.Vector3(x, 4.66, 0.9), new THREE.Vector3((x - 2.1) / 2, 4.5 - sag, 0.5), new THREE.Vector3(-2.1, 4.1, 0)]);
    add(tint(new THREE.TubeGeometry(line, 14, 0.012, 5), ink), matt, false, false);
  }

  const inside = new THREE.MeshBasicMaterial({ vertexColors: true });
  const goods: THREE.BufferGeometry[] = [box(OPENING.width, height + 0.4, 0.04, 0, 0.16, -2.6, "#ffd58a"), box(0.04, height + 0.4, 2.4, -half + 0.02, 0.16, -1.4, "#f2bf6c"), box(0.04, height + 0.4, 2.4, half - 0.02, 0.16, -1.4, "#f2bf6c"), box(OPENING.width, 0.03, 2.4, 0, 0.16, -1.4, "#d79f55"), box(OPENING.width, 0.03, 2.4, 0, 0.16 + height + 0.3, -1.4, "#fff0cc")];
  const roll = dice(7);
  for (const shelf of [0.95, 1.5, 2.05]) {
    goods.push(box(OPENING.width - 0.3, 0.05, 0.34, 0, shelf, -2.38, "#9a6a35"));
    for (let x = -1.25; x < 1.3; x += 0.27) {
      const tall = 0.2 + roll() * 0.16;
      const colour = ["#fbfcfa", "#0b3b40", "#f6ae2d", "#e98a2b", "#6e9c93"][Math.floor(roll() * 5)]!;
      goods.push(roll() > 0.5 ? tube(0.085, 0.085, tall, x, shelf + 0.05, -2.36, colour, 14) : box(0.17, tall, 0.17, x, shelf + 0.05, -2.36, colour));
    }
  }
  goods.push(box(2.1, 0.86, 0.5, 0.3, 0.16, -0.95, "#0f4a50"), box(2.24, 0.07, 0.62, 0.3, 1.02, -0.95, "#fbfcfa"), tube(0.2, 0.15, 0.24, -0.35, 1.09, -0.95, "#cfd8d4", 22), tube(0.17, 0.17, 0.32, 0.85, 1.09, -0.95, "#cfd8d4", 22));
  const room = add(merge(goods), inside, false, false);

  /* Shutter: slats that climb into the box one after another. */
  const pitch = height / SLATS;
  const slat = tint(new THREE.CylinderGeometry(pitch * 0.62, pitch * 0.62, OPENING.width, 10, 1, false).rotateZ(Math.PI / 2).scale(1, 0.86, 0.5), "#1b585d");
  const shutter = new THREE.InstancedMesh(slat, matt, SLATS);
  shutter.castShadow = shutter.receiveShadow = true;
  shutter.frustumCulled = false;
  scene.add(shutter);

  /* The board turns over from "to let" to "your shop". */
  const boardSide = new THREE.MeshLambertMaterial({ color: ink });
  const picture = (map: THREE.Texture) => new THREE.MeshLambertMaterial({ map, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.18 });
  // Turned about its long side, the back arrives upside down. Hang it that way.
  yourShop.center.set(0.5, 0.5);
  yourShop.rotation = Math.PI;
  const board = new THREE.Mesh(new THREE.BoxGeometry(3.9, 0.78, 0.1), [boardSide, boardSide, boardSide, boardSide, picture(toLet), picture(yourShop)]);
  board.position.set(0, 3.12, 0.62);
  board.castShadow = true;
  scene.add(board);

  /* Opening day: marigolds over the door, a rangoli on the step, light on the pavement. */
  const flower = tint(new THREE.IcosahedronGeometry(0.075, 1), "#ffffff");
  const petals: { x: number; y: number; at: number; colour: THREE.Color }[] = [];
  const string = (x0: number, x1: number, sag: number, n: number) => {
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      petals.push({ x: mix(x0, x1, t), y: 2.52 - sag * 4 * t * (1 - t), at: Math.abs(mix(x0, x1, t)) / half, colour: new THREE.Color(i % 2 ? "#f08a24" : marigold) });
    }
  };
  for (const [from, to] of [[-half, -half / 3], [-half / 3, half / 3], [half / 3, half]] as const) string(from, to, 0.24, 10);
  for (const x of [-half, -half / 3, half / 3, half]) {
    const long = Math.abs(x) === half ? 7 : 3;
    for (let i = 1; i <= long; i++) petals.push({ x, y: 2.52 - i * 0.125, at: 1, colour: new THREE.Color(i % 2 ? marigold : "#f08a24") });
  }
  const toran = new THREE.InstancedMesh(flower, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: "#f08a24", emissiveIntensity: 0.22 }), petals.length);
  petals.forEach((p, i) => toran.setColorAt(i, p.colour));
  toran.frustumCulled = false;
  scene.add(toran);
  const flat = (map: THREE.Texture, w: number, d: number, x: number, y: number, z: number) => {
    const mesh = add(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false }), false, false);
    mesh.position.set(x, y, z);
    return mesh;
  };
  const spill = flat(drawSpill(), 4.6, 2.6, 0, 0.03, 1.9);
  const rangoli = flat(drawRangoli(), 1.15, 1.15, -0.9, 0.05, 1.4);

  /* The street around it. */
  const chance = dice(42);
  const plots: Plot[] = [];
  const sizes = [2.1, 2.45, 1.85, 2.3];
  for (let gx = -14.4; gx <= 15; gx += 2.72) {
    for (let gz = -14.2; gz <= 14; gz += 2.72) {
      const x = gx + (chance() - 0.5) * 0.35;
      const z = gz + (chance() - 0.5) * 0.35;
      const w = sizes[Math.floor(chance() * 4)]!;
      const d = sizes[Math.floor(chance() * 4)]!;
      const floors = 1 + Math.floor(chance() * 2.9);
      const keep = chance();
      if (!free(x, z, Math.max(w, d) / 2) || keep > 0.93 * quality.crowd) continue;
      plots.push({ x, z, w, d, h: floors * 1.18 + 0.35, at: Math.hypot(x, z) / WIDE, turn: (chance() - 0.5) * 0.06 });
    }
  }
  // Darker towards the ground, as if every wall stood in soft shade.
  const body = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0).toNonIndexed();
  const shade = new Float32Array(body.attributes.position!.count * 3);
  for (let i = 0; i < shade.length / 3; i++) new THREE.Color(body.attributes.position!.getY(i) > 0.5 ? "#f3f5f0" : "#d3ddd5").toArray(shade, i * 3);
  body.setAttribute("color", new THREE.BufferAttribute(shade, 3));
  const lid = merge([box(1, 1, 0.07, 0, 0, 0.465, plaster), box(1, 1, 0.07, 0, 0, -0.465, plaster), box(0.07, 1, 0.86, 0.465, 0, 0, plaster), box(0.07, 1, 0.86, -0.465, 0, 0, plaster)]);
  const crowd = (geometry: THREE.BufferGeometry, n: number, cast = true) => {
    const mesh = new THREE.InstancedMesh(geometry, matt, n);
    mesh.castShadow = cast;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return mesh;
  };
  const windows = plots.flatMap((p, index) => {
    const list: { index: number; x: number; y: number; z: number; turn: number }[] = [];
    for (let floor = 0; floor < Math.floor(p.h / 1.18); floor++)
      for (const side of [-0.26, 0.26]) {
        const y = 0.42 + floor * 1.18;
        list.push({ index, x: side * p.w, y, z: p.d / 2, turn: 0 }, { index, x: side * p.w, y, z: -p.d / 2, turn: 0 });
        list.push({ index, x: p.w / 2, y, z: side * p.d, turn: Math.PI / 2 }, { index, x: -p.w / 2, y, z: side * p.d, turn: Math.PI / 2 });
      }
    return list;
  });
  const tanked = plots.filter((_, i) => i % 3 !== 1);
  const houses = crowd(body, plots.length);
  const lids = crowd(lid, plots.length);
  const panes = crowd(tint(new THREE.BoxGeometry(0.5, 0.56, 0.05).translate(0, 0.28, 0), "#a9bfba"), windows.length, false);
  const tanks = crowd(merge([tube(0.3, 0.32, 0.56, 0, 0.12, 0, "#4b6c6d", 16), tube(0.1, 0.3, 0.1, 0, 0.68, 0, "#4b6c6d", 16), box(0.62, 0.12, 0.62, 0, 0, 0, "#cfd8d0")]), tanked.length);

  const trees: Plot[] = [];
  while (trees.length < 30 * quality.crowd) {
    const a = chance() * Math.PI * 2;
    const r = 3.4 + chance() * 11.6;
    const [x, z] = [Math.cos(a) * r, Math.sin(a) * r];
    const h = 0.75 + chance() * 0.6;
    if (z > 5.6 && Math.abs(x) < z * 0.62 + 3) continue;
    if ((z > 1.5 && z < 6.5) || (x > 6.2 && x < 8.9) || (z > -9.3 && z < -7.5) || (Math.abs(x) < 3 && z > -5.6 && z < 2)) continue;
    // Nothing may hide the door, or Scout beside it.
    if (z > -1.6 && z < 1.6 && Math.abs(x) < 6.2) continue;
    if (plots.some((p) => Math.abs(p.x - x) < p.w / 2 + 0.5 && Math.abs(p.z - z) < p.d / 2 + 0.5)) continue;
    trees.push({ x, z, w: h, d: h, h, at: r / WIDE, turn: chance() * 6 });
  }
  // One tree is there from the start, beside the shop.
  trees.push({ x: -3.5, z: -1.4, w: 1.5, d: 1.5, h: 1.5, at: -1, turn: 1 });
  const leaf = (r: number, x: number, y: number, z: number, colour: string) => tint(new THREE.IcosahedronGeometry(r, 2).translate(x, y, z), colour);
  const forest = crowd(merge([tube(0.07, 0.1, 0.9, 0, 0, 0, "#a08e78", 8), leaf(0.62, 0, 1.4, 0, "#a9c8a2"), leaf(0.46, 0.42, 1.12, 0.12, "#b7d2af"), leaf(0.44, -0.4, 1.16, -0.1, "#9dbf97")]), trees.length);

  /* Everything stands at full size from the start. The riser keeps it down until its turn. */
  const riser = makeRiser(matt);
  plots.forEach((p, i) => {
    spin.setFromAxisAngle(up, p.turn);
    houses.setMatrixAt(i, matrix.compose(place.set(p.x, 0, p.z), spin, size.set(p.w, p.h, p.d)));
    lids.setMatrixAt(i, matrix.compose(place.set(p.x, p.h, p.z), spin, size.set(p.w, 0.28, p.d)));
  });
  tanked.forEach((p, i) => tanks.setMatrixAt(i, matrix.compose(place.set(p.x + p.w * 0.2, p.h, p.z - p.d * 0.18), spin.identity(), size.setScalar(1))));
  windows.forEach((w, i) => {
    const p = plots[w.index]!;
    const [c, n] = [Math.cos(p.turn), Math.sin(p.turn)];
    spin.setFromAxisAngle(up, p.turn + w.turn);
    panes.setMatrixAt(i, matrix.compose(place.set(p.x + w.x * c + w.z * n, w.y, p.z - w.x * n + w.z * c), spin, size.setScalar(1)));
  });
  trees.forEach((t, i) => {
    spin.setFromAxisAngle(up, t.turn);
    forest.setMatrixAt(i, matrix.compose(place.set(t.x, 0, t.z), spin, size.setScalar(t.h)));
  });
  const turns = (list: Plot[]) => list.map((p) => p.at);
  riser.add(houses, turns(plots));
  riser.add(lids, turns(plots));
  riser.add(tanks, turns(tanked));
  riser.add(panes, windows.map((w) => plots[w.index]!.at));
  riser.add(forest, turns(trees), true);

  /* Three-wheelers going about their day. */
  const rickshaw = merge([
    box(1.15, 0.42, 0.72, 0, 0.2, 0, paper),
    box(0.5, 0.5, 0.7, -0.22, 0.62, 0, ink),
    box(1.0, 0.1, 0.76, -0.02, 1.1, 0, ink),
    box(0.05, 0.5, 0.66, 0.4, 0.6, 0, "#8fa9a6"),
    ...[[-0.4, 0.36], [-0.4, -0.36], [0.45, 0]].map(([x, z]) => tint(new THREE.CylinderGeometry(0.16, 0.16, 0.09, 16).rotateX(Math.PI / 2).translate(x!, 0.16, z!), "#24474a")),
  ]);
  const lanes = [
    { z: 5.05, from: -4, speed: 1.5, way: 1 },
    { z: 5.05, from: 7, speed: 1.5, way: 1 },
    { z: 3, from: 2, speed: 1.9, way: -1 },
    { z: 3, from: -10, speed: 1.9, way: -1 },
  ].map((lane) => {
    const cab = add(rickshaw);
    cab.rotation.y = lane.way > 0 ? 0 : Math.PI;
    cab.frustumCulled = false;
    return { ...lane, cab };
  });

  /* The radar. */
  const beam = add(
    new THREE.CircleGeometry(15.3, 96).rotateX(-Math.PI / 2),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { turn: { value: 0 }, strength: { value: 0 }, colour: { value: new THREE.Color(marigold) } },
      vertexShader: "varying vec2 at; void main() { at = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
      fragmentShader: `
        uniform float turn; uniform float strength; uniform vec3 colour; varying vec2 at;
        void main() {
          float behind = mod(turn - atan(at.x, -at.y), 6.2831853);
          float tail = pow(max(0.0, 1.0 - behind / 1.9), 1.5) * 0.85;
          float edge = smoothstep(0.06, 0.0, behind * length(at) * 0.3) * 0.6;
          gl_FragColor = vec4(mix(colour, vec3(0.62, 0.28, 0.0), edge), min(1.0, tail + edge) * strength);
          #include <colorspace_fragment>
        }`,
    }),
    false,
    false,
  );
  beam.position.y = 0.06;
  const wave = beam.material as THREE.ShaderMaterial;

  /** Bearing clockwise from the back of the disc, distance, and kind. */
  const spots: [number, number, "rival" | "demand"][] = [
    [0.35, 9.8, "demand"],
    [0.95, 6.2, "rival"],
    [1.45, 12.2, "demand"],
    [2.05, 7.4, "rival"],
    [2.55, 13.2, "demand"],
    [3.95, 12.6, "demand"],
    [4.55, 8.3, "rival"],
    [5.05, 12.4, "demand"],
    [5.75, 7, "demand"],
  ];
  const pinParts = {
    rival: new THREE.SphereGeometry(0.5, 28, 20),
    demand: new RoundedBoxGeometry(0.84, 0.84, 0.84, 4, 0.16),
  };
  const pins = spots.map(([angle, r, kind]) => {
    const colour = kind === "rival" ? rival : demand;
    const material = new THREE.MeshLambertMaterial({ color: colour, emissive: colour, emissiveIntensity: 0.35 });
    const pin = new THREE.Group();
    const head = new THREE.Mesh(pinParts[kind], material);
    head.position.y = 5.1;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 4.7, 8).translate(0, 2.35, 0), material);
    head.castShadow = stem.castShadow = true;
    pin.add(head, stem);
    pin.position.set(Math.sin(angle) * r, 0, -Math.cos(angle) * r);
    scene.add(pin);
    return { pin, head, angle, front: pin.position.z > -1 };
  });
  const mine = new THREE.Group();
  const drop = new THREE.MeshLambertMaterial({ color: marigold, emissive: marigold, emissiveIntensity: 0.3 });
  const dropBall = new THREE.Mesh(new THREE.SphereGeometry(0.85, 32, 24).translate(0, 2.05, 0), drop);
  const dropTip = new THREE.Mesh(new THREE.ConeGeometry(0.69, 1.55, 32).rotateX(Math.PI).translate(0, 0.78, 0), drop);
  const dropEye = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 16).translate(0, 2.12, 0.62), new THREE.MeshLambertMaterial({ color: ink }));
  dropBall.castShadow = dropTip.castShadow = true;
  mine.add(dropBall, dropTip, dropEye);
  mine.position.set(-0.2, 4.4, -1.8);
  scene.add(mine);

  /* Scout keeps watch by the door. */
  const scout = makeScout();
  scout.group.position.set(2.75, 0.12, 1.15);
  scout.group.rotation.y = -0.12;
  scout.group.scale.setScalar(1.12);
  scene.add(scout.group);

  /**
   * Camera: which way it looks from, what it looks at, and how much must fit in
   * the picture. On a wide screen the words stand on the left, and the scene
   * keeps to a `share` of the width on the right.
   */
  const views = [
    { turn: -0.4, lift: 0.1, x: 0.35, y: 1.95, z: 0, wide: 8.1, tall: 7.9, share: 0.56 },
    { turn: 0.44, lift: 0.7, x: 0, y: 0, z: 0.6, wide: 32.6, tall: 26, share: 0.7 },
    { turn: 0.36, lift: 0.085, x: 0.35, y: 1.95, z: 0, wide: 8.4, tall: 6.9, share: 0.66 },
  ] as const;
  const target = new THREE.Vector3();
  let grown = -1;
  let opened = -1;
  let decked = -1;
  let shifted = -1;

  function raise(level: number) {
    riser.to(level);
    for (const mesh of [houses, lids, tanks, panes]) mesh.visible = level > 0;
  }
  function rollUp(open: number) {
    for (let i = 0; i < SLATS; i++) {
      const y = 0.16 + (i + 0.5) * pitch + open * (height - 0.06);
      shutter.setMatrixAt(i, matrix.compose(place.set(0, y, 0.05), spin.identity(), size.setScalar(y > 0.16 + height ? 0.0001 : 1)));
    }
    shutter.instanceMatrix.needsUpdate = true;
    room.visible = open > 0;
    spill.visible = open > 0.02;
    (spill.material as THREE.MeshBasicMaterial).opacity = open * 0.9;
    inside.color.setScalar(mix(0.25, 1, open));
  }
  function deck(done: number) {
    petals.forEach((p, i) => toran.setMatrixAt(i, matrix.compose(place.set(p.x, p.y, 0.32), spin.identity(), size.setScalar(Math.max(0.0001, pop(clamp01((done * 1.7 - p.at) / 0.6)))))));
    toran.instanceMatrix.needsUpdate = true;
    toran.visible = rangoli.visible = done > 0;
    const s = Math.max(0.001, pop(clamp01(done * 1.6 - 0.3)));
    rangoli.scale.set(s, 1, s);
  }

  function update(p: number, time: number, dt: number, pointer: { x: number; y: number }, aspect: number) {
    const out = ramp(p, 0.08, 0.46);
    const back = ramp(p, 0.68, 0.94);
    const seen = ramp(p, 0.3, 0.38) * (1 - ramp(p, 0.68, 0.76));

    const radius = mix(SMALL, WIDE, ramp(p, 0.08, 0.38));
    top.scale.set(radius, 1, radius);
    rim.scale.set(radius, 1, radius);
    groundPicture.repeat.setScalar(radius / WIDE);
    groundPicture.offset.setScalar(0);

    const level = ramp(p, 0.1, 0.44);
    if (level !== grown) raise((grown = level));
    const open = ramp(p, 0.82, 0.96);
    if (open !== opened) rollUp((opened = open));
    const festive = ramp(p, 0.88, 1);
    if (festive !== decked) deck((decked = festive));
    board.rotation.x = Math.PI * ramp(p, 0.76, 0.88);

    /* The beam goes once around with the scroll, then keeps turning by itself. */
    const scrolled = ramp(p, 0.34, 0.62) * Math.PI * 2;
    wave.uniforms.strength!.value = seen;
    wave.uniforms.turn!.value = scrolled + (scrolled >= Math.PI * 2 ? time * 0.9 : 0);
    beam.visible = seen > 0;
    pins.forEach(({ pin, head, angle, front }) => {
      const s = pop(clamp01((scrolled - angle) / 0.4)) * (front ? 1 - ramp(p, 0.68, 0.76) : 1 - ramp(p, 0.74, 0.86));
      pin.visible = s > 0;
      pin.scale.setScalar(Math.max(0.0001, s));
      head.rotation.y = time * 0.5 + angle;
    });
    const mark = pop(ramp(p, 0.24, 0.36)) * (1 - ramp(p, 0.7, 0.8));
    mine.visible = mark > 0;
    mine.scale.setScalar(Math.max(0.0001, mark));
    mine.position.y = 4.45 + Math.sin(time * 2) * 0.12;

    const busy = ramp(p, 0.26, 0.36) * (1 - ramp(p, 0.66, 0.74));
    lanes.forEach((lane) => {
      const x = ((((lane.from + time * lane.speed * lane.way + 14) % 28) + 28) % 28) - 14;
      const edge = clamp01((14 - Math.abs(x)) / 1.4);
      lane.cab.visible = busy * edge > 0;
      lane.cab.position.set(x, 0.02, lane.z);
      lane.cab.scale.setScalar(Math.max(0.0001, busy * edge));
    });

    /* Camera. */
    const [a, b] = p < 0.6 ? [views[0], views[1]] : [views[1], views[2]];
    const t = p < 0.6 ? out : back;
    const drift = seen * (p - 0.5) * 0.5;
    const turn = mix(a.turn, b.turn, t) + drift + pointer.x * mix(0.05, 0.03, seen);
    const lift = mix(a.lift, b.lift, t) - pointer.y * 0.02;
    const side = aspect >= SIDE_BY_SIDE;
    const tan = Math.tan((camera.fov * Math.PI) / 360);
    const reach = (v: (typeof views)[number]) => Math.max(v.tall / (2 * tan), v.wide / (2 * tan * aspect * (side ? v.share : 1)));
    const distance = Math.exp(mix(Math.log(reach(a)), Math.log(reach(b)), t));
    target.set(mix(a.x, b.x, t), mix(a.y, b.y, t), mix(a.z, b.z, t));
    camera.position.set(target.x + Math.sin(turn) * Math.cos(lift) * distance, target.y + Math.sin(lift) * distance, target.z + Math.cos(turn) * Math.cos(lift) * distance);
    camera.lookAt(target);
    const across = side ? (1 - mix(a.share, b.share, t)) / 2 : 0;
    if (Math.abs(camera.aspect - aspect) > 0.0001 || Math.abs(across - shifted) > 0.0001) {
      camera.aspect = aspect;
      camera.setViewOffset(aspect, 1, -across * aspect, 0, aspect, 1);
      shifted = across;
    }
    mine.rotation.y = turn;

    // Before opening day Scout looks at the visitor. While the radar runs, it follows the beam.
    const beamLook = Math.sin(wave.uniforms.turn!.value as number);
    scout.update(time, dt, { x: mix(pointer.x - 0.25, beamLook, seen), y: mix(-pointer.y * 0.6, 0.5, seen) }, { alert: seen, wave: Math.max(ramp(p, 0.9, 0.97), 0) });
  }

  return { scene, camera, update };
}
