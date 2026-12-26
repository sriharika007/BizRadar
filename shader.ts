import * as THREE from "three";

/*
 * One picture of noise does the work of many textures: colour stains, bumps and
 * worn patches all come from it. It repeats without a seam, and the graphics
 * card blurs it with distance by itself, so nothing shimmers.
 *   red: broad patches   green: fine grain   blue, alpha: slope of the surface
 */
const SIZE = 256;

export function makeNoise() {
  const lattice = (period: number, seed: number) => {
    const values = new Float32Array(period * period);
    let s = seed;
    for (let i = 0; i < values.length; i++) {
      s = (s * 1664525 + 1013904223) % 4294967296;
      values[i] = s / 4294967296;
    }
    return (x: number, y: number) => {
      const [fx, fy] = [(x / SIZE) * period, (y / SIZE) * period];
      const [ix, iy] = [Math.floor(fx), Math.floor(fy)];
      const [tx, ty] = [fx - ix, fy - iy];
      const [sx, sy] = [tx * tx * (3 - 2 * tx), ty * ty * (3 - 2 * ty)];
      const at = (a: number, b: number) => values[(b % period) * period + (a % period)]!;
      const top = at(ix, iy) + (at(ix + 1, iy) - at(ix, iy)) * sx;
      const low = at(ix, iy + 1) + (at(ix + 1, iy + 1) - at(ix, iy + 1)) * sx;
      return top + (low - top) * sy;
    };
  };
  const broad = [4, 8, 16, 32].map((p, i) => ({ at: lattice(p, 11 + i), weight: 0.5 ** i }));
  const fine = [32, 64, 128].map((p, i) => ({ at: lattice(p, 71 + i), weight: 0.6 ** i }));
  const sum = (list: typeof broad, x: number, y: number) => list.reduce((n, o) => n + o.at(x, y) * o.weight, 0) / list.reduce((n, o) => n + o.weight, 0);
  const heights = new Float32Array(SIZE * SIZE);
  const data = new Uint8Array(SIZE * SIZE * 4);
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const i = y * SIZE + x;
      const [a, b] = [sum(broad, x, y), sum(fine, x, y)];
      heights[i] = a * 0.4 + b * 0.6;
      data[i * 4] = Math.max(0, Math.min(255, (a - 0.5) * 2.1 * 128 + 128));
      data[i * 4 + 1] = Math.max(0, Math.min(255, (b - 0.5) * 2.1 * 128 + 128));
    }
  for (let y = 0; y < SIZE; y++)
    for (let x = 0; x < SIZE; x++) {
      const at = (dx: number, dy: number) => heights[((y + dy + SIZE) % SIZE) * SIZE + ((x + dx + SIZE) % SIZE)]!;
      const i = (y * SIZE + x) * 4;
      data[i + 2] = Math.max(0, Math.min(255, 128 + (at(-1, 0) - at(1, 0)) * 700));
      data[i + 3] = Math.max(0, Math.min(255, 128 + (at(0, -1) - at(0, 1)) * 700));
    }
  const map = new THREE.DataTexture(data, SIZE, SIZE, THREE.RGBAFormat);
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  map.magFilter = THREE.LinearFilter;
  map.minFilter = THREE.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

/** Shared by everything in the world, so the hour can change in one place. */
export interface Air {
  [name: string]: THREE.IUniform;
  noiseMap: THREE.IUniform<THREE.Texture>;
  time: THREE.IUniform<number>;
  /** 0 by day, 1 at night. */
  night: THREE.IUniform<number>;
  /** Towards the sun or the moon. */
  sunWay: THREE.IUniform<THREE.Vector3>;
  sunGlow: THREE.IUniform<THREE.Color>;
  hazeTint: THREE.IUniform<THREE.Color>;
  hazeDense: THREE.IUniform<number>;
}

/*
 * Haze with depth. It lies thicker near the ground, and glows where one looks
 * towards the sun. Worked out per point, so it costs next to nothing.
 */
export const haze = /* glsl */ `
uniform vec3 hazeTint;
uniform float hazeDense;
uniform vec3 sunWay;
uniform vec3 sunGlow;
float hazeAt(vec3 at) {
  vec3 way = at - cameraPosition;
  float far = length(way);
  const float fall = 0.011;
  float slope = way.y / max(far, 0.001) * fall;
  float thick = exp(-max(cameraPosition.y, 0.0) * fall) * (abs(slope) > 0.00001 ? (1.0 - exp(-far * slope)) / slope : far);
  return 1.0 - exp(-thick * hazeDense);
}
vec3 inHaze(vec3 colour, vec3 at) {
  vec3 glow = sunGlow * pow(max(dot(normalize(at - cameraPosition), sunWay), 0.0), 6.0);
  return mix(colour, hazeTint + glow, clamp(hazeAt(at), 0.0, 1.0));
}`;

/** The other way round from smoothstep: 1 up to `low`, 0 from `high` on. */
export const falls = "float falls(float low, float high, float x) { return 1.0 - smoothstep(low, high, x); }";

export interface Extra {
  uniforms?: Record<string, THREE.IUniform>;
  vertexPars?: string;
  /** May change `transformed`. */
  vertex?: string;
  /** May change `objectNormal`. */
  vertexNormal?: string;
  pars?: string;
  /** May change `diffuseColor`. */
  colour?: string;
  /** May change `roughnessFactor`. Left out where the material has none. */
  rough?: string;
  /** May change `normal`, which is as the camera sees it. */
  normal?: string;
  /** May change `totalEmissiveRadiance`. */
  glow?: string;
}

/*
 * One sun with two shadow pictures: a large one of everything that stands still,
 * and a small one of everything that moves. three.js would throw a grain over the
 * soft edges that sticks to the screen and crawls over every wall as one walks.
 * These edges are worked out from the shadow picture alone, so they lie still.
 */
const shade = /* glsl */ `
#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
float softShade(sampler2DShadow map, vec2 size, vec3 at) {
  vec2 uv = at.xy * size;
  vec2 base = floor(uv + 0.5);
  vec2 s = uv + 0.5 - base;
  base = (base - 0.5) / size;
  vec3 wx = vec3(4.0 - 3.0 * s.x, 7.0, 1.0 + 3.0 * s.x);
  vec3 wy = vec3(4.0 - 3.0 * s.y, 7.0, 1.0 + 3.0 * s.y);
  vec3 x = vec3((3.0 - 2.0 * s.x) / wx.x - 2.0, (3.0 + s.x) / 7.0, s.x / wx.z + 2.0) / size.x + base.x;
  vec3 y = vec3((3.0 - 2.0 * s.y) / wy.x - 2.0, (3.0 + s.y) / 7.0, s.y / wy.z + 2.0) / size.y + base.y;
  vec3 a = vec3(textureLod(map, vec3(x.x, y.x, at.z), 0.0), textureLod(map, vec3(x.y, y.x, at.z), 0.0), textureLod(map, vec3(x.z, y.x, at.z), 0.0));
  vec3 b = vec3(textureLod(map, vec3(x.x, y.y, at.z), 0.0), textureLod(map, vec3(x.y, y.y, at.z), 0.0), textureLod(map, vec3(x.z, y.y, at.z), 0.0));
  vec3 c = vec3(textureLod(map, vec3(x.x, y.z, at.z), 0.0), textureLod(map, vec3(x.y, y.z, at.z), 0.0), textureLod(map, vec3(x.z, y.z, at.z), 0.0));
  return dot(vec3(dot(a, wx), dot(b, wx), dot(c, wx)), wy) / 144.0;
}
float quickShade(sampler2DShadow map, vec2 size, vec3 at) {
  vec2 uv = at.xy * size;
  vec2 base = floor(uv + 0.5);
  vec2 s = uv + 0.5 - base;
  base = (base - 0.5) / size;
  vec2 wx = vec2(3.0 - 2.0 * s.x, 1.0 + 2.0 * s.x);
  vec2 wy = vec2(3.0 - 2.0 * s.y, 1.0 + 2.0 * s.y);
  vec2 x = vec2((2.0 - s.x) / wx.x - 1.0, s.x / wx.y + 1.0) / size.x + base.x;
  vec2 y = vec2((2.0 - s.y) / wy.x - 1.0, s.y / wy.y + 1.0) / size.y + base.y;
  vec4 q = vec4(textureLod(map, vec3(x.x, y.x, at.z), 0.0), textureLod(map, vec3(x.y, y.x, at.z), 0.0), textureLod(map, vec3(x.x, y.y, at.z), 0.0), textureLod(map, vec3(x.y, y.y, at.z), 0.0));
  return dot(q, vec4(wx.x * wy.x, wx.y * wy.x, wx.x * wy.y, wx.y * wy.y)) / 16.0;
}
/** Fades out towards the rim of the picture, so no shadow ends in a line or pops up. */
float rimOf(vec2 at) {
  vec2 e = abs(at - 0.5);
  return 1.0 - smoothstep(0.4, 0.49, max(e.x, e.y));
}
float sunShade() {
  vec3 at = vDirectionalShadowCoord[0].xyz;
  at.z += directionalLightShadows[0].shadowBias;
  float rim = rimOf(at.xy);
  float lit = 1.0;
  if (rim > 0.0) lit = mix(1.0, softShade(directionalShadowMap[0], directionalLightShadows[0].shadowMapSize, at), rim);
  at = vDirectionalShadowCoord[1].xyz;
  at.z += directionalLightShadows[1].shadowBias;
  rim = rimOf(at.xy);
  if (rim > 0.0) lit = min(lit, mix(1.0, quickShade(directionalShadowMap[1], directionalLightShadows[1].shadowMapSize, at), rim));
  return lit;
}
#endif`;
const everyLight = /#if \( NUM_DIR_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?#pragma unroll_loop_end\s*#endif/;
const lights = THREE.ShaderChunk.lights_fragment_begin.replace(
  everyLight,
  /* glsl */ `
#if NUM_DIR_LIGHTS > 0 && defined(RE_Direct)
  DirectionalLight directionalLight = directionalLights[0];
  getDirectionalLightInfo(directionalLight, directLight);
  #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 1
  if (receiveShadow) directLight.color *= sunShade();
  #endif
  RE_Direct(directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight);
#endif`,
);

/** Adds our own code to one of three.js's materials, and our own haze. */
export function extend<M extends THREE.Material>(material: M, air: Air, extra: Extra = {}) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, air, extra.uniforms);
    const after = (code: string, chunk: string, add = "") => code.replace(`#include <${chunk}>`, `#include <${chunk}>\n${add}`);
    let v = shader.vertexShader;
    v = after(v, "common", `varying vec3 vWorld;\nuniform float time;\n${extra.vertexPars ?? ""}`);
    v = after(v, "beginnormal_vertex", extra.vertexNormal);
    v = after(v, "begin_vertex", extra.vertex);
    v = after(v, "project_vertex", "vWorld = cameraPosition + (vec4(mvPosition.xyz, 0.0) * viewMatrix).xyz;");
    shader.vertexShader = v;
    let f = shader.fragmentShader;
    f = after(f, "common", `varying vec3 vWorld;\nuniform sampler2D noiseMap;\nuniform float time;\nuniform float night;\n${falls}\n${haze}\n${extra.pars ?? ""}`);
    f = after(f, "shadowmap_pars_fragment", shade).replace("#include <lights_fragment_begin>", lights);
    f = after(f, "color_fragment", extra.colour);
    f = after(f, "roughnessmap_fragment", extra.rough);
    f = after(f, "normal_fragment_maps", extra.normal);
    f = after(f, "emissivemap_fragment", extra.glow);
    // Panes, roads and paint can mirror the sun straight at the visitor. That glare comes and goes with every
    // step, so no mirror picture of the sun gets much brighter than the surface itself.
    f = after(f, "lights_fragment_end", "reflectedLight.directSpecular = min(reflectedLight.directSpecular, 0.025 + diffuseColor.rgb * 0.22);");
    // Before the tones are mapped, so far things fade into the same light as the sky.
    f = after(f, "opaque_fragment", "gl_FragColor.rgb = inHaze(gl_FragColor.rgb, vWorld);");
    shader.fragmentShader = f;
  };
  // Programs are shared by materials with the very same code, and by no others.
  const key = Object.values(extra).filter((part) => typeof part === "string").join();
  material.customProgramCacheKey = () => key;
  return material;
}

/** Bumps a surface with the slopes stored in the noise. `axisA` and `axisB` lie in the surface. */
export const bump = /* glsl */ `
vec3 bumped(vec3 facing, vec2 at, float strength, vec3 axisA, vec3 axisB) {
  vec2 slope = texture2D(noiseMap, at).ba * 2.0 - 1.0;
  vec3 way = axisA * slope.x + axisB * slope.y;
  return normalize(facing + (viewMatrix * vec4(way * strength, 0.0)).xyz);
}
float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}`;
