import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { box, merge, tint } from "../three/parts";

const rubber = "#17191a";
const glass = "#26343a";
const steel = "#a9b0b2";

const wheel = (x: number, z: number, r: number, wide: number) => [
  tint(new THREE.CylinderGeometry(r, r, wide, 18).rotateX(Math.PI / 2).translate(x, r, z), rubber),
  tint(new THREE.CylinderGeometry(r * 0.52, r * 0.52, wide + 0.02, 12).rotateX(Math.PI / 2).translate(x, r, z), steel),
];
const soft = (w: number, h: number, d: number, x: number, y: number, z: number, colour: string, r = 0.08) => tint(new RoundedBoxGeometry(w, h, d, 3, Math.min(r, w / 2.01, h / 2.01, d / 2.01)).translate(x, y + h / 2, z), colour);

/** A side view as a list of corners, pulled out to its full width. */
function pulled(points: [number, number][], wide: number, colour: string, bevel = 0.05) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const g = new THREE.ExtrudeGeometry(shape, { depth: wide - bevel * 2, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, steps: 1 });
  return tint(g.translate(0, 0, -wide / 2 + bevel), colour);
}

export const kinds = ["auto", "bike", "car", "van", "bus"] as const;
export type Kind = (typeof kinds)[number];

/** All of them face +x and stand on the ground. */
export function makeVehicles(): Record<Kind, THREE.BufferGeometry> {
  const yellow = "#f2b417";
  const auto = merge([
    pulled([[-1.25, 0.32], [-1.3, 0.85], [-1.22, 1.05], [-0.35, 1.05], [-0.3, 0.42], [0.55, 0.42], [0.72, 1.0], [0.98, 1.0], [1.28, 0.6], [1.25, 0.34]], 1.26, yellow),
    // Hood of black canvas, open at the sides.
    pulled([[-1.28, 1.0], [-1.24, 1.66], [-1.0, 1.8], [0.66, 1.8], [0.86, 1.7], [0.8, 1.64], [-0.35, 1.64], [-0.42, 1.0]], 1.3, "#141a1a", 0.04),
    tint(new THREE.BoxGeometry(0.03, 0.68, 1.12).rotateZ(0.14).translate(0.8, 1.33, 0), glass),
    ...[-0.58, 0.58].map((z) => tint(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 8).rotateZ(0.14).translate(0.8, 1.35, z), "#101414")),
    soft(0.5, 0.16, 1.05, -0.72, 0.62, 0, "#5c1f1a"),
    soft(0.16, 0.5, 1.05, -1.02, 0.74, 0, "#5c1f1a"),
    // The driver, in khaki.
    soft(0.26, 0.5, 0.42, 0.12, 0.72, 0, "#a28a5a", 0.12),
    tint(new THREE.SphereGeometry(0.11, 12, 10).translate(0.14, 1.36, 0), "#6f4730"),
    tint(new THREE.SphereGeometry(0.115, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.5).translate(0.125, 1.38, 0), "#0d0c0c"),
    tint(new THREE.CylinderGeometry(0.09, 0.09, 0.06, 16).rotateZ(Math.PI / 2).translate(1.24, 0.78, 0), "#fff6dc"),
    soft(0.02, 0.1, 0.34, -1.3, 0.62, 0, "#f4f4ee"),
    ...wheel(-0.86, 0.56, 0.24, 0.12), ...wheel(-0.86, -0.56, 0.24, 0.12), ...wheel(0.98, 0, 0.24, 0.12),
  ]);

  const bike = merge([
    ...wheel(-0.62, 0, 0.3, 0.1), ...wheel(0.64, 0, 0.3, 0.1),
    pulled([[-0.75, 0.68], [-0.1, 0.6], [0.05, 0.42], [0.3, 0.45], [0.42, 0.75], [0.38, 0.9], [0.1, 0.92], [-0.1, 0.78], [-0.8, 0.82]], 0.26, "#8f1d1d", 0.04),
    soft(0.7, 0.1, 0.26, -0.42, 0.78, 0, "#15171a"),
    soft(0.34, 0.26, 0.22, 0.05, 0.3, 0, "#6d7274"),
    tint(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 8).rotateZ(0.42).translate(0.52, 0.62, 0), steel),
    tint(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8).rotateX(Math.PI / 2).translate(0.36, 1.0, 0), "#1c1e20"),
    tint(new THREE.SphereGeometry(0.085, 12, 10).translate(0.52, 0.88, 0), "#fff6dc"),
    tint(new THREE.CylinderGeometry(0.04, 0.05, 0.6, 10).rotateZ(Math.PI / 2 + 0.08).translate(-0.45, 0.32, 0.15), steel),
    // Rider with a helmet.
    tint(new THREE.CapsuleGeometry(0.17, 0.32, 5, 12).scale(0.8, 1, 1.15).rotateZ(-0.16).translate(-0.22, 1.18, 0), "#3f6f9c"),
    tint(new THREE.SphereGeometry(0.14, 14, 12).translate(-0.12, 1.58, 0), "#1b1d20"),
    tint(new THREE.SphereGeometry(0.1, 12, 10).scale(0.6, 0.7, 0.9).translate(-0.02, 1.56, 0), "#6f4730"),
    ...[-1, 1].flatMap((s) => [
      tint(new THREE.CapsuleGeometry(0.075, 0.42, 4, 8).rotateZ(1.25).translate(-0.02, 0.86, s * 0.17), "#2b2f3a"),
      tint(new THREE.CapsuleGeometry(0.06, 0.36, 4, 8).rotateZ(-0.12).translate(0.18, 0.6, s * 0.2), "#2b2f3a"),
      tint(new THREE.CapsuleGeometry(0.045, 0.42, 4, 8).rotateZ(1.05).translate(0.1, 1.17, s * 0.26), "#3f6f9c"),
    ]),
  ]);

  const body = (colour: string) =>
    merge([
      pulled([[-1.85, 0.32], [-1.9, 0.72], [-1.75, 0.9], [1.05, 0.88], [1.75, 0.74], [1.88, 0.6], [1.86, 0.32]], 1.66, colour, 0.07),
      pulled([[-1.72, 0.86], [-1.5, 1.4], [-1.2, 1.5], [0.25, 1.5], [0.55, 1.42], [1.08, 0.86]], 1.48, glass, 0.07),
      // Well above the glass. Two sheets at the same height would flicker.
      pulled([[-1.46, 1.44], [-1.2, 1.57], [0.25, 1.57], [0.46, 1.44]], 1.44, colour, 0.04),
      ...[-0.72, 0.0].map((x) => box(0.07, 0.6, 1.63, x, 0.9, 0, colour)),
      soft(0.08, 0.12, 1.5, 1.86, 0.34, 0, "#1c1f21"),
      soft(0.08, 0.12, 1.5, -1.88, 0.34, 0, "#1c1f21"),
      ...[-0.6, 0.6].flatMap((z) => [soft(0.06, 0.13, 0.32, 1.83, 0.58, z, "#fff6dc", 0.03), soft(0.05, 0.16, 0.24, -1.89, 0.66, z, "#a3201b", 0.02)]),
      ...[-1.15, 1.2].flatMap((x) => [...wheel(x, 0.76, 0.31, 0.2), ...wheel(x, -0.76, 0.31, 0.2)]),
    ]);

  const van = merge([
    pulled([[0.62, 0.4], [0.62, 1.86], [1.35, 1.86], [1.72, 1.12], [1.86, 1.0], [1.86, 0.4]], 1.5, "#f0f0ea", 0.05),
    pulled([[1.0, 1.16], [1.0, 1.7], [1.38, 1.72], [1.68, 1.16]], 1.54, glass, 0.03),
    box(2.6, 0.12, 1.6, -0.72, 0.62, 0, "#46505a"),
    ...[-0.78, 0.78].map((z) => box(2.6, 0.5, 0.05, -0.72, 0.74, z, "#2f6d8c")),
    box(0.05, 0.5, 1.6, -2, 0.74, 0, "#2f6d8c"),
    // Today's load.
    soft(0.8, 0.62, 0.62, -1.4, 0.74, 0.34, "#c9b48a"), soft(0.8, 0.8, 0.62, -1.42, 0.74, -0.36, "#b89a68"), soft(0.7, 0.55, 1.2, -0.4, 0.74, 0, "#8aa06a"),
    ...[-0.55, 0.55].map((z) => soft(0.05, 0.15, 0.24, 1.86, 0.66, z, "#fff6dc", 0.02)),
    ...[-1.35, 1.2].flatMap((x) => [...wheel(x, 0.68, 0.33, 0.2), ...wheel(x, -0.68, 0.33, 0.2)]),
  ]);

  const red = "#b8231f";
  const bus = merge([
    soft(9.6, 1.1, 2.4, 0, 0.45, 0, red, 0.12),
    soft(9.6, 1.35, 2.38, 0, 1.45, 0, "#efe9da", 0.14),
    soft(9.3, 0.12, 2.2, 0, 2.78, 0, "#d9d3c4", 0.05),
    soft(0.08, 1.1, 2.1, 4.77, 1.5, 0, glass, 0.03),
    ...[-1, 1].flatMap((s) => Array.from({ length: 7 }, (_, i) => soft(1.05, 0.72, 0.05, -4 + i * 1.18, 1.72, s * 1.18, glass, 0.02))),
    box(9.6, 0.08, 2.42, 0, 1.4, 0, "#e3b23c"),
    ...[-0.85, 0.85].map((z) => soft(0.06, 0.22, 0.34, 4.79, 0.8, z, "#fff6dc", 0.02)),
    soft(0.06, 0.3, 1.5, 4.8, 2.5, 0, "#1d2224", 0.02),
    ...[-3, 3.1].flatMap((x) => [...wheel(x, 1.06, 0.48, 0.28), ...wheel(x, -1.06, 0.48, 0.28)]),
  ]);
  return { auto, bike, car: body("#d8dbdc"), van, bus };
}

export const lengthOf: Record<Kind, number> = { auto: 2.7, bike: 1.9, car: 3.9, van: 4, bus: 9.8 };
