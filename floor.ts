import * as THREE from "three";
import { aerialPars, type Aerial } from "./aerial";
import { bump, extend, type Air } from "./shader";
import { chance, PATH, RAIL, roadKinds, TRACK, WATER, type Town } from "./town";

/*
 * The ground is painted in layers on one flat sheet: the photo and the earth,
 * then fields and water, then the dusty road edges, then the roads. The layers
 * are laid over each other in order and none of them writes depth, so nothing
 * can flicker, and their edges can fade. Houses come first. What they hide of
 * the ground is never worked out.
 */
export const LAYERS = { earth: 100, land: 110, water: 120, stream: 121, edge: 130, road: 140, soot: 150, light: 160, way: 170, lid: 180, sky: 190 };
/** Laid over what is there, and the picture stays solid. */
export const laid = {
  transparent: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.SrcAlphaFactor,
  blendDst: THREE.OneMinusSrcAlphaFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
  depthTest: true,
  depthWrite: false,
} as const;
const layer = laid;

/** Everything a layer needs besides its colour, so all of them take light the same way. */
export type Surface = (settings: THREE.MeshLambertMaterialParameters & { roughness?: number; metalness?: number; envMapIntensity?: number }) => THREE.Material;

/** A long strip along each line, with round ends, so roads can bend and meet. */
function strips(lines: { line: Float32Array; half: number; kind: number; seed: number }[]) {
  const position: number[] = [];
  const side: number[] = [];
  const info: number[] = [];
  const index: number[] = [];
  const put = (x: number, z: number, sx: number, sz: number, along: number, half: number, kind: number, seed: number, across: number) => {
    position.push(x, 0, z);
    side.push(sx, sz, across);
    info.push(along, half, kind, seed);
    return position.length / 3 - 1;
  };
  // All the round ends first, so that no marking is ever cut by one.
  for (const { line, half, kind, seed } of lines) {
    const ends = [0, line.length - 2];
    for (let i = 2; i < line.length - 2; i += 2) {
      const a = Math.atan2(line[i + 1]! - line[i - 1]!, line[i]! - line[i - 2]!);
      const b = Math.atan2(line[i + 3]! - line[i + 1]!, line[i + 2]! - line[i]!);
      if (Math.cos(a - b) < 0.75) ends.push(i);
    }
    for (const i of ends) {
      const [x, z] = [line[i]!, line[i + 1]!];
      const middle = put(x, z, 0, 0, -1, half, kind, seed, 0);
      for (let k = 0; k < 8; k++) {
        const turn = (k / 8) * Math.PI * 2;
        put(x, z, Math.cos(turn) * 1.03, Math.sin(turn) * 1.03, -1, half, kind, seed, 1);
        index.push(middle, middle + 1 + ((k + 1) % 8), middle + 1 + k);
      }
    }
  }
  for (const { line, half, kind, seed } of lines) {
    let along = seed * 40;
    let before = -1;
    const n = line.length / 2;
    const way = (i: number): [number, number] => {
      const [dx, dz] = [line[i * 2 + 2]! - line[i * 2]!, line[i * 2 + 3]! - line[i * 2 + 1]!];
      const long = Math.hypot(dx, dz) || 1;
      return [dx / long, dz / long];
    };
    for (let i = 0; i < n; i++) {
      const [x, z] = [line[i * 2]!, line[i * 2 + 1]!];
      const [ax, az] = way(Math.max(0, i - 1));
      const [bx, bz] = way(Math.min(n - 2, i));
      if (i) along += Math.hypot(x - line[i * 2 - 2]!, z - line[i * 2 - 1]!);
      const straight = ax * bx + az * bz;
      const add = (dx: number, dz: number, k: number) => {
        const left = put(x, z, dz * k, -dx * k, along, half, kind, seed, -1);
        put(x, z, -dz * k, dx * k, along, half, kind, seed, 1);
        return left;
      };
      const join = (from: number, to: number) => index.push(from, from + 1, to, from + 1, to + 1, to);
      if (straight >= 0.75) {
        const long = Math.hypot(ax + bx, az + bz);
        const now = add((ax + bx) / long, (az + bz) / long, 1 / Math.sqrt((1 + straight) / 2));
        if (before >= 0) join(before, now);
        before = now;
      } else {
        // Too sharp to bend. Stop here and start again. A round end covers the gap.
        const end = add(ax, az, 1);
        if (before >= 0) join(before, end);
        before = add(bx, bz, 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("side", new THREE.Float32BufferAttribute(side, 3));
  g.setAttribute("info", new THREE.Float32BufferAttribute(info, 4));
  g.setIndex(index);
  return g;
}

function sheets(lands: { kind: number; ring: Float32Array }[]) {
  const position: number[] = [];
  const kind: number[] = [];
  const index: number[] = [];
  for (const land of lands) {
    const from = position.length / 3;
    const outline: THREE.Vector2[] = [];
    for (let i = 0; i < land.ring.length; i += 2) {
      position.push(land.ring[i]!, 0, land.ring[i + 1]!);
      kind.push(land.kind);
      outline.push(new THREE.Vector2(land.ring[i], land.ring[i + 1]));
    }
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outline, []) as [number, number, number][]) {
      const [p, q, r] = [outline[a]!, outline[b]!, outline[c]!];
      const up = (q.y - p.y) * (r.x - p.x) - (q.x - p.x) * (r.y - p.y) > 0;
      index.push(from + a, from + (up ? b : c), from + (up ? c : b));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setAttribute("kind", new THREE.Float32BufferAttribute(kind, 1));
  g.setIndex(index);
  return g;
}

const flat = { vertexPars: "", vertexNormal: "objectNormal = vec3(0.0, 1.0, 0.0);" };
/** All of the ground faces up, so the shapes do not store it. */
const upward = (g: THREE.BufferGeometry) => {
  const n = g.attributes.position!.count;
  const normal = new Int8Array(n * 3);
  for (let i = 0; i < n; i++) normal[i * 3 + 1] = 127;
  g.setAttribute("normal", new THREE.BufferAttribute(normal, 3, true));
  return g;
};

/** How much of the photo shows. All of it from above, none of it at one's feet, where it would be a blur. */
const share = "float photoShare(float far) { return smoothstep(40.0, 170.0, far + max(cameraPosition.y - 6.0, 0.0) * 4.0) * farBox.w; }";

/** Bare earth and grass, close enough to touch. `green` says how much grows there. */
const soil = /* glsl */ `
vec3 soil(vec2 at, float green, out float rough) {
  // Each look at the noise is turned another way, so its repeats never line up.
  vec2 turned = vec2(at.x * 0.8 - at.y * 0.6, at.x * 0.6 + at.y * 0.8);
  float broad = texture2D(noiseMap, at * 0.0113).r * 0.6 + texture2D(noiseMap, turned * 0.031).r * 0.4;
  float mid = texture2D(noiseMap, turned * 0.047 + 0.37).r * 0.55 + texture2D(noiseMap, at * 0.171).r * 0.45;
  float fine = texture2D(noiseMap, turned * 0.73).g;
  float grit = texture2D(noiseMap, at * 3.1).g;
  vec3 earth = mix(vec3(0.33, 0.225, 0.14), vec3(0.52, 0.4, 0.27), broad * 0.7 + fine * 0.45);
  earth *= 0.72 + 0.5 * grit;
  // Pebbles.
  earth = mix(earth, vec3(0.5, 0.46, 0.4), smoothstep(0.72, 0.8, grit) * 0.6);
  vec3 grass = mix(vec3(0.1, 0.17, 0.045), vec3(0.27, 0.33, 0.1), fine * 0.6 + mid * 0.5) * (0.6 + 0.8 * grit);
  float cover = smoothstep(0.42, 0.66, green * 0.9 + (mid - 0.5) * 0.8 + (broad - 0.5) * 0.5 + (fine - 0.5) * 0.5);
  rough = mix(0.96, 0.88, cover);
  return mix(earth, grass, cover);
}`;

export class Floor {
  readonly group = new THREE.Group();
  readonly water: THREE.Mesh;

  constructor(town: Town, aerial: Aerial, air: Air, surface: Surface) {
    const { uniforms } = aerial;
    const add = (geometry: THREE.BufferGeometry, material: THREE.Material, order: number) => {
      const mesh = new THREE.Mesh(upward(geometry), material);
      mesh.renderOrder = order;
      mesh.receiveShadow = true;
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      this.group.add(mesh);
      return mesh;
    };

    /* The ground itself. */
    const base = extend(surface({ roughness: 0.95, depthWrite: false }), air, {
      uniforms,
      pars: `${aerialPars}${share}${soil}${bump}\nfloat floorRough;`,
      colour: /* glsl */ `
        float far = distance(vWorld, cameraPosition);
        vec3 seen = aerial(vWorld.xz, 0.0);
        vec3 about = aerial(vWorld.xz, 3.5);
        // The photo tells grass from earth, and close by both are drawn anew.
        float lush = clamp((about.g - about.r) * 26.0 + (about.g - about.b) * 7.0, 0.0, 1.0);
        vec3 close = soil(vWorld.xz, lush, floorRough);
        close = mix(close, close * (about / max(dot(about, vec3(0.333)), 0.02)), 0.35);
        float broad = texture2D(noiseMap, vWorld.xz * 0.012).r;
        float grain = texture2D(noiseMap, vWorld.xz * 0.35).g;
        seen *= (0.82 + 0.36 * grain) * 1.05;
        // From above, the photo. From the ground, the earth.
        float away = photoShare(far);
        diffuseColor.rgb = mix(close, seen, max(away, 0.12));`,
      normal: `normal = bumped(normal, vWorld.xz * 0.55, 0.75 * (1.0 - smoothstep(12.0, 60.0, far)), vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0));`,
    });
    add(new THREE.PlaneGeometry(16_000, 16_000, 24, 24).rotateX(-Math.PI / 2), base, LAYERS.earth);

    /* Grass, fields, bare plots, campuses and pitches. */
    const dry = town.lands.filter((l) => l.kind !== WATER);
    if (dry.length) {
      const land = extend(surface({ ...layer, roughness: 0.95 }), air, {
        ...flat,
        uniforms,
        vertexPars: "attribute float kind;\nvarying float vKind;",
        vertex: "vKind = kind;",
        pars: `${aerialPars}${share}${soil}${bump}\nvarying float vKind;\nfloat floorRough;`,
        colour: /* glsl */ `
          float far = distance(vWorld, cameraPosition);
          int k = int(vKind + 0.5);
          float green = k == 0 ? 0.95 : k == 1 ? 0.66 : k == 2 ? 0.05 : k == 3 ? 0.8 : k == 4 ? 0.35 : 0.5;
          vec3 close = soil(vWorld.xz, green, floorRough);
          // Fields are ploughed in rows.
          if (k == 1) close *= 0.84 + 0.22 * sin(vWorld.x * 4.4 + vWorld.z * 1.3 + texture2D(noiseMap, vWorld.xz * 0.05).r * 3.0) * (1.0 - smoothstep(20.0, 80.0, far));
          diffuseColor.rgb = close;
          diffuseColor.a = 0.85 * (1.0 - photoShare(far));`,
        normal: "normal = bumped(normal, vWorld.xz * 0.6, 0.7 * (1.0 - smoothstep(12.0, 60.0, far)), vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0));",
      });
      add(sheets(dry), land, LAYERS.land);
    }

    /* Lakes and streams. */
    const wet = sheets(town.lands.filter((l) => l.kind === WATER));
    const waves = extend(surface({ ...layer, color: "#1d3a36", roughness: 0.07, metalness: 0, envMapIntensity: 1.25 }), air, {
      ...flat,
      pars: bump,
      colour: /* glsl */ `
        float far = distance(vWorld, cameraPosition);
        float silt = texture2D(noiseMap, vWorld.xz * 0.008).r;
        diffuseColor.rgb = mix(vec3(0.028, 0.075, 0.062), vec3(0.075, 0.1, 0.055), silt);`,
      normal: /* glsl */ `
        // Two sets of ripples that drift across each other.
        float calm = 0.34 * (1.0 - smoothstep(60.0, 900.0, far) * 0.75);
        vec2 a = texture2D(noiseMap, vWorld.xz * 0.075 + vec2(time * 0.012, time * 0.007)).ba * 2.0 - 1.0;
        vec2 b = texture2D(noiseMap, vWorld.xz * 0.19 - vec2(time * 0.017, -time * 0.011)).ba * 2.0 - 1.0;
        vec2 tip = (a + b * 0.6) * calm;
        normal = normalize(normal + (viewMatrix * vec4(tip.x, 0.0, tip.y, 0.0)).xyz);`,
    });
    this.water = add(wet, waves, LAYERS.water);
    if (town.streams.length) {
      const g = strips(town.streams.map((line, i) => ({ line, half: 2.2, kind: 0, seed: chance(i) })));
      const stream = extend(surface({ ...layer, roughness: 0.12 }), air, {
        ...flat,
        vertexPars: "attribute vec3 side;\nattribute vec4 info;\nvarying float vAcross;",
        vertex: "vAcross = side.z; transformed.xz += side.xy * info.y;",
        pars: `${bump}\nvarying float vAcross;`,
        colour: /* glsl */ `
          float bank = 1.0 - abs(vAcross) + (texture2D(noiseMap, vWorld.xz * 0.12).r - 0.5) * 0.7;
          diffuseColor.rgb = mix(vec3(0.16, 0.12, 0.075), vec3(0.05, 0.085, 0.07), smoothstep(0.2, 0.4, bank));
          diffuseColor.a = smoothstep(0.0, 0.25, bank);`,
        normal: "normal = bumped(normal, vWorld.xz * 0.15 + time * 0.02, 0.35, vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0));",
      });
      add(g, stream, LAYERS.stream);
    }

    /* Roads, small ones first, so that a main road runs over the lanes that join it. */
    const roads = town.roads
      .map((road, i) => ({ line: road.line, half: roadKinds[road.kind]!.half, kind: road.kind, seed: chance(i, 3) }))
      .sort((a, b) => (b.kind === RAIL ? -1 : b.kind) - (a.kind === RAIL ? -1 : a.kind));
    const shape = strips(roads);
    const roadVertex = {
      vertexPars: "attribute vec3 side;\nattribute vec4 info;\nvarying vec2 vRoad;\nflat varying vec3 vInfo;",
      pars: `${bump}\nvarying vec2 vRoad;\nflat varying vec3 vInfo;`,
    };
    const edge = extend(surface({ ...layer, roughness: 0.96 }), air, {
      ...flat,
      ...roadVertex,
      vertex: "float wide = info.y + (info.z < 5.5 ? 2.2 : 0.9); vRoad = vec2(info.x, side.z * wide); vInfo = info.yzw; transformed.xz += side.xy * wide;",
      colour: /* glsl */ `
        float wide = vInfo.x + (vInfo.y < 5.5 ? 2.2 : 0.9);
        float left = wide - abs(vRoad.y);
        // The road covers the middle, so nothing is painted there twice.
        if (vInfo.y < ${(TRACK - 0.5).toFixed(1)} && left > 3.3) discard;
        float far = distance(vWorld, cameraPosition);
        float broad = texture2D(noiseMap, vWorld.xz * 0.05).r;
        float fine = texture2D(noiseMap, vWorld.xz * 0.9).g;
        diffuseColor.rgb = mix(vec3(0.36, 0.27, 0.19), vec3(0.5, 0.42, 0.33), broad * 0.6 + fine * 0.4) * (0.75 + 0.45 * texture2D(noiseMap, vWorld.xz * 3.1).g);
        diffuseColor.a = smoothstep(0.0, 1.7, left + (broad - 0.5) * 2.4 + (fine - 0.5) * 0.8) * (0.9 - 0.35 * smoothstep(150.0, 600.0, far));`,
      normal: "normal = bumped(normal, vWorld.xz * 0.7, 0.6 * (1.0 - smoothstep(12.0, 50.0, far)), vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0));",
    });
    add(shape, edge, LAYERS.edge);
    const tar = extend(surface({ ...layer, roughness: 0.85 }), air, {
      ...flat,
      ...roadVertex,
      vertex: "vRoad = vec2(info.x, side.z * info.y); vInfo = info.yzw; transformed.xz += side.xy * info.y;",
      pars: `${roadVertex.pars}\nfloat tarRough;\nfloat tarBump;`,
      colour: /* glsl */ `
        float far = distance(vWorld, cameraPosition);
        float hal = vInfo.x;
        float kind = vInfo.y;
        float seed = vInfo.z;
        float off = abs(vRoad.y);
        float along = vRoad.x;
        float broad = texture2D(noiseMap, vWorld.xz * 0.043).r;
        float mid = texture2D(noiseMap, vWorld.xz * 0.27).r;
        float fine = texture2D(noiseMap, vWorld.xz * 1.9).g;
        float grit = texture2D(noiseMap, vWorld.xz * 7.0).g;
        bool dirt = kind > ${(TRACK - 0.5).toFixed(1)} && kind < ${(PATH + 0.5).toFixed(1)};
        bool rail = kind > ${(RAIL - 0.5).toFixed(1)};
        // Lanes between houses are mostly cast in concrete. The rest is tar.
        bool slab = kind > 3.5 && seed > (kind > 4.5 ? 0.3 : 0.52);
        vec3 c;
        tarRough = 0.86;
        tarBump = 0.55;
        if (dirt) {
          c = mix(vec3(0.34, 0.24, 0.155), vec3(0.5, 0.385, 0.27), broad * 0.6 + fine * 0.4) * (0.75 + 0.45 * grit);
          // Two worn wheel tracks.
          c *= 1.0 + 0.2 * falls(0.0, 0.35, abs(off - 0.62));
          tarRough = 0.96;
        } else if (rail) {
          c = mix(vec3(0.2, 0.18, 0.16), vec3(0.4, 0.37, 0.33), fine) * (0.5 + 0.8 * grit);
          float sleeper = step(fract(along / 0.65), 0.36) * step(off, 1.05);
          c = mix(c, vec3(0.42, 0.4, 0.37), sleeper * 0.8);
          float track = falls(0.03, 0.05, abs(off - 0.72));
          c = mix(c, vec3(0.5, 0.45, 0.42), track);
          tarRough = mix(0.95, 0.3, track);
        } else if (slab) {
          c = mix(vec3(0.42, 0.405, 0.375), vec3(0.56, 0.545, 0.505), broad * 0.5 + mid * 0.5) * (0.86 + 0.26 * grit);
          // Joints between the slabs, and hairline cracks.
          float joint = 2.25 - abs(fract(along / 4.5) - 0.5) * 4.5;
          c *= 1.0 - 0.45 * falls(0.012, 0.035 + far * 0.002, joint) * falls(20.0, 60.0, far);
          tarRough = 0.8;
          tarBump = 0.3;
        } else {
          c = mix(vec3(0.085, 0.085, 0.09), vec3(0.165, 0.16, 0.155), broad * 0.55 + mid * 0.45) * (0.72 + 0.6 * grit);
          // Mended patches are darker and smoother.
          float mend = smoothstep(0.7, 0.73, texture2D(noiseMap, vWorld.xz * 0.018 + seed).r);
          c *= 1.0 - 0.35 * mend;
          tarRough = mix(0.84, 0.62, mend);
          // Wheels polish the tar.
          float worn = falls(0.0, 0.9, abs(off - hal * 0.5));
          c *= 1.0 + 0.16 * worn;
          tarRough -= 0.14 * worn;
        }
        // Cracks.
        float crack = abs(texture2D(noiseMap, vWorld.xz * 0.115 + seed * 3.0).r - 0.5);
        c *= 1.0 - (dirt || rail ? 0.0 : 0.5) * falls(0.0, 0.012, crack) * step(0.42, broad) * (1.0 - smoothstep(20.0, 70.0, far));
        // Painted lines, worn thin in places.
        float soft = fwidth(off) + 0.012;
        if (along >= 0.0 && kind < 3.5) {
          float dash = step(fract(along / 9.0), 0.36);
          float line = (1.0 - smoothstep(0.065, 0.065 + soft, off)) * (kind < 2.5 ? dash : dash * 0.6);
          float rim = kind < 1.5 ? 1.0 - smoothstep(0.06, 0.06 + soft, abs(off - hal + 0.42)) : 0.0;
          float paint = max(line, rim * 0.9) * smoothstep(0.24, 0.5, mid * 0.6 + fine * 0.5);
          c = mix(c, vec3(0.78, 0.77, 0.72), paint * 0.88);
          tarRough = mix(tarRough, 0.55, paint);
        }
        // Dust blows in from the sides.
        float left = hal - off;
        float dust = falls(0.0, 1.3, left + (mid - 0.5) * 1.6);
        c = mix(c, vec3(0.45, 0.35, 0.25) * (0.75 + 0.45 * grit), dust * 0.72);
        c = mix(c, vec3(0.42, 0.34, 0.26), smoothstep(0.55, 0.85, broad) * 0.22);
        tarRough = mix(tarRough, 0.95, dust);
        diffuseColor.rgb = c;
        float ragged = (mid - 0.5) * 0.55 + (fine - 0.5) * 0.3;
        diffuseColor.a = smoothstep(-0.02, 0.22, left + ragged * (dirt ? 1.5 : 0.8)) * (dirt ? 0.8 : 1.0);`,
      normal: "normal = bumped(normal, vWorld.xz * 1.7, tarBump * (1.0 - smoothstep(8.0, 40.0, far)), vec3(1.0, 0.0, 0.0), vec3(0.0, 0.0, 1.0));",
    });
    add(shape, tar, LAYERS.road);

    /* When all of it is painted, one plain sheet closes the ground, so that nothing shows from below. */
    const lid = new THREE.Mesh(new THREE.PlaneGeometry(16_000, 16_000).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false }));
    lid.renderOrder = LAYERS.lid;
    lid.frustumCulled = lid.matrixAutoUpdate = false;
    this.group.add(lid);
  }

  dispose() {
    for (const mesh of this.group.children as THREE.Mesh[]) {
      mesh.geometry.dispose();
      (mesh.material as THREE.Material).dispose();
    }
  }
}
