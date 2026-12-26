import * as THREE from "three";
import { aerialPars, type Aerial } from "./aerial";
import type { Surface } from "./floor";
import { bump, extend, type Air } from "./shader";
import { still } from "./shadows";
import { chance, wallOf, type Building, type Town } from "./town";

/** One piece of the town, in metres. Big enough for few draws, small enough to skip what is out of sight. */
const PIECE = 384;
export const PARAPET = 0.95;

/** Painted plaster, as on any street around Hyderabad. */
const paints = ["#efe4cc", "#e9e7df", "#e8cf8b", "#e6b795", "#d9a3a0", "#b9d2b4", "#a8c6d4", "#d8a550", "#c9825f", "#b8b0a4", "#8fb8ad", "#f1ead9", "#e3d3b4", "#cdd9dd", "#e0c0a8", "#a79f94"].map((c) => new THREE.Color(c));

export const storeysOf = (top: number) => Math.max(1, Math.floor(top / 3.05 + 0.35));
export const paintOf = (b: Building) => paints[Math.floor(chance(b.x, b.z) * paints.length)]!;

const facade = /* glsl */ `
varying float vAlong;
/*
 * The same at every point of a wall, so handed over as they are. Blended between
 * the corners, some graphics chips get them wrong by a hair from one point to the
 * next. Whatever is rounded from them then differs too, and every window turns
 * into flickering noise.
 */
flat varying vec3 vWall;
flat varying vec4 vOwn;
flat varying vec3 vOut;
float wallRough;
vec3 wallGlow;
vec3 wallTilt;
float wallFar;
/** What a wall looks like when a window is smaller than a point of the screen, and how much of that to show. */
vec3 wallPlain;
float wallVague;

/* A room behind an open shutter, worked out from where the look goes in. */
vec3 room(vec2 at, vec2 slant, float ww, float head, vec2 id) {
  // Looking straight in, the side walls are never reached. The sign has to stay right even then,
  // or the point lies far behind the visitor and comes out as a blinding dot.
  vec2 way = mix(vec2(-1.0), vec2(1.0), step(0.0, slant));
  vec3 dir = vec3(way * max(abs(slant), 0.0001), 1.0);
  vec3 reach = vec3((way.x * ww - at.x) / dir.x, ((way.y > 0.0 ? head : 0.0) - at.y) / dir.y, 2.6);
  float t = max(0.0, min(reach.x, min(reach.y, reach.z)));
  vec3 hit = vec3(at, 0.0) + dir * t;
  vec3 c;
  if (t == reach.z || t == reach.x) {
    // Shelves full of goods.
    float w = t == reach.z ? hit.x : hit.z;
    float shelf = hit.y / 0.42;
    vec2 cell = vec2(floor(w / 0.17), floor(shelf));
    float n = hash(cell + id * 7.0);
    vec3 goods = n < 0.2 ? vec3(0.72, 0.14, 0.08) : n < 0.4 ? vec3(0.85, 0.62, 0.12) : n < 0.55 ? vec3(0.12, 0.35, 0.5) : n < 0.7 ? vec3(0.8, 0.78, 0.7) : n < 0.85 ? vec3(0.14, 0.42, 0.2) : vec3(0.45, 0.2, 0.3);
    float full = step(fract(shelf), 0.45 + 0.35 * fract(n * 17.0)) * step(0.1, fract(w / 0.17));
    c = mix(vec3(0.34, 0.27, 0.19), goods, full * step(0.4, hit.y) * step(hit.y, head - 0.35));
    if (hit.y < 0.85 && t == reach.z) c = vec3(0.3, 0.22, 0.15);
  } else c = dir.y > 0.0 ? vec3(0.85, 0.82, 0.74) : vec3(0.34, 0.31, 0.28) * (0.8 + 0.2 * step(0.5, fract(hit.x) ) );
  return c * (1.05 - hit.z * 0.26);
}

void paintWall(inout vec3 c) {
  vec3 way = vWorld - cameraPosition;
  wallFar = length(way);
  way /= wallFar;
  wallGlow = vec3(0.0);
  wallTilt = vec3(0.0);
  wallRough = 0.88;
  wallPlain = c;
  wallVague = 0.0;
  if (vOwn.z > 0.5) {
    vec3 seen = aerial(vWorld.xz, 0.0);
    float stain = texture2D(noiseMap, vWorld.xz * 0.11 + vOwn.xy).r;
    float grit = texture2D(noiseMap, vWorld.xz * 0.9).g;
    c = mix(mix(c, vec3(0.5, 0.48, 0.45), 0.72), seen * 1.1, farBox.w * 0.8) * (0.62 + 0.42 * stain + 0.32 * grit);
    return;
  }
  float u = vAlong;
  float y = vWorld.y;
  float top = vWall.y;
  float front = vWall.z;
  float over = y - top;
  // Metres that one point of the screen covers. Asked for up here, where every point of the wall passes by.
  float point = max(fwidth(u), fwidth(y));
  float broad = texture2D(noiseMap, vec2(u, y) * 0.047 + vOwn.xy * 5.0).r;
  float fine = texture2D(noiseMap, vec2(u, y) * 0.62).g;
  float drip = texture2D(noiseMap, vec2(u * 0.23 + vOwn.x * 7.0, y * 0.019 + vOwn.y * 3.0)).r;
  c *= 0.8 + 0.26 * broad + 0.14 * fine;
  // Far away, windows would sparkle as one walks. They melt into the wall instead.
  wallPlain = c * 0.84;
  wallVague = smoothstep(0.22, 0.8, point);
  if (wallVague >= 1.0) return;
  if (!gl_FrontFacing) {
    // The inside of the wall around the roof.
    c = mix(c, vec3(0.42, 0.4, 0.37), 0.45 + 0.3 * drip);
    return;
  }
  // Rain runs down from the roof and leaves dark streaks. Earth splashes up from below.
  c = mix(c, c * vec3(0.5, 0.48, 0.45), smoothstep(0.5, 0.78, drip) * falls(-0.3, 3.4, -over) * 0.8);
  c = mix(c, vec3(0.36, 0.27, 0.19), falls(0.0, 1.0, y + (broad - 0.5) * 1.1) * 0.6);

  float storeys = max(1.0, floor(top / 3.05 + 0.35));
  float fh = top / storeys;
  float level = min(floor(y / fh), storeys);
  float v = y - level * fh;
  float bays = max(1.0, floor(vWall.x / 3.1));
  float bw = vWall.x / bays;
  float bay = clamp(floor(u / bw), 0.0, bays - 1.0);
  float h = u - (bay + 0.5) * bw;
  vec2 id = vec2(bay + floor(vOwn.x * 255.0 + 0.5) * 3.0, level * 7.0 + floor(vOwn.y * 255.0 + 0.5));
  float r = hash(id);

  // A band marks each floor, with a soft shade under it.
  float band = level > 0.5 ? falls(0.13, 0.15 + wallFar * 0.0015, v) : 0.0;
  c = mix(c, min(c * 1.18 + 0.03, vec3(0.92)), band * 0.75);
  if (over < 0.0) c *= 1.0 - 0.34 * smoothstep(fh - 0.5, fh, v);
  // The rim of the roof.
  c = mix(c, vec3(0.6, 0.58, 0.54), smoothstep(${(PARAPET - 0.12).toFixed(2)}, ${(PARAPET - 0.1).toFixed(2)}, over) * 0.8);
  if (over > 0.0 || top < 2.4) return;

  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), vOut));
  float into = max(-dot(way, vOut), 0.07);
  vec2 slant = vec2(dot(way, right), way.y) / into;
  bool shop = front > 0.5 && level < 0.5 && vOwn.w > 0.5;
  bool door = !shop && level < 0.5 && front > 0.5 && abs(bay - min(floor(vOwn.x * bays), bays - 1.0)) < 0.5;
  if (!shop && !door && r > (front > 0.5 ? 0.95 : 0.55)) return;
  float ww = shop ? bw * 0.5 - 0.17 : door ? 0.5 : min(0.42 + 0.3 * vOwn.y, bw * 0.5 - 0.4);
  float head = min(shop ? 2.55 : 2.2, fh - 0.32);
  float sill = shop ? 0.12 : door ? 0.1 : head - 1.25;
  if (ww < 0.25) return;
  float soft = point * 0.75 + 0.004;
  vec2 e = vec2(ww - abs(h), min(v - sill, head - v));
  float hole = smoothstep(-soft, soft, min(e.x, e.y));

  // A plaster frame, and the ledge that keeps the sun and rain off, with its shadow.
  if (!shop) {
    float rim = smoothstep(-soft, soft, min(ww + 0.09 - abs(h), min(v - sill + 0.09, head + 0.09 - v)));
    c = mix(c, min(c * 1.25 + 0.04, vec3(0.93)), rim * 0.7);
    float ledge = smoothstep(-soft, soft, ww + 0.24 - abs(h)) * smoothstep(-soft, soft, 0.055 - abs(v - head - 0.2));
    float shade = smoothstep(-0.06, 0.06, ww + 0.24 - abs(h)) * step(v, head + 0.14) * falls(0.0, 0.75, head + 0.14 - v);
    c *= 1.0 - 0.5 * shade;
    c = mix(c, min(c * 1.3 + 0.05, vec3(0.9)), ledge);
  }
  if (hole <= 0.0) return;

  float near = falls(55.0, 130.0, wallFar);
  float deep = shop ? 0.3 : 0.17;
  vec2 back = vec2(h, v) + slant * deep * near;
  vec2 eb = vec2(ww - abs(back.x), min(back.y - sill, head - back.y));
  float inside = smoothstep(-soft, soft, min(eb.x, eb.y));
  float lamp = step(shop ? 0.18 : 0.52, fract(r * 91.7));
  vec3 warm = mix(vec3(1.0, 0.62, 0.27), vec3(0.8, 0.9, 1.0), step(0.72, fract(r * 47.3)));
  vec3 in_;
  float rough = 0.85;
  vec3 light = vec3(0.0);
  if (shop) {
    float pull = fract(r * 13.7 + vOwn.y);
    if (pull < 0.36) {
      // Rolled down for the day.
      vec3 steel = pull < 0.12 ? vec3(0.09, 0.2, 0.33) : pull < 0.24 ? vec3(0.13, 0.29, 0.23) : vec3(0.42, 0.43, 0.43);
      float ribs = back.y / 0.085;
      in_ = steel * (0.78 + 0.3 * fine) * (1.0 - 0.3 * falls(60.0, 90.0, wallFar) * smoothstep(0.6, 1.0, fract(ribs)));
      in_ = mix(in_, vec3(0.3, 0.2, 0.13), falls(0.0, 0.7, back.y) * 0.45 + 0.35 * smoothstep(0.62, 0.8, drip));
      wallTilt = vec3(0.0, sin(ribs * 6.2832) * 0.5 * falls(14.0, 40.0, wallFar), 0.0);
      rough = 0.5;
    } else {
      in_ = room(back, slant, ww, head, id);
      light = in_ * warm * mix(0.3, 1.05 * lamp, night);
      in_ *= 0.4;
    }
  } else if (door) {
    vec3 wood = fract(r * 5.1) < 0.4 ? vec3(0.24, 0.11, 0.055) : fract(r * 5.1) < 0.7 ? vec3(0.1, 0.24, 0.27) : vec3(0.3, 0.19, 0.1);
    vec2 panel = abs(fract(vec2(back.x / ww * 0.99 + 0.5, back.y / 0.62)) - 0.5);
    in_ = wood * (0.72 + 0.4 * step(max(panel.x, panel.y), 0.4)) * (0.8 + 0.3 * fine);
    rough = 0.6;
  } else {
    // Glass with a curtain behind it, two panes and an iron grille.
    float cloth = fract(r * 29.3);
    vec3 behind = cloth < 0.4 ? vec3(0.02, 0.026, 0.03) : cloth < 0.6 ? vec3(0.32, 0.2, 0.12) : cloth < 0.8 ? vec3(0.13, 0.2, 0.24) : vec3(0.4, 0.37, 0.3);
    behind *= 0.7 + 0.3 * sin(back.x * 38.0);
    in_ = mix(vec3(0.02, 0.028, 0.034), behind, 0.65);
    float bar = max(falls(0.022, 0.026 + soft, abs(back.x)), falls(0.03, 0.034 + soft, min(eb.x, eb.y)));
    in_ = mix(in_, vec3(0.4, 0.37, 0.32), bar);
    rough = mix(0.24, 0.6, bar);
    light = warm * night * lamp * (0.35 + 0.65 * cloth) * 0.7 * (1.0 - bar);
    float grille = smoothstep(0.4, 0.44, abs(fract(v / 0.155) - 0.5)) * falls(20.0, 45.0, wallFar);
    in_ = mix(in_, vec3(0.62, 0.6, 0.55) * step(0.5, vOwn.x) + 0.06, grille * 0.85);
    rough = mix(rough, 0.6, grille);
    light *= 1.0 - grille * 0.8;
  }
  // The sides of the opening lie in shade.
  vec3 reveal = c * (0.42 + 0.2 * step(0.0, slant.y));
  in_ = mix(reveal, in_, inside);
  // And the wall above throws a shadow on what is set back.
  in_ *= 1.0 - 0.45 * falls(0.0, 0.55, head - v);
  c = mix(c, in_, hole);
  // Panes far away do not flash in the sun.
  rough = mix(0.8, rough, falls(35.0, 120.0, wallFar));
  wallRough = mix(wallRough, mix(0.9, rough, inside), hole);
  wallGlow = light * hole * inside;
  wallTilt *= hole * inside;
}`;

/** All the buildings, in pieces. */
export class Houses {
  readonly group = new THREE.Group();
  readonly material: THREE.Material;
  /** Tells the graphics card what lies in front, so that hidden walls are never painted. */
  private readonly outline = new THREE.MeshBasicMaterial({ colorWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 2 });
  private readonly shops = new Set<Building>();

  constructor(
    private readonly town: Town,
    private readonly air: Air,
    aerial: Aerial,
    surface: Surface,
  ) {
    this.material = extend(surface({ vertexColors: true, roughness: 0.69, side: THREE.DoubleSide }), air, {
      uniforms: aerial.uniforms,
      vertexPars: "attribute vec4 wall;\nattribute vec4 own;\nvarying float vAlong;\nflat varying vec3 vWall;\nflat varying vec4 vOwn;\nflat varying vec3 vOut;",
      vertex: "vAlong = wall.x; vWall = wall.yzw; vOwn = own; vOut = normal;",
      pars: `${aerialPars}${bump}${facade}`,
      colour: /* glsl */ `
        paintWall(diffuseColor.rgb);
        diffuseColor.rgb = mix(diffuseColor.rgb, wallPlain, wallVague);
        wallGlow = mix(wallGlow, vec3(1.0, 0.72, 0.42) * night * 0.05, wallVague);`,
      rough: "roughnessFactor = wallRough;",
      normal: /* glsl */ `
        if (vOwn.z < 0.5) {
          float close = 0.3 * falls(8.0, 45.0, wallFar) * step(0.8, wallRough);
          vec3 right = cross(vec3(0.0, 1.0, 0.0), vOut);
          normal = bumped(normal, vec2(vAlong, vWorld.y) * 0.9, close, right, vec3(0.0, 1.0, 0.0));
          normal = normalize(normal + (viewMatrix * vec4(right * wallTilt.x + vec3(0.0, wallTilt.y, 0.0), 0.0)).xyz);
        }`,
      glow: "totalEmissiveRadiance += wallGlow;",
    });
  }

  /** Buildings with one of these at street level get a shutter in place of a front door. */
  setShops(buildings: Iterable<Building>) {
    for (const b of buildings) this.shops.add(b);
  }

  /** Whether the ground floor facing the road is a shop. Many along the main roads are, whoever keeps them. */
  isShop(b: Building) {
    if (this.shops.has(b)) return true;
    const front = this.town.frontOf(b);
    if (!front || front.long < 3 || b.size < 18) return false;
    const road = this.town.nearestRoad(b.x, b.z, 26, (r) => r.kind <= 3);
    return Boolean(road) && chance(b.x * 3, b.z) < 0.7;
  }

  /** Builds the town piece by piece, so the page can breathe in between. */
  *build(): Generator<number> {
    const pieces = new Map<string, Building[]>();
    for (const b of this.town.buildings) {
      const key = `${Math.floor(b.x / PIECE)}/${Math.floor(b.z / PIECE)}`;
      const list = pieces.get(key);
      if (list) list.push(b);
      else pieces.set(key, [b]);
    }
    let done = 0;
    for (const list of pieces.values()) {
      const mesh = this.piece(list);
      const outline = new THREE.Mesh(mesh.geometry, this.outline);
      mesh.renderOrder = -10;
      outline.renderOrder = -20;
      mesh.matrixAutoUpdate = outline.matrixAutoUpdate = false;
      this.group.add(outline, still(mesh));
      yield ++done / pieces.size;
    }
  }

  private piece(list: Building[]) {
    const corners = list.reduce((n, b) => n + b.ring.length / 2, 0);
    const n = corners * 5;
    const position = new Float32Array(n * 3);
    const normal = new Int8Array(n * 4);
    const wall = new Float32Array(n * 4);
    const own = new Uint8Array(n * 4);
    const colour = new Uint8Array(n * 4);
    const index = new Uint32Array(corners * 6 + Math.max(0, corners - 2 * list.length) * 3);
    let [at, to, tall] = [0, 0, 0];
    for (const b of list) {
      const { ring } = b;
      const count = ring.length / 2;
      const paint = paintOf(b);
      const seeds = [Math.floor(chance(b.x, b.z + 1) * 255), Math.floor(chance(b.x + 1, b.z) * 255)] as const;
      const front = this.town.frontOf(b);
      const shop = this.isShop(b) ? 255 : 0;
      const rim = b.size > 26 && b.top > 2.6 ? PARAPET : 0.12;
      tall = Math.max(tall, b.top + rim);
      const put = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, long: number, face: number, roof: number) => {
        position.set([x, y, z], at * 3);
        normal.set([nx * 127, ny * 127, nz * 127, 0], at * 4);
        wall.set([u, long, b.top, face], at * 4);
        own.set([seeds[0], seeds[1], roof, shop], at * 4);
        colour.set([paint.r * 255, paint.g * 255, paint.b * 255, 255], at * 4);
        return at++;
      };
      // Houses that touch share a wall on the map. Each draws in by a finger's width, or the two walls would flicker.
      const slim = 0.012 + chance(b.z, b.x) * 0.024;
      const lift = chance(b.x, b.z + 2) * 0.03;
      const walls = Array.from({ length: count }, (_, i) => wallOf(b, i * 2));
      const inner = walls.map((w, i) => {
        const o = walls[(i + count - 1) % count]!;
        const k = slim / Math.max(0.35, 1 + w.nx * o.nx + w.nz * o.nz);
        return [ring[i * 2]! - (w.nx + o.nx) * k, ring[i * 2 + 1]! - (w.nz + o.nz) * k] as const;
      });
      for (const [i, w] of walls.entries()) {
        const face = front?.i === i * 2 ? 1 : 0;
        const [[ex, ez], [x, z]] = [inner[i]!, inner[(i + 1) % count]!];
        const high = b.top + rim;
        const a = put(x, 0, z, w.nx, 0, w.nz, 0, w.long, face, 0);
        put(ex, 0, ez, w.nx, 0, w.nz, w.long, w.long, face, 0);
        put(ex, high, ez, w.nx, 0, w.nz, w.long, w.long, face, 0);
        put(x, high, z, w.nx, 0, w.nz, 0, w.long, face, 0);
        index.set([a, a + 1, a + 2, a, a + 2, a + 3], to);
        to += 6;
      }
      const roof = at;
      const outline: THREE.Vector2[] = [];
      for (let i = 0; i < ring.length; i += 2) {
        put(ring[i]!, b.top + lift, ring[i + 1]!, 0, 1, 0, 0, 0, 0, 255);
        outline.push(new THREE.Vector2(ring[i], ring[i + 1]));
      }
      for (const [p, q, r] of THREE.ShapeUtils.triangulateShape(outline, []) as [number, number, number][]) {
        if (to + 3 > index.length || p >= count || q >= count || r >= count) continue;
        const [a, c, d] = [outline[p]!, outline[q]!, outline[r]!];
        const up = (c.y - a.y) * (d.x - a.x) - (c.x - a.x) * (d.y - a.y) > 0;
        index.set([roof + p, roof + (up ? q : r), roof + (up ? r : q)], to);
        to += 3;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(position, 3));
    g.setAttribute("normal", new THREE.BufferAttribute(normal, 4, true));
    g.setAttribute("wall", new THREE.BufferAttribute(wall, 4));
    g.setAttribute("own", new THREE.BufferAttribute(own, 4, true));
    g.setAttribute("color", new THREE.BufferAttribute(colour, 4, true));
    g.setIndex(new THREE.BufferAttribute(to < index.length ? index.slice(0, to) : index, 1));
    g.computeBoundingSphere();
    const mesh = new THREE.Mesh(g, this.material);
    mesh.castShadow = mesh.receiveShadow = true;
    return mesh;
  }

  dispose() {
    for (const mesh of this.group.children as THREE.Mesh[]) mesh.geometry.dispose();
    this.material.dispose();
    this.outline.dispose();
  }
}
