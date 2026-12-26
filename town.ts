import * as THREE from "three";
import type { Point } from "../geo";
import { Ground } from "./ground";
import { PHOTO } from "./photo";

/** What the server sends: height in decimetres, then the corners, each as steps from the one before. */
export interface RawTown extends Point {
  unit: number;
  reach: number;
  buildings: number[][];
}

interface Building {
  part: Part;
  /** Corners in metres from the centre of the town. */
  ring: number[];
  x: number;
  z: number;
  /** Its corners in the part's buffers. */
  from: number;
  count: number;
}
/** One square of the town, as big as one satellite tile at zoom 16. */
interface Part {
  x: number;
  z: number;
  /** Tile numbers at zoom 16. */
  tx: number;
  ty: number;
  body: THREE.Mesh;
  /** How sharp the photo on the roofs is: 0 for none. */
  detail: number;
  busy: boolean;
  photo: THREE.Texture | null;
}

const PARTS = 65_536;
const FLOOR = 3.2;
/** Towards the sun, as in the satellite photos. */
const sun = new THREE.Vector3(0.52, 0.78, 0.36).normalize();

const vertex = /* glsl */ `
attribute vec3 home;
attribute vec4 look;
attribute float along;
attribute float role;
uniform float grow;
uniform vec2 centre;
varying vec3 vAt;
varying vec4 vLook;
varying vec2 vLocal;
varying vec2 vHome;
varying float vAlong;
varying float vRole;
varying float vTop;
void main() {
  vec2 stands = (modelMatrix * vec4(home.x, 0.0, home.y, 1.0)).xz;
  // The town rises outwards from the shop.
  float t = clamp((grow * 1.6 - distance(stands, centre) / 3000.0) / 0.6, 0.0, 1.0) - 1.0;
  float risen = t <= -1.0 ? 0.0 : 1.0 + 2.2 * t * t * t + 1.2 * t * t;
  vec3 at = position;
  at.y *= risen;
  #ifdef SHADOW
    at.xz -= vec2(${(sun.x / sun.y).toFixed(3)}, ${(sun.z / sun.y).toFixed(3)}) * at.y;
    at.y = 0.2;
  #endif
  vec4 world = modelMatrix * vec4(at, 1.0);
  vAt = world.xyz;
  vLook = look;
  vLocal = at.xz;
  vHome = home.xy;
  vAlong = along;
  vRole = role;
  vTop = home.z;
  gl_Position = projectionMatrix * viewMatrix * world;
}`;

const fragment = /* glsl */ `
uniform sampler2D photo;
uniform float photoOn;
uniform float size;
uniform float satellite;
uniform vec2 centre;
uniform vec3 eye;
uniform float radius;
uniform float sweep;
uniform float beam;
uniform vec3 haze;
varying vec3 vAt;
varying vec4 vLook;
varying vec2 vLocal;
varying vec2 vHome;
varying float vAlong;
varying float vRole;
varying float vTop;
const vec3 marigold = vec3(0.965, 0.682, 0.176);
void main() {
  float far = distance(vAt, eye);
  float fog = smoothstep(2200.0, 5200.0, far);
  #ifdef SHADOW
    gl_FragColor = vec4(vec3(0.02, 0.07, 0.08), 1.0) * (satellite > 0.5 ? 0.42 : 0.2) * (1.0 - fog);
    return;
  #endif
  float light = vLook.x;
  float tint = vLook.y;
  bool roof = vLook.z > 0.5;

  vec3 paper = mix(vec3(0.905, 0.925, 0.9), vec3(0.97, 0.975, 0.955), tint);
  vec3 stone = mix(vec3(0.66, 0.64, 0.6), vec3(0.8, 0.78, 0.73), tint);
  vec3 colour = satellite > 0.5 ? stone : paper;
  if (satellite > 0.5 && photoOn > 0.0) {
    // The real roof from above. Walls take the average colour of their own roof.
    vec3 seen = roof ? texture2D(photo, vLocal / size).rgb : mix(textureLod(photo, vHome / size, 4.0).rgb, vec3(0.78, 0.76, 0.72), 0.35);
    colour = mix(colour, seen * (roof ? 1.12 : 1.05), photoOn);
  }
  if (!roof) {
    float near = 1.0 - smoothstep(350.0, 1100.0, far);
    vec2 pane = vec2(vAlong / 2.7, vAt.y / ${FLOOR.toFixed(1)});
    vec2 soft = fwidth(pane) * 0.9 + 0.02;
    vec2 cell = fract(pane);
    vec2 edge = smoothstep(vec2(0.24, 0.3) - soft, vec2(0.24, 0.3) + soft, cell) * (1.0 - smoothstep(vec2(0.76, 0.78) - soft, vec2(0.76, 0.78) + soft, cell));
    float glass = edge.x * edge.y * near * step(3.0, vTop);
    colour = mix(colour, satellite > 0.5 ? colour * 0.42 : vec3(0.62, 0.73, 0.71), glass * 0.85);
    colour *= mix(0.66, 1.0, smoothstep(0.0, 7.0, vAt.y));
  }

  vec2 from = vAt.xz - centre;
  float away = length(from);
  float angle = mod(degrees(atan(from.x, -from.y)) + 360.0, 360.0);
  if (vRole > 0.5) {
    vec3 mark = vRole < 1.5 ? vec3(0.769, 0.169, 0.431) : vRole < 2.5 ? vec3(0.0, 0.467, 0.714) : marigold;
    float shown = vRole > 2.5 ? 1.0 : clamp((sweep - angle) / 20.0, 0.0, 1.0);
    colour = mix(colour, mark * (roof ? 1.12 : 1.0), shown * 0.86);
  }
  colour *= light;
  // What lies outside the circle steps back.
  colour = mix(colour, vec3(dot(colour, vec3(0.3, 0.59, 0.11))) * vec3(0.72, 0.8, 0.8), smoothstep(radius, radius + 60.0, away) * 0.6);
  if (beam > 0.0) {
    float behind = mod(sweep - angle, 360.0) / 360.0;
    colour = mix(colour, marigold, pow(1.0 - behind, 7.0) * beam * 0.7 * step(away, radius));
  }
  gl_FragColor = vec4(mix(colour, haze, fog), 1.0);
}`;

/** Every building around a spot, standing on the map. */
export class Town {
  readonly group = new THREE.Group();
  readonly ground: Ground;
  readonly reach: number;
  private readonly parts: Part[] = [];
  private readonly buildings: Building[] = [];
  private readonly marked: Building[] = [];
  private readonly walls: THREE.ShaderMaterial;
  private readonly shade: THREE.ShaderMaterial;
  private readonly size: number;
  private readonly stop = new AbortController();
  private readonly blank = new THREE.DataTexture(new Uint8Array([200, 196, 186, 255]), 1, 1);
  private loading = 0;
  private satellite = false;

  constructor(
    raw: RawTown,
    private readonly sharp: boolean,
    private readonly repaint: () => void,
  ) {
    this.ground = new Ground(raw);
    this.reach = raw.reach;
    this.size = 1 / PARTS / this.ground.metre;
    this.blank.needsUpdate = true;
    const uniforms = {
      grow: { value: 0 },
      centre: { value: new THREE.Vector2() },
      eye: { value: new THREE.Vector3() },
      radius: { value: 2000 },
      sweep: { value: 0 },
      beam: { value: 0 },
      satellite: { value: 0 },
      haze: { value: new THREE.Color().setRGB(0.9, 0.925, 0.9) },
      size: { value: this.size },
      photo: { value: this.blank as THREE.Texture },
      photoOn: { value: 0 },
    };
    this.walls = new THREE.ShaderMaterial({ uniforms, vertexShader: vertex, fragmentShader: fragment });
    // Where two shadows meet they do not add up, so each spot is darkened once.
    this.shade = new THREE.ShaderMaterial({
      uniforms,
      vertexShader: vertex,
      fragmentShader: fragment,
      defines: { SHADOW: "" },
      transparent: true,
      premultipliedAlpha: true,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneMinusSrcAlphaFactor,
      depthWrite: false,
      side: THREE.DoubleSide,
      stencilWrite: true,
      stencilRef: 1,
      stencilFunc: THREE.NotEqualStencilFunc,
      stencilZPass: THREE.ReplaceStencilOp,
    });
    this.build(raw);
  }

  get look() {
    return this.walls.uniforms as unknown as {
      grow: { value: number };
      centre: { value: THREE.Vector2 };
      eye: { value: THREE.Vector3 };
      radius: { value: number };
      sweep: { value: number };
      beam: { value: number };
    };
  }

  private build({ buildings, unit }: RawTown) {
    const { ox, oy, metre } = this.ground;
    const squares = new Map<string, { tx: number; ty: number; rows: { ring: number[]; top: number; x: number; z: number }[] }>();
    for (const row of buildings) {
      const ring: number[] = [];
      let [x, z, sx, sz] = [0, 0, 0, 0];
      for (let i = 1; i < row.length; i += 2) {
        x += row[i]! * unit;
        z += row[i + 1]! * unit;
        ring.push(x, z);
        sx += x;
        sz += z;
      }
      const corners = ring.length / 2;
      const [mx, mz] = [sx / corners, sz / corners];
      const tx = Math.floor((ox + mx * metre) * PARTS);
      const ty = Math.floor((oy + mz * metre) * PARTS);
      const key = `${tx}/${ty}`;
      if (!squares.has(key)) squares.set(key, { tx, ty, rows: [] });
      squares.get(key)!.rows.push({ ring, top: row[0]! / 10, x: mx, z: mz });
    }

    for (const { tx, ty, rows } of squares.values()) {
      const px = (tx / PARTS - ox) / metre;
      const pz = (ty / PARTS - oy) / metre;
      const walls = rows.reduce((n, r) => n + r.ring.length / 2, 0);
      const n = walls * 5;
      const position = new Float32Array(n * 3);
      const home = new Float32Array(n * 3);
      const look = new Uint8Array(n * 4);
      const along = new Float32Array(n);
      const role = new Float32Array(n);
      const index: number[] = [];
      const part: Part = { x: px, z: pz, tx, ty, body: null as never, detail: 0, busy: false, photo: null };
      let at = 0;
      const put = (x: number, y: number, z: number, b: (typeof rows)[number], light: number, tint: number, roof: number, u: number) => {
        position.set([x - px, y, z - pz], at * 3);
        home.set([b.x - px, b.z - pz, b.top], at * 3);
        look.set([light * 255, tint, roof, 0], at * 4);
        along[at] = u;
        return at++;
      };
      for (const b of rows) {
        const { ring, top } = b;
        const corners = ring.length / 2;
        const from = at;
        const tint = Math.abs(Math.floor(b.x * 7.3 + b.z * 13.7)) % 256;
        let walked = 0;
        for (let i = 0; i < corners; i++) {
          const j = (i + 1) % corners;
          const [ax, az, bx, bz] = [ring[i * 2]!, ring[i * 2 + 1]!, ring[j * 2]!, ring[j * 2 + 1]!];
          const long = Math.hypot(bx - ax, bz - az) || 1;
          const facing = ((bz - az) * sun.x - (bx - ax) * sun.z) / long;
          const light = 0.66 + 0.3 * Math.max(0, facing) + 0.06 * facing;
          const a = put(ax, 0, az, b, light, tint, 0, walked);
          put(bx, 0, bz, b, light, tint, 0, walked + long);
          put(bx, top, bz, b, light, tint, 0, walked + long);
          put(ax, top, az, b, light, tint, 0, walked);
          index.push(a + 1, a, a + 3, a + 1, a + 3, a + 2);
          walked += long;
        }
        const roof = at;
        const outline: THREE.Vector2[] = [];
        for (let i = 0; i < corners; i++) {
          put(ring[i * 2]!, top, ring[i * 2 + 1]!, b, 1, tint, 255, 0);
          outline.push(new THREE.Vector2(ring[i * 2], ring[i * 2 + 1]));
        }
        for (const [a, c, d] of THREE.ShapeUtils.triangulateShape(outline, []) as [number, number, number][]) {
          const [p, q, r] = [outline[a]!, outline[c]!, outline[d]!];
          const up = (q.y - p.y) * (r.x - p.x) - (q.x - p.x) * (r.y - p.y) > 0;
          index.push(roof + a, roof + (up ? c : d), roof + (up ? d : c));
        }
        this.buildings.push({ part, ring, x: b.x, z: b.z, from, count: at - from });
      }
      const geometry = new THREE.BufferGeometry();
      geometry.setAttribute("position", new THREE.BufferAttribute(position, 3));
      geometry.setAttribute("home", new THREE.BufferAttribute(home, 3));
      geometry.setAttribute("look", new THREE.BufferAttribute(look, 4, true));
      geometry.setAttribute("along", new THREE.BufferAttribute(along, 1));
      geometry.setAttribute("role", new THREE.BufferAttribute(role, 1));
      geometry.setIndex(index);
      geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(this.size / 2, 5, this.size / 2), this.size * 0.76);

      const body = (part.body = new THREE.Mesh(geometry, this.walls));
      const shadow = new THREE.Mesh(geometry, this.shade);
      for (const [order, mesh] of [shadow, body].entries()) {
        mesh.position.set(px, 0, pz);
        mesh.renderOrder = order;
        this.group.add(mesh);
      }
      body.onBeforeRender = () => {
        const u = this.walls.uniforms;
        u.photo!.value = part.photo ?? this.blank;
        u.photoOn!.value = part.photo ? 1 : 0;
        this.walls.uniformsNeedUpdate = true;
      };
      this.parts.push(part);
    }
  }

  setBase(satellite: boolean) {
    this.satellite = satellite;
    this.walls.uniforms.satellite!.value = satellite ? 1 : 0;
    const haze = this.walls.uniforms.haze!.value as THREE.Color;
    if (satellite) haze.setRGB(0.77, 0.82, 0.81);
    else haze.setRGB(0.9, 0.925, 0.9);
  }

  /** Colours the buildings that places are in. 1 is a rival, 2 brings customers, 3 is yours. */
  mark(places: { lat: number; lon: number; role: 1 | 2 | 3 }[]) {
    const paint = (b: Building, value: number) => {
      const role = b.part.body.geometry.getAttribute("role") as THREE.BufferAttribute;
      (role.array as Float32Array).fill(value, b.from, b.from + b.count);
      role.addUpdateRange(b.from, b.count);
      role.needsUpdate = true;
    };
    for (const b of this.marked.splice(0)) paint(b, 0);
    for (const place of places) {
      const found = this.at(this.ground.x(place.lon), this.ground.z(place.lat));
      if (!found) continue;
      paint(found, place.role);
      this.marked.push(found);
    }
  }

  /** The building at a spot, or the closest one across a narrow street. */
  private at(x: number, z: number) {
    let best: Building | null = null;
    let least = 22;
    for (const b of this.buildings) {
      if (Math.abs(b.x - x) > 90 || Math.abs(b.z - z) > 90) continue;
      const away = distanceTo(b.ring, x, z);
      if (away < least) [best, least] = [b, away];
    }
    return best;
  }

  /** Puts the satellite photo on the roofs near a spot, sharpest and closest first. */
  dress(x: number, z: number, zoom: number) {
    if (!this.satellite || this.loading >= 2 || zoom < 14.2) return;
    const half = this.size / 2;
    let next: Part | null = null;
    let want = 0;
    let least = this.sharp ? 1700 : 1200;
    for (const p of this.parts) {
      const away = Math.hypot(p.x + half - x, p.z + half - z);
      const detail = this.sharp && away < 900 && zoom > 15 ? 2 : 1;
      if (p.busy || p.detail >= detail || away > least) continue;
      [next, want, least] = [p, detail, away];
    }
    if (next) void this.photograph(next, want);
  }

  private async photograph(part: Part, detail: number) {
    part.busy = true;
    this.loading++;
    const each = 2 ** detail;
    const zoom = 16 + detail;
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = each * 256;
    const pen = canvas.getContext("2d")!;
    try {
      await Promise.all(
        Array.from({ length: each * each }, async (_, i) => {
          const [cx, cy] = [i % each, Math.floor(i / each)];
          const reply = await fetch(`${PHOTO}/${zoom}/${part.ty * each + cy}/${part.tx * each + cx}`, { signal: this.stop.signal });
          if (!reply.ok) throw new Error("No photo");
          const picture = await createImageBitmap(await reply.blob());
          pen.drawImage(picture, cx * 256, cy * 256);
          picture.close();
        }),
      );
      const photo = new THREE.CanvasTexture(canvas);
      photo.flipY = false;
      photo.anisotropy = 4;
      part.photo?.dispose();
      part.photo = photo;
    } catch {
      // Plain roofs stay. Do not ask again.
    }
    part.detail = detail;
    part.busy = false;
    this.loading--;
    if (!this.stop.signal.aborted) this.repaint();
  }

  dispose() {
    this.stop.abort();
    this.blank.dispose();
    this.walls.dispose();
    this.shade.dispose();
    for (const p of this.parts) {
      p.photo?.dispose();
      p.body.geometry.dispose();
    }
    this.group.removeFromParent();
  }
}

/** Metres from a point to an outline. 0 inside it. */
function distanceTo(ring: number[], x: number, z: number) {
  let inside = false;
  let least = Infinity;
  for (let i = 0, j = ring.length - 2; i < ring.length; j = i, i += 2) {
    const [ax, az, bx, bz] = [ring[i]!, ring[i + 1]!, ring[j]!, ring[j + 1]!];
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    const [dx, dz] = [bx - ax, bz - az];
    const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    least = Math.min(least, Math.hypot(ax + t * dx - x, az + t * dz - z));
  }
  return inside ? 0 : least;
}
