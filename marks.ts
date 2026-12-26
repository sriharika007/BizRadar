import * as THREE from "three";
import { shopColours, shopSizes } from "../../data/shop";
import type { ShopLook } from "../plan/types";
import { box, demand, marigold, merge, paper, rival } from "../three/parts";
import { laid, LAYERS, type Surface } from "./floor";
import { paint } from "./signs";
import type { Housed } from "./places";
import { extend, haze, type Air } from "./shader";
import { still } from "./shadows";
import type { Wall } from "./town";

/** Where a shop stands: in a wall, or by itself with its front looking to `turn`. */
export interface Stand {
  x: number;
  z: number;
  wall: Wall | null;
  along: number;
  top: number;
  turn: number | null;
}
/** Where the awning hangs. */
const EAVES = 2.55;

/**
 * Marks that float over the roofs: round for competitors, square for places that
 * bring customers. They keep a readable size however far away they are.
 */
export class Marks {
  readonly group = new THREE.Group();
  private pins: THREE.InstancedMesh | null = null;
  private readonly pinCoat: THREE.ShaderMaterial;
  private readonly quad = new THREE.PlaneGeometry(1, 1);
  private readonly shown = { value: 1 };
  /** The visitor's own shop. */
  readonly shop = new THREE.Group();
  private trail: THREE.Mesh | null = null;
  private readonly trailCoat: THREE.ShaderMaterial;
  private readonly lit: THREE.Mesh;
  private readonly hut: THREE.Mesh;
  private readonly awning: THREE.Mesh;
  private readonly board: THREE.Mesh;
  private readonly boardMap: THREE.CanvasTexture;
  private readonly wide = { value: 1 };
  /** What is built at the moment, so that moving the shop builds nothing. */
  private built = "";
  private readonly own: THREE.InstancedMesh;

  constructor(
    air: Air,
    surface: Surface,
  ) {
    this.pinCoat = new THREE.ShaderMaterial({
      uniforms: { time: air.time, shown: this.shown, screen: { value: 900 } },
      transparent: true,
      depthWrite: false,
      vertexShader: /* glsl */ `
uniform float time; uniform float screen; attribute vec4 mark; varying vec2 vAt; varying float vKind; varying float vPart; varying float vFar;
void main() {
  // One picture is the head, the other is the stem below it.
  vec4 mv = viewMatrix * vec4(mark.xyz + vec3(0.0, sin(time * 1.6 + mark.x) * 0.12, 0.0), 1.0);
  float far = -mv.z;
  vFar = far;
  float size = clamp(1.15, far * 24.0 / screen, far * 46.0 / screen);
  mv.xy += position.xy * size;
  vAt = position.xy * 2.0; vKind = mark.w;
  gl_Position = projectionMatrix * mv;
}`,
      fragmentShader: /* glsl */ `
uniform float shown; varying vec2 vAt; varying float vKind; varying float vFar;
void main() {
  bool round_ = vKind < 0.5;
  vec2 q = abs(vAt) - vec2(0.56);
  float d = round_ ? length(vAt) - 0.8 : length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.18;
  float soft = fwidth(d);
  float a = 1.0 - smoothstep(-soft, soft, d);
  if (a < 0.02) discard;
  float inner = 1.0 - smoothstep(-soft, soft, d + 0.2);
  float dot_ = 1.0 - smoothstep(-soft, soft, (round_ ? length(vAt) : max(abs(vAt.x), abs(vAt.y))) - 0.2);
  vec3 body = vKind < -0.5 ? vec3(${rgb(marigold)}) : round_ ? vec3(${rgb(rival)}) : vec3(${rgb(demand)});
  vec3 c = mix(vec3(1.0), body, inner);
  c = mix(c, vec3(1.0), dot_);
  gl_FragColor = vec4(c, a * shown * smoothstep(5.0, 16.0, vFar));
  #include <colorspace_fragment>
}`,
    });
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 144;
    this.boardMap = new THREE.CanvasTexture(canvas);
    this.boardMap.colorSpace = THREE.SRGBColorSpace;
    this.boardMap.anisotropy = 8;
    this.board = new THREE.Mesh(new THREE.BoxGeometry(1, 144 / 512, 0.12), extend(surface({ map: this.boardMap, roughness: 0.5 }), air, { glow: "totalEmissiveRadiance += diffuseColor.rgb * mix(0.04, 0.5, night);" }));
    this.board.castShadow = true;
    this.awning = new THREE.Mesh(new THREE.BufferGeometry(), extend(surface({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), air));
    this.awning.castShadow = true;
    this.awning.position.set(0, EAVES, 0.1);
    this.lit = new THREE.Mesh(new THREE.PlaneGeometry(1, 2.35).translate(0, 1.2, 0), extend(surface({ roughness: 0.6 }), air, {
      uniforms: { wide: this.wide },
      vertexPars: "uniform float wide;\nvarying vec2 vDoor;",
      vertex: "vDoor = vec2(position.x * wide, position.y);",
      pars: "varying vec2 vDoor;",
      colour: /* glsl */ `
        // A counter with shelves behind it, freshly painted.
        vec2 at = vDoor;
        vec3 c = mix(vec3(0.62, 0.4, 0.16), vec3(0.95, 0.72, 0.36), smoothstep(0.4, 2.3, at.y));
        float shelf = fract(at.y / 0.42);
        float jar = fract(at.x / 0.21 + floor(at.y / 0.42) * 0.37);
        float n = fract(sin(floor(at.x / 0.21 + floor(at.y / 0.42) * 0.37) * 12.9 + floor(at.y / 0.42) * 78.2) * 43758.5);
        vec3 goods = n < 0.35 ? vec3(0.9, 0.9, 0.85) : n < 0.6 ? vec3(0.05, 0.2, 0.21) : vec3(0.85, 0.25, 0.08);
        c = mix(c, goods, step(shelf, 0.35 + n * 0.3) * step(0.14, jar) * step(0.95, at.y) * step(at.y, 2.1));
        c = mix(c, vec3(0.04, 0.16, 0.18), step(at.y, 0.9));
        c = mix(c, vec3(0.93), step(0.84, at.y) * step(at.y, 0.93));
        diffuseColor.rgb = c;`,
      glow: "totalEmissiveRadiance += diffuseColor.rgb * mix(0.3, 0.75, night);",
    }));
    this.lit.position.z = 0.07;
    // Where no house stands, the shop brings its own walls.
    this.hut = new THREE.Mesh(new THREE.BufferGeometry(), extend(surface({ vertexColors: true, roughness: 0.85 }), air));
    this.hut.castShadow = this.hut.receiveShadow = true;
    this.shop.add(this.board, this.awning, this.lit, this.hut);
    // The same kind of pin that competitors have, in the colour of the shop.
    const pin = this.quad.clone();
    pin.setAttribute("mark", new THREE.InstancedBufferAttribute(new Float32Array(4), 4));
    this.own = new THREE.InstancedMesh(pin, this.pinCoat, 1);
    this.own.frustumCulled = false;
    this.own.renderOrder = 61;
    this.shop.visible = this.own.visible = false;
    this.trailCoat = new THREE.ShaderMaterial({
      uniforms: { ...air, tint: { value: new THREE.Color(marigold) } },
      ...laid,
      vertexShader: "attribute float along; attribute float across; varying float vAlong; varying float vAcross; varying vec3 vWorld; void main() { vAlong = along; vAcross = across; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }",
      fragmentShader: `uniform float time; uniform float night; uniform vec3 tint; varying float vAlong; varying float vAcross; varying vec3 vWorld;
${haze}
void main() {
  // Arrows that run along the way.
  float edge = 1.0 - smoothstep(0.72, 1.0, abs(vAcross));
  float beat = fract((vAlong - abs(vAcross) * 0.9 - time * 5.0) / 4.5);
  float arrow = smoothstep(0.0, 0.08, beat) * (1.0 - smoothstep(0.34, 0.42, beat));
  gl_FragColor = vec4(inHaze(tint * mix(0.95, 1.5, arrow), vWorld), edge * mix(0.34, 0.95, arrow));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
    });
    this.group.add(still(this.shop), this.own);
  }

  /** Builds the shop as wide and in the colours the visitor asked for. */
  private build(look: ShopLook, wide: number, alone: boolean) {
    const key = [look.size, look.colour, look.sign, wide, alone].join();
    if (key === this.built) return;
    this.built = key;
    const { paint: colour, words } = shopColours[look.colour];
    const pen = (this.boardMap.image as HTMLCanvasElement).getContext("2d")!;
    paint(pen, getComputedStyle(document.body).fontFamily, look.sign.trim() || "Your shop", "", { board: colour, words, line: paper });
    this.boardMap.needsUpdate = true;
    const across = Math.min(5.4, wide + 0.2);
    const high = across * (144 / 512);
    this.board.scale.set(across, across, 1);
    // In front of the balcony, where every other board hangs, or on the shop's own wall.
    this.board.position.set(0, EAVES + 0.1 + high / 2 + (alone ? 0 : 0.35), alone ? 0.12 : 1.24);
    this.awning.geometry.dispose();
    this.awning.geometry = awningShape(wide + 0.2, colour);
    this.wide.value = wide - 0.5;
    this.lit.scale.x = wide - 0.5;
    this.hut.visible = alone;
    if (!alone) return;
    const { deep } = shopSizes[look.size];
    const tall = EAVES + high + 0.25;
    this.hut.geometry.dispose();
    this.hut.geometry = merge([
      box(wide, tall, deep, 0, 0, -deep / 2, "#e6dcc4"),
      box(wide + 0.3, 0.14, deep + 0.3, 0, tall, -deep / 2, "#a9a296"),
      box(wide + 0.1, 0.1, 0.5, 0, 0, 0.25, "#a9a296"),
    ]);
  }

  set(places: Housed[]) {
    if (this.pins) {
      this.pins.removeFromParent();
      this.pins.geometry.dispose();
      this.pins.dispose();
      this.pins = null;
    }
    const marked = places.filter((p) => p.role !== "other");
    if (!marked.length) return;
    const g = this.quad.clone();
    g.setAttribute("mark", new THREE.InstancedBufferAttribute(new Float32Array(marked.flatMap((p) => [p.dx, (p.building?.top ?? 2.5) + 3.4, p.dz, p.role === "rival" ? 0 : 1])), 4));
    this.pins = new THREE.InstancedMesh(g, this.pinCoat, marked.length);
    this.pins.frustumCulled = false;
    this.pins.renderOrder = 60;
    this.group.add(this.pins);
  }

  /** Puts the visitor's shop into a wall, or by itself where they like. */
  open(at: Stand, look: ShopLook) {
    const { wall } = at;
    const size = shopSizes[look.size];
    const wide = wall ? Math.max(2, Math.min(size.wide, wall.long - 0.3)) : size.wide;
    this.build(look, wide, !wall);
    this.shop.visible = this.own.visible = true;
    if (wall) {
      const half = Math.min(wide / 2 + 0.1, wall.long / 2);
      const along = Math.max(half, Math.min(wall.long - half, at.along));
      this.shop.position.set(wall.x + wall.rx * along + wall.nx * 0.1, 0, wall.z + wall.rz * along + wall.nz * 0.1);
      this.shop.rotation.y = Math.atan2(wall.nx, wall.nz);
    } else {
      this.shop.position.set(at.x, 0, at.z);
      this.shop.rotation.y = Math.PI - THREE.MathUtils.degToRad(at.turn ?? 0);
    }
    const mark = this.own.geometry.getAttribute("mark");
    mark.setXYZW(0, this.shop.position.x, Math.max(5.2, at.top) + 3.4, this.shop.position.z, -1);
    mark.needsUpdate = true;
  }

  /** How far away a ray meets the visitor's own shop. */
  hit(ray: THREE.Raycaster) {
    return this.shop.visible ? (ray.intersectObjects([this.board, this.awning, this.lit, this.hut].filter((m) => m.visible), false)[0]?.distance ?? null) : null;
  }

  close() {
    this.shop.visible = this.own.visible = false;
  }

  /** Paints the way along the road. */
  guide(line: Float32Array | null) {
    if (this.trail) {
      this.trail.removeFromParent();
      this.trail.geometry.dispose();
      this.trail = null;
    }
    if (!line || line.length < 4) return;
    const [position, along, across, index]: number[][] = [[], [], [], []];
    let gone = 0;
    const n = line.length / 2;
    const wide = 0.5;
    for (let i = 0; i < n; i++) {
      const [a, b] = [Math.max(0, i - 1), Math.min(n - 1, i + 1)];
      const [x, z] = [line[i * 2]!, line[i * 2 + 1]!];
      const [dx, dz] = [line[b * 2]! - line[a * 2]!, line[b * 2 + 1]! - line[a * 2 + 1]!];
      const long = Math.hypot(dx, dz) || 1;
      if (i) gone += Math.hypot(x - line[i * 2 - 2]!, z - line[i * 2 - 1]!);
      for (const s of [-1, 1]) {
        position!.push(x - (dz / long) * wide * s, 0.02, z + (dx / long) * wide * s);
        along!.push(gone);
        across!.push(s);
      }
      if (i) index!.push(i * 2 - 2, i * 2, i * 2 - 1, i * 2 - 1, i * 2, i * 2 + 1);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(position!, 3));
    g.setAttribute("along", new THREE.Float32BufferAttribute(along!, 1));
    g.setAttribute("across", new THREE.Float32BufferAttribute(across!, 1));
    g.setIndex(index!);
    this.trail = new THREE.Mesh(g, this.trailCoat);
    this.trailCoat.side = THREE.DoubleSide;
    this.trail.renderOrder = LAYERS.way;
    this.trail.frustumCulled = false;
    this.group.add(this.trail);
  }

  resize(height: number) {
    this.pinCoat.uniforms.screen!.value = height;
  }

  dispose() {
    this.pins?.geometry.dispose();
    this.quad.dispose();
    this.own.geometry.dispose();
    this.own.dispose();
    this.boardMap.dispose();
    this.trail?.geometry.dispose();
    for (const m of [this.pinCoat, this.trailCoat]) m.dispose();
  }
}

const rgb = (hex: string) => new THREE.Color(hex).toArray().map((n) => n.toFixed(4)).join(", ");

/** Striped cloth over the door, with a scalloped edge. */
function awningShape(wide: number, colour: string) {
  // An odd number, so both ends have the shop's colour.
  const stripes = Math.max(5, Math.round(wide / 0.9) * 2 + 1);
  const [deep, drop] = [1.25, 0.5];
  const position: number[] = [];
  const paints: number[] = [];
  const [a, b] = [new THREE.Color(colour), new THREE.Color(paper)];
  const put = (p: number[], c: THREE.Color) => {
    position.push(...p);
    c.toArray(paints, paints.length);
  };
  for (let i = 0; i < stripes; i++) {
    const [x0, x1] = [(i / stripes - 0.5) * wide, ((i + 1) / stripes - 0.5) * wide];
    const c = i % 2 ? b : a;
    for (const p of [[x0, 0, 0], [x0, -drop, deep], [x1, -drop, deep], [x0, 0, 0], [x1, -drop, deep], [x1, 0, 0]]) put(p, c);
    const parts = 5;
    for (let k = 0; k < parts; k++) {
      const [t0, t1] = [k / parts, (k + 1) / parts];
      const low = (t: number) => -drop - 0.1 - Math.sin(t * Math.PI) * 0.12;
      const at = (t: number) => x0 + (x1 - x0) * t;
      for (const p of [[at(t0), -drop, deep], [at(t0), low(t0), deep], [at(t1), low(t1), deep], [at(t0), -drop, deep], [at(t1), low(t1), deep], [at(t1), -drop, deep]]) put(p, c);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(paints, 3));
  g.computeVertexNormals();
  return g;
}
