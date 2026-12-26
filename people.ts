import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Surface } from "./floor";
import { extend, type Air } from "./shader";

/** What a part is made of, and which limb it belongs to. */
type Stuff = number;
const [SKIN, UPPER, LOWER, HAIR, SHOE] = [0, 1, 2, 3, 4] as const;

function part(g: THREE.BufferGeometry, stuff: Stuff, limb = 0) {
  const flat = g.index ? g.toNonIndexed() : g;
  const n = flat.attributes.position!.count;
  flat.setAttribute("made", new THREE.BufferAttribute(new Float32Array(n * 2).map((_, i) => (i % 2 ? limb : stuff)), 2));
  flat.deleteAttribute("uv");
  return flat;
}

/** An arm or a leg that hangs down from `top`. */
const limb = (thick: number, thin: number, long: number, x: number, top: number) => new THREE.CylinderGeometry(thick, thin, long, 8).translate(x, top - long / 2, 0);

function man() {
  return mergeGeometries([
    part(new THREE.SphereGeometry(0.105, 12, 10).scale(0.92, 1.15, 1).translate(0, 1.6, 0.01), SKIN),
    part(new THREE.SphereGeometry(0.112, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(0.95, 1.12, 1.04).translate(0, 1.625, -0.012), HAIR),
    part(new THREE.CylinderGeometry(0.045, 0.055, 0.12, 8).translate(0, 1.45, 0), SKIN),
    part(new THREE.CapsuleGeometry(0.165, 0.3, 5, 12).scale(1.12, 1, 0.68).translate(0, 1.18, 0), UPPER),
    part(new THREE.CylinderGeometry(0.165, 0.15, 0.2, 12).scale(1.05, 1, 0.72).translate(0, 0.92, 0), LOWER),
    part(limb(0.085, 0.06, 0.86, -0.085, 0.9), LOWER, 1),
    part(limb(0.085, 0.06, 0.86, 0.085, 0.9), LOWER, 2),
    part(new THREE.BoxGeometry(0.09, 0.06, 0.23).translate(-0.085, 0.04, 0.04), SHOE, 1),
    part(new THREE.BoxGeometry(0.09, 0.06, 0.23).translate(0.085, 0.04, 0.04), SHOE, 2),
    part(limb(0.055, 0.05, 0.3, -0.225, 1.4), UPPER, 3),
    part(limb(0.055, 0.05, 0.3, 0.225, 1.4), UPPER, 4),
    part(limb(0.04, 0.034, 0.34, -0.23, 1.13), SKIN, 3),
    part(limb(0.04, 0.034, 0.34, 0.23, 1.13), SKIN, 4),
  ])!;
}

function woman() {
  const drape = new THREE.LatheGeometry([[0.3, 0.03], [0.27, 0.2], [0.21, 0.6], [0.19, 0.88], [0.15, 1.04]].map(([r, y]) => new THREE.Vector2(r, y)), 14).scale(1, 1, 0.82);
  // The end of the sari over the shoulder.
  const fall = new THREE.PlaneGeometry(0.2, 0.72, 1, 4).rotateX(0.1).translate(0.09, 1.08, -0.15);
  return mergeGeometries([
    part(new THREE.SphereGeometry(0.1, 12, 10).scale(0.92, 1.15, 1).translate(0, 1.5, 0.01), SKIN),
    part(new THREE.SphereGeometry(0.108, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55).scale(0.97, 1.12, 1.05).translate(0, 1.522, -0.014), HAIR),
    part(new THREE.CapsuleGeometry(0.036, 0.26, 4, 8).translate(0, 1.32, -0.115), HAIR),
    part(new THREE.CylinderGeometry(0.04, 0.05, 0.12, 8).translate(0, 1.36, 0), SKIN),
    part(new THREE.CapsuleGeometry(0.14, 0.24, 5, 12).scale(1.1, 1, 0.72).translate(0, 1.13, 0), UPPER),
    part(drape, LOWER),
    part(fall, LOWER),
    part(new THREE.TorusGeometry(0.17, 0.045, 6, 14, Math.PI).rotateZ(0.9).rotateY(0.2).scale(1, 1.4, 0.8).translate(0, 1.1, 0.05), LOWER),
    part(new THREE.BoxGeometry(0.08, 0.05, 0.2).translate(-0.07, 0.03, 0.06), SHOE, 1),
    part(new THREE.BoxGeometry(0.08, 0.05, 0.2).translate(0.07, 0.03, 0.06), SHOE, 2),
    part(limb(0.045, 0.04, 0.24, -0.2, 1.31), UPPER, 3),
    part(limb(0.045, 0.04, 0.24, 0.2, 1.31), UPPER, 4),
    part(limb(0.034, 0.03, 0.34, -0.205, 1.09), SKIN, 3),
    part(limb(0.034, 0.03, 0.34, 0.205, 1.09), SKIN, 4),
  ])!;
}

const move = /* glsl */ `
attribute vec2 made;
attribute vec4 from;
attribute vec4 gait;
attribute vec3 upper;
attribute vec3 lower;
vec3 stroll(vec3 p, out vec2 way) {
  // There and back again along the side of the road, for ever.
  vec2 span = from.zw - from.xy;
  float reach = max(length(span), 0.01);
  float gone = time * gait.x + gait.y * reach * 2.0;
  float lap = mod(gone, reach * 2.0);
  float back = step(reach, lap);
  way = span / reach * (1.0 - 2.0 * back);
  vec2 at = from.xy + span / reach * (back > 0.5 ? reach * 2.0 - lap : lap);
  float beat = gone * 4.4 + gait.y * 9.0;
  float swing = 0.0;
  float hinge = 0.88;
  if (made.y > 2.5) { swing = sin(beat) * (made.y > 3.5 ? 0.5 : -0.5); hinge = 1.38; }
  else if (made.y > 0.5) swing = sin(beat) * (made.y > 1.5 ? -0.55 : 0.55);
  if (swing != 0.0) {
    vec2 r = vec2(p.y - hinge, p.z);
    p.y = hinge + r.x * cos(swing) - r.y * sin(swing);
    p.z = r.x * sin(swing) + r.y * cos(swing);
  }
  p.y += abs(cos(beat)) * 0.025;
  p *= gait.z;
  // Forward is +z.
  p.xz = vec2(p.z * way.x + p.x * -way.y, p.z * way.y + p.x * way.x);
  p.xz += at;
  return p;
}`;

const tops = ["#e8e6df", "#3f6f9c", "#b2372f", "#2f6d59", "#d7b04a", "#54596b", "#9a4f7c", "#c96f3b", "#7da6c4"].map((c) => new THREE.Color(c));
const trousers = ["#2b2f3a", "#4a4640", "#6a5b48", "#23303f", "#3b3b3b"].map((c) => new THREE.Color(c));
const saris = ["#c2255c", "#e0632b", "#1f7a6d", "#7a2f8f", "#d9a520", "#2f62b5", "#a8322a", "#3f8f3a"].map((c) => new THREE.Color(c));

export interface Stroll {
  from: [number, number];
  to: [number, number];
  /** A number from 0 to 1 that decides who it is. */
  who: number;
}

/** People who walk along the roads. The graphics card moves them, so a crowd costs no more than one. */
export class People {
  private readonly shapes = [man(), woman()];
  readonly material: THREE.Material;
  private readonly depth: THREE.Material;

  constructor(air: Air, surface: Surface) {
    this.material = extend(surface({ roughness: 0.8, envMapIntensity: 0.8 }), air, {
      vertexPars: `${move}\nvarying vec3 vCloth;`,
      vertexNormal: /* glsl */ `
        vec2 facing;
        vec3 walked = stroll(position, facing);
        objectNormal.xz = vec2(objectNormal.z * facing.x - objectNormal.x * facing.y, objectNormal.z * facing.y + objectNormal.x * facing.x);
        vec3 skin = mix(vec3(0.22, 0.09, 0.042), vec3(0.46, 0.21, 0.105), gait.w);
        vCloth = made.x < 0.5 ? skin : made.x < 1.5 ? upper : made.x < 2.5 ? lower : made.x < 3.5 ? vec3(0.012, 0.01, 0.01) : vec3(0.05, 0.035, 0.025);`,
      vertex: "transformed = walked;",
      pars: "varying vec3 vCloth;",
      colour: "diffuseColor.rgb = vCloth;",
    });
    this.depth = extend(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }), air, { vertexPars: move, vertex: "vec2 facing;\ntransformed = stroll(position, facing);" });
  }

  /** One group per kind of person, for one part of the town. */
  crowd(list: Stroll[], x: number, z: number, reach: number) {
    return this.shapes.flatMap((shape, kind) => {
      const mine = list.filter((s) => (s.who * 10) % 1 < 0.42 === (kind === 1));
      if (!mine.length) return [];
      const g = new THREE.InstancedBufferGeometry();
      for (const name of ["position", "normal", "made"] as const) g.setAttribute(name, shape.getAttribute(name));
      const put = (name: string, size: number, of: (s: Stroll) => number[]) => g.setAttribute(name, new THREE.InstancedBufferAttribute(new Float32Array(mine.flatMap(of)), size));
      const pick = (from: THREE.Color[], n: number) => from[Math.floor(n * from.length) % from.length]!.toArray();
      put("from", 4, (s) => [...s.from, ...s.to]);
      put("gait", 4, (s) => [0.85 + ((s.who * 37) % 1) * 0.5, (s.who * 71) % 1, 0.92 + ((s.who * 13) % 1) * 0.14, (s.who * 7) % 1]);
      put("upper", 3, (s) => pick(kind ? saris : tops, (s.who * 29) % 1));
      put("lower", 3, (s) => pick(kind ? saris : trousers, (s.who * 53) % 1));
      g.instanceCount = mine.length;
      g.boundingSphere = new THREE.Sphere(new THREE.Vector3(x, 1, z), reach);
      const mesh = new THREE.Mesh(g, this.material);
      mesh.customDepthMaterial = this.depth;
      mesh.castShadow = true;
      mesh.matrixAutoUpdate = false;
      return [mesh];
    });
  }

  dispose() {
    this.shapes.forEach((s) => s.dispose());
    this.material.dispose();
    this.depth.dispose();
  }
}
