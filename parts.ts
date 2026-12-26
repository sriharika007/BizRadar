import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

export const ink = "#0b3b40";
export const paper = "#fbfcfa";
export const plaster = "#eef1ea";
export const marigold = "#f6ae2d";
export const rival = "#c42b6e";
export const demand = "#0077b6";

/** Paints a whole shape one colour, so shapes of many colours can share one material and one draw. */
export function tint<G extends THREE.BufferGeometry>(geometry: G, colour: string) {
  const c = new THREE.Color(colour);
  const n = geometry.attributes.position!.count;
  const colours = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(colours, i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return geometry;
}

export function box(w: number, h: number, d: number, x: number, y: number, z: number, colour: string) {
  // y is the bottom, because everything stands on something.
  return tint(new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z), colour);
}
export const tube = (top: number, bottom: number, h: number, x: number, y: number, z: number, colour: string, sides = 20) =>
  tint(new THREE.CylinderGeometry(top, bottom, h, sides).translate(x, y + h / 2, z), colour);

export function merge(parts: THREE.BufferGeometry[]) {
  // Shapes with and without an index cannot be joined.
  const whole = mergeGeometries(parts.map((p) => (p.index ? p.toNonIndexed() : p)));
  parts.forEach((p) => p.dispose());
  return whole;
}

export const clamp01 = (n: number) => Math.max(0, Math.min(1, n));
/** How far `n` is from `a` to `b`, eased at both ends. */
export const ramp = (n: number, a: number, b: number) => {
  const t = clamp01((n - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Arrives a little too far and settles back. */
export const pop = (t: number) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2);
/** Eases towards a target at the same pace on any screen. */
export const chase = (from: number, to: number, speed: number, dt: number) => to + (from - to) * Math.exp(-speed * dt);

/** The same "random" street every time. */
export function dice(seed: number) {
  let s = seed;
  return () => {
    s = (s * 1664525 + 1013904223) % 4294967296;
    return s / 4294967296;
  };
}

export function disposeAll(root: THREE.Object3D) {
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return;
    o.geometry.dispose();
    for (const m of [o.material].flat() as THREE.MeshLambertMaterial[]) {
      m.map?.dispose();
      m.dispose();
    }
    o.customDepthMaterial?.dispose();
    if (o instanceof THREE.InstancedMesh) o.dispose();
  });
}
