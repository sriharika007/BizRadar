import * as THREE from "three";
import { chase } from "../three/parts";
import { LAYERS } from "./floor";
import { falls, type Air } from "./shader";

export type Hour = "day" | "evening" | "night";
export const hours: Hour[] = ["day", "evening", "night"];

interface Light {
  /** Where the sun or moon stands, in degrees: round from north, and up from the ground. */
  round: number;
  up: number;
  colour: string;
  power: number;
  top: string;
  low: string;
  earth: string;
  glow: string;
  dense: number;
  night: number;
  fill: number;
  exposure: number;
  cloud: string;
}

const lights: Record<Hour, Light> = {
  day: { round: 232, up: 41, colour: "#fff0d8", power: 4.3, top: "#0d58b8", low: "#b4d2ea", earth: "#94866f", glow: "#5a4a30", dense: 0.00042, night: 0, fill: 0.95, exposure: 0.86, cloud: "#ffffff" },
  evening: { round: 274, up: 12, colour: "#ffae70", power: 3.2, top: "#35507f", low: "#eab48c", earth: "#6b5a4c", glow: "#ff8a3c", dense: 0.0009, night: 0.32, fill: 0.82, exposure: 0.92, cloud: "#ffc9a0" },
  night: { round: 150, up: 48, colour: "#8fb0e6", power: 0.72, top: "#060d1f", low: "#1c2a44", earth: "#10151d", glow: "#0c1424", dense: 0.0008, night: 1, fill: 0.9, exposure: 1.15, cloud: "#33425e" },
};

const dome = {
  vertex: /* glsl */ `
varying vec3 vWay;
void main() {
  vWay = position;
  vec4 at = projectionMatrix * viewMatrix * vec4(cameraPosition + position * 100.0, 1.0);
  gl_Position = at.xyww;
}`,
  fragment: /* glsl */ `
uniform vec3 top;
uniform vec3 low;
uniform vec3 earth;
uniform vec3 cloud;
uniform vec3 sunWay;
uniform vec3 sunLight;
uniform float night;
uniform float time;
uniform sampler2D noiseMap;
varying vec3 vWay;
${falls}
float puffs(vec2 at) {
  float n = texture2D(noiseMap, at * 0.031).r * 0.62;
  n += texture2D(noiseMap, at * 0.093 + 0.3).r * 0.27;
  #ifdef FINE
    n += texture2D(noiseMap, at * 0.21 + 0.7).g * 0.1 + texture2D(noiseMap, at * 0.55).g * 0.05;
  #else
    n += 0.07;
  #endif
  return n;
}
float speck(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
void main() {
  vec3 way = normalize(vWay);
  float up = way.y;
  float near = max(dot(way, sunWay), 0.0);
  vec3 sky = mix(low, top, pow(clamp(up, 0.0, 1.0), 0.52));
  // The air is brighter around the sun, most of all near the ground.
  sky += sunLight * (pow(near, 6.0) * 0.032 * (1.0 - up * 0.7) + pow(near, 90.0) * 0.07) * (1.0 - night * 0.7);
  float disc = smoothstep(0.99965, 0.99985, near);
  if (night > 0.5) {
    disc = smoothstep(0.99985, 0.9999, near) * 0.05;
    vec2 cell = vec2(atan(way.x, way.z) * 110.0, up * 150.0);
    float star = speck(floor(cell));
    vec2 in_ = fract(cell) - 0.5;
    sky += step(0.986, star) * falls(0.0, 0.32, length(in_)) * smoothstep(0.05, 0.4, up) * (0.35 + 0.65 * fract(star * 311.0)) * (0.7 + 0.3 * sin(time * 2.0 + star * 900.0));
  }
  #ifdef PLAIN
    // Light that comes back from dust and pale walls takes the blue out of the shade.
    sky = mix(sky, vec3(dot(sky, vec3(0.3, 0.6, 0.1))) * vec3(1.05, 1.0, 0.94), 0.62 * (1.0 - night));
  #else
  if (up > 0.015) {
    // Clouds on a sheet far overhead. A second look towards the sun tells how thick they are there, which shades them.
    vec2 at = way.xz / (up + 0.13) * 3.9 + time * 0.01;
    float body = puffs(at);
    float cover = smoothstep(0.5, 0.63, body);
    float deep = puffs(at + sunWay.xz * 1.1);
    float lit = clamp(1.05 - (deep - 0.45) * 2.3, 0.15, 1.0);
    float rim = pow(near, 9.0) * (1.0 - cover) * 1.6;
    vec3 puff = cloud * mix(top * 0.45 + low * 0.35, vec3(1.0), lit) * mix(1.12, 0.2, night) + sunLight * rim * 0.1;
    sky = mix(sky, puff, cover * smoothstep(0.02, 0.13, up) * 0.94);
    disc *= 1.0 - cover;
  }
  sky += sunLight * disc * 4.0;
  #endif
  sky = mix(sky, earth, falls(-0.06, 0.0, up));
  gl_FragColor = vec4(sky, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
};

const way = (round: number, up: number, into: THREE.Vector3) => {
  const [r, u] = [THREE.MathUtils.degToRad(round), THREE.MathUtils.degToRad(up)];
  return into.set(Math.sin(r) * Math.cos(u), Math.sin(u), -Math.cos(r) * Math.cos(u));
};

/** Sun, sky, clouds and haze, and the light that all of them throw on the town. */
export class Sky {
  readonly dome: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  readonly sun = new THREE.DirectionalLight("#ffffff", 3);
  readonly fill = new THREE.HemisphereLight("#ffffff", "#8d8474", 1);
  exposure = 1;
  private readonly now = { ...lights.day };
  private hour: Hour = "day";
  private readonly tints: Record<"colour" | "top" | "low" | "earth" | "glow" | "cloud", THREE.Color>;
  /** Mirrors the sky in glass, water and metal. */
  private readonly pmrem: THREE.PMREMGenerator;
  private readonly plain = new THREE.Scene();
  /** Every mirror picture so far. They are small, and deleting one would hold up the next frame. */
  private readonly taken: THREE.WebGLRenderTarget[] = [];
  private moving = 0;
  private since = 0;

  constructor(
    private readonly scene: THREE.Scene,
    private readonly air: Air,
    private readonly renderer: THREE.WebGLRenderer,
    /** Clouds with fine edges. */
    fine: boolean,
  ) {
    const day = lights.day;
    this.tints = { colour: new THREE.Color(day.colour), top: new THREE.Color(day.top), low: new THREE.Color(day.low), earth: new THREE.Color(day.earth), glow: new THREE.Color(day.glow), cloud: new THREE.Color(day.cloud) };
    const uniforms = {
      top: { value: this.tints.top },
      low: { value: this.tints.low },
      earth: { value: this.tints.earth },
      cloud: { value: this.tints.cloud },
      sunLight: { value: this.tints.colour },
      sunWay: air.sunWay,
      night: air.night,
      time: air.time,
      noiseMap: air.noiseMap,
    };
    const material = (defines: Record<string, string>) =>
      new THREE.ShaderMaterial({ uniforms, vertexShader: dome.vertex, fragmentShader: dome.fragment, side: THREE.BackSide, depthWrite: false, defines });
    this.dome = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 4), material(fine ? { FINE: "" } : {}));
    this.dome.frustumCulled = false;
    // Last of all solid things, so that it is only painted where nothing stands in front.
    this.dome.renderOrder = LAYERS.sky;
    scene.add(this.dome, this.sun, this.sun.target);
    scene.add(this.fill);
    const copy = new THREE.Mesh(this.dome.geometry, material({ PLAIN: "" }));
    copy.frustumCulled = false;
    this.plain.add(copy);
    this.pmrem = new THREE.PMREMGenerator(renderer);
    air.sunGlow.value = this.tints.glow;
    air.hazeTint.value = new THREE.Color();
    this.apply();
    this.mirror();
  }

  set(hour: Hour, atOnce = false) {
    this.hour = hour;
    this.moving = atOnce ? 0 : 1;
    if (atOnce) {
      this.step(1);
      this.mirror();
    }
  }

  private step(t: number) {
    const to = lights[this.hour];
    for (const key of Object.keys(to) as (keyof Light)[]) {
      const [now, next] = [this.now[key], to[key]];
      if (typeof now === "number" && typeof next === "number") (this.now[key] as number) = now + (next - now) * t;
    }
    for (const [name, tint] of Object.entries(this.tints)) tint.lerp(new THREE.Color(to[name as keyof typeof this.tints]), t);
    this.apply();
  }

  private apply() {
    const { now, tints, air, sun, fill } = this;
    way(now.round, now.up, air.sunWay.value);
    air.night.value = now.night;
    air.hazeDense.value = now.dense;
    air.hazeTint.value.copy(tints.low).lerp(tints.top, 0.12);
    sun.color.copy(tints.colour);
    sun.intensity = now.power;
    fill.color.copy(tints.low).lerp(tints.colour, 0.6);
    fill.groundColor.copy(tints.earth);
    // What the mirrored sky leaves out is the light that comes back from warm ground and walls.
    fill.intensity = 0.55 * now.fill;
    this.scene.environmentIntensity = now.fill * 0.82;
    this.exposure = now.exposure;
  }

  private mirror() {
    const next = this.pmrem.fromScene(this.plain, 0, 0.1, 100, { size: 128 });
    this.scene.environment = next.texture;
    this.taken.push(next);
  }

  update(dt: number) {
    if (this.moving <= 0) return;
    this.moving = chase(this.moving, 0, 1.6, dt);
    this.step(1 - Math.exp(-2.2 * dt));
    this.since += dt;
    if (this.moving < 0.02) {
      this.moving = 0;
      this.step(1);
      this.mirror();
    } else if (this.since > 0.7) {
      this.since = 0;
      this.mirror();
    }
  }

  dispose() {
    this.taken.forEach((t) => t.dispose());
    this.pmrem.dispose();
    this.dome.geometry.dispose();
    this.dome.material.dispose();
    this.sun.dispose();
  }
}
